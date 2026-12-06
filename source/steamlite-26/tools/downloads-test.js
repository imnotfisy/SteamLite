// Checks the download tracking with a pretend Steam: speed, time left, ordering, finishing into the history, and a cancelled download. Run: node tools/downloads-test.js
const assert = require('assert'), path = require('path'), Module = require('module');
const core = path.join(__dirname, '..', 'core');
let mem = {}, fake = {};
const stub = { './store': { get: (k, d) => (k in mem ? mem[k] : d), set: (k, v) => { mem[k] = v; } }, './library': { installed: async () => JSON.parse(JSON.stringify(fake)) } };
const orig = Module._load;
Module._load = function (req, parent, ...r) { if (parent && parent.filename && parent.filename.endsWith('downloads.js') && stub[req]) return stub[req]; return orig.call(this, req, parent, ...r); };
const dl = require(path.join(core, 'downloads.js'));
let t = 1000000; const realNow = Date.now; Date.now = () => t;
const g = (o) => ({ name: 'Game', ready: false, size: 5e9, activity: 'downloading', pct: 0, done: 0, total: 1e9, ...o });
(async () => {
  const done = []; dl.start({ done: (e) => done.push(e), change: () => { } });
  // nothing going on
  assert.deepStrictEqual(await dl.progress(), {});
  // a new game starts downloading: 100 MB then another 100 MB 10 s later = 10 MB/s
  fake = { 10: g({ name: 'Alpha', done: 0, pct: 0 }), 20: g({ name: 'Beta', activity: 'waiting', total: 5e8 }) };
  await dl.tick(); t += 10000;
  fake[10].done = 1e8; fake[10].pct = 0.1; await dl.tick(); t += 10000;
  fake[10].done = 2e8; fake[10].pct = 0.2; await dl.tick();
  let r = await dl.get();
  assert.strictEqual(r.active[0].id, '10', 'the one downloading is first, the waiting one after');
  assert.strictEqual(r.active[1].a, 'waiting');
  assert.ok(Math.abs(r.active[0].speed - 1e7) < 1e6, 'about 10 MB/s, got ' + r.active[0].speed);
  assert.ok(Math.abs(r.active[0].eta - 80) <= 3, 'about 80 s left, got ' + r.active[0].eta);
  assert.strictEqual(r.active[0].kind, 'install');
  assert.strictEqual(r.active[1].speed, 0);
  // it finishes: the manifest has no activity and the game is ready
  t += 10000; fake[10] = g({ name: 'Alpha', ready: true, activity: '' }); delete fake[20]; await dl.tick();
  r = await dl.get();
  assert.strictEqual(r.active.length, 0);
  assert.strictEqual(r.history.length, 1, 'Alpha finished, Beta vanished without being ready (cancelled)');
  assert.strictEqual(r.history[0].name, 'Alpha'); assert.strictEqual(r.history[0].bytes, 1e9); assert.strictEqual(done.length, 1);
  // an update of an installed game is told apart from a new install
  t += 10000; fake[30] = g({ name: 'Gamma', ready: true, activity: 'updating', total: 2e8 }); await dl.tick();
  assert.strictEqual((await dl.progress())['30'].kind, 'update');
  t += 10000; fake[30].activity = ''; await dl.tick();
  assert.strictEqual((await dl.get()).history[0].kind, 'update');
  // a blip shorter than 4 s is not a download
  t += 10000; fake[40] = g({ name: 'Blip', ready: true, activity: 'verifying' }); await dl.tick(); t += 1000; fake[40].activity = ''; await dl.tick();
  assert.strictEqual((await dl.get()).history.length, 2);
  dl.removeEntry((await dl.get()).history[0].finishedAt); assert.strictEqual((await dl.get()).history.length, 1);
  dl.clearHistory(); assert.strictEqual((await dl.get()).history.length, 0);
  // the real case: Steam keeps its own number at 0 while it downloads, so the progress comes from its log (the start, then the rate it wrote each minute)
  fake = { 50: g({ name: 'Delta', activity: 'waiting', started: true, total: 6e10 }), 60: g({ name: 'Queued', activity: 'waiting', total: 1e9 }) };
  const T0 = t; let log = { updates: { 50: { t: T0, done: 0, total: 6e10 } }, rates: [] };
  dl.start({ log: async () => log });
  t = T0 + 5000; await dl.tick();
  assert.strictEqual((await dl.progress())['50'].a, 'waiting', 'no rate yet in the log: not known to be running');
  const MBPS = 100, perMin = MBPS * 125000 * 60;                      // 100 Mbps for each of 3 minutes
  for (let i = 1; i <= 3; i++) log.rates.push({ t: T0 + i * 60000, bps: MBPS * 125000 });
  t = T0 + 3 * 60000 + 2000; await dl.tick();
  let p = (await dl.progress())['50'];
  assert.strictEqual(p.a, 'downloading', 'the log shows it moving, though the manifest says waiting');
  assert.ok(Math.abs(p.done - 3 * perMin) < 3e7, 'about 3 minutes of 100 Mbps = 2.25 GB, got ' + p.done);
  assert.strictEqual((await dl.progress())['60'].a, 'waiting', 'the other one is still in the queue');
  // between the log lines the last rate is carried on
  t += 30000; await dl.tick(); p = (await dl.progress())['50'];
  assert.ok(p.done > 3 * perMin + 1.5e8 && p.done < 3 * perMin + 4.5e8, 'a bit more after 30 s, got ' + (p.done - 3 * perMin));
  assert.ok(p.speed > 1e7 && p.speed < 1.5e7, 'about 12.5 MB/s, got ' + p.speed);
  assert.ok(p.eta > 3000 && p.eta < 6000, 'a believable time left, got ' + p.eta);
  // with Steam's write counter the progress moves with what Steam wrote
  let w = 0; dl.start({ io: async () => ({ write: w, n: 1 }) });
  t += 4000; await dl.tick(); const b0 = (await dl.progress())['50'].done; t += 3000; w += 36e6; await dl.tick();
  const b1 = (await dl.progress())['50'].done; assert.ok(Math.abs(b1 - b0 - 36e6) < 1e6, 'moved by what Steam wrote: ' + (b1 - b0));
  // a log with real lines is read the way Steam writes it
  const pl = dl.parseLog(['[2026-12-05 14:22:04] AppID 381210 update started : download 0/66717397088, store 0/0, reuse 0/0, delta 0/0, stage 0/68191029351 ', '[2026-12-05 14:33:22] Current download rate: 123.034 Mbps', '[2026-12-05 14:34:23] Current download rate: 125.164 Mbps'].join(String.fromCharCode(10)));
  assert.strictEqual(pl.updates['381210'].total, 66717397088); assert.strictEqual(pl.rates.length, 2); assert.ok(Math.abs(pl.rates[0].bps - 123.034 * 125000) < 1);
  const fl = dl.fromLog(pl, '381210'); assert.ok(Math.abs(fl.done - (123.034 * 125000 * 120 + 125.164 * 125000 * 61)) < 2, 'sums the rate lines from the start (a gap over 2 minutes counts as 2, so a pause is not counted as downloading)');
  Date.now = realNow; console.log('downloads: all checks passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
