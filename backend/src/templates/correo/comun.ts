/**
 * UniHelp — Piezas comunes de las plantillas de correo (Tarea F6.02).
 *
 * Cada plantilla devuelve el asunto y el cuerpo en TEXTO y en HTML. Todo dato que sale de la base
 * de datos (nombres, códigos, laboratorio) se escapa con `escaparHtml` antes de ir al HTML, para
 * que un nombre de recurso con `<script>` no se interprete en el cliente de correo.
 */

/** Datos del préstamo que usan las plantillas (`PrestamoApi` y `SELECT_PRESTAMO_CORREO` cumplen). */
export interface PrestamoCorreo {
  id: number;
  fechaDevolucionEsperada: Date;
  solicitante: { nombre: string; apellido: string };
  laboratorio: { codigo: string; nombre: string };
  detalles: ReadonlyArray<{ recurso: { codigoInterno: string; nombre: string } }>;
}

export interface CorreoGenerado {
  asunto: string;
  texto: string;
  html: string;
}

export interface OpcionesPlantilla {
  /** Zona horaria IANA para mostrar las fechas (ZONA_HORARIA; America/Guayaquil por defecto). */
  zonaHoraria: string;
}

const ENTIDADES_HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (caracter) => ENTIDADES_HTML[caracter] ?? caracter);
}

/** Un asunto nunca lleva saltos de línea (evita inyectar cabeceras). */
export function limpiarAsunto(asunto: string): string {
  return asunto.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Fecha legible en español en la zona indicada, seguida de la fecha UTC en ISO 8601 para que no
 * haya ambigüedad: "jueves, 10 de diciembre de 2026, 13:00 (America/Guayaquil) — 2026-12-10T18:00:00.000Z".
 */
export function formatearFecha(fecha: Date, zonaHoraria: string): string {
  const legible = new Intl.DateTimeFormat('es', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: zonaHoraria,
  }).format(fecha);
  return `${legible} (${zonaHoraria}) — ${fecha.toISOString()}`;
}

export function nombreSolicitante(prestamo: PrestamoCorreo): string {
  return `${prestamo.solicitante.nombre} ${prestamo.solicitante.apellido}`;
}

export function laboratorioTexto(prestamo: PrestamoCorreo): string {
  return `${prestamo.laboratorio.nombre} (${prestamo.laboratorio.codigo})`;
}

export function recursosTexto(prestamo: PrestamoCorreo): string {
  return prestamo.detalles
    .map(({ recurso }) => `  - ${recurso.codigoInterno}: ${recurso.nombre}`)
    .join('\n');
}

export function recursosHtml(prestamo: PrestamoCorreo): string {
  const elementos = prestamo.detalles
    .map(
      ({ recurso }) =>
        `<li><strong>${escaparHtml(recurso.codigoInterno)}</strong>: ${escaparHtml(recurso.nombre)}</li>`,
    )
    .join('');
  return `<ul>${elementos}</ul>`;
}

/** Documento HTML mínimo (estilos en línea: los clientes de correo ignoran las hojas externas). */
export function documentoHtml(titulo: string, cuerpo: string): string {
  return [
    '<!DOCTYPE html>',
    '<html lang="es">',
    '<head><meta charset="utf-8"><title>' + escaparHtml(titulo) + '</title></head>',
    '<body style="font-family: Arial, Helvetica, sans-serif; color: #1f2933; line-height: 1.5;">',
    cuerpo,
    '<hr style="border: none; border-top: 1px solid #d9e2ec;">',
    '<p style="font-size: 12px; color: #52606d;">UniHelp — Inventario y préstamos de laboratorios. ' +
      'Este es un mensaje automático; no responda a este correo.</p>',
    '</body>',
    '</html>',
  ].join('\n');
}
