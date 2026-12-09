/**
 * D4.01 + D4.02 — Integración del inventario con PostgreSQL real (servicios, sin HTTP).
 *
 * Complementa los tests de API con Prisma falso (tests/categorias.test.ts, laboratorios.test.ts y
 * recursos.test.ts): aquí las consultas de los servicios se ejecutan contra la BD real, con la
 * migración de B2.01, y se comprueban las reglas de matriz_actores.md:
 * - Conflicto 2: un Encargado solo crea recursos en sus laboratorios.
 * - Conflicto 4: no se da de baja un recurso con un DetallePrestamo ACTIVO.
 * - Conflicto 8: no se desasigna al último encargado vigente de un laboratorio activo.
 *
 * Requiere la base de Docker con la migración aplicada:
 *   docker compose up -d db && cd backend && npx prisma migrate deploy && npm run test:integracion
 *
 * Usa los datos del seed (idempotente) y borra los préstamos y recursos que crea.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../prisma/prisma';
import { sembrar } from '../../prisma/seed';
import { desasignarEncargado } from '../../src/services/laboratorio.service';
import { crearRecurso, darDeBajaRecurso, listarRecursos } from '../../src/services/recurso.service';
import type { UsuarioAutenticado } from '../../src/types/auth.types';

/** Sufijo único por ejecución para no chocar con datos de ejecuciones anteriores. */
const SUFIJO = Date.now().toString(36).toUpperCase();
const MOTIVO = 'Prueba de integración D4.02';

const prestamosCreados: number[] = [];
const recursosCreados: number[] = [];

let labComp: number;
let labElec: number;
let categoriaId: number;
let estudianteId: number;
let encargadoCompId: number;
let encargado: UsuarioAutenticado;
let administrador: UsuarioAutenticado;

/** Código interno de prueba (VarChar(30)): `IT-D4-<sufijo>-<n>`. */
function codigo(n: number): string {
  return `IT-D4-${SUFIJO}-${n}`;
}

function manana(): Date {
  return new Date(Date.now() + 24 * 60 * 60 * 1000);
}

async function nuevoRecurso(usuario: UsuarioAutenticado, laboratorioId: number, n: number) {
  const recurso = await crearRecurso(usuario, {
    codigoInterno: codigo(n),
    nombre: `Recurso de integración ${n}`,
    estado: 'DISPONIBLE',
    laboratorioId,
    categoriaId,
  });
  recursosCreados.push(recurso.id);
  return recurso;
}

beforeAll(async () => {
  await sembrar(prisma);
  const [comp, elec, categoria, estudiante, encargadoComp, admin] = await Promise.all([
    prisma.laboratorio.findUniqueOrThrow({ where: { codigo: 'LAB-COMP' } }),
    prisma.laboratorio.findUniqueOrThrow({ where: { codigo: 'LAB-ELEC' } }),
    prisma.categoria.findUniqueOrThrow({ where: { nombre: 'Proyectores' } }),
    prisma.usuario.findUniqueOrThrow({ where: { correo: 'estudiante@unihelp.edu' } }),
    prisma.usuario.findUniqueOrThrow({ where: { correo: 'encargado.computacion@unihelp.edu' } }),
    prisma.usuario.findUniqueOrThrow({ where: { correo: 'admin@unihelp.edu' } }),
  ]);
  labComp = comp.id;
  labElec = elec.id;
  categoriaId = categoria.id;
  estudianteId = estudiante.id;
  encargadoCompId = encargadoComp.id;
  // Mismo contenido que tendría su JWT (decisión 18 del HANDOFF).
  encargado = { id: encargadoComp.id, roles: ['ENCARGADO_LAB'], laboratorios: [labComp] };
  administrador = { id: admin.id, roles: ['ADMINISTRADOR'], laboratorios: [] };
});

afterAll(async () => {
  // detalles_prestamo se borra en cascada; después ya se pueden borrar los recursos de prueba.
  await prisma.prestamo.deleteMany({ where: { id: { in: prestamosCreados } } });
  await prisma.recurso.deleteMany({ where: { id: { in: recursosCreados } } });
  await prisma.$disconnect();
});

