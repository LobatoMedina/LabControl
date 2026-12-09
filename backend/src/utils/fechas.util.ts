/**
 * UniHelp — Utilidades de fechas para filtros (Parte 6: reportes y auditoría).
 */

export const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Filtro de Prisma para un campo DateTime (compatible con cualquier `DateTimeFilter`). */
export interface FiltroRangoFechas {
  gte?: Date;
  lt?: Date;
}

/**
 * Convierte `desde` y `hasta` (días a las 00:00 UTC, ver `fechaDiaDto`) en un filtro
 * `{ gte: desde, lt: hasta + 1 día }`: `hasta` incluye todo ese día. `undefined` si no hay
 * ninguno de los dos.
 */
export function filtroRangoFechas(desde?: Date, hasta?: Date): FiltroRangoFechas | undefined {
  if (!desde && !hasta) return undefined;
  const filtro: FiltroRangoFechas = {};
  if (desde) filtro.gte = desde;
  if (hasta) filtro.lt = new Date(hasta.getTime() + MS_POR_DIA);
  return filtro;
}

/** `AAAA-MM-DD` de una fecha en UTC (nombres de archivo y columnas DATE en los CSV). */
export function diaIso(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}
