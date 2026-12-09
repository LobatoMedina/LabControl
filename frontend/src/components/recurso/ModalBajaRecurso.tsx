import type { Recurso } from '../../types/api';
import { ModalMotivo } from '../comun/ModalMotivo';

/** Longitud máxima del motivo de baja (`darDeBajaRecursoDto` del backend). */
export const MAX_MOTIVO_BAJA = 255;

interface ModalBajaRecursoProps {
  recurso: Recurso;
  /** Envía la baja. Si lanza (p. ej. 409 por un préstamo), el modal muestra el error y sigue abierto. */
  onConfirmar: (motivo: string) => Promise<void>;
  onCerrar: () => void;
}

/** Baja lógica de un recurso: el motivo es obligatorio y el recurso deja de aparecer en el catálogo. */
export function ModalBajaRecurso({ recurso, onConfirmar, onCerrar }: ModalBajaRecursoProps) {
  return (
    <ModalMotivo
      titulo={`Dar de baja: ${recurso.nombre}`}
      descripcion="El recurso dejará de aparecer en el catálogo y no podrá prestarse. El historial se conserva."
      etiqueta="Motivo de la baja"
      mensajeVacio="Escribe el motivo de la baja."
      maximo={MAX_MOTIVO_BAJA}
      textoConfirmar="Confirmar baja"
      textoEnviando="Dando de baja…"
      onConfirmar={onConfirmar}
      onCerrar={onCerrar}
    />
  );
}
