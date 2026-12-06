'use strict';
// Epic Games, the way Heroic does it: the Epic launcher's own files say which games are installed, and Legendary (an open-source command line
// client for Epic) signs in and lists everything you own. Legendary is not part of SteamLite: it is downloaded from its own GitHub releases,
// only when the user asks for it, and kept in SteamLite's data folder with its own sign-in (it never touches another Legendary setup).
//
//   installed games   read from  <ProgramData>\Epic\EpicGamesLauncher\Data\Manifests\*.item   (no sign-in, no download)
//   owned games       from       legendary list --json                                        (needs Legendary and a sign-in)
//   sign in           legendary auth --code <code>  (the code comes from Epic's own sign-in page, which the user opens in the browser)
const fs = require('fs'), path = require('path'), https = require('https'), { spawn } = require('child_process');
const store = require('./store'), plat = require('./platform');

let emit = () => { };
const setEmit = (f) => { emit = f; };

const WIN = process.platform === 'win32';
const root = () => path.join(plat.userData(), 'epic');
const toolFile = () => process.env.SL_LEGENDARY || path.join(root(), WIN ? 'legendary.exe' : 'legendary');
const ASSET = { 'win32-x64': 'legendary_windows_x64.exe', 'win32-arm64': 'legendary_windows_arm64.exe', 'linux-x64': 'legendary_linux_x64', 'linux-arm64': 'legendary_linux_arm64' }[process.platform + '-' + process.arch] || '';
const supported = () => !!ASSET || !!process.env.SL_LEGENDARY;
const REFRESH_AFTER = 6 * 3600 * 1000;

// ---- what SteamLite keeps: epic = { enabled, asked, account, lib: [...], libAt }
const read = () => Object.assign({ enabled: false, asked: '', account: '', lib: [], libAt: 0 }, store.get('epic', {}));
const save = (patch) => { store.set('epic', Object.assign(read(), patch)); };

let busy = '', progress = null, lastError = '';
const toolReady = () => { try { return fs.statSync(toolFile()).size > 1e6 || !!process.env.SL_LEGENDARY; } catch (e) { return false; } };

