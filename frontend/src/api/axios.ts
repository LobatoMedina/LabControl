import axios, { type InternalAxiosRequestConfig } from 'axios';

/** Clave de localStorage donde se guarda el JWT. */
export const CLAVE_TOKEN = 'unihelp.token';
/** Evento que se lanza cuando la API responde 401 a una petición con sesión. */
export const EVENTO_SESION_CADUCADA = 'unihelp:sesion-caducada';

/** Rutas que responden 401 por credenciales y no por sesión caducada. */
const RUTAS_SIN_SESION = ['/auth/login', '/auth/register'];

export const obtenerToken = (): string | null => localStorage.getItem(CLAVE_TOKEN);
export const guardarToken = (token: string): void => localStorage.setItem(CLAVE_TOKEN, token);
export const borrarToken = (): void => localStorage.removeItem(CLAVE_TOKEN);

/** Interceptor de petición: añade `Authorization: Bearer <jwt>` si hay sesión. */
export function anadirToken(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  const token = obtenerToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
}

function esRutaSinSesion(url: string | undefined): boolean {
  return RUTAS_SIN_SESION.some((ruta) => url?.endsWith(ruta));
}

export const clienteApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

clienteApi.interceptors.request.use(anadirToken);

// Ante un 401 de una petición con sesión, se cierra la sesión local (AuthContext escucha el evento).
clienteApi.interceptors.response.use(
  (respuesta) => respuesta,
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !esRutaSinSesion(error.config?.url)
    ) {
      borrarToken();
      window.dispatchEvent(new Event(EVENTO_SESION_CADUCADA));
    }
    return Promise.reject(error);
  },
);

export default clienteApi;
