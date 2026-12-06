'use strict';
// The core: answers the window's questions. Every channel is "area:action"; the window reaches them with sl.call('area:action', ...).
const fs = require('fs'), path = require('path');
const bridge = require('./shim/bridge');
const store = require('./store'), steam = require('./steam'), account = require('./account'), lib = require('./library'), play = require('./play'), update = require('./update');

// "channel": "beta" in core/package.json marks a pre-release build: it is shown as 26.11.beta and counts as older than the final 26.11
const BETA = (() => { try { return require('./package.json').channel === 'beta'; } catch (e) { return false; } })();
// the shell passes its 3-part version (Windows and Cargo need that); a 4-part hotfix number like 26.11.4.1 lives in core/package.json
const VERSION = (() => { const s = process.env.SL_VERSION || '0.0.0'; try { const p = require('./package.json').version; if (p && p.startsWith(s) && /^\d+(\.\d+){2,3}$/.test(p)) return p + (BETA ? '-beta' : ''); } catch (e) { } return s + (BETA ? '-beta' : ''); })();
const display = (v) => String(v).replace(/[.-]?beta.*$/i, '').replace(/\.0$/, '') + (/beta/i.test(String(v)) ? '.beta' : '');   // 26.11.0 is shown as 26.11
const handlers = new Map();
const on = (ch, fn) => handlers.set(ch, fn);
const emit = (ch, ...a) => bridge.emit(ch, a);
const native = (op, ...a) => bridge.native(op, ...a);
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

// the small everyday settings (the window reads them with app:boot and changes them with settings:set)
const PREFS = { uiScale: 'normal', island: true, startPage: 'home', splash: true, confirmClose: true, reduceMotion: false, artColour: false, animBg: true, gameLite: true, whatsNew: true, theme: 'default', defaultSort: 'recent', notifyStop: false, notifyDone: true, showAllApps: false, closeToTray: false, startMinimised: false, pauseInGame: false, lightGfx: process.platform === 'linux', navSounds: false, soundVolume: 'medium', discord: false, discordNames: true, discordStats: true, discordBrowse: true, discordButtons: true, onlineShare: false, smartLibrary: false, snow: true, modulesOn: true, onlineDiscord: false };
const prefs = () => Object.fromEntries(Object.entries(PREFS).map(([k, d]) => [k, store.get('pref.' + k, d)]));
const fmtTime = (sec) => (sec >= 3600 ? Math.floor(sec / 3600) + ' h ' + Math.round((sec % 3600) / 60) + ' min' : Math.max(1, Math.round(sec / 60)) + ' min');
const stats = require('./stats'), online = require('./online'), modules = require('./modules');
require('./apptypes').setOnChange(() => emit('library:types'));
const presence = require('./discord')({ store, steam, lib, version: display(VERSION), log: (m) => console.log(m) });
const island = require('./island')({
  play,
  openMain: () => native('restore', 'main').catch(() => { }),
  showUpdateInApp: () => emit('app:showUpdate')
});
// download tracking: watches Steam's downloads in the background, tells the window and Island, and keeps the history
const downloads = require('./downloads');
downloads.start({
  change: (l) => { emit('downloads:update', l); island.setDownloads(l); },
  done: (e) => {
    emit('downloads:done', e); island.onDownloadDone(e);
    if (store.get('pref.notifyDone', true)) native('notify', { title: e.kind === 'update' ? 'Update finished' : 'Download finished', body: (e.name || 'Your game') + (e.kind === 'update' ? ' is up to date.' : ' is ready to play.') }).catch(() => { });
  },
  io: () => (process.platform === 'win32' ? native('procIo', 'steam.exe') : downloads.linuxIo()),        // how much Steam has written: its real speed (Steam itself only records progress when paused)
  quiet: () => !!(play.running() && store.get('pref.gameLite', true))     // while a game runs, SteamLite looks only now and then
});
// Epic Games: installed games from the Epic launcher, and the whole library through Legendary (only after the user asks for it)
const epic = require('./epic');
epic.setEmit((ch, d) => emit(ch, d)); epic.start();
epic.setHooks({ progress: (id, x) => downloads.setExternal(id, x), done: (e) => downloads.finishExternal(e) });
play.setEmit((ch, d) => {
  emit(ch, d);
  if (ch === 'game:state') presence.onGame(d);
  if (ch === 'game:state') island.onGame(d);
  if (ch === 'game:state' && d.status === 'stopped') tray.sync().catch(() => { });
  if (ch === 'game:state') setTimeout(() => pauser.apply(), 50);
  if (ch === 'game:state' && d.status === 'stopped' && d.seconds >= 60 && store.get('pref.notifyStop', false)) native('notify', { title: 'Session ended', body: (d.name || 'Your game') + ' - played for ' + fmtTime(d.seconds) }).catch(() => { });
});

