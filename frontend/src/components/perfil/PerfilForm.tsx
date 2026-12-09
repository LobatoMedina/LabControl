import { useState, type FormEvent } from 'react';
import { actualizarMiPerfil, type DatosPerfilPropio } from '../../api/usuarios.api';
import { erroresDeCampo, mensajeDeError } from '../../utils/errores';
import type { PerfilUsuario } from '../../types/api';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';
import { Campo } from '../comun/Campo';

interface PerfilFormProps {
  perfil: PerfilUsuario;
  onGuardado: (perfil: PerfilUsuario) => void;
}

type CampoPerfil = 'nombre' | 'apellido' | 'telefono' | 'contrasenaActual' | 'contrasenaNueva' | 'confirmacion';
type Errores = Partial<Record<CampoPerfil, string>>;

/** Edición del perfil propio. Los cambios de correo y código institucional son del administrador. */
export function PerfilForm({ perfil, onGuardado }: PerfilFormProps) {
  const [nombre, setNombre] = useState(perfil.nombre);
  const [apellido, setApellido] = useState(perfil.apellido);
  const [telefono, setTelefono] = useState(perfil.telefono ?? '');
  const [contrasenaActual, setContrasenaActual] = useState('');
  const [contrasenaNueva, setContrasenaNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [errores, setErrores] = useState<Errores>({});
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function validar(): Errores {
    const nuevos: Errores = {};
    if (!nombre.trim()) nuevos.nombre = 'El nombre no puede estar vacío.';
    if (!apellido.trim()) nuevos.apellido = 'El apellido no puede estar vacío.';
    if (telefono.trim() && !/^[0-9+()\s-]+$/.test(telefono.trim())) {
      nuevos.telefono = 'El teléfono solo puede contener números, espacios y + ( ) -.';
    }
    if (contrasenaNueva) {
      if (!contrasenaActual) {
        nuevos.contrasenaActual = 'Para cambiar la contraseña escribe la actual.';
      }
      if (contrasenaNueva.length < 8) {
        nuevos.contrasenaNueva = 'La contraseña nueva debe tener al menos 8 caracteres.';
      } else if (!/[A-Za-z]/.test(contrasenaNueva) || !/\d/.test(contrasenaNueva)) {
        nuevos.contrasenaNueva = 'La contraseña nueva debe contener una letra y un número.';
      }
      if (confirmacion !== contrasenaNueva) {
        nuevos.confirmacion = 'Las contraseñas nuevas no coinciden.';
      }
    }
    return nuevos;
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setMensajeExito(null);
    setErrorServidor(null);
    const nuevos = validar();
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) {
      return;
    }

    const datos: DatosPerfilPropio = {
      nombre: nombre.trim(),
      apellido: apellido.trim(),
      telefono: telefono.trim() ? telefono.trim() : null,
    };
    if (contrasenaNueva) {
      datos.contrasenaActual = contrasenaActual;
      datos.contrasenaNueva = contrasenaNueva;
    }

    setEnviando(true);
    try {
      const actualizado = await actualizarMiPerfil(datos);
      onGuardado(actualizado);
      setContrasenaActual('');
      setContrasenaNueva('');
      setConfirmacion('');
      setMensajeExito('Perfil actualizado.');
    } catch (error) {
      setErrores((anterior) => ({ ...anterior, ...erroresDeCampo(error) }));
      setErrorServidor(mensajeDeError(error));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4 sm:grid-cols-2">
      {mensajeExito && <div className="sm:col-span-2"><Alerta tipo="exito">{mensajeExito}</Alerta></div>}
      {errorServidor && <div className="sm:col-span-2"><Alerta tipo="error">{errorServidor}</Alerta></div>}

      <Campo etiqueta="Nombre" name="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} />
      <Campo etiqueta="Apellido" name="apellido" value={apellido} onChange={(e) => setApellido(e.target.value)} error={errores.apellido} />
      <Campo etiqueta="Correo" name="correo" value={perfil.correo} readOnly disabled ayuda="Solo el administrador puede cambiar el correo." />
      <Campo etiqueta="Código institucional" name="codigoInstitucional" value={perfil.codigoInstitucional ?? 'Sin asignar'} readOnly disabled />
      <Campo etiqueta="Teléfono" name="telefono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} error={errores.telefono} />

      <fieldset className="sm:col-span-2 grid gap-4 border-t border-borde pt-4 sm:grid-cols-2">
        <legend className="mb-2 text-base font-semibold">Cambiar contraseña (opcional)</legend>
        <Campo etiqueta="Contraseña actual" name="contrasenaActual" type="password" autoComplete="current-password" value={contrasenaActual} onChange={(e) => setContrasenaActual(e.target.value)} error={errores.contrasenaActual} />
        <span className="hidden sm:block" aria-hidden="true" />
        <Campo etiqueta="Contraseña nueva" name="contrasenaNueva" type="password" autoComplete="new-password" value={contrasenaNueva} onChange={(e) => setContrasenaNueva(e.target.value)} error={errores.contrasenaNueva} />
        <Campo etiqueta="Repetir contraseña nueva" name="confirmacion" type="password" autoComplete="new-password" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} error={errores.confirmacion} />
      </fieldset>

      <div className="sm:col-span-2">
        <Boton type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Guardar cambios'}
        </Boton>
      </div>
    </form>
  );
}
