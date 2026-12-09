/**
 * UniHelp — Servicio de usuarios (Tarea C3.03).
 *
 * Reglas de negocio y acceso a datos de la gestión de cuentas. También exporta la proyección
 * `SELECT_PERFIL` y `aPerfil()`, que usa auth.service: NINGUNA respuesta incluye `contrasenaHash`.
 *
 * Reglas aplicadas (matriz_actores.md):
 * - Solo el ADMINISTRADOR crea, edita, desactiva, bloquea y asigna roles (lo garantiza
 *   `checkRole` en user.routes.ts; el servicio valida el resto).
 * - Bloqueo manual exclusivo del ADMINISTRADOR (Conflicto 6) y siempre con motivo.
 * - Nadie puede dejar el sistema sin ningún ADMINISTRADOR activo, ni desactivarse a sí mismo.
 * - No se quita el rol ENCARGADO_LAB a quien tiene laboratorios asignados vigentes: antes hay que
 *   reasignarlos (Conflicto 8; la asignación de encargados es de D4.01).
 * - Correo siempre en minúsculas (comentario de `Usuario.correo` en schema.prisma).
 * - Auditoría (F6.03, W14): alta, edición, perfil propio, roles y estado se registran en la misma
 *   transacción que el cambio. Nunca se guardan contraseñas: solo si se cambió.
 */
import type { EstadoUsuario, Prisma, RolCodigo } from '@prisma/client';
import { prisma } from '../../prisma/prisma';
import { ROLES } from '../constants/roles.constants';
import type {
  ActualizarPerfilPropioDto,
  ActualizarUsuarioDto,
  CambiarEstadoDto,
  CrearUsuarioDto,
  ListarUsuariosDto,
} from '../dto/usuario.dto';
import { ErrorConflicto, ErrorNoEncontrado, ErrorValidacion } from '../errors/app.error';
import { compararContrasena, hashearContrasena } from '../utils/password.util';
import { camposEnviados, registrarAuditoria } from './auditoria.service';

/** Columnas que se devuelven de un usuario (nunca `contrasenaHash`). */
export const SELECT_PERFIL = {
  id: true,
  nombre: true,
  apellido: true,
  correo: true,
  telefono: true,
  codigoInstitucional: true,
  estado: true,
  motivoBloqueo: true,
  ultimoAcceso: true,
  createdAt: true,
  updatedAt: true,
  roles: { select: { rol: { select: { codigo: true } } } },
  // Asignaciones vigentes como Encargado (Conflicto 2).
  laboratoriosAsignados: { where: { fechaFin: null }, select: { laboratorioId: true } },
} satisfies Prisma.UsuarioSelect;

export type UsuarioConPerfil = Prisma.UsuarioGetPayload<{ select: typeof SELECT_PERFIL }>;

/** Perfil público de un usuario tal como lo devuelve la API. */
export interface PerfilUsuario {
  id: number;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string | null;
  codigoInstitucional: string | null;
  estado: EstadoUsuario;
  motivoBloqueo: string | null;
  ultimoAcceso: Date | null;
  createdAt: Date;
  updatedAt: Date;
  roles: RolCodigo[];
  /** IDs de laboratorios a su cargo (solo si tiene el rol ENCARGADO_LAB). */
  laboratorios: number[];
}

/** Convierte la fila de Prisma en el perfil de la API, campo a campo (sin el hash). */
export function aPerfil(usuario: UsuarioConPerfil): PerfilUsuario {
  const roles = usuario.roles.map(({ rol }) => rol.codigo);
  const laboratorios = roles.includes(ROLES.ENCARGADO_LAB)
    ? usuario.laboratoriosAsignados.map(({ laboratorioId }) => laboratorioId)
    : [];
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    apellido: usuario.apellido,
    correo: usuario.correo,
    telefono: usuario.telefono,
    codigoInstitucional: usuario.codigoInstitucional,
    estado: usuario.estado,
    motivoBloqueo: usuario.motivoBloqueo,
    ultimoAcceso: usuario.ultimoAcceso,
    createdAt: usuario.createdAt,
    updatedAt: usuario.updatedAt,
    roles,
    laboratorios,
  };
}

