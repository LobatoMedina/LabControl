import type { Prestamo, ResultadoDevolucion } from '../../types/api';
import { ETIQUETAS_ESTADO_MORA } from '../../utils/estados';
import { formatearImporte } from '../../utils/fechas';
import { Alerta } from '../comun/Alerta';

interface ResumenDevolucionProps {
  resultado: ResultadoDevolucion;
}

const ETIQUETA_INCIDENCIA = { DANO: 'Daño', PERDIDA: 'Pérdida' } as const;

/** Qué le pasó a cada recurso: nombre desde el préstamo, porque la incidencia solo trae el ID. */
function nombreRecurso(prestamo: Prestamo, recursoId: number): string {
  return (
    prestamo.detalles.find((detalle) => detalle.recursoId === recursoId)?.recurso.nombre ??
    `Recurso #${recursoId}`
  );
}

/** Resultado de una devolución registrada: mora generada e incidencias abiertas. */
export function ResumenDevolucion({ resultado }: ResumenDevolucionProps) {
  const { prestamo, retraso, mora, incidencias } = resultado;

  return (
    <div className="tarjeta space-y-4">
      <Alerta tipo="exito">Devolución del préstamo #{prestamo.id} registrada. El préstamo quedó completado.</Alerta>

      {mora ? (
        <p className="rounded-lg border border-aviso bg-aviso/10 px-3 py-2 text-sm text-aviso">
          Mora generada: {mora.diasRetraso} {mora.diasRetraso === 1 ? 'día' : 'días'} de retraso ·{' '}
          {formatearImporte(mora.montoTotal)} · {ETIQUETAS_ESTADO_MORA[mora.estado]}
        </p>
      ) : retraso.diasRetraso > 0 ? (
        <p className="text-sm text-silenciado">
          Hubo {retraso.diasRetraso} {retraso.diasRetraso === 1 ? 'día' : 'días'} de retraso, dentro de los
          días de gracia: no se generó mora.
        </p>
      ) : (
        <p className="text-sm text-silenciado">Se devolvió a tiempo: sin mora.</p>
      )}

      {incidencias.length > 0 && (
        <div>
          <h3 className="mb-2 text-base">Incidencias abiertas</h3>
          <ul className="space-y-2 text-sm">
            {incidencias.map((incidencia) => (
              <li key={incidencia.id}>
                <strong>{ETIQUETA_INCIDENCIA[incidencia.tipo]}</strong> ·{' '}
                {nombreRecurso(prestamo, incidencia.recursoId)}:{' '}
                {incidencia.descripcion}{' '}
                <span className="text-silenciado">
                  {incidencia.tipo === 'DANO'
                    ? '(el recurso pasó a «En reparación»)'
                    : '(el recurso se marcó como «Perdido»)'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
