import { useId, useState } from 'react';
import type { Recurso } from '../../types/api';
import { ETIQUETAS_ESTADO_RECURSO, TONO_ESTADO_RECURSO } from '../../utils/estados';
import { Boton } from '../comun/Boton';
import { Insignia } from '../comun/Insignia';

interface RecursoCardProps {
  recurso: Recurso;
  /** Solo Estudiantes y Docentes solicitan; para el resto la tarjeta es solo informativa. */
  puedeSolicitar: boolean;
  seleccionado: boolean;
  onSolicitar: (recurso: Recurso) => void;
  onQuitar: (id: number) => void;
}

/** Tarjeta de un recurso del catálogo: imagen, nombre, categoría, laboratorio, estado y acción. */
export function RecursoCard({
  recurso,
  puedeSolicitar,
  seleccionado,
  onSolicitar,
  onQuitar,
}: RecursoCardProps) {
  const idTitulo = useId();
  const [imagenFallida, setImagenFallida] = useState(false);
  const disponible = recurso.estado === 'DISPONIBLE';

  return (
    <article
      aria-labelledby={idTitulo}
      className={`tarjeta flex h-full flex-col overflow-hidden p-0 ${
        seleccionado ? 'border-primario ring-1 ring-primario' : ''
      }`}
    >
      {recurso.imagenUrl && !imagenFallida ? (
        <img
          src={recurso.imagenUrl}
          alt={`Imagen de ${recurso.nombre}`}
          loading="lazy"
          onError={() => setImagenFallida(true)}
          className="h-40 w-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-40 items-center justify-center bg-papel-oscuro font-display text-5xl text-silenciado"
        >
          {recurso.nombre.charAt(0).toUpperCase()}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 id={idTitulo} className="text-lg leading-snug">
            {recurso.nombre}
          </h2>
          <Insignia tono={TONO_ESTADO_RECURSO[recurso.estado]}>
            {ETIQUETAS_ESTADO_RECURSO[recurso.estado]}
          </Insignia>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-silenciado">Código</dt>
          <dd>{recurso.codigoInterno}</dd>
          <dt className="text-silenciado">Categoría</dt>
          <dd>{recurso.categoria.nombre}</dd>
          <dt className="text-silenciado">Laboratorio</dt>
          <dd>{recurso.laboratorio.nombre}</dd>
        </dl>

        {puedeSolicitar && (
          <div className="mt-auto pt-2">
            {seleccionado ? (
              <Boton
                variante="secundario"
                className="w-full"
                aria-label={`Quitar ${recurso.nombre} de la solicitud`}
                onClick={() => onQuitar(recurso.id)}
              >
                Quitar de la solicitud
              </Boton>
            ) : disponible ? (
              <Boton
                className="w-full"
                aria-label={`Solicitar ${recurso.nombre}`}
                onClick={() => onSolicitar(recurso)}
              >
                Solicitar
              </Boton>
            ) : (
              <Boton className="w-full" disabled>
                No disponible
              </Boton>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
