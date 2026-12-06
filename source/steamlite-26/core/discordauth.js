'use strict';
// Sign in with Discord (OAuth2), so the Discord account linked to SteamLite is one that Discord itself vouched for.
//   1. SteamLite opens Discord's authorise page in the browser (scope "identify": only who you are, nothing else).
//   2. Discord sends the browser back to http://127.0.0.1:53682/callback, a small page served by SteamLite on this PC only.
//   3. That page hands the answer to SteamLite, which asks Discord who it is and keeps your Discord name and picture.
// The token Discord gives is used once, to read who you are, and is never saved. Nothing leaves this PC except the call to Discord.
// This uses Discord's "implicit grant" (no secret is needed, so none is stored in the app). The redirect address above has to be
// listed under OAuth2 -> Redirects for the application in the Discord Developer Portal.
const http = require('http'), crypto = require('crypto');
const store = require('./store');

const CLIENT_ID = '1575022842934857758', PORT = 53682, REDIRECT = 'http://127.0.0.1:' + PORT + '/callback', SCOPE = 'identify';
const doFetch = (url, o) => (global.__slDiscordFetch ? global.__slDiscordFetch(url, o) : fetch(url, o));

let flow = null;                                                                  // { state, server, timer, result }

function stop(fl = flow) { const flow = fl; if (flow) { clearTimeout(flow.timer); if (flow.server) { try { flow.server.close(); if (flow.server.closeAllConnections) flow.server.closeAllConnections(); } catch (e) { } flow.server = null; } } }

const page = (title, text, script) => `<!doctype html><html><head><meta charset="utf-8"><title>SteamLite</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>
html,body{height:100%;margin:0}body{display:grid;place-items:center;background:#0b0c10;color:#f3f5fb;font:16px/1.5 system-ui,Segoe UI,sans-serif;text-align:center}
.c{max-width:420px;padding:32px}h1{font-size:26px;margin:0 0 8px}p{color:#a0a8bc;margin:0}.ok{color:#46e0a0}</style></head><body><div class="c"><h1 id="t">${title}</h1><p id="p">${text}</p></div>${script || ''}</body></html>`;

// the page Discord sends the browser to: the answer is in the part of the address after "#", which only the browser sees, so it passes it on
const CALLBACK = page('Finishing...', 'One moment.', `<script>
(function () {
  var h = new URLSearchParams(location.hash.replace(/^#/, '')), q = new URLSearchParams(location.search);
  var t = document.getElementById('t'), p = document.getElementById('p');
  function show(a, b, ok) { t.textContent = a; p.textContent = b; if (ok) t.className = 'ok'; }
  var err = h.get('error') || q.get('error');
  if (err) return show('Nothing was changed', err === 'access_denied' ? 'You said no on Discord. You can close this tab.' : 'Discord said: ' + err + '. You can close this tab.');
  var token = h.get('access_token'), state = h.get('state');
  if (!token) return show('Nothing to do', 'This page is only used when you connect Discord from SteamLite.');
  history.replaceState(null, '', location.pathname);
  fetch('/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: state, token: token }) })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (j.ok) show('Discord is connected', 'You are signed in as ' + j.name + '. You can close this tab and go back to SteamLite.', true); else show('That did not work', j.error || 'Try again from SteamLite.'); })
    .catch(function () { show('That did not work', 'SteamLite did not answer. Try again from SteamLite.'); });
})();
</script>`);

function safeEq(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

async function finish(token) {
  const r = await doFetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: 'Bearer ' + token, 'User-Agent': 'SteamLite' } });
  const u = await r.json().catch(() => null);
  if (!r.ok || !u || !u.id) throw new Error('Discord did not say who you are.');
  const link = { id: String(u.id), name: String(u.global_name || u.username || ''), username: String(u.username || ''), avatar: u.avatar ? 'https://cdn.discordapp.com/avatars/' + u.id + '/' + u.avatar + '.png?size=128' : '', verified: true, at: Date.now() };
  store.set('discordLink', link);
  return link;
}

function handler(req, res) {
  const f = flow; const send = (code, type, body) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); res.end(body); };
  if (!f || req.headers.host !== '127.0.0.1:' + PORT) return send(403, 'text/plain', 'Not allowed');         // (only the real address, so a web page cannot trick it)
  const url = new URL(req.url, 'http://127.0.0.1:' + PORT);
  if (req.method === 'GET' && url.pathname === '/callback') return send(200, 'text/html; charset=utf-8', CALLBACK);
  if (req.method === 'POST' && url.pathname === '/token') {
    let body = ''; req.on('data', (d) => { body += d; if (body.length > 4096) req.destroy(); });
    req.on('end', async () => {
      let j = null; try { j = JSON.parse(body); } catch (e) { }
      if (!j || typeof j.token !== 'string' || !safeEq(j.state || '', f.state)) return send(403, 'application/json', JSON.stringify({ ok: false, error: 'This sign-in was not started from SteamLite.' }));
      try { const link = await finish(j.token); f.result = { ok: true, link }; send(200, 'application/json', JSON.stringify({ ok: true, name: link.name })); }
      catch (e) { f.result = { ok: false, error: e.message }; send(200, 'application/json', JSON.stringify({ ok: false, error: e.message })); }
      setTimeout(() => stop(f), 500);
    });
    return;
  }
  send(404, 'text/plain', 'Not found');
}

async function start(openUrl) {
  stop(); const state = crypto.randomBytes(16).toString('hex');
  const server = http.createServer(handler);
  try { await new Promise((res, rej) => { server.once('error', rej); server.listen(PORT, '127.0.0.1', res); }); }
  catch (e) { return { ok: false, error: e.code === 'EADDRINUSE' ? 'Another program is using the port SteamLite needs (' + PORT + '). Close it and try again.' : 'Could not start the sign-in.' }; }
  flow = { state, server, result: null, timer: setTimeout(() => { if (flow && !flow.result) flow.result = { ok: false, error: 'That took too long. Try again.' }; stop(); }, 5 * 60 * 1000) };
  if (flow.timer.unref) flow.timer.unref();
  const url = 'https://discord.com/oauth2/authorize?' + new URLSearchParams({ client_id: CLIENT_ID, response_type: 'token', redirect_uri: REDIRECT, scope: SCOPE, state, prompt: 'consent' }).toString();
  try { await openUrl(url); } catch (e) { stop(); return { ok: false, error: 'Could not open your browser.' }; }
  return { ok: true, url };
}
function poll() {
  if (!flow) return { done: false, error: 'Start again.' };
  if (!flow.result) return { done: false, pending: true };
  const r = flow.result; flow = null;
  return r.ok ? { done: true, link: r.link } : { done: false, error: r.error };
}
function cancel() { stop(); flow = null; return { ok: true }; }

module.exports = { start, poll, cancel, PORT, REDIRECT, CLIENT_ID };
