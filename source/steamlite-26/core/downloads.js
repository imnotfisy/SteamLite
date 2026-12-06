'use strict';
// Download tracking. Steam does the downloading; this follows what Steam leaves behind about it and works out the rest: which game is downloading,
// how much is done, how fast it is going, how long is left, and what finished (kept in a short history on this PC; nothing is sent anywhere).
//
// What Steam leaves behind, and how good each part is:
//  - the game's appmanifest says what the game is doing and its total size, but its "bytes downloaded" is only written when a download is paused
//  - logs/content_log.txt says which game started and how much was done then, and writes the real download rate once a minute (adding those up
//    came to within 1% of Steam's own bar in a test)
//  - how much steam.exe writes to disk, read every few seconds, fills in the time between the log's minutes (Windows and Linux)
const fs = require('fs'), path = require('path');
const store = require('./store'), lib = require('./library'), plat = require('./platform');

const WINDOW = 45000;            // speed is measured over the last 45 seconds
const KEEP = 100;                // how many finished downloads are remembered
const FAST = 1048576;            // Steam writing more than 1 MB/s means a download is running right now
const RECENT = 100000;           // a rate line younger than this (the log writes one a minute) means a download is running
const RANK = { downloading: 0, installing: 1, verifying: 2, updating: 3, waiting: 4, paused: 5 };

let cur = {}, seen = {}, last = 0, onChange = () => { }, onDone = () => { }, timer = 0, running = false, busy = null, readIo = null, lastIo = null, readLog = defaultLog;

// ---- Steam's content log ----
async function defaultLog() {
  const file = path.join(await plat.steamPath(), 'logs', 'content_log.txt');
  const st = fs.statSync(file), len = Math.min(st.size, 3 * 1048576), fd = fs.openSync(file, 'r'), buf = Buffer.alloc(len);
  try { fs.readSync(fd, buf, 0, len, st.size - len); } finally { fs.closeSync(fd); }
  return parseLog(buf.toString('utf8'));
}
const when = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : 0; };
function parseLog(text) {
  const updates = {}, rates = [], state = {};
  for (const line of text.split('\n')) {
    let m = /^\[([\d-]+ [\d:]+)\] AppID (\d+) update started : download (\d+)\/(\d+)/.exec(line);
    if (m) { updates[m[2]] = { t: when(m[1]), done: Number(m[3]), total: Number(m[4]) }; continue; }
    m = /^\[([\d-]+ [\d:]+)\] AppID (\d+) state changed : (.*?)\s*$/.exec(line);
    if (m) { state[m[2]] = { t: when(m[1]), paused: /\(Suspended\)/.test(m[3]) }; continue; }       // Steam writes (Suspended) when you pause, and a plain state again when it resumes
    m = /^\[([\d-]+ [\d:]+)\] Current download rate: ([\d.]+) Mbps/.exec(line);
    if (m) rates.push({ t: when(m[1]), bps: Number(m[2]) * 125000 });
  }
  return { updates, rates, state };
}
// what the log says about one game: how much was done at the last look (the start, plus the rate lines since), when that was, and the latest rate
function fromLog(log, id) {
  const u = log.updates[id]; if (!u || !u.t) return null;
  let done = u.done, prev = u.t, rate = 0, at = u.t;
  for (const r of log.rates) { if (r.t <= u.t) continue; done += r.bps * Math.min(120, (r.t - prev) / 1000); prev = r.t; rate = r.bps; at = r.t; }
  return { done: Math.round(done), at, rate, started: u.t, total: u.total };
}

// ---- how much Steam wrote since the last look ----
async function steamWrote(now) {
  if (!readIo) return null;
  let io = null; try { io = await readIo(); } catch (e) { }
  if (!io || typeof io.write !== 'number') { lastIo = null; return null; }
  const prev = lastIo; lastIo = { w: io.write, n: io.n, t: now };
  if (!prev || prev.n !== io.n || io.write < prev.w) return null;       // the first look, or Steam restarted: nothing to compare with
  return { bytes: io.write - prev.w, secs: Math.max(0.5, (now - prev.t) / 1000) };
}