// ---- running Legendary (its own config folder, so nothing else's sign-in is touched)
function run(args, timeout = 120000) {
  return new Promise((resolve) => {
    if (!toolReady()) return resolve({ code: -1, out: '', err: 'Legendary is not downloaded yet.' });
    fs.mkdirSync(path.join(root(), 'config'), { recursive: true });
    let out = '', err = '', done = false;
    const finish = (r) => { if (!done) { done = true; clearTimeout(t); resolve(r); } };
    let c;
    try { c = spawn(toolFile(), args, { env: Object.assign({}, process.env, { LEGENDARY_CONFIG_PATH: path.join(root(), 'config') }), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { return resolve({ code: -1, out: '', err: e.message }); }
    const t = setTimeout(() => { try { c.kill(); } catch (e) { } finish({ code: -2, out, err: err + 'Timed out.' }); }, timeout);
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; });
    c.on('error', (e) => finish({ code: -1, out, err: e.message })); c.on('close', (code) => finish({ code, out, err }));
  });
}

// ---- the games the Epic launcher has installed
let instCache = { at: 0, list: [] };
function manifestDir() { return WIN ? path.join(process.env.ProgramData || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests') : ''; }
function installedGames() {
  if (Date.now() - instCache.at < 3000) return instCache.list;
  const out = [], dir = manifestDir();
  try {
    for (const f of dir ? fs.readdirSync(dir) : []) {
      if (!f.endsWith('.item')) continue;
      try {
        const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^﻿/, ''));
        const cats = j.AppCategories || [];
        if (!j.AppName || !j.DisplayName || !cats.includes('games') || j.MainGameAppName || j.bIsIncompleteInstall || !j.LaunchExecutable) continue;      // games only: not engines, plugins, add-ons or half-installed ones
        const exe = path.join(j.InstallLocation || '', j.LaunchExecutable);
        out.push({ app: j.AppName, name: j.DisplayName, folder: j.InstallLocation || '', exe, size: Number(j.InstallSize) || 0, ns: j.CatalogNamespace || '', item: j.CatalogItemId || '' });
      } catch (e) { }
    }
  } catch (e) { }
  // the games SteamLite itself installed with Legendary (its own record of them)
  try {
    const j = JSON.parse(fs.readFileSync(path.join(root(), 'config', 'installed.json'), 'utf8'));
    for (const [app, v] of Object.entries(j || {})) if (v && v.install_path && v.executable && !out.some((o) => o.app === app)) out.push({ app, name: v.title || app, folder: v.install_path, exe: path.join(v.install_path, v.executable), size: Number(v.install_size) || 0, ns: '', item: '', via: 'legendary' });
  } catch (e) { }
  instCache = { at: Date.now(), list: out };
  return out;
}

// ---- turning Legendary's answer into the few things SteamLite needs
function shrink(g) {
  const m = g.metadata || {}, imgs = m.keyImages || [], pic = (t) => { const k = imgs.find((i) => i.type === t); return k ? k.url : ''; };
  return { app: g.app_name, name: g.app_title || m.title || g.app_name, ns: m.namespace || '', item: m.id || '', cover: pic('DieselGameBoxTall') || pic('Thumbnail') || '', wide: pic('DieselGameBox') || '', dev: m.developer || '' };
}
const parseList = (text) => { const a = JSON.parse(text); return (Array.isArray(a) ? a : []).filter((g) => g && g.app_name).map(shrink); };

// what the library page gets: installed games first-hand, plus the ones you own that are not installed
function games() {
  const s = read(); if (!s.enabled || !supported()) return [];
  const owned = new Map((s.lib || []).map((g) => [g.app, g])), out = [], seen = new Set();
  for (const i of installedGames()) {
    const o = owned.get(i.app) || {}; seen.add(i.app);
    out.push({ id: 'epic:' + i.app, name: i.name || o.name, nonSteam: true, epic: true, epicApp: i.app, installed: true, exePath: i.exe, folder: i.folder, size: i.size, cover: o.cover || '', wide: o.wide || '', epicNs: i.ns || o.ns || '', epicItem: i.item || o.item || '', epicVia: i.via || 'launcher', steamMinutes: 0, lastPlayed: 0 });
  }
  for (const o of s.lib || []) if (!seen.has(o.app)) out.push({ id: 'epic:' + o.app, name: o.name, nonSteam: true, epic: true, epicApp: o.app, installed: false, exePath: '', folder: '', size: 0, cover: o.cover, wide: o.wide, epicNs: o.ns, epicItem: o.item, steamMinutes: 0, lastPlayed: 0 });
  return out;
}
const find = (id) => games().find((g) => g.id === String(id));

// the link the Epic launcher itself understands
const appUri = (g, action) => 'com.epicgames.launcher://apps/' + encodeURIComponent(g.epicNs) + '%3A' + encodeURIComponent(g.epicItem) + '%3A' + encodeURIComponent(g.epicApp) + '?action=' + action + (action === 'launch' ? '&silent=true' : '');
function launcherExe() {
  if (!WIN) return '';
  const bases = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, 'C:\\Program Files (x86)', 'C:\\Program Files'].filter(Boolean);
  for (const b of bases) for (const a of ['Win64', 'Win32']) { const f = path.join(b, 'Epic Games', 'Launcher', 'Portal', 'Binaries', a, 'EpicGamesLauncher.exe'); if (fs.existsSync(f)) return f; }
  return '';
}
const launcherInstalled = () => !!launcherExe();
// the Epic launcher is started with the game's address, which is what Windows does for that address (handing it to explorer.exe from here did nothing)
function openUri(uri) {
  if (!WIN) return false;
  const exe = launcherExe();
  const c = exe ? spawn(exe, [uri], { detached: true, stdio: 'ignore' }) : spawn('cmd.exe', ['/c', 'start', '""', '"' + uri + '"'], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true });
  c.on('error', () => { }); c.unref(); return true;
}

