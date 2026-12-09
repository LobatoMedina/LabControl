import type { PerfilUsuario, RespuestaDato } from '../types/api';
import clienteApi from './axios';

export interface RespuestaSesion {
  token: string;
  usuario: PerfilUsuario;
}

export interface DatosLogin {
  correo: string;
  contrasena: string;
}

/** Campos de POST /api/auth/register (la cuenta se crea ACTIVA con rol ESTUDIANTE). */
export interface DatosRegistro {
  nombre: string;
  apellido: string;
  correo: string;
  contrasena: string;
  telefono?: string;
  codigoInstitucional?: string;
}

export async function iniciarSesion(datos: DatosLogin): Promise<RespuestaSesion> {
  const { data } = await clienteApi.post<RespuestaDato<RespuestaSesion>>('/auth/login', datos);
  return data.data;
}

export async function registrarCuenta(datos: DatosRegistro): Promise<RespuestaSesion> {
  const { data } = await clienteApi.post<RespuestaDato<RespuestaSesion>>('/auth/register', datos);
  return data.data;
}
