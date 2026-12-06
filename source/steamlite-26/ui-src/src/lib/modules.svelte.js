// Customisation modules in the window: applying the active one, and making a whole theme from a few colours in the editor.
import { S, api, toast, applySettings } from './state.svelte.js';
import { themeOpen } from './util.js';

// ---- applying ----
// The core sends the module as CSS that it has already checked. It goes into a <style> tag, and data-module on the page lets the CSS tell it is on.
const tag = (id) => { let el = document.getElementById(id); if (!el) { el = document.createElement('style'); el.id = id; document.head.appendChild(el); } return el; };
export function applyModule(m) {
  S.mod = m || null;
  const r = document.documentElement;
  if (m && m.css !== undefined) { r.dataset.module = m.id; tag('sl-module').textContent = m.css; }
  else { delete r.dataset.module; const el = document.getElementById('sl-module'); if (el) el.textContent = ''; }
  applySettings();                                    // the theme follows: a module's own, or yours again
}
// the editor shows its changes on the real app while you work; this is that draft
export function applyDraft(css, base) { const t = base && themeOpen(base) ? base : ''; document.documentElement.dataset.theme = t; S.live = { theme: t, snow: (S.settings || {}).snow !== false }; draftCss(css); }
function draftCss(css) { const el = tag('sl-module-draft'); el.textContent = css || ''; document.documentElement.dataset.moduleDraft = css ? '1' : ''; if (css) document.documentElement.dataset.module = document.documentElement.dataset.module || 'draft'; }
export function clearDraft() { applySettings(); const el = document.getElementById('sl-module-draft'); if (el) el.textContent = ''; delete document.documentElement.dataset.moduleDraft; if (!S.mod) delete document.documentElement.dataset.module; }
export async function useModule(id) {
  const r = await api('modules:setActive', id || null);
  if (!r || !r.ok) return toast((r && r.error) || 'That did not work.', 'bad');
  applyModule(r.active); return true;
}
// the sidebar and the Home page read what a module hides
export const hiddenSidebar = (id) => !!(S.mod && S.mod.layout && S.mod.layout.sidebar && S.mod.layout.sidebar.hide.includes(id));
export const hiddenHome = (id) => !!(S.mod && S.mod.layout && S.mod.layout.home && S.mod.layout.home.hide.includes(id));
export const sidebarOrder = (items) => { const o = S.mod && S.mod.layout && S.mod.layout.sidebar && S.mod.layout.sidebar.order; if (!o || !o.length) return items; return [...items].sort((a, b) => { const x = o.indexOf(a[0]), y = o.indexOf(b[0]); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); }); };

// the way out if a module makes the app hard to use: Ctrl+Alt+Shift+M switches every module off (and on again)
export function installSafeKey() {
  window.addEventListener('keydown', async (e) => {
    if (e.ctrlKey && e.altKey && e.shiftKey && (e.key === 'M' || e.key === 'm')) {
      e.preventDefault(); const on = !(S.settings.modulesOn !== false);
      await api('settings:set', { modulesOn: on }); S.settings = { ...S.settings, modulesOn: on };
      applyModule(on ? await api('modules:active') : null); toast(on ? 'Modules are on.' : 'Modules are off. Press Ctrl+Alt+Shift+M to turn them on again.');
    }
  });
}

// ---- making a theme from a few colours ----
const hex2 = (n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
export const toRgb = (h) => { h = String(h || '#000000').replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h.slice(0, 6), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const toHex = ([r, g, b]) => '#' + hex2(r) + hex2(g) + hex2(b);
const mix = (a, b, t) => { const x = toRgb(a), y = toRgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
export const lum = (h) => { const [r, g, b] = toRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ink = (bg) => (lum(bg) > 0.4 ? '#101114' : '#ffffff');
const rgba = (h, a) => { const [r, g, b] = toRgb(h); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; };
export const FONTS = [['', 'SteamLite default'], ['Segoe UI, system-ui, sans-serif', 'Segoe UI'], ['Trebuchet MS, Segoe UI, sans-serif', 'Trebuchet'], ['Georgia, serif', 'Georgia (serif)'], ['Consolas, Cascadia Mono, monospace', 'Consolas (mono)'], ['Verdana, Segoe UI, sans-serif', 'Verdana']];

// five colours, a shape and a font become the full set of settings the app uses
export function deriveTokens(c, o = {}) {
  const light = lum(c.bg) > 0.4, t = {};
  const up = (h, k) => mix(h, light ? '#000000' : '#ffffff', k), down = (h, k) => mix(h, light ? '#ffffff' : '#000000', k);
  t['--bg'] = c.bg; t['--bg-raise'] = up(c.bg, 0.06); t['--text'] = c.text; t['--muted'] = mix(c.text, c.bg, 0.3); t['--faint'] = mix(c.text, c.bg, 0.5);
  t['--glow'] = c.accent; t['--accent'] = c.accent; t['--accent2'] = c.accent2 || mix(c.accent, '#ffffff', 0.3); t['--accent-ink'] = ink(c.accent);
  t['--slab'] = 'linear-gradient(180deg, ' + up(c.bg, 0.1) + ', ' + up(c.bg, 0.05) + ')'; t['--face'] = 'linear-gradient(180deg, ' + up(c.bg, 0.14) + ', ' + up(c.bg, 0.08) + ')'; t['--face-hi'] = 'linear-gradient(180deg, ' + up(c.bg, 0.19) + ', ' + up(c.bg, 0.12) + ')';
  t['--rail'] = down(c.bg, 0.25); t['--play'] = c.play; t['--play-ink'] = ink(c.play);
  const f = light ? '#000000' : '#ffffff'; t['--s1'] = rgba(f, 0.04); t['--s2'] = rgba(f, 0.07); t['--s3'] = rgba(f, 0.11); t['--line'] = rgba(f, light ? 0.1 : 0.08); t['--line2'] = rgba(f, light ? 0.22 : 0.16);
  if (light) { t['--good'] = '#15803d'; t['--bad'] = '#b91c1c'; t['--warn'] = '#b45309'; }
  if (o.page) t['--page'] = 'linear-gradient(' + (o.angle == null ? 180 : o.angle) + 'deg, ' + c.bg + ', ' + o.page + ')';
  const r = Math.round(o.radius == null ? 12 : o.radius); t['--r-xl'] = Math.round(r * 1.6) + 'px'; t['--r-lg'] = Math.round(r * 1.15) + 'px'; t['--r'] = r + 'px'; t['--r-sm'] = Math.round(r * 0.75) + 'px';
  if (o.font) t['--font'] = o.font;
  return t;
}
export const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 38);

// A change of look covers the window with the loading screen while it is applied, so you never see it half done.
export async function applying(label, fn) {
  const t0 = Date.now(); S.applying = { label };
  try { await new Promise((r) => setTimeout(r, 80)); return await fn(); }
  finally { const wait = 1100 - (Date.now() - t0); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); S.applying = null; }
}
