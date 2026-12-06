'use strict';
// Signing in to GitHub from SteamLite (the "device flow", the way a desktop app does it) so a module can be published as a Gist.
//   1. SteamLite asks GitHub for a short code. 2. You type the code on github.com/login/device and approve. 3. SteamLite gets a token.
// The token only allows creating and changing Gists ("gist" permission): nothing else on your account. It is kept encrypted for your Windows user.
const store = require('./store'), plat = require('./platform');

const CLIENT_ID = 'Ov23li6GJ7zyj1iHjOWP';
const MOCK = () => process.env.SL_MOCK === '1' && !!global.__slGithubFetch;                   // (tests: a fake GitHub)
const doFetch = (url, opt) => (global.__slGithubFetch ? global.__slGithubFetch(url, opt) : fetch(url, opt));

async function call(url, { method = 'GET', body, token, form } = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
  try {
    const headers = { Accept: 'application/json', 'User-Agent': 'SteamLite' };
    let payload;
    if (form) { headers['Content-Type'] = 'application/x-www-form-urlencoded'; payload = new URLSearchParams(form).toString(); }
    else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await doFetch(url, { method, headers, body: payload, signal: ctl.signal });
    let j = null; try { j = await r.json(); } catch (e) { }
    return { status: r.status, ok: r.ok, json: j || {} };
  } catch (e) { return { status: 0, ok: false, json: { error: 'offline' } }; } finally { clearTimeout(t); }
}

// ---- the token ----
async function token() { const v = store.get('githubToken'); if (!v) return ''; try { return (await plat.unprotect(v)) || ''; } catch (e) { return ''; } }
async function setToken(t, login) { store.set('githubToken', t ? await plat.protect(t) : null); store.set('githubLogin', t ? login || '' : ''); }
async function status() { const t = await token(); return { signedIn: !!t, login: t ? store.get('githubLogin', '') : '' }; }
async function signOut() { await setToken('', ''); store.set('publishedGists', {}); return { ok: true }; }

// ---- signing in ----
let flow = null;                                                                               // { device, interval, until, last }
async function start() {
  const r = await call('https://github.com/login/device/code', { method: 'POST', form: { client_id: CLIENT_ID, scope: 'gist' } });
  const j = r.json;
  if (!r.ok || !j.device_code) return { ok: false, error: j.error === 'offline' ? 'GitHub could not be reached. Check your connection.' : j.error === 'device_flow_disabled' ? 'Sign-in with GitHub is not switched on for SteamLite yet.' : 'GitHub did not start the sign-in (' + (j.error || r.status) + ').' };
  flow = { device: j.device_code, interval: Math.max(5, Number(j.interval) || 5), until: Date.now() + (Number(j.expires_in) || 900) * 1000, last: 0 };
  return { ok: true, code: String(j.user_code), uri: String(j.verification_uri || 'https://github.com/login/device'), seconds: Number(j.expires_in) || 900, interval: flow.interval };
}
async function poll() {
  if (!flow) return { done: false, error: 'Start again.' };
  if (Date.now() > flow.until) { flow = null; return { done: false, expired: true, error: 'The code ran out. Start again.' }; }
  if (Date.now() - flow.last < flow.interval * 1000 - 250) return { done: false, pending: true };       // not before GitHub's interval
  flow.last = Date.now();
  const r = await call('https://github.com/login/oauth/access_token', { method: 'POST', form: { client_id: CLIENT_ID, device_code: flow.device, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' } });
  const j = r.json;
  if (j.access_token) {
    const me = await call('https://api.github.com/user', { token: j.access_token });
    await setToken(j.access_token, (me.json && me.json.login) || ''); flow = null;
    return { done: true, login: (me.json && me.json.login) || '' };
  }
  if (j.error === 'authorization_pending') return { done: false, pending: true };
  if (j.error === 'slow_down') { flow.interval += 5; return { done: false, pending: true }; }
  if (j.error === 'access_denied') { flow = null; return { done: false, error: 'You said no on GitHub, so nothing was changed.' }; }
  if (j.error === 'expired_token') { flow = null; return { done: false, expired: true, error: 'The code ran out. Start again.' }; }
  return { done: false, pending: j.error === 'offline', error: j.error === 'offline' ? '' : 'GitHub said: ' + (j.error || r.status) };
}
const cancel = () => { flow = null; return { ok: true }; };

// ---- gists ----
async function createOrUpdateGist(files, description, existingId) {
  const t = await token(); if (!t) return { ok: false, needAuth: true };
  const body = { description, public: true, files };
  const r = existingId ? await call('https://api.github.com/gists/' + existingId, { method: 'PATCH', body, token: t }) : await call('https://api.github.com/gists', { method: 'POST', body, token: t });
  if (r.status === 401) { await setToken('', ''); return { ok: false, needAuth: true }; }
  if (existingId && r.status === 404) return createOrUpdateGist(files, description, null);              // the gist was deleted on GitHub: make a new one
  if (!r.ok || !r.json.id) return { ok: false, error: r.json.message || 'GitHub said no (' + r.status + ').' };
  return { ok: true, id: String(r.json.id), url: String(r.json.html_url || 'https://gist.github.com/' + r.json.id) };
}

module.exports = { CLIENT_ID, status, signOut, start, poll, cancel, createOrUpdateGist, token };
