import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// SDP serves the bundle from {bundle_url}, so asset paths must be relative. The widget page (index.html)
// and its configuration page (configure.html) go in a folder named after the widget, next to
// action-configuration.json, as SDP's bundle layout expects.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist/filtered-list',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        configure: resolve(import.meta.dirname, 'configure.html'),
      },
    },
  },
});
