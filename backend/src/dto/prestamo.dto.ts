/**
 * UniHelp — DTOs de préstamos: solicitud (E5.01), aprobación y rechazo (E5.02) y consulta.
 * Los objetos de entrada usan `.strict()` (un campo no previsto → 400). Longitudes según el modelo
 * `Prestamo` de schema.prisma.
 */
import type { EstadoPrestamo } from '@prisma/client';
import { z } from 'zod';
import { ROLES_SOLICITANTES } from '../constants/roles.constants';
import { booleanoQueryDto, idCuerpoDto, idDto, paginacionDto } from './comun.dto';
import './zod-es';

export const ESTADOS_PRESTAMO = [
  'PENDIENTE',
  'ACTIVO',
  'VENCIDO',
  'COMPLETADO',
  'RECHAZADO',
  'CANCELADO',
] as const satisfies readonly EstadoPrestamo[];

/**
 * Tope absoluto de recursos por solicitud. El límite real lo fija `maxRecursosPorPrestamo` de
 * `configuracion_sistema` (5 por defecto) y lo comprueba el servicio.
 */
export const MAX_RECURSOS_SOLICITUD = 20;

/**
 * Fecha y hora ISO 8601 con zona horaria (`2026-12-10T18:00:00.000Z` o `...-05:00`) → `Date`.
 * Se exige la zona para que no haya ambigüedad entre el navegador y el servidor.
 */
const fechaHoraDto = z
  .string()
  .datetime({
    offset: true,
    message: 'La fecha debe tener formato ISO 8601 con zona horaria (p. ej. 2026-12-10T18:00:00Z).',
  })
  .transform((valor) => new Date(valor));

/**
 * POST /api/prestamos (solo ESTUDIANTE o DOCENTE, `checkRoleEstricto`).
 * `rolSolicitante` (Conflicto 3): obligatorio solo si el usuario tiene los dos roles.
 */
export const crearPrestamoDto = z
  .object({
    recursos: z
      .array(idCuerpoDto)
      .min(1, 'Debe solicitar al menos un recurso.')
      .max(MAX_RECURSOS_SOLICITUD)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        'No repita un mismo recurso en la solicitud.',
      ),
    fechaDevolucionEsperada: fechaHoraDto,
    proposito: z.string().trim().min(1).max(255).optional(),
    rolSolicitante: z.enum(ROLES_SOLICITANTES).optional(),
  })
  .strict();

export type CrearPrestamoDto = z.infer<typeof crearPrestamoDto>;

/** PUT /api/prestamos/:id/aprobar — sin cuerpo (o `{}`). */
export const aprobarPrestamoDto = z.object({}).strict();

/** PUT /api/prestamos/:id/rechazar — motivo obligatorio (CHECK `prestamos_motivo_rechazo_chk`). */
export const rechazarPrestamoDto = z
  .object({
    motivo: z.string().trim().min(1).max(500),
  })
  .strict();

export type RechazarPrestamoDto = z.infer<typeof rechazarPrestamoDto>;

/**
 * GET /api/prestamos?pagina&porPagina&estado&laboratorioId&propios
 * `propios=true` limita la lista a los préstamos que solicitó el usuario ("Mis préstamos", H8.03).
 */
export const listarPrestamosDto = paginacionDto.extend({
  estado: z.enum(ESTADOS_PRESTAMO).optional(),
  laboratorioId: idDto.optional(),
  propios: booleanoQueryDto.optional(),
});

export type ListarPrestamosDto = z.infer<typeof listarPrestamosDto>;
