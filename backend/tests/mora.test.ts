/**
 * E5.03 — Cálculo de mora (función pura), marcado de préstamos VENCIDOS y job periódico.
 * Test unitario: Prisma se sustituye por un cliente falso (no necesita PostgreSQL).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../prisma/prisma', async () => {
  const { crearPrismaFalso } = await import('./helpers/prisma-falso');
  return { prisma: crearPrismaFalso() };
});

import { prisma } from '../prisma/prisma';
import {
  iniciarRevisionVencimientos,
  revisarVencimientos,
} from '../src/jobs/vencimientos.job';
import { calcularMora, marcarPrestamosVencidos, MS_POR_DIA } from '../src/services/mora.service';
import { entradasAuditoria, reiniciarPrismaFalso, type PrismaFalso } from './helpers/prisma-falso';

const db = prisma as unknown as PrismaFalso;
const ESPERADA = new Date('2026-12-10T18:00:00.000Z');
const SIN_GRACIA = { diasGracia: 0, montoMoraPorDia: 1 };

const despues = (ms: number) => new Date(ESPERADA.getTime() + ms);

beforeEach(() => {
  reiniciarPrismaFalso(db);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('calcularMora', () => {
  it('sin retraso (antes o justo a la hora esperada) no hay mora', () => {
    expect(calcularMora(ESPERADA, despues(-MS_POR_DIA), SIN_GRACIA)).toEqual({
      diasRetraso: 0,
      diasCobrables: 0,
      montoPorDia: 1,
      montoTotal: 0,
    });
    expect(calcularMora(ESPERADA, ESPERADA, SIN_GRACIA).diasRetraso).toBe(0);
  });

  it('cada día o fracción de retraso cuenta como un día', () => {
    expect(calcularMora(ESPERADA, despues(60 * 1000), SIN_GRACIA).diasRetraso).toBe(1);
    expect(calcularMora(ESPERADA, despues(MS_POR_DIA), SIN_GRACIA).diasRetraso).toBe(1);
    expect(calcularMora(ESPERADA, despues(MS_POR_DIA + 1), SIN_GRACIA)).toMatchObject({
      diasRetraso: 2,
      montoTotal: 2,
    });
  });

  it('descuenta los días de gracia y redondea los importes a céntimos', () => {
    expect(
      calcularMora(ESPERADA, despues(3 * MS_POR_DIA), { diasGracia: 1, montoMoraPorDia: 0.1 }),
    ).toEqual({ diasRetraso: 3, diasCobrables: 2, montoPorDia: 0.1, montoTotal: 0.2 });
    // 3 × 0,10 sin redondeo daría 0,30000000000000004.
    expect(
      calcularMora(ESPERADA, despues(3 * MS_POR_DIA), { diasGracia: 0, montoMoraPorDia: 0.1 })
        .montoTotal,
    ).toBe(0.3);
    expect(
      calcularMora(ESPERADA, despues(2 * MS_POR_DIA), { diasGracia: 5, montoMoraPorDia: 1 }),
    ).toMatchObject({ diasRetraso: 2, diasCobrables: 0, montoTotal: 0 });
  });
});

describe('marcarPrestamosVencidos', () => {
  it('pasa a VENCIDO los préstamos ACTIVOS con la fecha esperada ya pasada', async () => {
    db.prestamo.updateMany.mockResolvedValue({ count: 3 });
    const ahora = new Date('2026-12-11T00:00:00.000Z');

    await expect(marcarPrestamosVencidos(ahora)).resolves.toBe(3);
    expect(db.prestamo.updateMany).toHaveBeenCalledWith({
      where: { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: ahora } },
      data: { estado: 'VENCIDO' },
    });
    // F6.03: un único registro del sistema (sin usuario) por pasada con cambios.
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: null,
        accion: 'PRESTAMOS_VENCIDOS_MARCADOS',
        entidad: 'PRESTAMO',
        entidadId: null,
        detalles: { cantidad: 3, fechaCorte: '2026-12-11T00:00:00.000Z' },
      }),
    ]);
  });

  it('si no vence ningún préstamo no escribe en la bitácora (el job corre cada 15 min)', async () => {
    db.prestamo.updateMany.mockResolvedValue({ count: 0 });

    await expect(marcarPrestamosVencidos()).resolves.toBe(0);
    expect(db.auditoria.createMany).not.toHaveBeenCalled();
  });
});

describe('job de vencimientos', () => {
  it('revisarVencimientos no lanza si la BD falla (lo registra y devuelve 0)', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    db.prestamo.updateMany.mockRejectedValue(new Error('BD caída'));

    await expect(revisarVencimientos()).resolves.toBe(0);
    expect(consola).toHaveBeenCalled();
  });

  it('revisa al arrancar y después en cada intervalo hasta que se detiene', async () => {
    vi.useFakeTimers();
    db.prestamo.updateMany.mockResolvedValue({ count: 0 });

    const detener = iniciarRevisionVencimientos(1000);
    expect(db.prestamo.updateMany).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(2000);
    expect(db.prestamo.updateMany).toHaveBeenCalledTimes(3);

    detener();
    await vi.advanceTimersByTimeAsync(5000);
    expect(db.prestamo.updateMany).toHaveBeenCalledTimes(3);
  });
});
