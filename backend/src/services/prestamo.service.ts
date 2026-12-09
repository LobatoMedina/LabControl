/**
 * UniHelp — Servicio de préstamos: solicitud (E5.01), aprobación y rechazo (E5.02) y consulta.
 *
 * Reglas (PLAN_DESARROLLO.md E5.01–E5.02 y matriz_actores.md):
 * - Solicitar: solo ESTUDIANTE o DOCENTE (`checkRoleEstricto` en la ruta; el ADMINISTRADOR no
 *   solicita). W12: el JWT es sin estado, así que aquí se comprueba EN LA BD que la cuenta está
 *   ACTIVA y que sigue teniendo el rol con el que solicita.
 * - Conflicto 3 (doble rol): se guarda `rolSolicitante`. Si el usuario es Estudiante y Docente debe
 *   indicarlo; el plazo máximo depende del rol (`diasMaxPrestamoEstudiante` / `...Docente`).
 * - Matriz §2.1/§2.2: no puede solicitar quien tiene préstamos vencidos sin devolver o moras
 *   PENDIENTES (400).
 * - Decisión 3: todos los recursos de una solicitud son del MISMO laboratorio, que debe estar
 *   activo; los recursos deben estar DISPONIBLES (400 si alguno está prestado, en reparación...).
 * - Aprobar y rechazar: ENCARGADO_LAB del laboratorio del préstamo o ADMINISTRADOR. Alcance según
 *   el JWT (Conflicto 2) y, por W15, comprobación EN LA BD de que la asignación sigue vigente.
 * - Conflicto 1 (segregación de funciones): nadie revisa su propio préstamo (403); la BD lo
 *   refuerza con el CHECK `prestamos_revisor_distinto_solicitante_chk`.
 * - Aprobar es transaccional: el préstamo pasa a ACTIVO, sus detalles a ACTIVO y sus recursos a
 *   PRESTADO con UPDATE condicionados (`estado = PENDIENTE` / `estado = DISPONIBLE`). Si otra
 *   aprobación se adelantó, se revierte todo (409). El índice parcial
 *   `detalles_prestamo_recurso_activo_key` es la última defensa contra la doble asignación.
 * - Decisión 30: PRESTADO (y la vuelta a DISPONIBLE/PERDIDO, en devolucion.service.ts) solo se
 *   escriben aquí, dentro de transacciones.
 * - Auditoría (F6.03): crear (PRESTAMO_CREADO), aprobar (PRESTAMO_APROBADO + un
 *   RECURSO_ESTADO_CAMBIADO por recurso) y rechazar (PRESTAMO_RECHAZADO) escriben en `auditoria`
 *   dentro de la misma transacción: una aprobación que pierde la carrera (409) no deja registro.
 */
import type { EstadoPrestamo, Prisma, RolCodigo } from '@prisma/client';
import { prisma } from '../../prisma/prisma';
import { ROLES, ROLES_SOLICITANTES } from '../constants/roles.constants';
import type { CrearPrestamoDto, ListarPrestamosDto } from '../dto/prestamo.dto';
import {
  ErrorConflicto,
  ErrorNoEncontrado,
  ErrorProhibido,
  ErrorValidacion,
} from '../errors/app.error';
import type { UsuarioAutenticado } from '../types/auth.types';
import { tieneAlcanceLaboratorio, tieneAlgunRol } from '../utils/rbac.util';
import { registrarAuditoria, registrarAuditorias } from './auditoria.service';
import { obtenerConfiguracion, type ConfiguracionPrestamos } from './configuracion.service';
import { asegurarGestionLaboratorio, asegurarLaboratorioActivo } from './laboratorio.service';
import {
  calcularMora,
  marcarPrestamosVencidos,
  MS_POR_DIA,
  obtenerMorosidad,
  SELECT_MORA,
  type CalculoMora,
} from './mora.service';

/** Datos básicos de un usuario relacionado con el préstamo (nunca `contrasenaHash`). */
const SELECT_PERSONA = { id: true, nombre: true, apellido: true, correo: true } as const;

