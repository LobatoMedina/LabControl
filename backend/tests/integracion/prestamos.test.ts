/**
 * E5.01 + E5.02 + E5.03 — Integración de préstamos con PostgreSQL real (servicios, sin HTTP).
 *
 * Complementa los tests de API con Prisma falso (tests/prestamos.test.ts, devoluciones.test.ts y
 * mora.test.ts): aquí las consultas y transacciones se ejecutan contra la BD con la migración de
 * B2.01, y se comprueban:
 * - E5.01: solicitud con varios recursos, decisión 3 (un laboratorio) y bloqueo por vencidos o mora.
 * - E5.02: W15 (asignación vigente en la BD), rechazo con motivo y CONCURRENCIA en la aprobación
 *   (Conflicto 1 de integridad: un recurso no se presta dos veces).
 * - E5.03: devolución con daño (incidencia), devolución tardía con mora y resolución de la mora.
 *
 * Requiere la base de Docker con la migración aplicada:
 *   docker compose up -d db && cd backend && npx prisma migrate deploy && npm run test:integracion
 *
 * Usa los usuarios y laboratorios del seed (idempotente) y sus propios recursos `IT-E5-...`.
 * Borra al empezar y al terminar todo lo que crea (incidencias, moras, préstamos y recursos).
 * Supone la configuración por defecto (3/7 días de plazo, 0 días de gracia y 1,00 por día).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../prisma/prisma';
import { sembrar } from '../../prisma/seed';
import { registrarDevolucion } from '../../src/services/devolucion.service';
import { marcarPrestamosVencidos, resolverMora } from '../../src/services/mora.service';
import {
  aprobarPrestamo,
  crearPrestamo,
  rechazarPrestamo,
} from '../../src/services/prestamo.service';
import type { UsuarioAutenticado } from '../../src/types/auth.types';

const PREFIJO = 'IT-E5-';
/** Sufijo único por ejecución (VarChar(30): `IT-E5-<sufijo>-<n>`). */
const SUFIJO = Date.now().toString(36).toUpperCase();
const DIA = 24 * 60 * 60 * 1000;

let labComp: number;
let labElec: number;
let categoriaId: number;
let estudiante: UsuarioAutenticado;
let docente: UsuarioAutenticado;
let dobleRol: UsuarioAutenticado;
let encargado: UsuarioAutenticado;
let encargadoElecId: number;
let administrador: UsuarioAutenticado;

function enDias(dias: number): Date {
  return new Date(Date.now() + dias * DIA);
}

async function nuevoRecurso(laboratorioId: number, n: number) {
  return prisma.recurso.create({
    data: {
      codigoInterno: `${PREFIJO}${SUFIJO}-${n}`,
      nombre: `Recurso de integración E5 ${n}`,
      laboratorioId,
      categoriaId,
    },
  });
}

async function estadoRecurso(id: number) {
  return (await prisma.recurso.findUniqueOrThrow({ where: { id } })).estado;
}

/** Borra todo lo creado con recursos `IT-E5-` (también restos de ejecuciones fallidas). */
async function limpiar(): Promise<void> {
  const recursos = await prisma.recurso.findMany({
    where: { codigoInterno: { startsWith: PREFIJO } },
    select: { id: true },
  });
  const recursoIds = recursos.map(({ id }) => id);
  if (recursoIds.length === 0) return;
  const prestamos = await prisma.prestamo.findMany({
    where: { detalles: { some: { recursoId: { in: recursoIds } } } },
    select: { id: true },
  });
  const prestamoIds = prestamos.map(({ id }) => id);
  await prisma.incidencia.deleteMany({ where: { recursoId: { in: recursoIds } } });
  await prisma.mora.deleteMany({ where: { prestamoId: { in: prestamoIds } } });
  // detalles_prestamo se borra en cascada.
  await prisma.prestamo.deleteMany({ where: { id: { in: prestamoIds } } });
  await prisma.recurso.deleteMany({ where: { id: { in: recursoIds } } });
}

