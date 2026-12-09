import type { EstadoUsuario, PerfilUsuario, RolCodigo } from '../types/api';

/** Mismo orden que CODIGOS_ROL del backend (backend/src/constants/roles.constants.ts). */
export const TODOS_LOS_ROLES: RolCodigo[] = [
  'ESTUDIANTE',
  'DOCENTE',
  'ENCARGADO_LAB',
  'ADMINISTRADOR',
  'AUDITOR',
  'SOPORTE_TECNICO',
];

export const ETIQUETAS_ROL: Record<RolCodigo, string> = {
  ESTUDIANTE: 'Estudiante',
  DOCENTE: 'Docente',
  ENCARGADO_LAB: 'Encargado de laboratorio',
  ADMINISTRADOR: 'Administrador',
  AUDITOR: 'Auditor',
  SOPORTE_TECNICO: 'Soporte técnico',
};

export const ETIQUETAS_ESTADO: Record<EstadoUsuario, string> = {
  ACTIVO: 'Activo',
  INACTIVO: 'Inactivo',
  BLOQUEADO: 'Bloqueado',
};

/** Roles que pueden editar su propio perfil (matriz_actores.md §3; el AUDITOR solo lee). */
export const ROLES_EDITAN_PERFIL: RolCodigo[] = [
  'ESTUDIANTE',
  'DOCENTE',
  'ENCARGADO_LAB',
  'SOPORTE_TECNICO',
  'ADMINISTRADOR',
];

/**
 * Espejo de `checkRole` del backend: el ADMINISTRADOR pasa cualquier comprobación de rol.
 * La UI solo oculta o redirige; el backend vuelve a validar cada petición.
 */
export function tieneAlgunRol(usuario: PerfilUsuario | null, roles: readonly RolCodigo[]): boolean {
  if (!usuario) {
    return false;
  }
  if (usuario.roles.includes('ADMINISTRADOR')) {
    return true;
  }
  return roles.some((rol) => usuario.roles.includes(rol));
}

/**
 * Espejo de `checkRoleEstricto` del backend: el ADMINISTRADOR **no** pasa por ser administrador;
 * hace falta tener alguno de los roles indicados.
 */
export function tieneRolEstricto(usuario: PerfilUsuario | null, roles: readonly RolCodigo[]): boolean {
  return usuario !== null && roles.some((rol) => usuario.roles.includes(rol));
}

/** Roles con los que se puede solicitar un préstamo (ROLES_SOLICITANTES del backend). */
export const ROLES_SOLICITANTES = ['ESTUDIANTE', 'DOCENTE'] as const satisfies readonly RolCodigo[];
export type RolSolicitante = (typeof ROLES_SOLICITANTES)[number];

/** Roles solicitantes que tiene el usuario (puede tener los dos: Conflicto 3). */
export function rolesSolicitantesDe(usuario: PerfilUsuario | null): RolSolicitante[] {
  if (!usuario) {
    return [];
  }
  return ROLES_SOLICITANTES.filter((rol) => usuario.roles.includes(rol));
}

/** Solo los Estudiantes y Docentes solicitan préstamos; el ADMINISTRADOR no (decisión 19). */
export function puedeSolicitar(usuario: PerfilUsuario | null): boolean {
  return rolesSolicitantesDe(usuario).length > 0;
}

export function nombreCompleto(usuario: Pick<PerfilUsuario, 'nombre' | 'apellido'>): string {
  return `${usuario.nombre} ${usuario.apellido}`;
}
