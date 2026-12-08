/**
 * UniHelp — DTOs de recursos del inventario (Tarea D4.02).
 * Los objetos de entrada usan `.strict()` (un campo no previsto → 400). Longitudes según el modelo
 * `Recurso` de schema.prisma.
 */
import type { EstadoRecurso } from '@prisma/client';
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

export const ESTADOS_RECURSO = [
  'DISPONIBLE',
  'PRESTADO',
  'EN_REPARACION',
  'PERDIDO',
  'DADO_DE_BAJA',
] as const satisfies readonly EstadoRecurso[];

/**
 * Estados con los que se puede dar de alta un recurso. PRESTADO lo ponen los préstamos (E5.02),
 * DADO_DE_BAJA la baja lógica y PERDIDO la devolución (E5.03).
 */
export const ESTADOS_RECURSO_ALTA = [
  'DISPONIBLE',
  'EN_REPARACION',
] as const satisfies readonly EstadoRecurso[];

/** Código interno de inventario (p. ej. `COMP-LAP-001`). Se guarda en MAYÚSCULAS. VarChar(30). */
const codigoInternoDto = z
  .string()
  .trim()
  .toUpperCase()
  .min(1)
  .max(30)
  .regex(
    /^[A-Z0-9._-]+$/,
    'El código interno solo puede contener letras, números, punto y guiones.',
  );

const nombreRecursoDto = z.string().trim().min(1).max(150);
const descripcionDto = z.string().trim().min(1).max(2000);
const numeroSerieDto = z.string().trim().min(1).max(100);
const marcaModeloDto = z.string().trim().min(1).max(80);
const imagenUrlDto = z.string().trim().max(500).url('La URL de la imagen no es válida.');

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Fecha `AAAA-MM-DD` (columna DATE) → `Date` a medianoche UTC. No puede ser futura.
 * El `refine` trabaja sobre el texto: en zod 3 los refinamientos se ejecutan aunque `.date()`
 * haya fallado, así que no puede asumir que recibe un `Date`.
 */
const fechaAdquisicionDto = z
  .string()
  .date('La fecha debe tener el formato AAAA-MM-DD.')
  .refine(
    (valor) => !FORMATO_FECHA.test(valor) || valor <= new Date().toISOString().slice(0, 10),
    'La fecha de adquisición no puede ser futura.',
  )
  .transform((valor) => new Date(`${valor}T00:00:00.000Z`));

/** POST /api/recursos (ENCARGADO_LAB de ese laboratorio o ADMINISTRADOR). */
export const crearRecursoDto = z
  .object({
    codigoInterno: codigoInternoDto,
    nombre: nombreRecursoDto,
    descripcion: descripcionDto.optional(),
    numeroSerie: numeroSerieDto.optional(),
    marca: marcaModeloDto.optional(),
    modelo: marcaModeloDto.optional(),
    imagenUrl: imagenUrlDto.optional(),
    estado: z.enum(ESTADOS_RECURSO_ALTA).default('DISPONIBLE'),
    laboratorioId: idCuerpoDto,
    categoriaId: idCuerpoDto,
    fechaAdquisicion: fechaAdquisicionDto.optional(),
  })
  .strict();

export type CrearRecursoDto = z.infer<typeof crearRecursoDto>;

/**
 * PUT /api/recursos/:id — edición parcial. `null` borra un campo opcional. El `estado` NO se
 * edita aquí: lo cambian los préstamos (Parte 5) y la baja lógica (PATCH /:id/baja).
 */
export const actualizarRecursoDto = z
  .object({
    codigoInterno: codigoInternoDto.optional(),
    nombre: nombreRecursoDto.optional(),
    descripcion: descripcionDto.nullable().optional(),
    numeroSerie: numeroSerieDto.nullable().optional(),
    marca: marcaModeloDto.nullable().optional(),
    modelo: marcaModeloDto.nullable().optional(),
    imagenUrl: imagenUrlDto.nullable().optional(),
    laboratorioId: idCuerpoDto.optional(),
    categoriaId: idCuerpoDto.optional(),
    fechaAdquisicion: fechaAdquisicionDto.nullable().optional(),
  })
  .strict()
  .refine(noVacio, MENSAJE_NO_VACIO);

export type ActualizarRecursoDto = z.infer<typeof actualizarRecursoDto>;

/** PATCH /api/recursos/:id/baja — baja lógica con motivo obligatorio (`motivoBaja`). */
export const darDeBajaRecursoDto = z
  .object({
    motivo: z.string().trim().min(1).max(255),
  })
  .strict();

export type DarDeBajaRecursoDto = z.infer<typeof darDeBajaRecursoDto>;

/**
 * GET /api/recursos — catálogo (Parte 8) e inventario (Parte 10).
 * Por defecto NO incluye los recursos DADO_DE_BAJA; se ven con `estado=DADO_DE_BAJA` o
 * `incluirBajas=true`.
 */
export const listarRecursosDto = paginacionDto.extend({
  laboratorioId: idDto.optional(),
  categoriaId: idDto.optional(),
  estado: z.enum(ESTADOS_RECURSO).optional(),
  busqueda: busquedaDto.optional(),
  incluirBajas: booleanoQueryDto.optional(),
});

export type ListarRecursosDto = z.infer<typeof listarRecursosDto>;
