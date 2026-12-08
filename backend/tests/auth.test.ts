/**
 * C3.01 — Registro, inicio de sesión con JWT y middleware de autenticación.
 * Test unitario de API: Prisma se sustituye por un cliente falso (no necesita PostgreSQL).
 */
import bcrypt from 'bcryptjs';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../prisma/prisma', async () => {
  const { crearPrismaFalso } = await import('./helpers/prisma-falso');
  return { prisma: crearPrismaFalso() };
});

import { prisma } from '../prisma/prisma';
import { app } from '../src/app';
import { bearer, filaUsuario, USUARIOS } from './helpers/fabricas';
import { reiniciarPrismaFalso, type PrismaFalso } from './helpers/prisma-falso';

const db = prisma as unknown as PrismaFalso;
const SECRETO = process.env.JWT_SECRET as string;
const CONTRASENA = 'Clave2026!';
let hashContrasena: string;

beforeAll(async () => {
  hashContrasena = await bcrypt.hash(CONTRASENA, 4);
});

beforeEach(() => {
  reiniciarPrismaFalso(db);
});

const datosRegistro = {
  nombre: 'Lucía',
  apellido: 'Paz',
  correo: '  Lucia.Paz@UniHelp.EDU ',
  contrasena: CONTRASENA,
};

describe('POST /api/auth/register', () => {
  it('registra al usuario con contraseña hasheada, correo en minúsculas y rol ESTUDIANTE (201)', async () => {
    db.usuario.findUnique.mockResolvedValue(null);
    db.usuario.create.mockImplementation(async ({ data }: { data: { correo: string } }) =>
      filaUsuario({ id: 10, nombre: 'Lucía', apellido: 'Paz', correo: data.correo }),
    );

    const res = await request(app).post('/api/auth/register').send(datosRegistro);

    expect(res.status).toBe(201);
    const { data } = db.usuario.create.mock.calls[0]![0];
    expect(data.correo).toBe('lucia.paz@unihelp.edu');
    expect(data.contrasenaHash).not.toBe(CONTRASENA);
    expect(await bcrypt.compare(CONTRASENA, data.contrasenaHash)).toBe(true);
    expect(data.roles).toEqual({ create: [{ rol: { connect: { codigo: 'ESTUDIANTE' } } }] });

    expect(res.body.data.usuario).toMatchObject({
      id: 10,
      correo: 'lucia.paz@unihelp.edu',
      estado: 'ACTIVO',
      roles: ['ESTUDIANTE'],
      laboratorios: [],
    });
    expect(res.body.data.usuario).not.toHaveProperty('contrasenaHash');
    const payload = jwt.verify(res.body.data.token, SECRETO) as JwtPayload;
    expect(payload).toMatchObject({ sub: 10, roles: ['ESTUDIANTE'], laboratorios: [] });
  });

  it('rechaza un correo ya registrado (409 CORREO_DUPLICADO)', async () => {
    db.usuario.findUnique.mockResolvedValue({ id: 1 });

    const res = await request(app).post('/api/auth/register').send(datosRegistro);

    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('CORREO_DUPLICADO');
    expect(db.usuario.findUnique).toHaveBeenCalledWith({
      where: { correo: 'lucia.paz@unihelp.edu' },
      select: { id: true },
    });
    expect(db.usuario.create).not.toHaveBeenCalled();
  });

  it('rechaza un código institucional ya registrado (409)', async () => {
    db.usuario.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 2 });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...datosRegistro, codigoInstitucional: 'EST-2026-001' });

    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('CODIGO_INSTITUCIONAL_DUPLICADO');
  });

  it('no permite autoasignarse roles ni usar contraseñas débiles (400)', async () => {
    const conRoles = await request(app)
      .post('/api/auth/register')
      .send({ ...datosRegistro, roles: ['ADMINISTRADOR'] });
    const debil = await request(app)
      .post('/api/auth/register')
      .send({ ...datosRegistro, contrasena: 'corta' });

    expect(conRoles.status).toBe(400);
    expect(conRoles.body.error.codigo).toBe('VALIDACION_ERROR');
    expect(JSON.stringify(conRoles.body.error.detalles)).toContain('roles');
    expect(debil.status).toBe(400);
    expect(debil.body.error.detalles).toContainEqual({
      campo: 'contrasena',
      mensaje: 'La contraseña debe tener al menos 8 caracteres.',
    });
    expect(db.usuario.create).not.toHaveBeenCalled();
  });
});

