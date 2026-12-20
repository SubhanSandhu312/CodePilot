import { createRequire } from 'node:module';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const require = createRequire(import.meta.url);
// require.resolve points at the package's min/ build; the ES sources sit beside it.
const monacoRoot = path.resolve(path.dirname(require.resolve('monaco-editor')), '../../esm');
const api = 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // y-monaco imports a path that newer monaco-editor releases no longer export.
    alias: [{ find: /^monaco-editor\/esm\/vs\/editor\/editor\.api\.js$/, replacement: path.join(monacoRoot, 'vs/editor/editor.api.js') }],
  },
  css: { preprocessorOptions: { scss: { api: 'modern-compiler', silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'mixed-decls', 'if-function'], quietDeps: true } } },
  server: {
    port: 5173,
    proxy: { '/api': api, '/socket.io': { target: api, ws: true } },
  },
  // Scan lazy pages at start-up so the dev server does not re-bundle mid-session.
  optimizeDeps: { entries: ['index.html', 'src/**/*.jsx'] },
  build: { chunkSizeWarningLimit: 4500 },
});
