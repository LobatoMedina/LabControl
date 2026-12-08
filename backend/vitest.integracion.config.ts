import { defineConfig } from 'vitest/config';

// Tests de integración: requieren PostgreSQL accesible en DATABASE_URL
// (por ejemplo, `docker compose up -d db`). Se ejecutan con `npm run test:integracion`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integracion/**/*.test.ts'],
    // Variables de entorno de prueba (JWT_SECRET) para tests que usen la app (Parte 3).
    setupFiles: ['tests/setup.ts'],
    // Comparten una única base de datos: se ejecutan en serie para evitar interferencias.
    fileParallelism: false,
    passWithNoTests: true,
    testTimeout: 20000,
  },
});