describe('POST /api/auth/login', () => {
  it('con credenciales correctas devuelve un JWT { sub, roles, laboratorios } y el perfil', async () => {
    const encargado = {
      ...USUARIOS.encargadoComputacion,
      correo: 'encargado.computacion@unihelp.edu',
    };
    db.usuario.findUnique.mockResolvedValue(
      filaUsuario({ ...encargado, contrasenaHash: hashContrasena }),
    );
    db.usuario.update.mockResolvedValue(filaUsuario(encargado));

    const res = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'Encargado.Computacion@UniHelp.edu', contrasena: CONTRASENA });

    expect(res.status).toBe(200);
    expect(db.usuario.findUnique.mock.calls[0]![0].where).toEqual({
      correo: 'encargado.computacion@unihelp.edu',
    });
    expect(db.usuario.update.mock.calls[0]![0].data.ultimoAcceso).toBeInstanceOf(Date);

    const payload = jwt.verify(res.body.data.token, SECRETO) as JwtPayload;
    expect(payload).toMatchObject({ sub: 3, roles: ['ENCARGADO_LAB'], laboratorios: [1] });
    expect(payload.exp! - payload.iat!).toBe(3600); // JWT_EXPIRES_IN=1h en tests/setup.ts
    expect(res.body.data.usuario).toMatchObject({ id: 3, laboratorios: [1] });
    expect(res.body.data.usuario).not.toHaveProperty('contrasenaHash');
  });

  it('rechaza una contraseña incorrecta (401 CREDENCIALES_INVALIDAS)', async () => {
    db.usuario.findUnique.mockResolvedValue(filaUsuario({ contrasenaHash: hashContrasena }));

    const res = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'estudiante@unihelp.edu', contrasena: 'OtraClave1' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { codigo: 'CREDENCIALES_INVALIDAS', mensaje: 'Correo o contraseña incorrectos.' },
    });
    expect(db.usuario.update).not.toHaveBeenCalled();
  });

  it('rechaza un correo inexistente con el mismo error genérico (401)', async () => {
    db.usuario.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'nadie@unihelp.edu', contrasena: CONTRASENA });

    expect(res.status).toBe(401);
    expect(res.body.error.codigo).toBe('CREDENCIALES_INVALIDAS');
  });

  it('no deja entrar a cuentas BLOQUEADO o INACTIVO aunque la contraseña sea correcta (403)', async () => {
    db.usuario.findUnique
      .mockResolvedValueOnce(
        filaUsuario({ estado: 'BLOQUEADO', motivoBloqueo: 'Mora', contrasenaHash: hashContrasena }),
      )
      .mockResolvedValueOnce(filaUsuario({ estado: 'INACTIVO', contrasenaHash: hashContrasena }));
    const credenciales = { correo: 'estudiante@unihelp.edu', contrasena: CONTRASENA };

    const bloqueado = await request(app).post('/api/auth/login').send(credenciales);
    const inactivo = await request(app).post('/api/auth/login').send(credenciales);

    expect(bloqueado.status).toBe(403);
    expect(bloqueado.body.error).toMatchObject({
      codigo: 'USUARIO_BLOQUEADO',
      detalles: { motivo: 'Mora' },
    });
    expect(inactivo.status).toBe(403);
    expect(inactivo.body.error.codigo).toBe('USUARIO_INACTIVO');
    expect(db.usuario.update).not.toHaveBeenCalled();
  });

  it('exige correo y contraseña (400)', async () => {
    const res = await request(app).post('/api/auth/login').send({ correo: 'a@unihelp.edu' });

    expect(res.status).toBe(400);
    expect(res.body.error.detalles).toContainEqual({
      campo: 'contrasena',
      mensaje: 'Este campo es obligatorio.',
    });
  });
});

describe('middleware autenticar', () => {
  it('una ruta protegida sin token devuelve 401 TOKEN_REQUERIDO', async () => {
    const res = await request(app).get('/api/usuarios/me');

    expect(res.status).toBe(401);
    expect(res.body.error.codigo).toBe('TOKEN_REQUERIDO');
    expect(db.usuario.findUnique).not.toHaveBeenCalled();
  });

  it('rechaza tokens mal formados, con otra firma o con un payload distinto (401)', async () => {
    const otraFirma = jwt.sign(
      { sub: 1, roles: ['ADMINISTRADOR'], laboratorios: [] },
      'otro-secreto-cualquiera-de-prueba',
    );
    const payloadIncorrecto = jwt.sign({ sub: '1', roles: ['ESTUDIANTE'] }, SECRETO);
    const cabeceras = [
      'Bearer abc.def.ghi',
      'Basic dXN1YXJpbzpjbGF2ZQ==',
      `Bearer ${otraFirma}`,
      `Bearer ${payloadIncorrecto}`,
    ];

    for (const cabecera of cabeceras) {
      const res = await request(app).get('/api/usuarios/me').set('Authorization', cabecera);
      expect(res.status).toBe(401);
      expect(res.body.error.codigo).toBe('TOKEN_INVALIDO');
    }
  });

  it('rechaza un token expirado (401 TOKEN_EXPIRADO)', async () => {
    const ahora = Math.floor(Date.now() / 1000);
    const expirado = jwt.sign(
      { sub: 1, roles: ['ESTUDIANTE'], laboratorios: [], iat: ahora - 7200, exp: ahora - 3600 },
      SECRETO,
    );

    const res = await request(app)
      .get('/api/usuarios/me')
      .set('Authorization', `Bearer ${expirado}`);

    expect(res.status).toBe(401);
    expect(res.body.error.codigo).toBe('TOKEN_EXPIRADO');
  });

  it('con un token válido deja pasar la petición', async () => {
    db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: USUARIOS.estudiante.id }));

    const res = await request(app)
      .get('/api/usuarios/me')
      .set('Authorization', bearer(USUARIOS.estudiante));

    expect(res.status).toBe(200);
    expect(db.usuario.findUnique.mock.calls[0]![0].where).toEqual({ id: USUARIOS.estudiante.id });
  });
});