beforeAll(async () => {
  await sembrar(prisma);
  await limpiar();
  const buscar = (correo: string) => prisma.usuario.findUniqueOrThrow({ where: { correo } });
  const [comp, elec, categoria, est, doc, doble, encComp, encElec, admin] = await Promise.all([
    prisma.laboratorio.findUniqueOrThrow({ where: { codigo: 'LAB-COMP' } }),
    prisma.laboratorio.findUniqueOrThrow({ where: { codigo: 'LAB-ELEC' } }),
    prisma.categoria.findUniqueOrThrow({ where: { nombre: 'Computadoras portátiles' } }),
    buscar('estudiante@unihelp.edu'),
    buscar('docente@unihelp.edu'),
    buscar('doble.rol@unihelp.edu'),
    buscar('encargado.computacion@unihelp.edu'),
    buscar('encargado.electronica@unihelp.edu'),
    buscar('admin@unihelp.edu'),
  ]);
  labComp = comp.id;
  labElec = elec.id;
  categoriaId = categoria.id;
  // Mismo contenido que tendría su JWT (decisión 18 del HANDOFF).
  estudiante = { id: est.id, roles: ['ESTUDIANTE'], laboratorios: [] };
  docente = { id: doc.id, roles: ['DOCENTE'], laboratorios: [] };
  dobleRol = { id: doble.id, roles: ['ESTUDIANTE', 'DOCENTE'], laboratorios: [] };
  encargado = { id: encComp.id, roles: ['ENCARGADO_LAB'], laboratorios: [labComp] };
  encargadoElecId = encElec.id;
  administrador = { id: admin.id, roles: ['ADMINISTRADOR'], laboratorios: [] };
});

afterAll(async () => {
  await limpiar();
  await prisma.$disconnect();
});

describe('E5.01 — solicitud contra PostgreSQL', () => {
  it('crea un préstamo PENDIENTE con varios recursos del mismo laboratorio (siguen DISPONIBLES)', async () => {
    const r1 = await nuevoRecurso(labComp, 1);
    const r2 = await nuevoRecurso(labComp, 2);

    const prestamo = await crearPrestamo(estudiante, {
      recursos: [r1.id, r2.id],
      fechaDevolucionEsperada: enDias(1),
      proposito: 'Integración E5.01',
    });

    expect(prestamo).toMatchObject({
      estado: 'PENDIENTE',
      solicitanteId: estudiante.id,
      rolSolicitante: 'ESTUDIANTE',
      laboratorioId: labComp,
      laboratorio: { codigo: 'LAB-COMP' },
      mora: null,
    });
    expect(prestamo.detalles.map(({ recursoId, estado }) => [recursoId, estado])).toEqual([
      [r1.id, 'PENDIENTE'],
      [r2.id, 'PENDIENTE'],
    ]);
    expect(await estadoRecurso(r1.id)).toBe('DISPONIBLE');
    expect(await estadoRecurso(r2.id)).toBe('DISPONIBLE');
  });

  it('decisión 3: rechaza recursos de dos laboratorios (400) sin escribir nada', async () => {
    const comp = await nuevoRecurso(labComp, 3);
    const elec = await nuevoRecurso(labElec, 4);
    const contar = () =>
      prisma.detallePrestamo.count({ where: { recursoId: { in: [comp.id, elec.id] } } });

    await expect(
      crearPrestamo(estudiante, { recursos: [comp.id, elec.id], fechaDevolucionEsperada: enDias(1) }),
    ).rejects.toMatchObject({ estado: 400, codigo: 'PRESTAMO_VARIOS_LABORATORIOS' });
    expect(await contar()).toBe(0);
  });
});

