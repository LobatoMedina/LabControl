import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { crearPrestamo } from '../api/prestamos.api';
import { obtenerRecurso } from '../api/recursos.api';
import { Alerta } from '../components/comun/Alerta';
import {
  DATOS_PRESTAMO_VACIOS,
  FormularioPrestamo,
  type DatosFormularioPrestamo,
} from '../components/prestamo/FormularioPrestamo';
import { ResumenSolicitud } from '../components/prestamo/ResumenSolicitud';
import { SeleccionRecursos } from '../components/prestamo/SeleccionRecursos';
import { useAuth } from '../hooks/useAuth';
import { useSolicitud } from '../hooks/useSolicitud';
import type { Prestamo } from '../types/api';
import { codigoDeError, mensajeDeError } from '../utils/errores';
import { aIsoConZona } from '../utils/fechas';
import { rolesSolicitantesDe } from '../utils/roles';

type Paso = 'edicion' | 'resumen' | 'enviada';

/** Códigos con los que el backend avisa de que un recurso dejó de estar disponible (E5.01, E5.02). */
const CODIGOS_RECURSO_NO_DISPONIBLE = ['PRESTAMO_RECURSO_NO_DISPONIBLE', 'RECURSO_YA_NO_DISPONIBLE'];

/** Solicitud de préstamo (H8.02): selección, datos, resumen y confirmación. */
export function SolicitarPrestamoPage() {
  const { usuario } = useAuth();
  const { recursos, quitar, vaciar, actualizar } = useSolicitud();
  const roles = rolesSolicitantesDe(usuario);

  const [paso, setPaso] = useState<Paso>('edicion');
  const [datos, setDatos] = useState<DatosFormularioPrestamo>(DATOS_PRESTAMO_VACIOS);
  const [enviando, setEnviando] = useState(false);
  const [verificando, setVerificando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creado, setCreado] = useState<Prestamo | null>(null);

  /** Vuelve a leer cada recurso para conocer su estado actual (los demás usuarios también piden). */
  const verificar = useCallback(
    async (ids: number[]) => {
      if (ids.length === 0) return;
      setVerificando(true);
      const resultados = await Promise.allSettled(ids.map((id) => obtenerRecurso(id)));
      const frescos = resultados.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
      actualizar(frescos);
      setVerificando(false);
    },
    [actualizar],
  );

  // Al abrir la pantalla se comprueba la disponibilidad de lo que se eligió en el catálogo.
  const idsAlAbrir = useRef(recursos.map((r) => r.id));
  useEffect(() => {
    void verificar(idsAlAbrir.current);
  }, [verificar]);

  const noDisponibles = recursos.filter((r) => r.estado !== 'DISPONIBLE');

  function quitarRecurso(id: number) {
    quitar(id);
    setError(null);
  }

  function revisar(valores: DatosFormularioPrestamo) {
    setDatos(valores);
    setError(null);
    setPaso('resumen');
  }

  function volverAEditar() {
    setError(null);
    setPaso('edicion');
  }

  async function confirmar() {
    const fechaDevolucionEsperada = aIsoConZona(datos.fechaLocal);
    if (!fechaDevolucionEsperada) {
      setError('La fecha de devolución no es válida.');
      setPaso('edicion');
      return;
    }

    setEnviando(true);
    setError(null);
    try {
      const proposito = datos.proposito.trim();
      const prestamo = await crearPrestamo({
        recursos: recursos.map((r) => r.id),
        fechaDevolucionEsperada,
        ...(proposito ? { proposito } : {}),
        // El rol solo se envía con doble rol; con uno solo el backend lo deduce (decisión 35).
        ...(roles.length > 1 && datos.rolSolicitante ? { rolSolicitante: datos.rolSolicitante } : {}),
      });
      vaciar();
      setCreado(prestamo);
      setPaso('enviada');
    } catch (e) {
      setError(mensajeDeError(e));
      const codigo = codigoDeError(e);
      if (codigo && CODIGOS_RECURSO_NO_DISPONIBLE.includes(codigo)) {
        // Se vuelve a la edición con el estado actualizado para que el usuario quite lo que sobra.
        setPaso('edicion');
        await verificar(recursos.map((r) => r.id));
      }
    } finally {
      setEnviando(false);
    }
  }

  if (paso === 'enviada' && creado) {
    return (
      <section className="space-y-6">
        <h1 className="text-3xl">Solicitud enviada</h1>
        <Alerta tipo="exito">
          Solicitud #{creado.id} enviada. Queda pendiente de aprobación por el encargado de{' '}
          {creado.laboratorio.nombre}.
        </Alerta>
        <div className="flex flex-wrap gap-3">
          <Link to="/mis-prestamos" className="btn-primario">
            Ver mis préstamos
          </Link>
          <Link to="/catalogo" className="btn-secundario">
            Volver al catálogo
          </Link>
        </div>
      </section>
    );
  }

  if (recursos.length === 0) {
    return (
      <section className="space-y-6">
        <h1 className="text-3xl">Solicitar préstamo</h1>
        {error && <Alerta tipo="error">{error}</Alerta>}
        <div className="tarjeta space-y-3 text-center">
          <p className="text-silenciado">Aún no has elegido ningún recurso.</p>
          <Link to="/catalogo" className="btn-primario">
            Ir al catálogo
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl">Solicitar préstamo</h1>
        <p className="mt-1 text-sm text-silenciado">
          Revisa los recursos, indica cuándo los devolverás y confirma la solicitud.
        </p>
      </div>

      {error && <Alerta tipo="error">{error}</Alerta>}

      <SeleccionRecursos
        recursos={recursos}
        onQuitar={quitarRecurso}
        deshabilitado={paso === 'resumen' || enviando}
        verificando={verificando}
      />

      {paso === 'edicion' ? (
        <FormularioPrestamo
          valorInicial={datos}
          rolesDisponibles={roles}
          bloqueado={noDisponibles.length > 0 || verificando}
          onRevisar={revisar}
        />
      ) : (
        <ResumenSolicitud
          recursos={recursos}
          datos={datos}
          enviando={enviando}
          onVolver={volverAEditar}
          onConfirmar={() => void confirmar()}
        />
      )}
    </section>
  );
}
