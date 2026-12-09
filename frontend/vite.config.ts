import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// En Docker, docker-compose.yml fija VITE_PROXY_TARGET=http://backend:3000 (decisión 10 del HANDOFF).
const destinoProxy = process.env.VITE_PROXY_TARGET ?? 'http://localhost:3000';

const proxy = { '/api': { target: destinoProxy, changeOrigin: true } };

export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173, proxy, allowedHosts: true },
  preview: { host: true, port: 5173, proxy, allowedHosts: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/tests/**/*.test.{ts,tsx}'],
    css: false,
  },
});
