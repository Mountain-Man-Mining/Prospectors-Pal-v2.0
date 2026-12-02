import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// No secrets are read here: the Anthropic key only exists on the server.
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false, target: ['es2020', 'safari14'] },
  server: { port: 5173 },
});
