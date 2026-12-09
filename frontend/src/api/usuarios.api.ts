import type {
  EstadoUsuario,
  PerfilUsuario,
  RespuestaDato,
  RespuestaLista,
  RolCodigo,
} from '../types/api';
import clienteApi from './axios';

/** Datos que el propio usuario puede cambiar (PUT /api/usuarios/me). */
export interface DatosPerfilPropio {
  nombre?: string;
  apellido?: string;
  telefono?: string | null;
  contrasenaActual?: string;
  contrasenaNueva?: string;
}

export interface FiltrosUsuarios {
  pagina: number;
  porPagina: number;
  estado?: EstadoUsuario;
  rol?: RolCodigo;
  busqueda?: string;
}

/** POST /api/usuarios (solo ADMINISTRADOR). */
export interface DatosNuevoUsuario {
  nombre: string;
  apellido: string;
  correo: string;
  contrasena: string;
  telefono?: string;
  codigoInstitucional?: string;
  roles: RolCodigo[];
}

/** PUT /api/usuarios/:id. `null` borra teléfono o código institucional. */
export interface DatosEdicionUsuario {
  nombre?: string;
  apellido?: string;
  correo?: string;
  telefono?: string | null;
  codigoInstitucional?: string | null;
  contrasena?: string;
}

export async function obtenerMiPerfil(): Promise<PerfilUsuario> {
  const { data } = await clienteApi.get<RespuestaDato<PerfilUsuario>>('/usuarios/me');
  return data.data;
}

export async function actualizarMiPerfil(datos: DatosPerfilPropio): Promise<PerfilUsuario> {
  const { data } = await clienteApi.put<RespuestaDato<PerfilUsuario>>('/usuarios/me', datos);
  return data.data;
}

export async function listarUsuarios(
  filtros: FiltrosUsuarios,
): Promise<RespuestaLista<PerfilUsuario>> {
  const { data } = await clienteApi.get<RespuestaLista<PerfilUsuario>>('/usuarios', {
    params: filtros,
  });
  return data;
}

export async function crearUsuario(datos: DatosNuevoUsuario): Promise<PerfilUsuario> {
  const { data } = await clienteApi.post<RespuestaDato<PerfilUsuario>>('/usuarios', datos);
  return data.data;
}

export async function actualizarUsuario(
  id: number,
  datos: DatosEdicionUsuario,
): Promise<PerfilUsuario> {
  const { data } = await clienteApi.put<RespuestaDato<PerfilUsuario>>(`/usuarios/${id}`, datos);
  return data.data;
}

/** Reemplaza el conjunto completo de roles del usuario. */
export async function cambiarRoles(id: number, roles: RolCodigo[]): Promise<PerfilUsuario> {
  const { data } = await clienteApi.put<RespuestaDato<PerfilUsuario>>(`/usuarios/${id}/rol`, {
    roles,
  });
  return data.data;
}

export async function cambiarEstado(
  id: number,
  estado: EstadoUsuario,
  motivo?: string,
): Promise<PerfilUsuario> {
  const { data } = await clienteApi.patch<RespuestaDato<PerfilUsuario>>(
    `/usuarios/${id}/estado`,
    motivo ? { estado, motivo } : { estado },
  );
  return data.data;
}
