import type { ReactNode } from 'react';
import type { TonoInsignia } from '../../utils/estados';

interface InsigniaProps {
  tono?: TonoInsignia;
  children: ReactNode;
}

const ESTILOS: Record<TonoInsignia, string> = {
  neutro: 'border-borde bg-papel text-tinta',
  exito: 'border-exito bg-exito/10 text-exito',
  aviso: 'border-aviso bg-aviso/10 text-aviso',
  error: 'border-error bg-error/10 text-error',
  primario: 'border-primario bg-primario/10 text-primario',
};

/** Etiqueta de estado. El color refuerza el texto, nunca lo sustituye. */
export function Insignia({ tono = 'neutro', children }: InsigniaProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ESTILOS[tono]}`}
    >
      {children}
    </span>
  );
}
