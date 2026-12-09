/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base de la API. Por defecto `/api` (el proxy de Vite la reenvía al backend). */
  readonly VITE_API_URL?: string;
}
