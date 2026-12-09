/**
 * F6.03 — Bitácora de auditoría INMUTABLE contra PostgreSQL real (servicios, sin HTTP).
 *
 * Comprueba lo que los tests unitarios no pueden:
 * - Crear un préstamo deja su fila en `auditoria` (PLAN F6.03: "al crear un préstamo se genera una
 *   entrada en la bitácora").
 * - El trigger de la migración `20261208120000_auditoria_inmutable` impide UPDATE, DELETE y
 *   TRUNCATE a cualquier cliente, incluido el Administrador con acceso directo a la BD (Conflicto 7).
 * - La auditoría va en la transacción del cambio: una operación revertida no deja registro.
 * - W15 en recursos: un Encargado sin asignación vigente no crea recursos aunque su token lo diga.
 *
 * Requiere la base de Docker con TODAS las migraciones aplicadas:
 *   docker compose up -d db && cd backend && npx prisma migrate deploy && npm run test:integracion
 *
 * Limpieza: borra sus préstamos y recursos `IT-F6-...`. Las filas de `auditoria` que genera NO se
 * pueden borrar (es justo lo que se prueba): referencian usuarios del seed, que nunca se borran, y
 * `entidad_id` no tiene clave foránea, así que no impiden borrar préstamos ni recursos. Para vaciar
 * la bitácora de una BD de pruebas hay que recrear el volumen (`docker compose down -v`).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../prisma/prisma';
import { sembrar } from '../../prisma/seed';
import { registrarAuditoria } from '../../src/services/auditoria.service';
import { aprobarPrestamo, crearPrestamo } from '../../src/services/prestamo.service';
import { crearRecurso } from '../../src/services/recurso.service';
import type { UsuarioAutenticado } from '../../src/types/auth.types';

const PREFIJO = 'IT-F6-';
const SUFIJO = Date.now().toString(36).toUpperCase();
const DIA = 24 * 60 * 60 * 1000;
const INMUTABLE = /inmutable/i;

let labComp: number;
let labElec: number;
let categoriaId: number;
let estudiante: UsuarioAutenticado;
let docente: UsuarioAutenticado;
let encargado: UsuarioAutenticado;
let encargadoElecId: number;

function enDias(dias: number): Date {
  return new Date(Date.now() + dias * DIA);
}

async function nuevoRecurso(n: number) {
  return prisma.recurso.create({
    data: {
      codigoInterno: `${PREFIJO}${SUFIJO}-${n}`,
      nombre: `Recurso de integración F6 ${n}`,
      laboratorioId: labComp,
      categoriaId,
    },
  });
}

/** Borra préstamos y recursos `IT-F6-` (también restos de ejecuciones fallidas). */
async function limpiar(): Promise<void> {
  const recursos = await prisma.recurso.findMany({
    where: { codigoInterno: { startsWith: PREFIJO } },
    select: { id: true },
  });
  const recursoIds = recursos.map(({ id }) => id);
  if (recursoIds.length === 0) return;
  // detalles_prestamo se borra en cascada.
  await prisma.prestamo.deleteMany({
    where: { detalles: { some: { recursoId: { in: recursoIds } } } },
  });
  await prisma.recurso.deleteMany({ where: { id: { in: recursoIds } } });
}

beforeAll(async () => {
  await sembrar(prisma);
  await limpiar();
  const buscar = (correo: string) => prisma.usuario.findUniqueOrThrow({ where: { correo } });
  const [comp, elec, categoria, est, doc, encComp, encElec] = await Promise.all([
    prisma.laboratorio.findUniqueOrThrow({ where: { codigo: 'LAB-COMP' } }),
    prisma.laboratorio.findUniqueOrThrow({ where: { codigo: 'LAB-ELEC' } }),
    prisma.categoria.findUniqueOrThrow({ where: { nombre: 'Computadoras portátiles' } }),
    buscar('estudiante@unihelp.edu'),
    buscar('docente@unihelp.edu'),
    buscar('encargado.computacion@unihelp.edu'),
    buscar('encargado.electronica@unihelp.edu'),
  ]);
  labComp = comp.id;
  labElec = elec.id;
  categoriaId = categoria.id;
  // Mismo contenido que tendría su JWT (decisión 18 del HANDOFF).
  estudiante = { id: est.id, roles: ['ESTUDIANTE'], laboratorios: [] };
  docente = { id: doc.id, roles: ['DOCENTE'], laboratorios: [] };
  encargado = { id: encComp.id, roles: ['ENCARGADO_LAB'], laboratorios: [labComp] };
  encargadoElecId = encElec.id;
});

afterAll(async () => {
  await limpiar();
  await prisma.$disconnect();
});