describe('E5.02 — aprobación y rechazo contra PostgreSQL', () => {
  it('W15: sin asignación vigente no aprueba (403); el Encargado vigente sí, y el recurso queda PRESTADO', async () => {
    const recurso = await nuevoRecurso(labComp, 5);
    const prestamo = await crearPrestamo(estudiante, {
      recursos: [recurso.id],
      fechaDevolucionEsperada: enDias(1),
    });
    // Token "viejo": dice que gestiona LAB-COMP, pero en la BD solo es encargado de LAB-ELEC.
    const tokenObsoleto: UsuarioAutenticado = {
      id: encargadoElecId,
      roles: ['ENCARGADO_LAB'],
      laboratorios: [labComp],
    };

    await expect(aprobarPrestamo(tokenObsoleto, prestamo.id)).rejects.toMatchObject({
      estado: 403,
      codigo: 'ENCARGADO_NO_VIGENTE',
    });

    const aprobado = await aprobarPrestamo(encargado, prestamo.id);
    expect(aprobado).toMatchObject({ estado: 'ACTIVO', revisadoPorId: encargado.id });
    expect(aprobado.fechaRevision).toBeInstanceOf(Date);
    expect(aprobado.detalles.map(({ estado }) => estado)).toEqual(['ACTIVO']);
    expect(await estadoRecurso(recurso.id)).toBe('PRESTADO');

    // E5.01: un recurso ya prestado no se puede solicitar (400).
    await expect(
      crearPrestamo(docente, { recursos: [recurso.id], fechaDevolucionEsperada: enDias(1) }),
    ).rejects.toMatchObject({ estado: 400, codigo: 'PRESTAMO_RECURSO_NO_DISPONIBLE' });
  });

  it('rechaza con motivo (CHECK prestamos_motivo_rechazo_chk) y el recurso sigue DISPONIBLE', async () => {
    const recurso = await nuevoRecurso(labComp, 6);
    const prestamo = await crearPrestamo(estudiante, {
      recursos: [recurso.id],
      fechaDevolucionEsperada: enDias(1),
    });

    const rechazado = await rechazarPrestamo(administrador, prestamo.id, 'Equipo reservado');

    expect(rechazado).toMatchObject({
      estado: 'RECHAZADO',
      motivoRechazo: 'Equipo reservado',
      revisadoPorId: administrador.id,
    });
    expect(rechazado.detalles.map(({ estado }) => estado)).toEqual(['RECHAZADO']);
    expect(await estadoRecurso(recurso.id)).toBe('DISPONIBLE');
  });

  it('concurrencia: dos solicitudes del mismo recurso aprobadas a la vez → solo una se presta', async () => {
    const recurso = await nuevoRecurso(labComp, 7);
    const fechaDevolucionEsperada = enDias(1);
    const primera = await crearPrestamo(estudiante, { recursos: [recurso.id], fechaDevolucionEsperada });
    const segunda = await crearPrestamo(dobleRol, {
      recursos: [recurso.id],
      fechaDevolucionEsperada,
      rolSolicitante: 'DOCENTE',
    });

    const resultados = await Promise.allSettled([
      aprobarPrestamo(encargado, primera.id),
      aprobarPrestamo(administrador, segunda.id),
    ]);

    const aprobados = resultados.filter(({ status }) => status === 'fulfilled');
    const fallidos = resultados.filter(
      (resultado): resultado is PromiseRejectedResult => resultado.status === 'rejected',
    );
    expect(aprobados).toHaveLength(1);
    expect(fallidos).toHaveLength(1);
    // 409 del servicio (UPDATE condicionado) o, como última defensa, P2002 del índice parcial.
    const motivo = fallidos[0]!.reason as { estado?: number; code?: string };
    expect(motivo.estado === 409 || motivo.code === 'P2002').toBe(true);

    expect(await estadoRecurso(recurso.id)).toBe('PRESTADO');
    expect(
      await prisma.detallePrestamo.count({ where: { recursoId: recurso.id, estado: 'ACTIVO' } }),
    ).toBe(1);
    // La transacción perdedora se revirtió entera: su préstamo sigue PENDIENTE.
    const perdedora = resultados[0].status === 'rejected' ? primera.id : segunda.id;
    const pendiente = await prisma.prestamo.findUniqueOrThrow({
      where: { id: perdedora },
      include: { detalles: true },
    });
    expect(pendiente.estado).toBe('PENDIENTE');
    expect(pendiente.revisadoPorId).toBeNull();
    expect(pendiente.detalles.map(({ estado }) => estado)).toEqual(['PENDIENTE']);
  });

  it('concurrencia: la misma solicitud aprobada dos veces a la vez → una sola revisión', async () => {
    const recurso = await nuevoRecurso(labComp, 8);
    const prestamo = await crearPrestamo(estudiante, {
      recursos: [recurso.id],
      fechaDevolucionEsperada: enDias(1),
    });

    const resultados = await Promise.allSettled([
      aprobarPrestamo(encargado, prestamo.id),
      aprobarPrestamo(administrador, prestamo.id),
    ]);

    const fallidos = resultados.filter(
      (resultado): resultado is PromiseRejectedResult => resultado.status === 'rejected',
    );
    expect(fallidos).toHaveLength(1);
    expect(fallidos[0]!.reason).toMatchObject({ estado: 409 });
    expect(['PRESTAMO_NO_PENDIENTE', 'RECURSO_YA_NO_DISPONIBLE']).toContain(
      (fallidos[0]!.reason as { codigo: string }).codigo,
    );
    expect(await estadoRecurso(recurso.id)).toBe('PRESTADO');
  });
});

