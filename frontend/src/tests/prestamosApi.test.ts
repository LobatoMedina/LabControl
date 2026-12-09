import type { AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import clienteApi from '../api/axios';
import { listarCategoriasActivas, listarLaboratoriosActivos } from '../api/catalogos.api';
import { crearPrestamo, listarMisPrestamos } from '../api/prestamos.api';
import { listarRecursos, obtenerRecurso } from '../api/recursos.api';
import { armarPrestamo, crearCategoria, crearLaboratorio, crearRecurso } from './fabricas';

vi.mock('../api/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

/** Respuesta de Axios mínima: las funciones de la API solo leen `data`. */
function respuestaAxios(data: unknown): AxiosResponse {
  return { data } as AxiosResponse;
}

describe('capa de API de catálogo y préstamos', () => {
  beforeEach(() => {
    vi.mocked(clienteApi.get).mockReset();
    vi.mocked(clienteApi.post).mockReset();
  });

  it('"mis préstamos" pide siempre propios=true, para ver solo los del usuario autenticado', async () => {
    const cuerpo = { data: [armarPrestamo()], meta: { pagina: 1, porPagina: 10, total: 1 } };
    vi.mocked(clienteApi.get).mockResolvedValue(respuestaAxios(cuerpo));

    const resultado = await listarMisPrestamos({ pagina: 1, porPagina: 10, estado: 'ACTIVO' });

    expect(clienteApi.get).toHaveBeenCalledWith('/prestamos', {
      params: { pagina: 1, porPagina: 10, estado: 'ACTIVO', propios: true },
    });
    expect(resultado).toEqual(cuerpo);
  });

  it('crear un préstamo envía el cuerpo tal cual y devuelve el préstamo creado', async () => {
    const creado = armarPrestamo({ id: 9 });
    vi.mocked(clienteApi.post).mockResolvedValue(respuestaAxios({ data: creado }));
    const datos = { recursos: [1, 2], fechaDevolucionEsperada: '2031-03-10T15:00:00.000Z' };

    const resultado = await crearPrestamo(datos);

    expect(clienteApi.post).toHaveBeenCalledWith('/prestamos', datos);
    expect(resultado).toBe(creado);
  });

  it('el catálogo pasa los filtros como parámetros de consulta', async () => {
    const cuerpo = { data: [crearRecurso()], meta: { pagina: 1, porPagina: 12, total: 1 } };
    vi.mocked(clienteApi.get).mockResolvedValue(respuestaAxios(cuerpo));
    const filtros = { pagina: 1, porPagina: 12, laboratorioId: 2, estado: 'DISPONIBLE' as const };

    await listarRecursos(filtros);

    expect(clienteApi.get).toHaveBeenCalledWith('/recursos', { params: filtros });
  });

  it('obtener un recurso desenvuelve { data }', async () => {
    const recurso = crearRecurso({ id: 4 });
    vi.mocked(clienteApi.get).mockResolvedValue(respuestaAxios({ data: recurso }));

    expect(await obtenerRecurso(4)).toBe(recurso);
    expect(clienteApi.get).toHaveBeenCalledWith('/recursos/4');
  });

  it('los filtros del catálogo piden solo laboratorios y categorías activos', async () => {
    vi.mocked(clienteApi.get)
      .mockResolvedValueOnce(respuestaAxios({ data: [crearLaboratorio()] }))
      .mockResolvedValueOnce(respuestaAxios({ data: [crearCategoria()] }));

    const laboratorios = await listarLaboratoriosActivos();
    const categorias = await listarCategoriasActivas();

    expect(clienteApi.get).toHaveBeenNthCalledWith(1, '/laboratorios', {
      params: { activo: true, porPagina: 100 },
    });
    expect(clienteApi.get).toHaveBeenNthCalledWith(2, '/categorias', {
      params: { activo: true, porPagina: 100 },
    });
    expect(laboratorios).toHaveLength(1);
    expect(categorias).toHaveLength(1);
  });
});
