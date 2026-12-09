/**
 * D4.02 — Recursos del inventario: catálogo con filtros, alta, edición y baja lógica con alcance
 * por laboratorio (Conflicto 2) y bloqueo de baja con préstamo activo (Conflicto 4).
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
  filaCategoria,
  filaLaboratorio,
  filaRecurso,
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
const ADMIN = bearer(USUARIOS.administrador);
const ENCARGADO_COMP = bearer(USUARIOS.encargadoComputacion); // laboratorio 1

const SOLO_LECTURA: UsuarioPrueba[] = [
  USUARIOS.estudiante,
  USUARIOS.docente,
  USUARIOS.auditor,
  USUARIOS.soporte,
];

const nuevoRecurso = {
  codigoInterno: 'comp-lap-010',
  nombre: 'Laptop HP ProBook 450',
  numeroSerie: 'HP450-0010',
  marca: 'HP',
  modelo: 'ProBook 450 G10',
  laboratorioId: 1,
  categoriaId: 1,
  fechaAdquisicion: '2024-05-10',
};

/** Laboratorio y categoría activos para que el alta llegue a crear el recurso. */
function prepararAltaValida(laboratorioId = 1): void {
  db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: laboratorioId }));
  db.categoria.findUnique.mockResolvedValue(filaCategoria({ id: 1 }));
  db.recurso.findFirst.mockResolvedValue(null);
}

beforeEach(() => {
  reiniciarPrismaFalso(db);
  // W15 (Parte 6): el Encargado de LAB-COMP tiene la asignación vigente en la BD salvo que el test
  // indique lo contrario.
  db.laboratorioEncargado.findFirst.mockResolvedValue({ id: 1 });
});

