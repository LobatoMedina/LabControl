/**
 * UniHelp — Servicio de laboratorios y de la asignación de encargados (Tarea D4.01).
 *
 * Reglas (matriz_actores.md):
 * - Leer laboratorios: cualquier usuario autenticado (el catálogo filtra por laboratorio).
 *   Crear, editar, desactivar y asignar encargados: solo ADMINISTRADOR (§2.4; `checkRole`).
 * - Sin borrado físico: DELETE (o PUT `activo: false`) desactiva. No se puede desactivar un
 *   laboratorio con préstamos abiertos (PENDIENTE, ACTIVO o VENCIDO). Al desactivarlo se cierran
 *   (`fechaFin`) sus asignaciones de encargado vigentes, en la misma transacción.
 * - Encargados (Conflictos 2 y 8): `laboratorios_encargados` es un HISTORIAL. Vigente =
 *   `fechaFin IS NULL`; desasignar o sustituir cierra la asignación con `fechaFin` (nunca se borra).
 *   Solo se asigna a usuarios ACTIVOS con rol ENCARGADO_LAB. No se puede desasignar al ÚLTIMO
 *   encargado vigente de un laboratorio activo: hay que sustituirlo (PUT), que cierra y crea en
 *   una transacción.
 * - Ver los encargados: ADMINISTRADOR, AUDITOR y el Encargado de ese laboratorio.
 * - El JWT es sin estado (decisión 18): el Encargado ve el cambio de laboratorios en su siguiente
 *   inicio de sesión.
 * - Auditoría (F6.03, W14): alta, edición y desactivación de laboratorios y asignación,
 *   desasignación y sustitución de encargados se registran en la misma transacción (`actorId`).
 */
import type { EstadoPrestamo, Prisma } from '@prisma/client';
import { prisma } from '../../prisma/prisma';
import { ROLES } from '../constants/roles.constants';
import type {
  ActualizarLaboratorioDto,
  CrearLaboratorioDto,
  ListarLaboratoriosDto,
} from '../dto/laboratorio.dto';
import {
  ErrorConflicto,
  ErrorNoEncontrado,
  ErrorProhibido,
  ErrorValidacion,
} from '../errors/app.error';
import type { UsuarioAutenticado } from '../types/auth.types';
import { esAdministrador, tieneAlcanceLaboratorio, tieneAlgunRol } from '../utils/rbac.util';
import { camposEnviados, registrarAuditoria } from './auditoria.service';

