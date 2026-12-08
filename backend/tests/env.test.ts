/**
 * C3.01 — Validación de variables de entorno (src/config/env.ts).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cargarEnv, obtenerEnv, reiniciarEnv } from '../src/config/env';

const SECRETO = 'un-secreto-de-prueba-suficientemente-largo';

afterEach(() => {
  vi.unstubAllEnvs();
  reiniciarEnv();
});

describe('cargarEnv', () => {
  it('exige JWT_SECRET', () => {
    expect(() => cargarEnv({})).toThrow(/JWT_SECRET es obligatoria/);
    expect(() => cargarEnv({ JWT_SECRET: '' })).toThrow(/JWT_SECRET/);
    expect(() => cargarEnv({ JWT_SECRET: 'corto' })).toThrow(/al menos 16 caracteres/);
  });

  it('aplica los valores por defecto (JWT_EXPIRES_IN = 8h, PUERTO = 3000)', () => {
    expect(cargarEnv({ JWT_SECRET: SECRETO, JWT_EXPIRES_IN: '' })).toEqual({
      NODE_ENV: 'development',
      PUERTO: 3000,
      JWT_SECRET: SECRETO,
      JWT_EXPIRES_IN: '8h',
    });
  });

  it('valida el formato de JWT_EXPIRES_IN y convierte PUERTO a número', () => {
    expect(() => cargarEnv({ JWT_SECRET: SECRETO, JWT_EXPIRES_IN: 'ocho horas' })).toThrow(
      /JWT_EXPIRES_IN/,
    );
    expect(cargarEnv({ JWT_SECRET: SECRETO, JWT_EXPIRES_IN: '30m', PUERTO: '8080' })).toMatchObject(
      { JWT_EXPIRES_IN: '30m', PUERTO: 8080 },
    );
  });
});

describe('obtenerEnv', () => {
  it('lee process.env una vez y se puede reiniciar', () => {
    vi.stubEnv('JWT_EXPIRES_IN', '45m');
    reiniciarEnv();
    expect(obtenerEnv().JWT_EXPIRES_IN).toBe('45m');

    vi.stubEnv('JWT_EXPIRES_IN', '2h');
    expect(obtenerEnv().JWT_EXPIRES_IN).toBe('45m');

    reiniciarEnv();
    expect(obtenerEnv().JWT_EXPIRES_IN).toBe('2h');
  });
});
