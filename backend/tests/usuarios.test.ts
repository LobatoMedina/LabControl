/**
 * C3.03 — Gestión de usuarios: perfil propio, listado, creación, edición, roles y estado.
 * Test unitario de API: Prisma se sustituye por un cliente falso (no necesita PostgreSQL).
 */
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../prisma/prisma', async () => {
  const { crearPrismaFalso } = await import('./helpers/prisma-falso');
  return { prisma: crearPrismaFalso() };
});

import { prisma } from '../prisma/prisma';
import { app } from '../src/app';
import { bearer, filaUsuario, USUARIOS, type UsuarioPrueba } from './helpers/fabricas';
import { entradasAuditoria, reiniciarPrismaFalso, type PrismaFalso } from './helpers/prisma-falso';

const db = prisma as unknown as PrismaFalso;
const ADMIN = bearer(USUARIOS.administrador);
let hashActual: string;

beforeAll(async () => {
  hashActual = await bcrypt.hash('Actual2026!', 4);
});

beforeEach(() => {
  reiniciarPrismaFalso(db);
});

const nuevoUsuario = {
  nombre: 'Pedro',
  apellido: 'Luna',
  correo: 'Pedro.Luna@UniHelp.edu',
  contrasena: 'Docente2026!',
  roles: ['DOCENTE'],
};

describe('GET /api/usuarios/me', () => {
  it('devuelve el perfil del usuario autenticado sin contrasenaHash', async () => {
    const correo = 'encargado.computacion@unihelp.edu';
    db.usuario.findUnique.mockResolvedValue(
      filaUsuario({ ...USUARIOS.encargadoComputacion, correo }),
    );

    const res = await request(app)
      .get('/api/usuarios/me')
      .set('Authorization', bearer(USUARIOS.encargadoComputacion));

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: 3,
      correo: 'encargado.computacion@unihelp.edu',
      roles: ['ENCARGADO_LAB'],
      laboratorios: [1],
    });
    expect(res.body.data).not.toHaveProperty('contrasenaHash');
    expect(res.body.data).not.toHaveProperty('laboratoriosAsignados');
  });

  it('responde 404 si la cuenta del token ya no existe', async () => {
    db.usuario.findUnique.mockResolvedValue(null);

    const res = await request(app).get('/api/usuarios/me').set('Authorization', ADMIN);

    expect(res.status).toBe(404);
    expect(res.body.error.codigo).toBe('USUARIO_NO_ENCONTRADO');
  });
});

describe('PUT /api/usuarios/me', () => {
  it('actualiza el perfil propio (200)', async () => {
    db.usuario.findUnique.mockResolvedValue(filaUsuario());
    db.usuario.update.mockResolvedValue(
      filaUsuario({ nombre: 'Ana María', telefono: '0991234567' }),
    );

    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', bearer(USUARIOS.estudiante))
      .send({ nombre: 'Ana María', telefono: '0991234567' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ nombre: 'Ana María', telefono: '0991234567' });
    const llamada = db.usuario.update.mock.calls[0]![0];
    expect(llamada.where).toEqual({ id: USUARIOS.estudiante.id });
    expect(llamada.data).toMatchObject({ nombre: 'Ana María', telefono: '0991234567' });
  });

  it('cambia la contraseña solo si la actual es correcta', async () => {
    db.usuario.findUnique.mockResolvedValue({ contrasenaHash: hashActual });
    db.usuario.update.mockResolvedValue(filaUsuario());
    const usuario = bearer(USUARIOS.estudiante);

    const incorrecta = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', usuario)
      .send({ contrasenaActual: 'NoEsLaMia1', contrasenaNueva: 'Nueva2026!' });
    const correcta = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', usuario)
      .send({ contrasenaActual: 'Actual2026!', contrasenaNueva: 'Nueva2026!' });

    expect(incorrecta.status).toBe(400);
    expect(incorrecta.body.error.codigo).toBe('CONTRASENA_ACTUAL_INCORRECTA');
    expect(correcta.status).toBe(200);
    expect(db.usuario.update).toHaveBeenCalledTimes(1);
    const { contrasenaHash } = db.usuario.update.mock.calls[0]![0].data;
    expect(await bcrypt.compare('Nueva2026!', contrasenaHash)).toBe(true);
  });

  it('no permite cambiarse roles, estado ni correo desde el perfil propio (400)', async () => {
    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', bearer(USUARIOS.estudiante))
      .send({ nombre: 'Ana', roles: ['ADMINISTRADOR'], estado: 'ACTIVO', correo: 'x@uh.edu' });

    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('VALIDACION_ERROR');
    expect(db.usuario.update).not.toHaveBeenCalled();
  });

  it('el Auditor solo puede leer su perfil, no editarlo (403, matriz §3)', async () => {
    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', bearer(USUARIOS.auditor))
      .send({ nombre: 'Patricia' });

    expect(res.status).toBe(403);
  });
});

