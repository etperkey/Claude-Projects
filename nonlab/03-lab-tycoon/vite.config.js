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

// The game ships as index.html, one script and three font files. The stylesheet
// is inside the script. The fonts are separate files on purpose: the website's
// Content-Security-Policy allows fonts from its own origin only, so a font
// embedded in the script as a data: URI is refused there.
export default defineConfig({
  base: './',
  plugins: [versionQuery()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    assetsInlineLimit: 0,
    target: 'es2020',
    rollupOptions: {
      output: {
        entryFileNames: 'assets/lab-tycoon.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
