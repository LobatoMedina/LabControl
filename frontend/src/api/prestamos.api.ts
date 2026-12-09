import type { EstadoPrestamo, Prestamo, RespuestaDato, RespuestaLista } from '../types/api';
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

/** "Mis préstamos": `propios=true` limita la lista a los que solicitó el usuario autenticado. */
export async function listarMisPrestamos(
  filtros: FiltrosMisPrestamos,
): Promise<RespuestaLista<Prestamo>> {
  const { data } = await clienteApi.get<RespuestaLista<Prestamo>>('/prestamos', {
    params: { ...filtros, propios: true },
  });
  return data;
}