describe('POST /api/recursos', () => {
  it('crea un recurso con código interno, nombre, serial, estado, laboratorio y categoría (201)', async () => {
    prepararAltaValida(1);
    db.recurso.create.mockResolvedValue(
      filaRecurso({ id: 11, codigoInterno: 'COMP-LAP-010', numeroSerie: 'HP450-0010' }),
    );

    const res = await request(app)
      .post('/api/recursos')
      .set('Authorization', ENCARGADO_COMP)
      .send(nuevoRecurso);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      id: 11,
      codigoInterno: 'COMP-LAP-010',
      estado: 'DISPONIBLE',
      laboratorioId: 1,
      categoriaId: 1,
      laboratorio: { id: 1, codigo: 'LAB-COMP' },
      categoria: { id: 1 },
    });
    const { data } = db.recurso.create.mock.calls[0]![0];
    expect(data).toMatchObject({
      codigoInterno: 'COMP-LAP-010',
      nombre: 'Laptop HP ProBook 450',
      numeroSerie: 'HP450-0010',
      estado: 'DISPONIBLE',
      laboratorioId: 1,
      categoriaId: 1,
    });
    expect(data.fechaAdquisicion).toEqual(new Date('2024-05-10T00:00:00.000Z'));
    expect(db.recurso.findFirst.mock.calls[0]![0].where.OR).toEqual([
      { codigoInterno: 'COMP-LAP-010' },
      { numeroSerie: 'HP450-0010' },
    ]);
    // F6.03: el alta queda en la bitácora a nombre del Encargado (id 3).
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: 3,
        accion: 'RECURSO_CREADO',
        entidad: 'RECURSO',
        entidadId: '11',
      }),
    ]);
  });

  it('el Administrador crea recursos en cualquier laboratorio', async () => {
    prepararAltaValida(2);
    db.recurso.create.mockResolvedValue(filaRecurso({ id: 12, laboratorioId: 2 }));

    const res = await request(app)
      .post('/api/recursos')
      .set('Authorization', ADMIN)
      .send({ ...nuevoRecurso, laboratorioId: 2, estado: 'EN_REPARACION' });

    expect(res.status).toBe(201);
    expect(db.recurso.create.mock.calls[0]![0].data).toMatchObject({
      laboratorioId: 2,
      estado: 'EN_REPARACION',
    });
  });

  it('un Encargado de Lab A no puede crear recurso en Lab B (403)', async () => {
    const res = await request(app)
      .post('/api/recursos')
      .set('Authorization', ENCARGADO_COMP)
      .send({ ...nuevoRecurso, laboratorioId: 2 });

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('LABORATORIO_FUERA_DE_ALCANCE');
    expect(db.laboratorio.findUnique).not.toHaveBeenCalled();
    expect(db.recurso.create).not.toHaveBeenCalled();
  });

  it('los roles de solo lectura no pueden crear recursos (403)', async () => {
    for (const usuario of SOLO_LECTURA) {
      const res = await request(app)
        .post('/api/recursos')
        .set('Authorization', bearer(usuario))
        .send(nuevoRecurso);
      expect(res.status).toBe(403);
      expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
    }
    expect(db.recurso.create).not.toHaveBeenCalled();
  });

  it('rechaza código interno o número de serie duplicados (409)', async () => {
    prepararAltaValida(1);
    db.recurso.findFirst
      .mockResolvedValueOnce({ codigoInterno: 'COMP-LAP-010', numeroSerie: null })
      .mockResolvedValueOnce({ codigoInterno: 'COMP-LAP-099', numeroSerie: 'HP450-0010' });

    const codigo = await request(app)
      .post('/api/recursos')
      .set('Authorization', ENCARGADO_COMP)
      .send(nuevoRecurso);
    const serie = await request(app)
      .post('/api/recursos')
      .set('Authorization', ENCARGADO_COMP)
      .send(nuevoRecurso);

    expect(codigo.status).toBe(409);
    expect(codigo.body.error.codigo).toBe('RECURSO_CODIGO_DUPLICADO');
    expect(serie.status).toBe(409);
    expect(serie.body.error.codigo).toBe('RECURSO_SERIE_DUPLICADA');
    expect(db.recurso.create).not.toHaveBeenCalled();
  });

  it('no crea recursos en laboratorios o categorías inactivos (409) o inexistentes (404)', async () => {
    db.laboratorio.findUnique
      .mockResolvedValueOnce(filaLaboratorio({ id: 1, activo: false }))
      .mockResolvedValue(filaLaboratorio({ id: 1 }));
    db.categoria.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(filaCategoria({ id: 1, activo: false }));
    const crear = () =>
      request(app).post('/api/recursos').set('Authorization', ADMIN).send(nuevoRecurso);

    const laboratorioInactivo = await crear();
    const categoriaInexistente = await crear();
    const categoriaInactiva = await crear();

    expect(laboratorioInactivo.status).toBe(409);
    expect(laboratorioInactivo.body.error.codigo).toBe('LABORATORIO_INACTIVO');
    expect(categoriaInexistente.status).toBe(404);
    expect(categoriaInexistente.body.error.codigo).toBe('CATEGORIA_NO_ENCONTRADA');
    expect(categoriaInactiva.status).toBe(409);
    expect(categoriaInactiva.body.error.codigo).toBe('CATEGORIA_INACTIVA');
    expect(db.recurso.create).not.toHaveBeenCalled();
  });

  it('valida el alta: estados no permitidos, campos obligatorios y fechas (400)', async () => {
    const prestado = await request(app)
      .post('/api/recursos')
      .set('Authorization', ADMIN)
      .send({ ...nuevoRecurso, estado: 'PRESTADO' });
    const sinLaboratorio = await request(app)
      .post('/api/recursos')
      .set('Authorization', ADMIN)
      .send({ codigoInterno: 'X-1', nombre: 'X', categoriaId: 1 });
    const fechaInvalida = await request(app)
      .post('/api/recursos')
      .set('Authorization', ADMIN)
      .send({ ...nuevoRecurso, fechaAdquisicion: '10/05/2024' });
    const fechaFutura = await request(app)
      .post('/api/recursos')
      .set('Authorization', ADMIN)
      .send({ ...nuevoRecurso, fechaAdquisicion: '2999-01-01' });

    expect(prestado.status).toBe(400);
    expect(prestado.body.error.detalles[0].campo).toBe('estado');
    expect(sinLaboratorio.status).toBe(400);
    expect(sinLaboratorio.body.error.detalles).toContainEqual({
      campo: 'laboratorioId',
      mensaje: 'Este campo es obligatorio.',
    });
    expect(fechaInvalida.status).toBe(400);
    expect(fechaInvalida.body.error.detalles).toEqual([
      { campo: 'fechaAdquisicion', mensaje: 'La fecha debe tener el formato AAAA-MM-DD.' },
    ]);
    expect(fechaFutura.status).toBe(400);
    expect(fechaFutura.body.error.detalles).toEqual([
      { campo: 'fechaAdquisicion', mensaje: 'La fecha de adquisición no puede ser futura.' },
    ]);
    expect(db.recurso.create).not.toHaveBeenCalled();
  });
});

