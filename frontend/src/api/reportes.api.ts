import axios from 'axios';
import type {
  EstadoPrestamo,
  EstadoRecurso,
  ReporteInventario,
  ReportePrestamos,
  ReporteVencidos,
} from '../types/api';
import clienteApi from './axios';

export type TipoReporte = 'inventario' | 'prestamos' | 'vencidos';

/** Filtros de `GET /api/reportes/inventario` (`reporteInventarioDto`). */
export interface FiltrosReporteInventario {
  laboratorioId?: number;
  categoriaId?: number;
  estado?: EstadoRecurso;
  /** Los DADO_DE_BAJA se ocultan salvo con `estado=DADO_DE_BAJA` o `incluirBajas`. */
  incluirBajas?: boolean;
}

/** Filtros de `GET /api/reportes/prestamos`. `desde` y `hasta` son AAAA-MM-DD (fecha de solicitud). */
export interface FiltrosReportePrestamos {
  laboratorioId?: number;
  estado?: EstadoPrestamo;
  desde?: string;
  hasta?: string;
}

/** Filtros de `GET /api/reportes/vencidos`. `desde` y `hasta` filtran la fecha de devolución esperada. */
export interface FiltrosReporteVencidos {
  laboratorioId?: number;
  desde?: string;
  hasta?: string;
}

/** `puntoycoma` es el separador que espera Excel en español. */
export type SeparadorCsv = 'coma' | 'puntoycoma';

export async function obtenerReporteInventario(
  filtros: FiltrosReporteInventario,
): Promise<ReporteInventario> {
  const { data } = await clienteApi.get<ReporteInventario>('/reportes/inventario', { params: filtros });
  return data;
}

export async function obtenerReportePrestamos(
  filtros: FiltrosReportePrestamos,
): Promise<ReportePrestamos> {
  const { data } = await clienteApi.get<ReportePrestamos>('/reportes/prestamos', { params: filtros });
  return data;
}

export async function obtenerReporteVencidos(
  filtros: FiltrosReporteVencidos,
): Promise<ReporteVencidos> {
  const { data } = await clienteApi.get<ReporteVencidos>('/reportes/vencidos', { params: filtros });
  return data;
}

/** Archivo descargado: su contenido y el nombre que propone el servidor. */
export interface ArchivoDescargado {
  contenido: Blob;
  nombre: string;
}

function leerTexto(contenido: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result));
    lector.onerror = () => reject(lector.error);
    lector.readAsText(contenido);
  });
}

/** Nombre de `Content-Disposition: attachment; filename="..."`, o el de respaldo si no viene. */
function nombreDeArchivo(cabecera: unknown, respaldo: string): string {
  if (typeof cabecera === 'string') {
    const coincidencia = /filename="?([^";]+)"?/i.exec(cabecera);
    if (coincidencia) {
      return coincidencia[1];
    }
  }
  return respaldo;
}

/**
 * Descarga un reporte en CSV. Va por Axios (y no con un enlace) porque la ruta exige el JWT.
 * Con `responseType: 'blob'` un error llega como Blob: se reconvierte a JSON para que
 * `mensajeDeError` pueda mostrar el mensaje real del backend.
 */
export async function descargarReporteCsv(
  tipo: TipoReporte,
  filtros: FiltrosReporteInventario | FiltrosReportePrestamos | FiltrosReporteVencidos,
  separador: SeparadorCsv,
): Promise<ArchivoDescargado> {
  try {
    const respuesta = await clienteApi.get<Blob>(`/reportes/${tipo}`, {
      params: { ...filtros, formato: 'csv', separador },
      responseType: 'blob',
    });
    return {
      contenido: respuesta.data,
      nombre: nombreDeArchivo(respuesta.headers['content-disposition'], `unihelp-${tipo}.csv`),
    };
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await leerTexto(error.response.data));
      } catch {
        // No era JSON: se deja el error tal cual y se mostrará el mensaje genérico.
      }
    }
    throw error;
  }
}
