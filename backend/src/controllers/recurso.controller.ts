/**
 * UniHelp — Controlador de recursos del inventario (Tarea D4.02).
 * Sin lógica de negocio: valida la entrada con los DTOs, pasa el usuario autenticado al servicio
 * (alcance por laboratorio, Conflicto 2) y da formato `{ data }` o `{ data, meta }`.
 */
import type { Request, Response } from 'express';
import { idParamDto } from '../dto/comun.dto';
import {
  actualizarRecursoDto,
  crearRecursoDto,
  darDeBajaRecursoDto,
  listarRecursosDto,
} from '../dto/recurso.dto';
import { obtenerUsuarioAutenticado } from '../middleware/auth.middleware';
import * as recursoService from '../services/recurso.service';

/** GET /api/recursos?pagina&porPagina&laboratorioId&categoriaId&estado&busqueda&incluirBajas */
export async function listarRecursos(req: Request, res: Response): Promise<void> {
  const filtros = listarRecursosDto.parse(req.query);
  const { recursos, total } = await recursoService.listarRecursos(filtros);
  res.json({
    data: recursos,
    meta: { pagina: filtros.pagina, porPagina: filtros.porPagina, total },
  });
}

/** GET /api/recursos/:id */
export async function obtenerRecurso(req: Request, res: Response): Promise<void> {
  const { id } = idParamDto.parse(req.params);
  res.json({ data: await recursoService.obtenerRecurso(id) });
}

/** POST /api/recursos → 201 */
export async function crearRecurso(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const datos = crearRecursoDto.parse(req.body ?? {});
  res.status(201).json({ data: await recursoService.crearRecurso(usuario, datos) });
}

/** PUT /api/recursos/:id */
export async function actualizarRecurso(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const datos = actualizarRecursoDto.parse(req.body ?? {});
  res.json({ data: await recursoService.actualizarRecurso(usuario, id, datos) });
}

/** PATCH /api/recursos/:id/baja — `{ motivo }` (baja lógica). */
export async function darDeBajaRecurso(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const { motivo } = darDeBajaRecursoDto.parse(req.body ?? {});
  res.json({ data: await recursoService.darDeBajaRecurso(usuario, id, motivo) });
}
