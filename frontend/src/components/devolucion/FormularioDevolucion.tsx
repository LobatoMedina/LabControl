import { useId, useState, type FormEvent } from 'react';
import { registrarDevolucion, type DatosDevolucion } from '../../api/prestamos.api';
import type {
  CondicionDevolucion,
  PrestamoDetalle,
  ResultadoDevolucion,
} from '../../types/api';
import { mensajeDeError } from '../../utils/errores';
import { formatearFechaHora, formatearImporte } from '../../utils/fechas';
import { nombreCompleto } from '../../utils/roles';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';
import { EstadoRecursoSelector } from './EstadoRecursoSelector';

/** Longitud máxima de las observaciones (`registrarDevolucionDto`). */
const MAX_OBSERVACIONES = 2000;

interface FormularioDevolucionProps {
  prestamo: PrestamoDetalle;
  onRegistrada: (resultado: ResultadoDevolucion) => void;
  onCancelar: () => void;
}

/**
 * Registro de la devolución de un préstamo en curso (I9.03). La devolución es total: se indica el
 * estado de cada recurso que sigue en préstamo. La mora la calcula el sistema; aquí solo se muestra
 * la estimación para que el Encargado sepa qué esperar.
 */
export function FormularioDevolucion({
  prestamo,
  onRegistrada,
  onCancelar,
}: FormularioDevolucionProps) {
  const idGeneral = useId();
  const pendientes = prestamo.detalles.filter((detalle) => detalle.estado === 'ACTIVO');

  const [condiciones, setCondiciones] = useState<Record<number, CondicionDevolucion>>(() =>
    Object.fromEntries(pendientes.map((detalle) => [detalle.recursoId, 'BUENO' as const])),
  );
  const [descripciones, setDescripciones] = useState<Record<number, string>>({});
  const [observaciones, setObservaciones] = useState('');
  const [errores, setErrores] = useState<Record<number, string>>({});
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const retraso = prestamo.moraEstimada;

  function cambiarCondicion(recursoId: number, condicion: CondicionDevolucion) {
    setCondiciones((actual) => ({ ...actual, [recursoId]: condicion }));
    setErrores((actual) => {
      const siguiente = { ...actual };
      delete siguiente[recursoId];
      return siguiente;
    });
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorServidor(null);

    // DANADO y PERDIDO exigen una descripción: con ella se abre la incidencia (decisión 40).
    const nuevosErrores: Record<number, string> = {};
    for (const detalle of pendientes) {
      const condicion = condiciones[detalle.recursoId];
      const texto = (descripciones[detalle.recursoId] ?? '').trim();
      if (condicion !== 'BUENO' && !texto) {
        nuevosErrores[detalle.recursoId] =
          condicion === 'PERDIDO' ? 'Describe cómo se perdió el recurso.' : 'Describe el daño del recurso.';
      } else if (texto.length > MAX_OBSERVACIONES) {
        nuevosErrores[detalle.recursoId] = `Máximo ${MAX_OBSERVACIONES} caracteres.`;
      }
    }
    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length > 0) {
      return;
    }

    const general = observaciones.trim();
    const datos: DatosDevolucion = {
      detalles: pendientes.map((detalle) => {
        const condicion = condiciones[detalle.recursoId];
        const texto = (descripciones[detalle.recursoId] ?? '').trim();
        return condicion === 'BUENO'
          ? { recursoId: detalle.recursoId, condicion }
          : { recursoId: detalle.recursoId, condicion, observaciones: texto };
      }),
      ...(general ? { observaciones: general } : {}),
    };

    setEnviando(true);
    try {
      onRegistrada(await registrarDevolucion(prestamo.id, datos));
    } catch (error) {
      setErrorServidor(mensajeDeError(error));
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="tarjeta space-y-6">
      <header className="space-y-1">
        <h2 className="text-xl">Registrar la devolución del préstamo #{prestamo.id}</h2>
        <p className="text-sm text-silenciado">
          {nombreCompleto(prestamo.solicitante)} · {prestamo.laboratorio.nombre} · debía devolver el{' '}
          {formatearFechaHora(prestamo.fechaDevolucionEsperada)}
        </p>
      </header>

      {retraso && retraso.diasRetraso > 0 ? (
        <Alerta tipo="aviso">
          Retraso de {retraso.diasRetraso} {retraso.diasRetraso === 1 ? 'día' : 'días'}
          {retraso.diasCobrables < retraso.diasRetraso &&
            ` (${retraso.diasCobrables} ${retraso.diasCobrables === 1 ? 'cobrable' : 'cobrables'}, el resto son días de gracia)`}
          . Mora estimada: <strong>{formatearImporte(retraso.montoTotal)}</strong>. El importe definitivo lo
          calcula el sistema al registrar la devolución.
        </Alerta>
      ) : (
        <Alerta tipo="exito">Devolución a tiempo: no se generará mora.</Alerta>
      )}

      {pendientes.length === 0 ? (
        <Alerta tipo="aviso">Este préstamo no tiene recursos pendientes de devolver.</Alerta>
      ) : (
        <ul className="space-y-5">
          {pendientes.map((detalle) => {
            const condicion = condiciones[detalle.recursoId];
            const idDescripcion = `${idGeneral}-desc-${detalle.recursoId}`;
            const error = errores[detalle.recursoId];
            return (
              <li key={detalle.id} className="space-y-3 border-b border-borde pb-5 last:border-0">
                <p>
                  <span className="font-medium">{detalle.recurso.nombre}</span>{' '}
                  <span className="text-sm text-silenciado">({detalle.recurso.codigoInterno})</span>
                </p>
                <EstadoRecursoSelector
                  recurso={detalle.recurso.nombre}
                  valor={condicion}
                  disabled={enviando}
                  onCambiar={(nueva) => cambiarCondicion(detalle.recursoId, nueva)}
                />
                {condicion !== 'BUENO' && (
                  <div className="flex flex-col gap-1">
                    <label htmlFor={idDescripcion} className="text-sm font-medium">
                      {condicion === 'PERDIDO'
                        ? `Descripción de la pérdida de ${detalle.recurso.nombre}`
                        : `Descripción del daño de ${detalle.recurso.nombre}`}
                    </label>
                    <textarea
                      id={idDescripcion}
                      className={`campo min-h-20 ${error ? 'border-error' : ''}`}
                      value={descripciones[detalle.recursoId] ?? ''}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? `${idDescripcion}-error` : undefined}
                      onChange={(e) =>
                        setDescripciones((actual) => ({ ...actual, [detalle.recursoId]: e.target.value }))
                      }
                    />
                    <p className="text-xs text-silenciado">
                      {condicion === 'DANADO'
                        ? 'El recurso pasará a «En reparación» y se abrirá una incidencia para Soporte Técnico.'
                        : 'El recurso se marcará como «Perdido» y se abrirá una incidencia.'}
                    </p>
                    {error && (
                      <p id={`${idDescripcion}-error`} className="text-sm text-error">
                        {error}
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor={idGeneral} className="text-sm font-medium">
          Observaciones de la devolución (opcional)
        </label>
        <textarea
          id={idGeneral}
          className="campo min-h-20"
          value={observaciones}
          maxLength={MAX_OBSERVACIONES}
          onChange={(e) => setObservaciones(e.target.value)}
        />
      </div>

      {errorServidor && <Alerta tipo="error">{errorServidor}</Alerta>}

      <div className="flex flex-wrap justify-end gap-2">
        <Boton variante="secundario" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={enviando || pendientes.length === 0}>
          {enviando ? 'Registrando…' : 'Registrar devolución'}
        </Boton>
      </div>
    </form>
  );
}
