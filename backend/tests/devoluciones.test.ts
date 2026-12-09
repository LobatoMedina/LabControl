/**
 * E5.03 — Devolución de recursos, cálculo automático de mora (Conflicto 5), incidencias por daño
 * o pérdida, y resolución de moras por el Administrador.
 * Test unitario de API: Prisma se sustituye por un cliente falso (no necesita PostgreSQL).
 */
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../prisma/prisma', async () => {
  const { crearPrismaFalso } = await import('./helpers/prisma-falso');
  return { prisma: crearPrismaFalso() };
});

import { prisma } from '../prisma/prisma';
import { app } from '../src/app';
import { bearer, filaMora, filaPrestamo, USUARIOS } from './helpers/fabricas';
import {
  accionesAuditadas,
  entradasAuditoria,
  reiniciarPrismaFalso,
  type PrismaFalso,
} from './helpers/prisma-falso';

const db = prisma as unknown as PrismaFalso;
const DIA = 24 * 60 * 60 * 1000;
const MINUTO = 60 * 1000;

const ENCARGADO_COMP = bearer(USUARIOS.encargadoComputacion); // id 3, laboratorio 1
const ADMIN = bearer(USUARIOS.administrador);

const URL = '/api/prestamos/9/devolucion';

const todoBueno = {
  detalles: [
    { recursoId: 1, condicion: 'BUENO' },
    { recursoId: 2, condicion: 'BUENO' },
  ],
};

/**
 * Préstamo 9 (solicitante 1, LAB-COMP) con los recursos 1 y 2 (detalles 91 y 92) y la fecha
 * esperada indicada. El Encargado de LAB-COMP tiene la asignación vigente.
 */
function prepararDevolucion(
  opciones: { estado?: 'ACTIVO' | 'VENCIDO' | 'COMPLETADO'; fechaEsperada?: Date } = {},
): void {
  db.prestamo.findUnique.mockResolvedValue(
    filaPrestamo({
      id: 9,
      estado: opciones.estado ?? 'ACTIVO',
      recursos: [1, 2],
      fechaDevolucionEsperada: opciones.fechaEsperada ?? new Date(Date.now() + DIA),
    }),
  );
  db.laboratorioEncargado.findFirst.mockResolvedValue({ id: 1 });
  db.prestamo.updateMany.mockResolvedValue({ count: 1 });
  db.detallePrestamo.update.mockResolvedValue({});
  db.recurso.update.mockResolvedValue({});
  db.incidencia.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
    id: Number(data.recursoId) + 100,
    estado: 'ABIERTA',
    fechaReporte: new Date(),
    ...data,
  }));
  db.mora.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
    id: 1,
    estado: 'PENDIENTE',
    fechaGeneracion: new Date(),
    fechaResolucion: null,
    observaciones: null,
    ...data,
  }));
  db.prestamo.findUniqueOrThrow.mockResolvedValue(
    filaPrestamo({ id: 9, estado: 'COMPLETADO', recibidoPorId: 3, recursos: [1, 2] }),
  );
}

function configuracion(diasGracia: number, montoMoraPorDia: string) {
  return {
    diasMaxPrestamoEstudiante: 3,
    diasMaxPrestamoDocente: 7,
    maxRecursosPorPrestamo: 5,
    diasGracia,
    montoMoraPorDia,
  };
}

beforeEach(() => {
  reiniciarPrismaFalso(db);
});

