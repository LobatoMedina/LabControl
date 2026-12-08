/**
 * UniHelp — DTOs de gestión de usuarios (Tarea C3.03).
 * Todos los objetos de entrada usan `.strict()`: un campo no previsto (p. ej. `roles` en
 * PUT /usuarios/me) devuelve 400 en lugar de ignorarse en silencio.
 */
import type { EstadoUsuario } from '@prisma/client';
import { z } from 'zod';
import { CODIGOS_ROL } from '../constants/roles.constants';
import {
  codigoInstitucionalDto,
  contrasenaDto,
  correoDto,
  nombreDto,
  telefonoDto,
} from './auth.dto';
import { busquedaDto, MENSAJE_NO_VACIO, noVacio, paginacionDto } from './comun.dto';
import './zod-es';

export const ESTADOS_USUARIO = [
  'ACTIVO',
  'INACTIVO',
  'BLOQUEADO',
] as const satisfies readonly EstadoUsuario[];

const rolDto = z.enum(CODIGOS_ROL);

/** Lista de roles: al menos uno, sin repetidos y solo códigos válidos (si no, 400). */
export const listaRolesDto = z
  .array(rolDto)
  .min(1, 'Debe asignar al menos un rol.')
  .refine((roles) => new Set(roles).size === roles.length, 'La lista de roles tiene repetidos.');

/** POST /api/usuarios (solo ADMINISTRADOR). */
export const crearUsuarioDto = z
  .object({
    nombre: nombreDto,
    apellido: nombreDto,
    correo: correoDto,
    contrasena: contrasenaDto,
    telefono: telefonoDto.optional(),
    codigoInstitucional: codigoInstitucionalDto.optional(),
    roles: listaRolesDto,
  })
  .strict();

export type CrearUsuarioDto = z.infer<typeof crearUsuarioDto>;

/**
 * PUT /api/usuarios/:id (solo ADMINISTRADOR). `null` borra teléfono o código institucional.
 * `contrasena` restablece la contraseña. Roles y estado tienen sus propios endpoints.
 */
export const actualizarUsuarioDto = z
  .object({
    nombre: nombreDto.optional(),
    apellido: nombreDto.optional(),
    correo: correoDto.optional(),
    telefono: telefonoDto.nullable().optional(),
    codigoInstitucional: codigoInstitucionalDto.nullable().optional(),
    contrasena: contrasenaDto.optional(),
  })
  .strict()
  .refine(noVacio, MENSAJE_NO_VACIO);

export type ActualizarUsuarioDto = z.infer<typeof actualizarUsuarioDto>;

/**
 * PUT /api/usuarios/me — el propio usuario solo cambia nombre, apellido, teléfono y contraseña.
 * El correo y el código institucional los cambia el ADMINISTRADOR. Para cambiar la contraseña
 * hay que enviar también la actual.
 */
export const actualizarPerfilPropioDto = z
  .object({
    nombre: nombreDto.optional(),
    apellido: nombreDto.optional(),
    telefono: telefonoDto.nullable().optional(),
    contrasenaActual: z.string().min(1).max(200).optional(),
    contrasenaNueva: contrasenaDto.optional(),
  })
  .strict()
  .refine(noVacio, MENSAJE_NO_VACIO)
  .refine((datos) => !datos.contrasenaNueva || datos.contrasenaActual, {
    message: 'Para cambiar la contraseña debe indicar la contraseña actual.',
    path: ['contrasenaActual'],
  });

export type ActualizarPerfilPropioDto = z.infer<typeof actualizarPerfilPropioDto>;

/** PUT /api/usuarios/:id/rol — reemplaza el conjunto de roles del usuario. */
export const cambiarRolesDto = z.object({ roles: listaRolesDto }).strict();

export type CambiarRolesDto = z.infer<typeof cambiarRolesDto>;

/**
 * PATCH /api/usuarios/:id/estado — activar, desactivar (baja lógica) o bloquear.
 * El bloqueo manual es exclusivo del ADMINISTRADOR (Conflicto 6) y exige motivo.
 */
export const cambiarEstadoDto = z
  .object({
    estado: z.enum(ESTADOS_USUARIO),
    motivo: z.string().trim().min(1).max(255).optional(),
  })
  .strict()
  .refine((datos) => datos.estado !== 'BLOQUEADO' || datos.motivo, {
    message: 'Debe indicar el motivo del bloqueo.',
    path: ['motivo'],
  });

export type CambiarEstadoDto = z.infer<typeof cambiarEstadoDto>;

/** GET /api/usuarios — paginación y filtros opcionales. */
export const listarUsuariosDto = paginacionDto.extend({
  estado: z.enum(ESTADOS_USUARIO).optional(),
  rol: rolDto.optional(),
  busqueda: busquedaDto.optional(),
});

export type ListarUsuariosDto = z.infer<typeof listarUsuariosDto>;
