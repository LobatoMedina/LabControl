/**
 * UniHelp — DTOs de los reportes (Tarea F6.01). Solo query string (GET).
 *
 * Todos aceptan `?formato=json|csv` (json por defecto) y, para el CSV, `?separador=coma|puntoycoma`
 * (coma por defecto, RFC 4180; el punto y coma es el separador que espera Excel en español).
 */
import { z } from 'zod';
import {
  booleanoQueryDto,
  idDto,
  MENSAJE_RANGO_FECHAS,
  rangoFechasDto,
  rangoFechasValido,
} from './comun.dto';
import { ESTADOS_PRESTAMO } from './prestamo.dto';
import { ESTADOS_RECURSO } from './recurso.dto';
import './zod-es';

export const FORMATOS_REPORTE = ['json', 'csv'] as const;
export type FormatoReporte = (typeof FORMATOS_REPORTE)[number];

const opcionesSalidaDto = z.object({
  formato: z.enum(FORMATOS_REPORTE).default('json'),
  separador: z
    .enum(['coma', 'puntoycoma'])
    .default('coma')
    .transform((valor): ',' | ';' => (valor === 'coma' ? ',' : ';')),
});

/**
 * GET /api/reportes/inventario?laboratorioId&categoriaId&estado&incluirBajas&formato&separador
 * Como el catálogo, oculta los recursos DADO_DE_BAJA salvo con `estado=DADO_DE_BAJA` o
 * `incluirBajas=true`.
 */
export const reporteInventarioDto = opcionesSalidaDto.extend({
  laboratorioId: idDto.optional(),
  categoriaId: idDto.optional(),
  estado: z.enum(ESTADOS_RECURSO).optional(),
  incluirBajas: booleanoQueryDto.optional(),
});

export type ReporteInventarioDto = z.infer<typeof reporteInventarioDto>;

/**
 * GET /api/reportes/prestamos?laboratorioId&estado&desde&hasta&formato&separador
 * Sin `estado` es el historial completo; `estado=ACTIVO` son los préstamos activos.
 * `desde`/`hasta` (AAAA-MM-DD, `hasta` inclusivo) filtran por fecha de solicitud.
 */
export const reportePrestamosDto = opcionesSalidaDto
  .extend({
    laboratorioId: idDto.optional(),
    estado: z.enum(ESTADOS_PRESTAMO).optional(),
    ...rangoFechasDto.shape,
  })
  .refine(rangoFechasValido, { message: MENSAJE_RANGO_FECHAS, path: ['hasta'] });

export type ReportePrestamosDto = z.infer<typeof reportePrestamosDto>;

/**
 * GET /api/reportes/vencidos?laboratorioId&desde&hasta&formato&separador
 * `desde`/`hasta` filtran por fecha de devolución esperada.
 */
export const reporteVencidosDto = opcionesSalidaDto
  .extend({
    laboratorioId: idDto.optional(),
    ...rangoFechasDto.shape,
  })
  .refine(rangoFechasValido, { message: MENSAJE_RANGO_FECHAS, path: ['hasta'] });

export type ReporteVencidosDto = z.infer<typeof reporteVencidosDto>;
