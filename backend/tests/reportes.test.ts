/**
 * F6.01 — Reportes de inventario, préstamos y vencidos (JSON y CSV) con alcance por rol:
 * ADMINISTRADOR y AUDITOR global, ENCARGADO_LAB solo sus laboratorios (Conflicto 2).
 * Incluye la utilidad CSV (RFC 4180, BOM UTF-8 y protección contra inyección de fórmulas).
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
import { BOM_UTF8, celdaCsv, generarCsv } from '../src/utils/csv.util';
import { diaIso } from '../src/utils/fechas.util';
import {
  bearer,
  filaMora,
  filaPrestamo,
  filaRecurso,
  USUARIOS,
  type UsuarioPrueba,
} from './helpers/fabricas';
import { reiniciarPrismaFalso, type PrismaFalso } from './helpers/prisma-falso';

const db = prisma as unknown as PrismaFalso;
const ADMIN = bearer(USUARIOS.administrador);
const AUDITOR = bearer(USUARIOS.auditor);
const ENCARGADO_COMP = bearer(USUARIOS.encargadoComputacion); // laboratorio 1
const DIA = 24 * 60 * 60 * 1000;

const ENDPOINTS = ['/api/reportes/inventario', '/api/reportes/prestamos', '/api/reportes/vencidos'];

/** Supertest: cuerpo crudo como Buffer (para comprobar el BOM byte a byte). */
function comoBuffer(
  res: unknown,
  callback: (error: Error | null, cuerpo: Buffer) => void,
): void {
  const flujo = res as NodeJS.ReadableStream;
  const trozos: Buffer[] = [];
  flujo.on('data', (trozo: Buffer) => trozos.push(trozo));
  flujo.on('end', () => callback(null, Buffer.concat(trozos)));
}

beforeEach(() => {
  reiniciarPrismaFalso(db);
  // marcarPrestamosVencidos() (reporte de préstamos) no cambia nada salvo que el test lo indique.
  db.prestamo.updateMany.mockResolvedValue({ count: 0 });
});

// =============================================================================================
// Permisos
// =============================================================================================

describe('permisos de /api/reportes', () => {
  it('Estudiante, Docente y Soporte Técnico no acceden a ningún reporte (403); sin token 401', async () => {
    const roles: UsuarioPrueba[] = [USUARIOS.estudiante, USUARIOS.docente, USUARIOS.soporte];
    for (const ruta of ENDPOINTS) {
      for (const usuario of roles) {
        const res = await request(app).get(ruta).set('Authorization', bearer(usuario));
        expect(res.status).toBe(403);
        expect(res.body.error.codigo).toBe('ROL_INSUFICIENTE');
      }
      expect((await request(app).get(ruta)).status).toBe(401);
    }
    expect(db.recurso.findMany).not.toHaveBeenCalled();
    expect(db.prestamo.findMany).not.toHaveBeenCalled();
  });

  it('un Encargado sin laboratorioId solo ve sus laboratorios; con uno ajeno recibe 403', async () => {
    db.recurso.findMany.mockResolvedValue([filaRecurso({ id: 1 })]);
    db.prestamo.findMany.mockResolvedValue([]);

    const propios = await request(app)
      .get('/api/reportes/inventario')
      .set('Authorization', ENCARGADO_COMP);
    const ajenos = await Promise.all(
      ENDPOINTS.map((ruta) =>
        request(app).get(`${ruta}?laboratorioId=2`).set('Authorization', ENCARGADO_COMP),
      ),
    );
    const suLaboratorio = await request(app)
      .get('/api/reportes/vencidos?laboratorioId=1')
      .set('Authorization', ENCARGADO_COMP);

    expect(propios.status).toBe(200);
    expect(db.recurso.findMany.mock.calls[0]![0].where.laboratorioId).toEqual({ in: [1] });
    expect(propios.body.meta.laboratorios).toEqual([1]);
    for (const res of ajenos) {
      expect(res.status).toBe(403);
      expect(res.body.error.codigo).toBe('LABORATORIO_FUERA_DE_ALCANCE');
    }
    expect(suLaboratorio.status).toBe(200);
    expect(db.prestamo.findMany.mock.calls.at(-1)![0].where.laboratorioId).toBe(1);
  });

  it('el Auditor tiene alcance global (sin filtro de laboratorio)', async () => {
    db.recurso.findMany.mockResolvedValue([]);

    const res = await request(app).get('/api/reportes/inventario').set('Authorization', AUDITOR);

    expect(res.status).toBe(200);
    expect(db.recurso.findMany.mock.calls[0]![0].where).toEqual({
      estado: { not: 'DADO_DE_BAJA' },
    });
    expect(res.body.meta.laboratorios).toBeNull();
  });
});

