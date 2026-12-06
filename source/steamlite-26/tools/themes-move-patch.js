// One-off: themes move from Settings to Customise, and lock while a module is in use.
const fs = require('fs'), root = __dirname + '/../ui-src/src/';
function patch(file, fn) { let s = fs.readFileSync(root + file, 'utf8'); const rep = (a, b) => { if (!s.includes(a)) throw new Error(file + ' missing: ' + a.slice(0, 70)); s = s.replace(a, b); }; fn(rep); fs.writeFileSync(root + file, s); }

patch('parts/ThemePicker.svelte', (rep) => {
  rep("let { cur = 'default', snow = true, onpick, onsnow } = $props();", "let { cur = 'default', snow = true, locked = false, onpick, onsnow } = $props();");
  rep('<div class="tp" role="radiogroup" aria-label="Theme">', '<div class="tp" class:locked role="radiogroup" aria-label="Theme">');
  rep('disabled={!themeOpen(t.id)} onclick', 'disabled={!themeOpen(t.id) || locked} onclick');
  rep("{#if t.menu && themeOpen(t.id)}", "{#if t.menu && themeOpen(t.id) && !locked}");
});

patch('views/Settings.svelte', (rep) => {
  rep('  <div class="rise" style="--i:4"><ThemePicker {cur} snow={cfg.snow !== false} onpick={(id) => set(\'theme\', id)} onsnow={(v) => set(\'snow\', v)} /></div>',
    '  <div class="card list rise" style="--i:4"><div class="row opt"><div class="grow"><b>Themes have moved</b><div class="muted">Pick a theme, and make your own look, in Customise.</div></div><button class="btn" onclick={() => { remember({ modTab: \'themes\' }); go(\'customise\'); }}><Icon name="sliders" size={17} />Open Customise</button></div></div>');
  rep("import { S, api, toast, loadLibrary, refreshAccounts, applySettings }", "import { S, api, toast, loadLibrary, refreshAccounts, applySettings, go, remember }");
  rep("  import ThemePicker from '../parts/ThemePicker.svelte';\n", "");
  rep("  const cur = $derived(themeOpen(cfg.theme) ? (cfg.theme || 'default') : 'default');         // a theme that has ended counts as the default look\n", "");
  rep("  $effect(() => { const t = cur; document.documentElement.dataset.theme = ['purple', 'gta6', 'xmas', 'discord'].includes(t) ? t : ''; S.live = { theme: t, snow: cfg.snow !== false }; });     // shows the theme as soon as it is picked\n  onDestroy(() => applySettings());                                                                                              // an unsaved theme is dropped when you leave\n", "");
});

patch('views/Customise.svelte', (rep) => {
  rep("import ModuleEditor from '../parts/ModuleEditor.svelte';", "import ModuleEditor from '../parts/ModuleEditor.svelte';\n  import ThemePicker from '../parts/ThemePicker.svelte';\n  import { themeOpen } from '../lib/util.js';");
  rep("['mine', 'gallery'].includes(S.ui.modTab)", "['mine', 'gallery', 'themes'].includes(S.ui.modTab)");
  rep("const tabs = [['mine', 'My modules'], ['gallery', 'Gallery']];", `const tabs = [['mine', 'My modules'], ['gallery', 'Gallery'], ['themes', 'Themes']];
  // themes: picked here and kept straight away. They lock while a module is in use, because a module is styled on top of a theme and some combinations break.
  const locked = $derived(!!S.mod);
  const curTheme = $derived(themeOpen(S.settings.theme) ? (S.settings.theme || 'default') : 'default');
  async function setTheme(k, v) { if (locked) return; await api('settings:set', { [k]: v }); S.settings = { ...S.settings, [k]: v }; applySettings(); }
  async function stopModule() { await useModule(null); await reload(); }`);
  rep("import { S, api, toast, remember }", "import { S, api, toast, remember, applySettings }");
  rep("  {#if tab === 'mine'}", `  {#if tab === 'themes'}
    {#if locked}<div class="lock card rise" style="--i:3"><Icon name="lock" size={20} /><div class="grow"><b>Themes are locked while {S.mod.name || 'a module'} is in use</b><div class="muted sm">A module is styled on top of a theme, and mixing them can break parts of SteamLite. Stop using the module to pick a theme.</div></div><button class="btn primary" onclick={stopModule}>Stop using it</button></div>{/if}
    <div class="rise" style="--i:4"><ThemePicker cur={curTheme} snow={S.settings.snow !== false} {locked} onpick={(id) => setTheme('theme', id)} onsnow={(v) => setTheme('snow', v)} /></div>
  {:else if tab === 'mine'}`);
  rep("</style>", "  .lock { display: flex; align-items: center; gap: 14px; padding: 16px 20px; margin-bottom: 18px; flex-wrap: wrap; border-color: color-mix(in srgb, var(--warn) 50%, var(--line)); }\n</style>");
});
console.log('ok');
