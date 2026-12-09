import { useContext } from 'react';
import { SolicitudContext, type SolicitudContextValue } from '../contexts/SolicitudContext';

export function useSolicitud(): SolicitudContextValue {
  const contexto = useContext(SolicitudContext);
  if (!contexto) {
    throw new Error('useSolicitud debe usarse dentro de <SolicitudProvider>.');
  }
  return contexto;
}