/** Columnas que devuelve la API de un préstamo, con sus detalles, recursos y mora. */
export const SELECT_PRESTAMO = {
  id: true,
  solicitanteId: true,
  rolSolicitante: true,
  laboratorioId: true,
  estado: true,
  proposito: true,
  fechaSolicitud: true,
  fechaDevolucionEsperada: true,
  revisadoPorId: true,
  fechaRevision: true,
  motivoRechazo: true,
  fechaDevolucionReal: true,
  recibidoPorId: true,
  observaciones: true,
  createdAt: true,
  updatedAt: true,
  solicitante: { select: SELECT_PERSONA },
  revisadoPor: { select: SELECT_PERSONA },
  recibidoPor: { select: SELECT_PERSONA },
  laboratorio: { select: { id: true, codigo: true, nombre: true } },
  detalles: {
    select: {
      id: true,
      recursoId: true,
      estado: true,
      condicionDevolucion: true,
      fechaDevolucion: true,
      observacionesDevolucion: true,
      recurso: { select: { id: true, codigoInterno: true, nombre: true, estado: true } },
    },
    orderBy: { id: 'asc' as const },
  },
  mora: { select: SELECT_MORA },
} satisfies Prisma.PrestamoSelect;

export type PrestamoApi = Prisma.PrestamoGetPayload<{ select: typeof SELECT_PRESTAMO }>;

/** Detalle de un préstamo con la mora que tendría si se devolviera ahora (Conflicto 5). */
export type PrestamoDetalleApi = PrestamoApi & { moraEstimada: CalculoMora | null };

/** Estados en los que el préstamo tiene recursos en manos del solicitante. */
export const ESTADOS_PRESTAMO_EN_CURSO = [
  'ACTIVO',
  'VENCIDO',
] as const satisfies readonly EstadoPrestamo[];

export function estaEnCurso(estado: EstadoPrestamo): boolean {
  return estado === 'ACTIVO' || estado === 'VENCIDO';
}

type RolSolicitante = (typeof ROLES_SOLICITANTES)[number];

// ---------------------------------------------------------------------------------------------
// Utilidades compartidas con devolucion.service.ts
// ---------------------------------------------------------------------------------------------

export async function buscarPrestamo(id: number): Promise<PrestamoApi> {
  const prestamo = await prisma.prestamo.findUnique({ where: { id }, select: SELECT_PRESTAMO });
  if (!prestamo) {
    throw new ErrorNoEncontrado('PRESTAMO_NO_ENCONTRADO', 'El préstamo no existe.');
  }
  return prestamo;
}

/**
 * Quien aprueba, rechaza o recibe una devolución debe ser ADMINISTRADOR o Encargado VIGENTE del
 * laboratorio del préstamo (W15). (Parte 6) La función vive ahora en laboratorio.service.ts, porque
 * también la usan las escrituras de recursos; se reexporta aquí para devolucion.service.ts.
 */
export { asegurarGestionLaboratorio };

// ---------------------------------------------------------------------------------------------
// E5.01 — Solicitud
// ---------------------------------------------------------------------------------------------

/**
 * Conflicto 3: rol bajo el que se solicita, según los roles ACTUALES de la BD (no los del JWT).
 */
function resolverRolSolicitante(
  rolesActuales: RolCodigo[],
  pedido: RolSolicitante | undefined,
): RolSolicitante {
  const disponibles = ROLES_SOLICITANTES.filter((rol) => rolesActuales.includes(rol));
  if (disponibles.length === 0) {
    throw new ErrorProhibido(
      'ROL_INSUFICIENTE',
      'Solo los Estudiantes y Docentes pueden solicitar préstamos.',
    );
  }
  if (pedido !== undefined) {
    if (!disponibles.includes(pedido)) {
      throw new ErrorProhibido(
        'ROL_SOLICITANTE_NO_ASIGNADO',
        'No tiene asignado el rol con el que intenta solicitar el préstamo.',
        { rolSolicitante: pedido, rolesDisponibles: disponibles },
      );
    }
    return pedido;
  }
  if (disponibles.length > 1) {
    throw new ErrorValidacion(
      'ROL_SOLICITANTE_REQUERIDO',
      'Tiene los roles Estudiante y Docente: indique en "rolSolicitante" con cuál hace la solicitud.',
      { rolesDisponibles: disponibles },
    );
  }
  return disponibles[0];
}

