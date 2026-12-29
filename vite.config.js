import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  optimizeDeps: {
    exclude: ['node-unrar-js'],
  },
  assetsInclude: ['**/*.wasm'],
  server: {
    port: 5173,
    host: true,
  },
});
