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
 *
 * Auditoría (F6.03, W14): el registro y el login correcto se registran en la misma transacción
 * que su escritura; los logins fallidos se registran con `registrarAuditoriaSinFallar` (si la
 * bitácora fallara, la respuesta sigue siendo el 401/403 correspondiente). Nunca se guarda la
 * contraseña: solo el correo intentado y el motivo del fallo.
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
import { registrarAuditoria, registrarAuditoriaSinFallar } from './auditoria.service';
import {
  SELECT_PERFIL,
  aPerfil,
  asegurarDatosUnicos,
  normalizarCorreo,
  type PerfilUsuario,
} from './user.service';

/** Motivo de un login fallido en la bitácora (no se revela al cliente más allá del 401/403). */
type MotivoLoginFallido =
  | 'CORREO_NO_REGISTRADO'
  | 'CONTRASENA_INCORRECTA'
  | 'USUARIO_BLOQUEADO'
  | 'USUARIO_INACTIVO';

/** Longitud de `usuarios.correo` (VarChar(150)). */
const MAX_CORREO = 150;

async function auditarLoginFallido(
  usuarioId: number | null,
  correo: string,
  motivo: MotivoLoginFallido,
): Promise<void> {
  await registrarAuditoriaSinFallar({
    usuarioId,
    accion: 'LOGIN_FALLIDO',
    entidad: 'USUARIO',
    entidadId: usuarioId,
    detalles: { correo: correo.slice(0, MAX_CORREO), motivo },
  });
}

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
  // El hash (bcrypt, lento) se calcula antes de abrir la transacción.
  const contrasenaHash = await hashearContrasena(datos.contrasena);

  const usuario = await prisma.$transaction(async (tx) => {
    const creado = await tx.usuario.create({
      data: {
        nombre: datos.nombre,
        apellido: datos.apellido,
        correo,
        telefono: datos.telefono,
        codigoInstitucional: datos.codigoInstitucional,
        contrasenaHash,
        roles: { create: [{ rol: { connect: { codigo: ROL_AUTORREGISTRO } } }] },
      },
      select: SELECT_PERFIL,
    });
    await registrarAuditoria(tx, {
      usuarioId: creado.id,
      accion: 'USUARIO_REGISTRADO',
      entidad: 'USUARIO',
      entidadId: creado.id,
      detalles: { correo, roles: [ROL_AUTORREGISTRO] },
    });
    return creado;
  });

  const perfil = aPerfil(usuario);
  return { token: firmarToken(payloadDesdePerfil(perfil)), usuario: perfil };
}

/** POST /api/auth/login */
export async function iniciarSesion(datos: LoginDto): Promise<ResultadoAutenticacion> {
  const correo = normalizarCorreo(datos.correo);
  const usuario = await prisma.usuario.findUnique({
    where: { correo },
    select: { ...SELECT_PERFIL, contrasenaHash: true },
  });

  if (!usuario) {
    await compararConHashFicticio(datos.contrasena);
    await auditarLoginFallido(null, correo, 'CORREO_NO_REGISTRADO');
    throw credencialesInvalidas();
  }
  if (!(await compararContrasena(datos.contrasena, usuario.contrasenaHash))) {
    await auditarLoginFallido(usuario.id, correo, 'CONTRASENA_INCORRECTA');
    throw credencialesInvalidas();
  }

  if (usuario.estado === 'BLOQUEADO') {
    await auditarLoginFallido(usuario.id, correo, 'USUARIO_BLOQUEADO');
    throw new ErrorProhibido(
      'USUARIO_BLOQUEADO',
      'Su cuenta está bloqueada. Contacte con el Administrador del sistema.',
      { motivo: usuario.motivoBloqueo },
    );
  }
  if (usuario.estado === 'INACTIVO') {
    await auditarLoginFallido(usuario.id, correo, 'USUARIO_INACTIVO');
    throw new ErrorProhibido(
      'USUARIO_INACTIVO',
      'Su cuenta está desactivada. Contacte con el Administrador del sistema.',
    );
  }

  const actualizado = await prisma.$transaction(async (tx) => {
    const conAcceso = await tx.usuario.update({
      where: { id: usuario.id },
      data: { ultimoAcceso: new Date() },
      select: SELECT_PERFIL,
    });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      accion: 'LOGIN_EXITOSO',
      entidad: 'USUARIO',
      entidadId: usuario.id,
    });
    return conAcceso;
  });

  const perfil = aPerfil(actualizado);
  return { token: firmarToken(payloadDesdePerfil(perfil)), usuario: perfil };
}
