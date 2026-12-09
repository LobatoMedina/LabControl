import { useEffect, useId, type ReactNode } from 'react';

interface ModalProps {
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
}

/** Diálogo modal: se cierra con Escape o con el botón de cerrar, y lleva `aria-modal`. */
export function Modal({ titulo, onCerrar, children }: ModalProps) {
  const idTitulo = useId();

  useEffect(() => {
    const alPulsarTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', alPulsarTecla);
    return () => window.removeEventListener('keydown', alPulsarTecla);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-xl bg-superficie p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={idTitulo} className="text-xl">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-md px-2 text-2xl leading-none text-silenciado hover:text-tinta"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