describe('GET /api/recursos (catálogo)', () => {
  it('filtra recursos por laboratorio (200)', async () => {
    db.recurso.findMany.mockResolvedValue([
      filaRecurso({ id: 6, laboratorioId: 2, codigoInterno: 'ELEC-MED-001' }),
    ]);
    db.recurso.count.mockResolvedValue(1);

    const res = await request(app)
      .get('/api/recursos?laboratorioId=2')
      .set('Authorization', bearer(USUARIOS.estudiante));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      codigoInterno: 'ELEC-MED-001',
      laboratorioId: 2,
      laboratorio: { id: 2, codigo: 'LAB-ELEC' },
    });
    expect(res.body.meta).toEqual({ pagina: 1, porPagina: 20, total: 1 });
    const consulta = db.recurso.findMany.mock.calls[0]![0];
    expect(consulta.where).toEqual({ laboratorioId: 2, estado: { not: 'DADO_DE_BAJA' } });
    expect(db.recurso.count).toHaveBeenCalledWith({ where: consulta.where });
  });

  it('combina filtros de categoría, estado y texto con paginación', async () => {
    db.recurso.findMany.mockResolvedValue([]);
    db.recurso.count.mockResolvedValue(0);

    const res = await request(app)
      .get('/api/recursos?categoriaId=2&estado=DISPONIBLE&busqueda=epson&pagina=2&porPagina=10')
      .set('Authorization', bearer(USUARIOS.docente));

    expect(res.status).toBe(200);
    const consulta = db.recurso.findMany.mock.calls[0]![0];
    expect(consulta).toMatchObject({ skip: 10, take: 10, orderBy: { codigoInterno: 'asc' } });
    expect(consulta.where).toMatchObject({ categoriaId: 2, estado: 'DISPONIBLE' });
    expect(consulta.where.OR).toHaveLength(5);
    expect(consulta.where.OR).toContainEqual({ marca: { contains: 'epson', mode: 'insensitive' } });
  });

  it('incluirBajas=true también devuelve los recursos dados de baja', async () => {
    db.recurso.findMany.mockResolvedValue([]);
    db.recurso.count.mockResolvedValue(0);

    await request(app)
      .get('/api/recursos?incluirBajas=true')
      .set('Authorization', bearer(USUARIOS.auditor));

    expect(db.recurso.findMany.mock.calls[0]![0].where).toEqual({});
  });

  it('valida los filtros (400) y exige sesión (401)', async () => {
    const token = bearer(USUARIOS.estudiante);

    const estado = await request(app).get('/api/recursos?estado=ROTO').set('Authorization', token);
    const laboratorio = await request(app)
      .get('/api/recursos?laboratorioId=abc')
      .set('Authorization', token);
    const sinToken = await request(app).get('/api/recursos');

    expect(estado.status).toBe(400);
    expect(laboratorio.status).toBe(400);
    expect(sinToken.status).toBe(401);
    expect(db.recurso.findMany).not.toHaveBeenCalled();
  });

  it('GET /:id devuelve el recurso con su laboratorio y categoría, o 404', async () => {
    db.recurso.findUnique
      .mockResolvedValueOnce(filaRecurso({ id: 4 }))
      .mockResolvedValueOnce(null);
    const token = bearer(USUARIOS.soporte);

    const existe = await request(app).get('/api/recursos/4').set('Authorization', token);
    const noExiste = await request(app).get('/api/recursos/999').set('Authorization', token);

    expect(existe.status).toBe(200);
    expect(existe.body.data).toMatchObject({ id: 4, laboratorio: { id: 1 }, categoria: { id: 1 } });
    expect(noExiste.status).toBe(404);
    expect(noExiste.body.error.codigo).toBe('RECURSO_NO_ENCONTRADO');
  });
});

