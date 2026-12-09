/**
 * E5.01 + E5.02 — Solicitud, consulta, aprobación y rechazo de préstamos.
 * Reglas: W12 (estado en la BD), mora (matriz §2.1/§2.2), decisión 3 (un laboratorio), Conflicto 1
 * (segregación), Conflicto 2 + W15 (alcance del Encargado en la BD) y Conflicto 3 (doble rol).
 * Test unitario de API: Prisma se sustituye por un cliente falso (no necesita PostgreSQL).
 */
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../prisma/prisma', async () => {
  const { crearPrismaFalso } = await import('./helpers/prisma-falso');
  return { prisma: crearPrismaFalso() };
});

import type { RolCodigo } from '@prisma/client';
import { prisma } from '../prisma/prisma';
import { app } from '../src/app';
import {
  bearer,
  filaLaboratorio,
  filaPrestamo,
  filaRecurso,
  filaUsuario,
  USUARIOS,
  type UsuarioPrueba,
} from './helpers/fabricas';
import {
  accionesAuditadas,
  entradasAuditoria,
  reiniciarPrismaFalso,
  type PrismaFalso,
} from './helpers/prisma-falso';

const db = prisma as unknown as PrismaFalso;
const DIA = 24 * 60 * 60 * 1000;

const ESTUDIANTE = bearer(USUARIOS.estudiante); // id 1
const ENCARGADO_COMP = bearer(USUARIOS.encargadoComputacion); // id 3, laboratorio 1
const ADMIN = bearer(USUARIOS.administrador); // id 5

/** Encargado de LAB-COMP que además es Docente (Conflicto 1). */
const ENCARGADO_DOCENTE: UsuarioPrueba = {
  id: 3,
  roles: ['ENCARGADO_LAB', 'DOCENTE'],
  laboratorios: [1],
};

/** Fecha ISO a `dias` días de ahora (negativo = en el pasado). */
function enDias(dias: number): string {
  return new Date(Date.now() + dias * DIA).toISOString();
}

const solicitud = (extra: Record<string, unknown> = {}) => ({
  recursos: [1, 2],
  fechaDevolucionEsperada: enDias(2),
  proposito: 'Práctica de redes',
  ...extra,
});

/** Usuario ACTIVO sin mora, dos recursos DISPONIBLES de LAB-COMP y sin solicitudes repetidas. */
function prepararSolicitudValida(
  opciones: { usuarioId?: number; roles?: RolCodigo[]; recursos?: unknown[] } = {},
): void {
  db.usuario.findUnique.mockResolvedValue(
    filaUsuario({ id: opciones.usuarioId ?? 1, roles: opciones.roles ?? ['ESTUDIANTE'] }),
  );
  db.prestamo.count.mockResolvedValue(0);
  db.mora.count.mockResolvedValue(0);
  db.recurso.findMany.mockResolvedValue(
    opciones.recursos ?? [
      filaRecurso({ id: 1 }),
      filaRecurso({ id: 2, codigoInterno: 'COMP-LAP-002', numeroSerie: 'DL5440-0002' }),
    ],
  );
  db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
  db.detallePrestamo.findMany.mockResolvedValue([]);
}

/** Préstamo PENDIENTE de LAB-COMP listo para aprobar por el Encargado (asignación vigente). */
function prepararAprobacion(prestamo = filaPrestamo({ id: 5, recursos: [1, 2] })): void {
  db.prestamo.findUnique.mockResolvedValue(prestamo);
  db.laboratorioEncargado.findFirst.mockResolvedValue({ id: 1 });
  db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: prestamo.solicitanteId }));
  db.prestamo.count.mockResolvedValue(0);
  db.mora.count.mockResolvedValue(0);
  db.prestamo.updateMany.mockResolvedValueOnce({ count: 1 });
  db.recurso.findMany.mockResolvedValue(
    prestamo.detalles.map(({ recursoId }) => ({
      id: recursoId,
      codigoInterno: `COMP-LAP-00${recursoId}`,
      estado: 'DISPONIBLE',
    })),
  );
  db.recurso.updateMany.mockResolvedValue({ count: prestamo.detalles.length });
  db.detallePrestamo.updateMany.mockResolvedValue({ count: prestamo.detalles.length });
  db.prestamo.findUniqueOrThrow.mockResolvedValue(
    filaPrestamo({ id: prestamo.id, estado: 'ACTIVO', revisadoPorId: 3, recursos: [1, 2] }),
  );
}

