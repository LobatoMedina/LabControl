import { useId } from 'react';
import type { CondicionDevolucion } from '../../types/api';
import { ETIQUETAS_CONDICION } from '../../utils/estados';

export const CONDICIONES: readonly CondicionDevolucion[] = ['BUENO', 'DANADO', 'PERDIDO'];

interface EstadoRecursoSelectorProps {
  /** Nombre del recurso, para la leyenda del grupo. */
  recurso: string;
  valor: CondicionDevolucion;
  onCambiar: (condicion: CondicionDevolucion) => void;
  disabled?: boolean;
}

/** Selector del estado físico en que vuelve un recurso: bueno, dañado o perdido. */
export function EstadoRecursoSelector({
  recurso,
  valor,
  onCambiar,
  disabled = false,
}: EstadoRecursoSelectorProps) {
  const nombreGrupo = useId();

  return (
    <fieldset disabled={disabled} className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <legend className="mb-1 text-sm font-medium">Estado de {recurso}</legend>
      {CONDICIONES.map((condicion) => (
        <label key={condicion} className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name={nombreGrupo}
            value={condicion}
            checked={valor === condicion}
            onChange={() => onCambiar(condicion)}
          />
          {ETIQUETAS_CONDICION[condicion]}
        </label>
      ))}
    </fieldset>
  );
}