/** Columnas que devuelve la API de un laboratorio. */
export const SELECT_LABORATORIO = {
  id: true,
  codigo: true,
  nombre: true,
  ubicacion: true,
  descripcion: true,
  activo: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.LaboratorioSelect;

export type LaboratorioApi = Prisma.LaboratorioGetPayload<{ select: typeof SELECT_LABORATORIO }>;

/** Asignación de encargado con los datos básicos del usuario (nunca `contrasenaHash`). */
export const SELECT_ASIGNACION = {
  id: true,
  laboratorioId: true,
  usuarioId: true,
  fechaAsignacion: true,
  fechaFin: true,
  usuario: { select: { id: true, nombre: true, apellido: true, correo: true } },
} satisfies Prisma.LaboratorioEncargadoSelect;

export type AsignacionApi = Prisma.LaboratorioEncargadoGetPayload<{
  select: typeof SELECT_ASIGNACION;
}>;

/** Estados de préstamo que impiden desactivar el laboratorio. */
export const ESTADOS_PRESTAMO_ABIERTO = [
  'PENDIENTE',
  'ACTIVO',
  'VENCIDO',
] as const satisfies readonly EstadoPrestamo[];

// ---------------------------------------------------------------------------------------------
// Laboratorios
// ---------------------------------------------------------------------------------------------

/** GET /api/laboratorios/:id — 404 si no existe. */
export async function obtenerLaboratorio(id: number): Promise<LaboratorioApi> {
  const laboratorio = await prisma.laboratorio.findUnique({
    where: { id },
    select: SELECT_LABORATORIO,
  });
  if (!laboratorio) {
    throw new ErrorNoEncontrado('LABORATORIO_NO_ENCONTRADO', 'El laboratorio no existe.');
  }
  return laboratorio;
}

/** Para recursos y encargados: el laboratorio debe existir (404) y estar activo (409). */
export async function asegurarLaboratorioActivo(id: number): Promise<LaboratorioApi> {
  const laboratorio = await obtenerLaboratorio(id);
  if (!laboratorio.activo) {
    throw new ErrorConflicto('LABORATORIO_INACTIVO', 'El laboratorio está desactivado.');
  }
  return laboratorio;
}

/**
 * Escrituras por laboratorio (préstamos: aprobar, rechazar, devolver; recursos: crear, editar,
 * dar de baja). El ADMINISTRADOR pasa siempre. Para el Encargado:
 * 1. alcance según su JWT (Conflicto 2) → 403 `LABORATORIO_FUERA_DE_ALCANCE`, sin consultar la BD;
 * 2. W15: el JWT es sin estado, así que se confirma en la BD que la asignación sigue vigente
 *    (`fechaFin = null`) y que su cuenta está ACTIVA → 403 `ENCARGADO_NO_VIGENTE`.
 * (Parte 6: se movió aquí desde prestamo.service.ts, que la reexporta; decisión 36.)
 *
 * @param objeto Qué gestiona, para el mensaje de error ("préstamos" o "recursos").
 */
export async function asegurarGestionLaboratorio(
  usuario: UsuarioAutenticado,
  laboratorioId: number,
  objeto: 'préstamos' | 'recursos' = 'préstamos',
): Promise<void> {
  if (esAdministrador(usuario)) return;
  if (!tieneAlcanceLaboratorio(usuario, laboratorioId)) {
    throw new ErrorProhibido(
      'LABORATORIO_FUERA_DE_ALCANCE',
      `Solo puede gestionar ${objeto} de los laboratorios a su cargo.`,
    );
  }
  const asignacion = await prisma.laboratorioEncargado.findFirst({
    where: {
      laboratorioId,
      usuarioId: usuario.id,
      fechaFin: null,
      usuario: { estado: 'ACTIVO' },
    },
    select: { id: true },
  });
  if (!asignacion) {
    throw new ErrorProhibido(
      'ENCARGADO_NO_VIGENTE',
      'Ya no es Encargado vigente de este laboratorio o su cuenta no está activa. ' +
        'Inicie sesión de nuevo.',
    );
  }
}

/** 409 si otro laboratorio ya usa el código o el nombre (el nombre, sin distinguir mayúsculas). */
async function asegurarDatosUnicos(
  datos: { codigo?: string; nombre?: string },
  excluirId?: number,
): Promise<void> {
  const condiciones: Prisma.LaboratorioWhereInput[] = [];
  if (datos.codigo !== undefined) condiciones.push({ codigo: datos.codigo });
  if (datos.nombre !== undefined) {
    condiciones.push({ nombre: { equals: datos.nombre, mode: 'insensitive' } });
  }
  if (condiciones.length === 0) return;

  const existente = await prisma.laboratorio.findFirst({
    where: {
      OR: condiciones,
      ...(excluirId === undefined ? {} : { id: { not: excluirId } }),
    },
    select: { codigo: true, nombre: true },
  });
  if (!existente) return;
  if (datos.codigo !== undefined && existente.codigo === datos.codigo) {
    throw new ErrorConflicto(
      'LABORATORIO_CODIGO_DUPLICADO',
      'Ya existe un laboratorio con ese código.',
    );
  }
  throw new ErrorConflicto(
    'LABORATORIO_NOMBRE_DUPLICADO',
    'Ya existe un laboratorio con ese nombre.',
  );
}

/** GET /api/laboratorios — lista paginada, ordenada por código. */
export async function listarLaboratorios(
  filtros: ListarLaboratoriosDto,
): Promise<{ laboratorios: LaboratorioApi[]; total: number }> {
  const { pagina, porPagina, activo, busqueda } = filtros;
  const where: Prisma.LaboratorioWhereInput = {};
  if (activo !== undefined) where.activo = activo;
  if (busqueda) {
    where.OR = [
      { codigo: { contains: busqueda, mode: 'insensitive' } },
      { nombre: { contains: busqueda, mode: 'insensitive' } },
      { ubicacion: { contains: busqueda, mode: 'insensitive' } },
    ];
  }

  const [laboratorios, total] = await Promise.all([
    prisma.laboratorio.findMany({
      where,
      select: SELECT_LABORATORIO,
      orderBy: { codigo: 'asc' },
      skip: (pagina - 1) * porPagina,
      take: porPagina,
    }),
    prisma.laboratorio.count({ where }),
  ]);
  return { laboratorios, total };
}

/** POST /api/laboratorios — se crea activo y sin encargados (se asignan después). */
export async function crearLaboratorio(
  datos: CrearLaboratorioDto,
  actorId: number,
): Promise<LaboratorioApi> {
  await asegurarDatosUnicos({ codigo: datos.codigo, nombre: datos.nombre });
  return prisma.$transaction(async (tx) => {
    const laboratorio = await tx.laboratorio.create({
      data: {
        codigo: datos.codigo,
        nombre: datos.nombre,
        ubicacion: datos.ubicacion,
        descripcion: datos.descripcion,
      },
      select: SELECT_LABORATORIO,
    });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'LABORATORIO_CREADO',
      entidad: 'LABORATORIO',
      entidadId: laboratorio.id,
      detalles: { codigo: laboratorio.codigo, nombre: laboratorio.nombre },
    });
    return laboratorio;
  });
}

