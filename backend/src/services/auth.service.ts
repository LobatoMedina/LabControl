/**
 * UniHelp — Servicio de autenticación (Tarea C3.01).
 *
 * - Registro público: crea una cuenta ACTIVA con rol ESTUDIANTE (los demás roles los asigna el
 *   ADMINISTRADOR con PUT /api/usuarios/:id/rol). Contraseña con bcryptjs (10 rondas).
 * - Login: valida credenciales, exige cuenta ACTIVA y devuelve un JWT con
 *   `{ sub, roles, laboratorios }` (CONVENCIONES §3.2) junto con el perfil del usuario.
 *
 * Cuentas BLOQUEADO / INACTIVO (matriz_actores.md: "Debe tener cuenta activa"; Conflicto 6):
 * no pueden iniciar sesión → 403 `USUARIO_BLOQUEADO` (con el motivo) o `USUARIO_INACTIVO`. El
 * estado solo se revela si la contraseña es correcta; si no, 401 genérico.
 */
import { prisma } from '../../prisma/prisma';
import { ROL_AUTORREGISTRO } from '../constants/roles.constants';
import type { LoginDto, RegistroDto } from '../dto/auth.dto';
import { ErrorNoAutenticado, ErrorProhibido } from '../errors/app.error';
import type { PayloadJwt } from '../types/auth.types';
import { firmarToken } from '../utils/jwt.util';
import {
  compararConHashFicticio,
  compararContrasena,
  hashearContrasena,
} from '../utils/password.util';
import {
  SELECT_PERFIL,
  aPerfil,
  asegurarDatosUnicos,
  normalizarCorreo,
  type PerfilUsuario,
} from './user.service';

export interface ResultadoAutenticacion {
  token: string;
  usuario: PerfilUsuario;
}

/** Payload del JWT a partir del perfil (laboratorios ya filtrados por el rol ENCARGADO_LAB). */
export function payloadDesdePerfil(perfil: PerfilUsuario): PayloadJwt {
  return { sub: perfil.id, roles: perfil.roles, laboratorios: perfil.laboratorios };
}

function credencialesInvalidas(): ErrorNoAutenticado {
  return new ErrorNoAutenticado('CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos.');
}

/** POST /api/auth/register */
export async function registrar(datos: RegistroDto): Promise<ResultadoAutenticacion> {
  const correo = normalizarCorreo(datos.correo);
  await asegurarDatosUnicos({ correo, codigoInstitucional: datos.codigoInstitucional });

  const usuario = await prisma.usuario.create({
    data: {
      nombre: datos.nombre,
      apellido: datos.apellido,
      correo,
      telefono: datos.telefono,
      codigoInstitucional: datos.codigoInstitucional,
      contrasenaHash: await hashearContrasena(datos.contrasena),
      roles: { create: [{ rol: { connect: { codigo: ROL_AUTORREGISTRO } } }] },
    },
    select: SELECT_PERFIL,
  });

  const perfil = aPerfil(usuario);
  return { token: firmarToken(payloadDesdePerfil(perfil)), usuario: perfil };
}

/** POST /api/auth/login */
export async function iniciarSesion(datos: LoginDto): Promise<ResultadoAutenticacion> {
  const usuario = await prisma.usuario.findUnique({
    where: { correo: normalizarCorreo(datos.correo) },
    select: { ...SELECT_PERFIL, contrasenaHash: true },
  });

  if (!usuario) {
    await compararConHashFicticio(datos.contrasena);
    throw credencialesInvalidas();
  }
  if (!(await compararContrasena(datos.contrasena, usuario.contrasenaHash))) {
    throw credencialesInvalidas();
  }

  if (usuario.estado === 'BLOQUEADO') {
    throw new ErrorProhibido(
      'USUARIO_BLOQUEADO',
      'Su cuenta está bloqueada. Contacte con el Administrador del sistema.',
      { motivo: usuario.motivoBloqueo },
    );
  }
  if (usuario.estado === 'INACTIVO') {
    throw new ErrorProhibido(
      'USUARIO_INACTIVO',
      'Su cuenta está desactivada. Contacte con el Administrador del sistema.',
    );
  }

  const actualizado = await prisma.usuario.update({
    where: { id: usuario.id },
    data: { ultimoAcceso: new Date() },
    select: SELECT_PERFIL,
  });

  const perfil = aPerfil(actualizado);
  return { token: firmarToken(payloadDesdePerfil(perfil)), usuario: perfil };
}
