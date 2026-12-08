/**
 * UniHelp — Hash de contraseñas con bcryptjs (Tarea C3.01).
 * bcryptjs es JS puro (no necesita compilación nativa en Alpine). 10 rondas (CONVENCIONES §3).
 */
import bcrypt from 'bcryptjs';

export const RONDAS_BCRYPT = 10;

/** Devuelve el hash bcrypt de la contraseña en claro. */
export function hashearContrasena(contrasena: string): Promise<string> {
  return bcrypt.hash(contrasena, RONDAS_BCRYPT);
}

/** Comprueba una contraseña en claro contra su hash. */
export function compararContrasena(contrasena: string, hash: string): Promise<boolean> {
  return bcrypt.compare(contrasena, hash);
}

let hashFicticio: Promise<string> | undefined;

/**
 * Compara contra un hash ficticio y devuelve siempre `false`. Se usa en el login cuando el correo
 * no existe, para que la respuesta tarde lo mismo que con una contraseña incorrecta y no se pueda
 * averiguar qué correos están registrados midiendo tiempos.
 */
export async function compararConHashFicticio(contrasena: string): Promise<false> {
  hashFicticio ??= hashearContrasena('contrasena-ficticia-unihelp');
  await compararContrasena(contrasena, await hashFicticio);
  return false;
}