function speedOf(s, now, done) {
  s.samples.push({ t: now, d: done });
  while (s.samples.length > 2 && now - s.samples[0].t > WINDOW) s.samples.shift();
  const a = s.samples[0], b = s.samples[s.samples.length - 1], span = (b.t - a.t) / 1000;
  if (span < 2) return s.speed || 0;                              // too soon to tell: keep the last answer
  return Math.max(0, (b.d - a.d) / span);
}

// one look at Steam's records; returns what is in progress now
async function tick() {
  if (busy) return busy;
  busy = (async () => {
    const now = Date.now(); let inst = {};
    try { inst = process.env.SL_MOCK === '1' ? {} : await lib.installed(); } catch (e) { }
    const next = {};
    // which one is downloading right now: of the games Steam has not paused, the one that started last in Steam's log, if Steam is moving data
    const cand = Object.entries(inst).filter(([, l]) => l.activity === 'waiting' || l.activity === 'updating' || l.activity === 'downloading');
    let log = { updates: {}, rates: [], state: {} }, wrote = null, target = null, mark = {};
    if (cand.length) {
      try { log = await readLog(); } catch (e) { }
      for (const id of Object.keys(inst)) if (log.state && log.state[id] && log.state[id].paused && cand.some((c) => c[0] === id)) { inst[id].activity = 'paused'; const i = cand.findIndex((c) => c[0] === id); cand.splice(i, 1); }       // paused in Steam
      wrote = await steamWrote(now);
      for (const [id] of cand) { const f = fromLog(log, id); if (f) mark[id] = f; }
      const lastRate = log.rates.length ? log.rates[log.rates.length - 1] : null;
      const moving = (lastRate && now - lastRate.t < RECENT && lastRate.bps > 125000) || (wrote && wrote.bytes / wrote.secs > FAST);
      if (moving) { const c = cand.filter(([id]) => mark[id]).sort((a, b) => mark[b[0]].started - mark[a[0]].started)[0] || cand.find(([, l]) => l.started) || cand[0]; target = c[0]; }
    } else lastIo = null;
    for (const [id, l] of Object.entries(inst)) {
      if (!l.activity) continue;
      const s = seen[id] || (seen[id] = { startedAt: now, samples: [], speed: 0, kind: l.ready ? 'update' : 'install', peak: 0 });
      s.peak = Math.max(s.peak, l.total || 0);
      if (id === target) { s.live = true; s.liveAt = now; }
      if (s.live && l.activity !== 'paused' && l.activity !== 'verifying' && l.activity !== 'installing' && now - s.liveAt < 20000) {       // a short quiet moment does not stop a download
        l.activity = l.ready ? 'updating' : 'downloading';
        const f = mark[id];
        if (f) {
          if (s.at !== f.at || s.started !== f.started) { s.at = f.at; s.started = f.started; s.base = f.done; s.acc = 0; s.rate = f.rate; }       // a new line in the log: start again from it
          else if (id === target) s.acc = wrote ? s.acc + wrote.bytes : s.rate * Math.max(0, Math.min(90, (now - s.at) / 1000));       // between the log's lines: what Steam wrote, or else the last rate carried on
          l.done = s.base + s.acc;
        } else if (wrote && id === target) { s.base = s.base === undefined ? l.done || 0 : s.base; s.acc = (s.acc || 0) + wrote.bytes; l.done = s.base + s.acc; }
        const total = l.total || (f && f.total) || 0; if (total) { l.total = total; l.done = Math.min(total, l.done); l.pct = Math.max(0, Math.min(1, l.done / total)); }
      }
      if (l.activity === 'downloading' || l.activity === 'updating') s.speed = speedOf(s, now, l.done); else if (l.activity === 'paused' || l.activity === 'waiting') { s.speed = 0; s.samples = []; }
      const left = Math.max(0, (l.total || 0) - (l.done || 0));
      next[id] = { id, name: l.name, a: l.activity, p: l.pct, done: Math.round(l.done || 0), total: l.total || 0, speed: Math.round(s.speed), eta: s.speed > 50000 && left ? Math.round(left / s.speed) : null, kind: s.kind, since: s.startedAt };
    }
    // what is gone from the list: finished (the game is still there) or cancelled / removed (it is not)
    const hist = store.get('downloadHistory', []); let added = false;
    for (const id of Object.keys(seen)) {
      if (next[id]) continue;
      const s = seen[id], l = inst[id]; delete seen[id];
      if (!l || !l.ready || now - s.startedAt < 4000) continue;
      const e = { id, name: l.name, kind: s.kind, bytes: s.peak || l.size || 0, startedAt: s.startedAt, finishedAt: now };
      hist.unshift(e); added = true; try { onDone(e); } catch (x) { }
    }
    if (added) store.set('downloadHistory', hist.slice(0, KEEP));
    const sig = (o) => JSON.stringify(Object.values(o).map((x) => [x.id, x.a, Math.round(x.p * 200), x.speed >> 18]));
    const changed = sig(next) !== sig(cur);
    cur = next; last = now;
    if (changed || added) try { onChange(list()); } catch (e) { }
    return cur;
  })();
  try { return await busy; } finally { busy = null; }
}

