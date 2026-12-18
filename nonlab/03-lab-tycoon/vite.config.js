import { defineConfig } from 'vite';

// The whole game ships as index.html plus one script. Fonts and CSS are inlined
// into that script, so it can be served from any path and from any cached copy
// of the HTML shell.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    assetsInlineLimit: 400000,
    target: 'es2020',
    rollupOptions: {
      output: { // A fixed name: the page is cached for a day, and a cached page must still
        // find its script after the next deploy.
        entryFileNames: 'assets/lab-tycoon.js' },
    },
  },
});
