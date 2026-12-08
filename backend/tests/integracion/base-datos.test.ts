/**
 * B2.01 + B2.02 — Integración con PostgreSQL real.
 *
 * Requiere la base de Docker con la migración aplicada:
 *   docker compose up -d db && cd backend && npx prisma migrate deploy && npm run test:integracion
 *
 * Usa los datos del seed (idempotente) y borra los préstamos que crea.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma, verificarConexion } from '../../prisma/prisma';
import { sembrar } from '../../prisma/seed';

const TABLAS = [
  'auditoria',
  'categorias',
  'configuracion_sistema',
  'detalles_prestamo',
  'incidencias',
  'laboratorios',
  'laboratorios_encargados',
  'moras',
  'prestamos',
  'recursos',
  'roles',
  'usuarios',
  'usuarios_roles',
];

const prestamosCreados: number[] = [];
let estudianteId: number;
let encargadoId: number;
let recursoId: number;
let laboratorioId: number;

function manana(): Date {
  return new Date(Date.now() + 24 * 60 * 60 * 1000);
}

async function crearPrestamo(datos: { estado?: 'PENDIENTE' | 'ACTIVO' } = {}) {
  const prestamo = await prisma.prestamo.create({
    data: {
      solicitanteId: estudianteId,
      rolSolicitante: 'ESTUDIANTE',
      laboratorioId,
      estado: datos.estado ?? 'PENDIENTE',
      fechaDevolucionEsperada: manana(),
    },
  });
  prestamosCreados.push(prestamo.id);
  return prestamo;
}

beforeAll(async () => {
  await sembrar(prisma);
  const estudiante = await prisma.usuario.findUniqueOrThrow({
    where: { correo: 'estudiante@unihelp.edu' },
  });
  const encargado = await prisma.usuario.findUniqueOrThrow({
    where: { correo: 'encargado.computacion@unihelp.edu' },
  });
  const recurso = await prisma.recurso.findUniqueOrThrow({
    where: { codigoInterno: 'COMP-PRO-001' },
  });
  estudianteId = estudiante.id;
  encargadoId = encargado.id;
  recursoId = recurso.id;
  laboratorioId = recurso.laboratorioId;
});

afterAll(async () => {
  // detalles_prestamo se borra en cascada.
  await prisma.prestamo.deleteMany({ where: { id: { in: prestamosCreados } } });
  await prisma.$disconnect();
});

describe('B2.02 — conexión', () => {
  it('ejecuta SELECT 1 con el cliente singleton', async () => {
    await expect(verificarConexion()).resolves.toBeUndefined();
  });
});

describe('B2.01 — estructura creada por la migración', () => {
  it('crea las 13 tablas del esquema', async () => {
    const filas = await prisma.$queryRaw<Array<{ table_name: string }>>`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations'
      ORDER BY table_name`;
    expect(filas.map((f) => f.table_name)).toEqual(TABLAS);
  });

  it('inserta los 6 roles y la configuración por defecto', async () => {
    expect(await prisma.rol.count()).toBe(6);
    const configuracion = await prisma.configuracionSistema.findUniqueOrThrow({ where: { id: 1 } });
    expect(configuracion.diasMaxPrestamoEstudiante).toBe(3);
    expect(configuracion.diasMaxPrestamoDocente).toBe(7);
  });

  it('crea las restricciones CHECK y los índices parciales', async () => {
    const checks = await prisma.$queryRaw<Array<{ conname: string }>>`
      SELECT conname FROM pg_constraint WHERE contype = 'c' AND conname LIKE '%_chk'`;
    expect(checks).toHaveLength(10);

    const indices = await prisma.$queryRaw<Array<{ indexdef: string }>>`
      SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexdef LIKE '%WHERE%'`;
    expect(indices.length).toBe(2);
  });
});

describe('B2.01 — las restricciones están activas', () => {
  it('rechaza una clave foránea inexistente', async () => {
    await expect(
      prisma.recurso.create({
        data: {
          codigoInterno: 'TEST-FK-001',
          nombre: 'Recurso sin laboratorio',
          laboratorioId: 999_999,
          categoriaId: 999_999,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  it('solo permite ESTUDIANTE o DOCENTE como rol solicitante', async () => {
    await expect(
      prisma.prestamo.create({
        data: {
          solicitanteId: estudianteId,
          rolSolicitante: 'ADMINISTRADOR',
          laboratorioId,
          fechaDevolucionEsperada: manana(),
        },
      }),
    ).rejects.toThrow(/prestamos_rol_solicitante_chk/);
  });

  it('impide que el solicitante revise su propio préstamo (Conflicto 1)', async () => {
    const prestamo = await crearPrestamo();
    await expect(
      prisma.prestamo.update({
        where: { id: prestamo.id },
        data: { revisadoPorId: estudianteId, fechaRevision: new Date() },
      }),
    ).rejects.toThrow(/prestamos_revisor_distinto_solicitante_chk/);

    await expect(
      prisma.prestamo.update({
        where: { id: prestamo.id },
        data: { revisadoPorId: encargadoId, fechaRevision: new Date() },
      }),
    ).resolves.toMatchObject({ revisadoPorId: encargadoId });
  });

  it('exige motivo al rechazar un préstamo', async () => {
    const prestamo = await crearPrestamo();
    await expect(
      prisma.prestamo.update({ where: { id: prestamo.id }, data: { estado: 'RECHAZADO' } }),
    ).rejects.toThrow(/prestamos_motivo_rechazo_chk/);
  });

  it('impide que un recurso esté en dos préstamos activos a la vez', async () => {
    const primero = await crearPrestamo({ estado: 'ACTIVO' });
    const segundo = await crearPrestamo({ estado: 'ACTIVO' });
    await prisma.detallePrestamo.create({
      data: { prestamoId: primero.id, recursoId, estado: 'ACTIVO' },
    });

    await expect(
      prisma.detallePrestamo.create({
        data: { prestamoId: segundo.id, recursoId, estado: 'ACTIVO' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});

describe('B2.02 — seed', () => {
  it('es idempotente contra PostgreSQL', async () => {
    const antes = await Promise.all([
      prisma.usuario.count(),
      prisma.usuarioRol.count(),
      prisma.laboratorioEncargado.count(),
      prisma.recurso.count(),
    ]);

    await sembrar(prisma);

    const despues = await Promise.all([
      prisma.usuario.count(),
      prisma.usuarioRol.count(),
      prisma.laboratorioEncargado.count(),
      prisma.recurso.count(),
    ]);
    expect(despues).toEqual(antes);
  });
});
