import type { Recurso } from '../../types/api';
import { ETIQUETAS_ESTADO_RECURSO, TONO_ESTADO_RECURSO } from '../../utils/estados';
import { Boton } from '../comun/Boton';
import { Insignia } from '../comun/Insignia';

interface SeleccionRecursosProps {
  recursos: Recurso[];
  onQuitar: (id: number) => void;
  /** Bloquea los botones de quitar (p. ej. mientras se envía la solicitud). */
  deshabilitado?: boolean;
  /** Se está comprobando de nuevo la disponibilidad de los recursos. */
  verificando?: boolean;
}

/** Lista de los recursos elegidos, con aviso de los que ya no están disponibles. */
export function SeleccionRecursos({
  recursos,
  onQuitar,
  deshabilitado = false,
  verificando = false,
}: SeleccionRecursosProps) {
  const laboratorio = recursos[0]?.laboratorio.nombre;

  return (
    <section aria-labelledby="titulo-seleccion" className="tarjeta space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-seleccion" className="text-xl">
          Recursos seleccionados ({recursos.length})
        </h2>
        {laboratorio && <p className="text-sm text-silenciado">Laboratorio: {laboratorio}</p>}
      </div>

      {verificando && (
        <p role="status" className="text-sm text-silenciado">
          Comprobando la disponibilidad…
        </p>
      )}

      <ul className="divide-y divide-borde">
        {recursos.map((recurso) => {
          const disponible = recurso.estado === 'DISPONIBLE';
          return (
            <li key={recurso.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="space-y-1">
                <p className="font-medium">{recurso.nombre}</p>
                <p className="text-sm text-silenciado">
                  {recurso.codigoInterno} · {recurso.categoria.nombre}
                </p>
                {!disponible && (
                  <p className="text-sm font-medium text-error">
                    Ya no está disponible. Quítalo para continuar.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Insignia tono={TONO_ESTADO_RECURSO[recurso.estado]}>
                  {ETIQUETAS_ESTADO_RECURSO[recurso.estado]}
                </Insignia>
                <Boton
                  variante="secundario"
                  disabled={deshabilitado}
                  aria-label={`Quitar ${recurso.nombre}`}
                  onClick={() => onQuitar(recurso.id)}
                >
                  Quitar
                </Boton>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