describe('GET /api/usuarios (solo Administrador)', () => {
  it('un usuario no-Admin no puede listar usuarios (403)', async () => {
    const roles: UsuarioPrueba[] = [
      USUARIOS.estudiante,
      USUARIOS.docente,
      USUARIOS.encargadoComputacion,
      USUARIOS.auditor,
      USUARIOS.soporte,
    ];

    for (const usuario of roles) {
      const res = await request(app).get('/api/usuarios').set('Authorization', bearer(usuario));
      expect(res.status).toBe(403);
      expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
    }
    expect(db.usuario.findMany).not.toHaveBeenCalled();
  });

  it('el Administrador obtiene la lista paginada con meta', async () => {
    db.usuario.findMany.mockResolvedValue([filaUsuario({ id: 1 }), filaUsuario({ id: 2 })]);
    db.usuario.count.mockResolvedValue(12);

    const res = await request(app)
      .get('/api/usuarios?pagina=2&porPagina=2&rol=ESTUDIANTE&busqueda=ana')
      .set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toEqual({ pagina: 2, porPagina: 2, total: 12 });
    const consulta = db.usuario.findMany.mock.calls[0]![0];
    expect(consulta).toMatchObject({ skip: 2, take: 2 });
    expect(consulta.where.roles).toEqual({ some: { rol: { codigo: 'ESTUDIANTE' } } });
    expect(consulta.where.OR).toHaveLength(4);
  });

  it('valida los filtros de la consulta (400)', async () => {
    const res = await request(app).get('/api/usuarios?porPagina=500').set('Authorization', ADMIN);

    expect(res.status).toBe(400);
  });
});

describe('POST /api/usuarios (solo Administrador)', () => {
  it('rechaza la creación de un usuario con rol inválido (400)', async () => {
    const res = await request(app)
      .post('/api/usuarios')
      .set('Authorization', ADMIN)
      .send({ ...nuevoUsuario, roles: ['SUPERUSUARIO'] });

    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('VALIDACION_ERROR');
    expect(res.body.error.detalles[0].campo).toBe('roles.0');
    expect(db.usuario.create).not.toHaveBeenCalled();
  });

  it('rechaza una lista de roles vacía (400)', async () => {
    const res = await request(app)
      .post('/api/usuarios')
      .set('Authorization', ADMIN)
      .send({ ...nuevoUsuario, roles: [] });

    expect(res.status).toBe(400);
  });

  it('crea el usuario con sus roles y el correo en minúsculas (201)', async () => {
    db.usuario.findUnique.mockResolvedValue(null);
    db.usuario.create.mockResolvedValue(
      filaUsuario({ id: 20, correo: 'pedro.luna@unihelp.edu', roles: ['DOCENTE'] }),
    );

    const res = await request(app)
      .post('/api/usuarios')
      .set('Authorization', ADMIN)
      .send(nuevoUsuario);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ id: 20, roles: ['DOCENTE'] });
    const { data } = db.usuario.create.mock.calls[0]![0];
    expect(data.correo).toBe('pedro.luna@unihelp.edu');
    expect(data.roles).toEqual({ create: [{ rol: { connect: { codigo: 'DOCENTE' } } }] });
    expect(await bcrypt.compare('Docente2026!', data.contrasenaHash)).toBe(true);
  });

  it('un Encargado no puede crear usuarios (403)', async () => {
    const res = await request(app)
      .post('/api/usuarios')
      .set('Authorization', bearer(USUARIOS.encargadoComputacion))
      .send(nuevoUsuario);

    expect(res.status).toBe(403);
  });
});

describe('PUT /api/usuarios/:id (solo Administrador)', () => {
  it('edita los datos de un usuario y comprueba duplicados excluyéndolo a él', async () => {
    db.usuario.findUnique
      .mockResolvedValueOnce(filaUsuario({ id: 1 })) // existe
      .mockResolvedValueOnce({ id: 1 }); // el correo es el suyo: no es duplicado
    db.usuario.update.mockResolvedValue(filaUsuario({ id: 1, correo: 'ana.torres@unihelp.edu' }));

    const res = await request(app)
      .put('/api/usuarios/1')
      .set('Authorization', ADMIN)
      .send({ correo: 'Ana.Torres@UniHelp.edu' });

    expect(res.status).toBe(200);
    expect(db.usuario.update.mock.calls[0]![0].data.correo).toBe('ana.torres@unihelp.edu');
  });

  it('responde 404 si el usuario no existe y 400 si el id no es válido', async () => {
    db.usuario.findUnique.mockResolvedValue(null);

    const noExiste = await request(app)
      .put('/api/usuarios/999')
      .set('Authorization', ADMIN)
      .send({ nombre: 'X' });
    const idInvalido = await request(app)
      .put('/api/usuarios/abc')
      .set('Authorization', ADMIN)
      .send({ nombre: 'X' });

    expect(noExiste.status).toBe(404);
    expect(idInvalido.status).toBe(400);
  });
});

