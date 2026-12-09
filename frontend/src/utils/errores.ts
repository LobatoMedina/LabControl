import axios from 'axios';
import type { DetalleValidacion, ErrorApi } from '../types/api';

const MENSAJE_SIN_CONEXION = 'No se pudo conectar con el servidor. Revisa tu conexión.';
const MENSAJE_GENERICO = 'Ocurrió un error inesperado. Inténtalo de nuevo.';

/** Texto en español para mostrar al usuario a partir de cualquier error de una petición. */
export function mensajeDeError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const cuerpo = error.response?.data as Partial<ErrorApi> | undefined;
    if (cuerpo?.error?.mensaje) {
      return cuerpo.error.mensaje;
    }
    if (!error.response) {
      return MENSAJE_SIN_CONEXION;
    }
  }
  return MENSAJE_GENERICO;
}

/** Código de error de la API (p. ej. `USUARIO_BLOQUEADO`), si existe. */
export function codigoDeError(error: unknown): string | undefined {
  if (axios.isAxiosError(error)) {
    const cuerpo = error.response?.data as Partial<ErrorApi> | undefined;
    return cuerpo?.error?.codigo;
  }
  return undefined;
}

/** Convierte los detalles de un VALIDACION_ERROR en `{ campo: mensaje }` para los formularios. */
export function erroresDeCampo(error: unknown): Record<string, string> {
  const resultado: Record<string, string> = {};
  if (axios.isAxiosError(error)) {
    const cuerpo = error.response?.data as Partial<ErrorApi> | undefined;
    const detalles = cuerpo?.error?.detalles;
    if (Array.isArray(detalles)) {
      for (const detalle of detalles as DetalleValidacion[]) {
        if (detalle.campo && !resultado[detalle.campo]) {
          resultado[detalle.campo] = detalle.mensaje;
        }
      }
    }
  }
  return resultado;
}
