import { useState, type FormEvent } from 'react';
import { aValorDatetimeLocal } from '../../utils/fechas';
import { ETIQUETAS_ROL, type RolSolicitante } from '../../utils/roles';
import { Boton } from '../comun/Boton';
import { Campo } from '../comun/Campo';

/** Lo que el usuario escribe. `fechaLocal` es el valor de un `datetime-local` (hora del navegador). */
export interface DatosFormularioPrestamo {
  fechaLocal: string;
  proposito: string;
  /** Solo se usa si el usuario es Estudiante y Docente a la vez. */
  rolSolicitante: '' | RolSolicitante;
}

export const DATOS_PRESTAMO_VACIOS: DatosFormularioPrestamo = {
  fechaLocal: '',
  proposito: '',
  rolSolicitante: '',
};

const MAX_PROPOSITO = 255;

interface FormularioPrestamoProps {
  valorInicial: DatosFormularioPrestamo;
  /** Roles solicitantes del usuario. Con más de uno hay que elegir con cuál se solicita (Conflicto 3). */
  rolesDisponibles: RolSolicitante[];
  /** Impide continuar mientras haya recursos no disponibles en la selección. */
  bloqueado: boolean;
  onRevisar: (datos: DatosFormularioPrestamo) => void;
}

function validar(
  datos: DatosFormularioPrestamo,
  rolesDisponibles: RolSolicitante[],
): Record<string, string> {
  const errores: Record<string, string> = {};

  if (!datos.fechaLocal) {
    errores.fechaLocal = 'Indica la fecha y hora de devolución.';
  } else {
    const fecha = new Date(datos.fechaLocal);
    if (Number.isNaN(fecha.getTime())) {
      errores.fechaLocal = 'La fecha de devolución no es válida.';
    } else if (fecha.getTime() <= Date.now()) {
      errores.fechaLocal = 'La fecha de devolución debe ser posterior a este momento.';
    }
  }

  if (datos.proposito.trim().length > MAX_PROPOSITO) {
    errores.proposito = `El propósito admite como máximo ${MAX_PROPOSITO} caracteres.`;
  }

  if (rolesDisponibles.length > 1 && !datos.rolSolicitante) {
    errores.rolSolicitante = 'Indica con qué rol haces la solicitud.';
  }

  return errores;
}

/**
 * Formulario de la solicitud (H8.02): fecha de devolución esperada, propósito y, si hace falta, el
 * rol solicitante. Valida en el cliente antes de pasar al resumen; el backend vuelve a validar
 * (p. ej. el plazo máximo según el rol).
 */
export function FormularioPrestamo({
  valorInicial,
  rolesDisponibles,
  bloqueado,
  onRevisar,
}: FormularioPrestamoProps) {
  const [datos, setDatos] = useState<DatosFormularioPrestamo>(valorInicial);
  const [errores, setErrores] = useState<Record<string, string>>({});

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const nuevos = validar(datos, rolesDisponibles);
    setErrores(nuevos);
    if (Object.keys(nuevos).length === 0) {
      onRevisar(datos);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="tarjeta space-y-4" aria-label="Datos de la solicitud">
      <h2 className="text-xl">Datos de la solicitud</h2>

      <Campo
        etiqueta="Fecha y hora de devolución"
        type="datetime-local"
        min={aValorDatetimeLocal(new Date())}
        value={datos.fechaLocal}
        onChange={(e) => setDatos({ ...datos, fechaLocal: e.target.value })}
        error={errores.fechaLocal}
        ayuda="Debe ser posterior a este momento. El plazo máximo depende de tu rol."
        required
      />

      <Campo
        etiqueta="Propósito (opcional)"
        type="text"
        value={datos.proposito}
        onChange={(e) => setDatos({ ...datos, proposito: e.target.value })}
        error={errores.proposito}
        ayuda="Por ejemplo: práctica de redes, proyecto final."
      />

      {rolesDisponibles.length > 1 && (
        <div className="flex flex-col gap-1">
          <label htmlFor="rol-solicitante" className="text-sm font-medium text-tinta">
            Rol con el que solicitas
          </label>
          <select
            id="rol-solicitante"
            className={`campo ${errores.rolSolicitante ? 'border-error' : ''}`}
            value={datos.rolSolicitante}
            aria-invalid={errores.rolSolicitante ? true : undefined}
            aria-describedby={errores.rolSolicitante ? 'rol-solicitante-error' : undefined}
            onChange={(e) =>
              setDatos({ ...datos, rolSolicitante: e.target.value as DatosFormularioPrestamo['rolSolicitante'] })
            }
          >
            <option value="">Selecciona un rol…</option>
            {rolesDisponibles.map((rol) => (
              <option key={rol} value={rol}>
                {ETIQUETAS_ROL[rol]}
              </option>
            ))}
          </select>
          {errores.rolSolicitante && (
            <p id="rol-solicitante-error" className="text-sm text-error">
              {errores.rolSolicitante}
            </p>
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        <Boton type="submit" disabled={bloqueado}>
          Revisar solicitud
        </Boton>
        {bloqueado && (
          <p className="text-sm text-silenciado">Quita los recursos no disponibles para continuar.</p>
        )}
      </div>
    </form>
  );
}
