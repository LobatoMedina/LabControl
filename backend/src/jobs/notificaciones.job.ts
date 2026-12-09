/**
 * UniHelp — Envío periódico de notificaciones por correo (Tarea F6.02).
 *
 * Cada `intervaloMs` envía los recordatorios de devolución próxima y las alertas de préstamo
 * vencido pendientes (`enviarNotificacionesPendientes`, notificacion.service.ts). Igual que el job
 * de vencimientos: `setInterval` sin dependencias, lo arranca server.ts, `unref()` y nunca lanza
 * (un fallo de la BD o del SMTP se registra con console.error y se reintenta en la siguiente
 * ejecución). Si una ejecución sigue en curso (SMTP lento), la siguiente se salta.
 */
import {
  enviarNotificacionesPendientes,
  type ResumenNotificaciones,
} from '../services/notificacion.service';

/** Cada 15 minutos (como el job de vencimientos). */
export const INTERVALO_NOTIFICACIONES_MS = 15 * 60 * 1000;

const SIN_ENVIOS: Readonly<ResumenNotificaciones> = Object.freeze({ recordatorios: 0, alertas: 0 });

let enCurso = false;

/** Ejecuta una pasada. Nunca lanza. */
export async function revisarNotificaciones(
  ahora: Date = new Date(),
): Promise<ResumenNotificaciones> {
  if (enCurso) return { ...SIN_ENVIOS };
  enCurso = true;
  try {
    const resumen = await enviarNotificacionesPendientes(ahora);
    if (resumen.recordatorios > 0 || resumen.alertas > 0) {
      console.log(
        `[UniHelp] Correos enviados: ${resumen.recordatorios} recordatorio(s) de devolución y ` +
          `${resumen.alertas} aviso(s) de vencimiento.`,
      );
    }
    return resumen;
  } catch (error: unknown) {
    console.error('[UniHelp] No se pudieron enviar las notificaciones por correo:', error);
    return { ...SIN_ENVIOS };
  } finally {
    enCurso = false;
  }
}

/** Revisa ahora y después cada `intervaloMs`. Devuelve una función para detener el job. */
export function iniciarNotificaciones(
  intervaloMs: number = INTERVALO_NOTIFICACIONES_MS,
): () => void {
  void revisarNotificaciones();
  const temporizador = setInterval(() => {
    void revisarNotificaciones();
  }, intervaloMs);
  temporizador.unref();
  return () => clearInterval(temporizador);
}
