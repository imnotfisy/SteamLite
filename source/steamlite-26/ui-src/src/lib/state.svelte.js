// Everything the window shows lives here; the core (through sl.call) is the source of truth for data.
import { tick, untrack } from 'svelte';
import { themeOpen } from './util.js';
import { sfx, configureSound } from './sound.js';
export const S = $state({
  ready: false, version: '', signedIn: false, migrate: false, addAccount: false, steamId: '', settings: {},
  view: 'home', gameId: null, back: null,
  epic: null, epicPrompt: false, epicInstall: '', games: [], favorites: [], hidden: [], collections: {}, offline: false, libLoading: false, libError: '', whatsNew: null, focusSearch: false,
  running: null,            // { id, name, since, starting }
  update: null, updateHidden: false,             // { version, notes }
  updateState: '',          // '', 'downloading', 'ready'
  updatePct: 0,
  toasts: [], confirmClose: false,
  dlSpeed: [],              // the combined download speed now and then (bytes a second), for the graph on the Downloads page
  calmView: '',              // the page you came back to with Back: it is simply there, with none of the entrance animations a new page gets
  backScroll: null,          // where the page you opened a game from was scrolled to
  morph: false,             // a cover is flying from a card to the game page (see openGame)
  dlTick: 0,                // goes up when a download finishes (the Downloads page reloads its history)
  progress: {},             // games Steam is downloading or updating: { id: { a: 'downloading', p: 0.4 } }
  sel: [], visible: [],     // games picked in the library with Ctrl or Shift, and the order they are shown in
  mod: null, applying: null, themeNotice: null, discordLink: null, live: { theme: '', snow: true }, friendsOpen: false, editOpen: false, look: null, me: null, player: null, onboard: false,   // friends drawer, profile editor, your look, your SteamLite account, the player page being viewed, the first-time profile prompt
  ui: {}                    // what was remembered from last time: the page, the library sort and filter
});

const call = (...a) => window.sl.call(...a);
export const api = call;

let tid = 0;
// a message in the corner. With an action ({ label, fn }) it stays a little longer and shows a button, like Undo.
export function toast(text, kind = '', action = null) {
  if (kind === 'bad') sfx.bad(); else sfx.ok();
  const id = ++tid; S.toasts.push({ id, text, kind, action });
  setTimeout(() => { S.toasts = S.toasts.filter((t) => t.id !== id); }, action ? 7000 : 4200);
}
export const dismissToast = (id) => { S.toasts = S.toasts.filter((t) => t.id !== id); };
// untracked and skipped when nothing changed: it is called from effects, and reading S.ui there made the effect run again after its own write (an endless loop of saves)
export function remember(patch) {
  const cur = untrack(() => S.ui);
  if (Object.keys(patch).every((k) => JSON.stringify(cur[k]) === JSON.stringify(patch[k]))) return;
  S.ui = { ...cur, ...patch }; window.sl.call('ui:set', patch).catch(() => { });
}

