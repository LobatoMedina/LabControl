/**
 * UniHelp — Middleware de auditoría (Tarea F6.03).
 *
 * Se registra en app.ts DESPUÉS de `express.json()` y ANTES de las rutas. Guarda la IP y el
 * User-Agent de la petición en el contexto asíncrono (utils/contexto-solicitud.util.ts) para que
 * los servicios los añadan a cada fila de `auditoria`.
 *
 * Por qué el registro lo hacen los servicios y no este middleware (PLAN_DESARROLLO.md F6.03 pide
 * "registrar automáticamente acciones en endpoints críticos"): la fila de auditoría se escribe
 * con `tx.auditoria.createMany` DENTRO de la misma transacción que el cambio de negocio. Así no
 * queda registro de una operación que se revirtió (p. ej. una aprobación que perdió la carrera
 * con otra, 409) ni una operación sin su registro. Un middleware que escribiera tras la respuesta
 * no puede garantizar ninguna de las dos cosas.
 */
import type { NextFunction, Request, Response } from 'express';
import { ejecutarConContexto } from '../utils/contexto-solicitud.util';

/** Longitudes de las columnas `auditoria.ip` (45, IPv6) y `auditoria.user_agent` (255). */
const MAX_IP = 45;
const MAX_USER_AGENT = 255;

function recortar(valor: string | undefined, maximo: number): string | null {
  return valor ? valor.slice(0, maximo) : null;
}

export function capturarContextoAuditoria(req: Request, _res: Response, next: NextFunction): void {
  ejecutarConContexto(
    { ip: recortar(req.ip, MAX_IP), userAgent: recortar(req.get('user-agent'), MAX_USER_AGENT) },
    () => next(),
  );
}
