// Checks Sign in with Discord: the address sent to Discord, the page that catches the answer, the check of who started it, and what is kept.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sldc-')); process.env.SL_USERDATA = tmp;
const da = require('../core/discordauth'), store = require('../core/store');
const req = (method, p, body, host) => new Promise((res, rej) => { const r = http.request({ host: '127.0.0.1', port: da.PORT, path: p, method, headers: Object.assign({ Host: host || '127.0.0.1:' + da.PORT }, body ? { 'Content-Type': 'application/json' } : {}) }, (m) => { let s = ''; m.on('data', (d) => (s += d)); m.on('end', () => res({ code: m.statusCode, text: s })); }); r.on('error', rej); if (body) r.write(body); r.end(); });
let asked = null;
global.__slDiscordFetch = async (url, o) => { asked = { url, auth: o.headers.Authorization }; return { ok: true, json: async () => ({ id: '123456789', username: 'someone', global_name: 'Some One', avatar: 'abc' }) }; };

(async () => {
  let opened = ''; const s = await da.start(async (u) => { opened = u; });
  assert.ok(s.ok); const u = new URL(opened);
  assert.strictEqual(u.origin + u.pathname, 'https://discord.com/oauth2/authorize');
  assert.strictEqual(u.searchParams.get('client_id'), da.CLIENT_ID); assert.strictEqual(u.searchParams.get('response_type'), 'token');
  assert.strictEqual(u.searchParams.get('scope'), 'identify', 'only asks who you are'); assert.strictEqual(u.searchParams.get('redirect_uri'), 'http://127.0.0.1:' + da.PORT + '/callback');
  const state = u.searchParams.get('state'); assert.ok(/^[a-f0-9]{32}$/.test(state));
  assert.deepStrictEqual(da.poll(), { done: false, pending: true });

  assert.strictEqual((await req('GET', '/callback')).code, 200);
  assert.strictEqual((await req('GET', '/callback', null, 'evil.example:53682')).code, 403, 'a web page pointing at it with another name is refused');
  assert.strictEqual((await req('POST', '/token', JSON.stringify({ state: 'x'.repeat(32), token: 't' }))).code, 403, 'a sign-in not started here is refused');
  assert.strictEqual(store.get('discordLink', null), null);

  const ok = await req('POST', '/token', JSON.stringify({ state, token: 'secret-token' })); assert.strictEqual(ok.code, 200); assert.ok(JSON.parse(ok.text).ok);
  assert.strictEqual(asked.auth, 'Bearer secret-token'); assert.ok(asked.url.endsWith('/users/@me'));
  const link = store.get('discordLink'); assert.ok(link.verified && link.id === '123456789' && link.name === 'Some One' && link.avatar.includes('/123456789/abc'));
  assert.ok(!JSON.stringify(link).includes('secret-token'), 'the token is not kept');
  const p = da.poll(); assert.ok(p.done && p.link.name === 'Some One'); assert.deepStrictEqual(da.poll(), { done: false, error: 'Start again.' });
  await new Promise((r) => setTimeout(r, 700)); await assert.rejects(req('GET', '/callback'), 'the little server is gone afterwards');

  // the port being busy is explained
  const blocker = http.createServer(); await new Promise((r) => blocker.listen(da.PORT, '127.0.0.1', r));
  const busy = await da.start(async () => { }); assert.ok(!busy.ok && /port/.test(busy.error)); blocker.close();
  // saying no
  const s2 = await da.start(async () => { }); assert.ok(s2.ok); da.cancel(); await assert.rejects(req('GET', '/callback'));
  console.log('discordauth ok');
})().catch((e) => { console.error('FAILED', e.stack || e.message); process.exitCode = 1; }).finally(() => { da.cancel(); fs.rmSync(tmp, { recursive: true, force: true }); });
