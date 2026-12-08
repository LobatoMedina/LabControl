/**
 * UniHelp — Controlador de autenticación (Tarea C3.01).
 * Sin lógica de negocio: valida la entrada con el DTO, llama al servicio y da formato `{ data }`.
 * Los errores (ZodError, AppError) los convierte el middleware de errores.
 */
import type { Request, Response } from 'express';
import { loginDto, registroDto } from '../dto/auth.dto';
import * as authService from '../services/auth.service';

/** POST /api/auth/register → 201 `{ data: { token, usuario } }` */
export async function registrar(req: Request, res: Response): Promise<void> {
  const datos = registroDto.parse(req.body ?? {});
  const resultado = await authService.registrar(datos);
  res.status(201).json({ data: resultado });
}

/** POST /api/auth/login → 200 `{ data: { token, usuario } }` */
export async function iniciarSesion(req: Request, res: Response): Promise<void> {
  const datos = loginDto.parse(req.body ?? {});
  const resultado = await authService.iniciarSesion(datos);
  res.status(200).json({ data: resultado });
}
