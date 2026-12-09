/**
 * UniHelp — Revisión periódica de préstamos vencidos (Tarea E5.03, Conflicto 5).
 *
 * Cada `intervaloMs` pasa a VENCIDO los préstamos ACTIVOS cuya fecha de devolución esperada ya
 * pasó (`marcarPrestamosVencidos`). Usa `setInterval` de Node (sin dependencias nuevas) y lo
 * arranca server.ts; los tests no lo cargan. El temporizador usa `unref()` para no impedir que el
 * proceso termine. Las alertas de vencimiento por correo (F6.02) van en su propio job
 * (notificaciones.job.ts), que no depende de este: también avisa de los ACTIVOS fuera de plazo.
 */
import { marcarPrestamosVencidos } from '../services/mora.service';

/** Cada 15 minutos. Los listados de préstamos también lo comprueban al consultar. */
export const INTERVALO_REVISION_VENCIMIENTOS_MS = 15 * 60 * 1000;

/** Ejecuta una revisión. Nunca lanza: un fallo de la BD se registra y se reintenta en la siguiente. */
export async function revisarVencimientos(): Promise<number> {
  try {
    const vencidos = await marcarPrestamosVencidos();
    if (vencidos > 0) {
      console.log(`[UniHelp] ${vencidos} préstamo(s) marcado(s) como VENCIDO.`);
    }
    return vencidos;
  } catch (error: unknown) {
    console.error('[UniHelp] No se pudieron revisar los préstamos vencidos:', error);
    return 0;
  }
}

/** Revisa ahora y después cada `intervaloMs`. Devuelve una función para detener el job. */
export function iniciarRevisionVencimientos(
  intervaloMs: number = INTERVALO_REVISION_VENCIMIENTOS_MS,
): () => void {
  void revisarVencimientos();
  const temporizador = setInterval(() => {
    void revisarVencimientos();
  }, intervaloMs);
  temporizador.unref();
  return () => clearInterval(temporizador);
}
