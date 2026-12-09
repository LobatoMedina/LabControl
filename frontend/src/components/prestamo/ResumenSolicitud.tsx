import type { Recurso } from '../../types/api';
import { aIsoConZona, formatearFechaHora } from '../../utils/fechas';
import { ETIQUETAS_ROL } from '../../utils/roles';
import { Boton } from '../comun/Boton';
import type { DatosFormularioPrestamo } from './FormularioPrestamo';

interface ResumenSolicitudProps {
  recursos: Recurso[];
  datos: DatosFormularioPrestamo;
  enviando: boolean;
  onVolver: () => void;
  onConfirmar: () => void;
}

/** Resumen previo a confirmar (H8.02): el usuario revisa qué pide, hasta cuándo y en qué laboratorio. */
export function ResumenSolicitud({
  recursos,
  datos,
  enviando,
  onVolver,
  onConfirmar,
}: ResumenSolicitudProps) {
  const iso = aIsoConZona(datos.fechaLocal);
  const proposito = datos.proposito.trim();

  return (
    <section aria-labelledby="titulo-resumen" className="tarjeta space-y-4">
      <h2 id="titulo-resumen" className="text-xl">
        Resumen de la solicitud
      </h2>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-silenciado">Laboratorio</dt>
        <dd>{recursos[0]?.laboratorio.nombre}</dd>

        <dt className="text-silenciado">Recursos</dt>
        <dd>
          <ul className="list-inside list-disc">
            {recursos.map((recurso) => (
              <li key={recurso.id}>
                {recurso.nombre} <span className="text-silenciado">({recurso.codigoInterno})</span>
              </li>
            ))}
          </ul>
        </dd>

        <dt className="text-silenciado">Devolución esperada</dt>
        <dd>{iso ? formatearFechaHora(iso) : '—'}</dd>

        {proposito && (
          <>
            <dt className="text-silenciado">Propósito</dt>
            <dd>{proposito}</dd>
          </>
        )}

        {datos.rolSolicitante && (
          <>
            <dt className="text-silenciado">Solicitas como</dt>
            <dd>{ETIQUETAS_ROL[datos.rolSolicitante]}</dd>
          </>
        )}
      </dl>

      <p className="text-sm text-silenciado">
        La solicitud quedará pendiente hasta que el encargado del laboratorio la apruebe.
      </p>

      <div className="flex flex-wrap gap-3">
        <Boton variante="secundario" onClick={onVolver} disabled={enviando}>
          Volver a editar
        </Boton>
        <Boton onClick={onConfirmar} disabled={enviando}>
          {enviando ? 'Enviando…' : 'Confirmar solicitud'}
        </Boton>
      </div>
    </section>
  );
}
