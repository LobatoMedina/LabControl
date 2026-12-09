/**
 * UniHelp — Servicio de devoluciones (Tarea E5.03).
 *
 * Reglas (PLAN_DESARROLLO.md E5.03 y matriz_actores.md):
 * - Registra la devolución el ENCARGADO_LAB del laboratorio del préstamo o el ADMINISTRADOR
 *   (alcance según el JWT + W15: asignación vigente comprobada en la BD).
 * - Segregación de funciones (Conflicto 1, extendido a la devolución): nadie recibe la devolución
 *   de su propio préstamo, para que no pueda ocultar daños o pérdidas.
 * - Solo se devuelven préstamos ACTIVOS o VENCIDOS (409 si ya está COMPLETADO, RECHAZADO...).
 * - Devolución TOTAL: hay que indicar la condición de CADA recurso del préstamo. Si alguno no se
 *   devuelve, se registra como PERDIDO.
 * - Estado del recurso según la condición: BUENO → DISPONIBLE, DANADO → EN_REPARACION y
 *   PERDIDO → PERDIDO (decisión 30). DANADO y PERDIDO abren una incidencia (DANO / PERDIDA) que
 *   gestionará Soporte Técnico (Conflicto 9).
 * - Mora automática (Conflicto 5): la calcula el sistema con `calcularMora` y, si hay días
 *   cobrables, crea la fila de `moras` (PENDIENTE) a nombre del solicitante.
 * - Todo en una transacción. El UPDATE del préstamo va condicionado a su estado, así que dos
 *   devoluciones simultáneas no pueden registrarse a la vez (la segunda recibe 409).
 * - Auditoría (F6.03): PRESTAMO_DEVUELTO, un RECURSO_ESTADO_CAMBIADO por recurso,
 *   INCIDENCIA_ABIERTA y MORA_GENERADA, en un solo INSERT dentro de la misma transacción.
 */
import type { CondicionRecurso, EstadoRecurso, Prisma, TipoIncidencia } from '@prisma/client';
import { prisma } from '../../prisma/prisma';
import type { RegistrarDevolucionDto } from '../dto/devolucion.dto';
import {
  ErrorConflicto,
  ErrorNoEncontrado,
  ErrorProhibido,
  ErrorValidacion,
} from '../errors/app.error';
import type { UsuarioAutenticado } from '../types/auth.types';
import { registrarAuditorias, type EntradaAuditoria } from './auditoria.service';
import { obtenerConfiguracion } from './configuracion.service';
import { calcularMora, SELECT_MORA, type CalculoMora, type MoraApi } from './mora.service';
import {
  asegurarGestionLaboratorio,
  ESTADOS_PRESTAMO_EN_CURSO,
  estaEnCurso,
  SELECT_PRESTAMO,
  type PrestamoApi,
} from './prestamo.service';

/** Estado en que queda el recurso según su condición al devolverlo. */
export const ESTADO_RECURSO_POR_CONDICION = {
  BUENO: 'DISPONIBLE',
  DANADO: 'EN_REPARACION',
  PERDIDO: 'PERDIDO',
} as const satisfies Record<CondicionRecurso, EstadoRecurso>;

/** Tipo de incidencia que se abre según la condición (BUENO no abre ninguna). */
const TIPO_INCIDENCIA_POR_CONDICION = {
  DANADO: 'DANO',
  PERDIDO: 'PERDIDA',
} as const satisfies Record<Exclude<CondicionRecurso, 'BUENO'>, TipoIncidencia>;

export const SELECT_INCIDENCIA = {
  id: true,
  recursoId: true,
  detallePrestamoId: true,
  tipo: true,
  estado: true,
  descripcion: true,
  reportadoPorId: true,
  fechaReporte: true,
} satisfies Prisma.IncidenciaSelect;

export type IncidenciaApi = Prisma.IncidenciaGetPayload<{ select: typeof SELECT_INCIDENCIA }>;

