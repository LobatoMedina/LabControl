/**
 * UniHelp — Plantilla del recordatorio de devolución próxima (Tarea F6.02).
 * Se envía al solicitante entre 24 y 48 horas antes de la fecha de devolución esperada.
 */
import {
  documentoHtml,
  escaparHtml,
  formatearFecha,
  laboratorioTexto,
  limpiarAsunto,
  nombreSolicitante,
  recursosHtml,
  recursosTexto,
  type CorreoGenerado,
  type OpcionesPlantilla,
  type PrestamoCorreo,
} from './comun';

export function plantillaRecordatorioDevolucion(
  prestamo: PrestamoCorreo,
  { zonaHoraria }: OpcionesPlantilla,
): CorreoGenerado {
  const fecha = formatearFecha(prestamo.fechaDevolucionEsperada, zonaHoraria);
  const asunto = limpiarAsunto(
    `UniHelp: recuerde devolver el préstamo #${prestamo.id} antes del plazo`,
  );

  const texto = [
    `Hola, ${nombreSolicitante(prestamo)}:`,
    '',
    `Le recordamos que el préstamo #${prestamo.id} debe devolverse pronto.`,
    '',
    `Fecha de devolución: ${fecha}`,
    `Laboratorio: ${laboratorioTexto(prestamo)}`,
    'Recursos:',
    recursosTexto(prestamo),
    '',
    'Entregue los recursos al Encargado del laboratorio antes de esa fecha. Pasado el plazo se ' +
      'generará una mora por cada día de retraso y no podrá solicitar nuevos préstamos.',
    '',
    'UniHelp',
  ].join('\n');

  const cuerpo = [
    `<p>Hola, ${escaparHtml(nombreSolicitante(prestamo))}:</p>`,
    `<p>Le recordamos que el préstamo <strong>#${prestamo.id}</strong> debe devolverse pronto.</p>`,
    `<p><strong>Fecha de devolución:</strong> ${escaparHtml(fecha)}<br>`,
    `<strong>Laboratorio:</strong> ${escaparHtml(laboratorioTexto(prestamo))}</p>`,
    '<p><strong>Recursos:</strong></p>',
    recursosHtml(prestamo),
    '<p>Entregue los recursos al Encargado del laboratorio antes de esa fecha. Pasado el plazo se ' +
      'generará una mora por cada día de retraso y no podrá solicitar nuevos préstamos.</p>',
  ].join('\n');

  return { asunto, texto, html: documentoHtml(asunto, cuerpo) };
}
