/**
 * UniHelp — Esquemas zod reutilizables por varios recursos de la API.
 */
import { z } from 'zod';
import './zod-es';

/** Identificador entero positivo en parámetros de ruta o query (acepta texto: `?laboratorioId=2`). */
export const idDto = z.coerce
  .number()
  .int()
  .positive('El identificador debe ser un entero positivo.');

/** Identificador entero positivo en el cuerpo JSON (sin coerción: `true` o `"3"` no valen). */
export const idCuerpoDto = z
  .number()
  .int()
  .positive('El identificador debe ser un entero positivo.');

/** Parámetro de ruta `:id` (entero positivo). */
export const idParamDto = z.object({
  id: idDto,
});

/**
 * Paginación por query (`?pagina=1&porPagina=20`, CONVENCIONES §3.1).
 * Respuesta: `{ data: [...], meta: { pagina, porPagina, total } }`.
 */
export const paginacionDto = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginacionDto = z.infer<typeof paginacionDto>;

/** Booleano en query string: solo `true` o `false` (`?activo=true`). */
export const booleanoQueryDto = z
  .enum(['true', 'false'])
  .transform((valor) => valor === 'true');

/** Texto de búsqueda libre en listados (`?busqueda=...`). */
export const busquedaDto = z.string().trim().min(1).max(100);

/** Para `.refine()` de los DTOs de actualización parcial: al menos un campo. */
export const noVacio = (datos: object): boolean => Object.keys(datos).length > 0;
export const MENSAJE_NO_VACIO = 'Debe enviar al menos un campo para actualizar.';

/**
 * (Parte 6) Día `AAAA-MM-DD` en query (filtros de reportes y auditoría) → `Date` a las 00:00 UTC.
 * El filtro `hasta` es inclusivo: `utils/fechas.util.ts › filtroRangoFechas` llega al final del día.
 */
export const fechaDiaDto = z
  .string()
  .date('La fecha debe tener el formato AAAA-MM-DD.')
  .transform((valor) => new Date(`${valor}T00:00:00.000Z`));

/** Filtros `?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` (ambos opcionales). */
export const rangoFechasDto = z.object({
  desde: fechaDiaDto.optional(),
  hasta: fechaDiaDto.optional(),
});

/**
 * Para `.refine()`: `desde` no puede ser posterior a `hasta`. Comprueba que sean `Date` porque en
 * zod 3 el refinamiento del objeto se ejecuta aunque alguna fecha haya fallado su validación.
 */
export const rangoFechasValido = (datos: { desde?: unknown; hasta?: unknown }): boolean =>
  !(datos.desde instanceof Date) || !(datos.hasta instanceof Date) || datos.desde <= datos.hasta;
export const MENSAJE_RANGO_FECHAS = 'La fecha "desde" no puede ser posterior a "hasta".';
