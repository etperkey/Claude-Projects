/**
 * Entry point. The script carries its own stylesheet, finds its fonts next to
 * itself, and mounts itself, so it works from any HTML shell that loads this
 * one script (including an older cached copy of the page).
 */
import css from './ui/styles.css?inline';
import vt323 from '@fontsource/vt323/files/vt323-latin-400-normal.woff2';
import silk from '@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2';
import silkBold from '@fontsource/silkscreen/files/silkscreen-latin-700-normal.woff2';
import { mount } from './ui/app.js';

function boot() {
  if (document.querySelector('.lt')) return;
  const style = document.createElement('style');
  style.textContent = `
@font-face{font-family:'VT323';font-weight:400;src:url(${vt323}) format('woff2');font-display:swap}
@font-face{font-family:'Silkscreen';font-weight:400;src:url(${silk}) format('woff2');font-display:swap}
@font-face{font-family:'Silkscreen';font-weight:700;src:url(${silkBold}) format('woff2');font-display:swap}
${css}`;
  document.head.appendChild(style);

  // The page belongs to the game: undo any centering or scroll-locking the shell applied.
  Object.assign(document.documentElement.style, { height: 'auto', overflow: 'visible' });
  Object.assign(document.body.style, {
    margin: '0', display: 'block', height: 'auto', minHeight: '0', overflow: 'visible', background: '#0d1422',
  });
  let host = document.getElementById('game-container');
  if (host) {
    host.textContent = '';
    Object.assign(host.style, { width: '100%', maxWidth: 'none', height: 'auto', display: 'block' });
  } else {
    host = document.body;
  }
  mount(host);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
