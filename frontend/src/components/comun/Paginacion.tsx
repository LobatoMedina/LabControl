import type { Paginacion as MetaPaginacion } from '../../types/api';
import { Boton } from './Boton';

interface PaginacionProps {
  meta: MetaPaginacion;
  onCambiar: (pagina: number) => void;
}

/** Controles de paginación de las listas (`meta` de la API). */
export function Paginacion({ meta, onCambiar }: PaginacionProps) {
  const totalPaginas = Math.max(1, Math.ceil(meta.total / meta.porPagina));

  return (
    <nav aria-label="Paginación" className="flex items-center justify-between gap-4 pt-4 text-sm">
      <span className="text-silenciado">
        Página {meta.pagina} de {totalPaginas} · {meta.total} resultado
        {meta.total === 1 ? '' : 's'}
      </span>
      <div className="flex gap-2">
        <Boton
          variante="secundario"
          disabled={meta.pagina <= 1}
          onClick={() => onCambiar(meta.pagina - 1)}
        >
          Anterior
        </Boton>
        <Boton
          variante="secundario"
          disabled={meta.pagina >= totalPaginas}
          onClick={() => onCambiar(meta.pagina + 1)}
        >
          Siguiente
        </Boton>
      </div>
    </nav>
  );
}