/**
 * PUT /api/laboratorios/:id (y DELETE, con `{ activo: false }`).
 * Si se desactiva un laboratorio activo: 409 si tiene préstamos abiertos y, en la misma
 * transacción, se cierran sus asignaciones de encargado vigentes.
 */
export async function actualizarLaboratorio(
  id: number,
  datos: ActualizarLaboratorioDto,
  actorId: number,
): Promise<LaboratorioApi> {
  const actual = await obtenerLaboratorio(id);
  await asegurarDatosUnicos({ codigo: datos.codigo, nombre: datos.nombre }, id);

  const seDesactiva = datos.activo === false && actual.activo;
  if (seDesactiva) {
    const prestamosAbiertos = await prisma.prestamo.count({
      where: { laboratorioId: id, estado: { in: [...ESTADOS_PRESTAMO_ABIERTO] } },
    });
    if (prestamosAbiertos > 0) {
      throw new ErrorConflicto(
        'LABORATORIO_CON_PRESTAMOS_ABIERTOS',
        'No se puede desactivar un laboratorio con préstamos pendientes, activos o vencidos.',
        { prestamosAbiertos },
      );
    }
  }

  return prisma.$transaction(async (tx) => {
    let asignacionesCerradas = 0;
    if (seDesactiva) {
      const cerradas = await tx.laboratorioEncargado.updateMany({
        where: { laboratorioId: id, fechaFin: null },
        data: { fechaFin: new Date() },
      });
      asignacionesCerradas = cerradas.count;
    }
    const laboratorio = await tx.laboratorio.update({
      where: { id },
      data: {
        codigo: datos.codigo,
        nombre: datos.nombre,
        ubicacion: datos.ubicacion,
        descripcion: datos.descripcion,
        activo: datos.activo,
      },
      select: SELECT_LABORATORIO,
    });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: seDesactiva ? 'LABORATORIO_DESACTIVADO' : 'LABORATORIO_ACTUALIZADO',
      entidad: 'LABORATORIO',
      entidadId: id,
      detalles: seDesactiva
        ? { campos: camposEnviados(datos), asignacionesCerradas }
        : { campos: camposEnviados(datos) },
    });
    return laboratorio;
  });
}

