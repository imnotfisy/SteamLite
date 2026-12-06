// One-off: the window uses modules (the Customise page, the sidebar and Home hooks, the Library's cover size, the safe key).
const fs = require('fs');
const base = __dirname + '/../ui-src/src/';
const edit = (f, pairs) => { let t = fs.readFileSync(base + f, 'utf8'); for (const [a, b] of pairs) { if (!t.includes(a)) throw new Error(f + ' missing: ' + a.slice(0, 80)); t = t.split(a).join(b); } fs.writeFileSync(base + f, t); };

edit('lib/state.svelte.js', [
  ["themeNotice: null,", "mod: null, themeNotice: null,"],
  ["  window.sl.on('game:state', (d) => {", "  import('./modules.svelte.js').then((m) => { m.applyModule(b.module); m.installSafeKey(); });                // the module you chose, applied before anything else is drawn\n  window.sl.on('game:state', (d) => {"],
]);
edit('App.svelte', [
  ["  import Player from './views/Player.svelte';", "  import Player from './views/Player.svelte';\n  import Customise from './views/Customise.svelte';"],
  ["stats: Stats, player: Player,", "stats: Stats, player: Player, customise: Customise,"],
]);
edit('parts/Sidebar.svelte', [
  ["  import Ver from './Ver.svelte';\n  const items = [['home', 'Home', 'home'], ['library', 'Library', 'library'], ['news', 'News', 'news'], ['stats', 'Stats', 'chart'], ['settings', 'Settings', 'cog']];",
   "  import Ver from './Ver.svelte';\n  import { hiddenSidebar, sidebarOrder } from '../lib/modules.svelte.js';\n  const all = [['home', 'Home', 'home'], ['library', 'Library', 'library'], ['news', 'News', 'news'], ['stats', 'Stats', 'chart'], ['customise', 'Customise', 'sliders'], ['settings', 'Settings', 'cog']];\n  // a module can hide Home, Library, News and Stats and put them in another order; Customise and Settings are always there, last\n  const items = $derived([...sidebarOrder(all.filter((x) => !['customise', 'settings'].includes(x[0]) && !hiddenSidebar(x[0]))), ...all.filter((x) => ['customise', 'settings'].includes(x[0]))]);"],
]);
edit('views/Home.svelte', [
  ["  import Shelf from '../parts/Shelf.svelte';", "  import Shelf from '../parts/Shelf.svelte';\n  import { hiddenHome } from '../lib/modules.svelte.js';"],
  ["    {#if hero}\n      <section class=\"hero rise\"", "    {#if hero && !hiddenHome('hero')}\n      <section class=\"hero rise\""],
  ["    <div class=\"tiles\">\n      <div class=\"card tile rise\" style=\"--i:2\">", "    {#if !hiddenHome('stats')}<div class=\"tiles\">\n      <div class=\"card tile rise\" style=\"--i:2\">"],
  ["<b><Count value={favs.length} /></b></div>\n    </div>", "<b><Count value={favs.length} /></b></div>\n    </div>{/if}"],
  ["{#if recent.length > 5}<div", "{#if recent.length > 5 && !hiddenHome('recent')}<div"],
  ["{#if most.length}<div", "{#if most.length && !hiddenHome('most')}<div"],
  ["{#if favs.length}<div", "{#if favs.length && !hiddenHome('favorites')}<div"],
  ["    {#if feed.length}\n      <div class=\"sech\"", "    {#if feed.length && !hiddenHome('news')}\n      <div class=\"sech\""],
]);
edit('views/Library.svelte', [
  ["let size = $state(Number((() => { try { return localStorage.getItem('sl-size'); } catch (e) { return null; } })()) || 176);", "let size = $state(Number((() => { try { return localStorage.getItem('sl-size'); } catch (e) { return null; } })()) || (S.mod && S.mod.layout && S.mod.layout.library && S.mod.layout.library.coverSize) || 176);"],
]);
edit('parts/ImageCrop.svelte', [
  ["round = false, onsave, onclose } = $props();", "round = false, format = 'image/jpeg', onsave, onclose } = $props();"],
  ["onsave && onsave(c.toDataURL('image/jpeg', 0.88));", "onsave && onsave(c.toDataURL(format, 0.88));"],
]);
console.log('patched');