beforeEach(() => {
  reiniciarPrismaFalso(db);
  // marcarPrestamosVencidos() (listados) no cambia nada salvo que el test lo indique.
  db.prestamo.updateMany.mockResolvedValue({ count: 0 });
});

// =============================================================================================
// E5.01 — POST /api/prestamos
// =============================================================================================

describe('POST /api/prestamos (E5.01)', () => {
  it('crea un préstamo PENDIENTE con múltiples recursos (201)', async () => {
    prepararSolicitudValida();
    db.prestamo.create.mockResolvedValue(filaPrestamo({ id: 7, recursos: [1, 2] }));

    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud());

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ id: 7, estado: 'PENDIENTE', laboratorioId: 1 });
    expect(res.body.data.detalles).toHaveLength(2);
    expect(res.body.data.detalles[0]).toMatchObject({ recursoId: 1, estado: 'PENDIENTE' });

    const { data } = db.prestamo.create.mock.calls[0]![0];
    expect(data).toMatchObject({
      solicitanteId: 1,
      rolSolicitante: 'ESTUDIANTE',
      laboratorioId: 1,
      proposito: 'Práctica de redes',
      detalles: { create: [{ recursoId: 1 }, { recursoId: 2 }] },
    });
    expect(data.fechaSolicitud).toBeInstanceOf(Date);
    expect(data.fechaDevolucionEsperada.getTime()).toBeGreaterThan(data.fechaSolicitud.getTime());
    // W12: el estado se lee de la BD, no del token.
    expect(db.usuario.findUnique.mock.calls[0]![0].where).toEqual({ id: 1 });
    expect(db.recurso.findMany.mock.calls[0]![0].where).toEqual({ id: { in: [1, 2] } });
  });

  it('rechaza la solicitud si un recurso ya está prestado (400)', async () => {
    prepararSolicitudValida({
      recursos: [
        filaRecurso({ id: 1 }),
        filaRecurso({ id: 2, codigoInterno: 'COMP-LAP-002', estado: 'PRESTADO' }),
      ],
    });

    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud());

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      codigo: 'PRESTAMO_RECURSO_NO_DISPONIBLE',
      detalles: { recursos: [{ id: 2, codigoInterno: 'COMP-LAP-002', estado: 'PRESTADO' }] },
    });
    expect(db.prestamo.create).not.toHaveBeenCalled();
  });

  it('rechaza la solicitud si el usuario tiene mora activa (400)', async () => {
    prepararSolicitudValida();
    db.mora.count.mockResolvedValue(1);

    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud());

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      codigo: 'USUARIO_CON_MORA',
      detalles: { morasPendientes: 1 },
    });
    expect(db.mora.count).toHaveBeenCalledWith({ where: { usuarioId: 1, estado: 'PENDIENTE' } });
    expect(db.prestamo.create).not.toHaveBeenCalled();
  });

  it('rechaza la solicitud si el usuario tiene préstamos vencidos sin devolver (400)', async () => {
    prepararSolicitudValida();
    db.prestamo.count.mockResolvedValue(1);

    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud());

    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('USUARIO_CON_PRESTAMOS_VENCIDOS');
    // Cuenta los VENCIDOS y también los ACTIVOS fuera de plazo (no depende del job).
    expect(db.prestamo.count).toHaveBeenCalledWith({
      where: {
        solicitanteId: 1,
        OR: [
          { estado: 'VENCIDO' },
          { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: expect.any(Date) } },
        ],
      },
    });
    expect(db.prestamo.create).not.toHaveBeenCalled();
  });

  it('W12: un usuario bloqueado con el token aún vigente no puede solicitar (403)', async () => {
    prepararSolicitudValida();
    db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: 1, estado: 'BLOQUEADO' }));

    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud());

    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({
      codigo: 'USUARIO_NO_ACTIVO',
      detalles: { estado: 'BLOQUEADO' },
    });
    expect(db.prestamo.create).not.toHaveBeenCalled();
  });

  it('solo Estudiantes y Docentes solicitan: el Administrador tampoco (403) y sin token 401', async () => {
    const otros = [
      USUARIOS.administrador,
      USUARIOS.encargadoComputacion,
      USUARIOS.auditor,
      USUARIOS.soporte,
    ];
    for (const usuario of otros) {
      const res = await request(app)
        .post('/api/prestamos')
        .set('Authorization', bearer(usuario))
        .send(solicitud());
      expect(res.status).toBe(403);
      expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
    }
    const sinToken = await request(app).post('/api/prestamos').send(solicitud());

    expect(sinToken.status).toBe(401);
    expect(db.usuario.findUnique).not.toHaveBeenCalled();
    expect(db.prestamo.create).not.toHaveBeenCalled();
  });

  it('Conflicto 3: con doble rol hay que indicar rolSolicitante y se guarda en el préstamo', async () => {
    const token = bearer(USUARIOS.dobleRol); // id 8, ESTUDIANTE + DOCENTE
    prepararSolicitudValida({ usuarioId: 8, roles: ['ESTUDIANTE', 'DOCENTE'] });
    db.prestamo.create.mockResolvedValue(filaPrestamo({ id: 8, solicitanteId: 8 }));

    const sinRol = await request(app)
      .post('/api/prestamos')
      .set('Authorization', token)
      .send(solicitud());
    // 6 días: supera el plazo de Estudiante (3) pero no el de Docente (7).
    const comoDocente = await request(app)
      .post('/api/prestamos')
      .set('Authorization', token)
      .send(solicitud({ rolSolicitante: 'DOCENTE', fechaDevolucionEsperada: enDias(6) }));

    expect(sinRol.status).toBe(400);
    expect(sinRol.body.error.codigo).toBe('ROL_SOLICITANTE_REQUERIDO');
    expect(comoDocente.status).toBe(201);
    expect(db.prestamo.create).toHaveBeenCalledTimes(1);
    expect(db.prestamo.create.mock.calls[0]![0].data).toMatchObject({
      solicitanteId: 8,
      rolSolicitante: 'DOCENTE',
    });
  });

  it('Conflicto 3: no se puede solicitar con un rol que el usuario no tiene en la BD (403)', async () => {
    prepararSolicitudValida({ roles: ['ESTUDIANTE'] });

    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud({ rolSolicitante: 'DOCENTE' }));

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('ROL_SOLICITANTE_NO_ASIGNADO');
    expect(db.prestamo.create).not.toHaveBeenCalled();
  });

  it('aplica el plazo máximo por rol, la fecha futura y el máximo de recursos de la configuración (400)', async () => {
    prepararSolicitudValida();

    const plazo = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud({ fechaDevolucionEsperada: enDias(4) }));
    const pasada = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud({ fechaDevolucionEsperada: enDias(-1) }));
    db.configuracionSistema.findUnique.mockResolvedValue({
      diasMaxPrestamoEstudiante: 3,
      diasMaxPrestamoDocente: 7,
      maxRecursosPorPrestamo: 1,
      diasGracia: 0,
      montoMoraPorDia: '1.00',
    });
    const demasiados = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud());

    expect(plazo.status).toBe(400);
    expect(plazo.body.error).toMatchObject({
      codigo: 'PRESTAMO_PLAZO_EXCEDIDO',
      detalles: { diasMaximos: 3, rolSolicitante: 'ESTUDIANTE' },
    });
    expect(pasada.status).toBe(400);
    expect(pasada.body.error.codigo).toBe('FECHA_DEVOLUCION_INVALIDA');
    expect(demasiados.status).toBe(400);
    expect(demasiados.body.error).toMatchObject({
      codigo: 'PRESTAMO_DEMASIADOS_RECURSOS',
      detalles: { maximo: 1 },
    });
    expect(db.prestamo.create).not.toHaveBeenCalled();
  });

  it('decisión 3: recursos de un solo laboratorio, existente y activo', async () => {
    prepararSolicitudValida({
      recursos: [filaRecurso({ id: 1 }), filaRecurso({ id: 6, laboratorioId: 2 })],
    });
    const variosLaboratorios = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud({ recursos: [1, 6] }));

    db.recurso.findMany.mockResolvedValue([filaRecurso({ id: 1 })]);
    const inexistente = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud({ recursos: [1, 99] }));

    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1, activo: false }));
    const laboratorioInactivo = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud({ recursos: [1] }));

    expect(variosLaboratorios.status).toBe(400);
    expect(variosLaboratorios.body.error).toMatchObject({
      codigo: 'PRESTAMO_VARIOS_LABORATORIOS',
      detalles: { laboratorios: [1, 2] },
    });
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.error).toMatchObject({
      codigo: 'RECURSO_NO_ENCONTRADO',
      detalles: { recursos: [99] },
    });
    expect(laboratorioInactivo.status).toBe(409);
    expect(laboratorioInactivo.body.error.codigo).toBe('LABORATORIO_INACTIVO');
    expect(db.prestamo.create).not.toHaveBeenCalled();
  });

  it('no repite una solicitud pendiente del mismo recurso por el mismo usuario (409)', async () => {
    prepararSolicitudValida();
    db.detallePrestamo.findMany.mockResolvedValue([{ prestamoId: 4, recursoId: 2 }]);

    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', ESTUDIANTE)
      .send(solicitud());

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      codigo: 'SOLICITUD_DUPLICADA',
      detalles: { prestamos: [4], recursos: [2] },
    });
    expect(db.detallePrestamo.findMany.mock.calls[0]![0].where).toEqual({
      recursoId: { in: [1, 2] },
      estado: 'PENDIENTE',
      prestamo: { solicitanteId: 1 },
    });
    expect(db.prestamo.create).not.toHaveBeenCalled();
  });

  it('valida el cuerpo: recursos vacíos o repetidos, fecha sin zona y campos extra (400)', async () => {
    const enviar = (cuerpo: Record<string, unknown>) =>
      request(app).post('/api/prestamos').set('Authorization', ESTUDIANTE).send(cuerpo);

    const vacio = await enviar(solicitud({ recursos: [] }));
    const repetidos = await enviar(solicitud({ recursos: [1, 1] }));
    const sinZona = await enviar(solicitud({ fechaDevolucionEsperada: '2026-12-20 10:00' }));
    const extra = await enviar(solicitud({ estado: 'ACTIVO' }));

    for (const res of [vacio, repetidos, sinZona, extra]) {
      expect(res.status).toBe(400);
      expect(res.body.error.codigo).toBe('VALIDACION_ERROR');
    }
    expect(vacio.body.error.detalles).toContainEqual({
      campo: 'recursos',
      mensaje: 'Debe solicitar al menos un recurso.',
    });
    expect(sinZona.body.error.detalles[0].campo).toBe('fechaDevolucionEsperada');
    expect(db.usuario.findUnique).not.toHaveBeenCalled();
  });
});

