import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { listarCategoriasActivas, listarLaboratoriosActivos } from '../api/catalogos.api';
import { darDeBajaRecurso, listarRecursos } from '../api/recursos.api';
import { Alerta } from '../components/comun/Alerta';
import { Boton } from '../components/comun/Boton';
import { Cargando } from '../components/comun/Cargando';
import { Modal } from '../components/comun/Modal';
import { Paginacion } from '../components/comun/Paginacion';
import { ListaRecursosLab } from '../components/recurso/ListaRecursosLab';
import { ModalBajaRecurso } from '../components/recurso/ModalBajaRecurso';
import { RecursoForm } from '../components/recurso/RecursoForm';
import { useAuth } from '../hooks/useAuth';
import type {
  Categoria,
  EstadoRecurso,
  Laboratorio,
  Paginacion as MetaPaginacion,
  Recurso,
} from '../types/api';
import { mensajeDeError } from '../utils/errores';
import { ETIQUETAS_ESTADO_RECURSO } from '../utils/estados';

const POR_PAGINA = 10;

interface FiltrosInventario {
  busqueda: string;
  laboratorioId: string;
  estado: '' | EstadoRecurso;
  incluirBajas: boolean;
}

/** Qué diálogo de formulario está abierto: alta, o edición de un recurso concreto. */
type Formulario = { modo: 'alta' } | { modo: 'edicion'; recurso: Recurso };

/**
 * Inventario del laboratorio (J10.01): el Encargado da de alta, edita y da de baja los recursos de
 * sus laboratorios. El ADMINISTRADOR gestiona los de todos. El backend vuelve a comprobar el alcance
 * en cada escritura (403 `LABORATORIO_FUERA_DE_ALCANCE`); aquí solo se ofrecen sus laboratorios.
 */
export function RecursosLabPage() {
  const { usuario } = useAuth();
  const esAdministrador = usuario?.roles.includes('ADMINISTRADOR') ?? false;
  const idsLaboratorio = useMemo(() => usuario?.laboratorios ?? [], [usuario]);
  const sinLaboratorios = !esAdministrador && idsLaboratorio.length === 0;

  const [laboratorios, setLaboratorios] = useState<Laboratorio[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [errorCatalogos, setErrorCatalogos] = useState(false);

  // `GET /api/recursos` no limita por laboratorio al Encargado (el catálogo es público): su filtro
  // nunca puede quedar en "todos", así que arranca en su primer laboratorio.
  const inicial: FiltrosInventario = {
    busqueda: '',
    laboratorioId: esAdministrador ? '' : String(idsLaboratorio[0] ?? ''),
    estado: '',
    incluirBajas: false,
  };
  const [aplicados, setAplicados] = useState<FiltrosInventario>(inicial);
  const [borrador, setBorrador] = useState<FiltrosInventario>(inicial);
  const [pagina, setPagina] = useState(1);
  const [intento, setIntento] = useState(0);
  const [recursos, setRecursos] = useState<Recurso[]>([]);
  const [meta, setMeta] = useState<MetaPaginacion>({ pagina: 1, porPagina: POR_PAGINA, total: 0 });
  const [cargando, setCargando] = useState(!sinLaboratorios);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [paraBaja, setParaBaja] = useState<Recurso | null>(null);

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
        if (!cancelado) setErrorCatalogos(true);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    if (sinLaboratorios) return;
    let cancelado = false;
    setCargando(true);
    setError(null);
    listarRecursos({
      pagina,
      porPagina: POR_PAGINA,
      busqueda: aplicados.busqueda.trim() || undefined,
      laboratorioId: aplicados.laboratorioId ? Number(aplicados.laboratorioId) : undefined,
      estado: aplicados.estado || undefined,
      incluirBajas: aplicados.incluirBajas || undefined,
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
  }, [pagina, aplicados, intento, sinLaboratorios]);

  if (!usuario) {
    return null;
  }

  const gestionados = laboratorios.filter(
    (laboratorio) => esAdministrador || idsLaboratorio.includes(laboratorio.id),
  );
  // Segunda barrera: nunca se listan recursos de laboratorios ajenos (el ADMINISTRADOR ve todos).
  const visibles = recursos.filter(
    (recurso) => esAdministrador || idsLaboratorio.includes(recurso.laboratorioId),
  );

  function aplicarFiltros(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setPagina(1);
    setAplicados(borrador);
  }

  function limpiarFiltros() {
    setPagina(1);
    setBorrador(inicial);
    setAplicados(inicial);
  }

  function alGuardar(recurso: Recurso) {
    const alta = formulario?.modo === 'alta';
    setFormulario(null);
    setAviso(alta ? `Recurso «${recurso.nombre}» creado.` : `Recurso «${recurso.nombre}» actualizado.`);
    setIntento((n) => n + 1);
  }

  async function confirmarBaja(recurso: Recurso, motivo: string) {
    await darDeBajaRecurso(recurso.id, motivo);
    setParaBaja(null);
    setAviso(`Recurso «${recurso.nombre}» dado de baja.`);
    setIntento((n) => n + 1);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-3xl">Inventario del laboratorio</h1>
          <p className="mt-1 text-sm text-silenciado">
            Da de alta, edita y da de baja los recursos de {esAdministrador ? 'los laboratorios' : 'tus laboratorios'}.
          </p>
        </div>
        <Boton
          disabled={sinLaboratorios || gestionados.length === 0}
          onClick={() => {
            setAviso(null);
            setFormulario({ modo: 'alta' });
          }}
        >
          Nuevo recurso
        </Boton>
      </div>

      {sinLaboratorios && (
        <Alerta tipo="aviso">
          No tienes laboratorios asignados. Pide al administrador que te asigne uno para gestionar su inventario.
        </Alerta>
      )}
      {errorCatalogos && (
        <Alerta tipo="aviso">
          No se pudieron cargar los laboratorios y las categorías; el formulario y los filtros están incompletos.
        </Alerta>
      )}
      {aviso && <Alerta tipo="exito">{aviso}</Alerta>}

      {!sinLaboratorios && (
        <form
          onSubmit={aplicarFiltros}
          role="search"
          aria-label="Filtrar el inventario"
          className="tarjeta grid gap-4 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="inventario-busqueda" className="text-sm font-medium">
              Buscar por nombre o código
            </label>
            <input
              id="inventario-busqueda"
              type="search"
              className="campo"
              value={borrador.busqueda}
              onChange={(e) => setBorrador({ ...borrador, busqueda: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="inventario-laboratorio" className="text-sm font-medium">
              Laboratorio
            </label>
            <select
              id="inventario-laboratorio"
              className="campo"
              value={borrador.laboratorioId}
              onChange={(e) => setBorrador({ ...borrador, laboratorioId: e.target.value })}
            >
              {esAdministrador && <option value="">Todos</option>}
              {gestionados.map((laboratorio) => (
                <option key={laboratorio.id} value={laboratorio.id}>
                  {laboratorio.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="inventario-estado" className="text-sm font-medium">
              Estado
            </label>
            <select
              id="inventario-estado"
              className="campo"
              value={borrador.estado}
              onChange={(e) => setBorrador({ ...borrador, estado: e.target.value as '' | EstadoRecurso })}
            >
              <option value="">Todos</option>
              {(Object.keys(ETIQUETAS_ESTADO_RECURSO) as EstadoRecurso[]).map((estado) => (
                <option key={estado} value={estado}>
                  {ETIQUETAS_ESTADO_RECURSO[estado]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Boton type="submit">Aplicar</Boton>
            <Boton variante="secundario" onClick={limpiarFiltros}>
              Limpiar
            </Boton>
          </div>
          <label className="flex items-center gap-2 text-sm md:col-span-2 lg:col-span-4">
            <input
              type="checkbox"
              checked={borrador.incluirBajas}
              onChange={(e) => setBorrador({ ...borrador, incluirBajas: e.target.checked })}
            />
            Mostrar también los recursos dados de baja
          </label>
        </form>
      )}

      {error && (
        <div className="space-y-3">
          <Alerta tipo="error">{error}</Alerta>
          <Boton variante="secundario" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </Boton>
        </div>
      )}

      {sinLaboratorios ? null : cargando ? (
        <Cargando texto="Cargando el inventario…" />
      ) : error ? null : visibles.length === 0 ? (
        <p className="tarjeta text-center text-silenciado">No hay recursos que coincidan con los filtros.</p>
      ) : (
        <ListaRecursosLab
          recursos={visibles}
          onEditar={(recurso) => {
            setAviso(null);
            setFormulario({ modo: 'edicion', recurso });
          }}
          onDarDeBaja={(recurso) => {
            setAviso(null);
            setParaBaja(recurso);
          }}
        />
      )}

      {!cargando && !error && !sinLaboratorios && meta.total > 0 && (
        <Paginacion meta={meta} onCambiar={setPagina} />
      )}

      {formulario && (
        <Modal
          titulo={formulario.modo === 'alta' ? 'Nuevo recurso' : `Editar ${formulario.recurso.nombre}`}
          onCerrar={() => setFormulario(null)}
        >
          <RecursoForm
            recurso={formulario.modo === 'edicion' ? formulario.recurso : undefined}
            laboratorios={gestionados}
            categorias={categorias}
            onGuardado={alGuardar}
            onCancelar={() => setFormulario(null)}
          />
        </Modal>
      )}

      {paraBaja && (
        <ModalBajaRecurso
          recurso={paraBaja}
          onConfirmar={(motivo) => confirmarBaja(paraBaja, motivo)}
          onCerrar={() => setParaBaja(null)}
        />
      )}
    </section>
  );
}
