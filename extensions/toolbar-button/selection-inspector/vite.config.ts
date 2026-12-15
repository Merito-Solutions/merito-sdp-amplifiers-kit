import { defineConfig } from 'vite';

// SDP serves the bundle from {bundle_url}, so asset paths must be relative. The page goes in a folder
// named after the plugin, next to action-configuration.json, as SDP's bundle layout expects.
export default defineConfig({
  base: './',
  build: { outDir: 'dist/selection-inspector', emptyOutDir: true },
});
