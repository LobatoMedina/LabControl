/**
 * UniHelp — Controlador de devoluciones y mora (Tarea E5.03).
 * Sin lógica de negocio: valida la entrada con los DTOs y da formato `{ data }`.
 */
import type { Request, Response } from 'express';
import { idParamDto } from '../dto/comun.dto';
import { registrarDevolucionDto, resolverMoraDto } from '../dto/devolucion.dto';
import { obtenerUsuarioAutenticado } from '../middleware/auth.middleware';
import * as devolucionService from '../services/devolucion.service';
import * as moraService from '../services/mora.service';

/**
 * POST /api/prestamos/:id/devolucion
 * → `{ data: { prestamo, retraso, mora, incidencias } }`
 */
export async function registrarDevolucion(req: Request, res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const datos = registrarDevolucionDto.parse(req.body ?? {});
  res.json({ data: await devolucionService.registrarDevolucion(usuario, id, datos) });
}

/** PATCH /api/prestamos/:id/mora — `{ estado: PAGADA | CONDONADA, observaciones? }` */
export async function resolverMora(req: Request, res: Response): Promise<void> {
  const administrador = obtenerUsuarioAutenticado(req);
  const { id } = idParamDto.parse(req.params);
  const datos = resolverMoraDto.parse(req.body ?? {});
  res.json({ data: await moraService.resolverMora(id, datos, administrador.id) });
}
