'use strict';
// Discord Rich Presence. Talks to the Discord app on this PC over its local pipe (no package needed), and keeps one card up to date:
//  - playing: the game, its art, the real session timer, and a line that rotates through things SteamLite really tracks
//    (achievements and what was unlocked this session, total time, this week's time, day streak, where it ranks in your library)
//  - browsing: the page you are on, with library numbers
// Off until switched on in Settings. Each part can be switched off, and game names can be hidden.
const net = require('net'), path = require('path'), fs = require('fs');

const CLIENT_ID = '1517860638620127263';
const REPO = 'https://github.com/imnotfisy/SteamLite';
const ICON = 'https://raw.githubusercontent.com/imnotfisy/SteamLite/main/source/steamlite-26/src-tauri/icons/icon.png';
const clip = (s, n = 128) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '.' : s; };
const hours = (sec) => (sec >= 3600 ? (sec / 3600 >= 100 ? Math.round(sec / 3600) : Math.round(sec / 360) / 10) + ' h' : Math.max(1, Math.round(sec / 60)) + ' min');
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

// ---- the pipe to Discord ----
function pipePaths() {
  if (process.platform === 'win32') return Array.from({ length: 10 }, (_, i) => `\\\\?\\pipe\\discord-ipc-${i}`);
  const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || process.env.TEMP || '/tmp';
  const dirs = [base, path.join(base, 'snap.discord'), path.join(base, 'app', 'com.discordapp.Discord'), path.join(base, 'app', 'com.discordapp.DiscordCanary')];
  return dirs.flatMap((d) => Array.from({ length: 10 }, (_, i) => path.join(d, `discord-ipc-${i}`)));
}
const frame = (op, obj) => { const j = Buffer.from(JSON.stringify(obj)), b = Buffer.alloc(8 + j.length); b.writeInt32LE(op, 0); b.writeInt32LE(j.length, 4); j.copy(b, 8); return b; };

class Pipe {
  constructor(onReady, onClose, log) { this.log = log || (() => { }); this.onReady = onReady; this.onClose = onClose; this.sock = null; this.buf = Buffer.alloc(0); this.ready = false; this.n = 0; }
  connect() {
    return new Promise((resolve, reject) => {
      const tryNext = (list) => {
        if (!list.length) return reject(new Error('Discord is not running'));
        const p = list[0], s = net.createConnection(p);
        let done = false;
        s.once('error', () => { if (!done) { done = true; s.destroy(); tryNext(list.slice(1)); } });
        s.once('connect', () => { done = true; this.sock = s; this.hook(s); s.write(frame(0, { v: 1, client_id: CLIENT_ID })); resolve(); });
      };
      tryNext(pipePaths().filter((p) => process.platform === 'win32' || fs.existsSync(p)));
    });
  }
  hook(s) {
    s.on('data', (d) => {
      this.buf = Buffer.concat([this.buf, d]);
      while (this.buf.length >= 8) {
        const op = this.buf.readInt32LE(0), len = this.buf.readInt32LE(4);
        if (this.buf.length < 8 + len) break;
        let msg = {}; try { msg = JSON.parse(this.buf.slice(8, 8 + len).toString('utf8')); } catch (e) { }
        this.buf = this.buf.slice(8 + len);
        if (process.env.SL_DISCORD_DEBUG) this.log('<- ' + JSON.stringify(msg).slice(0, 700));
        if (op === 1 && msg.evt === 'READY') { this.ready = true; this.user = (msg.data && msg.data.user) || null; this.onReady(this.user); }
        else if (msg.evt === 'ERROR' || (msg.data && msg.data.message && op === 1 && msg.evt !== 'READY')) this.log('Discord said: ' + JSON.stringify(msg.data || msg).slice(0, 300));
        else if (op === 3) s.write(frame(4, msg));            // ping -> pong
        else if (op === 2) s.destroy();                       // Discord closed the connection
      }
    });
    const gone = () => { if (this.sock === s) { this.sock = null; this.ready = false; this.onClose(); } };
    s.on('close', gone); s.on('error', gone);
  }
  activity(a) {
    if (!this.sock || !this.ready) return;
    const nonce = String(++this.n) + '-' + Date.now();
    try { this.sock.write(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: a || undefined }, nonce })); } catch (e) { }
  }
  close() { const s = this.sock; this.sock = null; this.ready = false; if (s) { try { s.end(); s.destroy(); } catch (e) { } } }
}

