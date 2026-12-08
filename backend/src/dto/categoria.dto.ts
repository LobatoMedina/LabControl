/**
 * UniHelp — DTOs de categorías de recursos (Tarea D4.01).
 * Los objetos de entrada usan `.strict()` (un campo no previsto → 400).
 */
import { z } from 'zod';
import {
  booleanoQueryDto,
  busquedaDto,
  MENSAJE_NO_VACIO,
  noVacio,
  paginacionDto,
} from './comun.dto';
import './zod-es';

/** Longitudes de `categorias` en schema.prisma (nombre VarChar(80), descripcion VarChar(255)). */
const nombreCategoriaDto = z.string().trim().min(1).max(80);
const descripcionCategoriaDto = z.string().trim().min(1).max(255);

/** POST /api/categorias (solo ADMINISTRADOR). */
export const crearCategoriaDto = z
  .object({
    nombre: nombreCategoriaDto,
    descripcion: descripcionCategoriaDto.optional(),
  })
  .strict();

export type CrearCategoriaDto = z.infer<typeof crearCategoriaDto>;

/** PUT /api/categorias/:id (solo ADMINISTRADOR). `descripcion: null` la borra; `activo` reactiva. */
export const actualizarCategoriaDto = z
  .object({
    nombre: nombreCategoriaDto.optional(),
    descripcion: descripcionCategoriaDto.nullable().optional(),
    activo: z.boolean().optional(),
  })
  .strict()
  .refine(noVacio, MENSAJE_NO_VACIO);

export type ActualizarCategoriaDto = z.infer<typeof actualizarCategoriaDto>;

/** GET /api/categorias?pagina&porPagina&activo&busqueda */
export const listarCategoriasDto = paginacionDto.extend({
  activo: booleanoQueryDto.optional(),
  busqueda: busquedaDto.optional(),
});

export type ListarCategoriasDto = z.infer<typeof listarCategoriasDto>;