// =============================================================================================
// Consulta — GET /api/prestamos y GET /api/prestamos/:id
// =============================================================================================

describe('GET /api/prestamos', () => {
  it('el Estudiante solo ve sus préstamos y se marcan los vencidos antes de consultar', async () => {
    db.prestamo.findMany.mockResolvedValue([filaPrestamo({ id: 3 })]);
    db.prestamo.count.mockResolvedValue(1);

    const res = await request(app).get('/api/prestamos').set('Authorization', ESTUDIANTE);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta).toEqual({ pagina: 1, porPagina: 20, total: 1 });
    const consulta = db.prestamo.findMany.mock.calls[0]![0];
    expect(consulta.where).toEqual({ solicitanteId: 1 });
    expect(consulta.orderBy).toEqual([{ fechaSolicitud: 'desc' }, { id: 'desc' }]);
    expect(db.prestamo.count).toHaveBeenCalledWith({ where: { solicitanteId: 1 } });
    // Conflicto 5: ACTIVO con la fecha pasada → VENCIDO.
    expect(db.prestamo.updateMany).toHaveBeenCalledWith({
      where: { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: expect.any(Date) } },
      data: { estado: 'VENCIDO' },
    });
  });

  it('el Encargado ve los de su laboratorio y los suyos; con propios=true solo los suyos', async () => {
    db.prestamo.findMany.mockResolvedValue([]);
    db.prestamo.count.mockResolvedValue(0);

    await request(app).get('/api/prestamos?estado=PENDIENTE').set('Authorization', ENCARGADO_COMP);
    await request(app).get('/api/prestamos?propios=true').set('Authorization', ENCARGADO_COMP);

    expect(db.prestamo.findMany.mock.calls[0]![0].where).toEqual({
      OR: [{ solicitanteId: 3 }, { laboratorioId: { in: [1] } }],
      estado: 'PENDIENTE',
    });
    expect(db.prestamo.findMany.mock.calls[1]![0].where).toEqual({ solicitanteId: 3 });
  });

  it('el Auditor y el Administrador ven todos (filtro por laboratorio); Soporte Técnico no accede (403)', async () => {
    db.prestamo.findMany.mockResolvedValue([]);
    db.prestamo.count.mockResolvedValue(0);

    const auditor = await request(app)
      .get('/api/prestamos?laboratorioId=2')
      .set('Authorization', bearer(USUARIOS.auditor));
    const admin = await request(app).get('/api/prestamos').set('Authorization', ADMIN);
    const soporte = await request(app)
      .get('/api/prestamos')
      .set('Authorization', bearer(USUARIOS.soporte));

    expect(auditor.status).toBe(200);
    expect(admin.status).toBe(200);
    expect(db.prestamo.findMany.mock.calls[0]![0].where).toEqual({ laboratorioId: 2 });
    expect(db.prestamo.findMany.mock.calls[1]![0].where).toEqual({});
    expect(soporte.status).toBe(403);
    expect(soporte.body.error.codigo).toBe('ROL_INSUFICIENTE');
  });

  it('valida los filtros (400)', async () => {
    const res = await request(app).get('/api/prestamos?estado=PERDIDO').set('Authorization', ADMIN);
    expect(res.status).toBe(400);
    expect(db.prestamo.findMany).not.toHaveBeenCalled();
  });
});

