/** Estado de carga de una vista. */
export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-12 text-silenciado">
      <span
        aria-hidden="true"
        className="h-5 w-5 animate-spin rounded-full border-2 border-borde border-t-primario"
      />
      <span>{texto}</span>
    </div>
  );
}
