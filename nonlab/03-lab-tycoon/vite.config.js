import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';

// The script keeps one file name, so a page cached from an earlier deploy still
// finds it. The page asks for it with a version in the query string, so a fresh
// page never gets a stale script out of the browser cache.
function versionQuery() {
  return {
    name: 'version-query',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const entry = Object.values(ctx.bundle || {}).find((c) => c.isEntry);
        if (!entry) return html;
        const v = createHash('sha1').update(entry.code).digest('hex').slice(0, 8);
        return html.replace('assets/lab-tycoon.js', `assets/lab-tycoon.js?v=${v}`);
      },
    },
  };
}

// The whole game ships as index.html plus one script. Fonts and CSS are inlined
// into that script, so it can be served from any path and from any cached copy
// of the HTML shell.
export default defineConfig({
  base: './',
  plugins: [versionQuery()],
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
