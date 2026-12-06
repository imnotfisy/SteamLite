import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// The 27.1 preview is built as one script and one style sheet (not part of the app): the app downloads them from GitHub.
export default defineConfig({
  plugins: [svelte()],
  base: '/',
  build: {
    outDir: '../ui-preview-build', emptyOutDir: true, target: 'chrome120', cssCodeSplit: false, minify: true, chunkSizeWarningLimit: 2000,
    lib: { entry: 'src/preview/entry.js', formats: ['es'], fileName: () => 'preview.js', cssFileName: 'preview' },
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
});
