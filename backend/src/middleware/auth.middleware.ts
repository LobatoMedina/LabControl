/**
 * UniHelp — Middleware de autenticación JWT (Tarea C3.01).
 *
 * Lee `Authorization: Bearer <jwt>`, verifica el token y deja `req.usuario = { id, roles,
 * laboratorios }`. Si falta o no es válido responde 401 (a través del middleware de errores).
 *
 * Es SIN ESTADO: no consulta la base de datos en cada petición. Un cambio de roles o un bloqueo
 * se aplica en el siguiente inicio de sesión (o al expirar el token, JWT_EXPIRES_IN). Las
 * operaciones sensibles que lo necesiten (p. ej. E5.01 solicitar préstamo) deben comprobar
 * `usuario.estado` en su servicio. Ver docs/informes/PARTE_03_AUTH_USUARIOS.md §4.
 */
import type { NextFunction, Request, Response } from 'express';
import { ErrorNoAutenticado } from '../errors/app.error';
import type { UsuarioAutenticado } from '../types/auth.types';
import { verificarToken } from '../utils/jwt.util';

const CABECERA_BEARER = /^Bearer\s+(\S+)$/i;

export function autenticar(req: Request, _res: Response, next: NextFunction): void {
  const cabecera = req.headers.authorization;
  if (!cabecera) {
    throw new ErrorNoAutenticado(
      'TOKEN_REQUERIDO',
      'Debe iniciar sesión para acceder a este recurso.',
    );
  }

  const coincidencia = CABECERA_BEARER.exec(cabecera.trim());
  if (!coincidencia?.[1]) {
    throw new ErrorNoAutenticado(
      'TOKEN_INVALIDO',
      'La cabecera Authorization debe tener el formato "Bearer <token>".',
    );
  }

  const payload = verificarToken(coincidencia[1]);
  req.usuario = { id: payload.sub, roles: payload.roles, laboratorios: payload.laboratorios };
  next();
}

/**
 * Devuelve el usuario autenticado de la petición. Úsalo en controladores de rutas protegidas
 * por `autenticar`; si no hay usuario (ruta mal configurada) lanza 401 en lugar de fallar.
 */
export function obtenerUsuarioAutenticado(req: Request): UsuarioAutenticado {
  if (!req.usuario) {
    throw new ErrorNoAutenticado(
      'TOKEN_REQUERIDO',
      'Debe iniciar sesión para acceder a este recurso.',
    );
  }
  return req.usuario;
}