// ---- the state the window shows
function status() {
  const s = read();
  return { supported: supported(), enabled: s.enabled, asked: s.asked, toolReady: toolReady(), signedIn: !!s.account, account: s.account || '', installed: installedGames().length, owned: (s.lib || []).length, libAt: s.libAt || 0, busy, progress, error: lastError, launcher: launcherInstalled(), base: baseDir(), installing: [...jobs.keys()], custom: !!process.env.SL_LEGENDARY };
}
const changed = () => { try { emit('epic:update', status()); } catch (e) { } };
function setBusy(b, p = null) { busy = b; progress = p; changed(); }

// ---- download Legendary from its GitHub releases (size checked, then it must answer --version)
const get = (url, hops = 0) => new Promise((resolve, reject) => {
  const req = https.get(url, { headers: { 'User-Agent': 'SteamLite', Accept: '*/*' } }, (res) => {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops < 5) { res.resume(); return resolve(get(res.headers.location, hops + 1)); }
    if (res.statusCode !== 200) { res.resume(); return reject(new Error('GitHub answered ' + res.statusCode)); }
    resolve(res);
  });
  req.on('error', reject); req.setTimeout(30000, () => req.destroy(new Error('The connection timed out.')));
});
async function json(url) { const res = await get(url); let s = ''; for await (const d of res) s += d; return JSON.parse(s); }

async function download() {
  if (busy) return status();
  if (!supported()) { lastError = 'Epic Games is not available on this system yet.'; changed(); return status(); }
  lastError = ''; save({ enabled: true, asked: 'done' }); setBusy('download', { done: 0, total: 0 });
  const file = toolFile(), part = file + '.part';
  try {
    if (process.env.SL_LEGENDARY) { changed(); return status(); }
    const rel = await json('https://api.github.com/repos/derrod/legendary/releases/latest');
    const a = (rel.assets || []).find((x) => x.name === ASSET); if (!a) throw new Error('This version of Legendary has no file for this computer.');
    fs.mkdirSync(root(), { recursive: true });
    const res = await get(a.browser_download_url), ws = fs.createWriteStream(part); let done = 0, tick = 0;
    await new Promise((resolve, reject) => {
      res.on('data', (d) => { done += d.length; if (Date.now() - tick > 250) { tick = Date.now(); progress = { done, total: a.size }; changed(); } });
      res.on('error', reject); ws.on('error', reject); ws.on('finish', resolve); res.pipe(ws);
    });
    if (fs.statSync(part).size !== a.size) throw new Error('The download is incomplete. Try again.');
    fs.renameSync(part, file); if (!WIN) fs.chmodSync(file, 0o755);
    const v = await run(['--version'], 20000);
    if (v.code !== 0) { fs.unlinkSync(file); throw new Error('The downloaded file did not start. Try again.'); }
    if (!/^legendary version/i.test(v.out.trim()) && !/legendary/i.test(v.out + v.err)) { fs.unlinkSync(file); throw new Error('The downloaded file is not Legendary.'); }
  } catch (e) { try { fs.unlinkSync(part); } catch (x) { } lastError = e.message || String(e); }
  setBusy('', null); return status();
}

// ---- signing in
const loginUrl = () => 'https://legendary.gl/epiclogin';
const codeFrom = (text) => { const t = String(text || '').trim(), m = /"authorizationCode"\s*:\s*"([^"]+)"/.exec(t); return (m ? m[1] : t).replace(/^["']|["']$/g, '').trim(); };
async function account() {
  const r = await run(['status', '--offline', '--json'], 30000); if (r.code !== 0) return '';
  try { const j = JSON.parse(r.out); const a = j.account && j.account !== '<not logged in>' ? String(j.account) : ''; return a; } catch (e) { return ''; }
}
async function login(input) {
  if (busy) return { ok: false, error: 'Wait for the current step to finish.' };
  const code = codeFrom(input); if (!/^[A-Za-z0-9]{20,64}$/.test(code)) return { ok: false, error: 'That does not look like the sign-in code. Copy the long code from the page Epic showed you.' };
  lastError = ''; setBusy('login');
  const r = await run(['auth', '--code', code], 90000);
  const acc = r.code === 0 ? await account() : '';
  if (!acc) { setBusy(''); lastError = 'Epic did not accept the code. It works once, so sign in on the page again and copy the new code.'; changed(); return { ok: false, error: lastError }; }
  save({ account: acc, enabled: true, asked: 'done' }); setBusy('');
  const l = await refresh(true);
  return { ok: true, account: acc, count: l.count };
}
async function logout() {
  if (busy) return false;
  setBusy('logout'); await run(['auth', '--delete'], 30000); save({ account: '', lib: [], libAt: 0 }); setBusy(''); return true;
}

