import { useEffect, useMemo, useState } from 'react';
import { listarLaboratoriosActivos } from '../api/catalogos.api';
import { listarPrestamosGestion } from '../api/prestamos.api';
import { Alerta } from '../components/comun/Alerta';
import { Boton } from '../components/comun/Boton';
import { Cargando } from '../components/comun/Cargando';
import { Paginacion } from '../components/comun/Paginacion';
import { SolicitudRow } from '../components/prestamo/SolicitudRow';
import { useAuth } from '../hooks/useAuth';
import type { Laboratorio, Paginacion as MetaPaginacion, Prestamo } from '../types/api';
import { mensajeDeError } from '../utils/errores';

const POR_PAGINA = 10;

/**
 * Bandeja de solicitudes pendientes (I9.01, I9.02). Muestra las de los laboratorios del Encargado y
 * permite aprobarlas o rechazarlas. El backend ya limita la lista según el JWT; aquí además se
 * descartan las de laboratorios ajenos como segunda barrera (el ADMINISTRADOR ve todos).
 */
export function SolicitudesPendientesPage() {
  const { usuario } = useAuth();
  const esAdministrador = usuario?.roles.includes('ADMINISTRADOR') ?? false;
  const idsLaboratorio = useMemo(() => usuario?.laboratorios ?? [], [usuario]);

  const [laboratorios, setLaboratorios] = useState<Laboratorio[]>([]);
  const [laboratorioId, setLaboratorioId] = useState('');
  const [pagina, setPagina] = useState(1);
  const [intento, setIntento] = useState(0);
  const [prestamos, setPrestamos] = useState<Prestamo[]>([]);
  const [meta, setMeta] = useState<MetaPaginacion>({ pagina: 1, porPagina: POR_PAGINA, total: 0 });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Los laboratorios solo alimentan el selector: si fallan, la bandeja sigue funcionando.
  useEffect(() => {
    let cancelado = false;
    listarLaboratoriosActivos()
      .then((lista) => {
        if (!cancelado) setLaboratorios(lista);
      })
      .catch(() => {
        if (!cancelado) setLaboratorios([]);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  // `cancelado` descarta la respuesta de una petición anterior si el usuario ya cambió el filtro.
  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setError(null);
    listarPrestamosGestion({
      pagina,
      porPagina: POR_PAGINA,
      estado: 'PENDIENTE',
      laboratorioId: laboratorioId ? Number(laboratorioId) : undefined,
    })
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
  }, [pagina, laboratorioId, intento]);

  if (!usuario) {
    return null;
  }

  const laboratoriosGestionados = laboratorios.filter(
    (laboratorio) => esAdministrador || idsLaboratorio.includes(laboratorio.id),
  );
  const visibles = prestamos.filter(
    (prestamo) =>
      prestamo.estado === 'PENDIENTE' &&
      (esAdministrador || idsLaboratorio.includes(prestamo.laboratorioId)),
  );

  function cambiarLaboratorio(valor: string) {
    setPagina(1);
    setLaboratorioId(valor);
  }

  function alResolver(prestamo: Prestamo, accion: 'aprobado' | 'rechazado') {
    setAviso(
      accion === 'aprobado'
        ? `Solicitud #${prestamo.id} aprobada: el préstamo está activo y los recursos pasaron a «Prestado».`
        : `Solicitud #${prestamo.id} rechazada. El solicitante verá el motivo.`,
    );
    const restantes = prestamos.filter(({ id }) => id !== prestamo.id);
    setPrestamos(restantes);
    setMeta((actual) => ({ ...actual, total: Math.max(0, actual.total - 1) }));
    // Si la página quedó vacía pero hay más solicitudes, se vuelve a consultar.
    if (restantes.length === 0 && meta.total - 1 > 0) {
      if (pagina > 1) setPagina(pagina - 1);
      else setIntento((n) => n + 1);
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl">Solicitudes pendientes</h1>
        <p className="mt-1 text-sm text-silenciado">
          Revisa las solicitudes de préstamo de tus laboratorios y decide si las apruebas.
        </p>
      </div>

      <div className="tarjeta flex max-w-xs flex-col gap-1">
        <label htmlFor="filtro-laboratorio-solicitudes" className="text-sm font-medium">
          Laboratorio
        </label>
        <select
          id="filtro-laboratorio-solicitudes"
          className="campo"
          value={laboratorioId}
          onChange={(e) => cambiarLaboratorio(e.target.value)}
        >
          <option value="">{esAdministrador ? 'Todos los laboratorios' : 'Todos mis laboratorios'}</option>
          {laboratoriosGestionados.map((laboratorio) => (
            <option key={laboratorio.id} value={laboratorio.id}>
              {laboratorio.nombre}
            </option>
          ))}
        </select>
      </div>

      {aviso && <Alerta tipo="exito">{aviso}</Alerta>}

      {error && (
        <div className="space-y-3">
          <Alerta tipo="error">{error}</Alerta>
          <Boton variante="secundario" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </Boton>
        </div>
      )}

      {cargando ? (
        <Cargando texto="Cargando solicitudes…" />
      ) : error ? null : visibles.length === 0 ? (
        <p className="tarjeta text-center text-silenciado">
          No hay solicitudes pendientes en {laboratorioId ? 'este laboratorio' : 'tus laboratorios'}.
        </p>
      ) : (
        <ul className="space-y-4">
          {visibles.map((prestamo) => (
            <li key={prestamo.id}>
              <SolicitudRow prestamo={prestamo} usuarioId={usuario.id} onResuelto={alResolver} />
            </li>
          ))}
        </ul>
      )}

      {!cargando && !error && meta.total > 0 && <Paginacion meta={meta} onCambiar={setPagina} />}
    </section>
  );
}