describe('GET /api/prestamos/:id', () => {
  it('devuelve el préstamo propio con la mora estimada si está fuera de plazo', async () => {
    db.prestamo.findUnique.mockResolvedValue(
      filaPrestamo({
        id: 3,
        estado: 'VENCIDO',
        fechaDevolucionEsperada: new Date(Date.now() - 2 * DIA + 60_000),
      }),
    );

    const res = await request(app).get('/api/prestamos/3').set('Authorization', ESTUDIANTE);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: 3, estado: 'VENCIDO' });
    // Configuración por defecto: 0 días de gracia y 1,00 por día.
    expect(res.body.data.moraEstimada).toEqual({
      diasRetraso: 2,
      diasCobrables: 2,
      montoPorDia: 1,
      montoTotal: 2,
    });
  });

  it('no muestra préstamos ajenos ni de otros laboratorios (403) y da 404 si no existe', async () => {
    db.prestamo.findUnique
      .mockResolvedValueOnce(filaPrestamo({ id: 4, solicitanteId: 2 }))
      .mockResolvedValueOnce(filaPrestamo({ id: 5, laboratorioId: 2 }))
      .mockResolvedValueOnce(filaPrestamo({ id: 5, laboratorioId: 1, estado: 'COMPLETADO' }))
      .mockResolvedValueOnce(null);

    const ajeno = await request(app).get('/api/prestamos/4').set('Authorization', ESTUDIANTE);
    const otroLab = await request(app).get('/api/prestamos/5').set('Authorization', ENCARGADO_COMP);
    const suLab = await request(app).get('/api/prestamos/5').set('Authorization', ENCARGADO_COMP);
    const noExiste = await request(app).get('/api/prestamos/99').set('Authorization', ADMIN);

    expect(ajeno.status).toBe(403);
    expect(ajeno.body.error.codigo).toBe('PRESTAMO_FUERA_DE_ALCANCE');
    expect(otroLab.status).toBe(403);
    expect(suLab.status).toBe(200);
    expect(suLab.body.data.moraEstimada).toBeNull();
    expect(noExiste.status).toBe(404);
    expect(noExiste.body.error.codigo).toBe('PRESTAMO_NO_ENCONTRADO');
  });
});

