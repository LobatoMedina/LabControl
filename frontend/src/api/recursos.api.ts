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
}

export async function listarRecursos(filtros: FiltrosRecursos): Promise<RespuestaLista<Recurso>> {
  const { data } = await clienteApi.get<RespuestaLista<Recurso>>('/recursos', { params: filtros });
  return data;
}

export async function obtenerRecurso(id: number): Promise<Recurso> {
  const { data } = await clienteApi.get<RespuestaDato<Recurso>>(`/recursos/${id}`);
  return data.data;
}