export function normalizarCorreo(correo: string): string {
  return correo.trim().toLowerCase();
}

/**
 * 409 si el correo o el código institucional ya pertenecen a OTRO usuario.
 * (La restricción UNIQUE de la BD sigue siendo la garantía final: P2002 → 409.)
 */
export async function asegurarDatosUnicos(
  datos: { correo?: string; codigoInstitucional?: string | null },
  excluirUsuarioId?: number,
): Promise<void> {
  if (datos.correo) {
    const existente = await prisma.usuario.findUnique({
      where: { correo: datos.correo },
      select: { id: true },
    });
    if (existente && existente.id !== excluirUsuarioId) {
      throw new ErrorConflicto('CORREO_DUPLICADO', 'Ya existe una cuenta con ese correo.');
    }
  }
  if (datos.codigoInstitucional) {
    const existente = await prisma.usuario.findUnique({
      where: { codigoInstitucional: datos.codigoInstitucional },
      select: { id: true },
    });
    if (existente && existente.id !== excluirUsuarioId) {
      throw new ErrorConflicto(
        'CODIGO_INSTITUCIONAL_DUPLICADO',
        'Ya existe una cuenta con ese código institucional.',
      );
    }
  }
}

async function buscarUsuario(id: number): Promise<UsuarioConPerfil> {
  const usuario = await prisma.usuario.findUnique({ where: { id }, select: SELECT_PERFIL });
  if (!usuario) {
    throw new ErrorNoEncontrado('USUARIO_NO_ENCONTRADO', 'El usuario no existe.');
  }
  return usuario;
}