// =============================================================================================
// GET /api/reportes/inventario
// =============================================================================================

describe('GET /api/reportes/inventario', () => {
  it('reporte de inventario filtrado por laboratorio, con el estado y el resumen por estado', async () => {
    db.recurso.findMany.mockResolvedValue([
      filaRecurso({ id: 6, laboratorioId: 2, codigoInterno: 'ELEC-MED-001' }),
      filaRecurso({ id: 7, laboratorioId: 2, codigoInterno: 'ELEC-OSC-001', estado: 'PRESTADO' }),
      filaRecurso({ id: 8, laboratorioId: 2, codigoInterno: 'ELEC-OSC-002', estado: 'PRESTADO' }),
    ]);

    const res = await request(app)
      .get('/api/reportes/inventario?laboratorioId=2&categoriaId=3')
      .set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.data[1]).toMatchObject({
      codigoInterno: 'ELEC-OSC-001',
      estado: 'PRESTADO',
      laboratorio: { id: 2, codigo: 'LAB-ELEC' },
    });
    expect(res.body.meta).toMatchObject({
      total: 3,
      truncado: false,
      laboratorios: [2],
      porEstado: { DISPONIBLE: 1, PRESTADO: 2, EN_REPARACION: 0, PERDIDO: 0, DADO_DE_BAJA: 0 },
    });
    expect(typeof res.body.meta.generadoEn).toBe('string');
    const consulta = db.recurso.findMany.mock.calls[0]![0];
    expect(consulta.where).toEqual({
      laboratorioId: 2,
      categoriaId: 3,
      estado: { not: 'DADO_DE_BAJA' },
    });
    expect(consulta.orderBy).toEqual([{ laboratorio: { codigo: 'asc' } }, { codigoInterno: 'asc' }]);
  });

  it('estado=DADO_DE_BAJA o incluirBajas=true incluyen las bajas; filtros inválidos → 400', async () => {
    db.recurso.findMany.mockResolvedValue([]);

    const inventario = (query: string) =>
      request(app).get(`/api/reportes/inventario?${query}`).set('Authorization', ADMIN);
    await inventario('estado=DADO_DE_BAJA');
    await inventario('incluirBajas=true');
    const estado = await inventario('estado=ROTO');
    const formato = await inventario('formato=pdf');

    expect(db.recurso.findMany.mock.calls[0]![0].where).toEqual({ estado: 'DADO_DE_BAJA' });
    expect(db.recurso.findMany.mock.calls[1]![0].where).toEqual({});
    expect(estado.status).toBe(400);
    expect(formato.status).toBe(400);
  });
});

// =============================================================================================
// GET /api/reportes/prestamos y /vencidos
// =============================================================================================

describe('GET /api/reportes/prestamos', () => {
  it('filtra por estado y fecha de solicitud (hasta inclusivo) y marca antes los vencidos', async () => {
    db.prestamo.findMany.mockResolvedValue([
      filaPrestamo({ id: 3, estado: 'ACTIVO', recursos: [1, 2] }),
    ]);

    const res = await request(app)
      .get('/api/reportes/prestamos?estado=ACTIVO&desde=2026-12-01&hasta=2026-12-05')
      .set('Authorization', AUDITOR);

    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ id: 3, estado: 'ACTIVO' });
    expect(res.body.meta).toMatchObject({ total: 1, porEstado: { ACTIVO: 1, PENDIENTE: 0 } });
    expect(db.prestamo.updateMany).toHaveBeenCalledWith({
      where: { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: expect.any(Date) } },
      data: { estado: 'VENCIDO' },
    });
    expect(db.prestamo.findMany.mock.calls[0]![0].where).toEqual({
      estado: 'ACTIVO',
      fechaSolicitud: {
        gte: new Date('2026-12-01T00:00:00.000Z'),
        lt: new Date('2026-12-06T00:00:00.000Z'),
      },
    });
  });

  it('rechaza un rango de fechas invertido o mal formado (400)', async () => {
    const invertido = await request(app)
      .get('/api/reportes/prestamos?desde=2026-12-10&hasta=2026-12-01')
      .set('Authorization', ADMIN);
    const malFormado = await request(app)
      .get('/api/reportes/prestamos?desde=ayer')
      .set('Authorization', ADMIN);

    expect(invertido.status).toBe(400);
    expect(malFormado.status).toBe(400);
    expect(db.prestamo.findMany).not.toHaveBeenCalled();
  });
});

