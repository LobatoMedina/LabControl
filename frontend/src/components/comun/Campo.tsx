import { useId, type InputHTMLAttributes } from 'react';

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
  error?: string;
  ayuda?: string;
}

/** Campo de texto con etiqueta asociada, mensaje de error y ayuda (accesibilidad mínima). */
export function Campo({ etiqueta, error, ayuda, id, ...resto }: CampoProps) {
  const idGenerado = useId();
  const idCampo = id ?? idGenerado;
  const idError = `${idCampo}-error`;
  const idAyuda = `${idCampo}-ayuda`;
  const describedBy = [error ? idError : null, ayuda ? idAyuda : null].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={idCampo} className="text-sm font-medium text-tinta">
        {etiqueta}
      </label>
      <input
        id={idCampo}
        className={`campo ${error ? 'border-error' : ''}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        {...resto}
      />
      {ayuda && (
        <p id={idAyuda} className="text-xs text-silenciado">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={idError} className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}
