/**
 * UniHelp — Notificaciones por correo SMTP (Tarea F6.02).
 *
 * - `enviarRecordatorioDevolucion(email, prestamo)` y `enviarAlertaVencimiento(email, prestamo)`
 *   (firmas que pide PLAN_DESARROLLO.md F6.02) generan el correo con las plantillas de
 *   src/templates/correo/ y lo envían con Nodemailer. NUNCA lanzan: si el SMTP falla devuelven
 *   `false` y lo registran con `console.error`, para que un fallo de correo no tumbe la API ni el job.
 * - `enviarNotificacionesPendientes()` es lo que ejecuta periódicamente src/jobs/notificaciones.job.ts:
 *   1. Recordatorios: préstamos ACTIVOS cuya fecha de devolución cae dentro de las próximas
 *      `horasRecordatorioDevolucion` horas (configuracion_sistema; acotado a 24–48 h, como pide el
 *      plan) → correo al solicitante.
 *   2. Alertas de vencimiento: préstamos VENCIDOS (o ACTIVOS con la fecha ya pasada) → correo al
 *      solicitante y, si le llegó, a los Encargados VIGENTES y ACTIVOS de su laboratorio.
 *   Si `notificacionesActivas` es `false`, no se envía nada.
 * - Sin duplicados: cada envío correcto deja un registro en la bitácora
 *   (`NOTIFICACION_RECORDATORIO_ENVIADA` / `NOTIFICACION_VENCIMIENTO_ENVIADA`, entidad PRESTAMO) y
 *   los préstamos que ya lo tienen no se vuelven a notificar. Si el envío falla no se registra
 *   nada y se reintenta en la siguiente ejecución.
 *
 * SMTP: variables SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM y ZONA_HORARIA
 * (config/env.ts › obtenerConfigSmtp). En desarrollo, Mailpit (docker-compose: SMTP en el puerto
 * 1025 y bandeja web en http://localhost:8025).
 */
import type { Prisma } from '@prisma/client';
import { createTransport, type Transporter } from 'nodemailer';
import { prisma } from '../../prisma/prisma';
import { obtenerConfigSmtp } from '../config/env';
import type { AccionAuditoria } from '../constants/auditoria.constants';
import {
  plantillaAlertaVencimiento,
  plantillaRecordatorioDevolucion,
  type CorreoGenerado,
  type DestinatarioAlerta,
  type PrestamoCorreo,
} from '../templates/correo';
import { registrarAuditoriaSinFallar } from './auditoria.service';
import {
  obtenerConfiguracionNotificaciones,
  type ConfiguracionNotificaciones,
} from './configuracion.service';

const MS_POR_HORA = 60 * 60 * 1000;

/** Ventana del recordatorio que pide el plan: entre 24 y 48 horas antes. */
export const HORAS_RECORDATORIO_MIN = 24;
export const HORAS_RECORDATORIO_MAX = 48;

/** Máximo de préstamos que se procesan por tipo de aviso en cada ejecución del job. */
export const MAX_NOTIFICACIONES_POR_EJECUCION = 200;

/** Datos del préstamo para las plantillas y los destinatarios. */
export const SELECT_PRESTAMO_CORREO = {
  id: true,
  estado: true,
  laboratorioId: true,
  fechaDevolucionEsperada: true,
  solicitante: { select: { id: true, nombre: true, apellido: true, correo: true } },
  laboratorio: { select: { codigo: true, nombre: true } },
  detalles: {
    where: { estado: 'ACTIVO' as const },
    select: { recurso: { select: { codigoInterno: true, nombre: true } } },
    orderBy: { id: 'asc' as const },
  },
} satisfies Prisma.PrestamoSelect;

export type PrestamoParaCorreo = Prisma.PrestamoGetPayload<{
  select: typeof SELECT_PRESTAMO_CORREO;
}>;

export interface ResumenNotificaciones {
  recordatorios: number;
  alertas: number;
}

// ---------------------------------------------------------------------------------------------
// Transporte SMTP
// ---------------------------------------------------------------------------------------------

let transporte: Transporter | undefined;

