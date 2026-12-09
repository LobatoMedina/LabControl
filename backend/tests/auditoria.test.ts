/**
 * F6.03 — Bitácora de auditoría: consulta (AUDITOR y ADMINISTRADOR), inmutabilidad por la API
 * (Conflicto 7), registro de acciones críticas dentro de la transacción del cambio y contexto de
 * la petición (IP y User-Agent).
 * Test unitario de API: Prisma se sustituye por un cliente falso (no necesita PostgreSQL). La
 * inmutabilidad en la BD (trigger) la comprueba tests/integracion/auditoria.test.ts.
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
import {
  camposEnviados,
  registrarAuditoria,
  registrarAuditorias,
} from '../src/services/auditoria.service';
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
const ADMIN = bearer(USUARIOS.administrador); // id 5
const AUDITOR = bearer(USUARIOS.auditor); // id 6
const DIA = 24 * 60 * 60 * 1000;

/** Fila de `auditoria` con la forma de SELECT_AUDITORIA. */
function filaAuditoria(opciones: Record<string, unknown> = {}) {
  return {
    id: 1,
    usuarioId: 3,
    accion: 'PRESTAMO_APROBADO',
    entidad: 'PRESTAMO',
    entidadId: '5',
    detalles: { laboratorioId: 1, recursos: [1, 2] },
    ip: '127.0.0.1',
    userAgent: 'Mozilla/5.0',
    fecha: new Date('2026-12-05T10:00:00.000Z'),
    usuario: { id: 3, nombre: 'Laura', apellido: 'Gómez', correo: 'encargado3@unihelp.edu' },
    ...opciones,
  };
}

let hashCorrecto: string;

beforeAll(async () => {
  hashCorrecto = await bcrypt.hash('Correcta2026!', 4);
});

beforeEach(() => {
  reiniciarPrismaFalso(db);
});

// =============================================================================================
// GET /api/auditoria
// =============================================================================================

describe('GET /api/auditoria (solo lectura)', () => {
  it('el Auditor consulta la bitácora con filtros y paginación ({ data, meta })', async () => {
    db.auditoria.findMany.mockResolvedValue([filaAuditoria()]);
    db.auditoria.count.mockResolvedValue(11);

    const res = await request(app)
      .get(
        '/api/auditoria?usuarioId=3&accion=PRESTAMO_APROBADO&entidad=PRESTAMO&entidadId=5' +
          '&desde=2026-12-01&hasta=2026-12-07&pagina=2&porPagina=10',
      )
      .set('Authorization', AUDITOR);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ accion: 'PRESTAMO_APROBADO', entidadId: '5' });
    expect(res.body.meta).toEqual({ pagina: 2, porPagina: 10, total: 11 });
    const consulta = db.auditoria.findMany.mock.calls[0]![0];
    expect(consulta.where).toEqual({
      usuarioId: 3,
      accion: 'PRESTAMO_APROBADO',
      entidad: 'PRESTAMO',
      entidadId: '5',
      // `hasta` es inclusivo: llega hasta el final del 07/12.
      fecha: {
        gte: new Date('2026-12-01T00:00:00.000Z'),
        lt: new Date('2026-12-08T00:00:00.000Z'),
      },
    });
    expect(consulta).toMatchObject({
      skip: 10,
      take: 10,
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
    });
    expect(db.auditoria.count).toHaveBeenCalledWith({ where: consulta.where });
  });

  it('el Administrador también la consulta (sin filtros: más recientes primero)', async () => {
    db.auditoria.findMany.mockResolvedValue([]);
    db.auditoria.count.mockResolvedValue(0);

    const res = await request(app).get('/api/auditoria').set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], meta: { pagina: 1, porPagina: 20, total: 0 } });
    expect(db.auditoria.findMany.mock.calls[0]![0].where).toEqual({});
  });

  it('Estudiante, Docente, Encargado y Soporte Técnico no acceden (403) y sin token 401', async () => {
    const roles: UsuarioPrueba[] = [
      USUARIOS.estudiante,
      USUARIOS.docente,
      USUARIOS.encargadoComputacion,
      USUARIOS.soporte,
    ];
    for (const usuario of roles) {
      const res = await request(app).get('/api/auditoria').set('Authorization', bearer(usuario));
      expect(res.status).toBe(403);
      expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
    }
    const sinToken = await request(app).get('/api/auditoria');

    expect(sinToken.status).toBe(401);
    expect(db.auditoria.findMany).not.toHaveBeenCalled();
  });

  it('valida los filtros: acción desconocida y rango de fechas invertido (400)', async () => {
    const accion = await request(app)
      .get('/api/auditoria?accion=BORRAR_TODO')
      .set('Authorization', AUDITOR);
    const rango = await request(app)
      .get('/api/auditoria?desde=2026-12-10&hasta=2026-12-01')
      .set('Authorization', AUDITOR);
    const fecha = await request(app)
      .get('/api/auditoria?desde=10/12/2026')
      .set('Authorization', AUDITOR);

    expect(accion.status).toBe(400);
    expect(rango.status).toBe(400);
    expect(rango.body.error.detalles).toContainEqual({
      campo: 'hasta',
      mensaje: 'La fecha "desde" no puede ser posterior a "hasta".',
    });
    expect(fecha.status).toBe(400);
    expect(db.auditoria.findMany).not.toHaveBeenCalled();
  });
});