export function go(view, gameId = null) { sfx.nav(); S.calmView = ''; S.back = S.view === 'game' ? S.back : { view: S.view }; S.view = view; S.gameId = gameId; }
// the look you gave your profile, and your SteamLite account (the Steam sign-in made it)
export async function loadLook() { try { S.look = await call('online:look'); S.me = await call('online:me'); } catch (e) { } return S.look; }
export async function setLook(patch) { S.look = await call('online:setLook', patch); }
export function openPlayer(p) { sfx.nav(); S.calmView = ''; S.friendsOpen = false; S.back = { view: S.view === 'player' ? (S.back && S.back.view) || 'home' : S.view }; S.player = p; S.view = 'player'; S.gameId = null; }
// Opening a game from a card: the cover lifts off the card and settles into its place on the game page (the browser's view transitions do the
// flying; the card and the page's cover share the name 'gcover' for that moment). Without a card to start from, or with motion switched off, the page just opens.
export function openGame(id, from) {
  sfx.nav();
  if (S.view !== 'game') { const m = document.querySelector('main'); S.backScroll = { view: S.view, top: m ? m.scrollTop : 0 }; }      // so Back returns to the same place
  const apply = () => { S.calmView = ''; S.back = { view: S.view === 'game' ? (S.back && S.back.view) || 'library' : S.view }; S.view = 'game'; S.gameId = String(id); };
  const r = document.documentElement.dataset, still = matchMedia('(prefers-reduced-motion: reduce)').matches || r.motion === 'reduced' || r.lite === '1';
  if (!from || !document.startViewTransition || still || S.view === 'game' || S.morph) { apply(); return; }
  from.style.viewTransitionName = 'gcover'; S.morph = true;
  const vt = document.startViewTransition(async () => { apply(); await tick(); });
  vt.finished.catch(() => { }).finally(() => { S.morph = false; from.style.viewTransitionName = ''; });
}
// Back: the page returns to where it was, and the cover flies back into its card (the same flight as opening, in reverse).
export function goBack() {
  sfx.nav();
  const b = (S.back && S.back.view) || 'library', id = S.gameId, sc = S.backScroll && S.backScroll.view === b ? S.backScroll : null;
  const apply = () => { S.calmView = b; S.view = b; S.gameId = null; };
  const restore = () => { const m = document.querySelector('main'); if (m && sc) m.scrollTop = sc.top; };
  const r = document.documentElement.dataset, still = matchMedia('(prefers-reduced-motion: reduce)').matches || r.motion === 'reduced' || r.lite === '1';
  const cap = document.querySelector('.cap');
  if (!id || !cap || !document.startViewTransition || still || S.morph || !['library', 'home'].includes(b)) { apply(); if (sc) tick().then(restore); return; }
  cap.style.viewTransitionName = 'gcover'; S.morph = true;
  let card = null;
  const vt = document.startViewTransition(async () => {
    apply(); await tick(); restore();
    // the library draws only the rows on screen: give it a moment to draw the one we came from, then fly into it (if it is on screen)
    for (let i = 0; i < 10 && !card; i++) {
      const el = document.querySelector('[data-game="' + String(id).replace(/[^\w-]/g, '') + '"] .art');
      if (el) { const rc = el.getBoundingClientRect(); if (rc.bottom > 0 && rc.top < innerHeight) card = el; else break; }
      else await new Promise((ok) => setTimeout(ok, 16));
    }
    if (card) card.style.viewTransitionName = 'gcover';
  });
  vt.finished.catch(() => { }).finally(() => { S.morph = false; if (card) card.style.viewTransitionName = ''; });
}

const apply = (d) => { S.games = d.games; S.favorites = d.favorites.map(String); S.hidden = d.hidden.map(String); S.collections = d.collections || {}; S.offline = d.offline; };
// The saved copy of the library is shown at once; Steam's answer then replaces it a moment later.
export async function loadLibrary() {
  S.libError = ''; S.libLoading = !S.games.length;
  if (!S.games.length) { try { const c = await call('library:cached'); if (!c.none && c.games.length) { apply(c); S.libLoading = false; } } catch (e) { } }
  try { apply(await call('library:get')); } catch (e) { S.libError = 'SteamLite could not load your library from Steam. Check your internet connection, then try again.'; }
  S.libLoading = false;
}

// What Steam is downloading, installing or updating. Checked every few seconds while something is in progress, rarely otherwise, and hardly at all during a game.
let progT = 0;
// the games Steam is downloading, as the core sees them; also keeps a short record of the speed for the graph
let speedAt = 0;
export function setProgress(o) {
  const was = Object.keys(S.progress); S.progress = o;
  const now = Date.now(), run = Object.values(o).filter((x) => x.a === 'downloading' || x.a === 'updating');
  if (run.length && now - speedAt > 1800) { speedAt = now; S.dlSpeed = [...S.dlSpeed.slice(-89), run.reduce((n, x) => n + (x.speed || 0), 0)]; }
  else if (!run.length && S.dlSpeed.length) S.dlSpeed = [];
  if (was.some((id) => !o[id])) loadLibrary();                 // something finished: refresh what is installed
}
export function pollProgress() {
  clearTimeout(progT);
  const run = async () => {
    let busy = Object.keys(S.progress).length > 0;
    if (!document.hidden && S.signedIn && !S.migrate) {
      try {
        const p = await call('library:progress');
        setProgress(p); busy = Object.keys(p).length > 0;
      } catch (e) { }
    }
    progT = setTimeout(run, S.running && S.settings.gameLite !== false ? 45000 : busy ? 4000 : 20000);
  };
  progT = setTimeout(run, 1500);
}
export const game = (id) => S.games.find((g) => g.id === String(id));

