import { useId, useState } from 'react';
import type { Prestamo } from '../../types/api';
import { ETIQUETAS_ESTADO_PRESTAMO, TONO_ESTADO_PRESTAMO } from '../../utils/estados';
import { formatearFechaHora } from '../../utils/fechas';
import { ETIQUETAS_ROL, nombreCompleto } from '../../utils/roles';
import { Boton } from '../comun/Boton';
import { Insignia } from '../comun/Insignia';
import { AccionesPrestamo } from './AccionesPrestamo';

interface SolicitudRowProps {
  prestamo: Prestamo;
  /** ID del usuario autenticado, para no ofrecerle revisar su propia solicitud. */
  usuarioId: number;
  onResuelto: (prestamo: Prestamo, accion: 'aprobado' | 'rechazado') => void;
}

/** Una solicitud pendiente: quién la pide, qué recursos, cuándo, y las acciones del Encargado. */
export function SolicitudRow({ prestamo, usuarioId, onResuelto }: SolicitudRowProps) {
  const idTitulo = useId();
  const idDetalle = useId();
  const [abierto, setAbierto] = useState(false);

  return (
    <article aria-labelledby={idTitulo} className="tarjeta space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={idTitulo} className="text-lg">
            Solicitud #{prestamo.id}
          </h2>
          <p className="text-sm text-silenciado">{prestamo.laboratorio.nombre}</p>
        </div>
        <Insignia tono={TONO_ESTADO_PRESTAMO[prestamo.estado]}>
          {ETIQUETAS_ESTADO_PRESTAMO[prestamo.estado]}
        </Insignia>
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-silenciado">Solicitante</dt>
        <dd>
          {nombreCompleto(prestamo.solicitante)}{' '}
          <span className="text-silenciado">({prestamo.solicitante.correo})</span>
        </dd>
        <dt className="text-silenciado">Solicitado el</dt>
        <dd>{formatearFechaHora(prestamo.fechaSolicitud)}</dd>
        <dt className="text-silenciado">Devolución esperada</dt>
        <dd>{formatearFechaHora(prestamo.fechaDevolucionEsperada)}</dd>
        <dt className="text-silenciado">Recursos</dt>
        <dd>{prestamo.detalles.map((detalle) => detalle.recurso.nombre).join(', ')}</dd>
      </dl>

      <Boton
        variante="secundario"
        aria-expanded={abierto}
        aria-controls={idDetalle}
        aria-label={`${abierto ? 'Ocultar' : 'Ver'} detalles de la solicitud #${prestamo.id}`}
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
              <dt className="text-silenciado">Propósito</dt>
              <dd>{prestamo.proposito ?? 'No indicó un propósito.'}</dd>
            </dl>
            <div>
              <h3 className="mb-2 text-base">Recursos solicitados</h3>
              <ul className="divide-y divide-borde">
                {prestamo.detalles.map((detalle) => (
                  <li key={detalle.id} className="py-2">
                    {detalle.recurso.nombre}{' '}
                    <span className="text-silenciado">({detalle.recurso.codigoInterno})</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-borde pt-4">
        <AccionesPrestamo
          prestamo={prestamo}
          esPropia={prestamo.solicitanteId === usuarioId}
          onResuelto={onResuelto}
        />
      </div>
    </article>
  );
}
