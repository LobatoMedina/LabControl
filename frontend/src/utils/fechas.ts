const FORMATO_FECHA_HORA = new Intl.DateTimeFormat('es', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const FORMATO_IMPORTE = new Intl.NumberFormat('es', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Fecha y hora legibles (hora local del navegador) a partir de un texto ISO 8601. */
export function formatearFechaHora(iso: string): string {
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime()) ? iso : FORMATO_FECHA_HORA.format(fecha);
}

/** Valor para un `<input type="datetime-local">` (`AAAA-MM-DDTHH:mm`, hora local). */
export function aValorDatetimeLocal(fecha: Date): string {
  const dos = (numero: number) => String(numero).padStart(2, '0');
  return (
    `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}` +
    `T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`
  );
}

/**
 * Convierte el valor de un `datetime-local` (hora local, sin zona) a ISO 8601 **con zona** (UTC),
 * que es lo que exige `POST /api/prestamos`. Devuelve `null` si el valor está vacío o no es válido.
 */
export function aIsoConZona(valorLocal: string): string | null {
  if (!valorLocal) {
    return null;
  }
  const fecha = new Date(valorLocal);
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
}

/** Importe con dos decimales. Acepta números o el texto que devuelve la API (`"15.00"`). */
export function formatearImporte(valor: string | number): string {
  const numero = Number(valor);
  return Number.isFinite(numero) ? FORMATO_IMPORTE.format(numero) : String(valor);
}
