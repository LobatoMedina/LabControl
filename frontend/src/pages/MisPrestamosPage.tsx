import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listarMisPrestamos } from '../api/prestamos.api';
import { Alerta } from '../components/comun/Alerta';
import { Boton } from '../components/comun/Boton';
import { Cargando } from '../components/comun/Cargando';
import { Paginacion } from '../components/comun/Paginacion';
import { PrestamoCard } from '../components/prestamo/PrestamoCard';
import type { EstadoPrestamo, Paginacion as MetaPaginacion, Prestamo } from '../types/api';
import { mensajeDeError } from '../utils/errores';
import { ETIQUETAS_ESTADO_PRESTAMO } from '../utils/estados';

const POR_PAGINA = 10;

/** Pantalla "Mis préstamos" (H8.03): solo los préstamos que solicitó el usuario autenticado. */
export function MisPrestamosPage() {
  const [estado, setEstado] = useState<'' | EstadoPrestamo>('');
  const [pagina, setPagina] = useState(1);
  const [intento, setIntento] = useState(0);
  const [prestamos, setPrestamos] = useState<Prestamo[]>([]);
  const [meta, setMeta] = useState<MetaPaginacion>({ pagina: 1, porPagina: POR_PAGINA, total: 0 });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // `cancelado` descarta la respuesta de una petición anterior si el usuario ya cambió el filtro.
  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setError(null);
    listarMisPrestamos({ pagina, porPagina: POR_PAGINA, estado: estado || undefined })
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

  function cambiarEstado(valor: '' | EstadoPrestamo) {
    setPagina(1);
    setEstado(valor);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl">Mis préstamos</h1>
          <p className="mt-1 text-sm text-silenciado">
            Sigue el estado de tus solicitudes y de los recursos que tienes en préstamo.
          </p>
        </div>
        <Link to="/catalogo" className="btn-primario">
          Solicitar un préstamo
        </Link>
      </div>

      <div className="tarjeta flex max-w-xs flex-col gap-1">
        <label htmlFor="filtro-estado-prestamo" className="text-sm font-medium">
          Estado
        </label>
        <select
          id="filtro-estado-prestamo"
          className="campo"
          value={estado}
          onChange={(e) => cambiarEstado(e.target.value as '' | EstadoPrestamo)}
        >
          <option value="">Todos</option>
          {(Object.keys(ETIQUETAS_ESTADO_PRESTAMO) as EstadoPrestamo[]).map((valor) => (
            <option key={valor} value={valor}>
              {ETIQUETAS_ESTADO_PRESTAMO[valor]}
            </option>
          ))}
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
        <Cargando texto="Cargando tus préstamos…" />
      ) : error ? null : prestamos.length === 0 ? (
        <p className="tarjeta text-center text-silenciado">
          {estado
            ? 'No tienes préstamos con ese estado.'
            : 'Aún no tienes préstamos. Elige recursos en el catálogo para solicitar el primero.'}
        </p>
      ) : (
        <ul className="space-y-4">
          {prestamos.map((prestamo) => (
            <li key={prestamo.id}>
              <PrestamoCard prestamo={prestamo} />
            </li>
          ))}
        </ul>
      )}

      {!cargando && !error && meta.total > 0 && <Paginacion meta={meta} onCambiar={setPagina} />}
    </section>
  );
}