/** Número de recursos y plazo máximo según el rol (configuracion_sistema). */
function asegurarLimites(
  datos: CrearPrestamoDto,
  rol: RolSolicitante,
  configuracion: ConfiguracionPrestamos,
  ahora: Date,
): void {
  if (datos.recursos.length > configuracion.maxRecursosPorPrestamo) {
    throw new ErrorValidacion(
      'PRESTAMO_DEMASIADOS_RECURSOS',
      `Una solicitud admite como máximo ${configuracion.maxRecursosPorPrestamo} recurso(s).`,
      { maximo: configuracion.maxRecursosPorPrestamo },
    );
  }
  const plazo = datos.fechaDevolucionEsperada.getTime() - ahora.getTime();
  if (plazo <= 0) {
    throw new ErrorValidacion(
      'FECHA_DEVOLUCION_INVALIDA',
      'La fecha de devolución esperada debe ser posterior al momento de la solicitud.',
    );
  }
  const diasMaximos =
    rol === ROLES.DOCENTE
      ? configuracion.diasMaxPrestamoDocente
      : configuracion.diasMaxPrestamoEstudiante;
  if (plazo > diasMaximos * MS_POR_DIA) {
    const nombreRol = rol === ROLES.DOCENTE ? 'Docente' : 'Estudiante';
    throw new ErrorValidacion(
      'PRESTAMO_PLAZO_EXCEDIDO',
      `Como ${nombreRol} puede pedir un préstamo por ${diasMaximos} día(s) como máximo.`,
      { diasMaximos, rolSolicitante: rol },
    );
  }
}

/** POST /api/prestamos — crea la solicitud en estado PENDIENTE (con sus detalles PENDIENTES). */
export async function crearPrestamo(
  usuario: UsuarioAutenticado,
  datos: CrearPrestamoDto,
): Promise<PrestamoApi> {
  const ahora = new Date();

  // W12: estado y roles actuales en la BD.
  const solicitante = await prisma.usuario.findUnique({
    where: { id: usuario.id },
    select: { id: true, estado: true, roles: { select: { rol: { select: { codigo: true } } } } },
  });
  if (!solicitante) {
    throw new ErrorNoEncontrado('USUARIO_NO_ENCONTRADO', 'El usuario no existe.');
  }
  if (solicitante.estado !== 'ACTIVO') {
    throw new ErrorProhibido(
      'USUARIO_NO_ACTIVO',
      'Su cuenta no está activa: no puede solicitar préstamos.',
      { estado: solicitante.estado },
    );
  }
  const rolSolicitante = resolverRolSolicitante(
    solicitante.roles.map(({ rol }) => rol.codigo),
    datos.rolSolicitante,
  );

  // Matriz §2.1/§2.2: sin préstamos vencidos ni mora activa.
  const { prestamosVencidos, morasPendientes } = await obtenerMorosidad(usuario.id, ahora);
  if (prestamosVencidos > 0) {
    throw new ErrorValidacion(
      'USUARIO_CON_PRESTAMOS_VENCIDOS',
      'Tiene préstamos vencidos sin devolver. Devuélvalos antes de solicitar otro.',
      { prestamosVencidos },
    );
  }
  if (morasPendientes > 0) {
    throw new ErrorValidacion(
      'USUARIO_CON_MORA',
      'Tiene moras pendientes. No puede solicitar préstamos hasta regularizarlas.',
      { morasPendientes },
    );
  }

  asegurarLimites(datos, rolSolicitante, await obtenerConfiguracion(), ahora);

  // Recursos: existen, son de un solo laboratorio y están DISPONIBLES.
  const recursos = await prisma.recurso.findMany({
    where: { id: { in: datos.recursos } },
    select: { id: true, codigoInterno: true, estado: true, laboratorioId: true },
  });
  const encontrados = new Set(recursos.map(({ id }) => id));
  const inexistentes = datos.recursos.filter((id) => !encontrados.has(id));
  if (inexistentes.length > 0) {
    throw new ErrorNoEncontrado(
      'RECURSO_NO_ENCONTRADO',
      'Alguno de los recursos solicitados no existe.',
      { recursos: inexistentes },
    );
  }
  const laboratorios = [...new Set(recursos.map(({ laboratorioId }) => laboratorioId))];
  if (laboratorios.length > 1) {
    throw new ErrorValidacion(
      'PRESTAMO_VARIOS_LABORATORIOS',
      'Todos los recursos de una solicitud deben ser del mismo laboratorio.',
      { laboratorios },
    );
  }
  const noDisponibles = recursos.filter(({ estado }) => estado !== 'DISPONIBLE');
  if (noDisponibles.length > 0) {
    throw new ErrorValidacion(
      'PRESTAMO_RECURSO_NO_DISPONIBLE',
      'Alguno de los recursos solicitados no está disponible.',
      {
        recursos: noDisponibles.map(({ id, codigoInterno, estado }) => ({
          id,
          codigoInterno,
          estado,
        })),
      },
    );
  }
  const laboratorioId = laboratorios[0];
  await asegurarLaboratorioActivo(laboratorioId);

  // El mismo usuario no repite una solicitud pendiente de un mismo recurso.
  const repetidos = await prisma.detallePrestamo.findMany({
    where: {
      recursoId: { in: datos.recursos },
      estado: 'PENDIENTE',
      prestamo: { solicitanteId: usuario.id },
    },
    select: { prestamoId: true, recursoId: true },
  });
  if (repetidos.length > 0) {
    throw new ErrorConflicto(
      'SOLICITUD_DUPLICADA',
      'Ya tiene una solicitud pendiente con alguno de estos recursos.',
      {
        prestamos: [...new Set(repetidos.map(({ prestamoId }) => prestamoId))],
        recursos: repetidos.map(({ recursoId }) => recursoId),
      },
    );
  }

  // Un solo INSERT con los detalles anidados. `fechaSolicitud` se fija aquí para que el CHECK
  // `prestamos_fecha_devolucion_esperada_chk` use la misma hora que la validación del plazo.
  // F6.03: el registro de auditoría va en la misma transacción.
  return prisma.$transaction(async (tx) => {
    const prestamo = await tx.prestamo.create({
      data: {
        solicitanteId: usuario.id,
        rolSolicitante,
        laboratorioId,
        proposito: datos.proposito,
        fechaSolicitud: ahora,
        fechaDevolucionEsperada: datos.fechaDevolucionEsperada,
        detalles: { create: datos.recursos.map((recursoId) => ({ recursoId })) },
      },
      select: SELECT_PRESTAMO,
    });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      accion: 'PRESTAMO_CREADO',
      entidad: 'PRESTAMO',
      entidadId: prestamo.id,
      detalles: {
        laboratorioId,
        rolSolicitante,
        recursos: datos.recursos,
        fechaDevolucionEsperada: datos.fechaDevolucionEsperada.toISOString(),
      },
    });
    return prestamo;
  });
}

