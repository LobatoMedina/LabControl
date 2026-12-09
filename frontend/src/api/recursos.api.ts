import type { EstadoRecurso, Recurso, RespuestaDato, RespuestaLista } from '../types/api';
import clienteApi from './axios';

/** Filtros de `GET /api/recursos` (cualquier usuario autenticado puede consultar el catálogo). */
export interface FiltrosRecursos {
  pagina: number;
  porPagina: number;
  laboratorioId?: number;
  categoriaId?: number;
  estado?: EstadoRecurso;
  busqueda?: string;
  /** Incluye los DADO_DE_BAJA, que el backend oculta por defecto (decisión 27). */
  incluirBajas?: boolean;
}

/** Estados con los que se puede dar de alta un recurso (`ESTADOS_RECURSO_ALTA` del backend). */
export type EstadoAltaRecurso = 'DISPONIBLE' | 'EN_REPARACION';

/** Cuerpo de `POST /api/recursos` (`crearRecursoDto`). */
export interface DatosAltaRecurso {
  codigoInterno: string;
  nombre: string;
  descripcion?: string;
  numeroSerie?: string;
  marca?: string;
  modelo?: string;
  imagenUrl?: string;
  estado?: EstadoAltaRecurso;
  laboratorioId: number;
  categoriaId: number;
  /** AAAA-MM-DD, no futura. */
  fechaAdquisicion?: string;
}

/** Cuerpo de `PUT /api/recursos/:id`: parcial; `null` borra un campo opcional. Sin `estado` (decisión 30). */
export interface CambiosRecurso {
  codigoInterno?: string;
  nombre?: string;
  descripcion?: string | null;
  numeroSerie?: string | null;
  marca?: string | null;
  modelo?: string | null;
  imagenUrl?: string | null;
  laboratorioId?: number;
  categoriaId?: number;
  fechaAdquisicion?: string | null;
}

export async function listarRecursos(filtros: FiltrosRecursos): Promise<RespuestaLista<Recurso>> {
  const { data } = await clienteApi.get<RespuestaLista<Recurso>>('/recursos', { params: filtros });
  return data;
}

export async function obtenerRecurso(id: number): Promise<Recurso> {
  const { data } = await clienteApi.get<RespuestaDato<Recurso>>(`/recursos/${id}`);
  return data.data;
}

/** Alta de un recurso (ENCARGADO_LAB de ese laboratorio o ADMINISTRADOR). */
export async function crearRecurso(datos: DatosAltaRecurso): Promise<Recurso> {
  const { data } = await clienteApi.post<RespuestaDato<Recurso>>('/recursos', datos);
  return data.data;
}

/** Edición parcial: solo se envían los campos que cambiaron. */
export async function actualizarRecurso(id: number, cambios: CambiosRecurso): Promise<Recurso> {
  const { data } = await clienteApi.put<RespuestaDato<Recurso>>(`/recursos/${id}`, cambios);
  return data.data;
}

/**
 * Baja lógica con motivo (máx. 255). El backend la bloquea con 409 si el recurso tiene un préstamo
 * activo (`RECURSO_CON_PRESTAMO_ACTIVO`) o una solicitud pendiente (`RECURSO_CON_SOLICITUD_PENDIENTE`).
 */
export async function darDeBajaRecurso(id: number, motivo: string): Promise<Recurso> {
  const { data } = await clienteApi.patch<RespuestaDato<Recurso>>(`/recursos/${id}/baja`, {
    motivo,
  });
  return data.data;
}