// =============================================================================================
// E5.02 — PUT /api/prestamos/:id/aprobar y /rechazar
// =============================================================================================

describe('PUT /api/prestamos/:id/aprobar (E5.02)', () => {
  it('aprobación exitosa por el Encargado del laboratorio correcto: ACTIVO y recursos PRESTADOS', async () => {
    prepararAprobacion();

    const res = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ENCARGADO_COMP)
      .send();

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: 5, estado: 'ACTIVO', revisadoPorId: 3 });
    expect(res.body.data.detalles.map((d: { estado: string }) => d.estado)).toEqual([
      'ACTIVO',
      'ACTIVO',
    ]);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    // W15: asignación vigente comprobada en la BD.
    expect(db.laboratorioEncargado.findFirst).toHaveBeenCalledWith({
      where: { laboratorioId: 1, usuarioId: 3, fechaFin: null, usuario: { estado: 'ACTIVO' } },
      select: { id: true },
    });
    // UPDATE condicionados (concurrencia).
    expect(db.prestamo.updateMany).toHaveBeenCalledWith({
      where: { id: 5, estado: 'PENDIENTE' },
      data: { estado: 'ACTIVO', revisadoPorId: 3, fechaRevision: expect.any(Date) },
    });
    expect(db.recurso.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [1, 2] }, estado: 'DISPONIBLE' },
      data: { estado: 'PRESTADO' },
    });
    expect(db.detallePrestamo.updateMany).toHaveBeenCalledWith({
      where: { prestamoId: 5, estado: 'PENDIENTE' },
      data: { estado: 'ACTIVO' },
    });
    // F6.03: aprobación y cambio de estado de cada recurso, en la misma transacción.
    expect(accionesAuditadas(db)).toEqual([
      'PRESTAMO_APROBADO',
      'RECURSO_ESTADO_CAMBIADO',
      'RECURSO_ESTADO_CAMBIADO',
    ]);
    expect(entradasAuditoria(db)[1]).toMatchObject({
      usuarioId: 3,
      entidad: 'RECURSO',
      entidadId: '1',
      detalles: { anterior: 'DISPONIBLE', nuevo: 'PRESTADO', prestamoId: 5 },
    });
  });

  it('el Administrador aprueba en cualquier laboratorio sin consultar asignaciones', async () => {
    prepararAprobacion(filaPrestamo({ id: 6, laboratorioId: 2, recursos: [6] }));

    const res = await request(app).put('/api/prestamos/6/aprobar').set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(db.laboratorioEncargado.findFirst).not.toHaveBeenCalled();
    expect(db.prestamo.updateMany.mock.calls[0]![0].data.revisadoPorId).toBe(5);
  });

  it('un Estudiante (ni Docente, Auditor o Soporte) puede aprobar o rechazar (403)', async () => {
    const sinPermiso = [USUARIOS.estudiante, USUARIOS.docente, USUARIOS.auditor, USUARIOS.soporte];
    for (const usuario of sinPermiso) {
      const aprobar = await request(app)
        .put('/api/prestamos/5/aprobar')
        .set('Authorization', bearer(usuario));
      const rechazar = await request(app)
        .put('/api/prestamos/5/rechazar')
        .set('Authorization', bearer(usuario))
        .send({ motivo: 'No' });
      expect(aprobar.status).toBe(403);
      expect(aprobar.body.error.codigo).toBe('ROL_INSUFICIENTE');
      expect(rechazar.status).toBe(403);
    }
    expect(db.prestamo.findUnique).not.toHaveBeenCalled();
  });

  it('Conflicto 1: un Encargado no aprueba su propio préstamo (403)', async () => {
    prepararAprobacion(filaPrestamo({ id: 5, solicitanteId: 3, rolSolicitante: 'DOCENTE' }));

    const res = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', bearer(ENCARGADO_DOCENTE));

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('REVISION_PROPIA_PROHIBIDA');
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('Conflicto 2: un Encargado de otro laboratorio no aprueba (403)', async () => {
    prepararAprobacion(filaPrestamo({ id: 5, laboratorioId: 2 }));

    const res = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ENCARGADO_COMP);

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('LABORATORIO_FUERA_DE_ALCANCE');
    expect(db.laboratorioEncargado.findFirst).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('W15: un Encargado desasignado con el token aún vigente no aprueba (403)', async () => {
    prepararAprobacion();
    db.laboratorioEncargado.findFirst.mockResolvedValue(null);

    const res = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ENCARGADO_COMP);

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('ENCARGADO_NO_VIGENTE');
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('no aprueba solicitudes que no están pendientes ni las que otra persona acaba de revisar (409)', async () => {
    prepararAprobacion(filaPrestamo({ id: 5, estado: 'RECHAZADO' }));
    const yaRechazada = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ENCARGADO_COMP);

    reiniciarPrismaFalso(db);
    prepararAprobacion();
    db.prestamo.updateMany.mockReset();
    db.prestamo.updateMany.mockResolvedValue({ count: 0 }); // otra transacción se adelantó
    const concurrente = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ENCARGADO_COMP);

    expect(yaRechazada.status).toBe(409);
    expect(yaRechazada.body.error).toMatchObject({
      codigo: 'PRESTAMO_NO_PENDIENTE',
      detalles: { estado: 'RECHAZADO' },
    });
    expect(concurrente.status).toBe(409);
    expect(concurrente.body.error.codigo).toBe('PRESTAMO_NO_PENDIENTE');
    expect(db.recurso.updateMany).not.toHaveBeenCalled();
  });

  it('evita la doble asignación: si un recurso ya se prestó en otra solicitud, 409 y no se marca nada', async () => {
    prepararAprobacion();
    db.recurso.findMany.mockResolvedValue([
      { id: 1, codigoInterno: 'COMP-LAP-001', estado: 'DISPONIBLE' },
      { id: 2, codigoInterno: 'COMP-LAP-002', estado: 'PRESTADO' },
    ]);

    const res = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ENCARGADO_COMP);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      codigo: 'RECURSO_YA_NO_DISPONIBLE',
      detalles: { recursos: [{ id: 2, codigoInterno: 'COMP-LAP-002', estado: 'PRESTADO' }] },
    });
    expect(db.recurso.updateMany).not.toHaveBeenCalled();
    expect(db.detallePrestamo.updateMany).not.toHaveBeenCalled();
  });

  it('si una aprobación concurrente presta un recurso entre la lectura y el UPDATE, revierte (409)', async () => {
    prepararAprobacion();
    db.recurso.updateMany.mockResolvedValue({ count: 1 }); // solo 1 de 2 seguía DISPONIBLE

    const res = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ENCARGADO_COMP);

    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('RECURSO_YA_NO_DISPONIBLE');
    expect(db.detallePrestamo.updateMany).not.toHaveBeenCalled();
    expect(db.prestamo.findUniqueOrThrow).not.toHaveBeenCalled();
    // F6.03: una aprobación revertida no deja registro en la bitácora.
    expect(db.auditoria.createMany).not.toHaveBeenCalled();
  });

  it('no aprueba si el solicitante es moroso o si la fecha esperada ya pasó (409)', async () => {
    prepararAprobacion();
    db.mora.count.mockResolvedValue(1);
    const moroso = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ENCARGADO_COMP);

    reiniciarPrismaFalso(db);
    prepararAprobacion(
      filaPrestamo({ id: 5, fechaDevolucionEsperada: new Date(Date.now() - DIA) }),
    );
    const vencida = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ENCARGADO_COMP);

    expect(moroso.status).toBe(409);
    expect(moroso.body.error).toMatchObject({
      codigo: 'SOLICITANTE_CON_MORA',
      detalles: { prestamosVencidos: 0, morasPendientes: 1 },
    });
    expect(vencida.status).toBe(409);
    expect(vencida.body.error.codigo).toBe('PRESTAMO_FECHA_VENCIDA');
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('404 si el préstamo no existe y 400 si se envían campos', async () => {
    db.prestamo.findUnique.mockResolvedValue(null);

    const noExiste = await request(app).put('/api/prestamos/99/aprobar').set('Authorization', ADMIN);
    const conCampos = await request(app)
      .put('/api/prestamos/5/aprobar')
      .set('Authorization', ADMIN)
      .send({ estado: 'ACTIVO' });

    expect(noExiste.status).toBe(404);
    expect(noExiste.body.error.codigo).toBe('PRESTAMO_NO_ENCONTRADO');
    expect(conCampos.status).toBe(400);
  });
});

