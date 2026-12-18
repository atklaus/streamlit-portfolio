import { defineConfig } from 'vite';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  server: {
    host: '127.0.0.1',
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/app': { target: 'http://127.0.0.1:8501', ws: true },
    },
  },
  build: { target: 'es2022', sourcemap: false },
});
