import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { borrarToken, EVENTO_SESION_CADUCADA, guardarToken, obtenerToken } from '../api/axios';
import { obtenerMiPerfil } from '../api/usuarios.api';
import type { PerfilUsuario } from '../types/api';

export interface AuthContextValue {
  /** Usuario autenticado o `null` si no hay sesión. */
  usuario: PerfilUsuario | null;
  /** `true` mientras se recupera el perfil con el token guardado al cargar la app. */
  cargando: boolean;
  iniciarSesion: (token: string, usuario: PerfilUsuario) => void;
  cerrarSesion: () => void;
  actualizarUsuario: (usuario: PerfilUsuario) => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** Estado global de sesión (CONVENCIONES §4: Context API). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<PerfilUsuario | null>(null);
  const [cargando, setCargando] = useState<boolean>(() => obtenerToken() !== null);

  // Al cargar la app, si hay token se recupera el perfil. Si el token ya no sirve, se borra.
  useEffect(() => {
    if (!obtenerToken()) {
      return undefined;
    }
    let cancelado = false;
    obtenerMiPerfil()
      .then((perfil) => {
        if (!cancelado) setUsuario(perfil);
      })
      .catch(() => {
        borrarToken();
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  // El interceptor de Axios avisa cuando la API responde 401 con sesión: se limpia el usuario.
  useEffect(() => {
    const alCaducar = () => setUsuario(null);
    window.addEventListener(EVENTO_SESION_CADUCADA, alCaducar);
    return () => window.removeEventListener(EVENTO_SESION_CADUCADA, alCaducar);
  }, []);

  const iniciarSesion = useCallback((token: string, perfil: PerfilUsuario) => {
    guardarToken(token);
    setUsuario(perfil);
    setCargando(false);
  }, []);

  const cerrarSesion = useCallback(() => {
    borrarToken();
    setUsuario(null);
  }, []);

  const actualizarUsuario = useCallback((perfil: PerfilUsuario) => setUsuario(perfil), []);

  const valor = useMemo(
    () => ({ usuario, cargando, iniciarSesion, cerrarSesion, actualizarUsuario }),
    [usuario, cargando, iniciarSesion, cerrarSesion, actualizarUsuario],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}
