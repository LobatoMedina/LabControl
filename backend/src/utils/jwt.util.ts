/**
 * UniHelp — Firma y verificación de JWT (Tarea C3.01).
 * Payload exacto: `{ sub: number, roles: RolCodigo[], laboratorios: number[] }` (CONVENCIONES §3.2).
 */
import jwt, { type Algorithm, type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { obtenerEnv } from '../config/env';
import { CODIGOS_ROL } from '../constants/roles.constants';
import { ErrorNoAutenticado } from '../errors/app.error';
import type { PayloadJwt } from '../types/auth.types';

const ALGORITMO: Algorithm = 'HS256';

/** Estructura que debe tener un token verificado (se descartan `iat` y `exp`). */
const esquemaPayload = z.object({
  sub: z.number().int().positive(),
  roles: z.array(z.enum(CODIGOS_ROL)),
  laboratorios: z.array(z.number().int().positive()),
});

/** Firma un JWT con JWT_SECRET y la duración JWT_EXPIRES_IN (por defecto 8h). */
export function firmarToken(payload: PayloadJwt): string {
  const { JWT_SECRET, JWT_EXPIRES_IN } = obtenerEnv();
  const contenido: PayloadJwt = {
    sub: payload.sub,
    roles: payload.roles,
    laboratorios: payload.laboratorios,
  };
  return jwt.sign(contenido, JWT_SECRET, {
    algorithm: ALGORITMO,
    // env.ts ya valida el formato; el cast cubre los tipos de @types/jsonwebtoken >= 9.0.8.
    expiresIn: JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

/**
 * Verifica firma, algoritmo, expiración y forma del payload.
 * Lanza `ErrorNoAutenticado` (401) con `TOKEN_EXPIRADO` o `TOKEN_INVALIDO`.
 */
export function verificarToken(token: string): PayloadJwt {
  const { JWT_SECRET } = obtenerEnv();
  let decodificado: unknown;
  try {
    decodificado = jwt.verify(token, JWT_SECRET, { algorithms: [ALGORITMO] });
  } catch (error: unknown) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new ErrorNoAutenticado(
        'TOKEN_EXPIRADO',
        'La sesión ha expirado. Vuelva a iniciar sesión.',
      );
    }
    throw new ErrorNoAutenticado('TOKEN_INVALIDO', 'El token de acceso no es válido.');
  }

  const resultado = esquemaPayload.safeParse(decodificado);
  if (!resultado.success) {
    throw new ErrorNoAutenticado('TOKEN_INVALIDO', 'El token de acceso no es válido.');
  }
  return resultado.data;
}
