/**
 * UniHelp — Control de acceso basado en roles (RBAC, Tarea C3.02).
 *
 * Uso (siempre DESPUÉS de `autenticar`):
 *   router.get('/', autenticar, checkRole(ROLES.ADMINISTRADOR, ROLES.ENCARGADO_LAB), handler);
 *   router.put('/laboratorios/:laboratorioId/recursos/:id', autenticar,
 *              checkRole(ROLES.ENCARGADO_LAB), checkLaboratorio('laboratorioId'), handler);
 *
 * Reglas (CONVENCIONES §3.2 y matriz_actores.md):
 * - `checkRole(...roles)`: pasa si el usuario tiene ALGUNO de los roles. El ADMINISTRADOR pasa
 *   SIEMPRE.
 * - `checkRoleEstricto(...roles)`: igual, pero SIN la excepción del ADMINISTRADOR. Existe para la
 *   única excepción documentada: solicitar un préstamo (E5.01, Parte 5) solo lo pueden hacer
 *   ESTUDIANTE o DOCENTE → `checkRoleEstricto(...ROLES_SOLICITANTES)`.
 * - `checkLaboratorio(parametro)`: alcance por laboratorio (Conflicto 2). Pasa el ADMINISTRADOR y
 *   el Encargado que tenga ese laboratorio en el `laboratorios[]` de su JWT.
 */
import type { RolCodigo } from '@prisma/client';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ErrorProhibido, ErrorValidacion } from '../errors/app.error';
import { tieneAlcanceLaboratorio, tieneAlgunRol } from '../utils/rbac.util';
import { obtenerUsuarioAutenticado } from './auth.middleware';

function crearVerificadorDeRoles(roles: RolCodigo[], administradorPasa: boolean): RequestHandler {
  if (roles.length === 0) {
    throw new Error('checkRole necesita al menos un rol.');
  }
  return (req: Request, _res: Response, next: NextFunction): void => {
    const usuario = obtenerUsuarioAutenticado(req);
    if (!tieneAlgunRol(usuario, roles, { administradorPasa })) {
      throw new ErrorProhibido('ROL_INSUFICIENTE', 'No tiene permisos para realizar esta acción.');
    }
    next();
  };
}

/** Permite el acceso si el usuario tiene alguno de los roles. El ADMINISTRADOR pasa siempre. */
export function checkRole(...roles: RolCodigo[]): RequestHandler {
  return crearVerificadorDeRoles(roles, true);
}

/** Como `checkRole`, pero el ADMINISTRADOR NO pasa automáticamente (solicitar préstamo, E5.01). */
export function checkRoleEstricto(...roles: RolCodigo[]): RequestHandler {
  return crearVerificadorDeRoles(roles, false);
}

/**
 * Comprueba que el laboratorio indicado en `req.params[parametro]` está en el alcance del usuario
 * (ADMINISTRADOR: todos; ENCARGADO_LAB: sus asignaciones vigentes). 403 si no lo está.
 */
export function checkLaboratorio(parametro = 'laboratorioId'): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const usuario = obtenerUsuarioAutenticado(req);
    const laboratorioId = Number(req.params[parametro]);
    if (!Number.isInteger(laboratorioId) || laboratorioId <= 0) {
      throw new ErrorValidacion(
        'PARAMETRO_INVALIDO',
        `El parámetro "${parametro}" debe ser un número entero positivo.`,
      );
    }
    if (!tieneAlcanceLaboratorio(usuario, laboratorioId)) {
      throw new ErrorProhibido(
        'LABORATORIO_FUERA_DE_ALCANCE',
        'No tiene asignado este laboratorio.',
      );
    }
    next();
  };
}
