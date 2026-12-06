// one-off patch: "what changed" after an update, copy diagnostics, keyboard shortcuts for the library search (run from the steamlite26 folder)
const fs = require('fs');
const edit = (f, pairs) => { let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of pairs) { if (!t.includes(a)) throw new Error(f + ' missing: ' + a.slice(0, 80)); t = t.split(a).join(b); } fs.writeFileSync(f, t); };

// ---- core ----
edit('core/main.js', [
  ["animBg: true, theme: 'default',", "animBg: true, whatsNew: true, theme: 'default',"],
  ["on('app:boot', async () => ({", `// After an update the window shows what changed. The version that last ran is remembered; it is only reported once, and only for an update (not a downgrade).
function whatChanged() {
  const now = VERSION + (BETA ? '-beta' : ''), prev = store.get('lastVersion', '');
  store.set('lastVersion', now);
  if (!prev || prev === now || !prefs().whatsNew || update.compare(now, prev) <= 0) return null;
  return { from: display(prev), to: display(now), tag: 'v' + now };
}
// what to paste into a bug report: nothing personal (no Steam ID, name, folder or game list)
on('app:diagnostics', async () => {
  const os = require('os'), st = store.get('theme-note', '');
  return [
    'SteamLite ' + display(VERSION) + (BETA ? ' (beta build)' : ''),
    'Update channel: ' + channel(),
    'Windows: ' + (os.version ? os.version() : 'Windows') + ' ' + os.release() + ' (' + os.arch() + ')',
    'Signed in: ' + (steam.signedIn() ? 'yes' : 'no') + ', accounts: ' + (steam.listProfiles().length || 0),
    'Running a game: ' + (play.running() ? 'yes' : 'no'),
    'Theme: ' + prefs().theme + ', reduce motion: ' + (prefs().reduceMotion ? 'on' : 'off'),
    'Time: ' + new Date().toISOString()
  ].join('\\n');
});
on('app:boot', async () => ({
  justUpdated: whatChanged(),`]
]);

// ---- window state + App ----
edit('ui-src/src/lib/state.svelte.js', [
  ["libError: '',", "libError: '', whatsNew: null, focusSearch: false,"],
  ["S.version = b.version;", "S.version = b.version; S.whatsNew = b.justUpdated || null;"]
]);
edit('ui-src/src/App.svelte', [
  ["  import { S, init } from './lib/state.svelte.js';", "  import { S, init, go } from './lib/state.svelte.js';\n  import NewsDetail from './parts/NewsDetail.svelte';"],
  ["  onMount(() => { installClickFx(); init().catch((e) => console.error(e)); });", `  // / or Ctrl+F jumps to the library search, from any page (unless you are typing, or a pop-up is open)
  function shortcut(e) {
    const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if (!S.ready || !S.signedIn || S.migrate || S.addAccount || S.confirmClose || document.querySelector('[role="dialog"]')) return;
    const find = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f', slash = e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (find || slash) { e.preventDefault(); S.focusSearch = true; if (S.view !== 'library') go('library'); }
  }
  onMount(() => { installClickFx(); init().catch((e) => console.error(e)); addEventListener('keydown', shortcut); return () => removeEventListener('keydown', shortcut); });
  const centre = () => ({ left: innerWidth / 2 - 160, top: innerHeight / 2 - 50, width: 320, height: 100 });`],
  ["{#if S.confirmClose}<ConfirmClose />{/if}", "{#if S.confirmClose}<ConfirmClose />{/if}\n{#if S.whatsNew && !splash && S.ready && S.signedIn && !S.migrate}<NewsDetail item={{ title: 'SteamLite ' + S.whatsNew.to + ' is installed', tag: \"What's new\", content: 'You updated from ' + S.whatsNew.from + '. Here is what changed.', release: S.whatsNew.tag, date: '' }} rect={centre()} onclose={() => (S.whatsNew = null)} />{/if}"]
]);

// ---- Library: focus the search, Esc clears it ----
edit('ui-src/src/views/Library.svelte', [
  ["<input placeholder=\"Search games\" aria-label=\"Search your library\" bind:value={q} />", "<input placeholder=\"Search games (press /)\" aria-label=\"Search your library\" bind:this={box} bind:value={q} onkeydown={(e) => { if (e.key === 'Escape') { q = ''; box.blur(); } }} />"],
  ["  let q = $state('')", "  let box;\n  $effect(() => { if (S.focusSearch && box) { box.focus(); box.select(); S.focusSearch = false; } });\n  let q = $state('')"]
]);

// ---- Settings: the toggle and the diagnostics button ----
let s = fs.readFileSync('ui-src/src/views/Settings.svelte', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('Settings missing: ' + a.slice(0, 80)); s = s.replace(a, b); };
rep("  async function clearCache()", `  async function copyDiag() {
    const text = await api('app:diagnostics');
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    toast('Copied. Paste it into your bug report.');
  }
  async function clearCache()`);
const row = '<div class="row opt"><div class="grow"><b>Ask before closing during a game</b>';
if (!s.includes(row)) throw new Error('close row');
s = s.replace(row, '<div class="row opt"><div class="grow"><b>Show what changed after an update</b><div class="muted">The first time SteamLite opens after an update, it shows the release notes.</div></div><Toggle checked={cfg.whatsNew !== false} onchange={(v) => set(\'whatsNew\', v)} /></div>\n    ' + row);
const rep2 = '<div class="row opt"><div class="grow"><b>Report a bug or ask for something</b>';
if (!s.includes(rep2)) throw new Error('report row');
s = s.replace(rep2, '<div class="row opt"><div class="grow"><b>Copy diagnostics</b><div class="muted">Copies your SteamLite and Windows versions to paste into a bug report. It has nothing personal in it.</div></div><button class="btn" onclick={copyDiag}><Icon name="layers" size={17} />Copy</button></div>\n    ' + rep2);
fs.writeFileSync('ui-src/src/views/Settings.svelte', s);
console.log('patched');
