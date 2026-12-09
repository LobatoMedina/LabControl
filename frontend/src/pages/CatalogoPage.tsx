import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listarLaboratoriosActivos, listarCategoriasActivas } from '../api/catalogos.api';
import { listarRecursos } from '../api/recursos.api';
import { Alerta } from '../components/comun/Alerta';
import { Boton } from '../components/comun/Boton';
import { Cargando } from '../components/comun/Cargando';
import { Paginacion } from '../components/comun/Paginacion';
import {
  FILTROS_RECURSO_VACIOS,
  FiltrosRecurso,
  type ValoresFiltroRecurso,
} from '../components/recurso/FiltrosRecurso';
import { RecursoCard } from '../components/recurso/RecursoCard';
import { useAuth } from '../hooks/useAuth';
import { useSolicitud } from '../hooks/useSolicitud';
import type { Categoria, Laboratorio, Paginacion as MetaPaginacion, Recurso } from '../types/api';
import { mensajeDeError } from '../utils/errores';
import { puedeSolicitar } from '../utils/roles';

const POR_PAGINA = 12;

/** Catálogo de recursos (H8.01). Cualquier usuario autenticado lo consulta; solo ESTUDIANTE y DOCENTE solicitan. */
export function CatalogoPage() {
  const { usuario } = useAuth();
  const solicitud = useSolicitud();
  const solicita = puedeSolicitar(usuario);

  const [filtros, setFiltros] = useState<ValoresFiltroRecurso>(FILTROS_RECURSO_VACIOS);
  const [pagina, setPagina] = useState(1);
  const [intento, setIntento] = useState(0);
  const [recursos, setRecursos] = useState<Recurso[]>([]);
  const [meta, setMeta] = useState<MetaPaginacion>({ pagina: 1, porPagina: POR_PAGINA, total: 0 });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [laboratorios, setLaboratorios] = useState<Laboratorio[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [errorFiltros, setErrorFiltros] = useState(false);

  // Los selectores de laboratorio y categoría se cargan una sola vez.
  useEffect(() => {
    let cancelado = false;
    Promise.all([listarLaboratoriosActivos(), listarCategoriasActivas()])
      .then(([labs, cats]) => {
        if (!cancelado) {
          setLaboratorios(labs);
          setCategorias(cats);
        }
      })
      .catch(() => {
        if (!cancelado) setErrorFiltros(true);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  // La lista se recarga al cambiar de página, de filtros o al pulsar "Reintentar". `cancelado`
  // descarta la respuesta de una petición anterior si el usuario ya cambió de filtros.
  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setError(null);
    listarRecursos({
      pagina,
      porPagina: POR_PAGINA,
      busqueda: filtros.busqueda.trim() || undefined,
      laboratorioId: filtros.laboratorioId ? Number(filtros.laboratorioId) : undefined,
      categoriaId: filtros.categoriaId ? Number(filtros.categoriaId) : undefined,
      estado: filtros.estado || undefined,
    })
      .then((respuesta) => {
        if (!cancelado) {
          setRecursos(respuesta.data);
          setMeta(respuesta.meta);
        }
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [pagina, filtros, intento]);

  function aplicarFiltros(valor: ValoresFiltroRecurso) {
    setPagina(1);
    setFiltros(valor);
  }

  function limpiarFiltros() {
    setPagina(1);
    setFiltros(FILTROS_RECURSO_VACIOS);
  }

  function solicitar(recurso: Recurso) {
    const resultado = solicitud.agregar(recurso);
    setAviso(resultado.ok ? null : resultado.motivo);
  }

  function quitar(id: number) {
    solicitud.quitar(id);
    setAviso(null);
  }

  const elegidos = solicitud.recursos.length;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl">Catálogo de recursos</h1>
        <p className="mt-1 text-sm text-silenciado">
          Consulta los equipos de los laboratorios y su disponibilidad.
          {solicita && ' Elige uno o varios recursos de un mismo laboratorio para pedirlos prestados.'}
        </p>
      </div>

      {errorFiltros && (
        <Alerta tipo="aviso">
          No se pudieron cargar las listas de laboratorios y categorías; los filtros están
          incompletos.
        </Alerta>
      )}

      <FiltrosRecurso
        laboratorios={laboratorios}
        categorias={categorias}
        valor={filtros}
        onAplicar={aplicarFiltros}
        onLimpiar={limpiarFiltros}
      />

      {aviso && <Alerta tipo="aviso">{aviso}</Alerta>}

      {solicita && elegidos > 0 && (
        <aside
          aria-label="Solicitud en curso"
          className="tarjeta flex flex-wrap items-center justify-between gap-4 border-primario"
        >
          <p className="text-sm">
            <strong>
              {elegidos} {elegidos === 1 ? 'recurso' : 'recursos'}
            </strong>{' '}
            en tu solicitud · {solicitud.recursos[0].laboratorio.nombre}
          </p>
          <Link to="/prestamos/solicitar" className="btn-primario">
            Revisar solicitud
          </Link>
        </aside>
      )}

      {error && (
        <div className="space-y-3">
          <Alerta tipo="error">{error}</Alerta>
          <Boton variante="secundario" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </Boton>
        </div>
      )}

      {cargando ? (
        <Cargando texto="Cargando recursos…" />
      ) : error ? null : recursos.length === 0 ? (
        <p className="tarjeta text-center text-silenciado">
          No hay recursos que coincidan con los filtros.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recursos.map((recurso) => (
            <li key={recurso.id}>
              <RecursoCard
                recurso={recurso}
                puedeSolicitar={solicita}
                seleccionado={solicitud.contiene(recurso.id)}
                onSolicitar={solicitar}
                onQuitar={quitar}
              />
            </li>
          ))}
        </ul>
      )}

      {!cargando && !error && meta.total > 0 && <Paginacion meta={meta} onCambiar={setPagina} />}
    </section>
  );
}
