/**
 * D4.01 — Laboratorios y asignación de encargados (Conflictos 2 y 8).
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
import {
  bearer,
  filaAsignacion,
  filaLaboratorio,
  filaUsuario,
  USUARIOS,
} from './helpers/fabricas';
import {
  accionesAuditadas,
  entradasAuditoria,
  reiniciarPrismaFalso,
  type PrismaFalso,
} from './helpers/prisma-falso';

const db = prisma as unknown as PrismaFalso;
const ADMIN = bearer(USUARIOS.administrador);

beforeEach(() => {
  reiniciarPrismaFalso(db);
});

describe('POST /api/laboratorios (solo Administrador)', () => {
  it('el Administrador crea un laboratorio con el código en mayúsculas (201)', async () => {
    db.laboratorio.findFirst.mockResolvedValue(null);
    db.laboratorio.create.mockResolvedValue(
      filaLaboratorio({ id: 3, codigo: 'LAB-FIS', nombre: 'Laboratorio de Física' }),
    );

    const res = await request(app)
      .post('/api/laboratorios')
      .set('Authorization', ADMIN)
      .send({ codigo: ' lab-fis ', nombre: 'Laboratorio de Física', ubicacion: 'Bloque C' });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ id: 3, codigo: 'LAB-FIS', activo: true });
    expect(db.laboratorio.create.mock.calls[0]![0].data).toEqual({
      codigo: 'LAB-FIS',
      nombre: 'Laboratorio de Física',
      ubicacion: 'Bloque C',
      descripcion: undefined,
    });
  });

  it('un Estudiante no puede crear laboratorios (403)', async () => {
    const res = await request(app)
      .post('/api/laboratorios')
      .set('Authorization', bearer(USUARIOS.estudiante))
      .send({ codigo: 'LAB-FIS', nombre: 'Laboratorio de Física' });

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
    expect(db.laboratorio.create).not.toHaveBeenCalled();
  });

  it('tampoco pueden crearlos el Encargado, el Auditor ni Soporte Técnico (403)', async () => {
    for (const usuario of [USUARIOS.encargadoComputacion, USUARIOS.auditor, USUARIOS.soporte]) {
      const res = await request(app)
        .post('/api/laboratorios')
        .set('Authorization', bearer(usuario))
        .send({ codigo: 'LAB-FIS', nombre: 'Laboratorio de Física' });
      expect(res.status).toBe(403);
    }
  });

  it('rechaza código o nombre duplicados (409)', async () => {
    db.laboratorio.findFirst
      .mockResolvedValueOnce({ codigo: 'LAB-COMP', nombre: 'Otro nombre' })
      .mockResolvedValueOnce({ codigo: 'LAB-X', nombre: 'Laboratorio de Física' });

    const codigo = await request(app)
      .post('/api/laboratorios')
      .set('Authorization', ADMIN)
      .send({ codigo: 'LAB-COMP', nombre: 'Nuevo' });
    const nombre = await request(app)
      .post('/api/laboratorios')
      .set('Authorization', ADMIN)
      .send({ codigo: 'LAB-NUEVO', nombre: 'laboratorio de física' });

    expect(codigo.status).toBe(409);
    expect(codigo.body.error.codigo).toBe('LABORATORIO_CODIGO_DUPLICADO');
    expect(nombre.status).toBe(409);
    expect(nombre.body.error.codigo).toBe('LABORATORIO_NOMBRE_DUPLICADO');
    expect(db.laboratorio.create).not.toHaveBeenCalled();
  });

  it('valida el formato del código (400)', async () => {
    const res = await request(app)
      .post('/api/laboratorios')
      .set('Authorization', ADMIN)
      .send({ codigo: 'LAB COMP', nombre: 'X' });

    expect(res.status).toBe(400);
    expect(res.body.error.detalles[0].campo).toBe('codigo');
  });
});

describe('GET /api/laboratorios', () => {
  it('lista los laboratorios a cualquier usuario autenticado (200)', async () => {
    db.laboratorio.findMany.mockResolvedValue([
      filaLaboratorio({ id: 1 }),
      filaLaboratorio({ id: 2 }),
    ]);
    db.laboratorio.count.mockResolvedValue(2);
    const lectores = [USUARIOS.estudiante, USUARIOS.docente, USUARIOS.auditor, USUARIOS.soporte];

    for (const usuario of lectores) {
      const res = await request(app).get('/api/laboratorios').set('Authorization', bearer(usuario));
      expect(res.status).toBe(200);
      expect(res.body.data.map((l: { codigo: string }) => l.codigo)).toEqual([
        'LAB-COMP',
        'LAB-ELEC',
      ]);
      expect(res.body.meta).toEqual({ pagina: 1, porPagina: 20, total: 2 });
    }
  });

  it('filtra por activo y texto', async () => {
    db.laboratorio.findMany.mockResolvedValue([]);
    db.laboratorio.count.mockResolvedValue(0);

    await request(app)
      .get('/api/laboratorios?activo=true&busqueda=elec')
      .set('Authorization', bearer(USUARIOS.estudiante));

    const { where } = db.laboratorio.findMany.mock.calls[0]![0];
    expect(where.activo).toBe(true);
    expect(where.OR).toHaveLength(3);
  });

  it('GET /:id responde 404 si el laboratorio no existe', async () => {
    db.laboratorio.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .get('/api/laboratorios/99')
      .set('Authorization', bearer(USUARIOS.docente));

    expect(res.status).toBe(404);
    expect(res.body.error.codigo).toBe('LABORATORIO_NO_ENCONTRADO');
  });
});

describe('PUT y DELETE /api/laboratorios/:id (solo Administrador)', () => {
  it('edita los datos sin consultar préstamos si no se desactiva', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.laboratorio.findFirst.mockResolvedValue(null);
    db.laboratorio.update.mockResolvedValue(
      filaLaboratorio({ id: 1, ubicacion: 'Bloque A, 301' }),
    );

    const res = await request(app)
      .put('/api/laboratorios/1')
      .set('Authorization', ADMIN)
      .send({ ubicacion: 'Bloque A, 301' });

    expect(res.status).toBe(200);
    expect(res.body.data.ubicacion).toBe('Bloque A, 301');
    expect(db.prestamo.count).not.toHaveBeenCalled();
    expect(db.laboratorioEncargado.updateMany).not.toHaveBeenCalled();
  });

  it('no desactiva un laboratorio con préstamos abiertos (409)', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.prestamo.count.mockResolvedValue(2);

    const res = await request(app).delete('/api/laboratorios/1').set('Authorization', ADMIN);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      codigo: 'LABORATORIO_CON_PRESTAMOS_ABIERTOS',
      detalles: { prestamosAbiertos: 2 },
    });
    expect(db.prestamo.count).toHaveBeenCalledWith({
      where: { laboratorioId: 1, estado: { in: ['PENDIENTE', 'ACTIVO', 'VENCIDO'] } },
    });
    expect(db.laboratorio.update).not.toHaveBeenCalled();
  });

  it('DELETE desactiva (baja lógica) y cierra las asignaciones vigentes en una transacción', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 2 }));
    db.prestamo.count.mockResolvedValue(0);
    db.laboratorioEncargado.updateMany.mockResolvedValue({ count: 1 });
    db.laboratorio.update.mockResolvedValue(filaLaboratorio({ id: 2, activo: false }));

    const res = await request(app).delete('/api/laboratorios/2').set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: 2, activo: false });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    const cierre = db.laboratorioEncargado.updateMany.mock.calls[0]![0];
    expect(cierre.where).toEqual({ laboratorioId: 2, fechaFin: null });
    expect(cierre.data.fechaFin).toBeInstanceOf(Date);
    expect(db.laboratorio.update.mock.calls[0]![0].data).toMatchObject({ activo: false });
    // F6.03: desactivación auditada a nombre del Administrador, con las asignaciones cerradas.
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: 5,
        accion: 'LABORATORIO_DESACTIVADO',
        entidadId: '2',
        detalles: { campos: ['activo'], asignacionesCerradas: 1 },
      }),
    ]);
  });

  it('un Encargado no puede editar laboratorios (403)', async () => {
    const res = await request(app)
      .put('/api/laboratorios/1')
      .set('Authorization', bearer(USUARIOS.encargadoComputacion))
      .send({ nombre: 'Mi laboratorio' });

    expect(res.status).toBe(403);
  });
});

describe('Encargados: /api/laboratorios/:laboratorioId/encargados', () => {
  const encargadoNuevo = filaUsuario({ id: 9, roles: ['ENCARGADO_LAB'] });

  it('el Administrador asigna un encargado (201)', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.usuario.findUnique.mockResolvedValue(encargadoNuevo);
    db.laboratorioEncargado.findFirst.mockResolvedValue(null);
    db.laboratorioEncargado.create.mockResolvedValue(filaAsignacion({ id: 7, usuarioId: 9 }));

    const res = await request(app)
      .post('/api/laboratorios/1/encargados')
      .set('Authorization', ADMIN)
      .send({ usuarioId: 9 });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ id: 7, laboratorioId: 1, usuarioId: 9, fechaFin: null });
    expect(db.laboratorioEncargado.create.mock.calls[0]![0].data).toEqual({
      laboratorioId: 1,
      usuarioId: 9,
    });
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: 5,
        accion: 'ENCARGADO_ASIGNADO',
        entidad: 'LABORATORIO_ENCARGADO',
        entidadId: '7',
        detalles: { laboratorioId: 1, encargadoId: 9 },
      }),
    ]);
  });

  it('rechaza a un usuario sin el rol ENCARGADO_LAB (400)', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: 2, roles: ['DOCENTE'] }));

    const res = await request(app)
      .post('/api/laboratorios/1/encargados')
      .set('Authorization', ADMIN)
      .send({ usuarioId: 2 });

    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('USUARIO_SIN_ROL_ENCARGADO');
    expect(db.laboratorioEncargado.create).not.toHaveBeenCalled();
  });

  it('rechaza usuarios no activos, laboratorios inactivos y asignaciones repetidas (409)', async () => {
    db.laboratorio.findUnique
      .mockResolvedValueOnce(filaLaboratorio({ id: 1 }))
      .mockResolvedValueOnce(filaLaboratorio({ id: 1, activo: false }))
      .mockResolvedValueOnce(filaLaboratorio({ id: 1 }));
    db.usuario.findUnique
      .mockResolvedValueOnce(filaUsuario({ id: 9, roles: ['ENCARGADO_LAB'], estado: 'BLOQUEADO' }))
      .mockResolvedValueOnce(encargadoNuevo);
    db.laboratorioEncargado.findFirst.mockResolvedValue({ id: 4 });
    const asignar = () =>
      request(app)
        .post('/api/laboratorios/1/encargados')
        .set('Authorization', ADMIN)
        .send({ usuarioId: 9 });

    const bloqueado = await asignar();
    const inactivo = await asignar();
    const repetido = await asignar();

    expect(bloqueado.status).toBe(409);
    expect(bloqueado.body.error.codigo).toBe('USUARIO_NO_ACTIVO');
    expect(inactivo.status).toBe(409);
    expect(inactivo.body.error.codigo).toBe('LABORATORIO_INACTIVO');
    expect(repetido.status).toBe(409);
    expect(repetido.body.error.codigo).toBe('ENCARGADO_YA_ASIGNADO');
    expect(db.laboratorioEncargado.create).not.toHaveBeenCalled();
  });

  it('valida el cuerpo: usuarioId debe ser un entero positivo (400)', async () => {
    const res = await request(app)
      .post('/api/laboratorios/1/encargados')
      .set('Authorization', ADMIN)
      .send({ usuarioId: '9' });

    expect(res.status).toBe(400);
  });

  it('un Encargado no puede asignar encargados (403)', async () => {
    const res = await request(app)
      .post('/api/laboratorios/1/encargados')
      .set('Authorization', bearer(USUARIOS.encargadoComputacion))
      .send({ usuarioId: 9 });

    expect(res.status).toBe(403);
  });

  it('no deja un laboratorio activo sin encargado (409 ULTIMO_ENCARGADO, Conflicto 8)', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.laboratorioEncargado.findFirst.mockResolvedValue({ id: 1 });
    db.laboratorioEncargado.count.mockResolvedValue(1);

    const res = await request(app)
      .delete('/api/laboratorios/1/encargados/3')
      .set('Authorization', ADMIN);

    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('ULTIMO_ENCARGADO');
    expect(db.laboratorioEncargado.update).not.toHaveBeenCalled();
  });

  it('desasigna cerrando la asignación con fechaFin (queda en el historial)', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.laboratorioEncargado.findFirst.mockResolvedValue({ id: 5 });
    db.laboratorioEncargado.count.mockResolvedValue(2);
    db.laboratorioEncargado.update.mockResolvedValue(
      filaAsignacion({ id: 5, usuarioId: 3, fechaFin: new Date('2026-12-08T12:00:00.000Z') }),
    );

    const res = await request(app)
      .delete('/api/laboratorios/1/encargados/3')
      .set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.data.fechaFin).toBe('2026-12-08T12:00:00.000Z');
    const llamada = db.laboratorioEncargado.update.mock.calls[0]![0];
    expect(llamada.where).toEqual({ id: 5 });
    expect(llamada.data.fechaFin).toBeInstanceOf(Date);
  });

  it('responde 404 si el usuario no es encargado vigente del laboratorio', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.laboratorioEncargado.findFirst.mockResolvedValue(null);

    const res = await request(app)
      .delete('/api/laboratorios/1/encargados/4')
      .set('Authorization', ADMIN);

    expect(res.status).toBe(404);
    expect(res.body.error.codigo).toBe('ASIGNACION_NO_ENCONTRADA');
  });

  it('sustituye al encargado en una transacción: cierra la vigente y crea la nueva', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.laboratorioEncargado.findFirst
      .mockResolvedValueOnce({ id: 1 }) // asignación vigente del saliente (usuario 3)
      .mockResolvedValueOnce(null); // el sustituto aún no está asignado
    db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: 4, roles: ['ENCARGADO_LAB'] }));
    db.laboratorioEncargado.update.mockResolvedValue(
      filaAsignacion({ id: 1, usuarioId: 3, fechaFin: new Date() }),
    );
    db.laboratorioEncargado.create.mockResolvedValue(filaAsignacion({ id: 2, usuarioId: 4 }));

    const res = await request(app)
      .put('/api/laboratorios/1/encargados/3')
      .set('Authorization', ADMIN)
      .send({ sustitutoId: 4 });

    expect(res.status).toBe(200);
    expect(res.body.data.saliente).toMatchObject({ id: 1, usuarioId: 3 });
    expect(res.body.data.saliente.fechaFin).not.toBeNull();
    expect(res.body.data.entrante).toMatchObject({ id: 2, usuarioId: 4, fechaFin: null });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.laboratorioEncargado.update.mock.calls[0]![0].where).toEqual({ id: 1 });
    expect(db.laboratorioEncargado.create.mock.calls[0]![0].data).toEqual({
      laboratorioId: 1,
      usuarioId: 4,
    });
    expect(accionesAuditadas(db)).toEqual(['ENCARGADO_SUSTITUIDO']);
    expect(entradasAuditoria(db)[0]!.detalles).toEqual({
      laboratorioId: 1,
      salienteId: 3,
      sustitutoId: 4,
      asignacionCerradaId: 1,
    });
  });

  it('el sustituto debe ser distinto del saliente (400)', async () => {
    const res = await request(app)
      .put('/api/laboratorios/1/encargados/3')
      .set('Authorization', ADMIN)
      .send({ sustitutoId: 3 });

    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('SUSTITUTO_IGUAL_AL_SALIENTE');
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('el Encargado ve los encargados de su laboratorio, pero no los de otro (403)', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.laboratorioEncargado.findMany.mockResolvedValue([filaAsignacion()]);
    const token = bearer(USUARIOS.encargadoComputacion);

    const propio = await request(app)
      .get('/api/laboratorios/1/encargados')
      .set('Authorization', token);
    const ajeno = await request(app)
      .get('/api/laboratorios/2/encargados')
      .set('Authorization', token);

    expect(propio.status).toBe(200);
    expect(propio.body.data).toHaveLength(1);
    expect(propio.body.data[0].usuario).not.toHaveProperty('contrasenaHash');
    expect(db.laboratorioEncargado.findMany.mock.calls[0]![0].where).toEqual({
      laboratorioId: 1,
      fechaFin: null,
    });
    expect(ajeno.status).toBe(403);
    expect(ajeno.body.error.codigo).toBe('LABORATORIO_FUERA_DE_ALCANCE');
  });

  it('el Auditor consulta el historial completo; el Estudiante no tiene acceso (403)', async () => {
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 2 }));
    db.laboratorioEncargado.findMany.mockResolvedValue([
      filaAsignacion({ id: 3, laboratorioId: 2, usuarioId: 4 }),
      filaAsignacion({ id: 2, laboratorioId: 2, usuarioId: 3, fechaFin: new Date() }),
    ]);

    const auditor = await request(app)
      .get('/api/laboratorios/2/encargados?historial=true')
      .set('Authorization', bearer(USUARIOS.auditor));
    const estudiante = await request(app)
      .get('/api/laboratorios/2/encargados')
      .set('Authorization', bearer(USUARIOS.estudiante));

    expect(auditor.status).toBe(200);
    expect(auditor.body.data).toHaveLength(2);
    expect(db.laboratorioEncargado.findMany.mock.calls[0]![0].where).toEqual({ laboratorioId: 2 });
    expect(estudiante.status).toBe(403);
    expect(estudiante.body.error.codigo).toBe('ROL_INSUFICIENTE');
  });
});
