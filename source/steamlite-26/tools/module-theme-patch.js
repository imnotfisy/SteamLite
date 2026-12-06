// One-off: a module replaces your theme, unless it includes one ("base"); the editor can pick a theme to include.
const fs = require('fs'), root = __dirname + '/../ui-src/src/';
function patch(file, fn) { let s = fs.readFileSync(root + file, 'utf8'); const rep = (a, b) => { if (!s.includes(a)) throw new Error(file + ' missing: ' + a.slice(0, 70)); s = s.replace(a, b); }; fn(rep); fs.writeFileSync(root + file, s); }

patch('lib/state.svelte.js', (rep) => {
  rep("r.theme = ['purple', 'gta6', 'xmas', 'discord'].includes(s.theme) && themeOpen(s.theme) ? s.theme : '';",
    "{ const t = S.mod ? S.mod.base : s.theme; r.theme = ['purple', 'gta6', 'xmas', 'discord'].includes(t) && themeOpen(t) ? t : ''; }       // a module in use replaces your theme: only the theme it includes (if any) is shown");
});

patch('lib/modules.svelte.js', (rep) => {
  rep("import { S, api, toast } from './state.svelte.js';", "import { S, api, toast, applySettings } from './state.svelte.js';\nimport { themeOpen } from './util.js';");
  rep("  else { delete r.dataset.module; const el = document.getElementById('sl-module'); if (el) el.textContent = ''; }", "  else { delete r.dataset.module; const el = document.getElementById('sl-module'); if (el) el.textContent = ''; }\n  applySettings();                                    // the theme follows: a module's own, or yours again");
  rep("export function applyDraft(css) {", "export function applyDraft(css, base) { const t = base && themeOpen(base) ? base : ''; document.documentElement.dataset.theme = t; S.live = { theme: t, snow: (S.settings || {}).snow !== false }; draftCss(css); }\nfunction draftCss(css) {");
  rep("export function clearDraft() {", "export function clearDraft() { applySettings();");
});

patch('parts/ModuleEditor.svelte', (rep) => {
  rep("import { applyDraft, clearDraft, deriveTokens, slug, FONTS } from '../lib/modules.svelte.js';", "import { applyDraft, clearDraft, deriveTokens, slug, FONTS } from '../lib/modules.svelte.js';\n  import { THEMES } from '../lib/themes.js';\n  import { themeOpen } from '../lib/util.js';\n  import Toggle from './Toggle.svelte';");
  rep("let sbHide = $state([]),", "let base = $state(''), mine = $state(true), sbHide = $state([]),");
  rep("  const tokens = $derived(deriveTokens(c, { page: page ? pageColour : '', angle, radius, font }));", "  const all = $derived(deriveTokens(c, { page: page ? pageColour : '', angle, radius, font }));\n  // with a theme included you can keep its own colours: only the corners and the font are then set by this module\n  const tokens = $derived(base && !mine ? Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('--r') || k === '--font')) : all);");
  rep("schema: 1, id: modId || slug(name) || 'my-module',", "schema: 1, base, id: modId || slug(name) || 'my-module',");
  rep("    loaded = true;\n  });", "    base = m.base || ''; mine = !(m.base && !(t['--bg'])); loaded = true;\n  });");
  rep("applyDraft(r.css); }, 220);", "applyDraft(r.css, r.base); }, 220);");
  rep('      <section class="card"><h3>Colours</h3>', `      <section class="card"><h3>Theme</h3>
        <div class="muted sm">A module replaces the theme you picked. You can include one of the ready-made themes in it, and people who use your module get that theme.</div>
        <label>Include a theme<select class="txt" bind:value={base}><option value="">None (the plain look)</option>{#each THEMES.filter((t) => themeOpen(t.id) && t.id !== 'default') as t}<option value={t.id}>{t.name}</option>{/each}</select></label>
        {#if base}<div class="row2"><div class="grow"><b>Use my colours on top</b><div class="muted sm">Off keeps the theme's own colours. Corners, font, pictures and layout still apply.</div></div><Toggle checked={mine} onchange={(v) => (mine = v)} /></div>{/if}
      </section>
      <section class="card"><h3>Colours</h3>`);
});

patch('views/Customise.svelte', (rep) => {
  rep("{#if m.hasLogo}<span class=\"t\">Logo</span>{/if}{#if m.hasBackground}<span class=\"t\">Background</span>{/if}{#if m.source && (m.source.repo || m.source.gist)}", "{#if m.base}<span class=\"t\">Theme</span>{/if}{#if m.hasLogo}<span class=\"t\">Logo</span>{/if}{#if m.hasBackground}<span class=\"t\">Background</span>{/if}{#if m.source && (m.source.repo || m.source.gist)}");
  rep("<b>Themes are locked while {S.mod.name || 'a module'} is in use</b><div class=\"muted sm\">A module sits on top of a theme, and mixing them can break parts of SteamLite. Stop using the module to pick a theme.</div>", "<b>{S.mod.name || 'A module'} is replacing your theme</b><div class=\"muted sm\">A module is its own whole look, so your theme is switched off while it is in use (unless the module includes one). Stop using the module to go back to your theme.</div>");
  rep("<div class=\"now card rise\" style=\"--i:3\"><span class=\"live\"></span><div class=\"grow\"><b>Using {active.name}</b><div class=\"muted sm\">It is applied on top of your theme.</div>", "<div class=\"now card rise\" style=\"--i:3\"><span class=\"live\"></span><div class=\"grow\"><b>Using {active.name}</b><div class=\"muted sm\">It replaces your theme{active.base ? ', apart from the theme it includes' : ''}.</div>");
});

patch('parts/ModuleTour.svelte', (rep) => {
  rep("They lock while a module is in use, because a module sits on top of a theme and mixing them can break things.", "While a module is in use your theme is switched off, because a module is its own whole look. A module can include a theme if its maker added one.");
});
console.log('ok');
