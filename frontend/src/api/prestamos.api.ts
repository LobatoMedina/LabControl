import type {
  CondicionDevolucion,
  EstadoPrestamo,
  Prestamo,
  PrestamoDetalle,
  RespuestaDato,
  RespuestaLista,
  ResultadoDevolucion,
} from '../types/api';
import type { RolSolicitante } from '../utils/roles';
import clienteApi from './axios';

/** Cuerpo de `POST /api/prestamos` (solo ESTUDIANTE o DOCENTE). */
export interface DatosSolicitudPrestamo {
  recursos: number[];
  /** ISO 8601 con zona horaria (el backend rechaza fechas sin zona). */
  fechaDevolucionEsperada: string;
  proposito?: string;
  /** Solo si el usuario es Estudiante y Docente a la vez (decisión 35). */
  rolSolicitante?: RolSolicitante;
}

export interface FiltrosMisPrestamos {
  pagina: number;
  porPagina: number;
  estado?: EstadoPrestamo;
}

export async function crearPrestamo(datos: DatosSolicitudPrestamo): Promise<Prestamo> {
  const { data } = await clienteApi.post<RespuestaDato<Prestamo>>('/prestamos', datos);
  return data.data;
}

export interface FiltrosGestionPrestamos {
  pagina: number;
  porPagina: number;
  estado?: EstadoPrestamo;
  /** Sin él, el backend devuelve los de todos los laboratorios que el usuario puede gestionar. */
  laboratorioId?: number;
}

/** Un elemento de la devolución: el estado en que vuelve cada recurso (decisión 40). */
export interface DetalleDevolucionEnvio {
  recursoId: number;
  condicion: CondicionDevolucion;
  /** Obligatoria si la condición es DANADO o PERDIDO. */
  observaciones?: string;
}

export interface DatosDevolucion {
  detalles: DetalleDevolucionEnvio[];
  observaciones?: string;
}

/**
 * Bandeja del Encargado (I9.01, I9.03): préstamos de los laboratorios que gestiona. A diferencia de
 * `listarMisPrestamos`, no envía `propios`. El backend limita la lista según el JWT.
 */
export async function listarPrestamosGestion(
  filtros: FiltrosGestionPrestamos,
): Promise<RespuestaLista<Prestamo>> {
  const { data } = await clienteApi.get<RespuestaLista<Prestamo>>('/prestamos', { params: filtros });
  return data;
}

/** Un préstamo con su mora estimada (días de retraso e importe al momento de la consulta). */
export async function obtenerPrestamo(id: number): Promise<PrestamoDetalle> {
  const { data } = await clienteApi.get<RespuestaDato<PrestamoDetalle>>(`/prestamos/${id}`);
  return data.data;
}

/** PENDIENTE → ACTIVO; los recursos pasan a PRESTADO (decisión 39). */
export async function aprobarPrestamo(id: number): Promise<Prestamo> {
  const { data } = await clienteApi.put<RespuestaDato<Prestamo>>(`/prestamos/${id}/aprobar`, {});
  return data.data;
}

/** PENDIENTE → RECHAZADO. El motivo es obligatorio (máx. 500 caracteres). */
export async function rechazarPrestamo(id: number, motivo: string): Promise<Prestamo> {
  const { data } = await clienteApi.put<RespuestaDato<Prestamo>>(`/prestamos/${id}/rechazar`, {
    motivo,
  });
  return data.data;
}

/** Devolución total: calcula la mora, actualiza los recursos y abre incidencias si hay daños. */
export async function registrarDevolucion(
  id: number,
  datos: DatosDevolucion,
): Promise<ResultadoDevolucion> {
  const { data } = await clienteApi.post<RespuestaDato<ResultadoDevolucion>>(
    `/prestamos/${id}/devolucion`,
    datos,
  );
  return data.data;
}

/** "Mis préstamos": `propios=true` limita la lista a los que solicitó el usuario autenticado. */
export async function listarMisPrestamos(
  filtros: FiltrosMisPrestamos,
): Promise<RespuestaLista<Prestamo>> {
  const { data } = await clienteApi.get<RespuestaLista<Prestamo>>('/prestamos', {
    params: { ...filtros, propios: true },
  });
  return data;
}