describe('GET /api/reportes/vencidos', () => {
  it('reporte de vencidos: VENCIDOS y ACTIVOS fuera de plazo, con días de retraso y mora estimada', async () => {
    const haceDosDias = new Date(Date.now() - 2 * DIA + 60_000);
    db.prestamo.findMany.mockResolvedValue([
      filaPrestamo({ id: 4, estado: 'VENCIDO', fechaDevolucionEsperada: haceDosDias }),
      filaPrestamo({
        id: 9,
        estado: 'ACTIVO',
        laboratorioId: 2,
        fechaDevolucionEsperada: new Date(Date.now() - 60_000),
      }),
    ]);

    const res = await request(app).get('/api/reportes/vencidos').set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.data.map((p: { id: number }) => p.id)).toEqual([4, 9]);
    expect(res.body.data[0]).toMatchObject({
      diasRetraso: 2,
      moraEstimada: { diasRetraso: 2, diasCobrables: 2, montoTotal: 2 },
    });
    expect(res.body.data[1]).toMatchObject({ diasRetraso: 1 });
    // Configuración por defecto (sin fila): 1,00 por día y 0 días de gracia.
    expect(res.body.meta).toMatchObject({ total: 2, montoMoraEstimadaTotal: 3 });
    const consulta = db.prestamo.findMany.mock.calls[0]![0];
    expect(consulta.where.OR).toEqual([
      { estado: 'VENCIDO' },
      { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: expect.any(Date) } },
    ]);
    expect(consulta.orderBy).toEqual([{ fechaDevolucionEsperada: 'asc' }, { id: 'asc' }]);
    // No escribe nada: no depende del job de vencimientos.
    expect(db.prestamo.updateMany).not.toHaveBeenCalled();
  });
});

// =============================================================================================
// CSV
// =============================================================================================

