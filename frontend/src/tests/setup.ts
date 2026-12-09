import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest se ejecuta sin `globals`, así que la limpieza del DOM entre pruebas se declara aquí.
afterEach(() => {
  cleanup();
  localStorage.clear();
});
