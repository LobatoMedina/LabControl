/**
 * UniHelp — Vencimiento de préstamos y cálculo de mora (Tarea E5.03, Conflicto 5).
 *
 * Reglas (matriz_actores.md, Conflicto 5): la mora la calcula SIEMPRE el sistema, nunca el
 * Encargado. Se calcula:
 * - al registrar la devolución (devolucion.service.ts), que crea la fila de `moras`, y
 * - al consultar un préstamo en curso (`moraEstimada` de GET /api/prestamos/:id).
 *
 * Cálculo: cada día (o fracción) de retraso sobre `fechaDevolucionEsperada` cuenta como un día.
 * Los primeros `diasGracia` días no se cobran. Importe = días cobrables × `montoMoraPorDia`,
 * redondeado a céntimos. Solo se genera mora si hay días cobrables (CHECK `moras_valores_chk`
 * exige `dias_retraso > 0`).
 *
 * Préstamos VENCIDOS: `marcarPrestamosVencidos()` pasa a VENCIDO los ACTIVOS cuya fecha esperada
 * ya pasó. La llaman el job periódico (src/jobs/vencimientos.job.ts) y los listados de préstamos.
 * La comprobación de morosidad al solicitar (E5.01) NO depende del job: cuenta también los ACTIVOS
 * con la fecha ya pasada.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../../prisma/prisma';
import type { ResolverMoraDto } from '../dto/devolucion.dto';
import { ErrorConflicto, ErrorNoEncontrado } from '../errors/app.error';
import { MS_POR_DIA } from '../utils/fechas.util';
import { registrarAuditoria } from './auditoria.service';
import type { ConfiguracionPrestamos } from './configuracion.service';

/** Se reexporta desde utils/fechas.util.ts (Parte 6) para no romper los imports de la Parte 5. */
export { MS_POR_DIA };

/** Columnas que devuelve la API de una mora. */
export const SELECT_MORA = {
  id: true,
  prestamoId: true,
  usuarioId: true,
  diasRetraso: true,
  montoPorDia: true,
  montoTotal: true,
  estado: true,
  fechaGeneracion: true,
  fechaResolucion: true,
  observaciones: true,
} satisfies Prisma.MoraSelect;

export type MoraApi = Prisma.MoraGetPayload<{ select: typeof SELECT_MORA }>;

/** Resultado del cálculo de mora (importes en unidades monetarias, con 2 decimales). */
export interface CalculoMora {
  /** Días (o fracciones) de retraso respecto de la fecha esperada. 0 si se devolvió a tiempo. */
  diasRetraso: number;
  /** Días de retraso que se cobran (descontados los días de gracia). */
  diasCobrables: number;
  montoPorDia: number;
  montoTotal: number;
}

/** Cálculo puro de la mora (sin acceso a la BD). */
export function calcularMora(
  fechaEsperada: Date,
  fechaReal: Date,
  parametros: Pick<ConfiguracionPrestamos, 'diasGracia' | 'montoMoraPorDia'>,
): CalculoMora {
  const diferencia = fechaReal.getTime() - fechaEsperada.getTime();
  const diasRetraso = diferencia > 0 ? Math.ceil(diferencia / MS_POR_DIA) : 0;
  const diasCobrables = Math.max(0, diasRetraso - Math.max(0, parametros.diasGracia));
  // Se trabaja en céntimos para evitar errores de coma flotante (p. ej. 3 × 0,10).
  const centimosPorDia = Math.round(parametros.montoMoraPorDia * 100);
  return {
    diasRetraso,
    diasCobrables,
    montoPorDia: centimosPorDia / 100,
    montoTotal: (diasCobrables * centimosPorDia) / 100,
  };
}

/**
 * Pasa a VENCIDO todos los préstamos ACTIVOS cuya fecha de devolución esperada ya pasó.
 * Idempotente. Devuelve cuántos préstamos cambió.
 *
 * F6.03: si cambió alguno, deja UN registro `PRESTAMOS_VENCIDOS_MARCADOS` (usuario nulo: lo hace el
 * sistema) en la misma transacción. Si no cambió ninguno no se escribe nada, para no llenar la
 * bitácora con una fila cada 15 minutos (job) o en cada consulta de préstamos.
 */
export async function marcarPrestamosVencidos(ahora: Date = new Date()): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.prestamo.updateMany({
      where: { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: ahora } },
      data: { estado: 'VENCIDO' },
    });
    if (count > 0) {
      await registrarAuditoria(tx, {
        usuarioId: null,
        accion: 'PRESTAMOS_VENCIDOS_MARCADOS',
        entidad: 'PRESTAMO',
        entidadId: null,
        detalles: { cantidad: count, fechaCorte: ahora.toISOString() },
      });
    }
    return count;
  });
}

/** Préstamos vencidos sin devolver y moras PENDIENTES de un usuario (matriz §2.1 y §2.2). */
export async function obtenerMorosidad(
  usuarioId: number,
  ahora: Date = new Date(),
): Promise<{ prestamosVencidos: number; morasPendientes: number }> {
  const [prestamosVencidos, morasPendientes] = await Promise.all([
    prisma.prestamo.count({
      where: {
        solicitanteId: usuarioId,
        OR: [{ estado: 'VENCIDO' }, { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: ahora } }],
      },
    }),
    prisma.mora.count({ where: { usuarioId, estado: 'PENDIENTE' } }),
  ]);
  return { prestamosVencidos, morasPendientes };
}

/**
 * PATCH /api/prestamos/:id/mora — `{ estado: PAGADA | CONDONADA, observaciones? }` (solo
 * ADMINISTRADOR). Sin esto, una mora PENDIENTE bloquearía para siempre nuevas solicitudes (E5.01).
 */
export async function resolverMora(
  prestamoId: number,
  datos: ResolverMoraDto,
  actorId: number,
): Promise<MoraApi> {
  const mora = await prisma.mora.findUnique({
    where: { prestamoId },
    select: { id: true, estado: true },
  });
  if (!mora) {
    throw new ErrorNoEncontrado('MORA_NO_ENCONTRADA', 'El préstamo no tiene mora registrada.');
  }
  if (mora.estado !== 'PENDIENTE') {
    throw new ErrorConflicto('MORA_YA_RESUELTA', 'La mora ya está resuelta.', {
      estado: mora.estado,
    });
  }

  return prisma.$transaction(async (tx) => {
    // Condición en el UPDATE: si dos personas la resuelven a la vez, solo una lo consigue.
    const { count } = await tx.mora.updateMany({
      where: { id: mora.id, estado: 'PENDIENTE' },
      data: {
        estado: datos.estado,
        fechaResolucion: new Date(),
        observaciones: datos.observaciones,
      },
    });
    if (count === 0) {
      throw new ErrorConflicto('MORA_YA_RESUELTA', 'La mora ya está resuelta.');
    }
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'MORA_RESUELTA',
      entidad: 'MORA',
      entidadId: mora.id,
      detalles: {
        prestamoId,
        anterior: 'PENDIENTE',
        nuevo: datos.estado,
        observaciones: datos.observaciones ?? null,
      },
    });
    return tx.mora.findUniqueOrThrow({ where: { id: mora.id }, select: SELECT_MORA });
  });
}
