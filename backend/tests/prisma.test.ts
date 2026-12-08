/**
 * B2.02 — Módulo de conexión singleton (backend/prisma/prisma.ts).
 * Test unitario: @prisma/client se sustituye por un cliente falso, no necesita PostgreSQL.
 */
import type { PrismaClient } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const falso = vi.hoisted(() => {
  const instancias: Array<{ opciones: unknown }> = [];
  class PrismaClientFalso {
    opciones: unknown;
    $queryRaw = vi.fn();
    constructor(opciones?: unknown) {
      this.opciones = opciones;
      instancias.push(this);
    }
  }
  return { instancias, PrismaClientFalso };
});

vi.mock('@prisma/client', () => ({ PrismaClient: falso.PrismaClientFalso }));

const globalPrueba = globalThis as unknown as { prisma?: unknown };

async function importarModulo() {
  vi.resetModules();
  return import('../prisma/prisma');
}

beforeEach(() => {
  delete globalPrueba.prisma;
  falso.instancias.length = 0;
});

afterEach(() => {
  vi.unstubAllEnvs();
  delete globalPrueba.prisma;
});

describe('nivelesDeLog', () => {
  it('devuelve los niveles de log adecuados para cada entorno', async () => {
    const { nivelesDeLog } = await importarModulo();

    expect(nivelesDeLog('production')).toEqual(['warn', 'error']);
    expect(nivelesDeLog('test')).toEqual(['error']);
    expect(nivelesDeLog('development')).toEqual(['query', 'warn', 'error']);
    expect(nivelesDeLog(undefined)).toEqual(['query', 'warn', 'error']);
  });
});

describe('cliente singleton', () => {
  it('crea una sola instancia aunque el módulo se evalúe varias veces (dev/test)', async () => {
    const primera = await importarModulo();
    const segunda = await importarModulo();

    expect(falso.instancias).toHaveLength(1);
    expect(segunda.prisma).toBe(primera.prisma);
    expect(primera.default).toBe(primera.prisma);
    expect(globalPrueba.prisma).toBe(primera.prisma);
  });

  it('configura el log según NODE_ENV (en test solo errores)', async () => {
    await importarModulo();

    expect(falso.instancias[0]?.opciones).toEqual({ log: ['error'] });
  });

  it('en producción no guarda la instancia en globalThis', async () => {
    vi.stubEnv('NODE_ENV', 'production');

    const { prisma } = await importarModulo();

    expect(prisma).toBeInstanceOf(falso.PrismaClientFalso);
    expect(globalPrueba.prisma).toBeUndefined();
    expect(falso.instancias[0]?.opciones).toEqual({ log: ['warn', 'error'] });
  });
});

describe('verificarConexion', () => {
  it('ejecuta SELECT 1 con el cliente recibido', async () => {
    const { verificarConexion } = await importarModulo();
    const queryRaw = vi.fn().mockResolvedValue([{ '?column?': 1 }]);

    await expect(
      verificarConexion({ $queryRaw: queryRaw } as unknown as PrismaClient),
    ).resolves.toBeUndefined();

    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(Array.from(queryRaw.mock.calls[0]?.[0] as TemplateStringsArray)).toEqual(['SELECT 1']);
  });

  it('usa el cliente singleton por defecto', async () => {
    const { prisma, verificarConexion } = await importarModulo();
    const queryRaw = (prisma as unknown as { $queryRaw: ReturnType<typeof vi.fn> }).$queryRaw;
    queryRaw.mockResolvedValue([]);

    await verificarConexion();

    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('propaga el error si PostgreSQL no responde', async () => {
    const { verificarConexion } = await importarModulo();
    const error = new Error("Can't reach database server");
    const queryRaw = vi.fn().mockRejectedValue(error);

    await expect(verificarConexion({ $queryRaw: queryRaw } as unknown as PrismaClient)).rejects.toBe(
      error,
    );
  });
});
