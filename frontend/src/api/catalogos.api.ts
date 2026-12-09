import type { Categoria, Laboratorio, RespuestaLista } from '../types/api';
import clienteApi from './axios';

/** Máximo que admite la API por página (`paginacionDto`). Basta para los selectores de filtros. */
const MAXIMO_POR_PAGINA = 100;

/** Categorías activas, para el filtro del catálogo. */
export async function listarCategoriasActivas(): Promise<Categoria[]> {
  const { data } = await clienteApi.get<RespuestaLista<Categoria>>('/categorias', {
    params: { activo: true, porPagina: MAXIMO_POR_PAGINA },
  });
  return data.data;
}

/** Laboratorios activos, para el filtro del catálogo. */
export async function listarLaboratoriosActivos(): Promise<Laboratorio[]> {
  const { data } = await clienteApi.get<RespuestaLista<Laboratorio>>('/laboratorios', {
    params: { activo: true, porPagina: MAXIMO_POR_PAGINA },
  });
  return data.data;
}
