import { useState } from 'react';
import { aprobarPrestamo, rechazarPrestamo } from '../../api/prestamos.api';
import type { Prestamo } from '../../types/api';
import { mensajeDeError } from '../../utils/errores';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';
import { ModalRechazo } from './ModalRechazo';

interface AccionesPrestamoProps {
  prestamo: Prestamo;
  /**
   * `true` si el usuario autenticado es quien solicitó el préstamo. El backend lo prohíbe
   * (403 `REVISION_PROPIA_PROHIBIDA`, decisión 38); aquí se evita ofrecer la acción.
   */
  esPropia: boolean;
  /** Se llama con el préstamo ya actualizado (ACTIVO o RECHAZADO) cuando el backend confirma. */
  onResuelto: (prestamo: Prestamo, accion: 'aprobado' | 'rechazado') => void;
}

/** Botones "Aprobar" y "Rechazar" de una solicitud pendiente (I9.02). */
export function AccionesPrestamo({ prestamo, esPropia, onResuelto }: AccionesPrestamoProps) {
  const [aprobando, setAprobando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rechazando, setRechazando] = useState(false);

  async function aprobar() {
    setError(null);
    setAprobando(true);
    try {
      onResuelto(await aprobarPrestamo(prestamo.id), 'aprobado');
    } catch (e) {
      // Se muestra tal cual el mensaje del backend (LABORATORIO_FUERA_DE_ALCANCE, etc.).
      setError(mensajeDeError(e));
      setAprobando(false);
    }
  }

  async function confirmarRechazo(motivo: string) {
    const actualizado = await rechazarPrestamo(prestamo.id, motivo);
    setRechazando(false);
    onResuelto(actualizado, 'rechazado');
  }

  return (
    <div className="space-y-3">
      {esPropia && (
        <p className="text-sm text-silenciado">No puedes aprobar ni rechazar tu propia solicitud.</p>
      )}

      <div className="flex flex-wrap gap-2">
        <Boton
          aria-label={`Aprobar solicitud #${prestamo.id}`}
          disabled={esPropia || aprobando}
          onClick={aprobar}
        >
          {aprobando ? 'Aprobando…' : 'Aprobar'}
        </Boton>
        <Boton
          variante="peligro"
          aria-label={`Rechazar solicitud #${prestamo.id}`}
          disabled={esPropia || aprobando}
          onClick={() => setRechazando(true)}
        >
          Rechazar
        </Boton>
      </div>

      {error && <Alerta tipo="error">{error}</Alerta>}

      {rechazando && (
        <ModalRechazo
          prestamoId={prestamo.id}
          onConfirmar={confirmarRechazo}
          onCerrar={() => setRechazando(false)}
        />
      )}
    </div>
  );
}
