/**
 * UniHelp — Servicio de la bitácora de auditoría (Tarea F6.03).
 *
 * Reglas (PLAN_DESARROLLO.md F6.03, matriz_actores.md §2.4, §2.5 y Conflicto 7):
 * - Se registran las acciones críticas de W14 del HANDOFF: login (correcto y fallido), alta,
 *   edición, roles y estado de usuarios; altas, ediciones y bajas del inventario y asignación de
 *   encargados; solicitud, aprobación, rechazo y devolución de préstamos (con los cambios de
 *   estado de recursos, incidencias y moras) y resolución de moras.
 * - Cada servicio escribe su registro con `registrarAuditoria(tx, ...)` DENTRO de la misma
 *   transacción que el cambio: si la operación se revierte, tampoco queda registro (y al revés).
 *   La IP y el User-Agent salen del contexto de la petición (auditoria.middleware.ts).
 * - Solo inserción: la migración `20261208120000_auditoria_inmutable` bloquea UPDATE, DELETE y
 *   TRUNCATE con un trigger. La API solo expone lectura (AUDITOR y ADMINISTRADOR); cualquier
 *   intento de modificarla por la API devuelve 403 `AUDITORIA_INMUTABLE` y queda registrado.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../../prisma/prisma';
import type { AccionAuditoria, EntidadAuditoria } from '../constants/auditoria.constants';
import type { ListarAuditoriaDto } from '../dto/auditoria.dto';
import { ErrorProhibido } from '../errors/app.error';
import type { UsuarioAutenticado } from '../types/auth.types';
import { obtenerContextoSolicitud } from '../utils/contexto-solicitud.util';
import { filtroRangoFechas } from '../utils/fechas.util';

/** Cliente que puede escribir en la bitácora: `prisma` o el `tx` de una transacción. */
export type ClienteAuditoria = Pick<Prisma.TransactionClient, 'auditoria'>;

/** Longitud de `auditoria.entidad_id` (VarChar(60)). */
const MAX_ENTIDAD_ID = 60;

export interface EntradaAuditoria {
  /** Quién actuó. `null` para eventos del sistema (job) o logins con un correo inexistente. */
  usuarioId: number | null;
  accion: AccionAuditoria;
  entidad: EntidadAuditoria;
  entidadId?: number | string | null;
  /** Datos de la acción. Nunca contraseñas ni hashes. */
  detalles?: Prisma.InputJsonObject;
}

/** Columnas que devuelve la API de un registro de auditoría. */
export const SELECT_AUDITORIA = {
  id: true,
  usuarioId: true,
  accion: true,
  entidad: true,
  entidadId: true,
  detalles: true,
  ip: true,
  userAgent: true,
  fecha: true,
  usuario: { select: { id: true, nombre: true, apellido: true, correo: true } },
} satisfies Prisma.AuditoriaSelect;

export type AuditoriaApi = Prisma.AuditoriaGetPayload<{ select: typeof SELECT_AUDITORIA }>;

/** Inserta varios registros (un solo INSERT). No hace nada si la lista está vacía. */
export async function registrarAuditorias(
  cliente: ClienteAuditoria,
  entradas: readonly EntradaAuditoria[],
): Promise<void> {
  if (entradas.length === 0) return;
  const { ip, userAgent } = obtenerContextoSolicitud();
  await cliente.auditoria.createMany({
    data: entradas.map(({ usuarioId, accion, entidad, entidadId, detalles }) => ({
      usuarioId,
      accion,
      entidad,
      entidadId:
        entidadId === undefined || entidadId === null
          ? null
          : String(entidadId).slice(0, MAX_ENTIDAD_ID),
      detalles,
      ip,
      userAgent,
    })),
  });
}

/** Inserta un registro en la bitácora (usar el `tx` de la transacción del cambio). */
export async function registrarAuditoria(
  cliente: ClienteAuditoria,
  entrada: EntradaAuditoria,
): Promise<void> {
  await registrarAuditorias(cliente, [entrada]);
}

/**
 * Para eventos que NO deben fallar por culpa de la bitácora (p. ej. un login fallido: la
 * respuesta debe seguir siendo 401). Si no se puede escribir, se registra en la consola.
 */
export async function registrarAuditoriaSinFallar(entrada: EntradaAuditoria): Promise<void> {
  try {
    await registrarAuditoria(prisma, entrada);
  } catch (error: unknown) {
    console.error(`[UniHelp] No se pudo registrar "${entrada.accion}" en la auditoría:`, error);
  }
}

/** Nombres de los campos enviados en una edición (para `detalles.campos`). */
export function camposEnviados(datos: object, excluir: readonly string[] = []): string[] {
  return Object.entries(datos)
    .filter(([campo, valor]) => valor !== undefined && !excluir.includes(campo))
    .map(([campo]) => campo);
}

// ---------------------------------------------------------------------------------------------
// Consulta (AUDITOR y ADMINISTRADOR)
// ---------------------------------------------------------------------------------------------

/** GET /api/auditoria — lista paginada, más recientes primero. */
export async function listarAuditoria(
  filtros: ListarAuditoriaDto,
): Promise<{ registros: AuditoriaApi[]; total: number }> {
  const { pagina, porPagina, usuarioId, accion, entidad, entidadId, desde, hasta } = filtros;
  const where: Prisma.AuditoriaWhereInput = {};
  if (usuarioId !== undefined) where.usuarioId = usuarioId;
  if (accion) where.accion = accion;
  if (entidad) where.entidad = entidad;
  if (entidadId) where.entidadId = entidadId;
  const fecha = filtroRangoFechas(desde, hasta);
  if (fecha) where.fecha = fecha;

  const [registros, total] = await Promise.all([
    prisma.auditoria.findMany({
      where,
      select: SELECT_AUDITORIA,
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      skip: (pagina - 1) * porPagina,
      take: porPagina,
    }),
    prisma.auditoria.count({ where }),
  ]);
  return { registros, total };
}

/**
 * POST, PUT, PATCH o DELETE sobre /api/auditoria: nadie, ni el ADMINISTRADOR, puede escribir en
 * la bitácora (Conflicto 7). El intento queda registrado y se responde 403.
 */
export async function rechazarModificacion(
  usuario: UsuarioAutenticado,
  metodo: string,
  registroId: string | undefined,
): Promise<never> {
  await registrarAuditoria(prisma, {
    usuarioId: usuario.id,
    accion: 'AUDITORIA_MODIFICACION_DENEGADA',
    entidad: 'AUDITORIA',
    entidadId: registroId ?? null,
    detalles: { metodo, roles: usuario.roles },
  });
  throw new ErrorProhibido(
    'AUDITORIA_INMUTABLE',
    'La bitácora de auditoría es de solo lectura: nadie puede modificar ni borrar sus registros.',
  );
}
