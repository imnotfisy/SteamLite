import { mount } from 'svelte';
import './app.css';
import './motion.css';
import './themes.css';
import App from './App.svelte';
// the 27.1 preview, when it is downloaded and switched on, is shown instead of this interface (and if it cannot start, this one is shown)
async function start() {
  for (let i = 0; i < 40 && !window.sl; i++) await new Promise((r) => setTimeout(r, 50));
  try {
    const pv = window.sl && (await window.sl.call('uipreview:load'));
    if (pv && pv.js) {
      const css = document.createElement('style'); css.id = 'sl-preview-css'; css.textContent = pv.css || ''; document.head.appendChild(css);
      const mod = await import(/* @vite-ignore */ URL.createObjectURL(new Blob([pv.js], { type: 'text/javascript' })));
      mod.start(document.getElementById('app')); return;
    }
  } catch (e) {
    console.error(e); try { document.getElementById('sl-preview-css')?.remove(); document.documentElement.removeAttribute('data-ui'); await window.sl.call('uipreview:failed', String((e && e.message) || e)); } catch (e2) { }
  }
  mount(App, { target: document.getElementById('app') });
}
start();

// this is an app, not a web page: no browser menu on right click, and no browser shortcuts (reload, print, save, find, zoom)
window.addEventListener('contextmenu', (e) => { if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) e.preventDefault(); });
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (e.key === 'F5' || e.key === 'F12' || (e.ctrlKey && ['r', 'p', 's', 'f', 'g', 'u', 'j', '+', '-', '=', '0'].includes(k)) || (e.ctrlKey && e.shiftKey && ['i', 'j', 'c', 'r'].includes(k))) e.preventDefault();
}, true);
window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

// the way out of the 27.1 preview if it ever gets in the way
window.addEventListener('keydown', (e) => { if (e.ctrlKey && e.altKey && e.shiftKey && e.key.toLowerCase() === 'u') { e.preventDefault(); window.sl && window.sl.call('uipreview:set', false).then(() => location.reload()); } }, true);