describe('PUT /api/usuarios/:id/rol (solo Administrador)', () => {
  it('cambia los roles del usuario en una transacción', async () => {
    db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: 1, roles: ['ESTUDIANTE'] }));
    db.rol.findMany.mockResolvedValue([{ id: 2 }]);
    db.usuario.findUniqueOrThrow.mockResolvedValue(filaUsuario({ id: 1, roles: ['DOCENTE'] }));

    const res = await request(app)
      .put('/api/usuarios/1/rol')
      .set('Authorization', ADMIN)
      .send({ roles: ['DOCENTE'] });

    expect(res.status).toBe(200);
    expect(res.body.data.roles).toEqual(['DOCENTE']);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.usuarioRol.deleteMany).toHaveBeenCalledWith({
      where: { usuarioId: 1, rolId: { notIn: [2] } },
    });
    expect(db.usuarioRol.createMany).toHaveBeenCalledWith({
      data: [{ usuarioId: 1, rolId: 2 }],
      skipDuplicates: true,
    });
    // F6.03 (W14): cambio de roles auditado a nombre del Administrador (id 5).
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: 5,
        accion: 'USUARIO_ROLES_CAMBIADOS',
        entidadId: '1',
        detalles: { anteriores: ['ESTUDIANTE'], nuevos: ['DOCENTE'] },
      }),
    ]);
  });

  it('rechaza roles inválidos (400) y usuarios no-Admin (403)', async () => {
    const invalido = await request(app)
      .put('/api/usuarios/1/rol')
      .set('Authorization', ADMIN)
      .send({ roles: ['ROOT'] });
    const noAdmin = await request(app)
      .put('/api/usuarios/1/rol')
      .set('Authorization', bearer(USUARIOS.encargadoComputacion))
      .send({ roles: ['DOCENTE'] });

    expect(invalido.status).toBe(400);
    expect(noAdmin.status).toBe(403);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('no deja el sistema sin Administradores activos (409)', async () => {
    db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: 5, roles: ['ADMINISTRADOR'] }));
    db.usuario.count.mockResolvedValue(0);

    const res = await request(app)
      .put('/api/usuarios/5/rol')
      .set('Authorization', ADMIN)
      .send({ roles: ['DOCENTE'] });

    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('ULTIMO_ADMINISTRADOR');
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('no quita ENCARGADO_LAB a quien tiene laboratorios vigentes (409, Conflicto 8)', async () => {
    db.usuario.findUnique.mockResolvedValue(
      filaUsuario({ id: 3, roles: ['ENCARGADO_LAB'], laboratorios: [1] }),
    );

    const res = await request(app)
      .put('/api/usuarios/3/rol')
      .set('Authorization', ADMIN)
      .send({ roles: ['DOCENTE'] });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      codigo: 'ENCARGADO_CON_LABORATORIOS',
      detalles: { laboratorios: [1] },
    });
  });
});

describe('PATCH /api/usuarios/:id/estado (solo Administrador, Conflicto 6)', () => {
  it('bloquea una cuenta guardando el motivo', async () => {
    db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: 1 }));
    db.usuario.update.mockResolvedValue(
      filaUsuario({ id: 1, estado: 'BLOQUEADO', motivoBloqueo: 'Préstamo vencido' }),
    );

    const res = await request(app)
      .patch('/api/usuarios/1/estado')
      .set('Authorization', ADMIN)
      .send({ estado: 'BLOQUEADO', motivo: 'Préstamo vencido' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      estado: 'BLOQUEADO',
      motivoBloqueo: 'Préstamo vencido',
    });
    expect(db.usuario.update.mock.calls[0]![0].data).toEqual({
      estado: 'BLOQUEADO',
      motivoBloqueo: 'Préstamo vencido',
    });
    // F6.03 (W14): cambio de estado auditado.
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: 5,
        accion: 'USUARIO_ESTADO_CAMBIADO',
        entidadId: '1',
        detalles: { anterior: 'ACTIVO', nuevo: 'BLOQUEADO', motivo: 'Préstamo vencido' },
      }),
    ]);
  });

  it('exige motivo para bloquear (400)', async () => {
    const res = await request(app)
      .patch('/api/usuarios/1/estado')
      .set('Authorization', ADMIN)
      .send({ estado: 'BLOQUEADO' });

    expect(res.status).toBe(400);
    expect(res.body.error.detalles).toContainEqual({
      campo: 'motivo',
      mensaje: 'Debe indicar el motivo del bloqueo.',
    });
  });

  it('el Administrador no puede desactivarse a sí mismo (409)', async () => {
    db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: 5, roles: ['ADMINISTRADOR'] }));

    const res = await request(app)
      .patch(`/api/usuarios/${USUARIOS.administrador.id}/estado`)
      .set('Authorization', ADMIN)
      .send({ estado: 'INACTIVO' });

    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('OPERACION_SOBRE_SI_MISMO');
  });

  it('un Encargado no puede bloquear usuarios: solo el Administrador (403)', async () => {
    const res = await request(app)
      .patch('/api/usuarios/1/estado')
      .set('Authorization', bearer(USUARIOS.encargadoComputacion))
      .send({ estado: 'BLOQUEADO', motivo: 'Moroso' });

    expect(res.status).toBe(403);
    expect(db.usuario.update).not.toHaveBeenCalled();
  });
});
