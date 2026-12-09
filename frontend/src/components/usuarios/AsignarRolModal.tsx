import { useState, type FormEvent } from 'react';
import { cambiarRoles } from '../../api/usuarios.api';
import type { PerfilUsuario, RolCodigo } from '../../types/api';
import { mensajeDeError } from '../../utils/errores';
import { ETIQUETAS_ROL, TODOS_LOS_ROLES, nombreCompleto } from '../../utils/roles';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';
import { Modal } from '../comun/Modal';

interface AsignarRolModalProps {
  usuario: PerfilUsuario;
  onGuardado: (usuario: PerfilUsuario) => void;
  onCerrar: () => void;
}

/** Reemplaza el conjunto completo de roles del usuario (PUT /api/usuarios/:id/rol). */
export function AsignarRolModal({ usuario, onGuardado, onCerrar }: AsignarRolModalProps) {
  const [seleccionados, setSeleccionados] = useState<RolCodigo[]>(usuario.roles);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function alternarRol(rol: RolCodigo) {
    setSeleccionados((actuales) =>
      actuales.includes(rol) ? actuales.filter((r) => r !== rol) : [...actuales, rol],
    );
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    // Regla del backend: al menos un rol y sin repetidos. Se valida antes para avisar sin enviar.
    if (seleccionados.length === 0) {
      setError('Debes asignar al menos un rol.');
      return;
    }

    setEnviando(true);
    try {
      onGuardado(await cambiarRoles(usuario.id, seleccionados));
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={`Roles de ${nombreCompleto(usuario)}`} onCerrar={onCerrar}>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {error && <Alerta tipo="error">{error}</Alerta>}
        <fieldset>
          <legend className="mb-2 text-sm text-silenciado">
            Marca los roles del usuario. Reemplazan a los actuales.
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {TODOS_LOS_ROLES.map((rol) => (
              <label key={rol} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primario"
                  checked={seleccionados.includes(rol)}
                  onChange={() => alternarRol(rol)}
                />
                {ETIQUETAS_ROL[rol]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex justify-end gap-2">
          <Boton variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Guardar roles'}
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
