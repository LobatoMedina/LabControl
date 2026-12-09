/**
 * UniHelp — Plantillas de correo (Tarea F6.02). Las usa services/notificacion.service.ts.
 */
export {
  escaparHtml,
  formatearFecha,
  type CorreoGenerado,
  type OpcionesPlantilla,
  type PrestamoCorreo,
} from './comun';
export {
  plantillaAlertaVencimiento,
  type DestinatarioAlerta,
  type OpcionesAlertaVencimiento,
} from './alerta-vencimiento';
export { plantillaRecordatorioDevolucion } from './recordatorio-devolucion';
