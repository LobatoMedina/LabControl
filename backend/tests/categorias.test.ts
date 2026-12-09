/**
 * D4.01 — Categorías de recursos: lectura para cualquier rol autenticado; alta, edición y baja
 * lógica solo para el Administrador.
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
import { bearer, filaCategoria, USUARIOS, type UsuarioPrueba } from './helpers/fabricas';
import {
  accionesAuditadas,
  entradasAuditoria,
  reiniciarPrismaFalso,
  type PrismaFalso,
} from './helpers/prisma-falso';

const db = prisma as unknown as PrismaFalso;
const ADMIN = bearer(USUARIOS.administrador);

const NO_ADMINISTRADORES: UsuarioPrueba[] = [
  USUARIOS.estudiante,
  USUARIOS.docente,
  USUARIOS.encargadoComputacion,
  USUARIOS.auditor,
  USUARIOS.soporte,
];

beforeEach(() => {
  reiniciarPrismaFalso(db);
});

describe('POST /api/categorias (solo Administrador)', () => {
  it('el Administrador crea una categoría (201)', async () => {
    db.categoria.findFirst.mockResolvedValue(null);
    db.categoria.create.mockResolvedValue(
      filaCategoria({ id: 5, nombre: 'Cables y adaptadores', descripcion: 'HDMI, VGA, USB-C.' }),
    );

    const res = await request(app)
      .post('/api/categorias')
      .set('Authorization', ADMIN)
      .send({ nombre: '  Cables y adaptadores ', descripcion: 'HDMI, VGA, USB-C.' });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ id: 5, nombre: 'Cables y adaptadores', activo: true });
    expect(db.categoria.create.mock.calls[0]![0].data).toEqual({
      nombre: 'Cables y adaptadores',
      descripcion: 'HDMI, VGA, USB-C.',
    });
    // El nombre se compara sin distinguir mayúsculas.
    expect(db.categoria.findFirst.mock.calls[0]![0].where.nombre).toEqual({
      equals: 'Cables y adaptadores',
      mode: 'insensitive',
    });
    // F6.03: alta auditada a nombre del Administrador (id 5) en la misma transacción.
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: 5,
        accion: 'CATEGORIA_CREADA',
        entidad: 'CATEGORIA',
        entidadId: '5',
      }),
    ]);
  });

  it('rechaza un nombre que ya existe (409 CATEGORIA_DUPLICADA)', async () => {
    db.categoria.findFirst.mockResolvedValue({ id: 1 });

    const res = await request(app)
      .post('/api/categorias')
      .set('Authorization', ADMIN)
      .send({ nombre: 'proyectores' });

    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('CATEGORIA_DUPLICADA');
    expect(db.categoria.create).not.toHaveBeenCalled();
  });

  it('valida los datos: nombre vacío o campos no permitidos (400)', async () => {
    const vacio = await request(app)
      .post('/api/categorias')
      .set('Authorization', ADMIN)
      .send({ nombre: '   ' });
    const extra = await request(app)
      .post('/api/categorias')
      .set('Authorization', ADMIN)
      .send({ nombre: 'Drones', activo: false });

    expect(vacio.status).toBe(400);
    expect(vacio.body.error.codigo).toBe('VALIDACION_ERROR');
    expect(extra.status).toBe(400);
    expect(db.categoria.create).not.toHaveBeenCalled();
  });

  it('ningún otro rol puede crear categorías (403)', async () => {
    for (const usuario of NO_ADMINISTRADORES) {
      const res = await request(app)
        .post('/api/categorias')
        .set('Authorization', bearer(usuario))
        .send({ nombre: 'Drones' });
      expect(res.status).toBe(403);
      expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
    }
    expect(db.categoria.create).not.toHaveBeenCalled();
  });
});

describe('GET /api/categorias', () => {
  it('lista las categorías a cualquier usuario autenticado (200)', async () => {
    db.categoria.findMany.mockResolvedValue([
      filaCategoria({ id: 1, nombre: 'Computadoras portátiles' }),
      filaCategoria({ id: 2, nombre: 'Proyectores' }),
    ]);
    db.categoria.count.mockResolvedValue(2);

    for (const usuario of [...NO_ADMINISTRADORES, USUARIOS.administrador]) {
      const res = await request(app).get('/api/categorias').set('Authorization', bearer(usuario));
      expect(res.status).toBe(200);
      expect(res.body.data.map((c: { nombre: string }) => c.nombre)).toEqual([
        'Computadoras portátiles',
        'Proyectores',
      ]);
      expect(res.body.meta).toEqual({ pagina: 1, porPagina: 20, total: 2 });
    }
  });

  it('aplica filtros y paginación (activo, busqueda, pagina, porPagina)', async () => {
    db.categoria.findMany.mockResolvedValue([]);
    db.categoria.count.mockResolvedValue(0);

    const res = await request(app)
      .get('/api/categorias?activo=true&busqueda=proy&pagina=2&porPagina=5')
      .set('Authorization', bearer(USUARIOS.estudiante));

    expect(res.status).toBe(200);
    const consulta = db.categoria.findMany.mock.calls[0]![0];
    expect(consulta).toMatchObject({ skip: 5, take: 5, orderBy: { nombre: 'asc' } });
    expect(consulta.where).toEqual({
      activo: true,
      nombre: { contains: 'proy', mode: 'insensitive' },
    });
  });

  it('rechaza un filtro booleano inválido (400) y exige sesión (401)', async () => {
    const invalido = await request(app)
      .get('/api/categorias?activo=si')
      .set('Authorization', bearer(USUARIOS.docente));
    const sinToken = await request(app).get('/api/categorias');

    expect(invalido.status).toBe(400);
    expect(sinToken.status).toBe(401);
    expect(sinToken.body.error.codigo).toBe('TOKEN_REQUERIDO');
  });

  it('GET /:id devuelve la categoría o 404', async () => {
    db.categoria.findUnique
      .mockResolvedValueOnce(filaCategoria({ id: 2 }))
      .mockResolvedValueOnce(null);
    const token = bearer(USUARIOS.auditor);

    const existe = await request(app).get('/api/categorias/2').set('Authorization', token);
    const noExiste = await request(app).get('/api/categorias/99').set('Authorization', token);

    expect(existe.status).toBe(200);
    expect(existe.body.data.id).toBe(2);
    expect(noExiste.status).toBe(404);
    expect(noExiste.body.error.codigo).toBe('CATEGORIA_NO_ENCONTRADA');
  });
});

describe('PUT y DELETE /api/categorias/:id (solo Administrador)', () => {
  it('edita una categoría comprobando el nombre sin contarse a sí misma', async () => {
    db.categoria.findUnique.mockResolvedValue(filaCategoria({ id: 2, nombre: 'Proyectores' }));
    db.categoria.findFirst.mockResolvedValue(null);
    db.categoria.update.mockResolvedValue(
      filaCategoria({ id: 2, nombre: 'Proyectores y pantallas' }),
    );

    const res = await request(app)
      .put('/api/categorias/2')
      .set('Authorization', ADMIN)
      .send({ nombre: 'Proyectores y pantallas', descripcion: null });

    expect(res.status).toBe(200);
    expect(res.body.data.nombre).toBe('Proyectores y pantallas');
    expect(db.categoria.findFirst.mock.calls[0]![0].where.id).toEqual({ not: 2 });
    expect(db.categoria.update.mock.calls[0]![0]).toMatchObject({
      where: { id: 2 },
      data: { nombre: 'Proyectores y pantallas', descripcion: null },
    });
  });

  it('rechaza una edición vacía (400) y una categoría inexistente (404)', async () => {
    db.categoria.findUnique.mockResolvedValue(null);

    const vacia = await request(app).put('/api/categorias/2').set('Authorization', ADMIN).send({});
    const noExiste = await request(app)
      .put('/api/categorias/99')
      .set('Authorization', ADMIN)
      .send({ nombre: 'X' });

    expect(vacia.status).toBe(400);
    expect(noExiste.status).toBe(404);
  });

  it('DELETE hace baja lógica (activo = false), nunca borrado físico', async () => {
    db.categoria.findUnique.mockResolvedValue(filaCategoria({ id: 3 }));
    db.categoria.update.mockResolvedValue(filaCategoria({ id: 3, activo: false }));

    const res = await request(app).delete('/api/categorias/3').set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: 3, activo: false });
    expect(db.categoria.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 3 }, data: { activo: false } }),
    );
    expect(accionesAuditadas(db)).toEqual(['CATEGORIA_DESACTIVADA']);
  });

  it('un Encargado no puede editar ni desactivar categorías (403)', async () => {
    const token = bearer(USUARIOS.encargadoComputacion);

    const editar = await request(app)
      .put('/api/categorias/1')
      .set('Authorization', token)
      .send({ nombre: 'X' });
    const borrar = await request(app).delete('/api/categorias/1').set('Authorization', token);

    expect(editar.status).toBe(403);
    expect(borrar.status).toBe(403);
    expect(db.categoria.update).not.toHaveBeenCalled();
  });
});
