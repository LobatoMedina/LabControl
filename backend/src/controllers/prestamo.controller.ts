/**
 * UniHelp — Controlador de préstamos (Tareas E5.01 y E5.02).
 * Sin lógica de negocio: valida la entrada con los DTOs, pasa el usuario autenticado al servicio
 * y da formato `{ data }` o `{ data, meta }`.
 */
import type { Request, Response } from 'express';
import { idParamDto } from '../dto/comun.dto';
import {
  aprobarPrestamoDto,
  crearPrestamoDto,
  listarPrestamosDto,
  rechazarPrestamoDto,
} from '../dto/prestamo.dto';
import { obtenerUsuarioAutenticado } from '../middleware/auth.middleware';
import * as prestamoService from '../services/prestamo.service';

/** POST /api/prestamos → 201 (solicitud PENDIENTE). */
export async function crearPrestamo(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const datos = crearPrestamoDto.parse(req.body ?? {});
  res.status(201).json({ data: await prestamoService.crearPrestamo(usuario, datos) });
}

/** GET /api/prestamos?pagina&porPagina&estado&laboratorioId&propios */
export async function listarPrestamos(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const filtros = listarPrestamosDto.parse(req.query);
  const { prestamos, total } = await prestamoService.listarPrestamos(usuario, filtros);
  res.json({
    data: prestamos,
    meta: { pagina: filtros.pagina, porPagina: filtros.porPagina, total },
  });
}

/** GET /api/prestamos/:id */
export async function obtenerPrestamo(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  res.json({ data: await prestamoService.obtenerPrestamo(usuario, id) });
}

/** PUT /api/prestamos/:id/aprobar */
export async function aprobarPrestamo(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  aprobarPrestamoDto.parse(req.body ?? {});
  res.json({ data: await prestamoService.aprobarPrestamo(usuario, id) });
}

/** PUT /api/prestamos/:id/rechazar — `{ motivo }` */
export async function rechazarPrestamo(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const { motivo } = rechazarPrestamoDto.parse(req.body ?? {});
  res.json({ data: await prestamoService.rechazarPrestamo(usuario, id, motivo) });
}
