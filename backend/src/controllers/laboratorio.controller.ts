/**
 * UniHelp — Controlador de laboratorios y encargados (Tarea D4.01).
 * Sin lógica de negocio: valida la entrada con los DTOs, llama a laboratorio.service y da formato
 * `{ data }` o `{ data, meta }` (listas paginadas).
 */
import type { Request, Response } from 'express';
import { idParamDto } from '../dto/comun.dto';
import {
  actualizarLaboratorioDto,
  asignarEncargadoDto,
  crearLaboratorioDto,
  encargadoParamDto,
  laboratorioParamDto,
  listarEncargadosDto,
  listarLaboratoriosDto,
  sustituirEncargadoDto,
} from '../dto/laboratorio.dto';
import { obtenerUsuarioAutenticado } from '../middleware/auth.middleware';
import * as laboratorioService from '../services/laboratorio.service';

/** GET /api/laboratorios?pagina&porPagina&activo&busqueda */
export async function listarLaboratorios(req: Request, res: Response): Promise<void> {
  const filtros = listarLaboratoriosDto.parse(req.query);
  const { laboratorios, total } = await laboratorioService.listarLaboratorios(filtros);
  res.json({
    data: laboratorios,
    meta: { pagina: filtros.pagina, porPagina: filtros.porPagina, total },
  });
}

/** GET /api/laboratorios/:id */
export async function obtenerLaboratorio(req: Request, res: Response): Promise<void> {
  const { id } = idParamDto.parse(req.params);
  res.json({ data: await laboratorioService.obtenerLaboratorio(id) });
}

/** POST /api/laboratorios → 201 */
export async function crearLaboratorio(req: Request, res: Response): Promise<void> {
  const actor = obtenerUsuarioAutenticado(req);
  const datos = crearLaboratorioDto.parse(req.body ?? {});
  res.status(201).json({ data: await laboratorioService.crearLaboratorio(datos, actor.id) });
}

/** PUT /api/laboratorios/:id */
export async function actualizarLaboratorio(req: Request, res: Response): Promise<void> {
  const actor = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const datos = actualizarLaboratorioDto.parse(req.body ?? {});
  res.json({ data: await laboratorioService.actualizarLaboratorio(id, datos, actor.id) });
}

/** DELETE /api/laboratorios/:id — baja lógica; devuelve el laboratorio desactivado. */
export async function desactivarLaboratorio(req: Request, res: Response): Promise<void> {
  const actor = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  res.json({ data: await laboratorioService.desactivarLaboratorio(id, actor.id) });
}

/** GET /api/laboratorios/:laboratorioId/encargados?historial=true */
export async function listarEncargados(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const { laboratorioId } = laboratorioParamDto.parse(req.params);
  const { historial } = listarEncargadosDto.parse(req.query);
  res.json({ data: await laboratorioService.listarEncargados(usuario, laboratorioId, historial) });
}

/** POST /api/laboratorios/:laboratorioId/encargados → 201 */
export async function asignarEncargado(req: Request, res: Response): Promise<void> {
  const actor = obtenerUsuarioAutenticado(req);
  const { laboratorioId } = laboratorioParamDto.parse(req.params);
  const { usuarioId } = asignarEncargadoDto.parse(req.body ?? {});
  const asignacion = await laboratorioService.asignarEncargado(laboratorioId, usuarioId, actor.id);
  res.status(201).json({ data: asignacion });
}

/** PUT /api/laboratorios/:laboratorioId/encargados/:usuarioId — sustitución. */
export async function sustituirEncargado(req: Request, res: Response): Promise<void> {
  const actor = obtenerUsuarioAutenticado(req);
  const { laboratorioId, usuarioId } = encargadoParamDto.parse(req.params);
  const { sustitutoId } = sustituirEncargadoDto.parse(req.body ?? {});
  res.json({
    data: await laboratorioService.sustituirEncargado(
      laboratorioId,
      usuarioId,
      sustitutoId,
      actor.id,
    ),
  });
}

/** DELETE /api/laboratorios/:laboratorioId/encargados/:usuarioId — cierra la asignación. */
export async function desasignarEncargado(req: Request, res: Response): Promise<void> {
  const actor = obtenerUsuarioAutenticado(req);
  const { laboratorioId, usuarioId } = encargadoParamDto.parse(req.params);
  res.json({
    data: await laboratorioService.desasignarEncargado(laboratorioId, usuarioId, actor.id),
  });
}