// =============================================================================================
// Inmutabilidad por la API (Conflicto 7)
// =============================================================================================

describe('la bitácora no se modifica por la API (Conflicto 7)', () => {
  it('ni el Administrador puede crear, editar o borrar registros: 403 AUDITORIA_INMUTABLE', async () => {
    const intentos = [
      request(app).post('/api/auditoria').set('Authorization', ADMIN).send({ accion: 'X' }),
      request(app).put('/api/auditoria/7').set('Authorization', ADMIN).send({ accion: 'X' }),
      request(app).patch('/api/auditoria/7').set('Authorization', ADMIN).send({ detalles: {} }),
      request(app).delete('/api/auditoria/7').set('Authorization', ADMIN),
      request(app).delete('/api/auditoria').set('Authorization', ADMIN),
    ];

    for (const intento of intentos) {
      const res = await intento;
      expect(res.status).toBe(403);
      expect(res.body.error.codigo).toBe('AUDITORIA_INMUTABLE');
    }
    expect(db.auditoria.update).not.toHaveBeenCalled();
    expect(db.auditoria.updateMany).not.toHaveBeenCalled();
  });

  it('cada intento queda registrado con quién, qué método, la IP y el User-Agent', async () => {
    await request(app)
      .delete('/api/auditoria/7')
      .set('Authorization', ADMIN)
      .set('User-Agent', 'PruebaUniHelp/1.0');
    await request(app).put('/api/auditoria/8').set('Authorization', AUDITOR).send({});

    const entradas = entradasAuditoria(db);
    expect(entradas).toHaveLength(2);
    expect(entradas[0]).toMatchObject({
      usuarioId: USUARIOS.administrador.id,
      accion: 'AUDITORIA_MODIFICACION_DENEGADA',
      entidad: 'AUDITORIA',
      entidadId: '7',
      detalles: { metodo: 'DELETE', roles: ['ADMINISTRADOR'] },
      userAgent: 'PruebaUniHelp/1.0',
    });
    expect(typeof entradas[0]!.ip).toBe('string');
    expect(entradas[1]).toMatchObject({
      usuarioId: USUARIOS.auditor.id,
      entidadId: '8',
      detalles: { metodo: 'PUT' },
    });
  });

  it('un rol sin acceso a la bitácora recibe 403 ROL_INSUFICIENTE antes de llegar a ella', async () => {
    const res = await request(app)
      .delete('/api/auditoria/7')
      .set('Authorization', bearer(USUARIOS.estudiante));

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
    expect(db.auditoria.createMany).not.toHaveBeenCalled();
  });
});

// =============================================================================================
// Registro de acciones críticas (PLAN F6.03: "al crear un préstamo se genera una entrada")
// =============================================================================================

/** Mismos datos que tests/prestamos.test.ts › prepararSolicitudValida. */
function prepararSolicitud(): void {
  db.usuario.findUnique.mockResolvedValue(filaUsuario({ id: 1, roles: ['ESTUDIANTE'] }));
  db.prestamo.count.mockResolvedValue(0);
  db.mora.count.mockResolvedValue(0);
  db.recurso.findMany.mockResolvedValue([
    filaRecurso({ id: 1 }),
    filaRecurso({ id: 2, codigoInterno: 'COMP-LAP-002', numeroSerie: 'DL5440-0002' }),
  ]);
  db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 1 }));
  db.detallePrestamo.findMany.mockResolvedValue([]);
  db.prestamo.create.mockResolvedValue(filaPrestamo({ id: 7, recursos: [1, 2] }));
}

const solicitud = () => ({
  recursos: [1, 2],
  fechaDevolucionEsperada: new Date(Date.now() + 2 * DIA).toISOString(),
});

