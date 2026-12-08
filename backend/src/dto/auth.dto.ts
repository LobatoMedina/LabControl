/**
 * UniHelp — DTOs de autenticación (Tarea C3.01).
 * Los campos de usuario se comparten con usuario.dto.ts (C3.03).
 */
import { z } from 'zod';
import './zod-es';

export const nombreDto = z.string().trim().min(1).max(100);

/** El servicio además lo normaliza a minúsculas antes de buscar o guardar. */
export const correoDto = z.string().trim().max(150).email();

/** Máximo 72: bcrypt ignora lo que pasa de 72 bytes. */
export const contrasenaDto = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .max(72, 'La contraseña debe tener como máximo 72 caracteres.')
  .regex(/[A-Za-z]/, 'La contraseña debe contener al menos una letra.')
  .regex(/\d/, 'La contraseña debe contener al menos un número.');

export const telefonoDto = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[0-9+()\s-]+$/, 'El teléfono solo puede contener números, espacios y + ( ) -.');

export const codigoInstitucionalDto = z.string().trim().min(1).max(30);

/**
 * POST /api/auth/register — autorregistro público. `.strict()` rechaza campos extra (p. ej.
 * `roles` o `estado`): la cuenta siempre se crea ACTIVA y con rol ESTUDIANTE.
 */
export const registroDto = z
  .object({
    nombre: nombreDto,
    apellido: nombreDto,
    correo: correoDto,
    contrasena: contrasenaDto,
    telefono: telefonoDto.optional(),
    codigoInstitucional: codigoInstitucionalDto.optional(),
  })
  .strict();

export type RegistroDto = z.infer<typeof registroDto>;

/** POST /api/auth/login. No se valida el formato de la contraseña: solo que venga. */
export const loginDto = z.object({
  correo: z.string().trim().min(1).max(150),
  contrasena: z.string().min(1).max(200),
});

export type LoginDto = z.infer<typeof loginDto>;