/** 409 si, sin contar a `usuarioId`, no queda ningún ADMINISTRADOR activo. */
async function asegurarOtroAdministradorActivo(usuarioId: number): Promise<void> {
  const otros = await prisma.usuario.count({
    where: {
      id: { not: usuarioId },
      estado: 'ACTIVO',
      roles: { some: { rol: { codigo: ROLES.ADMINISTRADOR } } },
    },
  });
  if (otros === 0) {
    throw new ErrorConflicto(
      'ULTIMO_ADMINISTRADOR',
      'No se puede dejar el sistema sin ningún Administrador activo.',
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Perfil propio
// ---------------------------------------------------------------------------------------------

/** GET /api/usuarios/me y GET /api/usuarios/:id. */
export async function obtenerPerfil(id: number): Promise<PerfilUsuario> {
  return aPerfil(await buscarUsuario(id));
}

/** PUT /api/usuarios/me. Para cambiar la contraseña verifica la actual (400 si no coincide). */
export async function actualizarPerfilPropio(
  id: number,
  datos: ActualizarPerfilPropioDto,
): Promise<PerfilUsuario> {
  const data: Prisma.UsuarioUpdateInput = {
    nombre: datos.nombre,
    apellido: datos.apellido,
    telefono: datos.telefono,
  };

  if (datos.contrasenaNueva) {
    const actual = await prisma.usuario.findUnique({
      where: { id },
      select: { contrasenaHash: true },
    });
    if (!actual) {
      throw new ErrorNoEncontrado('USUARIO_NO_ENCONTRADO', 'El usuario no existe.');
    }
    const coincide = await compararContrasena(datos.contrasenaActual ?? '', actual.contrasenaHash);
    if (!coincide) {
      // 400 (no 401): el usuario sigue autenticado; solo falla la validación del formulario.
      throw new ErrorValidacion(
        'CONTRASENA_ACTUAL_INCORRECTA',
        'La contraseña actual no es correcta.',
      );
    }
    data.contrasenaHash = await hashearContrasena(datos.contrasenaNueva);
  } else {
    await buscarUsuario(id);
  }

  const actualizado = await prisma.$transaction(async (tx) => {
    const perfil = await tx.usuario.update({ where: { id }, data, select: SELECT_PERFIL });
    await registrarAuditoria(tx, {
      usuarioId: id,
      accion: 'PERFIL_ACTUALIZADO',
      entidad: 'USUARIO',
      entidadId: id,
      detalles: {
        campos: camposEnviados(datos, ['contrasenaActual', 'contrasenaNueva']),
        cambioContrasena: datos.contrasenaNueva !== undefined,
      },
    });
    return perfil;
  });
  return aPerfil(actualizado);
}

// ---------------------------------------------------------------------------------------------
// Administración (solo ADMINISTRADOR)
// ---------------------------------------------------------------------------------------------

/** GET /api/usuarios — lista paginada con filtros por estado, rol y texto. */
export async function listarUsuarios(
  filtros: ListarUsuariosDto,
): Promise<{ usuarios: PerfilUsuario[]; total: number }> {
  const { pagina, porPagina, estado, rol, busqueda } = filtros;
  const where: Prisma.UsuarioWhereInput = {};
  if (estado) where.estado = estado;
  if (rol) where.roles = { some: { rol: { codigo: rol } } };
  if (busqueda) {
    where.OR = [
      { nombre: { contains: busqueda, mode: 'insensitive' } },
      { apellido: { contains: busqueda, mode: 'insensitive' } },
      { correo: { contains: busqueda, mode: 'insensitive' } },
      { codigoInstitucional: { contains: busqueda, mode: 'insensitive' } },
    ];
  }

  const [filas, total] = await Promise.all([
    prisma.usuario.findMany({
      where,
      select: SELECT_PERFIL,
      orderBy: { id: 'asc' },
      skip: (pagina - 1) * porPagina,
      take: porPagina,
    }),
    prisma.usuario.count({ where }),
  ]);
  return { usuarios: filas.map(aPerfil), total };
}

/** POST /api/usuarios — crea una cuenta ACTIVA con los roles indicados. `actorId` = ADMINISTRADOR. */
export async function crearUsuario(
  datos: CrearUsuarioDto,
  actorId: number,
): Promise<PerfilUsuario> {
  const correo = normalizarCorreo(datos.correo);
  await asegurarDatosUnicos({ correo, codigoInstitucional: datos.codigoInstitucional });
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
        roles: { create: datos.roles.map((codigo) => ({ rol: { connect: { codigo } } })) },
      },
      select: SELECT_PERFIL,
    });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'USUARIO_CREADO',
      entidad: 'USUARIO',
      entidadId: creado.id,
      detalles: { correo, roles: datos.roles },
    });
    return creado;
  });
  return aPerfil(usuario);
}

/** PUT /api/usuarios/:id — edita datos de la cuenta (y, si se envía, restablece la contraseña). */
export async function actualizarUsuario(
  id: number,
  datos: ActualizarUsuarioDto,
  actorId: number,
): Promise<PerfilUsuario> {
  await buscarUsuario(id);
  const correo = datos.correo === undefined ? undefined : normalizarCorreo(datos.correo);
  await asegurarDatosUnicos({ correo, codigoInstitucional: datos.codigoInstitucional }, id);

  const data: Prisma.UsuarioUpdateInput = {
    nombre: datos.nombre,
    apellido: datos.apellido,
    correo,
    telefono: datos.telefono,
    codigoInstitucional: datos.codigoInstitucional,
  };
  if (datos.contrasena) {
    data.contrasenaHash = await hashearContrasena(datos.contrasena);
  }

  const actualizado = await prisma.$transaction(async (tx) => {
    const perfil = await tx.usuario.update({ where: { id }, data, select: SELECT_PERFIL });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'USUARIO_ACTUALIZADO',
      entidad: 'USUARIO',
      entidadId: id,
      detalles: {
        campos: camposEnviados(datos, ['contrasena']),
        contrasenaRestablecida: datos.contrasena !== undefined,
      },
    });
    return perfil;
  });
  return aPerfil(actualizado);
}

