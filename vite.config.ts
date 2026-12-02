import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'ErrorInspector',
      fileName: 'error-inspector',
      formats: ['es']
    },
    sourcemap: true
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.ts'],
    globals: false
  }
});
