/**
 * UniHelp — Contexto de la petición HTTP en curso (Tarea F6.03).
 *
 * La bitácora guarda la IP y el User-Agent de quien hizo cada acción. Para no tener que pasar la
 * petición de Express a todos los servicios, `capturarContextoAuditoria` (auditoria.middleware.ts)
 * guarda esos datos en un `AsyncLocalStorage` y `registrarAuditoria` los lee de aquí.
 *
 * Fuera de una petición (job de vencimientos, tests de integración que llaman a los servicios)
 * no hay contexto: se registran `ip` y `userAgent` nulos.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export interface ContextoSolicitud {
  ip: string | null;
  userAgent: string | null;
}

const SIN_CONTEXTO: Readonly<ContextoSolicitud> = Object.freeze({ ip: null, userAgent: null });

const almacen = new AsyncLocalStorage<ContextoSolicitud>();

/** Ejecuta `fn` (y todo lo asíncrono que lance) con el contexto indicado. */
export function ejecutarConContexto<T>(contexto: ContextoSolicitud, fn: () => T): T {
  return almacen.run(contexto, fn);
}

/** Contexto de la petición en curso o `{ ip: null, userAgent: null }` si no hay ninguna. */
export function obtenerContextoSolicitud(): ContextoSolicitud {
  return almacen.getStore() ?? SIN_CONTEXTO;
}
