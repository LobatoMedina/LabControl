/**
 * UniHelp — DTOs de devolución y mora (Tarea E5.03).
 * Los objetos de entrada usan `.strict()` (un campo no previsto → 400).
 */
import type { CondicionRecurso, EstadoMora } from '@prisma/client';
import { z } from 'zod';
import { idCuerpoDto } from './comun.dto';
import './zod-es';

/** Condición física del recurso al devolverlo (enum `CondicionRecurso`). */
export const CONDICIONES_DEVOLUCION = [
  'BUENO',
  'DANADO',
  'PERDIDO',
] as const satisfies readonly CondicionRecurso[];

const observacionesDto = z.string().trim().min(1).max(2000);

/**
 * Un recurso devuelto. Si está DANADO o PERDIDO, `observaciones` es obligatoria: es la descripción
 * de la incidencia que se abre para Soporte Técnico (Conflicto 9).
 */
const detalleDevolucionDto = z
  .object({
    recursoId: idCuerpoDto,
    condicion: z.enum(CONDICIONES_DEVOLUCION),
    observaciones: observacionesDto.optional(),
  })
  .strict()
  .refine((detalle) => detalle.condicion === 'BUENO' || detalle.observaciones !== undefined, {
    message: 'Describa el daño o la pérdida del recurso.',
    path: ['observaciones'],
  });

/**
 * POST /api/prestamos/:id/devolucion — devolución TOTAL: un elemento por cada recurso del préstamo
 * (si un recurso no se devuelve, se registra como PERDIDO).
 */
export const registrarDevolucionDto = z
  .object({
    detalles: z
      .array(detalleDevolucionDto)
      .min(1, 'Indique el estado de cada recurso devuelto.')
      .max(50)
      .refine(
        (detalles) => new Set(detalles.map(({ recursoId }) => recursoId)).size === detalles.length,
        'Cada recurso debe aparecer una sola vez.',
      ),
    observaciones: observacionesDto.optional(),
  })
  .strict();

export type RegistrarDevolucionDto = z.infer<typeof registrarDevolucionDto>;

/** Estados a los que el ADMINISTRADOR puede llevar una mora PENDIENTE. */
export const ESTADOS_RESOLUCION_MORA = [
  'PAGADA',
  'CONDONADA',
] as const satisfies readonly EstadoMora[];

/** PATCH /api/prestamos/:id/mora — condonar exige explicar el motivo en `observaciones`. */
export const resolverMoraDto = z
  .object({
    estado: z.enum(ESTADOS_RESOLUCION_MORA),
    observaciones: observacionesDto.optional(),
  })
  .strict()
  .refine((datos) => datos.estado !== 'CONDONADA' || datos.observaciones !== undefined, {
    message: 'Indique el motivo de la condonación.',
    path: ['observaciones'],
  });

export type ResolverMoraDto = z.infer<typeof resolverMoraDto>;
