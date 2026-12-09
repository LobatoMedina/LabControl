import type { PerfilUsuario } from '../../types/api';
import { Boton } from '../comun/Boton';
import { ETIQUETAS_ESTADO, ETIQUETAS_ROL, nombreCompleto } from '../../utils/roles';

interface UsuarioRowProps {
  usuario: PerfilUsuario;
  /** Un administrador no puede desactivarse ni bloquearse a sí mismo (backend: Conflicto 8). */
  esUsuarioActual: boolean;
  onEditar: () => void;
  onRoles: () => void;
  onEstado: () => void;
}

const CLASES_ESTADO: Record<PerfilUsuario['estado'], string> = {
  ACTIVO: 'bg-exito/10 text-exito',
  INACTIVO: 'bg-papel-oscuro text-silenciado',
  BLOQUEADO: 'bg-error/10 text-error',
};

/** Fila de la tabla de usuarios con sus acciones. */
export function UsuarioRow({ usuario, esUsuarioActual, onEditar, onRoles, onEstado }: UsuarioRowProps) {
  const nombre = nombreCompleto(usuario);

  return (
    <tr className="border-t border-borde align-top">
      <td className="px-3 py-3">
        <p className="font-semibold text-tinta">{nombre}</p>
        <p className="text-sm text-silenciado">{usuario.correo}</p>
        {usuario.codigoInstitucional && (
          <p className="text-xs text-silenciado">Código: {usuario.codigoInstitucional}</p>
        )}
      </td>
      <td className="px-3 py-3">
        <ul className="flex flex-wrap gap-1">
          {usuario.roles.map((rol) => (
            <li key={rol} className="rounded-full bg-papel px-2 py-0.5 text-xs text-tinta">
              {ETIQUETAS_ROL[rol]}
            </li>
          ))}
        </ul>
      </td>
      <td className="px-3 py-3">
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${CLASES_ESTADO[usuario.estado]}`}>
          {ETIQUETAS_ESTADO[usuario.estado]}
        </span>
        {usuario.estado === 'BLOQUEADO' && usuario.motivoBloqueo && (
          <p className="mt-1 max-w-xs text-xs text-silenciado">Motivo: {usuario.motivoBloqueo}</p>
        )}
      </td>
      <td className="px-3 py-3 text-sm text-silenciado">
        {usuario.ultimoAcceso ? new Date(usuario.ultimoAcceso).toLocaleString('es') : 'Nunca'}
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-wrap justify-end gap-2">
          <Boton variante="secundario" onClick={onEditar} aria-label={`Editar a ${nombre}`}>
            Editar
          </Boton>
          <Boton variante="secundario" onClick={onRoles} aria-label={`Cambiar roles de ${nombre}`}>
            Roles
          </Boton>
          <Boton
            variante="secundario"
            onClick={onEstado}
            disabled={esUsuarioActual}
            aria-label={`Cambiar estado de ${nombre}`}
          >
            Estado
          </Boton>
        </div>
      </td>
    </tr>
  );
}
