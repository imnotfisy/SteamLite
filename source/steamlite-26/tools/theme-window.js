// one-off patch: the GTA 6 theme is only selectable from NOV 15 to DEC 1 (2026); outside those dates it is still listed, greyed out and unclickable
const fs = require('fs');
const edit = (f, pairs) => { let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of pairs) { if (!t.includes(a)) throw new Error(f + ' missing: ' + a.slice(0, 70)); t = t.split(a).join(b); } fs.writeFileSync(f, t); };
let u = fs.readFileSync('ui-src/src/lib/util.js', 'utf8');
u += `
// Themes that are only open for a while. The GTA 6 theme can be picked from NOV 15 to DEC 1 (2026, local time); the rest of the year it is listed but locked.
const WINDOWS = { gta6: { from: new Date(2026, 10, 15, 0, 0, 0), to: new Date(2026, 11, 1, 23, 59, 59), startText: 'Starts Nov 15', endText: 'Ended Dec 1' } };
const clock = () => (typeof window !== 'undefined' && window.__slNow ? new Date(window.__slNow) : new Date());      // (window.__slNow is only for testing)
export function themeState(id) {
  const w = WINDOWS[id]; if (!w) return { open: true, note: '' };
  const n = clock(); if (n < w.from) return { open: false, note: w.startText }; if (n > w.to) return { open: false, note: w.endText };
  return { open: true, note: '' };
}
export const themeOpen = (id) => themeState(id).open;
`;
fs.writeFileSync('ui-src/src/lib/util.js', u);
edit('ui-src/src/lib/state.svelte.js', [["r.theme = ['purple', 'gta6'].includes(s.theme) ? s.theme : '';", "r.theme = ['purple', 'gta6'].includes(s.theme) && themeOpen(s.theme) ? s.theme : '';"]]);
let st = fs.readFileSync('ui-src/src/lib/state.svelte.js', 'utf8');
if (!/import \{[^}]*themeOpen/.test(st)) { st = st.replace(/^(import [^\n]*\n)/, "$1import { themeOpen } from './util.js';\n"); fs.writeFileSync('ui-src/src/lib/state.svelte.js', st); }
let s = fs.readFileSync('ui-src/src/views/Settings.svelte', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('Settings missing: ' + a.slice(0, 70)); s = s.split(a).join(b); };
rep("  $effect(() => { const t = cfg.theme; document.documentElement.dataset.theme = t === 'purple' || t === 'gta6' ? t : ''; });", "  const cur = $derived(themeOpen(cfg.theme) ? (cfg.theme || 'default') : 'default');         // a theme that has ended counts as the default look\n  $effect(() => { const t = cur; document.documentElement.dataset.theme = t === 'purple' || t === 'gta6' ? t : ''; });");
rep("<button class=\"theme\" class:on={(cfg.theme || 'default') === t.id} role=\"radio\" aria-checked={(cfg.theme || 'default') === t.id} onclick={() => set('theme', t.id)}>", "<button class=\"theme\" class:on={cur === t.id} class:locked={!themeOpen(t.id)} role=\"radio\" aria-checked={cur === t.id} disabled={!themeOpen(t.id)} onclick={() => set('theme', t.id)}>");
rep("{#if (cfg.theme || 'default') === t.id}<span class=\"tick\"", "{#if !themeOpen(t.id)}<span class=\"note\">{themeState(t.id).note}</span>{/if}\n        {#if cur === t.id}<span class=\"tick\"");
rep("  import Icon from '../parts/Icon.svelte';", "  import Icon from '../parts/Icon.svelte';\n  import { themeOpen, themeState } from '../lib/util.js';");
rep("  .theme .tick {", "  .theme.locked { opacity: .5; filter: grayscale(.85); cursor: not-allowed; pointer-events: none; } .theme .note { position: absolute; top: 20px; right: 20px; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: rgba(0, 0, 0, 0.62); color: #fff; }\n  .theme .tick {");
fs.writeFileSync('ui-src/src/views/Settings.svelte', s);
console.log('patched');