describe('PUT /api/recursos/:id', () => {
  it('el Encargado edita un recurso de su laboratorio (200)', async () => {
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 1, laboratorioId: 1 }));
    db.recurso.findFirst.mockResolvedValue(null);
    db.recurso.update.mockResolvedValue(filaRecurso({ id: 1, nombre: 'Laptop Dell (teclado ES)' }));

    const res = await request(app)
      .put('/api/recursos/1')
      .set('Authorization', ENCARGADO_COMP)
      .send({ nombre: 'Laptop Dell (teclado ES)', descripcion: null });

    expect(res.status).toBe(200);
    expect(res.body.data.nombre).toBe('Laptop Dell (teclado ES)');
    expect(db.recurso.update.mock.calls[0]![0]).toMatchObject({
      where: { id: 1 },
      data: { nombre: 'Laptop Dell (teclado ES)', descripcion: null },
    });
    expect(accionesAuditadas(db)).toEqual(['RECURSO_ACTUALIZADO']);
    expect(entradasAuditoria(db)[0]!.detalles).toEqual({ campos: ['nombre', 'descripcion'] });
  });

  it('un Encargado no edita recursos de otro laboratorio (403)', async () => {
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 6, laboratorioId: 2 }));

    const res = await request(app)
      .put('/api/recursos/6')
      .set('Authorization', ENCARGADO_COMP)
      .send({ nombre: 'Otro nombre' });

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('LABORATORIO_FUERA_DE_ALCANCE');
    expect(db.recurso.update).not.toHaveBeenCalled();
  });

  it('un Encargado no puede mover un recurso a un laboratorio que no gestiona (403)', async () => {
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 1, laboratorioId: 1 }));

    const res = await request(app)
      .put('/api/recursos/1')
      .set('Authorization', ENCARGADO_COMP)
      .send({ laboratorioId: 2 });

    expect(res.status).toBe(403);
    expect(db.recurso.update).not.toHaveBeenCalled();
  });

  it('no cambia de laboratorio un recurso con un préstamo en curso (409)', async () => {
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 1, laboratorioId: 1 }));
    db.laboratorio.findUnique.mockResolvedValue(filaLaboratorio({ id: 2 }));
    db.detallePrestamo.findMany.mockResolvedValue([{ prestamoId: 15, estado: 'PENDIENTE' }]);

    const res = await request(app)
      .put('/api/recursos/1')
      .set('Authorization', ADMIN)
      .send({ laboratorioId: 2 });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      codigo: 'RECURSO_CON_PRESTAMO_EN_CURSO',
      detalles: { prestamos: [15] },
    });
    expect(db.recurso.update).not.toHaveBeenCalled();
  });

  it('el estado no se edita con PUT (400) y un recurso dado de baja no se edita (409)', async () => {
    db.recurso.findUnique.mockResolvedValue(
      filaRecurso({ id: 2, estado: 'DADO_DE_BAJA', fechaBaja: new Date() }),
    );

    const estado = await request(app)
      .put('/api/recursos/2')
      .set('Authorization', ADMIN)
      .send({ estado: 'DISPONIBLE' });
    const dadoDeBaja = await request(app)
      .put('/api/recursos/2')
      .set('Authorization', ADMIN)
      .send({ nombre: 'Reutilizado' });

    expect(estado.status).toBe(400);
    expect(estado.body.error.codigo).toBe('VALIDACION_ERROR');
    expect(dadoDeBaja.status).toBe(409);
    expect(dadoDeBaja.body.error.codigo).toBe('RECURSO_DADO_DE_BAJA');
    expect(db.recurso.update).not.toHaveBeenCalled();
  });
});

