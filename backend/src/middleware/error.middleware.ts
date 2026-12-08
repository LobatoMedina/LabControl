/**
 * UniHelp — Middleware de errores (se registra en app.ts DESPUÉS de las rutas).
 *
 * Convierte cualquier error en `{ error: { codigo, mensaje, detalles? } }` (CONVENCIONES §3.1):
 * - `AppError` y subclases → su código HTTP y su código de error.
 * - `ZodError` (validación de DTOs) → 400 `VALIDACION_ERROR` con la lista de campos inválidos.
 * - JSON mal formado (express.json) → 400 `JSON_INVALIDO`.
 * - Errores conocidos de Prisma: P2002 (único) → 409, P2025 (no encontrado) → 404. Se detectan
 *   por su `code` para no cargar @prisma/client en este módulo.
 * - Cualquier otro → 500 `ERROR_INTERNO` sin exponer detalles (se registra en consola).
 */
import type { ErrorRequestHandler, Request } from 'express';
import { ZodError } from 'zod';
import { AppError, ErrorNoEncontrado } from '../errors/app.error';

export interface CuerpoError {
  codigo: string;
  mensaje: string;
  detalles?: unknown;
}

interface ErrorTraducido {
  estado: number;
  cuerpo: CuerpoError;
}

function propiedad(error: unknown, clave: string): unknown {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as Record<string, unknown>)[clave];
}

/** Traduce un error cualquiera a código HTTP + cuerpo de error de la API. */
export function traducirError(error: unknown): ErrorTraducido {
  if (error instanceof AppError) {
    const cuerpo: CuerpoError = { codigo: error.codigo, mensaje: error.message };
    if (error.detalles !== undefined) cuerpo.detalles = error.detalles;
    return { estado: error.estado, cuerpo };
  }

  if (error instanceof ZodError) {
    return {
      estado: 400,
      cuerpo: {
        codigo: 'VALIDACION_ERROR',
        mensaje: 'Los datos enviados no son válidos.',
        detalles: error.issues.map((issue) => ({
          campo: issue.path.join('.'),
          mensaje: issue.message,
        })),
      },
    };
  }

  // Errores de body-parser (express.json): traen `type` y `status` 4xx.
  const tipo = propiedad(error, 'type');
  const estadoHttp = propiedad(error, 'status');
  if (tipo === 'entity.parse.failed') {
    return {
      estado: 400,
      cuerpo: {
        codigo: 'JSON_INVALIDO',
        mensaje: 'El cuerpo de la solicitud no es un JSON válido.',
      },
    };
  }
  if (typeof tipo === 'string' && typeof estadoHttp === 'number') {
    if (estadoHttp < 400 || estadoHttp >= 500) return errorInterno();
    return {
      estado: estadoHttp,
      cuerpo: { codigo: 'SOLICITUD_INVALIDA', mensaje: 'La solicitud no es válida.' },
    };
  }

  // Errores conocidos de Prisma (PrismaClientKnownRequestError).
  const codigoPrisma = propiedad(error, 'code');
  if (codigoPrisma === 'P2002') {
    return {
      estado: 409,
      cuerpo: { codigo: 'REGISTRO_DUPLICADO', mensaje: 'Ya existe un registro con esos datos.' },
    };
  }
  if (codigoPrisma === 'P2025') {
    return {
      estado: 404,
      cuerpo: { codigo: 'REGISTRO_NO_ENCONTRADO', mensaje: 'El registro solicitado no existe.' },
    };
  }

  return errorInterno();
}

function errorInterno(): ErrorTraducido {
  return {
    estado: 500,
    cuerpo: { codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado en el servidor.' },
  };
}

/** 404 para cualquier ruta no definida (se registra después de los routers). */
export function rutaNoEncontrada(req: Request): never {
  throw new ErrorNoEncontrado(
    'RUTA_NO_ENCONTRADA',
    `La ruta ${req.method} ${req.originalUrl} no existe.`,
  );
}

export const manejarErrores: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const { estado, cuerpo } = traducirError(error);
  if (estado >= 500) {
    console.error('[UniHelp] Error no controlado:', error);
  }
  res.status(estado).json({ error: cuerpo });
};
