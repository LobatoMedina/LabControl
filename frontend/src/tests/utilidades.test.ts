import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it } from 'vitest';
import { anadirToken, CLAVE_TOKEN, guardarToken } from '../api/axios';
import { crearPerfil, errorApi } from './fabricas';
import { erroresDeCampo, mensajeDeError } from '../utils/errores';
import { tieneAlgunRol } from '../utils/roles';

describe('anadirToken (interceptor de Axios)', () => {
  it('añade la cabecera Authorization cuando hay sesión', () => {
    guardarToken('jwt-de-prueba');
    const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;

    anadirToken(config);

    expect(config.headers.get('Authorization')).toBe('Bearer jwt-de-prueba');
  });

  it('no añade cabecera cuando no hay token guardado', () => {
    localStorage.removeItem(CLAVE_TOKEN);
    const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;

    anadirToken(config);

    expect(config.headers.has('Authorization')).toBe(false);
  });
});

describe('mensajeDeError', () => {
  it('muestra el mensaje en español que devuelve la API', () => {
    const error = errorApi(401, 'Correo o contraseña incorrectos.', 'CREDENCIALES_INVALIDAS');

    expect(mensajeDeError(error)).toBe('Correo o contraseña incorrectos.');
  });

  it('avisa de falta de conexión cuando no hay respuesta', () => {
    const sinRespuesta = errorApi(0, 'Network Error');
    sinRespuesta.response = undefined;

    expect(mensajeDeError(sinRespuesta)).toMatch(/No se pudo conectar/);
  });

  it('devuelve un mensaje genérico para errores que no son de la API', () => {
    expect(mensajeDeError(new Error('algo'))).toMatch(/inesperado/);
  });
});

describe('erroresDeCampo', () => {
  it('convierte los detalles de validación en un mapa campo → mensaje', () => {
    const error = errorApi(400, 'Datos no válidos', 'VALIDACION_ERROR', [
      { campo: 'correo', mensaje: 'Correo no válido.' },
      { campo: 'contrasena', mensaje: 'Demasiado corta.' },
    ]);

    expect(erroresDeCampo(error)).toEqual({
      correo: 'Correo no válido.',
      contrasena: 'Demasiado corta.',
    });
  });
});

describe('tieneAlgunRol (espejo de checkRole)', () => {
  it('el ADMINISTRADOR pasa cualquier comprobación de rol', () => {
    const admin = crearPerfil({ roles: ['ADMINISTRADOR'] });

    expect(tieneAlgunRol(admin, ['AUDITOR'])).toBe(true);
  });

  it('un Estudiante no pasa una comprobación de ADMINISTRADOR', () => {
    expect(tieneAlgunRol(crearPerfil(), ['ADMINISTRADOR'])).toBe(false);
  });

  it('sin usuario nunca hay rol', () => {
    expect(tieneAlgunRol(null, ['ESTUDIANTE'])).toBe(false);
  });
});
