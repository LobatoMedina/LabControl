import { useState, type FormEvent } from 'react';
import { cambiarEstado } from '../../api/usuarios.api';
import type { EstadoUsuario, PerfilUsuario } from '../../types/api';
import { mensajeDeError } from '../../utils/errores';
import { ETIQUETAS_ESTADO, nombreCompleto } from '../../utils/roles';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';
import { Modal } from '../comun/Modal';

interface CambiarEstadoModalProps {
  usuario: PerfilUsuario;
  onGuardado: (usuario: PerfilUsuario) => void;
  onCerrar: () => void;
}

const ESTADOS: EstadoUsuario[] = ['ACTIVO', 'INACTIVO', 'BLOQUEADO'];

/** Activar, desactivar (baja lógica) o bloquear. El bloqueo exige motivo (Conflicto 6). */
export function CambiarEstadoModal({ usuario, onGuardado, onCerrar }: CambiarEstadoModalProps) {
  const [estado, setEstado] = useState<EstadoUsuario>(usuario.estado);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    if (estado === 'BLOQUEADO' && !motivo.trim()) {
      setError('Debes indicar el motivo del bloqueo.');
      return;
    }

    setEnviando(true);
    try {
      const motivoLimpio = motivo.trim();
      onGuardado(
        await cambiarEstado(usuario.id, estado, estado === 'BLOQUEADO' ? motivoLimpio : undefined),
      );
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={`Estado de ${nombreCompleto(usuario)}`} onCerrar={onCerrar}>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {error && <Alerta tipo="error">{error}</Alerta>}
        <div className="flex flex-col gap-1">
          <label htmlFor="estado-usuario" className="text-sm font-medium">
            Nuevo estado
          </label>
          <select
            id="estado-usuario"
            className="campo"
            value={estado}
            onChange={(e) => setEstado(e.target.value as EstadoUsuario)}
          >
            {ESTADOS.map((opcion) => (
              <option key={opcion} value={opcion}>
                {ETIQUETAS_ESTADO[opcion]}
              </option>
            ))}
          </select>
        </div>
        {estado === 'BLOQUEADO' && (
          <div className="flex flex-col gap-1">
            <label htmlFor="motivo-bloqueo" className="text-sm font-medium">
              Motivo del bloqueo
            </label>
            <textarea
              id="motivo-bloqueo"
              className="campo min-h-24"
              maxLength={255}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              aria-required="true"
            />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Boton variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" variante={estado === 'BLOQUEADO' ? 'peligro' : 'primario'} disabled={enviando}>
            {enviando ? 'Guardando…' : 'Aplicar estado'}
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