export async function toggleFavorite(id) { S.favorites = (await call('library:favorite', id)).map(String); }
export async function toggleHidden(id, quiet = false) {
  const was = S.hidden.includes(String(id)); S.hidden = (await call('library:hide', id)).map(String);
  if (!quiet) toast(was ? 'Game unhidden.' : 'Game hidden.', '', { label: 'Undo', fn: () => toggleHidden(id, true) });
}
// several games at once (Ctrl or Shift in the library): set favourite or hidden for each that is not already that way
export async function bulk(kind, ids) {
  const key = kind === 'hide' ? 'hidden' : 'favorites', now = new Set(S[key]), todo = ids.filter((id) => !now.has(String(id)));
  for (const id of todo) { const l = (await call(kind === 'hide' ? 'library:hide' : 'library:favorite', id)).map(String); S[key] = l; }
  S.sel = [];
  toast((kind === 'hide' ? 'Hid ' : 'Added to favorites: ') + todo.length + (todo.length === 1 ? ' game.' : ' games.'), '', { label: 'Undo', fn: async () => { for (const id of todo) S[key] = (await call(kind === 'hide' ? 'library:hide' : 'library:favorite', id)).map(String); } });
}
export function pick(id, e) {
  id = String(id); const i = S.sel.indexOf(id);
  if (e && e.shiftKey && S.sel.length && S.visible.length) {
    const last = S.sel[S.sel.length - 1], a = S.visible.indexOf(last), b = S.visible.indexOf(id);
    if (a >= 0 && b >= 0) { const [lo, hi] = a < b ? [a, b] : [b, a]; S.sel = [...new Set([...S.sel, ...S.visible.slice(lo, hi + 1)])]; return; }
  }
  S.sel = i >= 0 ? S.sel.filter((x) => x !== id) : [...S.sel, id];
}
export async function saveCollections() { await call('library:collections', $state.snapshot(S.collections)); }

export async function play(g) {
  const r = await call('game:launch', { id: g.id, name: g.name });
  if (!r.ok) toast(r.error || 'Could not start the game.', 'bad');
  else { sfx.play(); S.running = { id: g.id, name: g.name, starting: true, since: 0, steam: !!r.steamStarting }; if (r.steamStarting) toast('Steam is not running, so SteamLite is starting it first. The game opens when Steam is ready.'); }
}
export async function stop(g) { sfx.stop(); await call('game:stop', g.id); }

