import { defineConfig } from 'vitest/config';

// Tests unitarios y de API: no necesitan base de datos (Prisma se mockea con vi.mock).
// Los tests que sí usan PostgreSQL van en tests/integracion/ (ver vitest.integracion.config.ts).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/integracion/**', 'node_modules/**', 'dist/**'],
    // Variables de entorno de prueba (JWT_SECRET) antes de cada archivo de test (Parte 3).
    setupFiles: ['tests/setup.ts'],
    restoreMocks: true,
  },
});
