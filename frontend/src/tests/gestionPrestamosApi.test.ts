import type { AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import clienteApi from '../api/axios';
import {
  aprobarPrestamo,
  listarPrestamosGestion,
  obtenerPrestamo,
  rechazarPrestamo,
  registrarDevolucion,
} from '../api/prestamos.api';
import { armarPrestamo } from './fabricas';

vi.mock('../api/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

/** Respuesta de Axios mínima: las funciones de la API solo leen `data`. */
function respuestaAxios(data: unknown): AxiosResponse {
  return { data } as AxiosResponse;
}

describe('capa de API de gestión de préstamos (Encargado)', () => {
  beforeEach(() => {
    vi.mocked(clienteApi.get).mockReset();
    vi.mocked(clienteApi.post).mockReset();
    vi.mocked(clienteApi.put).mockReset();
  });

  it('la bandeja pide los préstamos con sus filtros y sin "propios"', async () => {
    const cuerpo = { data: [armarPrestamo()], meta: { pagina: 1, porPagina: 10, total: 1 } };
    vi.mocked(clienteApi.get).mockResolvedValue(respuestaAxios(cuerpo));

    const resultado = await listarPrestamosGestion({
      pagina: 1,
      porPagina: 10,
      estado: 'PENDIENTE',
      laboratorioId: 2,
    });

    expect(clienteApi.get).toHaveBeenCalledWith('/prestamos', {
      params: { pagina: 1, porPagina: 10, estado: 'PENDIENTE', laboratorioId: 2 },
    });
    expect(resultado).toEqual(cuerpo);
  });

  it('obtener un préstamo devuelve también la mora estimada', async () => {
    const detalle = {
      ...armarPrestamo({ id: 7, estado: 'VENCIDO' }),
      moraEstimada: { diasRetraso: 3, diasCobrables: 2, montoPorDia: 5, montoTotal: 10 },
    };
    vi.mocked(clienteApi.get).mockResolvedValue(respuestaAxios({ data: detalle }));

    const resultado = await obtenerPrestamo(7);

    expect(clienteApi.get).toHaveBeenCalledWith('/prestamos/7');
    expect(resultado.moraEstimada?.montoTotal).toBe(10);
  });

  it('aprobar usa PUT /prestamos/:id/aprobar y devuelve el préstamo activo', async () => {
    const activo = armarPrestamo({ id: 4, estado: 'ACTIVO' });
    vi.mocked(clienteApi.put).mockResolvedValue(respuestaAxios({ data: activo }));

    const resultado = await aprobarPrestamo(4);

    expect(clienteApi.put).toHaveBeenCalledWith('/prestamos/4/aprobar', {});
    expect(resultado.estado).toBe('ACTIVO');
  });

  it('rechazar usa PUT /prestamos/:id/rechazar con el motivo', async () => {
    const rechazado = armarPrestamo({ id: 4, estado: 'RECHAZADO', motivoRechazo: 'Sin stock' });
    vi.mocked(clienteApi.put).mockResolvedValue(respuestaAxios({ data: rechazado }));

    const resultado = await rechazarPrestamo(4, 'Sin stock');

    expect(clienteApi.put).toHaveBeenCalledWith('/prestamos/4/rechazar', { motivo: 'Sin stock' });
    expect(resultado.motivoRechazo).toBe('Sin stock');
  });

  it('registrar la devolución usa POST /prestamos/:id/devolucion y devuelve el resultado', async () => {
    const cuerpoResultado = {
      prestamo: armarPrestamo({ id: 4, estado: 'COMPLETADO' }),
      retraso: { diasRetraso: 0, diasCobrables: 0, montoPorDia: 5, montoTotal: 0 },
      mora: null,
      incidencias: [],
    };
    vi.mocked(clienteApi.post).mockResolvedValue(respuestaAxios({ data: cuerpoResultado }));
    const datos = { detalles: [{ recursoId: 1, condicion: 'BUENO' as const }] };

    const resultado = await registrarDevolucion(4, datos);

    expect(clienteApi.post).toHaveBeenCalledWith('/prestamos/4/devolucion', datos);
    expect(resultado.prestamo.estado).toBe('COMPLETADO');
    expect(resultado.mora).toBeNull();
  });
});
