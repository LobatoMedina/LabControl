import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { registrarCuenta } from '../../api/auth.api';
import { useAuth } from '../../hooks/useAuth';
import { erroresDeCampo, mensajeDeError } from '../../utils/errores';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';
import { Campo } from '../comun/Campo';

// Mismas reglas que contrasenaDto del backend (auth.dto.ts). Se repiten para avisar antes de enviar.
const REGLAS_CONTRASENA = {
  minimo: 8,
  maximo: 72,
};

type CampoFormulario =
  | 'nombre'
  | 'apellido'
  | 'correo'
  | 'telefono'
  | 'codigoInstitucional'
  | 'contrasena'
  | 'confirmacion';

type Errores = Partial<Record<CampoFormulario, string>>;

export function RegisterForm() {
  const { iniciarSesion } = useAuth();
  const navigate = useNavigate();
  const [valores, setValores] = useState<Record<CampoFormulario, string>>({
    nombre: '',
    apellido: '',
    correo: '',
    telefono: '',
    codigoInstitucional: '',
    contrasena: '',
    confirmacion: '',
  });
  const [errores, setErrores] = useState<Errores>({});
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function actualizar(campo: CampoFormulario, valor: string) {
    setValores((anterior) => ({ ...anterior, [campo]: valor }));
  }

  function validar(): Errores {
    const nuevos: Errores = {};
    if (!valores.nombre.trim()) nuevos.nombre = 'Escribe tu nombre.';
    if (!valores.apellido.trim()) nuevos.apellido = 'Escribe tu apellido.';
    if (!/^\S+@\S+\.\S+$/.test(valores.correo.trim())) {
      nuevos.correo = 'Escribe un correo con formato válido.';
    }
    if (valores.telefono.trim() && !/^[0-9+()\s-]+$/.test(valores.telefono.trim())) {
      nuevos.telefono = 'El teléfono solo puede contener números, espacios y + ( ) -.';
    }
    const { contrasena, confirmacion } = valores;
    if (contrasena.length < REGLAS_CONTRASENA.minimo) {
      nuevos.contrasena = `La contraseña debe tener al menos ${REGLAS_CONTRASENA.minimo} caracteres.`;
    } else if (contrasena.length > REGLAS_CONTRASENA.maximo) {
      nuevos.contrasena = `La contraseña debe tener como máximo ${REGLAS_CONTRASENA.maximo} caracteres.`;
    } else if (!/[A-Za-z]/.test(contrasena) || !/\d/.test(contrasena)) {
      nuevos.contrasena = 'La contraseña debe contener al menos una letra y un número.';
    }
    if (confirmacion !== contrasena) {
      nuevos.confirmacion = 'Las contraseñas no coinciden.';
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
      const telefono = valores.telefono.trim();
      const codigoInstitucional = valores.codigoInstitucional.trim();
      const sesion = await registrarCuenta({
        nombre: valores.nombre.trim(),
        apellido: valores.apellido.trim(),
        correo: valores.correo.trim(),
        contrasena: valores.contrasena,
        telefono: telefono || undefined,
        codigoInstitucional: codigoInstitucional || undefined,
      });
      iniciarSesion(sesion.token, sesion.usuario);
      navigate('/inicio', { replace: true });
    } catch (error) {
      // Los errores de campo del servidor (p. ej. correo duplicado) se muestran junto al campo.
      const porCampo = erroresDeCampo(error);
      setErrores((anterior) => ({ ...anterior, ...porCampo }));
      setErrorServidor(mensajeDeError(error));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4 sm:grid-cols-2">
      {errorServidor && (
        <div className="sm:col-span-2">
          <Alerta tipo="error">{errorServidor}</Alerta>
        </div>
      )}
      <Campo
        etiqueta="Nombre"
        name="nombre"
        autoComplete="given-name"
        value={valores.nombre}
        onChange={(e) => actualizar('nombre', e.target.value)}
        error={errores.nombre}
      />
      <Campo
        etiqueta="Apellido"
        name="apellido"
        autoComplete="family-name"
        value={valores.apellido}
        onChange={(e) => actualizar('apellido', e.target.value)}
        error={errores.apellido}
      />
      <div className="sm:col-span-2">
        <Campo
          etiqueta="Correo institucional"
          name="correo"
          type="email"
          autoComplete="email"
          value={valores.correo}
          onChange={(e) => actualizar('correo', e.target.value)}
          error={errores.correo}
        />
      </div>
      <Campo
        etiqueta="Teléfono (opcional)"
        name="telefono"
        type="tel"
        autoComplete="tel"
        value={valores.telefono}
        onChange={(e) => actualizar('telefono', e.target.value)}
        error={errores.telefono}
      />
      <Campo
        etiqueta="Código institucional (opcional)"
        name="codigoInstitucional"
        value={valores.codigoInstitucional}
        onChange={(e) => actualizar('codigoInstitucional', e.target.value)}
        error={errores.codigoInstitucional}
      />
      <Campo
        etiqueta="Contraseña"
        name="contrasena"
        type="password"
        autoComplete="new-password"
        ayuda="Mínimo 8 caracteres, con al menos una letra y un número."
        value={valores.contrasena}
        onChange={(e) => actualizar('contrasena', e.target.value)}
        error={errores.contrasena}
      />
      <Campo
        etiqueta="Repetir contraseña"
        name="confirmacion"
        type="password"
        autoComplete="new-password"
        value={valores.confirmacion}
        onChange={(e) => actualizar('confirmacion', e.target.value)}
        error={errores.confirmacion}
      />
      <div className="sm:col-span-2">
        <Boton type="submit" disabled={enviando}>
          {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
        </Boton>
      </div>
    </form>
  );
}