describe('PATCH /api/recursos/:id/baja (baja lógica)', () => {
  it('la baja lógica de un recurso con préstamo activo falla (409, Conflicto 4)', async () => {
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 1, estado: 'PRESTADO' }));
    db.detallePrestamo.findMany.mockResolvedValue([{ prestamoId: 21, estado: 'ACTIVO' }]);

    const res = await request(app)
      .patch('/api/recursos/1/baja')
      .set('Authorization', ENCARGADO_COMP)
      .send({ motivo: 'Obsoleto' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      codigo: 'RECURSO_CON_PRESTAMO_ACTIVO',
      detalles: { prestamos: [21] },
    });
    expect(db.detallePrestamo.findMany).toHaveBeenCalledWith({
      where: { recursoId: 1, estado: { in: ['PENDIENTE', 'ACTIVO'] } },
      select: { prestamoId: true, estado: true },
    });
    expect(db.recurso.update).not.toHaveBeenCalled();
  });

  it('tampoco se da de baja con solicitudes pendientes (409)', async () => {
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 1 }));
    db.detallePrestamo.findMany.mockResolvedValue([{ prestamoId: 30, estado: 'PENDIENTE' }]);

    const res = await request(app)
      .patch('/api/recursos/1/baja')
      .set('Authorization', ADMIN)
      .send({ motivo: 'Obsoleto' });

    expect(res.status).toBe(409);
    expect(res.body.error.codigo).toBe('RECURSO_CON_SOLICITUD_PENDIENTE');
    expect(db.recurso.update).not.toHaveBeenCalled();
  });

  it('da de baja guardando estado, fechaBaja y motivo en una transacción (sin borrado físico)', async () => {
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 3, estado: 'EN_REPARACION' }));
    db.detallePrestamo.findMany.mockResolvedValue([]);
    db.recurso.update.mockResolvedValue(
      filaRecurso({
        id: 3,
        estado: 'DADO_DE_BAJA',
        fechaBaja: new Date('2026-12-08T15:00:00.000Z'),
        motivoBaja: 'Placa base dañada sin reparación',
      }),
    );

    const res = await request(app)
      .patch('/api/recursos/3/baja')
      .set('Authorization', ENCARGADO_COMP)
      .send({ motivo: '  Placa base dañada sin reparación ' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: 3,
      estado: 'DADO_DE_BAJA',
      motivoBaja: 'Placa base dañada sin reparación',
    });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    const { where, data } = db.recurso.update.mock.calls[0]![0];
    expect(where).toEqual({ id: 3 });
    expect(data).toMatchObject({
      estado: 'DADO_DE_BAJA',
      motivoBaja: 'Placa base dañada sin reparación',
    });
    // CHECK recursos_baja_chk: DADO_DE_BAJA exige fecha_baja.
    expect(data.fechaBaja).toBeInstanceOf(Date);
    // F6.03: baja auditada con el estado anterior y el motivo.
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: 3,
        accion: 'RECURSO_DADO_DE_BAJA',
        entidadId: '3',
        detalles: expect.objectContaining({
          estadoAnterior: 'EN_REPARACION',
          motivo: 'Placa base dañada sin reparación',
        }),
      }),
    ]);
  });

  it('exige motivo (400) y no repite la baja de un recurso ya dado de baja (409)', async () => {
    db.recurso.findUnique.mockResolvedValue(
      filaRecurso({ id: 2, estado: 'DADO_DE_BAJA', fechaBaja: new Date() }),
    );

    const sinMotivo = await request(app)
      .patch('/api/recursos/2/baja')
      .set('Authorization', ADMIN)
      .send({});
    const repetida = await request(app)
      .patch('/api/recursos/2/baja')
      .set('Authorization', ADMIN)
      .send({ motivo: 'Otra vez' });

    expect(sinMotivo.status).toBe(400);
    expect(sinMotivo.body.error.detalles[0].campo).toBe('motivo');
    expect(repetida.status).toBe(409);
    expect(repetida.body.error.codigo).toBe('RECURSO_YA_DADO_DE_BAJA');
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('un Encargado no da de baja recursos de otro laboratorio ni el Auditor puede hacerlo (403)', async () => {
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 6, laboratorioId: 2 }));

    const otroLaboratorio = await request(app)
      .patch('/api/recursos/6/baja')
      .set('Authorization', ENCARGADO_COMP)
      .send({ motivo: 'Obsoleto' });
    const auditor = await request(app)
      .patch('/api/recursos/6/baja')
      .set('Authorization', bearer(USUARIOS.auditor))
      .send({ motivo: 'Obsoleto' });

    expect(otroLaboratorio.status).toBe(403);
    expect(otroLaboratorio.body.error.codigo).toBe('LABORATORIO_FUERA_DE_ALCANCE');
    expect(auditor.status).toBe(403);
    expect(auditor.body.error.codigo).toBe('ROL_INSUFICIENTE');
    expect(db.recurso.update).not.toHaveBeenCalled();
  });
});