describe('D4.02 — recursos contra PostgreSQL', () => {
  it('el Encargado crea un recurso en su laboratorio y el catálogo lo filtra por laboratorio y categoría', async () => {
    const recurso = await nuevoRecurso(encargado, labComp, 1);

    expect(recurso).toMatchObject({
      codigoInterno: codigo(1),
      estado: 'DISPONIBLE',
      laboratorioId: labComp,
      categoriaId,
      fechaBaja: null,
      laboratorio: { codigo: 'LAB-COMP' },
      categoria: { nombre: 'Proyectores' },
    });

    const base = { pagina: 1, porPagina: 100, busqueda: codigo(1) };
    const enComp = await listarRecursos({ ...base, laboratorioId: labComp });
    const enElec = await listarRecursos({ ...base, laboratorioId: labElec });
    const porCategoria = await listarRecursos({ ...base, categoriaId });

    expect(enComp.total).toBe(1);
    expect(enComp.recursos[0]!.id).toBe(recurso.id);
    expect(enElec.total).toBe(0);
    expect(porCategoria.total).toBe(1);
  });

  it('un Encargado de LAB-COMP no puede crear recursos en LAB-ELEC (403) y no se escribe nada', async () => {
    await expect(
      crearRecurso(encargado, {
        codigoInterno: codigo(9),
        nombre: 'Recurso fuera de alcance',
        estado: 'DISPONIBLE',
        laboratorioId: labElec,
        categoriaId,
      }),
    ).rejects.toMatchObject({ estado: 403, codigo: 'LABORATORIO_FUERA_DE_ALCANCE' });

    expect(await prisma.recurso.count({ where: { codigoInterno: codigo(9) } })).toBe(0);
  });

  it('rechaza un código interno duplicado (409)', async () => {
    await nuevoRecurso(administrador, labElec, 3);

    await expect(nuevoRecurso(administrador, labElec, 3)).rejects.toMatchObject({
      estado: 409,
      codigo: 'RECURSO_CODIGO_DUPLICADO',
    });
  });

  it('Conflicto 4: no da de baja un recurso con préstamo activo; sí tras registrar la devolución', async () => {
    const recurso = await nuevoRecurso(administrador, labComp, 2);
    const prestamo = await prisma.prestamo.create({
      data: {
        solicitanteId: estudianteId,
        rolSolicitante: 'ESTUDIANTE',
        laboratorioId: labComp,
        estado: 'ACTIVO',
        fechaDevolucionEsperada: manana(),
        detalles: { create: { recursoId: recurso.id, estado: 'ACTIVO' } },
      },
      include: { detalles: true },
    });
    prestamosCreados.push(prestamo.id);

    await expect(darDeBajaRecurso(encargado, recurso.id, MOTIVO)).rejects.toMatchObject({
      estado: 409,
      codigo: 'RECURSO_CON_PRESTAMO_ACTIVO',
      detalles: { prestamos: [prestamo.id] },
    });
    const sinCambios = await prisma.recurso.findUniqueOrThrow({ where: { id: recurso.id } });
    expect(sinCambios.estado).toBe('DISPONIBLE');
    expect(sinCambios.fechaBaja).toBeNull();

    // Devolución simulada (la real es E5.03): CHECK detalles_prestamo_devolucion_chk exige
    // condición y fecha.
    await prisma.detallePrestamo.update({
      where: { id: prestamo.detalles[0]!.id },
      data: { estado: 'DEVUELTO', condicionDevolucion: 'BUENO', fechaDevolucion: new Date() },
    });

    const baja = await darDeBajaRecurso(encargado, recurso.id, MOTIVO);
    expect(baja).toMatchObject({ estado: 'DADO_DE_BAJA', motivoBaja: MOTIVO });
    expect(baja.fechaBaja).toBeInstanceOf(Date);

    // El catálogo no muestra las bajas salvo con incluirBajas.
    const catalogo = await listarRecursos({ pagina: 1, porPagina: 100, busqueda: codigo(2) });
    const conBajas = await listarRecursos({
      pagina: 1,
      porPagina: 100,
      busqueda: codigo(2),
      incluirBajas: true,
    });
    expect(catalogo.total).toBe(0);
    expect(conBajas.total).toBe(1);
  });
});

describe('D4.01 — encargados contra PostgreSQL', () => {
  it('Conflicto 8: no desasigna al único encargado vigente de LAB-COMP (409) y la asignación sigue vigente', async () => {
    const vigentes = () =>
      prisma.laboratorioEncargado.count({ where: { laboratorioId: labComp, fechaFin: null } });
    // El seed asigna un único encargado por laboratorio.
    expect(await vigentes()).toBe(1);

    await expect(
      desasignarEncargado(labComp, encargadoCompId, administrador.id),
    ).rejects.toMatchObject({
      estado: 409,
      codigo: 'ULTIMO_ENCARGADO',
    });

    expect(await vigentes()).toBe(1);
  });
});
