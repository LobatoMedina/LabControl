import type { ReactNode } from 'react';

interface AlertaProps {
  tipo: 'error' | 'exito' | 'aviso';
  children: ReactNode;
}

const ESTILOS: Record<AlertaProps['tipo'], string> = {
  error: 'border-error bg-error/10 text-error',
  exito: 'border-exito bg-exito/10 text-exito',
  aviso: 'border-aviso bg-aviso/10 text-aviso',
};

/** Mensaje de estado. Los errores se anuncian a lectores de pantalla con `role="alert"`. */
export function Alerta({ tipo, children }: AlertaProps) {
  return (
    <div
      role={tipo === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border px-4 py-3 text-sm ${ESTILOS[tipo]}`}
    >
      {children}
    </div>
  );
}