// =============================================================================================
// W15 (Parte 6): el Encargado debe seguir asignado EN LA BD, aunque su token diga lo contrario.
// =============================================================================================

describe('W15 — asignación vigente del Encargado en las escrituras de recursos', () => {
  it('un Encargado desasignado (o bloqueado) con el token aún vigente no crea, edita ni da de baja (403)', async () => {
    db.laboratorioEncargado.findFirst.mockResolvedValue(null);
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 1, laboratorioId: 1 }));

    const crear = await request(app)
      .post('/api/recursos')
      .set('Authorization', ENCARGADO_COMP)
      .send(nuevoRecurso);
    const editar = await request(app)
      .put('/api/recursos/1')
      .set('Authorization', ENCARGADO_COMP)
      .send({ nombre: 'Otro nombre' });
    const baja = await request(app)
      .patch('/api/recursos/1/baja')
      .set('Authorization', ENCARGADO_COMP)
      .send({ motivo: 'Obsoleto' });

    for (const res of [crear, editar, baja]) {
      expect(res.status).toBe(403);
      expect(res.body.error.codigo).toBe('ENCARGADO_NO_VIGENTE');
    }
    expect(db.laboratorioEncargado.findFirst).toHaveBeenCalledWith({
      where: { laboratorioId: 1, usuarioId: 3, fechaFin: null, usuario: { estado: 'ACTIVO' } },
      select: { id: true },
    });
    expect(db.recurso.create).not.toHaveBeenCalled();
    expect(db.recurso.update).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.auditoria.createMany).not.toHaveBeenCalled();
  });

  it('el Administrador no necesita asignación: no se consulta laboratorios_encargados', async () => {
    prepararAltaValida(2);
    db.recurso.create.mockResolvedValue(filaRecurso({ id: 12, laboratorioId: 2 }));

    const res = await request(app)
      .post('/api/recursos')
      .set('Authorization', ADMIN)
      .send({ ...nuevoRecurso, laboratorioId: 2 });

    expect(res.status).toBe(201);
    expect(db.laboratorioEncargado.findFirst).not.toHaveBeenCalled();
    expect(entradasAuditoria(db)[0]).toMatchObject({ usuarioId: 5, accion: 'RECURSO_CREADO' });
  });

  it('al mover un recurso, también exige la asignación vigente en el laboratorio de destino', async () => {
    const encargadoDosLabs: UsuarioPrueba = {
      id: 3,
      roles: ['ENCARGADO_LAB'],
      laboratorios: [1, 2],
    };
    db.recurso.findUnique.mockResolvedValue(filaRecurso({ id: 1, laboratorioId: 1 }));
    db.laboratorioEncargado.findFirst
      .mockResolvedValueOnce({ id: 1 }) // vigente en LAB-COMP (origen)
      .mockResolvedValueOnce(null); // ya no en LAB-ELEC (destino)

    const res = await request(app)
      .put('/api/recursos/1')
      .set('Authorization', bearer(encargadoDosLabs))
      .send({ laboratorioId: 2 });

    expect(res.status).toBe(403);
    expect(res.body.error.codigo).toBe('ENCARGADO_NO_VIGENTE');
    expect(db.laboratorioEncargado.findFirst.mock.calls[1]![0].where.laboratorioId).toBe(2);
    expect(db.recurso.update).not.toHaveBeenCalled();
  });
});
