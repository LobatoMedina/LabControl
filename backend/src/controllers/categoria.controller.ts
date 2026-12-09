/**
 * UniHelp — Controlador de categorías (Tarea D4.01).
 * Sin lógica de negocio: valida la entrada con los DTOs, llama a categoria.service y da formato
 * `{ data }` o `{ data, meta }` (listas paginadas).
 */
import type { Request, Response } from 'express';
import {
  actualizarCategoriaDto,
  crearCategoriaDto,
  listarCategoriasDto,
} from '../dto/categoria.dto';
import { idParamDto } from '../dto/comun.dto';
import { obtenerUsuarioAutenticado } from '../middleware/auth.middleware';
import * as categoriaService from '../services/categoria.service';

/** GET /api/categorias?pagina&porPagina&activo&busqueda */
export async function listarCategorias(req: Request, res: Response): Promise<void> {
  const filtros = listarCategoriasDto.parse(req.query);
  const { categorias, total } = await categoriaService.listarCategorias(filtros);
  res.json({
    data: categorias,
    meta: { pagina: filtros.pagina, porPagina: filtros.porPagina, total },
  });
}

/** GET /api/categorias/:id */
export async function obtenerCategoria(req: Request, res: Response): Promise<void> {
  const { id } = idParamDto.parse(req.params);
  res.json({ data: await categoriaService.obtenerCategoria(id) });
}

/** POST /api/categorias → 201 */
export async function crearCategoria(req: Request, res: Response): Promise<void> {
  const actor = obtenerUsuarioAutenticado(req);
  const datos = crearCategoriaDto.parse(req.body ?? {});
  res.status(201).json({ data: await categoriaService.crearCategoria(datos, actor.id) });
}

/** PUT /api/categorias/:id */
export async function actualizarCategoria(req: Request, res: Response): Promise<void> {
  const actor = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const datos = actualizarCategoriaDto.parse(req.body ?? {});
  res.json({ data: await categoriaService.actualizarCategoria(id, datos, actor.id) });
}

/** DELETE /api/categorias/:id — baja lógica; devuelve la categoría desactivada. */
export async function desactivarCategoria(req: Request, res: Response): Promise<void> {
  const actor = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  res.json({ data: await categoriaService.desactivarCategoria(id, actor.id) });
}
