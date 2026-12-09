import { useState, type FormEvent } from 'react';
import {
  actualizarUsuario,
  crearUsuario,
  type DatosEdicionUsuario,
  type DatosNuevoUsuario,
} from '../../api/usuarios.api';
import type { PerfilUsuario, RolCodigo } from '../../types/api';
import { erroresDeCampo, mensajeDeError } from '../../utils/errores';
import { ETIQUETAS_ROL, TODOS_LOS_ROLES } from '../../utils/roles';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';
import { Campo } from '../comun/Campo';
import { Modal } from '../comun/Modal';

interface UsuarioFormModalProps {
  /** Sin usuario → alta. Con usuario → edición (los roles se cambian en su propio diálogo). */
  usuario?: PerfilUsuario;
  onGuardado: (usuario: PerfilUsuario) => void;
  onCerrar: () => void;
}

type CampoUsuario = 'nombre' | 'apellido' | 'correo' | 'telefono' | 'codigoInstitucional' | 'contrasena' | 'roles';
type Errores = Partial<Record<CampoUsuario, string>>;

/** Formulario de alta (ADMINISTRADOR) y edición de un usuario. */
export function UsuarioFormModal({ usuario, onGuardado, onCerrar }: UsuarioFormModalProps) {
  const esAlta = !usuario;
  const [nombre, setNombre] = useState(usuario?.nombre ?? '');
  const [apellido, setApellido] = useState(usuario?.apellido ?? '');
  const [correo, setCorreo] = useState(usuario?.correo ?? '');
  const [telefono, setTelefono] = useState(usuario?.telefono ?? '');
  const [codigoInstitucional, setCodigoInstitucional] = useState(usuario?.codigoInstitucional ?? '');
  const [contrasena, setContrasena] = useState('');
  const [roles, setRoles] = useState<RolCodigo[]>(['ESTUDIANTE']);
  const [errores, setErrores] = useState<Errores>({});
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function alternarRol(rol: RolCodigo) {
    setRoles((actuales) =>
      actuales.includes(rol) ? actuales.filter((r) => r !== rol) : [...actuales, rol],
    );
  }

  function validar(): Errores {
    const nuevos: Errores = {};
    if (!nombre.trim()) nuevos.nombre = 'Escribe el nombre.';
    if (!apellido.trim()) nuevos.apellido = 'Escribe el apellido.';
    if (!/^\S+@\S+\.\S+$/.test(correo.trim())) nuevos.correo = 'Escribe un correo con formato válido.';
    if (esAlta && contrasena.length < 8) {
      nuevos.contrasena = 'La contraseña debe tener al menos 8 caracteres.';
    } else if (contrasena && (!/[A-Za-z]/.test(contrasena) || !/\d/.test(contrasena))) {
      nuevos.contrasena = 'La contraseña debe contener una letra y un número.';
    }
    if (esAlta && roles.length === 0) {
      nuevos.roles = 'Asigna al menos un rol.';
    }
    return nuevos;
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorServidor(null);
    const nuevos = validar();
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) {
      return;
    }

    setEnviando(true);
    try {
      const telefonoLimpio = telefono.trim();
      const codigoLimpio = codigoInstitucional.trim();
      const resultado = esAlta
        ? await crearUsuario({
            nombre: nombre.trim(),
            apellido: apellido.trim(),
            correo: correo.trim(),
            contrasena,
            telefono: telefonoLimpio || undefined,
            codigoInstitucional: codigoLimpio || undefined,
            roles,
          } satisfies DatosNuevoUsuario)
        : await actualizarUsuario(usuario.id, {
            nombre: nombre.trim(),
            apellido: apellido.trim(),
            correo: correo.trim(),
            telefono: telefonoLimpio || null,
            codigoInstitucional: codigoLimpio || null,
            ...(contrasena ? { contrasena } : {}),
          } satisfies DatosEdicionUsuario);
      onGuardado(resultado);
    } catch (error) {
      setErrores((anterior) => ({ ...anterior, ...erroresDeCampo(error) }));
      setErrorServidor(mensajeDeError(error));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={esAlta ? 'Nuevo usuario' : `Editar a ${usuario.nombre} ${usuario.apellido}`} onCerrar={onCerrar}>
      <form onSubmit={enviar} noValidate className="grid gap-4 sm:grid-cols-2">
        {errorServidor && <div className="sm:col-span-2"><Alerta tipo="error">{errorServidor}</Alerta></div>}
        <Campo etiqueta="Nombre" name="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} />
        <Campo etiqueta="Apellido" name="apellido" value={apellido} onChange={(e) => setApellido(e.target.value)} error={errores.apellido} />
        <div className="sm:col-span-2">
          <Campo etiqueta="Correo" name="correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} error={errores.correo} />
        </div>
        <Campo etiqueta="Teléfono (opcional)" name="telefono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} error={errores.telefono} />
        <Campo etiqueta="Código institucional (opcional)" name="codigoInstitucional" value={codigoInstitucional} onChange={(e) => setCodigoInstitucional(e.target.value)} error={errores.codigoInstitucional} />
        <Campo
          etiqueta={esAlta ? 'Contraseña inicial' : 'Nueva contraseña (opcional)'}
          name="contrasena"
          type="password"
          autoComplete="new-password"
          ayuda="Mínimo 8 caracteres, con una letra y un número."
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          error={errores.contrasena}
        />

        {esAlta && (
          <fieldset className="sm:col-span-2" aria-describedby={errores.roles ? 'roles-error' : undefined}>
            <legend className="mb-2 text-sm font-medium">Roles</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {TODOS_LOS_ROLES.map((rol) => (
                <label key={rol} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primario"
                    checked={roles.includes(rol)}
                    onChange={() => alternarRol(rol)}
                  />
                  {ETIQUETAS_ROL[rol]}
                </label>
              ))}
            </div>
            {errores.roles && (
              <p id="roles-error" className="mt-2 text-sm text-error">
                {errores.roles}
              </p>
            )}
          </fieldset>
        )}

        <div className="flex justify-end gap-2 sm:col-span-2">
          <Boton variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" disabled={enviando}>
            {enviando ? 'Guardando…' : esAlta ? 'Crear usuario' : 'Guardar cambios'}
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
