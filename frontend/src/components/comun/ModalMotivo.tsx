import { useId, useState, type FormEvent } from 'react';
import { mensajeDeError } from '../../utils/errores';
import { Alerta } from './Alerta';
import { Boton } from './Boton';
import { Modal } from './Modal';

interface ModalMotivoProps {
  titulo: string;
  /** Texto de ayuda sobre el diálogo (qué pasará con el motivo). */
  descripcion: string;
  /** Etiqueta del campo de texto. */
  etiqueta: string;
  /** Mensaje cuando el motivo está vacío. */
  mensajeVacio: string;
  /** Longitud máxima del motivo, la misma que valida el backend. */
  maximo: number;
  textoConfirmar: string;
  textoEnviando: string;
  /** Envía la acción. Si lanza, el diálogo muestra el error y sigue abierto. */
  onConfirmar: (motivo: string) => Promise<void>;
  onCerrar: () => void;
}

/**
 * Diálogo que pide un motivo obligatorio antes de una acción destructiva (rechazar una solicitud,
 * dar de baja un recurso). El motivo se recorta y no se envía vacío ni más largo que `maximo`.
 */
export function ModalMotivo({
  titulo,
  descripcion,
  etiqueta,
  mensajeVacio,
  maximo,
  textoConfirmar,
  textoEnviando,
  onConfirmar,
  onCerrar,
}: ModalMotivoProps) {
  const idMotivo = useId();
  const idError = `${idMotivo}-error`;
  const [motivo, setMotivo] = useState('');
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const texto = motivo.trim();
    if (!texto) {
      setErrorCampo(mensajeVacio);
      return;
    }
    if (texto.length > maximo) {
      setErrorCampo(`El motivo no puede superar los ${maximo} caracteres.`);
      return;
    }
    setErrorCampo(null);
    setErrorServidor(null);
    setEnviando(true);
    try {
      await onConfirmar(texto);
    } catch (error) {
      setErrorServidor(mensajeDeError(error));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={titulo} onCerrar={onCerrar}>
      <form onSubmit={enviar} noValidate className="space-y-4">
        <p className="text-sm text-silenciado">{descripcion}</p>

        <div className="flex flex-col gap-1">
          <label htmlFor={idMotivo} className="text-sm font-medium text-tinta">
            {etiqueta}
          </label>
          <textarea
            id={idMotivo}
            className={`campo min-h-24 ${errorCampo ? 'border-error' : ''}`}
            value={motivo}
            maxLength={maximo + 100}
            aria-invalid={errorCampo ? true : undefined}
            aria-describedby={errorCampo ? idError : undefined}
            onChange={(e) => setMotivo(e.target.value)}
          />
          {errorCampo && (
            <p id={idError} className="text-sm text-error">
              {errorCampo}
            </p>
          )}
        </div>

        {errorServidor && <Alerta tipo="error">{errorServidor}</Alerta>}

        <div className="flex justify-end gap-2">
          <Boton variante="secundario" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton type="submit" variante="peligro" disabled={enviando}>
            {enviando ? textoEnviando : textoConfirmar}
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