describe('F6.03 — registro de acciones', () => {
  it('al crear un préstamo se genera una entrada PRESTAMO_CREADO en la bitácora', async () => {
    const recurso = await nuevoRecurso(1);

    const prestamo = await crearPrestamo(estudiante, {
      recursos: [recurso.id],
      fechaDevolucionEsperada: enDias(1),
    });

    const filas = await prisma.auditoria.findMany({
      where: { accion: 'PRESTAMO_CREADO', entidad: 'PRESTAMO', entidadId: String(prestamo.id) },
    });
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      usuarioId: estudiante.id,
      detalles: { laboratorioId: labComp, rolSolicitante: 'ESTUDIANTE', recursos: [recurso.id] },
      // Llamada directa al servicio: no hay petición HTTP, así que no hay IP ni User-Agent.
      ip: null,
      userAgent: null,
    });
    expect(filas[0]!.fecha).toBeInstanceOf(Date);
  });

  it('una aprobación revertida (409 dentro de la transacción) no deja registro', async () => {
    const recurso = await nuevoRecurso(2);
    const fechaDevolucionEsperada = enDias(1);
    const primera = await crearPrestamo(estudiante, { recursos: [recurso.id], fechaDevolucionEsperada });
    const segunda = await crearPrestamo(docente, { recursos: [recurso.id], fechaDevolucionEsperada });
    await aprobarPrestamo(encargado, primera.id);

    // La segunda pasa a ACTIVO dentro de la transacción, pero el recurso ya está PRESTADO → 409.
    await expect(aprobarPrestamo(encargado, segunda.id)).rejects.toMatchObject({
      estado: 409,
      codigo: 'RECURSO_YA_NO_DISPONIBLE',
    });

    const contar = (prestamoId: number) =>
      prisma.auditoria.count({
        where: { accion: 'PRESTAMO_APROBADO', entidadId: String(prestamoId) },
      });
    expect(await contar(primera.id)).toBe(1);
    expect(await contar(segunda.id)).toBe(0);
    expect(
      (await prisma.prestamo.findUniqueOrThrow({ where: { id: segunda.id } })).estado,
    ).toBe('PENDIENTE');
    // La aprobación correcta registró también el cambio de estado del recurso.
    expect(
      await prisma.auditoria.count({
        where: { accion: 'RECURSO_ESTADO_CAMBIADO', entidad: 'RECURSO', entidadId: String(recurso.id) },
      }),
    ).toBe(1);
  });

  it('si la transacción falla después de escribir en la bitácora, el registro también se revierte', async () => {
    const marca = `${PREFIJO}${SUFIJO}-revertida`;

    await expect(
      prisma.$transaction(async (tx) => {
        await registrarAuditoria(tx, {
          usuarioId: null,
          accion: 'PRESTAMOS_VENCIDOS_MARCADOS',
          entidad: 'PRESTAMO',
          entidadId: marca,
        });
        throw new Error('operación revertida');
      }),
    ).rejects.toThrow('operación revertida');

    expect(await prisma.auditoria.count({ where: { entidadId: marca } })).toBe(0);
  });
});

describe('F6.03 — inmutabilidad en la base de datos (Conflicto 7)', () => {
  it('los triggers de la migración existen sobre la tabla auditoria', async () => {
    const triggers = await prisma.$queryRaw<Array<{ tgname: string }>>`
      SELECT tgname FROM pg_trigger
      WHERE tgrelid = 'auditoria'::regclass AND NOT tgisinternal
      ORDER BY tgname`;
    expect(triggers.map(({ tgname }) => tgname)).toEqual([
      'auditoria_bloquear_truncate',
      'auditoria_bloquear_update_delete',
    ]);
  });

  it('nadie puede modificar ni borrar registros: update, delete, deleteMany y TRUNCATE fallan', async () => {
    const marca = `${PREFIJO}${SUFIJO}-inmutable`;
    await registrarAuditoria(prisma, {
      usuarioId: null,
      accion: 'PRESTAMOS_VENCIDOS_MARCADOS',
      entidad: 'PRESTAMO',
      entidadId: marca,
      detalles: { prueba: true },
    });
    const fila = await prisma.auditoria.findFirstOrThrow({ where: { entidadId: marca } });

    await expect(
      prisma.auditoria.update({ where: { id: fila.id }, data: { accion: 'MANIPULADA' } }),
    ).rejects.toThrow(INMUTABLE);
    await expect(
      prisma.auditoria.updateMany({ where: { id: fila.id }, data: { detalles: {} } }),
    ).rejects.toThrow(INMUTABLE);
    await expect(prisma.auditoria.delete({ where: { id: fila.id } })).rejects.toThrow(INMUTABLE);
    await expect(prisma.auditoria.deleteMany({ where: { id: fila.id } })).rejects.toThrow(
      INMUTABLE,
    );
    await expect(prisma.$executeRaw`TRUNCATE TABLE "auditoria"`).rejects.toThrow(INMUTABLE);
    await expect(
      prisma.$executeRaw`DELETE FROM "auditoria" WHERE "id" = ${fila.id}`,
    ).rejects.toThrow(INMUTABLE);

    // El registro sigue intacto.
    const despues = await prisma.auditoria.findUniqueOrThrow({ where: { id: fila.id } });
    expect(despues).toEqual(fila);
  });
});

describe('W15 — recursos contra PostgreSQL', () => {
  it('un Encargado sin asignación vigente no crea recursos aunque su token lo incluya (403)', async () => {
    // Token "viejo": dice que gestiona LAB-COMP, pero en la BD solo es encargado de LAB-ELEC.
    const tokenObsoleto: UsuarioAutenticado = {
      id: encargadoElecId,
      roles: ['ENCARGADO_LAB'],
      laboratorios: [labComp, labElec],
    };
    const codigoInterno = `${PREFIJO}${SUFIJO}-W15`;

    await expect(
      crearRecurso(tokenObsoleto, {
        codigoInterno,
        nombre: 'Recurso W15',
        estado: 'DISPONIBLE',
        laboratorioId: labComp,
        categoriaId,
      }),
    ).rejects.toMatchObject({ estado: 403, codigo: 'ENCARGADO_NO_VIGENTE' });
    expect(await prisma.recurso.count({ where: { codigoInterno } })).toBe(0);
  });
});