// ---- the library of owned games
async function refresh(force = false) {
  const s = read(); if (!s.account || !toolReady()) return { ok: false, count: (s.lib || []).length };
  if (!force && Date.now() - (s.libAt || 0) < REFRESH_AFTER) return { ok: true, count: (s.lib || []).length };
  if (busy && busy !== 'login') return { ok: false, count: (s.lib || []).length };
  const was = busy; if (!was) setBusy('library');
  const r = await run(['list', '--json'], 240000); let ok = false, count = (s.lib || []).length;
  if (r.code === 0) { try { const lib = parseList(r.out); save({ lib, libAt: Date.now() }); count = lib.length; ok = true; lastError = ''; } catch (e) { lastError = 'Epic sent an answer SteamLite could not read.'; } }
  else lastError = /login|auth|expired|token/i.test(r.err) ? 'Epic signed you out. Sign in again.' : 'Could not get your Epic library. Check your connection and try again.';
  if (!was) setBusy(''); else changed();
  return { ok, count };
}

// the toggles
function enable(on) { save({ enabled: !!on, asked: 'done' }); instCache.at = 0; changed(); return status(); }
function dismiss() { if (!read().asked) save({ asked: 'dismissed' }); changed(); return status(); }
async function remove() {                  // takes Legendary and the sign-in away again (the installed-games view stays as it was)
  if (busy) return status();
  try { await run(['auth', '--delete'], 20000); } catch (e) { }
  try { fs.rmSync(root(), { recursive: true, force: true }); } catch (e) { }
  save({ account: '', lib: [], libAt: 0 }); lastError = ''; changed(); return status();
}
// at start: keep a signed-in library fresh without asking again
function start() { const s = read(); if (s.enabled && s.account && toolReady()) setTimeout(() => refresh(false).then(() => changed()).catch(() => { }), 8000); }

// ---- installing, uninstalling and starting games with Legendary
let hooks = { progress: () => { }, done: () => { } };
const setHooks = (h) => { hooks = Object.assign(hooks, h); };
const jobs = new Map();            // app name -> { child, name, startedAt, cancelled, total, pct, ... }
const baseDir = () => read().base || path.join(require('os').homedir(), 'Games');
function setBase(p) { if (typeof p === 'string' && p.trim()) save({ base: p.trim() }); changed(); return baseDir(); }

const UNIT = { B: 1, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776 };
const toBytes = (n, u) => Math.round(Number(n) * (UNIT[u] || 1));
// one line of Legendary's output -> what it tells us (or null)
function parseProgress(line) {
  let m = /Progress:\s*([\d.]+)%\s*\((\d+)\/(\d+)\)/.exec(line);
  if (m) { const e = /ETA:\s*(\d+):(\d+):(\d+)/.exec(line); return { pct: Number(m[1]) / 100, eta: e ? Number(e[1]) * 3600 + Number(e[2]) * 60 + Number(e[3]) : null }; }
  m = /Download size:\s*([\d.]+)\s*(KiB|MiB|GiB|TiB|B)/.exec(line); if (m) return { total: toBytes(m[1], m[2]) };
  m = /Downloaded:\s*([\d.]+)\s*(KiB|MiB|GiB|TiB|B)/.exec(line); if (m) return { done: toBytes(m[1], m[2]) };
  m = /Download\s*-\s*([\d.]+)\s*(KiB|MiB|GiB)\/s\s*\(raw\)/.exec(line); if (m) return { speed: toBytes(m[1], m[2]) };
  return null;
}

