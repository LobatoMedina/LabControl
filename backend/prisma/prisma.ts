/**
 * UniHelp — Cliente Prisma compartido (Tarea B2.02).
 *
 * Exporta UNA sola instancia de PrismaClient para todo el backend (servicios, seed y tests de
 * integración). Uso desde src/:  import { prisma } from '../prisma/prisma';
 *
 * - Fuera de producción la instancia se guarda en `globalThis`: la recarga en caliente de
 *   `tsx watch` (o `vi.resetModules()` en los tests) vuelve a evaluar este módulo, pero reutiliza
 *   el cliente existente en lugar de abrir un pool de conexiones nuevo en cada recarga.
 * - Los niveles de log dependen de NODE_ENV (ver nivelesDeLog).
 * - La URL de conexión la lee Prisma de env("DATABASE_URL") (schema.prisma). Este módulo no
 *   importa src/config/env.ts a propósito: así el seed y los tests pueden usarlo sin tener que
 *   definir el resto de variables de la API (JWT, SMTP...).
 */
import { PrismaClient, type Prisma } from '@prisma/client';

type Entorno = string | undefined;

/** Niveles de log de Prisma según el entorno. */
export function nivelesDeLog(entorno: Entorno = process.env.NODE_ENV): Prisma.LogLevel[] {
  switch (entorno) {
    case 'production':
      return ['warn', 'error'];
    case 'test':
      return ['error'];
    default:
      // development (o NODE_ENV sin definir): se ven las consultas SQL.
      return ['query', 'warn', 'error'];
  }
}

const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient =
  globalParaPrisma.prisma ?? new PrismaClient({ log: nivelesDeLog() });

if (process.env.NODE_ENV !== 'production') {
  globalParaPrisma.prisma = prisma;
}

/**
 * Comprueba que PostgreSQL responde ejecutando `SELECT 1`.
 * Lanza el error de Prisma si no hay conexión (lo usa server.ts al arrancar).
 */
export async function verificarConexion(cliente: PrismaClient = prisma): Promise<void> {
  await cliente.$queryRaw`SELECT 1`;
}

export default prisma;