// ---------------------------------------------------------------------------------------------
// Consulta
// ---------------------------------------------------------------------------------------------

/**
 * Qué préstamos ve cada rol: ADMINISTRADOR y AUDITOR, todos; el Encargado, los de sus
 * laboratorios (JWT) y los suyos; Estudiante y Docente, solo los suyos. `propios` → solo los suyos.
 */
function filtroAlcance(
  usuario: UsuarioAutenticado,
  soloPropios: boolean,
): Prisma.PrestamoWhereInput {
  if (soloPropios) return { solicitanteId: usuario.id };
  if (tieneAlgunRol(usuario, [ROLES.AUDITOR])) return {};
  if (usuario.roles.includes(ROLES.ENCARGADO_LAB) && usuario.laboratorios.length > 0) {
    return {
      OR: [{ solicitanteId: usuario.id }, { laboratorioId: { in: usuario.laboratorios } }],
    };
  }
  return { solicitanteId: usuario.id };
}

function puedeVerPrestamo(
  usuario: UsuarioAutenticado,
  prestamo: Pick<PrestamoApi, 'solicitanteId' | 'laboratorioId'>,
): boolean {
  return (
    prestamo.solicitanteId === usuario.id ||
    tieneAlgunRol(usuario, [ROLES.AUDITOR]) ||
    tieneAlcanceLaboratorio(usuario, prestamo.laboratorioId)
  );
}

/** GET /api/prestamos — lista paginada (más recientes primero) según el alcance del usuario. */
export async function listarPrestamos(
  usuario: UsuarioAutenticado,
  filtros: ListarPrestamosDto,
): Promise<{ prestamos: PrestamoApi[]; total: number }> {
  // Conflicto 5: al consultar, los préstamos ACTIVOS con la fecha ya pasada pasan a VENCIDO.
  await marcarPrestamosVencidos();

  const { pagina, porPagina, estado, laboratorioId, propios } = filtros;
  const where: Prisma.PrestamoWhereInput = { ...filtroAlcance(usuario, propios === true) };
  if (estado) where.estado = estado;
  if (laboratorioId !== undefined) where.laboratorioId = laboratorioId;

  const [prestamos, total] = await Promise.all([
    prisma.prestamo.findMany({
      where,
      select: SELECT_PRESTAMO,
      orderBy: [{ fechaSolicitud: 'desc' }, { id: 'desc' }],
      skip: (pagina - 1) * porPagina,
      take: porPagina,
    }),
    prisma.prestamo.count({ where }),
  ]);
  return { prestamos, total };
}