describe('exportación a CSV', () => {
  it('el CSV de inventario es válido: cabeceras de descarga, BOM, cabecera, CRLF y escapado', async () => {
    db.recurso.findMany.mockResolvedValue([
      filaRecurso({ id: 1, nombre: 'Cable "HDMI", 2 m', marca: null }),
      filaRecurso({ id: 2, codigoInterno: 'COMP-LAP-002', nombre: '=HYPERLINK("http://x")' }),
    ]);

    const res = await request(app)
      .get('/api/reportes/inventario?formato=csv')
      .set('Authorization', ADMIN)
      .buffer(true)
      .parse(comoBuffer);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toBe(
      `attachment; filename="unihelp-inventario-${diaIso(new Date())}.csv"`,
    );
    const cuerpo = res.body as Buffer;
    // BOM UTF-8 (EF BB BF) para que Excel muestre bien las tildes.
    expect([...cuerpo.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const lineas = cuerpo.toString('utf8').slice(1).split('\r\n');
    expect(lineas[0]).toBe(
      'id,codigo_interno,nombre,categoria,laboratorio_codigo,laboratorio,estado,marca,modelo,' +
        'numero_serie,fecha_adquisicion,fecha_baja,motivo_baja',
    );
    expect(lineas).toHaveLength(4); // cabecera + 2 filas + línea vacía tras el último CRLF
    expect(lineas[3]).toBe('');
    // Comillas y comas escapadas (RFC 4180) y celda vacía para null.
    expect(lineas[1]).toBe(
      '1,COMP-LAP-001,"Cable ""HDMI"", 2 m",Computadoras portátiles,LAB-COMP,' +
        'Laboratorio de Computación,DISPONIBLE,,Latitude 5440,DL5440-0001,,,',
    );
    // Inyección de fórmulas neutralizada con un apóstrofo.
    expect(lineas[2]).toContain(`"'=HYPERLINK(""http://x"")"`);
  });

  it('los reportes de préstamos y vencidos también se exportan (separador punto y coma)', async () => {
    db.prestamo.findMany.mockResolvedValue([
      filaPrestamo({
        id: 4,
        estado: 'VENCIDO',
        fechaDevolucionEsperada: new Date(Date.now() - DIA + 60_000),
        mora: filaMora({ prestamoId: 4, montoTotal: '2' }),
        recursos: [1, 2],
      }),
    ]);

    const prestamos = await request(app)
      .get('/api/reportes/prestamos?formato=csv&separador=puntoycoma')
      .set('Authorization', ADMIN);
    const vencidos = await request(app)
      .get('/api/reportes/vencidos?formato=csv')
      .set('Authorization', ADMIN);

    expect(prestamos.status).toBe(200);
    expect(prestamos.headers['content-disposition']).toContain('unihelp-prestamos-');
    const filasPrestamos = prestamos.text.replace(BOM_UTF8, '').split('\r\n');
    expect(filasPrestamos[0]!.startsWith('id;estado;laboratorio_codigo;solicitante;')).toBe(true);
    expect(filasPrestamos[1]).toContain('COMP-LAP-001 | COMP-LAP-002');
    expect(filasPrestamos[1]!.endsWith(';PENDIENTE;2')).toBe(true);

    expect(vencidos.status).toBe(200);
    expect(vencidos.headers['content-disposition']).toContain('unihelp-vencidos-');
    const filasVencidos = vencidos.text.replace(BOM_UTF8, '').split('\r\n');
    expect(filasVencidos[0]).toBe(
      'id,estado,laboratorio_codigo,solicitante,correo_solicitante,recursos,' +
        'fecha_devolucion_esperada,dias_retraso,dias_cobrables,mora_estimada',
    );
    expect(filasVencidos[1]!.endsWith(',1,1,1')).toBe(true);
  });

  it('celdaCsv: vacíos, números, fechas, escapado y fórmulas', () => {
    expect(celdaCsv(null)).toBe('');
    expect(celdaCsv(undefined)).toBe('');
    expect(celdaCsv(-5)).toBe('-5'); // un número negativo no es una fórmula
    expect(celdaCsv(true)).toBe('true');
    expect(celdaCsv(new Date('2026-12-08T10:00:00.000Z'))).toBe('2026-12-08T10:00:00.000Z');
    expect(celdaCsv('texto simple')).toBe('texto simple');
    expect(celdaCsv('a,b')).toBe('"a,b"');
    expect(celdaCsv('a;b')).toBe('a;b');
    expect(celdaCsv('a;b', ';')).toBe('"a;b"');
    expect(celdaCsv('dijo "hola"')).toBe('"dijo ""hola"""');
    expect(celdaCsv('línea 1\nlínea 2')).toBe('"línea 1\nlínea 2"');
    for (const peligrosa of ['=1+1', '+1', '-1', '@SUMA(A1)', '\tx', '\rx']) {
      expect(celdaCsv(peligrosa).replace(/^"/, '').startsWith("'")).toBe(true);
    }
  });

  it('generarCsv: BOM, cabecera y una línea CRLF por fila', () => {
    const csv = generarCsv(
      [
        { encabezado: 'id', valor: (fila: { id: number; nombre: string }) => fila.id },
        { encabezado: 'nombre', valor: (fila: { id: number; nombre: string }) => fila.nombre },
      ],
      [
        { id: 1, nombre: 'Ñandú' },
        { id: 2, nombre: 'Proyector, sala 2' },
      ],
    );

    expect(csv).toBe(`${BOM_UTF8}id,nombre\r\n1,Ñandú\r\n2,"Proyector, sala 2"\r\n`);
  });
});
