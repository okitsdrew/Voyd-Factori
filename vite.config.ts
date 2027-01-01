import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the build works at github.io/Voyd-Factori/ and anywhere else.
  base: './',
  // Phaser alone is over the default warning size.
  build: { chunkSizeWarningLimit: 2000 },
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'] },
});
