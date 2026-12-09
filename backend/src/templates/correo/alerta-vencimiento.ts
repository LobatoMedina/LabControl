/**
 * UniHelp — Plantilla de la alerta de préstamo vencido (Tarea F6.02).
 * Se envía una vez por préstamo al solicitante y a los Encargados vigentes de su laboratorio.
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

/** A quién va dirigida la alerta: cambia el saludo y las instrucciones. */
export type DestinatarioAlerta = 'SOLICITANTE' | 'ENCARGADO';

export interface OpcionesAlertaVencimiento extends OpcionesPlantilla {
  destinatario: DestinatarioAlerta;
  /** Momento de referencia para calcular los días de retraso. */
  ahora: Date;
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;

export function plantillaAlertaVencimiento(
  prestamo: PrestamoCorreo,
  { zonaHoraria, destinatario, ahora }: OpcionesAlertaVencimiento,
): CorreoGenerado {
  const fecha = formatearFecha(prestamo.fechaDevolucionEsperada, zonaHoraria);
  const retraso = ahora.getTime() - prestamo.fechaDevolucionEsperada.getTime();
  // Igual que calcularMora: cada día o fracción de retraso cuenta como un día.
  const diasRetraso = retraso > 0 ? Math.ceil(retraso / MS_POR_DIA) : 0;
  const solicitante = nombreSolicitante(prestamo);
  const paraSolicitante = destinatario === 'SOLICITANTE';

  const asunto = limpiarAsunto(
    paraSolicitante
      ? `UniHelp: su préstamo #${prestamo.id} está vencido`
      : `UniHelp: préstamo vencido #${prestamo.id} en ${prestamo.laboratorio.codigo}`,
  );
  const saludo = paraSolicitante ? `Hola, ${solicitante}:` : 'Hola:';
  const aviso = paraSolicitante
    ? `Su préstamo #${prestamo.id} superó la fecha de devolución (${diasRetraso} día(s) de retraso).`
    : `El préstamo #${prestamo.id} de ${solicitante} en su laboratorio superó la fecha de ` +
      `devolución (${diasRetraso} día(s) de retraso).`;
  const instrucciones = paraSolicitante
    ? 'Devuelva los recursos cuanto antes al Encargado del laboratorio. El sistema calculará la ' +
      'mora al registrar la devolución y, mientras tanto, no podrá solicitar nuevos préstamos.'
    : 'Contacte con el solicitante y registre la devolución en UniHelp cuando reciba los recursos.';

  const texto = [
    saludo,
    '',
    aviso,
    '',
    `Fecha de devolución esperada: ${fecha}`,
    `Laboratorio: ${laboratorioTexto(prestamo)}`,
    ...(paraSolicitante ? [] : [`Solicitante: ${solicitante}`]),
    'Recursos:',
    recursosTexto(prestamo),
    '',
    instrucciones,
    '',
    'UniHelp',
  ].join('\n');

  const cuerpo = [
    `<p>${escaparHtml(saludo)}</p>`,
    `<p style="color: #b42318;"><strong>${escaparHtml(aviso)}</strong></p>`,
    `<p><strong>Fecha de devolución esperada:</strong> ${escaparHtml(fecha)}<br>`,
    `<strong>Laboratorio:</strong> ${escaparHtml(laboratorioTexto(prestamo))}` +
      (paraSolicitante ? '' : `<br><strong>Solicitante:</strong> ${escaparHtml(solicitante)}`) +
      '</p>',
    '<p><strong>Recursos:</strong></p>',
    recursosHtml(prestamo),
    `<p>${escaparHtml(instrucciones)}</p>`,
  ].join('\n');

  return { asunto, texto, html: documentoHtml(asunto, cuerpo) };
}
