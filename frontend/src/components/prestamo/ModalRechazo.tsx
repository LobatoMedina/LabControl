import { ModalMotivo } from '../comun/ModalMotivo';

/** Longitud máxima del motivo (`rechazarPrestamoDto` del backend). */
export const MAX_MOTIVO_RECHAZO = 500;

interface ModalRechazoProps {
  prestamoId: number;
  /** Envía el rechazo. Si lanza, el modal muestra el error y sigue abierto. */
  onConfirmar: (motivo: string) => Promise<void>;
  onCerrar: () => void;
}

/** Diálogo para rechazar una solicitud: el motivo es obligatorio y no se envía vacío. */
export function ModalRechazo({ prestamoId, onConfirmar, onCerrar }: ModalRechazoProps) {
  return (
    <ModalMotivo
      titulo={`Rechazar la solicitud #${prestamoId}`}
      descripcion="El solicitante verá este motivo en «Mis préstamos». Es obligatorio."
      etiqueta="Motivo del rechazo"
      mensajeVacio="Escribe el motivo del rechazo."
      maximo={MAX_MOTIVO_RECHAZO}
      textoConfirmar="Confirmar rechazo"
      textoEnviando="Rechazando…"
      onConfirmar={onConfirmar}
      onCerrar={onCerrar}
    />
  );
}