// ---- start ----
// After an update the window shows what changed. The version that last ran is remembered; it is only reported once, and only for an update (not a downgrade).
function whatChanged() {
  const now = VERSION + (BETA ? '-beta' : ''), prev = store.get('lastVersion', '');
  store.set('lastVersion', now);
  if (!prev || prev === now || !prefs().whatsNew || update.compare(now, prev) <= 0) return null;
  return { from: display(prev), to: display(now), tag: 'v' + now };
}
// what to paste into a bug report: nothing personal (no Steam ID, name, folder or game list)
async function diagnosticsText() {
  const os = require('os'), prof = await steam.listProfiles();
  return [
    'SteamLite ' + display(VERSION) + (BETA ? ' (beta build)' : ''),
    'Update channel: ' + channel(),
    (process.platform === 'win32' ? 'Windows: ' : 'System: ') + (os.version ? os.version() : process.platform) + ' ' + os.release() + ' (' + os.arch() + ')',
    'Signed in: ' + (steam.signedIn() ? 'yes' : 'no') + ', accounts: ' + (((prof || {}).profiles || []).length),
    'Running a game: ' + (play.running() ? 'yes' : 'no'),
    'Theme: ' + prefs().theme + ', reduce motion: ' + (prefs().reduceMotion ? 'on' : 'off'),
    'Time: ' + new Date().toISOString()
  ].join('\n');
}
on('online:me', () => online.me());
on('online:look', () => online.getLook());
on('online:setLook', (p) => online.setLook(p));
on('online:image', (p) => online.setImage(p && p.kind, p && p.data));
on('online:share', (p) => online.setShare(!!(p && p.on), !(p && p.keepPrompt)));
on('friends:list', (p) => online.friends(!!(p && p.force)));
on('friends:badges', (ids) => online.badges(ids));
on('friends:player', (p) => online.player(p));
on('friends:find', (code) => online.find(code));
on('stats:get', (r) => stats.compute(store.get('sessionHistory', []), ['week', 'month', 'all'].includes(r) ? r : 'month'));
on('presence:preview', (p) => presence.preview(p));
const dauth = require('./discordauth');
on('discord:oauthStart', () => dauth.start((u) => native('openExternal', u)));
on('discord:oauthPoll', () => dauth.poll());
on('discord:oauthCancel', () => dauth.cancel());
on('discord:link', () => presence.link());
on('discord:connect', () => presence.connect());
on('discord:unlink', () => presence.unlink());
// ---- customisation modules ----
const b64 = (files) => Object.fromEntries(Object.entries(files || {}).filter(([p, v]) => /^assets\/[a-z0-9._-]{1,60}$/i.test(p) && typeof v === 'string' && v.length < 2200000).map(([p, v]) => [p, Buffer.from(v, 'base64')]));
on('modules:list', () => ({ modules: modules.list(), on: modules.enabled() }));
on('modules:active', () => modules.active());
on('modules:setActive', (id) => modules.setActive(id ? String(id) : null));
on('modules:remove', (id) => modules.remove(String(id)));
on('modules:get', (id) => { const v = modules.readFolder(String(id)); if (!v) return null; return { manifest: JSON.parse(fs.readFileSync(path.join(store.userData, 'modules', String(id), 'module.json'), 'utf8')), assets: v.assets }; });
on('modules:preview', (p) => modules.preview(p && p.manifest, b64(p && p.files)));
on('modules:save', (p) => { const v = modules.save(p && p.manifest, b64(p && p.files)); return { ok: v.ok, errors: v.errors, warnings: v.warnings, id: v.module && v.module.id }; });
on('modules:gallery', () => modules.gallery());
on('modules:installGallery', async (id) => { const v = await modules.installFromGallery(String(id)); return { ok: v.ok, errors: v.errors, warnings: v.warnings, id: v.module && v.module.id }; });
on('modules:installRepo', async (r) => { const v = await modules.installFromRepo(String(r || '')); return { ok: v.ok, errors: v.errors, warnings: v.warnings, id: v.module && v.module.id }; });
on('modules:import', (text) => { const v = modules.importText(text); return { ok: v.ok, errors: v.errors, warnings: v.warnings, id: v.module && v.module.id }; });
const ghub = require('./github');
on('github:status', () => ghub.status());
on('github:start', () => ghub.start());
on('github:poll', () => ghub.poll());
on('github:cancel', () => ghub.cancel());
on('github:signOut', () => ghub.signOut());
on('modules:publish', (id) => modules.publish(String(id)));
on('modules:updates', () => modules.updates());
const uipv = require('./uipreview');
on('uipreview:status', () => uipv.status());
on('uipreview:available', () => uipv.available());
on('uipreview:download', () => uipv.download());
on('uipreview:set', (on) => uipv.set(!!on));
on('uipreview:remove', () => uipv.remove());
on('uipreview:load', () => uipv.load());
on('uipreview:failed', (m) => uipv.failed(m));
on('modules:share', async (id) => { const r = modules.exportFile(String(id)); if (!r.ok) return r; native('openPath', path.dirname(r.file)).catch(() => { }); return { ok: true, file: r.file }; });
on('modules:submit', async (id, link) => { const r = modules.exportFile(String(id)), url = modules.submitUrl(String(id), /^https:\/\/gist\.github\.com\//.test(String(link || '')) ? String(link) : ''); if (!r.ok || !url) return { ok: false }; native('openExternal', url).catch(() => { }); native('openPath', path.dirname(r.file)).catch(() => { }); return { ok: true, file: r.file }; });
on('presence:page', (p) => { presence.page(p); return true; });
on('presence:status', () => presence.status());
// how big the whole app is drawn: the window's own zoom, so every page, menu and animation follows
const ZOOM = { small: 0.9, normal: 1, large: 1.15, larger: 1.3 };
on('app:zoom', () => { native('zoom', 'main', ZOOM[prefs().uiScale] || 1).catch(() => { }); return true; });
on('app:diagnostics', () => diagnosticsText());
// copied by the system's own clipboard tool (clip on Windows, wl-copy or xclip on Linux), so the window never asks for clipboard permission
const copyText = (text) => require('./platform').copyText(text);
on('app:copyText', (t) => copyText(String(t == null ? '' : t).slice(0, 300)));
on('app:copyDiagnostics', async () => copyText(await diagnosticsText()));
on('app:boot', async () => ({
  justUpdated: whatChanged(),
  version: display(VERSION), signedIn: steam.signedIn(), needsSteamLogin: steam.signedIn() && !store.get('steamLoginMigrated'), steamId: steam.current().steamId,
  settings: { ...prefs(), channel: channel(), betaBuild: BETA && process.platform === 'win32', releaseAvailable: true, autoUpdate: store.get('autoUpdate', true), startWithWindows: !!store.get('startWithWindows', false), lowMemory: !!store.get('lowMemory', false) },
  running: play.running(),
  ui: store.get('ui', {}),
  module: modules.active()
}));
// what the window should remember between runs: the last page, the library's sort and filter
on('ui:set', (p) => { const cur = store.get('ui', {}), n = {}; for (const [k, v] of Object.entries(p || {})) if (/^[a-z]{1,12}$/i.test(k) && (typeof v === 'string' && v.length < 60)) n[k] = v; store.set('ui', Object.assign(cur, n)); return true; });
// the window's close button: hides to the tray when that is switched on (play time keeps counting), otherwise quits
on('app:quit', () => { if (store.get('pref.closeToTray', false)) { tray.sync().catch(() => { }); return native('hide', 'main'); } return native('exit'); });
on('app:openUrl', (u) => (/^https:\/\//i.test(String(u)) ? native('openExternal', String(u)) : null));
on('settings:set', (p) => {
  const s = p || {};
  if ('autoUpdate' in s) store.set('autoUpdate', !!s.autoUpdate);
  if ('lowMemory' in s) store.set('lowMemory', !!s.lowMemory);
  if (s.channel === 'beta' || s.channel === 'release') { store.set('updateChannel', s.channel); update.reset && update.reset(); }
  if ('startWithWindows' in s) { store.set('startWithWindows', !!s.startWithWindows); native('autostart', !!s.startWithWindows).catch(() => { }); }
  for (const k of Object.keys(PREFS)) {                                 // the everyday settings: only known names, and only the right kind of value
    if (!(k in s)) continue; const v = s[k];
    if (typeof PREFS[k] === 'boolean') store.set('pref.' + k, !!v);
    else if (k === 'startPage' && ['home', 'library', 'last'].includes(v)) store.set('pref.' + k, v);
    else if (k === 'theme' && ['default', 'purple', 'gta6', 'xmas', 'discord'].includes(v)) store.set('pref.' + k, v);
    else if (k === 'uiScale' && ['small', 'normal', 'large', 'larger'].includes(v)) store.set('pref.' + k, v);
    else if (k === 'soundVolume' && ['low', 'medium', 'high'].includes(v)) store.set('pref.' + k, v);
    else if (k === 'defaultSort' && ['name', 'played', 'recent', 'installed', 'size'].includes(v)) store.set('pref.' + k, v);
  }
  if ('onlineShare' in s) online.setShare(!!s.onlineShare, false);
  tray.sync();
  pauser.apply();
  island.refresh();
  presence.refresh();
  return true;
});
on('app:openDataFolder', () => native('openPath', store.userData));
on('app:clearCache', () => { const d = require('path').join(store.userData, 'apicache'); let n = 0; try { for (const f of fs.readdirSync(d)) { fs.unlinkSync(require('path').join(d, f)); n++; } } catch (e) { } return { ok: true, files: n }; });

// ---- accounts ----
on('account:list', () => steam.listProfiles());
// Sign in with Steam (through the SteamLite server). Everyone does this once, even if they were already signed in with a Steam ID and API key.
on('account:steamLogin', (p) => account.loginStart((u) => native('openExternal', u), p && p.keep));
on('account:steamLoginCheck', () => account.loginCheck());
on('account:steamLoginCancel', () => account.loginCancel());
on('account:steamLoginReopen', async () => { const u = await account.reopenUrl(); if (u) await native('openExternal', u); return !!u; });
on('account:saveKey', (p) => account.saveKey(p && p.key));
if (process.env.SL_MOCK === '1') on('account:signIn', ({ steamId, apiKey }) => steam.signIn(steamId, apiKey));   // (test mode only: signing in by typing an ID and key is gone)
on('account:switch', (id) => steam.switchTo(String(id)));
on('account:remove', (id) => steam.removeProfile(String(id)));
on('account:signOut', () => steam.signOut());
on('account:profile', async () => {
  const info = await steam.profileInfo(); if (!info) return null;
  const hist = store.get('sessionHistory', []), tel = store.get('telemetry', {});
  const week = Date.now() - 7 * 864e5, total = Object.values(tel).reduce((a, t) => a + (t.playtime || 0), 0);
  return Object.assign(info, { stats: { totalSeconds: total, weekSeconds: hist.filter((h) => h.start > week).reduce((a, h) => a + h.seconds, 0), sessions: hist.length }, recent: hist.slice(-12).reverse() });
});

// ---- library ----
on('library:get', () => lib.get());
on('library:cached', () => lib.get({ cached: true }));      // the saved copy, at once
on('library:progress', () => downloads.progress());         // games Steam is downloading, installing or updating (with speed and time left)
on('downloads:get', () => downloads.get());                  // what is downloading now, and the finished ones
on('downloads:clear', () => downloads.clearHistory());
on('downloads:remove', (t) => downloads.removeEntry(Number(t)));
on('library:favorite', (id) => lib.toggle('favorites', id));
on('library:hide', (id) => lib.toggle('hiddenGames', id));
on('library:collections', (c) => { store.set('collections', c && typeof c === 'object' ? c : {}); return true; });
on('library:storage', () => lib.storage());

// ---- one game ----
on('game:launch', (p) => play.launch(p || {}));
on('game:stop', (id) => play.stop(id));
on('game:steamAction', (p) => {
  if (p && String(p.id).startsWith('epic:')) { const g = epic.find(p.id); if (!g) return false;
    if (p.action === 'uninstall') return epic.uninstall(g.id);
    if (p.action !== 'install') return false;
    const st = epic.status(); if (st.signedIn && st.toolReady) return epic.install(g.id);       // SteamLite installs it itself
    return !!(g.epicNs && epic.openUri(epic.appUri(g, 'install'))); }       // Epic: its own launcher does the installing
  const a = { install: 'install', uninstall: 'uninstall', verify: 'validate' }[p && p.action]; return a && /^\d+$/.test(String(p.id)) ? native('openExternal', `steam://${a}/${p.id}`) : false; });
on('game:openFolder', async (id) => { const e = String(id).startsWith('epic:') ? epic.find(id) : null; if (e && e.folder) { native('openPath', e.folder); return true; } const g = (await lib.get()).games.find((x) => x.id === String(id)); if (g && g.installdir) { native('openPath', path.join(g.commonPath, g.installdir)); return true; } return false; });
on('game:config', (id) => store.get('gameConfigs', {})[String(id)] || { args: '', exePath: '', admin: false });
on('game:saveConfig', ({ id, args, exePath, admin }) => { const c = store.get('gameConfigs', {}); c[String(id)] = Object.assign(c[String(id)] || {}, { args: String(args || ''), exePath: String(exePath || ''), admin: !!admin }); store.set('gameConfigs', c); return true; });
on('game:achievements', (id) => steam.achievements(String(id)));
on('game:news', (id) => steam.news(String(id), 6, 4000));
on('game:notes', (id) => store.get('gameNotes', {})[String(id)] || '');
on('game:saveNotes', ({ id, text }) => { const n = store.get('gameNotes', {}); n[String(id)] = String(text || '').slice(0, 20000); store.set('gameNotes', n); return true; });
on('game:screenshots', async (id) => {
  try {
    const dir = path.join(await lib.steamPath(), 'userdata', String(BigInt(steam.current().steamId) - 76561197960265728n), '760', 'remote', String(id), 'screenshots');
    return fs.readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)).map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t).slice(0, 24).map((x) => path.join(dir, x.f));
  } catch (e) { return []; }
});

// ---- games added by hand ----
on('epic:status', () => epic.status());
on('epic:enable', (on) => epic.enable(!!on));
on('epic:dismiss', () => epic.dismiss());
on('epic:download', () => epic.download());
on('epic:login', (code) => epic.login(code));
on('epic:logout', () => epic.logout());
on('epic:refresh', () => epic.refresh(true));
on('epic:remove', () => epic.remove());
on('epic:install', (id) => epic.install(String(id)));
on('epic:cancel', (id) => epic.cancel(String(id)));
on('epic:uninstall', (id) => epic.uninstall(String(id)));
on('epic:base', () => epic.baseDir());
on('epic:chooseBase', async () => { const r = await native('dialogOpen', { title: 'Where should Epic games be installed?', properties: ['openDirectory', 'createDirectory'] }); const p = r && r[0]; return p ? epic.setBase(p) : null; });
on('downloads:cancel', (id) => (String(id).startsWith('epic:') ? epic.cancel(String(id)) : false));
on('epic:loginUrl', () => { const u = epic.loginUrl(); native('openExternal', u); return u; });
on('nonsteam:add', (p) => lib.addNonSteam(p || {}));
on('nonsteam:remove', (id) => lib.removeNonSteam(String(id)));
on('dialog:exe', async () => { const r = await native('dialogOpen', { title: 'Choose the game file', properties: ['openFile'], filters: [{ name: 'Programs', extensions: ['exe'] }] }); return (r && r[0]) || null; });

// ---- news ----
const feedCache = { at: 0, items: [] };
on('news:feed', async () => {
  if (Date.now() - feedCache.at < 20 * 60 * 1000) return feedCache.items;
  const g = (await lib.get()).games.filter((x) => !x.nonSteam && /^\d+$/.test(x.id));
  const pick = g.sort((a, b) => (b.seconds + b.steamMinutes * 60) - (a.seconds + a.steamMinutes * 60)).slice(0, 12);
  const items = (await Promise.all(pick.map((x) => steam.news(x.id, 2, 500).then((n) => n.map((i) => Object.assign(i, { game: x.name })))))).flat().sort((a, b) => b.date - a.date).slice(0, 40);
  feedCache.at = Date.now(); feedCache.items = items; return items;
});
// News as Markdown: news/index.json lists the posts (newest first), and each post is news/<id>.md. Older versions read news.json instead (still published).
const NEWS_BASE = 'https://raw.githubusercontent.com/imnotfisy/SteamLite/main/';
async function newsText(rel) {
  if (process.env.SL_MOCK === '1' && process.env.SL_NEWS_DIR) return fs.readFileSync(path.join(process.env.SL_NEWS_DIR, rel), 'utf8');
  const r = await fetch(NEWS_BASE + rel + '?t=' + Math.floor(Date.now() / 60000), { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'SteamLite' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}
on('news:list', async () => {
  try {
    const d = JSON.parse(await newsText('news/index.json'));
    return { posts: (Array.isArray(d.posts) ? d.posts : []).filter((p) => p && /^[\w.-]+$/.test(String(p.id || '')) && p.title && p.date).slice(0, 200) };
  } catch (e) { return { posts: [], failed: true }; }
});
const postCache = new Map();
on('news:post', async (file) => {
  file = String(file || ''); if (!/^[\w.-]+\.md$/.test(file)) return null;
  if (postCache.has(file)) return postCache.get(file);
  try { const text = await newsText('news/' + file); postCache.set(file, text); return text; } catch (e) { return null; }
});

// the roadmap lives in roadmap.json on GitHub, so it can change without a release
on('news:roadmap', async () => {
  try {
    const d = (process.env.SL_MOCK === '1' && process.env.SL_ROADMAP_FILE) ? JSON.parse(fs.readFileSync(process.env.SL_ROADMAP_FILE, 'utf8')) : await steam.getJson('https://raw.githubusercontent.com/imnotfisy/SteamLite/main/roadmap.json', { timeout: 8000, cache: false });
    return { updated: String(d.updated || ''), items: Array.isArray(d.items) ? d.items.slice(0, 30) : [] };
  } catch (e) { return { updated: '', items: [] }; }
});
on('news:steamlite', async () => {
  try { const d = (process.env.SL_MOCK === '1' && process.env.SL_NEWS_FILE) ? JSON.parse(fs.readFileSync(process.env.SL_NEWS_FILE, 'utf8')) : await steam.getJson('https://raw.githubusercontent.com/imnotfisy/SteamLite/main/news.json', { timeout: 8000, cache: false }); return { news: Array.isArray(d.news) ? d.news.slice(0, 20) : [], changelog: d.changelog || null }; }
  catch (e) { return { news: [], changelog: null }; }
});

// Game pictures for games whose art is stored under a code in the address (most new releases): Steam's store tells us the exact files.
// The window tries the usual addresses first and only asks for this when they all fail. Answers are kept for a week.
const artMem = new Map();
on('art:resolve', async (id) => {
  id = String(id || ''); if (!/^\d{1,10}$/.test(id)) return null;
  const kept = store.get('artmap', {}), hit = artMem.get(id) || kept[id];
  if (hit && Date.now() - hit.at < 7 * 864e5) return hit.v;
  try {
    const input = encodeURIComponent(JSON.stringify({ ids: [{ appid: Number(id) }], context: { language: 'english', country_code: 'US' }, data_request: { include_assets: true } }));
    const d = await steam.getJson('https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=' + input, { timeout: 8000, cache: false });
    const a = d && d.response && d.response.store_items && d.response.store_items[0] && d.response.store_items[0].assets; if (!a || !a.asset_url_format) return null;
    const hosts = ['https://shared.fastly.steamstatic.com/store_item_assets/', 'https://shared.akamai.steamstatic.com/store_item_assets/', 'https://cdn.cloudflare.steamstatic.com/store_item_assets/'];
    const url = (file) => (file ? hosts.map((h) => h + a.asset_url_format.replace('${FILENAME}', file)) : []);
    const v = { capsule: [...url(a.library_capsule), ...url(a.library_capsule_2x), ...url(a.main_capsule), ...url(a.header)], hero: [...url(a.library_hero), ...url(a.library_hero_2x), ...url(a.page_background), ...url(a.header)], header: [...url(a.header), ...url(a.header_2x), ...url(a.main_capsule)] };
    const rec = { at: Date.now(), v }; artMem.set(id, rec); kept[id] = rec; store.set('artmap', kept); return v;
  } catch (e) { return null; }
});

// the full notes of one release, from GitHub (a news post or the "What's new" card can point to one with "release": "v26.11.1")
const releaseCache = new Map();
on('news:release', async (tag) => {
  tag = String(tag || ''); if (!/^v[0-9A-Za-z.-]{1,30}$/.test(tag)) return null;
  if (releaseCache.has(tag)) return releaseCache.get(tag);
  try {
    const d = await steam.getJson('https://api.github.com/repos/imnotfisy/SteamLite/releases/tags/' + tag, { timeout: 8000, cache: false, headers: { 'User-Agent': 'SteamLite' } });
    const r = { name: d.name || tag, body: d.body || '', date: d.published_at || '', url: d.html_url || '', pre: !!d.prerelease }; releaseCache.set(tag, r); return r;
  } catch (e) { return null; }
});

// ---- updates ----
let notified = null;
// the update channel: Beta (new features first) or Stable. A beta build starts on Beta and can switch to Stable, which offers the final 26.11 release.
const channel = () => { const c = store.get('updateChannel'); return c === 'beta' || c === 'release' ? c : (BETA ? 'beta' : 'release'); };
async function checkUpdate(quiet) {
  const r = await update.check(VERSION, channel());
  if (r.available && notified !== r.version) { notified = r.version; emit('update:available', { version: display(r.version), notes: r.notes }); }
  if (r.available) island.setUpdate({ state: 'available', version: display(r.version), pct: 0 }); else if (r.ok) island.setUpdate(null);
  return Object.assign(r, r.version ? { version: display(r.version) } : {});
}
on('update:check', () => checkUpdate(false));
on('update:install', async () => {
  const v = (update.pending && update.pending()) || '';
  island.setUpdate({ state: 'downloading', version: v, pct: 0 });
  const r = await update.install((percent) => { emit('update:progress', { percent }); island.setUpdate({ state: 'downloading', version: v, pct: percent }); });
  if (r.ok) { emit('update:ready', {}); island.setUpdate({ state: 'ready', version: v, pct: 100 }); } else island.setUpdate({ state: 'available', version: v, pct: 0 });
  return r;
});
// "Go back to stable" on a beta build: download the newest stable Setup, make Stable the update channel again, start it and quit
let returning = false;
on('update:goStable', async () => {
  if (!BETA || returning) return { ok: false, error: BETA ? 'Already working on it.' : 'This is not a beta.' };
  returning = true;
  try {
    const r = await update.goStable((percent) => emit('stable:progress', { percent }));
    if (!r.ok) return r;
    store.set('updateChannel', 'release'); store.flush();
    if (!update.runInstaller()) return { ok: false, error: 'Could not start the installer.' };
    setTimeout(() => native('exit'), 300); return { ok: true };
  } finally { returning = false; }
});
on('update:restart', async () => {
  if (!update.runInstaller()) return false;
  setTimeout(() => native('exit'), 300); return true;
});

// ---- wiring ----
bridge.setHandlers(async (ch, args) => {
  const fn = handlers.get(ch);
  if (!fn) throw new Error('Unknown request: ' + ch);
  return fn(...args);
}, () => { });
// ---- the tray icon: close to tray, start minimised, and a menu with your recent games ----
const tray = (() => {
  let made = false;
  const wanted = () => !!(store.get('pref.closeToTray', false) || store.get('pref.startMinimised', false));
  async function items() {
    let recent = [];
    try { recent = (await lib.get({ cached: true })).games.filter((g) => g.installed && g.lastPlayed).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 5); } catch (e) { }
    const m = [{ id: 'open', label: 'Open SteamLite' }];
    if (recent.length) { m.push({ type: 'separator' }); for (const g of recent) m.push({ id: 'play:' + g.id, label: 'Play ' + g.name }); }
    m.push({ type: 'separator' }, { id: 'quit', label: 'Quit SteamLite' });
    return m;
  }
  async function sync() {
    if (wanted() && !made) { made = true; try { await native('trayCreate', { path: path.join(__dirname, 'icon.ico') }); await native('trayTooltip', 'SteamLite'); } catch (e) { made = false; return; } }
    else if (!wanted() && made) { made = false; native('trayDestroy').catch(() => { }); return; }
    if (made) native('trayMenu', await items()).catch(() => { });
  }
  return { sync, wanted };
})();
bridge.onEvent('tray-click', () => native('restore', 'main').catch(() => { }));
bridge.onEvent('tray-menu', (d) => {
  const id = String((d && d.id) || '');
  if (id === 'open') native('restore', 'main').catch(() => { });
  else if (id === 'quit') native('exit');
  else if (id.startsWith('play:')) play.launch({ id: id.slice(5) }).then((r) => { if (r && !r.ok) native('notify', { title: 'SteamLite', body: r.error }).catch(() => { }); }).catch(() => { });
});
// the window's position is remembered (it cannot be resized), and put back if that spot is still on a screen
let posT = null;
// "Pause SteamLite while you play": while a game is running and SteamLite is in the background (behind the game, minimised or in the tray), the page is paused
// completely, so it draws nothing and uses almost no CPU, GPU or memory. It wakes the moment you open it, and the window is told what happened meanwhile.
const pauser = (() => {
  let paused = false, focused = true, minimized = false, visible = true;
  const apply = () => {
    const r = play.running(), want = !!(store.get('pref.pauseInGame', false) && r && !r.starting && (!focused || minimized || !visible));
    if (want === paused) return; paused = want;
    native('webviewSuspend', want).catch(() => { });
    if (!want) setTimeout(() => emit('game:sync', play.running()), 250);
  };
  const note = (s) => { if (!s) return; if ('focused' in s) focused = !!s.focused; if ('minimized' in s) minimized = !!s.minimized; if ('visible' in s) visible = !!s.visible; apply(); };
  return { apply, note };
})();
bridge.onEvent('window-state', (d) => {
  if (d && d.label === 'main') pauser.note(d.state);
  const p = d && d.state && d.state.pos; if (!d || d.label !== 'main' || !p || !isFinite(p.x) || !isFinite(p.y) || p.x < -10000) return;
  clearTimeout(posT); posT = setTimeout(() => store.set('windowPos', { x: Math.round(p.x), y: Math.round(p.y) }), 800);
});
// closing hides SteamLite to the tray when that is switched on (play time keeps counting); otherwise it quits
bridge.onEvent('close-requested', () => { if (tray.wanted() && store.get('pref.closeToTray', false)) native('hide', 'main').catch(() => { }); else { play.running(); native('exit'); } });
bridge.onEvent('ui-ready', async () => {
  presence.start();
  tray.sync().catch(() => { });
  const pos = store.get('windowPos'); if (pos) await native('setPosition', pos).catch(() => { });
  // started by Windows a moment after sign-in, with "Start minimised" on: stay in the tray instead of opening the window
  const atLogin = require('os').uptime() < 300;
  if (!(store.get('pref.startMinimised', false) && store.get('startWithWindows', false) && atLogin)) native('show', 'main').catch(() => { });
  if (store.get('autoUpdate', true)) setTimeout(() => checkUpdate(true).catch(() => { }), 3000);
});
setInterval(() => { if (store.get('autoUpdate', true)) checkUpdate(true).catch(() => { }); }, 4 * 3600 * 1000).unref();
