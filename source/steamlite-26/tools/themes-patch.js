// one-off patch: themes in Settings (run from the steamlite26 folder)
const fs = require('fs');
const edit = (f, pairs) => { let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of pairs) { if (!t.includes(a)) throw new Error(f + ' missing: ' + a.slice(0, 70)); t = t.split(a).join(b); } fs.writeFileSync(f, t); };

edit('ui-src/src/main.js', [["import './app.css';", "import './app.css';\nimport './themes.css';"]]);
edit('core/main.js', [
  ["animBg: true, defaultSort:", "animBg: true, theme: 'default', defaultSort:"],
  ["else if (k === 'defaultSort'", "else if (k === 'theme' && ['default', 'purple', 'gta6'].includes(v)) store.set('pref.' + k, v);\n    else if (k === 'defaultSort'"]
]);
edit('ui-src/src/lib/state.svelte.js', [
  ["r.accent = s.artColour === false ? 'fixed' : '';", "r.accent = s.artColour === false ? 'fixed' : ''; r.theme = ['purple', 'gta6'].includes(s.theme) ? s.theme : '';"],
  ["if (s.artColour === false) document.documentElement.style.setProperty('--glow', '#8D99AE');", "if (s.artColour === false) document.documentElement.style.removeProperty('--glow');      // the theme's own colour"]
]);
edit('ui-src/src/lib/color.js', [
  ["export function setGlow(c) { document.documentElement.style.setProperty('--glow', document.documentElement.dataset.accent === 'fixed' ? DEFAULT : (c || DEFAULT)); }", "export function setGlow(c) { const s = document.documentElement.style; if (document.documentElement.dataset.accent === 'fixed' || !c) s.removeProperty('--glow'); else s.setProperty('--glow', c); }"]
]);
// colours that were fixed to the default look now follow the theme
edit('ui-src/src/parts/Splash.svelte', [["background: #1A1D2A; overflow: hidden;", "background: var(--bg); background-image: var(--page); overflow: hidden;"]]);
edit('ui-src/src/parts/Titlebar.svelte', [["background: #2F354D;", "background: var(--rail);"]]);
edit('ui-src/src/parts/GameCard.svelte', [[".st.on { color: var(--play); }", ".st.on { color: var(--good); }"]]);
let d = fs.readFileSync('ui-src/src/parts/NewsDetail.svelte', 'utf8');
d = d.replace('background: linear-gradient(180deg, #2E3349, #252A3E);', 'background: var(--slab), var(--bg);'); fs.writeFileSync('ui-src/src/parts/NewsDetail.svelte', d);
let s = fs.readFileSync('ui-src/src/views/Settings.svelte', 'utf8');
s = s.replace('background: rgba(35, 39, 64, 0.96);', 'background: var(--rail);').replace('color: #151827; background: #9aa3b5;', 'color: var(--accent-ink); background: var(--accent);').replace('.savebar .save:hover { background: #b3bbcb;', '.savebar .save:hover { filter: brightness(1.12);');
// script: preview a theme while it is picked, go back to the saved one if you leave without saving
s = s.replace("  import { onMount } from 'svelte';", "  import { onMount, onDestroy } from 'svelte';");
s = s.replace("  const pickChannel = (c) => set('channel', c);", `  const pickChannel = (c) => set('channel', c);
  const themes = [
    { id: 'default', name: 'Default look', text: 'The current SteamLite look: deep navy and steel grey, with a green Play button.', swatches: ['#1A1D2A', '#2E3349', '#8D99AE', '#3ddc97'], bg: 'linear-gradient(135deg, #1A1D2A, #2E3349)' },
    { id: 'purple', name: 'Original purple and blue', text: 'The first look of the new SteamLite, with a purple and blue glow.', swatches: ['#07080c', '#6d7dff', '#7c8cff', '#3fd6ee'], bg: 'linear-gradient(135deg, #07080c, #1b1f3d)' },
    { id: 'gta6', name: 'GTA 6', text: 'A sunset mix of pink, purple and plum, from the colours of the GTA 6 artwork.', swatches: ['#EB9998', '#5D549C', '#6F70A2', '#7E3A63', '#A373D3'], bg: 'linear-gradient(135deg, #2b2252, #5D549C 55%, #7E3A63)' }
  ];
  $effect(() => { const t = cfg.theme; document.documentElement.dataset.theme = t === 'purple' || t === 'gta6' ? t : ''; });     // shows the theme as soon as it is picked
  onDestroy(() => applySettings());                                                                                              // an unsaved theme is dropped when you leave`);
// markup: the Themes section, before Appearance
const marker = '<div class="sech rise" style="--i:5"><h2>Appearance</h2></div>';
if (!s.includes(marker)) throw new Error('appearance marker');
s = s.replace(marker, `<div class="sech rise" style="--i:4"><h2>Themes</h2></div>
  <div class="themes rise" style="--i:4" role="radiogroup" aria-label="Theme">
    {#each themes as t}
      <button class="theme" class:on={(cfg.theme || 'default') === t.id} role="radio" aria-checked={(cfg.theme || 'default') === t.id} onclick={() => set('theme', t.id)}>
        <span class="prev" style="background:{t.bg}">{#each t.swatches as c}<i style="background:{c}"></i>{/each}</span>
        <b>{t.name}</b><small>{t.text}</small>
        {#if (cfg.theme || 'default') === t.id}<span class="tick" aria-hidden="true"><Icon name="check" size={14} stroke={3} /></span>{/if}
      </button>
    {/each}
  </div>

  ` + marker);
s = s.replace('<style>', `<style>
  .themes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
  .theme { position: relative; display: grid; gap: 4px; align-content: start; text-align: left; padding: 12px 12px 16px; border-radius: var(--r-lg); background: var(--slab); border: 1px solid var(--line); transition: border-color .2s, transform .25s var(--spring); } .theme:hover { transform: translateY(-2px); border-color: var(--line2); }
  .theme.on { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .theme .prev { display: flex; align-items: flex-end; gap: 6px; height: 74px; padding: 10px; border-radius: 12px; margin-bottom: 8px; border: 1px solid rgba(255, 255, 255, 0.1); } .theme .prev i { flex: 1; height: 100%; border-radius: 8px; box-shadow: 0 4px 10px -4px rgba(0, 0, 0, 0.5); }
  .theme b { font-size: 15px; padding: 0 4px; } .theme small { padding: 0 4px; font-size: 12.5px; line-height: 1.45; color: var(--muted); }
  .theme .tick { position: absolute; top: 20px; right: 20px; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; background: var(--accent); color: var(--accent-ink); }
  @media (max-width: 900px) { .themes { grid-template-columns: 1fr; } }`);
fs.writeFileSync('ui-src/src/views/Settings.svelte', s);
console.log('patched');
