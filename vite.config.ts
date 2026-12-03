import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the built bundle can be served from any sub-path.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: false,
  },
  preview: {
    host: '127.0.0.1',
    port: 4180,
    strictPort: false,
  },
});
