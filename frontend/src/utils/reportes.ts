import type {
  FiltrosReporteInventario,
  FiltrosReportePrestamos,
  FiltrosReporteVencidos,
  TipoReporte,
} from '../api/reportes.api';
import type { EstadoPrestamo, EstadoRecurso } from '../types/api';

/** Valores del formulario de filtros de reportes. Todo es texto, salvo la casilla de bajas. */
export interface ValoresFiltroReporte {
  laboratorioId: string;
  estado: string;
  /** AAAA-MM-DD */
  desde: string;
  /** AAAA-MM-DD, inclusivo */
  hasta: string;
  incluirBajas: boolean;
}

export const FILTROS_REPORTE_VACIOS: ValoresFiltroReporte = {
  laboratorioId: '',
  estado: '',
  desde: '',
  hasta: '',
  incluirBajas: false,
};

export const ETIQUETAS_TIPO_REPORTE: Record<TipoReporte, string> = {
  inventario: 'Inventario',
  prestamos: 'Préstamos',
  vencidos: 'Vencidos y morosos',
};

/** Mensaje de error si el rango de fechas es incoherente (el backend responde 400 igualmente). */
export function validarRangoFechas(desde: string, hasta: string): string | null {
  if (desde && hasta && desde > hasta) {
    return 'La fecha inicial no puede ser posterior a la final.';
  }
  return null;
}

/** Convierte los valores del formulario en los filtros que acepta cada reporte. */
export function filtrosDeReporte(
  tipo: TipoReporte,
  valor: ValoresFiltroReporte,
): FiltrosReporteInventario | FiltrosReportePrestamos | FiltrosReporteVencidos {
  const laboratorioId = valor.laboratorioId ? Number(valor.laboratorioId) : undefined;
  if (tipo === 'inventario') {
    return {
      laboratorioId,
      estado: (valor.estado || undefined) as EstadoRecurso | undefined,
      incluirBajas: valor.incluirBajas || undefined,
    };
  }
  const desde = valor.desde || undefined;
  const hasta = valor.hasta || undefined;
  if (tipo === 'prestamos') {
    return {
      laboratorioId,
      estado: (valor.estado || undefined) as EstadoPrestamo | undefined,
      desde,
      hasta,
    };
  }
  return { laboratorioId, desde, hasta };
}