describe('E5.03 — devolución y mora contra PostgreSQL', () => {
  it('devolución a tiempo con daño: COMPLETADO, EN_REPARACION + incidencia, sin mora; no se repite (409)', async () => {
    const bueno = await nuevoRecurso(labComp, 9);
    const roto = await nuevoRecurso(labComp, 10);
    const prestamo = await crearPrestamo(estudiante, {
      recursos: [bueno.id, roto.id],
      fechaDevolucionEsperada: enDias(1),
    });
    await aprobarPrestamo(encargado, prestamo.id);

    const devolucion = await registrarDevolucion(encargado, prestamo.id, {
      detalles: [
        { recursoId: bueno.id, condicion: 'BUENO' },
        { recursoId: roto.id, condicion: 'DANADO', observaciones: 'Bisagra rota' },
      ],
    });

    expect(devolucion.prestamo).toMatchObject({
      estado: 'COMPLETADO',
      recibidoPorId: encargado.id,
    });
    expect(devolucion.prestamo.fechaDevolucionReal).toBeInstanceOf(Date);
    expect(devolucion.retraso.diasRetraso).toBe(0);
    expect(devolucion.mora).toBeNull();
    expect(devolucion.incidencias).toHaveLength(1);
    expect(devolucion.incidencias[0]).toMatchObject({
      recursoId: roto.id,
      tipo: 'DANO',
      estado: 'ABIERTA',
      descripcion: 'Bisagra rota',
      reportadoPorId: encargado.id,
    });
    expect(await estadoRecurso(bueno.id)).toBe('DISPONIBLE');
    expect(await estadoRecurso(roto.id)).toBe('EN_REPARACION');
    const detalles = await prisma.detallePrestamo.findMany({
      where: { prestamoId: prestamo.id },
      orderBy: { id: 'asc' },
    });
    expect(detalles.map(({ estado, condicionDevolucion }) => [estado, condicionDevolucion])).toEqual(
      [
        ['DEVUELTO', 'BUENO'],
        ['DEVUELTO', 'DANADO'],
      ],
    );

    await expect(
      registrarDevolucion(encargado, prestamo.id, {
        detalles: [{ recursoId: bueno.id, condicion: 'BUENO' }],
      }),
    ).rejects.toMatchObject({ estado: 409, codigo: 'PRESTAMO_NO_DEVOLVIBLE' });
  });

  it('devolución tardía: VENCIDO y mora bloquean nuevas solicitudes hasta que el Administrador resuelve la mora', async () => {
    const recurso = await nuevoRecurso(labComp, 11);
    const otro = await nuevoRecurso(labComp, 12);
    const prestamo = await crearPrestamo(docente, {
      recursos: [recurso.id],
      fechaDevolucionEsperada: enDias(1),
    });
    await aprobarPrestamo(encargado, prestamo.id);

    // Se simula que el préstamo se pidió hace 5 días y debía devolverse hace casi 2.
    await prisma.prestamo.update({
      where: { id: prestamo.id },
      data: {
        fechaSolicitud: enDias(-5),
        fechaRevision: enDias(-5),
        fechaDevolucionEsperada: new Date(Date.now() - 2 * DIA + 60_000),
      },
    });
    expect(await marcarPrestamosVencidos()).toBeGreaterThanOrEqual(1);
    expect((await prisma.prestamo.findUniqueOrThrow({ where: { id: prestamo.id } })).estado).toBe(
      'VENCIDO',
    );
    const solicitarOtro = () =>
      crearPrestamo(docente, { recursos: [otro.id], fechaDevolucionEsperada: enDias(1) });

    await expect(solicitarOtro()).rejects.toMatchObject({
      estado: 400,
      codigo: 'USUARIO_CON_PRESTAMOS_VENCIDOS',
    });

    const devolucion = await registrarDevolucion(encargado, prestamo.id, {
      detalles: [{ recursoId: recurso.id, condicion: 'BUENO' }],
    });
    expect(devolucion.prestamo.estado).toBe('COMPLETADO');
    expect(devolucion.retraso).toMatchObject({ diasRetraso: 2, diasCobrables: 2 });
    expect(devolucion.mora).toMatchObject({
      prestamoId: prestamo.id,
      usuarioId: docente.id,
      diasRetraso: 2,
      estado: 'PENDIENTE',
    });
    expect(Number(devolucion.mora?.montoTotal)).toBe(2);
    expect(await estadoRecurso(recurso.id)).toBe('DISPONIBLE');

    await expect(solicitarOtro()).rejects.toMatchObject({ estado: 400, codigo: 'USUARIO_CON_MORA' });

    const resuelta = await resolverMora(prestamo.id, { estado: 'PAGADA' }, administrador.id);
    expect(resuelta.estado).toBe('PAGADA');
    expect(resuelta.fechaResolucion).toBeInstanceOf(Date);

    await expect(solicitarOtro()).resolves.toMatchObject({ estado: 'PENDIENTE' });
  });
});