// downloads that are not Steam's (Epic installs run by SteamLite itself) are added to the list as they are reported
const ext = {};
function setExternal(id, x) { if (x) ext[id] = Object.assign({ id, a: 'downloading', p: 0, done: 0, total: 0, speed: 0, eta: null, kind: 'install', since: Date.now(), ext: true }, ext[id] || {}, x); else delete ext[id]; try { onChange(list()); } catch (e) { } }
function finishExternal(e) { const hist = store.get('downloadHistory', []); hist.unshift(e); store.set('downloadHistory', hist.slice(0, KEEP)); delete ext[e.id]; try { onDone(e); } catch (x) { } try { onChange(list()); } catch (x) { } }
const list = () => [...Object.values(cur), ...Object.values(ext)].sort((a, b) => (RANK[a.a] ?? 9) - (RANK[b.a] ?? 9) || a.since - b.since);

// the older, smaller answer the library cards use ({ id: { a, p } }), now with the numbers too
async function progress() { if (Date.now() - last > 1500) await tick(); const o = {}; for (const x of [...Object.values(cur), ...Object.values(ext)]) o[x.id] = x; return o; }
const get = async () => { await tick(); return { active: list(), history: store.get('downloadHistory', []) }; };
const clearHistory = () => { store.set('downloadHistory', []); return true; };
const removeEntry = (t) => { store.set('downloadHistory', store.get('downloadHistory', []).filter((e) => e.finishedAt !== t)); return true; };

// Linux: the same numbers from /proc (steam is one or more programs called steam)
async function linuxIo() {
  let write = 0, n = 0;
  for (const p of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(p)) continue;
    try { if (fs.readFileSync('/proc/' + p + '/comm', 'utf8').trim() !== 'steam') continue; const m = /wchar:\s*(\d+)/.exec(fs.readFileSync('/proc/' + p + '/io', 'utf8')); if (m) { write += Number(m[1]); n++; } } catch (e) { }
  }
  return n ? { write, n } : null;
}

// keeps watching in the background so history is complete even when the window is hidden: often while something downloads, rarely otherwise
function start({ change, done, quiet, io, log }) {
  onChange = change || onChange; onDone = done || onDone; if (io) readIo = io; if (log) readLog = log;
  if (running) return; running = true;
  const loop = async () => {
    const slow = quiet && quiet();
    if (!slow) await tick().catch(() => { });
    timer = setTimeout(loop, slow ? 60000 : Object.keys(cur).length ? 3000 : 20000); timer.unref && timer.unref();
  };
  timer = setTimeout(loop, 4000); timer.unref && timer.unref();
}

module.exports = { setExternal, finishExternal, linuxIo, start, tick, progress, get, clearHistory, removeEntry, parseLog, fromLog };
