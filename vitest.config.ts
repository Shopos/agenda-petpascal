import path from 'node:path';

import { defineConfig } from 'vitest/config';

/**
 * Pruebas puras (sin render) para la lógica del dominio: máscaras, peso,
 * medicación y resumen diario. Alias `@/` igual que en la app.
 */
export default defineConfig({
  test: {
    include: ['src/lib/__tests__/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), 'src'),
    },
  },
});
