/**
 * UniHelp — DTOs de la consulta de la bitácora de auditoría (Tarea F6.03).
 * Solo hay lectura: la bitácora no admite altas, cambios ni bajas por la API (Conflicto 7).
 */
import { z } from 'zod';
import { ACCIONES_AUDITORIA, ENTIDADES_AUDITORIA } from '../constants/auditoria.constants';
import {
  idDto,
  MENSAJE_RANGO_FECHAS,
  paginacionDto,
  rangoFechasDto,
  rangoFechasValido,
} from './comun.dto';
import './zod-es';

/**
 * GET /api/auditoria?pagina&porPagina&usuarioId&accion&entidad&entidadId&desde&hasta
 * (más recientes primero).
 */
export const listarAuditoriaDto = paginacionDto
  .extend({
    usuarioId: idDto.optional(),
    accion: z.enum(ACCIONES_AUDITORIA).optional(),
    entidad: z.enum(ENTIDADES_AUDITORIA).optional(),
    entidadId: z.string().trim().min(1).max(60).optional(),
    ...rangoFechasDto.shape,
  })
  .refine(rangoFechasValido, { message: MENSAJE_RANGO_FECHAS, path: ['hasta'] });

export type ListarAuditoriaDto = z.infer<typeof listarAuditoriaDto>;