/**
 * PUT /api/usuarios/:id/rol — reemplaza los roles del usuario por `roles`.
 * Conserva la fecha de asignación de los roles que se mantienen. Va en una transacción.
 */
export async function cambiarRoles(
  id: number,
  roles: RolCodigo[],
  actorId: number,
): Promise<PerfilUsuario> {
  const usuario = await buscarUsuario(id);
  const actuales = usuario.roles.map(({ rol }) => rol.codigo);
  const quitados = actuales.filter((codigo) => !roles.includes(codigo));

  if (quitados.includes(ROLES.ADMINISTRADOR)) {
    await asegurarOtroAdministradorActivo(id);
  }
  if (quitados.includes(ROLES.ENCARGADO_LAB) && usuario.laboratoriosAsignados.length > 0) {
    throw new ErrorConflicto(
      'ENCARGADO_CON_LABORATORIOS',
      'El usuario tiene laboratorios asignados como Encargado. Reasígnelos antes de quitarle el rol.',
      { laboratorios: usuario.laboratoriosAsignados.map(({ laboratorioId }) => laboratorioId) },
    );
  }

  const actualizado = await prisma.$transaction(async (tx) => {
    const filasRol = await tx.rol.findMany({
      where: { codigo: { in: roles } },
      select: { id: true },
    });
    if (filasRol.length !== roles.length) {
      // Solo pasaría si la tabla `roles` no tiene las 6 filas de la migración inicial.
      throw new ErrorValidacion('ROL_INEXISTENTE', 'Alguno de los roles no existe en el sistema.');
    }
    const idsRol = filasRol.map(({ id: rolId }) => rolId);
    await tx.usuarioRol.deleteMany({ where: { usuarioId: id, rolId: { notIn: idsRol } } });
    await tx.usuarioRol.createMany({
      data: idsRol.map((rolId) => ({ usuarioId: id, rolId })),
      skipDuplicates: true,
    });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'USUARIO_ROLES_CAMBIADOS',
      entidad: 'USUARIO',
      entidadId: id,
      detalles: { anteriores: actuales, nuevos: roles },
    });
    return tx.usuario.findUniqueOrThrow({ where: { id }, select: SELECT_PERFIL });
  });
  return aPerfil(actualizado);
}

/**
 * PATCH /api/usuarios/:id/estado — ACTIVO (reactivar/desbloquear), INACTIVO (baja lógica) o
 * BLOQUEADO (con motivo). `motivoBloqueo` solo se guarda con BLOQUEADO; en otro caso se borra.
 */
export async function cambiarEstado(
  idAdministrador: number,
  id: number,
  { estado, motivo }: CambiarEstadoDto,
): Promise<PerfilUsuario> {
  const usuario = await buscarUsuario(id);

  if (estado !== 'ACTIVO') {
    if (id === idAdministrador) {
      throw new ErrorConflicto(
        'OPERACION_SOBRE_SI_MISMO',
        'No puede desactivar ni bloquear su propia cuenta.',
      );
    }
    const esAdministradorActivo =
      usuario.estado === 'ACTIVO' &&
      usuario.roles.some(({ rol }) => rol.codigo === ROLES.ADMINISTRADOR);
    if (esAdministradorActivo) {
      await asegurarOtroAdministradorActivo(id);
    }
  }

  const actualizado = await prisma.$transaction(async (tx) => {
    const perfil = await tx.usuario.update({
      where: { id },
      data: { estado, motivoBloqueo: estado === 'BLOQUEADO' ? motivo : null },
      select: SELECT_PERFIL,
    });
    await registrarAuditoria(tx, {
      usuarioId: idAdministrador,
      accion: 'USUARIO_ESTADO_CAMBIADO',
      entidad: 'USUARIO',
      entidadId: id,
      detalles: { anterior: usuario.estado, nuevo: estado, motivo: motivo ?? null },
    });
    return perfil;
  });
  return aPerfil(actualizado);
}
