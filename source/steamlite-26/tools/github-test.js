// Checks signing in to GitHub (the device flow) and publishing and installing a module as a Gist, against a pretend GitHub.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slgh-')); process.env.SL_USERDATA = tmp;
const gh = require('../core/github'), mods = require('../core/modules'), store = require('../core/store');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const log = []; let polls = 0; const gists = {};
global.__slGithubFetch = async (url, o) => {
  const body = o.body || '', json = (j, st = 200) => ({ ok: st < 300, status: st, json: async () => j });
  log.push(o.method + ' ' + url + (o.headers.Authorization ? ' [auth]' : ''));
  if (url === 'https://github.com/login/device/code') { assert.ok(body.includes('client_id=Ov23li6GJ7zyj1iHjOWP') && body.includes('scope=gist'), 'asks only for the gist permission'); return json({ device_code: 'dev123', user_code: 'ABCD-1234', verification_uri: 'https://github.com/login/device', expires_in: 900, interval: 5 }); }
  if (url === 'https://github.com/login/oauth/access_token') { polls++; assert.ok(body.includes('device_code=dev123')); return json(polls < 3 ? { error: polls === 1 ? 'authorization_pending' : 'slow_down' } : { access_token: 'gho_secrettoken' }); }
  if (url === 'https://api.github.com/user') return json({ login: 'someone' });
  if (url === 'https://api.github.com/gists' && o.method === 'POST') { assert.strictEqual(o.headers.Authorization, 'Bearer gho_secrettoken'); const b = JSON.parse(body); gists.g1 = b; return json({ id: 'a'.repeat(32), html_url: 'https://gist.github.com/someone/' + 'a'.repeat(32) }, 201); }
  if (/^https:\/\/api\.github\.com\/gists\/a{32}$/.test(url) && o.method === 'PATCH') { gists.updated = JSON.parse(body); return json({ id: 'a'.repeat(32), html_url: 'https://gist.github.com/someone/' + 'a'.repeat(32) }); }
  throw new Error('unexpected ' + o.method + ' ' + url);
};

(async () => {
  assert.deepStrictEqual(await gh.status(), { signedIn: false, login: '' });
  assert.deepStrictEqual((await mods.publish('nope')).ok, false);
  mods.save({ id: 'my-look', name: 'My Look', author: 'me', description: 'Mine', tokens: { '--bg': '#112233' }, logo: 'assets/logo.png' }, { 'assets/logo.png': PNG });
  let r = await mods.publish('my-look'); assert.ok(!r.ok && r.needAuth, 'publishing needs you to sign in first');

  const s = await gh.start(); assert.ok(s.ok && s.code === 'ABCD-1234' && s.uri.startsWith('https://github.com/'));
  let p = await gh.poll(); assert.ok(!p.done && p.pending, 'waiting for you to approve');
  assert.ok((await gh.poll()).pending, 'it does not ask GitHub again before its interval');
  // let the interval pass: the pretend clock moves
  const real = Date.now; Date.now = () => real() + 20000; p = await gh.poll(); assert.ok(!p.done && p.pending, 'slow_down is obeyed'); Date.now = () => real() + 60000; p = await gh.poll(); Date.now = real;
  assert.ok(p.done && p.login === 'someone', 'signed in'); assert.deepStrictEqual(await gh.status(), { signedIn: true, login: 'someone' });
  assert.ok(store.get("githubToken") !== "gho_secrettoken" || process.platform !== "win32", "the token is not stored as plain text");

  r = await mods.publish('my-look'); assert.ok(r.ok && r.url.startsWith('https://gist.github.com/') && r.id === 'a'.repeat(32));
  const f = gists.g1.files; assert.ok(gists.g1.public === true && f['steamlite-module.json'] && f['asset-logo.png.b64'] && f['README.md'], 'the module, its picture and a README');
  assert.ok(!JSON.parse(f['steamlite-module.json'].content).source, 'no private details in the module file');
  r = await mods.publish('my-look'); assert.ok(r.ok && gists.updated, 'publishing again updates the same Gist');

  // installing from a Gist
  const raw = (n) => 'https://gist.githubusercontent.com/someone/' + 'a'.repeat(32) + '/raw/' + n;
  const file = (n) => ({ filename: n, raw_url: raw(n) });
  const REV = 'b'.repeat(40);
  global.__slModulesGet = async (url, bin) => {
    if (url === 'https://api.github.com/gists/' + 'a'.repeat(32)) return JSON.stringify({ history: [{ version: REV }], files: {} });
    if (url === 'https://api.github.com/gists/' + 'a'.repeat(32) + '/' + REV) return JSON.stringify({ files: { 'steamlite-module.json': file('steamlite-module.json'), 'asset-logo.png.b64': file('asset-logo.png.b64'), 'README.md': file('README.md') } });
    if (url === raw('steamlite-module.json')) return f['steamlite-module.json'].content.replace('my-look', 'from-gist').replace('My Look', 'From Gist');
    if (url === raw('asset-logo.png.b64')) return f['asset-logo.png.b64'].content;
    throw new Error('not allowed: ' + url);
  };
  mods.remove('my-look');
  const ins = await mods.installFromRepo('https://gist.github.com/someone/' + 'a'.repeat(32)); assert.ok(ins.ok, JSON.stringify(ins.errors));
  const got = mods.list().find((m) => m.id === 'from-gist'); assert.ok(got && got.hasLogo && got.source.gist === 'a'.repeat(32) && got.source.rev === REV, 'a Gist installs, pinned to its revision');
  assert.deepStrictEqual(await mods.updates(), [], 'no update while the Gist is unchanged');
  const old = global.__slModulesGet; global.__slModulesGet = async (u, b) => (u === 'https://api.github.com/gists/' + 'a'.repeat(32) ? JSON.stringify({ history: [{ version: 'c'.repeat(40) }] }) : old(u, b));
  assert.deepStrictEqual(await mods.updates(), ['from-gist'], 'a changed Gist shows an update');
  assert.ok(!(await mods.installFromRepo('https://gist.github.com/someone/not-an-id')).ok);

  await gh.signOut(); assert.deepStrictEqual(await gh.status(), { signedIn: false, login: '' }, 'signing out forgets the token');
  console.log('github ok: sign-in, publish, update, install from a Gist, sign-out');
})().catch((e) => { console.error('FAILED', e.stack || e.message); process.exitCode = 1; }).finally(() => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } });
