import { useEffect, useMemo, useState } from 'react';
import { listarPrestamosGestion, obtenerPrestamo } from '../api/prestamos.api';
import { Alerta } from '../components/comun/Alerta';
import { Boton } from '../components/comun/Boton';
import { Cargando } from '../components/comun/Cargando';
import { Insignia } from '../components/comun/Insignia';
import { Paginacion } from '../components/comun/Paginacion';
import { FormularioDevolucion } from '../components/devolucion/FormularioDevolucion';
import { ResumenDevolucion } from '../components/devolucion/ResumenDevolucion';
import { useAuth } from '../hooks/useAuth';
import type {
  Paginacion as MetaPaginacion,
  Prestamo,
  PrestamoDetalle,
  ResultadoDevolucion,
} from '../types/api';
import { mensajeDeError } from '../utils/errores';
import { ETIQUETAS_ESTADO_PRESTAMO, TONO_ESTADO_PRESTAMO } from '../utils/estados';
import { formatearFechaHora } from '../utils/fechas';
import { nombreCompleto } from '../utils/roles';

const POR_PAGINA = 10;

type EstadoEnCurso = 'ACTIVO' | 'VENCIDO';

/**
 * Devoluciones (I9.03): préstamos en curso de los laboratorios del Encargado. Al elegir uno se carga
 * con su mora estimada y se registra el estado de cada recurso. El backend vuelve a comprobar el
 * alcance; aquí además se descartan los de laboratorios ajenos como segunda barrera.
 */
export function DevolucionesPage() {
  const { usuario } = useAuth();
  const esAdministrador = usuario?.roles.includes('ADMINISTRADOR') ?? false;
  const idsLaboratorio = useMemo(() => usuario?.laboratorios ?? [], [usuario]);

  const [estado, setEstado] = useState<EstadoEnCurso>('ACTIVO');
  const [pagina, setPagina] = useState(1);
  const [intento, setIntento] = useState(0);
  const [prestamos, setPrestamos] = useState<Prestamo[]>([]);
  const [meta, setMeta] = useState<MetaPaginacion>({ pagina: 1, porPagina: POR_PAGINA, total: 0 });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [seleccionado, setSeleccionado] = useState<number | null>(null);
  const [detalle, setDetalle] = useState<PrestamoDetalle | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoDevolucion | null>(null);

  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setError(null);
    listarPrestamosGestion({ pagina, porPagina: POR_PAGINA, estado })
      .then((respuesta) => {
        if (!cancelado) {
          setPrestamos(respuesta.data);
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
  }, [pagina, estado, intento]);

  // Al elegir un préstamo se vuelve a leer: GET /prestamos/:id trae la mora estimada al momento.
  useEffect(() => {
    if (seleccionado === null) return;
    let cancelado = false;
    setCargandoDetalle(true);
    setErrorDetalle(null);
    setDetalle(null);
    obtenerPrestamo(seleccionado)
      .then((prestamo) => {
        if (!cancelado) setDetalle(prestamo);
      })
      .catch((e: unknown) => {
        if (!cancelado) setErrorDetalle(mensajeDeError(e));
      })
      .finally(() => {
        if (!cancelado) setCargandoDetalle(false);
      });
    return () => {
      cancelado = true;
    };
  }, [seleccionado]);

  if (!usuario) {
    return null;
  }

  const visibles = prestamos.filter(
    (prestamo) =>
      (prestamo.estado === 'ACTIVO' || prestamo.estado === 'VENCIDO') &&
      (esAdministrador || idsLaboratorio.includes(prestamo.laboratorioId)),
  );

  function cambiarEstado(valor: EstadoEnCurso) {
    setPagina(1);
    setEstado(valor);
  }

  function volverALaLista() {
    setSeleccionado(null);
    setDetalle(null);
    setErrorDetalle(null);
    setResultado(null);
    setIntento((n) => n + 1); // el préstamo devuelto ya no debe aparecer
  }

  // --- Vista del resultado de una devolución recién registrada -----------------------------------
  if (resultado) {
    return (
      <section className="space-y-6">
        <h1 className="text-3xl">Devoluciones</h1>
        <ResumenDevolucion resultado={resultado} />
        <Boton onClick={volverALaLista}>Volver a la lista</Boton>
      </section>
    );
  }

  // --- Vista del formulario de un préstamo -------------------------------------------------------
  if (seleccionado !== null) {
    return (
      <section className="space-y-6">
        <h1 className="text-3xl">Devoluciones</h1>
        {cargandoDetalle && <Cargando texto="Cargando el préstamo…" />}
        {errorDetalle && (
          <div className="space-y-3">
            <Alerta tipo="error">{errorDetalle}</Alerta>
            <Boton variante="secundario" onClick={volverALaLista}>
              Volver a la lista
            </Boton>
          </div>
        )}
        {detalle && (
          <FormularioDevolucion
            prestamo={detalle}
            onRegistrada={setResultado}
            onCancelar={volverALaLista}
          />
        )}
      </section>
    );
  }

  // --- Lista de préstamos en curso ---------------------------------------------------------------
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl">Devoluciones</h1>
        <p className="mt-1 text-sm text-silenciado">
          Elige un préstamo en curso para registrar el estado de los recursos que te devuelven.
        </p>
      </div>

      <div className="tarjeta flex max-w-xs flex-col gap-1">
        <label htmlFor="filtro-estado-devolucion" className="text-sm font-medium">
          Préstamos
        </label>
        <select
          id="filtro-estado-devolucion"
          className="campo"
          value={estado}
          onChange={(e) => cambiarEstado(e.target.value as EstadoEnCurso)}
        >
          <option value="ACTIVO">Activos</option>
          <option value="VENCIDO">Vencidos</option>
        </select>
      </div>

      {error && (
        <div className="space-y-3">
          <Alerta tipo="error">{error}</Alerta>
          <Boton variante="secundario" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </Boton>
        </div>
      )}

      {cargando ? (
        <Cargando texto="Cargando préstamos…" />
      ) : error ? null : visibles.length === 0 ? (
        <p className="tarjeta text-center text-silenciado">
          No hay préstamos {estado === 'VENCIDO' ? 'vencidos' : 'activos'} en tus laboratorios.
        </p>
      ) : (
        <ul className="space-y-4">
          {visibles.map((prestamo) => {
            const esPropio = prestamo.solicitanteId === usuario.id;
            const vencido = prestamo.estado === 'VENCIDO';
            return (
              <li key={prestamo.id}>
                <article
                  aria-label={`Préstamo #${prestamo.id}`}
                  className={`tarjeta space-y-3 ${vencido ? 'border-2 border-error' : ''}`}
                >
                  <header className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg">Préstamo #{prestamo.id}</h2>
                      <p className="text-sm text-silenciado">{prestamo.laboratorio.nombre}</p>
                    </div>
                    <Insignia tono={TONO_ESTADO_PRESTAMO[prestamo.estado]}>
                      {ETIQUETAS_ESTADO_PRESTAMO[prestamo.estado]}
                    </Insignia>
                  </header>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                    <dt className="text-silenciado">Solicitante</dt>
                    <dd>{nombreCompleto(prestamo.solicitante)}</dd>
                    <dt className="text-silenciado">Devolución esperada</dt>
                    <dd>{formatearFechaHora(prestamo.fechaDevolucionEsperada)}</dd>
                    <dt className="text-silenciado">Recursos</dt>
                    <dd>{prestamo.detalles.map((d) => d.recurso.nombre).join(', ')}</dd>
                  </dl>
                  {esPropio && (
                    <p className="text-sm text-silenciado">
                      No puedes registrar la devolución de tu propio préstamo.
                    </p>
                  )}
                  <Boton
                    aria-label={`Registrar devolución del préstamo #${prestamo.id}`}
                    disabled={esPropio}
                    onClick={() => setSeleccionado(prestamo.id)}
                  >
                    Registrar devolución
                  </Boton>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {!cargando && !error && meta.total > 0 && <Paginacion meta={meta} onCambiar={setPagina} />}
    </section>
  );
}
