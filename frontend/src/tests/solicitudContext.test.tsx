import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import {
  MAX_RECURSOS_SOLICITUD,
  SolicitudProvider,
  type ResultadoAgregar,
} from '../contexts/SolicitudContext';
import { useSolicitud } from '../hooks/useSolicitud';
import { crearRecurso } from './fabricas';

function envoltorio({ children }: { children: ReactNode }) {
  return <SolicitudProvider>{children}</SolicitudProvider>;
}

const electronica = { id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' };

describe('SolicitudContext', () => {
  it('agrega recursos disponibles del mismo laboratorio, sin duplicarlos', () => {
    const { result } = renderHook(() => useSolicitud(), { wrapper: envoltorio });

    act(() => {
      result.current.agregar(crearRecurso({ id: 1 }));
    });
    act(() => {
      result.current.agregar(crearRecurso({ id: 2 }));
    });
    act(() => {
      result.current.agregar(crearRecurso({ id: 2 }));
    });

    expect(result.current.recursos.map((r) => r.id)).toEqual([1, 2]);
    expect(result.current.contiene(1)).toBe(true);
    expect(result.current.contiene(3)).toBe(false);
  });

  it('rechaza un recurso de otro laboratorio y explica el motivo', () => {
    const { result } = renderHook(() => useSolicitud(), { wrapper: envoltorio });
    act(() => {
      result.current.agregar(crearRecurso({ id: 1 }));
    });

    const resultados: ResultadoAgregar[] = [];
    act(() => {
      resultados.push(
        result.current.agregar(crearRecurso({ id: 2, laboratorioId: 2, laboratorio: electronica })),
      );
    });

    expect(resultados[0]).toMatchObject({
      ok: false,
      motivo: expect.stringContaining('mismo laboratorio'),
    });
    expect(result.current.recursos).toHaveLength(1);
  });

  it('rechaza un recurso que no está disponible', () => {
    const { result } = renderHook(() => useSolicitud(), { wrapper: envoltorio });

    const resultados: ResultadoAgregar[] = [];
    act(() => {
      resultados.push(result.current.agregar(crearRecurso({ id: 1, estado: 'EN_REPARACION' })));
    });

    expect(resultados[0]).toMatchObject({ ok: false });
    expect(result.current.recursos).toHaveLength(0);
  });

  it('no admite más de MAX_RECURSOS_SOLICITUD recursos', () => {
    const { result } = renderHook(() => useSolicitud(), { wrapper: envoltorio });
    for (let id = 1; id <= MAX_RECURSOS_SOLICITUD; id += 1) {
      act(() => {
        result.current.agregar(crearRecurso({ id }));
      });
    }

    const resultados: ResultadoAgregar[] = [];
    act(() => {
      resultados.push(result.current.agregar(crearRecurso({ id: 999 })));
    });

    expect(resultados[0]).toMatchObject({ ok: false });
    expect(result.current.recursos).toHaveLength(MAX_RECURSOS_SOLICITUD);
  });

  it('quitar, vaciar y actualizar modifican la selección', () => {
    const { result } = renderHook(() => useSolicitud(), { wrapper: envoltorio });
    act(() => {
      result.current.agregar(crearRecurso({ id: 1 }));
    });
    act(() => {
      result.current.agregar(crearRecurso({ id: 2 }));
    });

    act(() => {
      result.current.actualizar([crearRecurso({ id: 2, estado: 'PRESTADO' })]);
    });
    expect(result.current.recursos.find((r) => r.id === 2)?.estado).toBe('PRESTADO');
    expect(result.current.recursos.find((r) => r.id === 1)?.estado).toBe('DISPONIBLE');

    act(() => {
      result.current.quitar(1);
    });
    expect(result.current.recursos.map((r) => r.id)).toEqual([2]);

    act(() => {
      result.current.vaciar();
    });
    expect(result.current.recursos).toEqual([]);
  });

  it('useSolicitud falla con un mensaje claro fuera del proveedor', () => {
    expect(() => renderHook(() => useSolicitud())).toThrow(/SolicitudProvider/);
  });
});