describe('POST /api/prestamos/:id/devolucion (E5.03)', () => {
  it('devolución a tiempo: préstamo COMPLETADO, recursos DISPONIBLES y sin mora', async () => {
    prepararDevolucion();

    const res = await request(app).post(URL).set('Authorization', ENCARGADO_COMP).send(todoBueno);

    expect(res.status).toBe(200);
    expect(res.body.data.prestamo).toMatchObject({ id: 9, estado: 'COMPLETADO' });
    expect(res.body.data.retraso).toEqual({
      diasRetraso: 0,
      diasCobrables: 0,
      montoPorDia: 1,
      montoTotal: 0,
    });
    expect(res.body.data.mora).toBeNull();
    expect(res.body.data.incidencias).toEqual([]);
    expect(db.mora.create).not.toHaveBeenCalled();
    expect(db.$transaction).toHaveBeenCalledTimes(1);

    expect(db.prestamo.updateMany).toHaveBeenCalledWith({
      where: { id: 9, estado: { in: ['ACTIVO', 'VENCIDO'] } },
      data: {
        estado: 'COMPLETADO',
        fechaDevolucionReal: expect.any(Date),
        recibidoPorId: 3,
        observaciones: undefined,
      },
    });
    // CHECK detalles_prestamo_devolucion_chk: condición y fecha.
    expect(db.detallePrestamo.update).toHaveBeenCalledWith({
      where: { id: 91 },
      data: {
        estado: 'DEVUELTO',
        condicionDevolucion: 'BUENO',
        fechaDevolucion: expect.any(Date),
        observacionesDevolucion: undefined,
      },
    });
    expect(db.recurso.update.mock.calls.map(([args]) => args)).toEqual([
      { where: { id: 1 }, data: { estado: 'DISPONIBLE' } },
      { where: { id: 2 }, data: { estado: 'DISPONIBLE' } },
    ]);
    expect(db.incidencia.create).not.toHaveBeenCalled();
  });

  it('devolución tardía: el sistema calcula los días de retraso y crea la mora PENDIENTE', async () => {
    prepararDevolucion({ estado: 'VENCIDO', fechaEsperada: new Date(Date.now() - 3 * DIA + MINUTO) });
    db.configuracionSistema.findUnique.mockResolvedValue(configuracion(0, '1.50'));

    const res = await request(app).post(URL).set('Authorization', ENCARGADO_COMP).send(todoBueno);

    expect(res.status).toBe(200);
    expect(res.body.data.retraso).toEqual({
      diasRetraso: 3,
      diasCobrables: 3,
      montoPorDia: 1.5,
      montoTotal: 4.5,
    });
    expect(db.mora.create).toHaveBeenCalledWith({
      data: {
        prestamoId: 9,
        usuarioId: 1,
        diasRetraso: 3,
        montoPorDia: '1.50',
        montoTotal: '4.50',
        observaciones: undefined,
      },
      select: expect.any(Object),
    });
    expect(res.body.data.mora).toMatchObject({
      prestamoId: 9,
      usuarioId: 1,
      diasRetraso: 3,
      montoTotal: '4.50',
      estado: 'PENDIENTE',
    });
    // F6.03: devolución, recursos y mora generada, en la misma transacción.
    expect(accionesAuditadas(db)).toEqual([
      'PRESTAMO_DEVUELTO',
      'RECURSO_ESTADO_CAMBIADO',
      'RECURSO_ESTADO_CAMBIADO',
      'MORA_GENERADA',
    ]);
    expect(entradasAuditoria(db)[3]).toMatchObject({
      usuarioId: 3,
      entidad: 'MORA',
      entidadId: '1',
      detalles: { prestamoId: 9, usuarioMorosoId: 1, diasRetraso: 3, montoTotal: 4.5 },
    });
  });

  it('descuenta los días de gracia y no genera mora si el retraso está dentro de la gracia', async () => {
    prepararDevolucion({ fechaEsperada: new Date(Date.now() - 3 * DIA + MINUTO) });
    db.configuracionSistema.findUnique.mockResolvedValue(configuracion(1, '2.00'));
    const conGracia = await request(app)
      .post(URL)
      .set('Authorization', ENCARGADO_COMP)
      .send(todoBueno);

    reiniciarPrismaFalso(db);
    prepararDevolucion({ fechaEsperada: new Date(Date.now() - DIA + MINUTO) });
    db.configuracionSistema.findUnique.mockResolvedValue(configuracion(2, '2.00'));
    const dentroDeGracia = await request(app)
      .post(URL)
      .set('Authorization', ENCARGADO_COMP)
      .send(todoBueno);

    expect(conGracia.status).toBe(200);
    expect(conGracia.body.data.mora).toMatchObject({
      diasRetraso: 3,
      montoTotal: '4.00',
      observaciones: 'Incluye 1 día(s) de gracia sin cargo.',
    });
    expect(dentroDeGracia.status).toBe(200);
    expect(dentroDeGracia.body.data.retraso).toMatchObject({ diasRetraso: 1, diasCobrables: 0 });
    expect(dentroDeGracia.body.data.mora).toBeNull();
    expect(db.mora.create).not.toHaveBeenCalled();
  });

  it('devolución con daño: el recurso pasa a EN_REPARACION y se abre una incidencia (y PERDIDO otra)', async () => {
    prepararDevolucion();

    const res = await request(app)
      .post(URL)
      .set('Authorization', ENCARGADO_COMP)
      .send({
        detalles: [
          { recursoId: 1, condicion: 'DANADO', observaciones: 'Pantalla rota' },
          { recursoId: 2, condicion: 'PERDIDO', observaciones: 'El estudiante no lo devolvió' },
        ],
        observaciones: 'Se informa al Administrador',
      });

    expect(res.status).toBe(200);
    expect(db.recurso.update.mock.calls.map(([args]) => args)).toEqual([
      { where: { id: 1 }, data: { estado: 'EN_REPARACION' } },
      { where: { id: 2 }, data: { estado: 'PERDIDO' } },
    ]);
    expect(db.incidencia.create.mock.calls.map(([args]) => args.data)).toEqual([
      {
        recursoId: 1,
        detallePrestamoId: 91,
        tipo: 'DANO',
        descripcion: 'Pantalla rota',
        reportadoPorId: 3,
      },
      {
        recursoId: 2,
        detallePrestamoId: 92,
        tipo: 'PERDIDA',
        descripcion: 'El estudiante no lo devolvió',
        reportadoPorId: 3,
      },
    ]);
    expect(res.body.data.incidencias).toHaveLength(2);
    expect(res.body.data.incidencias[0]).toMatchObject({ tipo: 'DANO', estado: 'ABIERTA' });
    expect(db.detallePrestamo.update.mock.calls[0]![0].data).toMatchObject({
      condicionDevolucion: 'DANADO',
      observacionesDevolucion: 'Pantalla rota',
    });
    expect(db.prestamo.updateMany.mock.calls[0]![0].data.observaciones).toBe(
      'Se informa al Administrador',
    );
    // F6.03: cambios de estado de los recursos e incidencias abiertas quedan en la bitácora.
    expect(accionesAuditadas(db)).toEqual([
      'PRESTAMO_DEVUELTO',
      'RECURSO_ESTADO_CAMBIADO',
      'INCIDENCIA_ABIERTA',
      'RECURSO_ESTADO_CAMBIADO',
      'INCIDENCIA_ABIERTA',
    ]);
    const entradas = entradasAuditoria(db);
    expect(entradas[1]).toMatchObject({
      entidad: 'RECURSO',
      entidadId: '1',
      detalles: { nuevo: 'EN_REPARACION', condicion: 'DANADO', prestamoId: 9 },
    });
    expect(entradas[2]).toMatchObject({
      entidad: 'INCIDENCIA',
      entidadId: '101',
      detalles: { recursoId: 1, tipo: 'DANO' },
    });
    expect(db.auditoria.createMany).toHaveBeenCalledTimes(1); // un solo INSERT
  });

  it('no se puede devolver un préstamo ya completado (409)', async () => {
    prepararDevolucion({ estado: 'COMPLETADO' });

    const res = await request(app).post(URL).set('Authorization', ENCARGADO_COMP).send(todoBueno);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      codigo: 'PRESTAMO_NO_DEVOLVIBLE',
      detalles: { estado: 'COMPLETADO' },
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('si otra devolución simultánea se adelantó, 409 y no se tocan detalles ni recursos', async () => {
    prepararDevolucion();
    db.prestamo.updateMany.mockResolvedValue({ count: 0 });

    const res = await request(app).post(URL).set('Authorization', ENCARGADO_COMP).send(todoBueno);

    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('PRESTAMO_NO_DEVOLVIBLE');
    expect(db.detallePrestamo.update).not.toHaveBeenCalled();
    expect(db.recurso.update).not.toHaveBeenCalled();
  });

  it('exige el estado de todos los recursos del préstamo y solo de esos (400)', async () => {
    prepararDevolucion();

    const incompleta = await request(app)
      .post(URL)
      .set('Authorization', ENCARGADO_COMP)
      .send({ detalles: [{ recursoId: 1, condicion: 'BUENO' }] });
    const ajeno = await request(app)
      .post(URL)
      .set('Authorization', ENCARGADO_COMP)
      .send({ detalles: [...todoBueno.detalles, { recursoId: 99, condicion: 'BUENO' }] });

    expect(incompleta.status).toBe(400);
    expect(incompleta.body.error).toMatchObject({
      codigo: 'DEVOLUCION_INCOMPLETA',
      detalles: { recursos: [2] },
    });
    expect(ajeno.status).toBe(400);
    expect(ajeno.body.error).toMatchObject({
      codigo: 'RECURSO_NO_PERTENECE_AL_PRESTAMO',
      detalles: { recursos: [99] },
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('valida el cuerpo: descripción obligatoria si hay daño, recursos únicos y condición válida (400)', async () => {
    const enviar = (cuerpo: unknown) =>
      request(app).post(URL).set('Authorization', ENCARGADO_COMP).send(cuerpo as object);

    const sinDescripcion = await enviar({ detalles: [{ recursoId: 1, condicion: 'DANADO' }] });
    const repetido = await enviar({
      detalles: [
        { recursoId: 1, condicion: 'BUENO' },
        { recursoId: 1, condicion: 'BUENO' },
      ],
    });
    const condicion = await enviar({ detalles: [{ recursoId: 1, condicion: 'REGULAR' }] });
    const vacio = await enviar({ detalles: [] });

    expect(sinDescripcion.status).toBe(400);
    expect(sinDescripcion.body.error.detalles).toEqual([
      { campo: 'detalles.0.observaciones', mensaje: 'Describa el daño o la pérdida del recurso.' },
    ]);
    for (const res of [repetido, condicion, vacio]) {
      expect(res.status).toBe(400);
      expect(res.body.error.codigo).toBe('VALIDACION_ERROR');
    }
    expect(db.prestamo.findUnique).not.toHaveBeenCalled();
  });

  it('solo el Encargado del laboratorio (con asignación vigente) o el Administrador registran devoluciones', async () => {
    for (const usuario of [
      USUARIOS.estudiante,
      USUARIOS.docente,
      USUARIOS.auditor,
      USUARIOS.soporte,
    ]) {
      const res = await request(app).post(URL).set('Authorization', bearer(usuario)).send(todoBueno);
      expect(res.status).toBe(403);
      expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
    }

    prepararDevolucion();
    const otroLaboratorio = await request(app)
      .post(URL)
      .set('Authorization', bearer(USUARIOS.encargadoElectronica))
      .send(todoBueno);
    db.laboratorioEncargado.findFirst.mockResolvedValue(null);
    const desasignado = await request(app)
      .post(URL)
      .set('Authorization', ENCARGADO_COMP)
      .send(todoBueno);
    const admin = await request(app).post(URL).set('Authorization', ADMIN).send(todoBueno);
    const sinToken = await request(app).post(URL).send(todoBueno);

    expect(otroLaboratorio.status).toBe(403);
    expect(otroLaboratorio.body.error.codigo).toBe('LABORATORIO_FUERA_DE_ALCANCE');
    expect(desasignado.status).toBe(403);
    expect(desasignado.body.error.codigo).toBe('ENCARGADO_NO_VIGENTE');
    expect(admin.status).toBe(200);
    expect(sinToken.status).toBe(401);
  });

  it('nadie registra la devolución de su propio préstamo (403) y 404 si no existe', async () => {
    prepararDevolucion();
    db.prestamo.findUnique.mockResolvedValueOnce(
      filaPrestamo({ id: 9, estado: 'ACTIVO', solicitanteId: 3, recursos: [1, 2] }),
    );
    const propio = await request(app)
      .post(URL)
      .set('Authorization', bearer({ id: 3, roles: ['ENCARGADO_LAB', 'DOCENTE'], laboratorios: [1] }))
      .send(todoBueno);
    db.prestamo.findUnique.mockResolvedValueOnce(null);
    const noExiste = await request(app).post(URL).set('Authorization', ADMIN).send(todoBueno);

    expect(propio.status).toBe(403);
    expect(propio.body.error.codigo).toBe('DEVOLUCION_PROPIA_PROHIBIDA');
    expect(noExiste.status).toBe(404);
    expect(noExiste.body.error.codigo).toBe('PRESTAMO_NO_ENCONTRADO');
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe('PATCH /api/prestamos/:id/mora', () => {
  it('el Administrador marca una mora como PAGADA', async () => {
    db.mora.findUnique.mockResolvedValue({ id: 4, estado: 'PENDIENTE' });
    db.mora.updateMany.mockResolvedValue({ count: 1 });
    db.mora.findUniqueOrThrow.mockResolvedValue(
      filaMora({ id: 4, prestamoId: 9, estado: 'PAGADA', fechaResolucion: new Date() }),
    );

    const res = await request(app)
      .patch('/api/prestamos/9/mora')
      .set('Authorization', ADMIN)
      .send({ estado: 'PAGADA' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: 4, prestamoId: 9, estado: 'PAGADA' });
    expect(db.mora.findUnique.mock.calls[0]![0].where).toEqual({ prestamoId: 9 });
    expect(db.mora.updateMany).toHaveBeenCalledWith({
      where: { id: 4, estado: 'PENDIENTE' },
      data: { estado: 'PAGADA', fechaResolucion: expect.any(Date), observaciones: undefined },
    });
    // F6.03: la resolución queda a nombre del Administrador (id 5).
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: 5,
        accion: 'MORA_RESUELTA',
        entidad: 'MORA',
        entidadId: '4',
        detalles: { prestamoId: 9, anterior: 'PENDIENTE', nuevo: 'PAGADA', observaciones: null },
      }),
    ]);
  });

  it('condonar exige motivo (400); una mora resuelta no cambia (409); 404 sin mora; solo Admin (403)', async () => {
    const condonarSinMotivo = await request(app)
      .patch('/api/prestamos/9/mora')
      .set('Authorization', ADMIN)
      .send({ estado: 'CONDONADA' });

    db.mora.findUnique
      .mockResolvedValueOnce({ id: 4, estado: 'PAGADA' })
      .mockResolvedValueOnce(null);
    const yaResuelta = await request(app)
      .patch('/api/prestamos/9/mora')
      .set('Authorization', ADMIN)
      .send({ estado: 'CONDONADA', observaciones: 'Caso justificado' });
    const sinMora = await request(app)
      .patch('/api/prestamos/9/mora')
      .set('Authorization', ADMIN)
      .send({ estado: 'PAGADA' });
    const encargado = await request(app)
      .patch('/api/prestamos/9/mora')
      .set('Authorization', ENCARGADO_COMP)
      .send({ estado: 'PAGADA' });

    expect(condonarSinMotivo.status).toBe(400);
    expect(condonarSinMotivo.body.error.detalles[0].campo).toBe('observaciones');
    expect(yaResuelta.status).toBe(409);
    expect(yaResuelta.body.error.codigo).toBe('MORA_YA_RESUELTA');
    expect(sinMora.status).toBe(404);
    expect(sinMora.body.error.codigo).toBe('MORA_NO_ENCONTRADA');
    expect(encargado.status).toBe(403);
    expect(db.mora.updateMany).not.toHaveBeenCalled();
  });
});
