/**
 * UniHelp — Errores de la API.
 *
 * Los servicios y middlewares lanzan estas clases; el middleware de errores
 * (src/middleware/error.middleware.ts) las convierte en
 * `{ error: { codigo, mensaje, detalles? } }` con su código HTTP (CONVENCIONES §3.1).
 * `codigo` va en MAYÚSCULAS_CON_GUIONES (p. ej. `USUARIO_NO_ENCONTRADO`); `mensaje`, en español.
 */
export class AppError extends Error {
  constructor(
    public readonly estado: number,
    public readonly codigo: string,
    mensaje: string,
    public readonly detalles?: unknown,
  ) {
    super(mensaje);
    this.name = new.target.name;
  }
}

/** 400 — datos inválidos o regla de negocio incumplida. */
export class ErrorValidacion extends AppError {
  constructor(codigo: string, mensaje: string, detalles?: unknown) {
    super(400, codigo, mensaje, detalles);
  }
}

/** 401 — sin token, token inválido o credenciales incorrectas. */
export class ErrorNoAutenticado extends AppError {
  constructor(codigo: string, mensaje: string, detalles?: unknown) {
    super(401, codigo, mensaje, detalles);
  }
}

/** 403 — rol o alcance insuficiente, o cuenta no habilitada. */
export class ErrorProhibido extends AppError {
  constructor(codigo: string, mensaje: string, detalles?: unknown) {
    super(403, codigo, mensaje, detalles);
  }
}

/** 404 — el recurso no existe. */
export class ErrorNoEncontrado extends AppError {
  constructor(codigo: string, mensaje: string, detalles?: unknown) {
    super(404, codigo, mensaje, detalles);
  }
}

/** 409 — conflicto: duplicado o estado incompatible. */
export class ErrorConflicto extends AppError {
  constructor(codigo: string, mensaje: string, detalles?: unknown) {
    super(409, codigo, mensaje, detalles);
  }
}
