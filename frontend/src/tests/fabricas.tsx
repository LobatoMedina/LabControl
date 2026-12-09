import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { vi } from 'vitest';
import type { AuthContextValue } from '../contexts/AuthContext';
import type { PerfilUsuario } from '../types/api';

/** Perfil de prueba. Por defecto es un Estudiante activo llamado Ana Pérez. */
export function crearPerfil(sobrescribir: Partial<PerfilUsuario> = {}): PerfilUsuario {
  return {
    id: 1,
    nombre: 'Ana',
    apellido: 'Pérez',
    correo: 'ana@unihelp.edu',
    telefono: null,
    codigoInstitucional: 'EST-001',
    estado: 'ACTIVO',
    motivoBloqueo: null,
    ultimoAcceso: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    roles: ['ESTUDIANTE'],
    laboratorios: [],
    ...sobrescribir,
  };
}

/** Valor de AuthContext con funciones espía, para renderizar componentes sin AuthProvider real. */
export function proveedorSesion(
  usuario: PerfilUsuario | null,
  cargando = false,
): AuthContextValue & {
  iniciarSesion: ReturnType<typeof vi.fn>;
  cerrarSesion: ReturnType<typeof vi.fn>;
  actualizarUsuario: ReturnType<typeof vi.fn>;
} {
  return {
    usuario,
    cargando,
    iniciarSesion: vi.fn(),
    cerrarSesion: vi.fn(),
    actualizarUsuario: vi.fn(),
  };
}

/** Error de Axios con el cuerpo `{ error: { codigo, mensaje, detalles } }` de la API. */
export function errorApi(
  status: number,
  mensaje: string,
  codigo = 'ERROR',
  detalles?: unknown,
): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  const respuesta = {
    status,
    statusText: '',
    headers: {},
    config,
    data: { error: { codigo, mensaje, detalles } },
  } as AxiosResponse;
  return new AxiosError(mensaje, codigo, config, undefined, respuesta);
}
