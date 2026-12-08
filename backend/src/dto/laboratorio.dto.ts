/**
 * UniHelp — DTOs de laboratorios y de la asignación de encargados (Tarea D4.01).
 * Los objetos de entrada usan `.strict()` (un campo no previsto → 400).
 */
import { z } from 'zod';
import {
  booleanoQueryDto,
  busquedaDto,
  idCuerpoDto,
  idDto,
  MENSAJE_NO_VACIO,
  noVacio,
  paginacionDto,
} from './comun.dto';
import './zod-es';

/** Código corto del laboratorio (p. ej. `LAB-COMP`). Se guarda en MAYÚSCULAS. VarChar(20). */
const codigoLaboratorioDto = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, 'Debe tener al menos 2 caracteres.')
  .max(20)
  .regex(/^[A-Z0-9-]+$/, 'El código solo puede contener letras, números y guiones.');

const nombreLaboratorioDto = z.string().trim().min(1).max(120);
const ubicacionDto = z.string().trim().min(1).max(200);
const descripcionDto = z.string().trim().min(1).max(2000);

/** POST /api/laboratorios (solo ADMINISTRADOR). */
export const crearLaboratorioDto = z
  .object({
    codigo: codigoLaboratorioDto,
    nombre: nombreLaboratorioDto,
    ubicacion: ubicacionDto.optional(),
    descripcion: descripcionDto.optional(),
  })
  .strict();

export type CrearLaboratorioDto = z.infer<typeof crearLaboratorioDto>;

/**
 * PUT /api/laboratorios/:id (solo ADMINISTRADOR). `null` borra ubicación o descripción.
 * `activo: false` equivale a DELETE (baja lógica); `activo: true` lo reactiva.
 */
export const actualizarLaboratorioDto = z
  .object({
    codigo: codigoLaboratorioDto.optional(),
    nombre: nombreLaboratorioDto.optional(),
    ubicacion: ubicacionDto.nullable().optional(),
    descripcion: descripcionDto.nullable().optional(),
    activo: z.boolean().optional(),
  })
  .strict()
  .refine(noVacio, MENSAJE_NO_VACIO);

export type ActualizarLaboratorioDto = z.infer<typeof actualizarLaboratorioDto>;

/** GET /api/laboratorios?pagina&porPagina&activo&busqueda */
export const listarLaboratoriosDto = paginacionDto.extend({
  activo: booleanoQueryDto.optional(),
  busqueda: busquedaDto.optional(),
});

export type ListarLaboratoriosDto = z.infer<typeof listarLaboratoriosDto>;

// ---------------------------------------------------------------------------------------------
// Encargados (Conflictos 2 y 8)
// ---------------------------------------------------------------------------------------------

/** Parámetro `:laboratorioId` de /api/laboratorios/:laboratorioId/encargados. */
export const laboratorioParamDto = z.object({ laboratorioId: idDto });

/** Parámetros de /api/laboratorios/:laboratorioId/encargados/:usuarioId. */
export const encargadoParamDto = z.object({ laboratorioId: idDto, usuarioId: idDto });

/** GET .../encargados?historial=true — por defecto solo las asignaciones vigentes. */
export const listarEncargadosDto = z.object({ historial: booleanoQueryDto.optional() });

export type ListarEncargadosDto = z.infer<typeof listarEncargadosDto>;

/** POST .../encargados — asigna un usuario con rol ENCARGADO_LAB al laboratorio. */
export const asignarEncargadoDto = z.object({ usuarioId: idCuerpoDto }).strict();

export type AsignarEncargadoDto = z.infer<typeof asignarEncargadoDto>;

/** PUT .../encargados/:usuarioId — sustituye a ese encargado por `sustitutoId` (Conflicto 8). */
export const sustituirEncargadoDto = z.object({ sustitutoId: idCuerpoDto }).strict();

export type SustituirEncargadoDto = z.infer<typeof sustituirEncargadoDto>;
