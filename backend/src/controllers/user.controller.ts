/**
 * UniHelp — Controlador de usuarios (Tarea C3.03).
 * Sin lógica de negocio: valida la entrada con los DTOs, llama a user.service y da formato
 * `{ data }` o `{ data, meta }` (listas paginadas).
 */
import type { Request, Response } from 'express';
import { idParamDto } from '../dto/comun.dto';
import {
  actualizarPerfilPropioDto,
  actualizarUsuarioDto,
  cambiarEstadoDto,
  cambiarRolesDto,
  crearUsuarioDto,
  listarUsuariosDto,
} from '../dto/usuario.dto';
import { obtenerUsuarioAutenticado } from '../middleware/auth.middleware';
import * as usuarioService from '../services/user.service';

/** GET /api/usuarios/me */
export async function obtenerPerfilPropio(req: Request, res: Response): Promise<void> {
  const { id } = obtenerUsuarioAutenticado(req);
  res.json({ data: await usuarioService.obtenerPerfil(id) });
}

/** PUT /api/usuarios/me */
export async function actualizarPerfilPropio(req: Request, res: Response): Promise<void> {
  const { id } = obtenerUsuarioAutenticado(req);
  const datos = actualizarPerfilPropioDto.parse(req.body ?? {});
  res.json({ data: await usuarioService.actualizarPerfilPropio(id, datos) });
}

/** GET /api/usuarios?pagina&porPagina&estado&rol&busqueda */
export async function listarUsuarios(req: Request, res: Response): Promise<void> {
  const filtros = listarUsuariosDto.parse(req.query);
  const { usuarios, total } = await usuarioService.listarUsuarios(filtros);
  res.json({
    data: usuarios,
    meta: { pagina: filtros.pagina, porPagina: filtros.porPagina, total },
  });
}

/** GET /api/usuarios/:id */
export async function obtenerUsuario(req: Request, res: Response): Promise<void> {
  const { id } = idParamDto.parse(req.params);
  res.json({ data: await usuarioService.obtenerPerfil(id) });
}

/** POST /api/usuarios → 201 */
export async function crearUsuario(req: Request, res: Response): Promise<void> {
  const administrador = obtenerUsuarioAutenticado(req);
  const datos = crearUsuarioDto.parse(req.body ?? {});
  res.status(201).json({ data: await usuarioService.crearUsuario(datos, administrador.id) });
}

/** PUT /api/usuarios/:id */
export async function actualizarUsuario(req: Request, res: Response): Promise<void> {
  const administrador = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const datos = actualizarUsuarioDto.parse(req.body ?? {});
  res.json({ data: await usuarioService.actualizarUsuario(id, datos, administrador.id) });
}

/** PUT /api/usuarios/:id/rol */
export async function cambiarRoles(req: Request, res: Response): Promise<void> {
  const administrador = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const { roles } = cambiarRolesDto.parse(req.body ?? {});
  res.json({ data: await usuarioService.cambiarRoles(id, roles, administrador.id) });
}

/** PATCH /api/usuarios/:id/estado */
export async function cambiarEstado(req: Request, res: Response): Promise<void> {
  const administrador = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const datos = cambiarEstadoDto.parse(req.body ?? {});
  res.json({ data: await usuarioService.cambiarEstado(administrador.id, id, datos) });
}
