import { useId, useState } from 'react';
import type { Prestamo } from '../../types/api';
import {
  ETIQUETAS_CONDICION,
  ETIQUETAS_ESTADO_DETALLE,
  ETIQUETAS_ESTADO_MORA,
  ETIQUETAS_ESTADO_PRESTAMO,
  TONO_ESTADO_PRESTAMO,
} from '../../utils/estados';
import { formatearFechaHora, formatearImporte } from '../../utils/fechas';
import { ETIQUETAS_ROL, nombreCompleto } from '../../utils/roles';
import { Boton } from '../comun/Boton';
import { Insignia } from '../comun/Insignia';

interface PrestamoCardProps {
  prestamo: Prestamo;
}

/** Tarjeta de un préstamo propio: estado, fechas, recursos y, al expandir, el detalle completo. */
export function PrestamoCard({ prestamo }: PrestamoCardProps) {
  const idTitulo = useId();
  const idDetalle = useId();
  const [abierto, setAbierto] = useState(false);

  const vencido = prestamo.estado === 'VENCIDO';
  const rechazado = prestamo.estado === 'RECHAZADO';
  const { mora } = prestamo;

  return (
    <article
      aria-labelledby={idTitulo}
      className={`tarjeta space-y-4 ${vencido ? 'border-2 border-error' : ''}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={idTitulo} className="text-lg">
            Préstamo #{prestamo.id}
          </h2>
          <p className="text-sm text-silenciado">{prestamo.laboratorio.nombre}</p>
        </div>
        <Insignia tono={TONO_ESTADO_PRESTAMO[prestamo.estado]}>
          {ETIQUETAS_ESTADO_PRESTAMO[prestamo.estado]}
        </Insignia>
      </header>

      {vencido && (
        <p className="text-sm font-medium text-error">
          Vencido: debías devolver los recursos el {formatearFechaHora(prestamo.fechaDevolucionEsperada)}.
          Devuélvelos al laboratorio cuanto antes para no acumular más mora.
        </p>
      )}

      {rechazado && prestamo.motivoRechazo && (
        <p className="text-sm text-silenciado">
          Motivo del rechazo: <span className="text-tinta">{prestamo.motivoRechazo}</span>
        </p>
      )}

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-silenciado">Solicitado</dt>
        <dd>{formatearFechaHora(prestamo.fechaSolicitud)}</dd>
        <dt className="text-silenciado">Devolución esperada</dt>
        <dd>{formatearFechaHora(prestamo.fechaDevolucionEsperada)}</dd>
        {prestamo.fechaDevolucionReal && (
          <>
            <dt className="text-silenciado">Devuelto</dt>
            <dd>{formatearFechaHora(prestamo.fechaDevolucionReal)}</dd>
          </>
        )}
        <dt className="text-silenciado">Recursos</dt>
        <dd>{prestamo.detalles.map((detalle) => detalle.recurso.nombre).join(', ')}</dd>
      </dl>

      {mora && (
        <p className="rounded-lg border border-aviso bg-aviso/10 px-3 py-2 text-sm text-aviso">
          Mora: {mora.diasRetraso} {mora.diasRetraso === 1 ? 'día' : 'días'} de retraso ·{' '}
          {formatearImporte(mora.montoTotal)} · {ETIQUETAS_ESTADO_MORA[mora.estado]}
        </p>
      )}

      <Boton
        variante="secundario"
        aria-expanded={abierto}
        aria-controls={idDetalle}
        aria-label={`${abierto ? 'Ocultar' : 'Ver'} detalles del préstamo #${prestamo.id}`}
        onClick={() => setAbierto((valor) => !valor)}
      >
        {abierto ? 'Ocultar detalles' : 'Ver detalles'}
      </Boton>

      <div id={idDetalle} hidden={!abierto}>
        {abierto && (
          <div className="space-y-4 border-t border-borde pt-4 text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-silenciado">Solicitado como</dt>
              <dd>{ETIQUETAS_ROL[prestamo.rolSolicitante]}</dd>
              {prestamo.proposito && (
                <>
                  <dt className="text-silenciado">Propósito</dt>
                  <dd>{prestamo.proposito}</dd>
                </>
              )}
              {prestamo.revisadoPor && (
                <>
                  <dt className="text-silenciado">Revisado por</dt>
                  <dd>
                    {nombreCompleto(prestamo.revisadoPor)}
                    {prestamo.fechaRevision && ` · ${formatearFechaHora(prestamo.fechaRevision)}`}
                  </dd>
                </>
              )}
              {prestamo.recibidoPor && (
                <>
                  <dt className="text-silenciado">Recibido por</dt>
                  <dd>{nombreCompleto(prestamo.recibidoPor)}</dd>
                </>
              )}
              {prestamo.observaciones && (
                <>
                  <dt className="text-silenciado">Observaciones</dt>
                  <dd>{prestamo.observaciones}</dd>
                </>
              )}
            </dl>

            <div>
              <h3 className="mb-2 text-base">Recursos del préstamo</h3>
              <ul className="divide-y divide-borde">
                {prestamo.detalles.map((detalle) => (
                  <li key={detalle.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                    <span>
                      {detalle.recurso.nombre}{' '}
                      <span className="text-silenciado">({detalle.recurso.codigoInterno})</span>
                    </span>
                    <span className="text-silenciado">
                      {ETIQUETAS_ESTADO_DETALLE[detalle.estado]}
                      {detalle.condicionDevolucion &&
                        ` · ${ETIQUETAS_CONDICION[detalle.condicionDevolucion]}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