describe('registro de acciones críticas', () => {
  it('al crear un préstamo se genera una entrada PRESTAMO_CREADO en la misma transacción', async () => {
    prepararSolicitud();

    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', bearer(USUARIOS.estudiante))
      .set('User-Agent', 'NavegadorDePrueba')
      .send(solicitud());

    expect(res.status).toBe(201);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: USUARIOS.estudiante.id,
        accion: 'PRESTAMO_CREADO',
        entidad: 'PRESTAMO',
        entidadId: '7',
        detalles: expect.objectContaining({
          laboratorioId: 1,
          rolSolicitante: 'ESTUDIANTE',
          recursos: [1, 2],
        }),
        userAgent: 'NavegadorDePrueba',
      }),
    ]);
    // El registro se escribe después del INSERT del préstamo (necesita su id).
    expect(db.auditoria.createMany.mock.invocationCallOrder[0]!).toBeGreaterThan(
      db.prestamo.create.mock.invocationCallOrder[0]!,
    );
  });

  it('si la bitácora no se puede escribir, la operación tampoco se confirma (500)', async () => {
    prepararSolicitud();
    db.auditoria.createMany.mockRejectedValue(new Error('auditoria no disponible'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', bearer(USUARIOS.estudiante))
      .send(solicitud());

    // Con PostgreSQL el error dentro de $transaction revierte también el INSERT del préstamo
    // (lo comprueba tests/integracion/auditoria.test.ts).
    expect(res.status).toBe(500);
    expect(res.body.error.codigo).toBe('ERROR_INTERNO');
  });

  it('una solicitud rechazada por validación (400) no deja ningún registro', async () => {
    const res = await request(app)
      .post('/api/prestamos')
      .set('Authorization', bearer(USUARIOS.estudiante))
      .send({ recursos: [] });

    expect(res.status).toBe(400);
    expect(db.auditoria.createMany).not.toHaveBeenCalled();
  });

  it('login correcto → LOGIN_EXITOSO; login fallido → LOGIN_FALLIDO sin guardar la contraseña', async () => {
    db.usuario.findUnique.mockResolvedValue(
      filaUsuario({ id: 1, correo: 'estudiante@unihelp.edu', contrasenaHash: hashCorrecto }),
    );
    db.usuario.update.mockResolvedValue(filaUsuario({ id: 1 }));

    const fallido = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'Estudiante@UniHelp.edu', contrasena: 'NoEsLaMia2026!' });
    const correcto = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'estudiante@unihelp.edu', contrasena: 'Correcta2026!' });

    expect(fallido.status).toBe(401);
    expect(correcto.status).toBe(200);
    const [primera, segunda] = entradasAuditoria(db);
    expect(primera).toMatchObject({
      usuarioId: 1,
      accion: 'LOGIN_FALLIDO',
      entidad: 'USUARIO',
      detalles: { correo: 'estudiante@unihelp.edu', motivo: 'CONTRASENA_INCORRECTA' },
    });
    expect(JSON.stringify(primera)).not.toContain('NoEsLaMia2026!');
    expect(segunda).toMatchObject({ usuarioId: 1, accion: 'LOGIN_EXITOSO', entidadId: '1' });
  });

  it('un fallo de la bitácora no cambia la respuesta de un login fallido (sigue siendo 401)', async () => {
    db.usuario.findUnique.mockResolvedValue(null);
    db.auditoria.createMany.mockRejectedValue(new Error('auditoria no disponible'));
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'nadie@unihelp.edu', contrasena: 'Cualquiera2026!' });

    expect(res.status).toBe(401);
    expect(res.body.error.codigo).toBe('CREDENCIALES_INVALIDAS');
    expect(consola).toHaveBeenCalled();
  });

  it('el alta de un usuario por el Administrador queda a su nombre (USUARIO_CREADO)', async () => {
    db.usuario.findUnique.mockResolvedValue(null);
    db.usuario.create.mockResolvedValue(filaUsuario({ id: 20, roles: ['DOCENTE'] }));

    const res = await request(app).post('/api/usuarios').set('Authorization', ADMIN).send({
      nombre: 'Pedro',
      apellido: 'Luna',
      correo: 'pedro.luna@unihelp.edu',
      contrasena: 'Docente2026!',
      roles: ['DOCENTE'],
    });

    expect(res.status).toBe(201);
    expect(accionesAuditadas(db)).toEqual(['USUARIO_CREADO']);
    expect(entradasAuditoria(db)[0]).toMatchObject({
      usuarioId: USUARIOS.administrador.id,
      entidadId: '20',
      detalles: { correo: 'pedro.luna@unihelp.edu', roles: ['DOCENTE'] },
    });
    expect(JSON.stringify(entradasAuditoria(db))).not.toContain('Docente2026!');
  });
});

// =============================================================================================
// Utilidades del servicio
// =============================================================================================

describe('auditoria.service', () => {
  it('registrarAuditorias no escribe nada con una lista vacía', async () => {
    await registrarAuditorias(prisma, []);

    expect(db.auditoria.createMany).not.toHaveBeenCalled();
  });

  it('fuera de una petición HTTP (job) guarda ip y userAgent nulos y recorta entidadId a 60', async () => {
    await registrarAuditoria(prisma, {
      usuarioId: null,
      accion: 'PRESTAMOS_VENCIDOS_MARCADOS',
      entidad: 'PRESTAMO',
      entidadId: 'x'.repeat(80),
    });

    expect(entradasAuditoria(db)).toEqual([
      {
        usuarioId: null,
        accion: 'PRESTAMOS_VENCIDOS_MARCADOS',
        entidad: 'PRESTAMO',
        entidadId: 'x'.repeat(60),
        detalles: undefined,
        ip: null,
        userAgent: null,
      },
    ]);
  });

  it('camposEnviados lista los campos definidos sin los excluidos (p. ej. contraseñas)', () => {
    expect(
      camposEnviados({ nombre: 'Ana', telefono: undefined, contrasena: 'x' }, ['contrasena']),
    ).toEqual(['nombre']);
  });
});