export interface ResultadoDevolucion {
  prestamo: PrestamoApi;
  /** Retraso calculado por el sistema (días, días cobrables e importe). */
  retraso: CalculoMora;
  /** Mora generada (PENDIENTE) o `null` si se devolvió a tiempo o dentro de los días de gracia. */
  mora: MoraApi | null;
  /** Incidencias abiertas por recursos dañados o perdidos. */
  incidencias: IncidenciaApi[];
}

/** POST /api/prestamos/:id/devolucion */
export async function registrarDevolucion(
  usuario: UsuarioAutenticado,
  prestamoId: number,
  datos: RegistrarDevolucionDto,
): Promise<ResultadoDevolucion> {
  const prestamo = await prisma.prestamo.findUnique({
    where: { id: prestamoId },
    select: {
      id: true,
      solicitanteId: true,
      laboratorioId: true,
      estado: true,
      fechaDevolucionEsperada: true,
      detalles: { select: { id: true, recursoId: true, estado: true } },
    },
  });
  if (!prestamo) {
    throw new ErrorNoEncontrado('PRESTAMO_NO_ENCONTRADO', 'El préstamo no existe.');
  }
  if (prestamo.solicitanteId === usuario.id) {
    throw new ErrorProhibido(
      'DEVOLUCION_PROPIA_PROHIBIDA',
      'No puede registrar la devolución de su propio préstamo: debe hacerlo otro Encargado o el Administrador.',
    );
  }
  await asegurarGestionLaboratorio(usuario, prestamo.laboratorioId);
  if (!estaEnCurso(prestamo.estado)) {
    throw new ErrorConflicto(
      'PRESTAMO_NO_DEVOLVIBLE',
      'Solo se pueden devolver préstamos activos o vencidos.',
      { estado: prestamo.estado },
    );
  }

  // Cada recurso indicado debe ser un detalle ACTIVO del préstamo, y deben estar todos.
  const activos = new Map(
    prestamo.detalles
      .filter(({ estado }) => estado === 'ACTIVO')
      .map((detalle) => [detalle.recursoId, detalle.id] as const),
  );
  const ajenos = datos.detalles
    .map(({ recursoId }) => recursoId)
    .filter((recursoId) => !activos.has(recursoId));
  if (ajenos.length > 0) {
    throw new ErrorValidacion(
      'RECURSO_NO_PERTENECE_AL_PRESTAMO',
      'Alguno de los recursos indicados no forma parte de este préstamo.',
      { recursos: ajenos },
    );
  }
  const indicados = new Set(datos.detalles.map(({ recursoId }) => recursoId));
  const faltantes = [...activos.keys()].filter((recursoId) => !indicados.has(recursoId));
  if (faltantes.length > 0) {
    throw new ErrorValidacion(
      'DEVOLUCION_INCOMPLETA',
      'Indique el estado de todos los recursos del préstamo (si alguno no se devuelve, márquelo como PERDIDO).',
      { recursos: faltantes },
    );
  }
  const devoluciones = datos.detalles.map((item) => ({
    ...item,
    detalleId: activos.get(item.recursoId) as number,
  }));

  const ahora = new Date();
  const configuracion = await obtenerConfiguracion();
  const retraso = calcularMora(prestamo.fechaDevolucionEsperada, ahora, configuracion);

  return prisma.$transaction(async (tx) => {
    const cerrado = await tx.prestamo.updateMany({
      where: { id: prestamoId, estado: { in: [...ESTADOS_PRESTAMO_EN_CURSO] } },
      data: {
        estado: 'COMPLETADO',
        fechaDevolucionReal: ahora,
        recibidoPorId: usuario.id,
        observaciones: datos.observaciones,
      },
    });
    if (cerrado.count === 0) {
      throw new ErrorConflicto(
        'PRESTAMO_NO_DEVOLVIBLE',
        'La devolución de este préstamo ya fue registrada.',
      );
    }

    const incidencias: IncidenciaApi[] = [];
    // F6.03: devolución, cambio de estado de cada recurso, incidencias y mora (misma transacción).
    const auditoria: EntradaAuditoria[] = [
      {
        usuarioId: usuario.id,
        accion: 'PRESTAMO_DEVUELTO',
        entidad: 'PRESTAMO',
        entidadId: prestamoId,
        detalles: {
          laboratorioId: prestamo.laboratorioId,
          estadoAnterior: prestamo.estado,
          diasRetraso: retraso.diasRetraso,
          condiciones: devoluciones.map(({ recursoId, condicion }) => ({ recursoId, condicion })),
        },
      },
    ];
    for (const devolucion of devoluciones) {
      // CHECK detalles_prestamo_devolucion_chk: DEVUELTO exige condición y fecha.
      await tx.detallePrestamo.update({
        where: { id: devolucion.detalleId },
        data: {
          estado: 'DEVUELTO',
          condicionDevolucion: devolucion.condicion,
          fechaDevolucion: ahora,
          observacionesDevolucion: devolucion.observaciones,
        },
      });
      const estadoNuevo = ESTADO_RECURSO_POR_CONDICION[devolucion.condicion];
      await tx.recurso.update({
        where: { id: devolucion.recursoId },
        data: { estado: estadoNuevo },
      });
      auditoria.push({
        usuarioId: usuario.id,
        accion: 'RECURSO_ESTADO_CAMBIADO',
        entidad: 'RECURSO',
        entidadId: devolucion.recursoId,
        detalles: { nuevo: estadoNuevo, condicion: devolucion.condicion, prestamoId },
      });
      if (devolucion.condicion !== 'BUENO') {
        const incidencia = await tx.incidencia.create({
          data: {
            recursoId: devolucion.recursoId,
            detallePrestamoId: devolucion.detalleId,
            tipo: TIPO_INCIDENCIA_POR_CONDICION[devolucion.condicion],
            // El DTO exige observaciones para DANADO y PERDIDO; el texto por defecto es defensivo.
            descripcion:
              devolucion.observaciones ??
              `Recurso devuelto como ${devolucion.condicion} en el préstamo #${prestamoId}.`,
            reportadoPorId: usuario.id,
          },
          select: SELECT_INCIDENCIA,
        });
        incidencias.push(incidencia);
        auditoria.push({
          usuarioId: usuario.id,
          accion: 'INCIDENCIA_ABIERTA',
          entidad: 'INCIDENCIA',
          entidadId: incidencia.id,
          detalles: { recursoId: devolucion.recursoId, tipo: incidencia.tipo, prestamoId },
        });
      }
    }

    const mora =
      retraso.diasCobrables > 0
        ? await tx.mora.create({
            data: {
              prestamoId,
              usuarioId: prestamo.solicitanteId,
              diasRetraso: retraso.diasRetraso,
              montoPorDia: retraso.montoPorDia.toFixed(2),
              montoTotal: retraso.montoTotal.toFixed(2),
              observaciones:
                retraso.diasCobrables < retraso.diasRetraso
                  ? `Incluye ${retraso.diasRetraso - retraso.diasCobrables} día(s) de gracia sin cargo.`
                  : undefined,
            },
            select: SELECT_MORA,
          })
        : null;
    if (mora) {
      // Lo genera el sistema (Conflicto 5), pero en la acción del Encargado que recibió.
      auditoria.push({
        usuarioId: usuario.id,
        accion: 'MORA_GENERADA',
        entidad: 'MORA',
        entidadId: mora.id,
        detalles: {
          prestamoId,
          usuarioMorosoId: prestamo.solicitanteId,
          diasRetraso: retraso.diasRetraso,
          diasCobrables: retraso.diasCobrables,
          montoTotal: retraso.montoTotal,
        },
      });
    }
    await registrarAuditorias(tx, auditoria);

    const actualizado = await tx.prestamo.findUniqueOrThrow({
      where: { id: prestamoId },
      select: SELECT_PRESTAMO,
    });
    return { prestamo: actualizado, retraso, mora, incidencias };
  });
}