module.exports = function createPresence(ctx) {
  const { store, steam, lib, version } = ctx;
  const log = ctx.log || (() => { });
  const on = () => !!store.get('pref.discord', false), opt = (k) => !!store.get('pref.' + k, true);
  const startedApp = Date.now();
  let pipe = null, connecting = false, retry = 0, retryT = null, pushT = null, rot = 0, rotT = null, statsT = null;
  let page = { view: 'home', gameId: null };
  let game = null;       // { id, name, steam, starting, since, ach: { done, total, names:Set }, base: { done, names }, recent: { name, at } }
  let browse = { games: 0, installed: 0, favorites: 0 };
  let status = 'off';    // off | waiting | connected

  // ---- what is known about a game ----
  const tel = (id) => (store.get('telemetry', {}) || {})[id] || { playtime: 0, launches: 0 };
  async function libGame(id) { try { return ((await lib.get({ cached: true })).games || []).find((g) => g.id === String(id)) || null; } catch (e) { return null; } }
  function dayStreak(extraToday) {
    const days = new Set((store.get('sessionHistory', []) || []).map((h) => new Date(h.start).toDateString()));
    if (extraToday) days.add(new Date().toDateString());
    let n = 0; const d = new Date();
    if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);          // not played yet today: yesterday still counts
    while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const weekSeconds = (extra) => { const w = Date.now() - 7 * 864e5; return (store.get('sessionHistory', []) || []).filter((h) => h.start > w).reduce((a, h) => a + h.seconds, 0) + (extra || 0); };
  async function rankOf(id) {
    try { const gs = ((await lib.get({ cached: true })).games || []).map((g) => ({ id: g.id, t: Math.max((g.steamMinutes || 0) * 60, g.seconds || 0) })).filter((g) => g.t > 0).sort((a, b) => b.t - a.t); const i = gs.findIndex((g) => g.id === String(id)); return i >= 0 ? { rank: i + 1, of: gs.length } : null; } catch (e) { return null; }
  }
  async function loadBrowse() {
    try { const r = await lib.get({ cached: true }), gs = (r.games || []).filter((g) => !(r.hidden || []).includes(g.id)); browse = { games: gs.length, installed: gs.filter((g) => g.installed).length, favorites: (r.favorites || []).length }; } catch (e) { }
  }

  // achievements: counted when the game starts and again every few minutes, so what you unlock while playing shows up
  async function readAch() {
    const g = game; if (!g || !g.steam || !on() || !opt('discordStats') || !steam.signedIn()) return;
    let list = []; try { list = await steam.achievements(g.id); } catch (e) { }
    if (game !== g || !list.length) return;
    const names = new Set(list.filter((a) => a.achieved).map((a) => a.name));
    if (!g.base) g.base = { done: names.size, names };
    else for (const n of names) if (!g.ach.names.has(n) && !g.base.names.has(n)) g.recent = { name: n, at: Date.now() };
    g.ach = { done: names.size, total: list.length, names };
    schedule();
  }

  const live = () => ({ game, page, rot, opt });
  // ---- the card ----
  async function facts(c) {                                  // the lines the second row rotates through, most useful first
    const out = [], g = c.game, extra = g && g.since ? Math.floor((Date.now() - g.since) / 1000) : 0;
    if (g.recent && Date.now() - g.recent.at < 10 * 60 * 1000) out.unshift('Just unlocked: ' + g.recent.name);
    if (c.opt('discordStats')) {
      if (g.ach && g.ach.total) { const gained = g.ach.done - (g.base ? g.base.done : g.ach.done); out.push(g.ach.done + '/' + g.ach.total + ' achievements (' + Math.round(100 * g.ach.done / g.ach.total) + '%)' + (gained > 0 ? ', ' + gained + ' new today' : '')); }
      const lg = await libGame(g.id), total = Math.max(((lg && lg.steamMinutes) || 0) * 60, tel(g.id).playtime || 0) + (g.since ? extra : 0);
      if (total >= 60) out.push(hours(total) + ' played in total');
      const launches = tel(g.id).launches || 0; if (launches >= 1) out.push('Session ' + (launches + 1) + ' of this game'); else if (!total || total < 60) out.push('First time playing');
      const w = weekSeconds(extra); if (w >= 600) out.push(hours(w) + ' played this week');
      const st = dayStreak(true); if (st >= 2) out.push(st + '-day play streak');
      const rk = await rankOf(g.id); if (rk && rk.of >= 5 && rk.rank <= 10) out.push('#' + rk.rank + ' most played of ' + rk.of + ' games');
    }
    return out;
  }
  async function build(c) {
    const buttons = [];
    const hide = !c.opt('discordNames');
    if (c.game) {
      const g = c.game, steamGame = g.steam && /^\d+$/.test(g.id);
      const a = { details: hide ? 'Playing a game' : clip((g.since ? 'Playing ' : 'Starting ') + g.name), instance: false };
      if (g.since) a.timestamps = { start: g.since };
      const f = g.since ? await facts(c) : [];
      a.state = clip(f.length ? f[c.rot % f.length] : (g.since ? 'In game' : 'Launching'));
      a.assets = { large_image: !hide && steamGame ? 'https://cdn.akamai.steamstatic.com/steam/apps/' + g.id + '/header.jpg' : ICON, large_text: hide ? 'SteamLite ' + version : clip(g.name + '  |  SteamLite ' + version), small_image: ICON, small_text: 'SteamLite ' + version };
      if (c.opt('discordButtons')) { if (!hide && steamGame) buttons.push({ label: 'View on Steam', url: 'https://store.steampowered.com/app/' + g.id }); buttons.push({ label: 'Get SteamLite', url: REPO }); a.buttons = buttons.slice(0, 2); }
      return a;
    }
    if (!c.opt('discordBrowse')) return null;
    let details = 'Browsing the library', st = '';
    const b = browse, lib1 = b.games ? plural(b.games, 'game') + ', ' + b.installed + ' installed' : '';
    const wk = weekSeconds(0), wkText = wk >= 600 ? hours(wk) + ' played this week' : '';
    const stk = dayStreak(false), stkText = stk >= 2 ? stk + '-day play streak' : '';
    const alt = [lib1, wkText, stkText].filter(Boolean);
    if (c.page.view === 'game' && c.page.gameId && !hide) {
      const lg = await libGame(c.page.gameId); details = clip('Looking at ' + (lg ? lg.name : 'a game'));
      const t = lg ? Math.max((lg.steamMinutes || 0) * 60, lg.seconds || 0) : 0; st = t >= 60 ? hours(t) + ' played' : 'Not played yet';
    } else if (c.page.view === 'game') { details = 'Looking at a game'; st = alt.length ? alt[c.rot % alt.length] : ''; }
    else if (c.page.view === 'home') { details = 'On the home page'; st = alt.length ? alt[c.rot % alt.length] : ''; }
    else if (c.page.view === 'news') { details = 'Reading the news'; st = alt.length ? alt[c.rot % alt.length] : ''; }
    else if (c.page.view === 'stats') { details = 'Looking at play stats'; st = alt.length ? alt[c.rot % alt.length] : ''; }
    else if (c.page.view === 'settings') { details = 'Changing settings'; st = ''; }
    else if (c.page.view === 'profile') { details = 'Looking at their profile'; st = alt.length ? alt[c.rot % alt.length] : ''; }
    else st = alt.length ? alt[c.rot % alt.length] : '';
    const a = { details, instance: false, timestamps: { start: startedApp }, assets: { large_image: ICON, large_text: 'SteamLite ' + version } };
    if (st) a.state = clip(st);
    if (c.opt('discordButtons')) a.buttons = [{ label: 'Get SteamLite', url: REPO }];
    return a;
  }
  function schedule(delay = 1200) {                          // changes are gathered, so a burst is one update (Discord limits how often a card can change)
    clearTimeout(pushT); pushT = setTimeout(push, delay); if (pushT.unref) pushT.unref();
  }
  async function push() {
    if (!pipe || !pipe.ready) return;
    if (!on()) { pipe.activity(null); return; }
    try { pipe.activity(await build(live())); } catch (e) { log('Discord card failed: ' + e.message); }
  }

  // ---- connection ----
  function startTimers() {
    clearInterval(rotT); clearInterval(statsT);
    rotT = setInterval(() => { rot++; push(); }, 20000); statsT = setInterval(() => { readAch(); loadBrowse(); }, 3 * 60 * 1000);
    if (rotT.unref) rotT.unref(); if (statsT.unref) statsT.unref();
  }
  function stopTimers() { clearInterval(rotT); clearInterval(statsT); clearTimeout(pushT); clearTimeout(retryT); }
  async function connect() {
    if (connecting || (pipe && pipe.ready) || !on()) return;
    connecting = true; status = 'waiting';
    const p = new Pipe(() => { status = 'connected'; retry = 0; connecting = false; log('Discord presence connected'); loadBrowse().then(() => { readAch(); schedule(0); }); }, () => { pipe = null; connecting = false; status = on() ? 'waiting' : 'off'; retryLater(); }, log);
    pipe = p;
    try { await p.connect(); } catch (e) { connecting = false; pipe = null; retryLater(); return; }
    setTimeout(() => { if (pipe === p && !p.ready) { p.close(); } }, 8000).unref();      // Discord opened the pipe but never said ready
  }
  function retryLater() {
    clearTimeout(retryT); if (!on()) return;
    retry = Math.min(retry + 1, 6); retryT = setTimeout(connect, [5, 10, 20, 40, 60, 60][retry - 1] * 1000); if (retryT.unref) retryT.unref();
  }
  function disconnect() { stopTimers(); retry = 0; if (pipe) { try { pipe.activity(null); } catch (e) { } const p = pipe; pipe = null; connecting = false; setTimeout(() => p.close(), 150); } status = 'off'; }

  const api = {
    // "Connect Discord": ask the Discord app on this PC who is signed in to it (it says so when we say hello), and remember that
    link() { return store.get('discordLink', null); },
    async connect() {
      const p = new Pipe(() => { }, () => { }, log), t0 = Date.now();
      try { await p.connect(); } catch (e) { return { ok: false, error: 'Discord is not running. Open the Discord app on this PC and try again.' }; }
      while (!p.ready && Date.now() - t0 < 6000) await new Promise((r) => setTimeout(r, 100));
      const u = p.user; p.close();
      if (!u || !u.id) return { ok: false, error: 'Discord did not say who is signed in. Try again in a moment.' };
      const l = { id: String(u.id), name: String(u.global_name || u.username || ''), username: String(u.username || ''), avatar: u.avatar ? 'https://cdn.discordapp.com/avatars/' + u.id + '/' + u.avatar + '.png?size=128' : '', at: Date.now() };
      store.set('discordLink', l); return { ok: true, link: l };
    },
    unlink() { store.set('discordLink', null); return { ok: true }; },
    start() { if (on()) { startTimers(); connect(); } },
    refresh() { if (on()) { if (!rotT) startTimers(); retry = 0; if (pipe && pipe.ready) { schedule(300); } else connect(); } else { disconnect(); rotT = null; } },
    page(p) { page = { view: String(p && p.view || 'home'), gameId: p && p.gameId ? String(p.gameId) : null }; schedule(); },
    onGame(d) {
      if (!d) return;
      if (d.status === 'starting' || d.status === 'running') {
        const id = String(d.id), same = game && game.id === id;
        game = same ? game : { id, name: d.name || '', steam: /^\d+$/.test(id), since: 0, ach: null, base: null, recent: null };
        if (d.since) game.since = d.since; else if (d.status === 'starting') game.since = 0;
        if (!game.name) libGame(id).then((g) => { if (game && game.id === id && g) { game.name = g.name; schedule(); } });
        if (!same) { rot = 0; readAch(); } schedule(400);
      } else if (d.status === 'stopped') { game = null; rot = 0; loadBrowse().then(() => schedule(400)); }
    },
    // what the card would look like with the options given (the Settings page shows it live, before anything is saved)
    async preview(p) {
      p = p || {}; const ov = p.options || {}, popt = (k) => (k in ov ? !!ov[k] : !!store.get('pref.' + k, true));
      let games = []; try { games = ((await lib.get({ cached: true })).games || []).filter((g) => !g.nonSteam && g.installed); } catch (e) { }
      games.sort((x, y) => Math.max((y.steamMinutes || 0) * 60, y.seconds || 0) - Math.max((x.steamMinutes || 0) * 60, x.seconds || 0));
      const pick = games[0] || { id: '730', name: 'Counter-Strike 2' }, since = Date.now() - (38 * 60 + 17) * 1000;
      const g = { id: String(pick.id), name: pick.name, steam: true, since, ach: null, base: null, recent: null };
      if (!process.env.SL_MOCK && steam.signedIn() && popt('discordStats')) {
        try { const list = await Promise.race([steam.achievements(g.id), new Promise((r) => setTimeout(() => r([]), 2500))]); if (list.length) { const names = new Set(list.filter((x) => x.achieved).map((x) => x.name)); g.ach = { done: names.size, total: list.length, names }; g.base = { done: names.size, names }; } } catch (e) { }
      }
      const mode = p.mode === 'browse' ? 'browse' : 'game', states = []; await loadBrowse();
      let card = null;
      for (let r = 0; r < 6; r++) {
        const c = mode === 'game' ? { game: g, page: {}, rot: r, opt: popt } : { game: null, page: { view: 'library' }, rot: r, opt: popt };
        const a = await build(c); if (!a) break; if (r === 0) card = a; if (a.state && !states.includes(a.state)) states.push(a.state);
      }
      return { ok: true, mode, card, states, since: mode === 'game' ? since : startedApp, appName: 'SteamLite', icon: '/icon.png' };
    },
    status: () => ({ enabled: on(), state: status })
  };
  return api;
};
