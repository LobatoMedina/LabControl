import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { iniciarSesion as iniciarSesionApi } from '../../api/auth.api';
import { useAuth } from '../../hooks/useAuth';
import { mensajeDeError } from '../../utils/errores';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';
import { Campo } from '../comun/Campo';

type Errores = Partial<Record<'correo' | 'contrasena', string>>;

export function LoginForm() {
  const { iniciarSesion } = useAuth();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [errores, setErrores] = useState<Errores>({});
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function validar(): Errores {
    const nuevos: Errores = {};
    if (!correo.trim()) {
      nuevos.correo = 'Escribe tu correo.';
    } else if (!/^\S+@\S+\.\S+$/.test(correo.trim())) {
      nuevos.correo = 'El correo no tiene un formato válido.';
    }
    if (!contrasena) {
      nuevos.contrasena = 'Escribe tu contraseña.';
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
      const sesion = await iniciarSesionApi({ correo: correo.trim(), contrasena });
      iniciarSesion(sesion.token, sesion.usuario);
      navigate('/inicio', { replace: true });
    } catch (error) {
      setErrorServidor(mensajeDeError(error));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {errorServidor && <Alerta tipo="error">{errorServidor}</Alerta>}
      <Campo
        etiqueta="Correo"
        name="correo"
        type="email"
        autoComplete="username"
        value={correo}
        onChange={(e) => setCorreo(e.target.value)}
        error={errores.correo}
      />
      <Campo
        etiqueta="Contraseña"
        name="contrasena"
        type="password"
        autoComplete="current-password"
        value={contrasena}
        onChange={(e) => setContrasena(e.target.value)}
        error={errores.contrasena}
      />
      <Boton type="submit" disabled={enviando}>
        {enviando ? 'Entrando…' : 'Iniciar sesión'}
      </Boton>
    </form>
  );
}