/** GET /api/prestamos/:id — con `moraEstimada` si el préstamo está ACTIVO o VENCIDO. */
export async function obtenerPrestamo(
  usuario: UsuarioAutenticado,
  id: number,
): Promise<PrestamoDetalleApi> {
  const ahora = new Date();
  await marcarPrestamosVencidos(ahora);
  const prestamo = await buscarPrestamo(id);
  if (!puedeVerPrestamo(usuario, prestamo)) {
    throw new ErrorProhibido('PRESTAMO_FUERA_DE_ALCANCE', 'No tiene acceso a este préstamo.');
  }
  const moraEstimada = estaEnCurso(prestamo.estado)
    ? calcularMora(prestamo.fechaDevolucionEsperada, ahora, await obtenerConfiguracion())
    : null;
  return { ...prestamo, moraEstimada };
}

// ---------------------------------------------------------------------------------------------
// E5.02 — Aprobación y rechazo
// ---------------------------------------------------------------------------------------------

/** Conflicto 1 + alcance + W15. Se comprueba primero la segregación (no consulta la BD). */
async function asegurarRevisor(usuario: UsuarioAutenticado, prestamo: PrestamoApi): Promise<void> {
  if (prestamo.solicitanteId === usuario.id) {
    throw new ErrorProhibido(
      'REVISION_PROPIA_PROHIBIDA',
      'No puede aprobar ni rechazar su propia solicitud: debe revisarla otro Encargado o el Administrador.',
    );
  }
  await asegurarGestionLaboratorio(usuario, prestamo.laboratorioId);
}

function asegurarPendiente(prestamo: Pick<PrestamoApi, 'estado'>): void {
  if (prestamo.estado !== 'PENDIENTE') {
    throw new ErrorConflicto(
      'PRESTAMO_NO_PENDIENTE',
      'Solo se pueden revisar solicitudes pendientes.',
      { estado: prestamo.estado },
    );
  }
}

const ERROR_YA_REVISADO = (): ErrorConflicto =>
  new ErrorConflicto(
    'PRESTAMO_NO_PENDIENTE',
    'La solicitud ya fue revisada por otra persona. Actualice la bandeja.',
  );

/** Matriz §2.3: solo se aprueba si el solicitante sigue activo y no es moroso. */
async function asegurarSolicitanteHabilitado(solicitanteId: number, ahora: Date): Promise<void> {
  const solicitante = await prisma.usuario.findUnique({
    where: { id: solicitanteId },
    select: { estado: true },
  });
  if (!solicitante || solicitante.estado !== 'ACTIVO') {
    throw new ErrorConflicto(
      'SOLICITANTE_NO_ACTIVO',
      'La cuenta del solicitante no está activa. Rechace la solicitud.',
      { estado: solicitante?.estado ?? null },
    );
  }
  const morosidad = await obtenerMorosidad(solicitanteId, ahora);
  if (morosidad.prestamosVencidos > 0 || morosidad.morasPendientes > 0) {
    throw new ErrorConflicto(
      'SOLICITANTE_CON_MORA',
      'El solicitante tiene préstamos vencidos o moras pendientes. No se puede aprobar.',
      morosidad,
    );
  }
}

/**
 * PUT /api/prestamos/:id/aprobar — PENDIENTE → ACTIVO; detalles → ACTIVO; recursos → PRESTADO.
 * Todo en una transacción con UPDATE condicionados (control de concurrencia).
 */