function install(id) {
  const g = find(id); if (!g) return { ok: false, error: 'That game is not in your Epic library.' };
  if (g.installed) return { ok: false, error: 'That game is already installed.' };
  if (!read().account || !toolReady()) return { ok: false, error: 'Sign in to Epic Games in Settings, Connections first.' };
  if (jobs.has(g.epicApp)) return { ok: false, error: 'That game is already installing.' };
  const base = baseDir(); try { fs.mkdirSync(base, { recursive: true }); } catch (e) { return { ok: false, error: 'Could not use the folder ' + base + '.' }; }
  let child;
  try { child = spawn(toolFile(), ['install', g.epicApp, '--base-path', base, '-y', '--skip-sdl'], { env: Object.assign({}, process.env, { LEGENDARY_CONFIG_PATH: path.join(root(), 'config') }), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { return { ok: false, error: e.message }; }
  const job = { child, name: g.name, id: g.id, startedAt: Date.now(), cancelled: false, total: 0, done: 0, pct: 0, speed: 0, eta: null, lastLine: '', errLine: '' };
  jobs.set(g.epicApp, job);
  const report = () => hooks.progress(g.id, { name: g.name, a: 'downloading', p: job.pct, done: job.done || Math.round(job.pct * job.total), total: job.total, speed: job.speed, eta: job.eta, kind: 'install', since: job.startedAt, epic: true });
  report();
  let buf = '', last = 0;
  const feed = (d) => {
    buf += d; const lines = buf.split(/[\r\n]+/); buf = lines.pop();
    for (const line of lines) {
      const p = parseProgress(line); if (p) Object.assign(job, p); else if (/error|critical|failed/i.test(line)) job.errLine = line.replace(/^\[[^\]]*\]\s*(ERROR|CRITICAL|WARNING)?:?\s*/i, '').trim().slice(0, 200);
    }
    if (Date.now() - last > 700) { last = Date.now(); report(); }
  };
  child.stdout.on('data', feed); child.stderr.on('data', feed);
  child.on('error', (e) => { job.errLine = e.message; });
  child.on('close', (code) => {
    jobs.delete(g.epicApp); instCache.at = 0;
    if (job.cancelled) { hooks.progress(g.id, null); changed(); return; }
    if (code === 0) { job.pct = 1; report(); hooks.done({ id: g.id, name: g.name, kind: 'install', bytes: job.total || 0, startedAt: job.startedAt, finishedAt: Date.now() }); }
    else { hooks.progress(g.id, null); try { emit('epic:failed', { id: g.id, name: g.name, error: job.errLine || 'Legendary stopped with an error. Try again.' }); } catch (e) { } }
    changed();
  });
  return { ok: true, base };
}
function cancel(id) {
  const g = find(id), job = g && jobs.get(g.epicApp); if (!job) return false;
  job.cancelled = true; try { job.child.kill(); } catch (e) { } return true;
}
async function uninstall(id) {
  const g = find(id); if (!g || !g.installed) return { ok: false, error: 'That game is not installed.' };
  if (g.epicVia !== 'legendary') return { ok: false, error: 'Uninstall this game in the Epic Games launcher.' };
  const r = await run(['uninstall', g.epicApp, '-y'], 300000); instCache.at = 0; changed();
  return r.code === 0 ? { ok: true } : { ok: false, error: 'Could not uninstall it. Close the game and try again.' };
}
// starts a game Legendary installed (it signs the game in), and lets it run on its own
function launch(g) {
  if (!toolReady()) return false;
  const c = spawn(toolFile(), ['launch', g.epicApp], { env: Object.assign({}, process.env, { LEGENDARY_CONFIG_PATH: path.join(root(), 'config') }), detached: true, stdio: 'ignore', windowsHide: true });
  c.on('error', () => { }); c.unref(); return true;
}

module.exports = { setHooks, install, cancel, uninstall, launch, setBase, baseDir, parseProgress, setEmit, status, games, find, appUri, openUri, launcherInstalled, download, login, logout, refresh, enable, dismiss, remove, start, loginUrl, installedGames, parseList, codeFrom };
