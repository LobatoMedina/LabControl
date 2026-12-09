import { useState, type FormEvent } from 'react';
import type { Categoria, EstadoRecurso, Laboratorio } from '../../types/api';
import { Boton } from '../comun/Boton';

/** Valores del formulario de filtros. Los selectores guardan el id como texto (`''` = todos). */
export interface ValoresFiltroRecurso {
  busqueda: string;
  laboratorioId: string;
  categoriaId: string;
  estado: '' | EstadoRecurso;
}

export const FILTROS_RECURSO_VACIOS: ValoresFiltroRecurso = {
  busqueda: '',
  laboratorioId: '',
  categoriaId: '',
  estado: '',
};

/** Opciones del filtro de estado. "Solo disponibles" es el caso más frecuente, por eso va primero. */
const OPCIONES_ESTADO: { valor: EstadoRecurso; texto: string }[] = [
  { valor: 'DISPONIBLE', texto: 'Solo disponibles' },
  { valor: 'PRESTADO', texto: 'Prestados' },
  { valor: 'EN_REPARACION', texto: 'En reparación' },
  { valor: 'PERDIDO', texto: 'Perdidos' },
];

interface FiltrosRecursoProps {
  laboratorios: Laboratorio[];
  categorias: Categoria[];
  valor: ValoresFiltroRecurso;
  onAplicar: (valor: ValoresFiltroRecurso) => void;
  onLimpiar: () => void;
}

/** Filtros del catálogo (H8.01): búsqueda, laboratorio, categoría y estado. Se aplican con el botón. */
export function FiltrosRecurso({
  laboratorios,
  categorias,
  valor,
  onAplicar,
  onLimpiar,
}: FiltrosRecursoProps) {
  const [borrador, setBorrador] = useState<ValoresFiltroRecurso>(valor);

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    onAplicar(borrador);
  }

  function limpiar() {
    setBorrador(FILTROS_RECURSO_VACIOS);
    onLimpiar();
  }

  return (
    <form
      onSubmit={enviar}
      role="search"
      aria-label="Filtrar recursos"
      className="tarjeta grid gap-4 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="filtro-busqueda-recurso" className="text-sm font-medium">
          Buscar por nombre o código
        </label>
        <input
          id="filtro-busqueda-recurso"
          type="search"
          className="campo"
          value={borrador.busqueda}
          onChange={(e) => setBorrador({ ...borrador, busqueda: e.target.value })}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="filtro-laboratorio" className="text-sm font-medium">
          Laboratorio
        </label>
        <select
          id="filtro-laboratorio"
          className="campo"
          value={borrador.laboratorioId}
          onChange={(e) => setBorrador({ ...borrador, laboratorioId: e.target.value })}
        >
          <option value="">Todos</option>
          {laboratorios.map((laboratorio) => (
            <option key={laboratorio.id} value={laboratorio.id}>
              {laboratorio.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="filtro-categoria" className="text-sm font-medium">
          Categoría
        </label>
        <select
          id="filtro-categoria"
          className="campo"
          value={borrador.categoriaId}
          onChange={(e) => setBorrador({ ...borrador, categoriaId: e.target.value })}
        >
          <option value="">Todas</option>
          {categorias.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="filtro-estado-recurso" className="text-sm font-medium">
          Estado
        </label>
        <select
          id="filtro-estado-recurso"
          className="campo"
          value={borrador.estado}
          onChange={(e) =>
            setBorrador({ ...borrador, estado: e.target.value as ValoresFiltroRecurso['estado'] })
          }
        >
          <option value="">Todos</option>
          {OPCIONES_ESTADO.map((opcion) => (
            <option key={opcion.valor} value={opcion.valor}>
              {opcion.texto}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-end gap-2">
        <Boton type="submit">Aplicar</Boton>
        <Boton variante="secundario" onClick={limpiar}>
          Limpiar
        </Boton>
      </div>
    </form>
  );
}