describe('PUT /api/prestamos/:id/rechazar (E5.02)', () => {
  it('rechaza con motivo: RECHAZADO, motivo guardado y detalles RECHAZADOS', async () => {
    db.prestamo.findUnique.mockResolvedValue(filaPrestamo({ id: 5, recursos: [1, 2] }));
    db.laboratorioEncargado.findFirst.mockResolvedValue({ id: 1 });
    db.prestamo.updateMany.mockResolvedValueOnce({ count: 1 });
    db.detallePrestamo.updateMany.mockResolvedValue({ count: 2 });
    db.prestamo.findUniqueOrThrow.mockResolvedValue(
      filaPrestamo({
        id: 5,
        estado: 'RECHAZADO',
        motivoRechazo: 'El equipo está reservado para una práctica',
        revisadoPorId: 3,
        recursos: [1, 2],
      }),
    );

    const res = await request(app)
      .put('/api/prestamos/5/rechazar')
      .set('Authorization', ENCARGADO_COMP)
      .send({ motivo: '  El equipo está reservado para una práctica ' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      estado: 'RECHAZADO',
      motivoRechazo: 'El equipo está reservado para una práctica',
    });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.prestamo.updateMany).toHaveBeenCalledWith({
      where: { id: 5, estado: 'PENDIENTE' },
      data: {
        estado: 'RECHAZADO',
        motivoRechazo: 'El equipo está reservado para una práctica',
        revisadoPorId: 3,
        fechaRevision: expect.any(Date),
      },
    });
    expect(db.detallePrestamo.updateMany).toHaveBeenCalledWith({
      where: { prestamoId: 5, estado: 'PENDIENTE' },
      data: { estado: 'RECHAZADO' },
    });
    // Rechazar no toca los recursos.
    expect(db.recurso.updateMany).not.toHaveBeenCalled();
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: 3,
        accion: 'PRESTAMO_RECHAZADO',
        entidadId: '5',
        detalles: { laboratorioId: 1, motivo: 'El equipo está reservado para una práctica' },
      }),
    ]);
  });

  it('exige motivo (400) y tampoco deja rechazar el propio préstamo (403)', async () => {
    db.prestamo.findUnique.mockResolvedValue(filaPrestamo({ id: 5, solicitanteId: 3 }));

    const sinMotivo = await request(app)
      .put('/api/prestamos/5/rechazar')
      .set('Authorization', ENCARGADO_COMP)
      .send({ motivo: '   ' });
    const propio = await request(app)
      .put('/api/prestamos/5/rechazar')
      .set('Authorization', bearer(ENCARGADO_DOCENTE))
      .send({ motivo: 'Ya no lo necesito' });

    expect(sinMotivo.status).toBe(400);
    expect(sinMotivo.body.error.detalles[0].campo).toBe('motivo');
    expect(propio.status).toBe(403);
    expect(propio.body.error.codigo).toBe('REVISION_PROPIA_PROHIBIDA');
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