/** DELETE /api/laboratorios/:id — baja lógica (ver `actualizarLaboratorio`). Idempotente. */
export async function desactivarLaboratorio(
  id: number,
  actorId: number,
): Promise<LaboratorioApi> {
  return actualizarLaboratorio(id, { activo: false }, actorId);
}

// ---------------------------------------------------------------------------------------------
// Encargados
// ---------------------------------------------------------------------------------------------

/**
 * GET /api/laboratorios/:laboratorioId/encargados — vigentes o, con `historial`, todas.
 * Pueden verlo el ADMINISTRADOR, el AUDITOR y el Encargado de ese laboratorio.
 */
export async function listarEncargados(
  usuario: UsuarioAutenticado,
  laboratorioId: number,
  historial = false,
): Promise<AsignacionApi[]> {
  const puedeVer =
    tieneAlgunRol(usuario, [ROLES.AUDITOR]) || tieneAlcanceLaboratorio(usuario, laboratorioId);
  if (!puedeVer) {
    throw new ErrorProhibido(
      'LABORATORIO_FUERA_DE_ALCANCE',
      'No tiene asignado este laboratorio.',
    );
  }
  await obtenerLaboratorio(laboratorioId);

  return prisma.laboratorioEncargado.findMany({
    where: { laboratorioId, ...(historial ? {} : { fechaFin: null }) },
    select: SELECT_ASIGNACION,
    orderBy: [{ fechaAsignacion: 'desc' }, { id: 'desc' }],
  });
}

/** El usuario debe existir (404), estar ACTIVO (409) y tener el rol ENCARGADO_LAB (400). */
async function asegurarCandidatoEncargado(usuarioId: number): Promise<void> {
  const candidato = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { id: true, estado: true, roles: { select: { rol: { select: { codigo: true } } } } },
  });
  if (!candidato) {
    throw new ErrorNoEncontrado('USUARIO_NO_ENCONTRADO', 'El usuario no existe.');
  }
  if (candidato.estado !== 'ACTIVO') {
    throw new ErrorConflicto(
      'USUARIO_NO_ACTIVO',
      'Solo se pueden asignar como encargados usuarios con la cuenta activa.',
    );
  }
  if (!candidato.roles.some(({ rol }) => rol.codigo === ROLES.ENCARGADO_LAB)) {
    throw new ErrorValidacion(
      'USUARIO_SIN_ROL_ENCARGADO',
      'El usuario no tiene el rol Encargado de Laboratorio. Asígneselo antes con PUT /api/usuarios/:id/rol.',
    );
  }
}

/** 409 si el usuario ya es encargado vigente del laboratorio. */
async function asegurarNoAsignado(laboratorioId: number, usuarioId: number): Promise<void> {
  const vigente = await prisma.laboratorioEncargado.findFirst({
    where: { laboratorioId, usuarioId, fechaFin: null },
    select: { id: true },
  });
  if (vigente) {
    throw new ErrorConflicto(
      'ENCARGADO_YA_ASIGNADO',
      'El usuario ya es encargado vigente de este laboratorio.',
    );
  }
}

/** Asignación vigente de ese usuario en ese laboratorio (404 si no la hay). */
async function buscarAsignacionVigente(
  laboratorioId: number,
  usuarioId: number,
): Promise<{ id: number }> {
  const asignacion = await prisma.laboratorioEncargado.findFirst({
    where: { laboratorioId, usuarioId, fechaFin: null },
    select: { id: true },
  });
  if (!asignacion) {
    throw new ErrorNoEncontrado(
      'ASIGNACION_NO_ENCONTRADA',
      'El usuario no es encargado vigente de este laboratorio.',
    );
  }
  return asignacion;
}