function obtenerTransporte(): Transporter {
  if (!transporte) {
    const smtp = obtenerConfigSmtp();
    transporte = createTransport({
      host: smtp.SMTP_HOST,
      port: smtp.SMTP_PORT,
      secure: smtp.SMTP_PORT === 465,
      auth: smtp.SMTP_USER ? { user: smtp.SMTP_USER, pass: smtp.SMTP_PASS ?? '' } : undefined,
      // Que un servidor SMTP colgado no bloquee el job indefinidamente.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return transporte;
}

/** Olvida el transporte creado (tests o cambio de configuración). */
export function reiniciarTransporte(): void {
  transporte = undefined;
}

/** Envía un correo. Devuelve `true` si el servidor SMTP lo aceptó; nunca lanza. */
async function enviarCorreo(para: string, correo: CorreoGenerado, tipo: string): Promise<boolean> {
  try {
    await obtenerTransporte().sendMail({
      from: obtenerConfigSmtp().SMTP_FROM,
      to: para,
      subject: correo.asunto,
      text: correo.texto,
      html: correo.html,
    });
    return true;
  } catch (error: unknown) {
    console.error(`[UniHelp] No se pudo enviar el ${tipo} a ${para}:`, error);
    return false;
  }
}

/** Zona horaria de los correos; si la configuración SMTP es inválida, se usa la de por defecto. */
function zonaHoraria(): string {
  try {
    return obtenerConfigSmtp().ZONA_HORARIA;
  } catch {
    return 'America/Guayaquil';
  }
}

// ---------------------------------------------------------------------------------------------
// Funciones que pide el plan
// ---------------------------------------------------------------------------------------------

/** Recordatorio de devolución próxima. `true` si se envió; nunca lanza. */
export async function enviarRecordatorioDevolucion(
  email: string,
  prestamo: PrestamoCorreo,
): Promise<boolean> {
  let correo: CorreoGenerado;
  try {
    correo = plantillaRecordatorioDevolucion(prestamo, { zonaHoraria: zonaHoraria() });
  } catch (error: unknown) {
    console.error('[UniHelp] No se pudo generar el recordatorio de devolución:', error);
    return false;
  }
  return enviarCorreo(email, correo, `recordatorio del préstamo #${prestamo.id}`);
}

/**
 * Alerta de préstamo vencido. `destinatario` cambia el texto (solicitante o Encargado). `true` si
 * se envió; nunca lanza.
 */
export async function enviarAlertaVencimiento(
  email: string,
  prestamo: PrestamoCorreo,
  destinatario: DestinatarioAlerta = 'SOLICITANTE',
  ahora: Date = new Date(),
): Promise<boolean> {
  let correo: CorreoGenerado;
  try {
    correo = plantillaAlertaVencimiento(prestamo, {
      zonaHoraria: zonaHoraria(),
      destinatario,
      ahora,
    });
  } catch (error: unknown) {
    console.error('[UniHelp] No se pudo generar la alerta de vencimiento:', error);
    return false;
  }
  return enviarCorreo(email, correo, `aviso de vencimiento del préstamo #${prestamo.id}`);
}

// ---------------------------------------------------------------------------------------------
// Envío periódico (job)
// ---------------------------------------------------------------------------------------------

/** IDs de los préstamos que ya tienen registrado el aviso `accion` en la bitácora. */
async function prestamosYaNotificados(
  accion: AccionAuditoria,
  prestamoIds: number[],
): Promise<Set<number>> {
  if (prestamoIds.length === 0) return new Set();
  const filas = await prisma.auditoria.findMany({
    where: { accion, entidad: 'PRESTAMO', entidadId: { in: prestamoIds.map(String) } },
    select: { entidadId: true },
  });
  return new Set(filas.map(({ entidadId }) => Number(entidadId)));
}

/** Horas de antelación del recordatorio, acotadas a la ventana del plan (24–48 h). */
export function horasDeRecordatorio(configuradas: number): number {
  return Math.min(Math.max(configuradas, HORAS_RECORDATORIO_MIN), HORAS_RECORDATORIO_MAX);
}

/** Recordatorios de devolución próxima pendientes. Devuelve cuántos se enviaron. */
export async function enviarRecordatoriosPendientes(
  ahora: Date,
  configuracion: ConfiguracionNotificaciones,
): Promise<number> {
  const horas = horasDeRecordatorio(configuracion.horasRecordatorioDevolucion);
  const limite = new Date(ahora.getTime() + horas * MS_POR_HORA);
  const candidatos = await prisma.prestamo.findMany({
    where: { estado: 'ACTIVO', fechaDevolucionEsperada: { gt: ahora, lte: limite } },
    select: SELECT_PRESTAMO_CORREO,
    orderBy: [{ fechaDevolucionEsperada: 'asc' }, { id: 'asc' }],
    take: MAX_NOTIFICACIONES_POR_EJECUCION,
  });
  const yaEnviados = await prestamosYaNotificados(
    'NOTIFICACION_RECORDATORIO_ENVIADA',
    candidatos.map(({ id }) => id),
  );

  let enviados = 0;
  for (const prestamo of candidatos) {
    if (yaEnviados.has(prestamo.id)) continue;
    const correo = prestamo.solicitante.correo;
    if (!(await enviarRecordatorioDevolucion(correo, prestamo))) continue;
    await registrarAuditoriaSinFallar({
      usuarioId: null,
      accion: 'NOTIFICACION_RECORDATORIO_ENVIADA',
      entidad: 'PRESTAMO',
      entidadId: prestamo.id,
      detalles: {
        destinatarios: [correo],
        fechaDevolucionEsperada: prestamo.fechaDevolucionEsperada.toISOString(),
        horasAntelacion: horas,
      },
    });
    enviados += 1;
  }
  return enviados;
}

/** Alertas de préstamo vencido pendientes. Devuelve a cuántos préstamos se notificó. */
export async function enviarAlertasVencimientoPendientes(ahora: Date): Promise<number> {
  const vencidos = await prisma.prestamo.findMany({
    where: {
      OR: [{ estado: 'VENCIDO' }, { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: ahora } }],
    },
    select: SELECT_PRESTAMO_CORREO,
    orderBy: [{ fechaDevolucionEsperada: 'asc' }, { id: 'asc' }],
    take: MAX_NOTIFICACIONES_POR_EJECUCION,
  });
  const yaEnviados = await prestamosYaNotificados(
    'NOTIFICACION_VENCIMIENTO_ENVIADA',
    vencidos.map(({ id }) => id),
  );
  const pendientes = vencidos.filter(({ id }) => !yaEnviados.has(id));
  if (pendientes.length === 0) return 0;

  // Encargados vigentes (asignación abierta y cuenta ACTIVA) de los laboratorios afectados.
  const asignaciones = await prisma.laboratorioEncargado.findMany({
    where: {
      laboratorioId: { in: [...new Set(pendientes.map(({ laboratorioId }) => laboratorioId))] },
      fechaFin: null,
      usuario: { estado: 'ACTIVO' },
    },
    select: { laboratorioId: true, usuario: { select: { correo: true } } },
  });
  const encargadosPorLaboratorio = new Map<number, string[]>();
  for (const { laboratorioId, usuario } of asignaciones) {
    const correos = encargadosPorLaboratorio.get(laboratorioId) ?? [];
    if (!correos.includes(usuario.correo)) correos.push(usuario.correo);
    encargadosPorLaboratorio.set(laboratorioId, correos);
  }

  let notificados = 0;
  for (const prestamo of pendientes) {
    const correoSolicitante = prestamo.solicitante.correo;
    // Primero el solicitante: si falla, no se avisa a nadie y se reintenta todo en la siguiente
    // ejecución (así los Encargados no reciben el mismo aviso dos veces).
    if (!(await enviarAlertaVencimiento(correoSolicitante, prestamo, 'SOLICITANTE', ahora))) {
      continue;
    }
    const enviadosEncargados: string[] = [];
    const fallidos: string[] = [];
    for (const correo of encargadosPorLaboratorio.get(prestamo.laboratorioId) ?? []) {
      if (correo === correoSolicitante) continue;
      if (await enviarAlertaVencimiento(correo, prestamo, 'ENCARGADO', ahora)) {
        enviadosEncargados.push(correo);
      } else {
        fallidos.push(correo);
      }
    }
    await registrarAuditoriaSinFallar({
      usuarioId: null,
      accion: 'NOTIFICACION_VENCIMIENTO_ENVIADA',
      entidad: 'PRESTAMO',
      entidadId: prestamo.id,
      detalles: {
        destinatarios: [correoSolicitante, ...enviadosEncargados],
        fallidos,
        fechaDevolucionEsperada: prestamo.fechaDevolucionEsperada.toISOString(),
      },
    });
    notificados += 1;
  }
  return notificados;
}

/** Una pasada completa (recordatorios y alertas). Lo llama el job; puede lanzar si falla la BD. */
export async function enviarNotificacionesPendientes(
  ahora: Date = new Date(),
): Promise<ResumenNotificaciones> {
  const configuracion = await obtenerConfiguracionNotificaciones();
  if (!configuracion.notificacionesActivas) return { recordatorios: 0, alertas: 0 };
  const recordatorios = await enviarRecordatoriosPendientes(ahora, configuracion);
  const alertas = await enviarAlertasVencimientoPendientes(ahora);
  return { recordatorios, alertas };
}