export async function aprobarPrestamo(
  usuario: UsuarioAutenticado,
  id: number,
): Promise<PrestamoApi> {
  const prestamo = await buscarPrestamo(id);
  await asegurarRevisor(usuario, prestamo);
  asegurarPendiente(prestamo);

  const ahora = new Date();
  if (prestamo.fechaDevolucionEsperada.getTime() <= ahora.getTime()) {
    throw new ErrorConflicto(
      'PRESTAMO_FECHA_VENCIDA',
      'La fecha de devolución esperada de la solicitud ya pasó. Rechácela para que el solicitante pida otra.',
    );
  }
  await asegurarSolicitanteHabilitado(prestamo.solicitanteId, ahora);

  const recursoIds = prestamo.detalles
    .filter(({ estado }) => estado === 'PENDIENTE')
    .map(({ recursoId }) => recursoId);

  return prisma.$transaction(async (tx) => {
    // 1. Solo una revisión gana: si otra transacción ya la revisó, count = 0.
    const revisado = await tx.prestamo.updateMany({
      where: { id, estado: 'PENDIENTE' },
      data: { estado: 'ACTIVO', revisadoPorId: usuario.id, fechaRevision: ahora },
    });
    if (revisado.count === 0) throw ERROR_YA_REVISADO();

    // 2. Los recursos siguen DISPONIBLES (un préstamo aprobado antes pudo llevárselos).
    const recursos = await tx.recurso.findMany({
      where: { id: { in: recursoIds } },
      select: { id: true, codigoInterno: true, estado: true },
    });
    const noDisponibles = recursos.filter(({ estado }) => estado !== 'DISPONIBLE');
    if (noDisponibles.length > 0 || recursos.length !== recursoIds.length) {
      throw new ErrorConflicto(
        'RECURSO_YA_NO_DISPONIBLE',
        'Alguno de los recursos ya no está disponible. Rechace la solicitud o espere su devolución.',
        {
          recursos: noDisponibles.map(({ id: recursoId, codigoInterno, estado }) => ({
            id: recursoId,
            codigoInterno,
            estado,
          })),
        },
      );
    }

    // 3. UPDATE condicionado: si una aprobación concurrente marcó alguno como PRESTADO entre la
    //    lectura y aquí, no se actualizan todos y se revierte la transacción.
    const prestados = await tx.recurso.updateMany({
      where: { id: { in: recursoIds }, estado: 'DISPONIBLE' },
      data: { estado: 'PRESTADO' },
    });
    if (prestados.count !== recursoIds.length) {
      throw new ErrorConflicto(
        'RECURSO_YA_NO_DISPONIBLE',
        'Alguno de los recursos acaba de ser prestado en otra solicitud.',
      );
    }

    // 4. Detalles ACTIVOS (el índice parcial impide dos ACTIVOS por recurso → P2002 → 409).
    await tx.detallePrestamo.updateMany({
      where: { prestamoId: id, estado: 'PENDIENTE' },
      data: { estado: 'ACTIVO' },
    });

    // 5. F6.03: aprobación y cambio de estado de cada recurso (DISPONIBLE → PRESTADO).
    await registrarAuditorias(tx, [
      {
        usuarioId: usuario.id,
        accion: 'PRESTAMO_APROBADO',
        entidad: 'PRESTAMO',
        entidadId: id,
        detalles: { laboratorioId: prestamo.laboratorioId, recursos: recursoIds },
      },
      ...recursos.map(({ id: recursoId, codigoInterno }) => ({
        usuarioId: usuario.id,
        accion: 'RECURSO_ESTADO_CAMBIADO' as const,
        entidad: 'RECURSO' as const,
        entidadId: recursoId,
        detalles: { codigoInterno, anterior: 'DISPONIBLE', nuevo: 'PRESTADO', prestamoId: id },
      })),
    ]);

    return tx.prestamo.findUniqueOrThrow({ where: { id }, select: SELECT_PRESTAMO });
  });
}

/** PUT /api/prestamos/:id/rechazar — PENDIENTE → RECHAZADO con motivo; detalles → RECHAZADO. */
export async function rechazarPrestamo(
  usuario: UsuarioAutenticado,
  id: number,
  motivo: string,
): Promise<PrestamoApi> {
  const prestamo = await buscarPrestamo(id);
  await asegurarRevisor(usuario, prestamo);
  asegurarPendiente(prestamo);

  const ahora = new Date();
  return prisma.$transaction(async (tx) => {
    const revisado = await tx.prestamo.updateMany({
      where: { id, estado: 'PENDIENTE' },
      data: {
        estado: 'RECHAZADO',
        motivoRechazo: motivo,
        revisadoPorId: usuario.id,
        fechaRevision: ahora,
      },
    });
    if (revisado.count === 0) throw ERROR_YA_REVISADO();

    await tx.detallePrestamo.updateMany({
      where: { prestamoId: id, estado: 'PENDIENTE' },
      data: { estado: 'RECHAZADO' },
    });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      accion: 'PRESTAMO_RECHAZADO',
      entidad: 'PRESTAMO',
      entidadId: id,
      detalles: { laboratorioId: prestamo.laboratorioId, motivo },
    });
    return tx.prestamo.findUniqueOrThrow({ where: { id }, select: SELECT_PRESTAMO });
  });
}
