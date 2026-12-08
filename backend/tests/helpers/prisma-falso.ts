/**
 * Cliente Prisma falso para tests unitarios de la API (sin PostgreSQL).
 *
 * Uso en un archivo de test:
 *
 *   vi.mock('../prisma/prisma', async () => {
 *     const { crearPrismaFalso } = await import('./helpers/prisma-falso');
 *     return { prisma: crearPrismaFalso() };
 *   });
 *   import { prisma } from '../prisma/prisma';
 *   const db = prisma as unknown as PrismaFalso;
 *   beforeEach(() => reiniciarPrismaFalso(db));
 *
 * Las partes siguientes pueden añadir aquí los modelos que necesiten (con `modeloFalso()`).
 * Las transacciones interactivas reciben el mismo cliente falso: `tx.prestamo.updateMany` es el
 * mismo mock que `prisma.prestamo.updateMany`.
 */
import { vi } from 'vitest';

/** Métodos de lectura y escritura habituales de un modelo (todos `vi.fn()`). */
function modeloFalso() {
  return {
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  };
}

export function crearPrismaFalso() {
  return {
    // Parte 3 (C3.01–C3.03)
    usuario: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    rol: { findMany: vi.fn() },
    usuarioRol: { deleteMany: vi.fn(), createMany: vi.fn() },
    // Parte 4 (D4.01–D4.02)
    categoria: modeloFalso(),
    laboratorio: modeloFalso(),
    laboratorioEncargado: modeloFalso(),
    recurso: modeloFalso(),
    // Parte 5 (E5.01–E5.03); la Parte 4 ya usaba prestamo.count y detallePrestamo.findMany.
    detallePrestamo: modeloFalso(),
    prestamo: modeloFalso(),
    mora: modeloFalso(),
    incidencia: modeloFalso(),
    configuracionSistema: modeloFalso(),
    $transaction: vi.fn(),
  };
}

export type PrismaFalso = ReturnType<typeof crearPrismaFalso>;

/**
 * Borra llamadas e implementaciones de todos los mocks y hace que `$transaction(fn)` ejecute el
 * callback con el mismo cliente falso (como una transacción interactiva).
 */
export function reiniciarPrismaFalso(db: PrismaFalso): void {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (fn: (tx: PrismaFalso) => unknown) => fn(db));
}
