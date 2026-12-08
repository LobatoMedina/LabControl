/**
 * UniHelp — Roles del sistema (Tarea C3.02).
 *
 * Los códigos coinciden con el enum `RolCodigo` de schema.prisma y con las filas que inserta la
 * migración inicial en la tabla `roles`. Aquí solo se importan TIPOS de @prisma/client, así que
 * este módulo no carga el cliente generado en tiempo de ejecución.
 */
import type { RolCodigo } from '@prisma/client';

/**
 * Códigos de rol para usar en el código en lugar de cadenas sueltas:
 * `checkRole(ROLES.ADMINISTRADOR, ROLES.ENCARGADO_LAB)`.
 * El tipo mapeado obliga a que estén TODOS los valores del enum y a que cada clave sea su valor.
 */
export const ROLES: { readonly [K in RolCodigo]: K } = {
  ESTUDIANTE: 'ESTUDIANTE',
  DOCENTE: 'DOCENTE',
  ENCARGADO_LAB: 'ENCARGADO_LAB',
  ADMINISTRADOR: 'ADMINISTRADOR',
  AUDITOR: 'AUDITOR',
  SOPORTE_TECNICO: 'SOPORTE_TECNICO',
};

/** Lista de códigos válidos (tupla para `z.enum`). Un test comprueba que coincide con `ROLES`. */
export const CODIGOS_ROL = [
  'ESTUDIANTE',
  'DOCENTE',
  'ENCARGADO_LAB',
  'ADMINISTRADOR',
  'AUDITOR',
  'SOPORTE_TECNICO',
] as const satisfies readonly RolCodigo[];

/**
 * Roles que pueden solicitar préstamos (Conflicto 3 y CHECK `prestamos_rol_solicitante_chk`).
 * La Parte 5 (E5.01) los usa con `checkRoleEstricto`, porque el ADMINISTRADOR NO puede solicitar
 * préstamos (CONVENCIONES §3.2).
 */
export const ROLES_SOLICITANTES = [ROLES.ESTUDIANTE, ROLES.DOCENTE] as const;

/**
 * Roles que pueden EDITAR su propio perfil. Según matriz_actores.md §3 ("Autenticación y Perfil"),
 * el AUDITOR solo tiene lectura (R propio). El ADMINISTRADOR pasa cualquier `checkRole`.
 */
export const ROLES_EDITAN_PERFIL_PROPIO = [
  ROLES.ESTUDIANTE,
  ROLES.DOCENTE,
  ROLES.ENCARGADO_LAB,
  ROLES.SOPORTE_TECNICO,
] as const;

/** Rol que recibe toda cuenta creada por autorregistro público (`POST /api/auth/register`). */
export const ROL_AUTORREGISTRO = ROLES.ESTUDIANTE;