// the settings that change how the whole app looks are put on the page as attributes the style sheet reads
let lastScale = '';
export function applySettings() {
  const r = document.documentElement.dataset, s = S.settings || {};
  configureSound(s, () => !!(S.running && S.settings.gameLite !== false));
  r.lite = s.lightGfx ? '1' : ''; r.motion = s.reduceMotion ? 'reduced' : ''; r.bg = s.animBg === false ? 'still' : ''; r.accent = s.artColour === false ? 'fixed' : ''; { const t = S.mod ? S.mod.base : s.theme; r.theme = ['purple', 'gta6', 'xmas', 'discord'].includes(t) && themeOpen(t) ? t : ''; }       // a module in use replaces your theme: only the theme it includes (if any) is shown
  S.live = { theme: r.theme, snow: s.snow !== false };
  if ((s.uiScale || 'normal') !== lastScale) { lastScale = s.uiScale || 'normal'; window.sl.call('app:zoom').catch(() => { }); }      // the window zoom is set by the core
  if (s.artColour === false) document.documentElement.style.removeProperty('--glow');      // the theme's own colour
}
export async function init() {
  const b = await call('app:boot');
  S.version = b.version; S.whatsNew = b.justUpdated || null; S.signedIn = b.signedIn; S.migrate = !!b.needsSteamLogin; S.steamId = b.steamId; S.settings = b.settings; S.running = b.running; S.ui = b.ui || {}; S.ready = true; applySettings();
  if (b.signedIn && !b.needsSteamLogin) { const sp = b.settings.startPage, last = S.ui.page; if (sp === 'library') S.view = 'library'; else if (sp === 'last' && ['library', 'news', 'stats', 'settings'].includes(last)) S.view = last; }
  import('./modules.svelte.js').then((m) => { m.applyModule(b.module); m.installSafeKey(); });                // the module you chose, applied before anything else is drawn
  window.sl.on('game:state', (d) => {
    if (d.status === 'running') S.running = { id: d.id, name: (game(d.id) || {}).name || '', since: d.since, starting: false };
    else if (d.status === 'starting') S.running = { ...(S.running || {}), id: d.id, name: (game(d.id) || {}).name || '', since: 0, starting: true, steam: !!d.steam };
    else if (d.status === 'stopped') {
      S.running = null;
      const g = game(d.id); if (g && d.telemetry) { g.seconds = d.telemetry.playtime; g.launches = d.telemetry.launches; g.lastPlayed = d.telemetry.lastPlayed; }
    }
  });
  // SteamLite can be paused while a game runs in front of it; when it wakes up, this brings it up to date
  window.sl.on('game:sync', (r) => { const was = S.running; S.running = r ? { id: r.id, name: r.name, since: r.since, starting: !!r.starting } : null; if (was && !r) loadLibrary(); });
  window.sl.on('library:types', () => { if (S.settings.smartLibrary) loadLibrary(); });         // Steam's store has said what some apps are: the Smart library list is updated
  window.sl.on('app:showUpdate', () => { S.updateHidden = false; });
  window.sl.on('update:available', (u) => { S.update = u; S.updateHidden = false; });
  window.sl.on('update:progress', (p) => { S.updatePct = p.percent; });
  // Epic Games: its state, and the one-time question about adding it
  window.sl.call('epic:status').then((e) => { S.epic = e; if (e && e.supported && !e.asked && b.signedIn && !b.needsSteamLogin) setTimeout(() => { if (S.epic && !S.epic.asked) S.epicPrompt = true; }, 2500); }).catch(() => { });
  window.sl.on('epic:update', (e) => { const sig = (x) => x ? [x.enabled, x.installed, x.owned, x.signedIn].join() : ''; const was = sig(S.epic); S.epic = e; if (was !== sig(e)) loadLibrary(); });
  window.sl.on('epic:failed', (e) => toast('Could not install ' + e.name + ': ' + e.error, 'bad'));
  window.sl.on('update:ready', () => { S.updateState = 'ready'; });
  // downloads: the core watches Steam and tells the window as it changes (the check every few seconds stays as a back-up)
  window.sl.on('downloads:update', (l) => {
    const o = {}; for (const x of l || []) o[x.id] = x;
    setProgress(o);
  });
  window.sl.on('downloads:done', (e) => { S.dlTick++; toast((e.kind === 'update' ? 'Updated: ' : 'Ready to play: ') + e.name); });
  pollProgress();
  call('discord:link').then((l) => { S.discordLink = l; }).catch(() => { });
  if (S.signedIn) { loadLibrary(); refreshAccounts(); if (!b.needsSteamLogin) loadLook().then(() => { if (S.me && S.me.linked && !S.me.prompted) S.onboard = true; }); }
}

// ---- accounts (the picture in the title bar opens a menu with these) ----
export const A = $state({ profiles: [], activeId: null });
export async function refreshAccounts() { try { const r = await call('account:list'); A.profiles = r.profiles; A.activeId = r.activeId; } catch (e) { } }
export async function switchAccount(id) {
  if (!(await call('account:switch', id))) return false;
  S.steamId = id; S.games = []; S.favorites = []; S.hidden = []; S.collections = {}; S.view = 'home'; S.gameId = null;
  await refreshAccounts(); loadLibrary(); loadLook(); toast('Switched account.'); return true;
}
export async function signOutAll() { await call('account:signOut'); S.signedIn = false; S.migrate = false; S.games = []; A.profiles = []; A.activeId = null; }
