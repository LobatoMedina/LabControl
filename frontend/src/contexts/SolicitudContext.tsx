import { createContext, useCallback, useMemo, useState, type ReactNode } from 'react';
import type { Recurso } from '../types/api';

/** Tope absoluto de recursos por solicitud (MAX_RECURSOS_SOLICITUD del backend). */
export const MAX_RECURSOS_SOLICITUD = 20;

export type ResultadoAgregar = { ok: true } | { ok: false; motivo: string };

export interface SolicitudContextValue {
  /** Recursos elegidos en el catálogo para la solicitud en curso. */
  recursos: Recurso[];
  contiene: (id: number) => boolean;
  /** Añade un recurso. Rechaza los no disponibles y los de otro laboratorio (decisión 3). */
  agregar: (recurso: Recurso) => ResultadoAgregar;
  quitar: (id: number) => void;
  vaciar: () => void;
  /** Sustituye los datos de los recursos elegidos por versiones recientes (p. ej. su estado). */
  actualizar: (frescos: Recurso[]) => void;
}

export const SolicitudContext = createContext<SolicitudContextValue | null>(null);

interface SolicitudProviderProps {
  /** Recursos con los que arranca la solicitud (los tests lo usan para no pasar por el catálogo). */
  inicial?: Recurso[];
  children: ReactNode;
}

/**
 * Guarda en memoria los recursos que el usuario va eligiendo en el catálogo. Vive dentro de las
 * rutas protegidas: al cerrar sesión se desmonta y la selección desaparece.
 */
export function SolicitudProvider({ inicial = [], children }: SolicitudProviderProps) {
  const [recursos, setRecursos] = useState<Recurso[]>(inicial);

  const contiene = useCallback((id: number) => recursos.some((r) => r.id === id), [recursos]);

  const agregar = useCallback(
    (recurso: Recurso): ResultadoAgregar => {
      if (recursos.some((r) => r.id === recurso.id)) {
        return { ok: true };
      }
      if (recurso.estado !== 'DISPONIBLE') {
        return { ok: false, motivo: 'Este recurso no está disponible para préstamo.' };
      }
      const primero = recursos[0];
      if (primero && primero.laboratorioId !== recurso.laboratorioId) {
        return {
          ok: false,
          motivo:
            `Una solicitud solo puede incluir recursos de un mismo laboratorio ` +
            `(ahora: ${primero.laboratorio.nombre}). Envía esa solicitud o quita sus recursos ` +
            `antes de elegir otro laboratorio.`,
        };
      }
      if (recursos.length >= MAX_RECURSOS_SOLICITUD) {
        return {
          ok: false,
          motivo: `Una solicitud admite como máximo ${MAX_RECURSOS_SOLICITUD} recursos.`,
        };
      }
      setRecursos([...recursos, recurso]);
      return { ok: true };
    },
    [recursos],
  );

  const quitar = useCallback((id: number) => {
    setRecursos((actuales) => actuales.filter((r) => r.id !== id));
  }, []);

  const vaciar = useCallback(() => setRecursos([]), []);

  const actualizar = useCallback((frescos: Recurso[]) => {
    setRecursos((actuales) => actuales.map((r) => frescos.find((f) => f.id === r.id) ?? r));
  }, []);

  const valor = useMemo<SolicitudContextValue>(
    () => ({ recursos, contiene, agregar, quitar, vaciar, actualizar }),
    [recursos, contiene, agregar, quitar, vaciar, actualizar],
  );

  return <SolicitudContext.Provider value={valor}>{children}</SolicitudContext.Provider>;
}