/** POST /api/laboratorios/:laboratorioId/encargados — `{ usuarioId }`. */
export async function asignarEncargado(
  laboratorioId: number,
  usuarioId: number,
  actorId: number,
): Promise<AsignacionApi> {
  await asegurarLaboratorioActivo(laboratorioId);
  await asegurarCandidatoEncargado(usuarioId);
  await asegurarNoAsignado(laboratorioId, usuarioId);

  // El índice único parcial `laboratorios_encargados_vigente_key` es la garantía final (P2002 → 409).
  return prisma.$transaction(async (tx) => {
    const asignacion = await tx.laboratorioEncargado.create({
      data: { laboratorioId, usuarioId },
      select: SELECT_ASIGNACION,
    });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'ENCARGADO_ASIGNADO',
      entidad: 'LABORATORIO_ENCARGADO',
      entidadId: asignacion.id,
      detalles: { laboratorioId, encargadoId: usuarioId },
    });
    return asignacion;
  });
}

/**
 * DELETE /api/laboratorios/:laboratorioId/encargados/:usuarioId — cierra la asignación vigente
 * (`fechaFin = ahora`; queda en el historial). Conflicto 8: si el laboratorio está activo, no se
 * puede dejar sin encargado → 409 `ULTIMO_ENCARGADO` (usar la sustitución).
 */
export async function desasignarEncargado(
  laboratorioId: number,
  usuarioId: number,
  actorId: number,
): Promise<AsignacionApi> {
  const laboratorio = await obtenerLaboratorio(laboratorioId);
  const asignacion = await buscarAsignacionVigente(laboratorioId, usuarioId);

  return prisma.$transaction(async (tx) => {
    if (laboratorio.activo) {
      const vigentes = await tx.laboratorioEncargado.count({
        where: { laboratorioId, fechaFin: null },
      });
      if (vigentes <= 1) {
        throw new ErrorConflicto(
          'ULTIMO_ENCARGADO',
          'No se puede dejar el laboratorio sin encargado. Sustitúyalo por otro encargado.',
        );
      }
    }
    const cerrada = await tx.laboratorioEncargado.update({
      where: { id: asignacion.id },
      data: { fechaFin: new Date() },
      select: SELECT_ASIGNACION,
    });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'ENCARGADO_DESASIGNADO',
      entidad: 'LABORATORIO_ENCARGADO',
      entidadId: asignacion.id,
      detalles: { laboratorioId, encargadoId: usuarioId },
    });
    return cerrada;
  });
}

/**
 * PUT /api/laboratorios/:laboratorioId/encargados/:usuarioId — `{ sustitutoId }`.
 * En una transacción cierra la asignación del saliente y crea la del sustituto (Conflicto 8).
 */
export async function sustituirEncargado(
  laboratorioId: number,
  salienteId: number,
  sustitutoId: number,
  actorId: number,
): Promise<{ saliente: AsignacionApi; entrante: AsignacionApi }> {
  if (salienteId === sustitutoId) {
    throw new ErrorValidacion(
      'SUSTITUTO_IGUAL_AL_SALIENTE',
      'El sustituto debe ser un usuario distinto del encargado saliente.',
    );
  }
  await asegurarLaboratorioActivo(laboratorioId);
  const asignacion = await buscarAsignacionVigente(laboratorioId, salienteId);
  await asegurarCandidatoEncargado(sustitutoId);
  await asegurarNoAsignado(laboratorioId, sustitutoId);

  return prisma.$transaction(async (tx) => {
    const saliente = await tx.laboratorioEncargado.update({
      where: { id: asignacion.id },
      data: { fechaFin: new Date() },
      select: SELECT_ASIGNACION,
    });
    const entrante = await tx.laboratorioEncargado.create({
      data: { laboratorioId, usuarioId: sustitutoId },
      select: SELECT_ASIGNACION,
    });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'ENCARGADO_SUSTITUIDO',
      entidad: 'LABORATORIO_ENCARGADO',
      entidadId: entrante.id,
      detalles: {
        laboratorioId,
        salienteId,
        sustitutoId,
        asignacionCerradaId: asignacion.id,
      },
    });
    return { saliente, entrante };
  });
}
