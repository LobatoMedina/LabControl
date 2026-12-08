/**
 * UniHelp — Reglas de autorización reutilizables (Tarea C3.02).
 *
 * Funciones puras que usan los middlewares de rol y, en partes posteriores, los servicios
 * (p. ej. D4.02 valida que `recurso.laboratorioId` esté en el alcance del Encargado, Conflicto 2).
 */
import type { RolCodigo } from '@prisma/client';
import { ROLES } from '../constants/roles.constants';
import type { UsuarioAutenticado } from '../types/auth.types';

type UsuarioConRoles = Pick<UsuarioAutenticado, 'roles'>;

export interface OpcionesRol {
  /** Si es `true` (por defecto), el ADMINISTRADOR cumple cualquier lista de roles. */
  administradorPasa?: boolean;
}

export function esAdministrador(usuario: UsuarioConRoles): boolean {
  return usuario.roles.includes(ROLES.ADMINISTRADOR);
}

/** `true` si el usuario tiene ALGUNO de los roles (o es ADMINISTRADOR y `administradorPasa`). */
export function tieneAlgunRol(
  usuario: UsuarioConRoles,
  roles: readonly RolCodigo[],
  { administradorPasa = true }: OpcionesRol = {},
): boolean {
  if (administradorPasa && esAdministrador(usuario)) return true;
  return roles.some((rol) => usuario.roles.includes(rol));
}

/**
 * Alcance por laboratorio (Conflicto 2): el ADMINISTRADOR tiene alcance global; el Encargado,
 * solo sobre los laboratorios de sus asignaciones vigentes (`laboratorios` del JWT).
 */
export function tieneAlcanceLaboratorio(
  usuario: Pick<UsuarioAutenticado, 'roles' | 'laboratorios'>,
  laboratorioId: number,
): boolean {
  if (esAdministrador(usuario)) return true;
  return usuario.roles.includes(ROLES.ENCARGADO_LAB) && usuario.laboratorios.includes(laboratorioId);
}
