/**
 * UniHelp — Generación de CSV para los reportes (Tarea F6.01), sin dependencias.
 *
 * - Formato RFC 4180: campos separados por `separador` (coma por defecto), líneas terminadas en
 *   CRLF y comillas dobles alrededor de los campos que contienen el separador, comillas, CR o LF
 *   (las comillas internas se duplican).
 * - BOM UTF-8 al principio, para que Excel reconozca las tildes y la "ñ".
 * - Protección contra inyección de fórmulas (CSV injection, OWASP): un texto que empieza por
 *   `=`, `+`, `-`, `@`, tabulador o retorno de carro se prefija con un apóstrofo para que la hoja de
 *   cálculo lo trate como texto y no lo ejecute. Los valores NUMÉRICOS no se tocan (un -5 sigue
 *   siendo un número).
 */

/** Valores que admite una celda. `Date` se escribe en ISO 8601 (UTC). */
export type ValorCsv = string | number | boolean | Date | null | undefined;

export interface ColumnaCsv<T> {
  encabezado: string;
  valor: (fila: T) => ValorCsv;
}

export type SeparadorCsv = ',' | ';';

/** Marca de orden de bytes UTF-8. */
export const BOM_UTF8 = '﻿';
export const FIN_DE_LINEA = '\r\n';

const INICIO_DE_FORMULA = /^[=+\-@\t\r]/;

/** Texto de una celda, neutralizado y escapado. */
export function celdaCsv(valor: ValorCsv, separador: SeparadorCsv = ','): string {
  if (valor === null || valor === undefined) return '';
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? '' : valor.toISOString();
  if (typeof valor === 'number') return Number.isFinite(valor) ? String(valor) : '';
  if (typeof valor === 'boolean') return valor ? 'true' : 'false';

  const texto = INICIO_DE_FORMULA.test(valor) ? `'${valor}` : valor;
  const necesitaComillas =
    texto.includes(separador) || texto.includes('"') || /[\r\n]/.test(texto);
  return necesitaComillas ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** CSV completo (BOM + cabecera + una línea por fila, todas terminadas en CRLF). */
export function generarCsv<T>(
  columnas: readonly ColumnaCsv<T>[],
  filas: readonly T[],
  separador: SeparadorCsv = ',',
): string {
  const linea = (celdas: ValorCsv[]): string =>
    celdas.map((celda) => celdaCsv(celda, separador)).join(separador);
  const lineas = [
    linea(columnas.map(({ encabezado }) => encabezado)),
    ...filas.map((fila) => linea(columnas.map(({ valor }) => valor(fila)))),
  ];
  return BOM_UTF8 + lineas.join(FIN_DE_LINEA) + FIN_DE_LINEA;
}
