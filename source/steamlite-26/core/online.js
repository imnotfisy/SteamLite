'use strict';
// The online side of a profile: the look you give it (banner, picture, tagline, colour, which widgets show), your Steam friends and what
// they have done to their own profiles. Your SteamLite account is the one Sign in with Steam already made; it is linked to your Steam account.
//  - What you change is saved on this PC first. It is only sent to SteamLite Online when "Share my profile" is on.
//  - Friends come from Steam itself (needs a public friends list); the SteamLite server only says which of them have a SteamLite profile and what it looks like.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const steam = require('./steam'), store = require('./store'), account = require('./account');

const MOCK = () => process.env.SL_MOCK === '1';
const WIDGETS = ['tiles', 'top', 'library', 'recent30', 'recent', 'disk'];
const uidOf = (sid) => crypto.createHash('sha256').update('steamlite-account:' + sid).digest('hex').slice(0, 32);
const sid = () => steam.current().steamId;
const dir = () => { const d = path.join(store.userData, 'profile'); fs.mkdirSync(d, { recursive: true }); return d; };
const hex = (s, d = '') => (/^#[0-9a-f]{6}$/i.test(String(s || '')) ? String(s) : d);
const num = (v, lo, hi, d) => { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };

async function token() {
  if (MOCK()) return 'mock';
  const p = steam.getProfile(sid()); return p && p.tok ? account.unprotect(p.tok) : '';
}
async function call(method, p, body, timeout) {
  const t = await token(); if (!t) return { ok: false, error: 'not-signed-in' };
  return account.srv(method, p, body, t, timeout || 9000);
}

// ---- your look ----
const DEFAULT = () => ({ tagline: '', accent: '', banner: { mode: 'default', c1: '#7b5cff', c2: '#ff7ab8', angle: 135, blur: 0, dim: 20 }, hidden: [], order: WIDGETS.slice(), bannerId: '', avatarId: '', pending: { banner: false, avatar: false }, at: 0 });
function loadLook() { const all = store.get('profileLook', {}) || {}, l = all[sid()]; return Object.assign(DEFAULT(), l || {}, { banner: Object.assign(DEFAULT().banner, (l && l.banner) || {}) }); }
function saveLook(l) { const all = store.get('profileLook', {}) || {}; all[sid()] = l; store.set('profileLook', all); }
const imgFile = (kind) => path.join(dir(), kind + '-' + sid() + '.jpg');
const dataUrl = (f) => { try { return 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'); } catch (e) { return ''; } };
const wantsShare = () => store.get('pref.onlineShare', false) === true;

function getLook() {
  const l = loadLook();
  return { tagline: l.tagline, accent: l.accent, banner: l.banner, hidden: l.hidden, order: l.order, bannerImage: l.banner.mode === 'image' ? dataUrl(imgFile('banner')) : '', avatarImage: l.avatarId || fs.existsSync(imgFile('avatar')) ? dataUrl(imgFile('avatar')) : '', share: wantsShare(), prompted: !!store.get('onlinePrompted', false), syncError: lastErr };
}
function setLook(p) {
  p = p || {}; const l = loadLook();
  if ('tagline' in p) l.tagline = String(p.tagline || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if ('accent' in p) l.accent = hex(p.accent);
  if (p.banner && typeof p.banner === 'object') { const b = p.banner; l.banner = { mode: ['default', 'gradient', 'image'].includes(b.mode) ? b.mode : l.banner.mode, c1: hex(b.c1, l.banner.c1), c2: hex(b.c2, l.banner.c2), angle: num(b.angle, 0, 360, l.banner.angle), blur: num(b.blur, 0, 24, l.banner.blur), dim: num(b.dim, 0, 80, l.banner.dim) }; if (l.banner.mode === 'image' && !fs.existsSync(imgFile('banner'))) l.banner.mode = 'default'; l.pending.banner = true; }
  if (Array.isArray(p.hidden)) l.hidden = [...new Set(p.hidden.map(String))].filter((x) => WIDGETS.includes(x));
  if (Array.isArray(p.order)) { const o = [...new Set(p.order.map(String))].filter((x) => WIDGETS.includes(x)); l.order = o.concat(WIDGETS.filter((x) => !o.includes(x))); }
  l.at = Date.now(); saveLook(l); scheduleSync(); return getLook();
}
// a picture: the window cuts it to size and sends it as a JPEG; '' removes it
function setImage(kind, b64) {
  if (kind !== 'avatar' && kind !== 'banner') return { ok: false, error: 'Unknown picture.' };
  const l = loadLook(), f = imgFile(kind);
  if (!b64) { try { fs.unlinkSync(f); } catch (e) { } if (kind === 'banner') { l.banner.mode = 'default'; l.bannerId = ''; l.pending.banner = true; } else { l.avatarId = ''; l.pending.avatar = true; } saveLook(l); scheduleSync(); return { ok: true }; }
  b64 = String(b64).replace(/^data:image\/jpeg;base64,/, ''); if (b64.length > 1200000 || !/^[A-Za-z0-9+/=]+$/.test(b64)) return { ok: false, error: 'That picture is too large.' };
  const buf = Buffer.from(b64, 'base64'); if (buf[0] !== 0xff || buf[1] !== 0xd8) return { ok: false, error: 'Use a JPEG or PNG picture.' };
  fs.writeFileSync(f, buf);
  if (kind === 'banner') { l.banner.mode = 'image'; l.bannerId = ''; l.pending.banner = true; } else { l.avatarId = ''; l.pending.avatar = true; }
  l.at = Date.now(); saveLook(l); scheduleSync(); return { ok: true, look: getLook() };
}

// ---- sending it to SteamLite Online (only when sharing is on) ----
let syncT = null, syncing = false, base = '';
function scheduleSync(ms = 2500) { clearTimeout(syncT); syncT = setTimeout(() => sync().catch(() => { }), ms); if (syncT.unref) syncT.unref(); }
let lastErr = '';
async function upload(file) {
  const r = await call('POST', '/media', { mime: 'image/jpeg', data: fs.readFileSync(file).toString('base64') }, 40000);
  if (!(r.ok && /^[a-f0-9]{24}$/.test(r.id || ''))) lastErr = 'upload: ' + (r.error || 'no id') + ' ' + (r.code || '');
  return r.ok && /^[a-f0-9]{24}$/.test(r.id || '') ? r.id : '';
}
async function sync() {
  if (syncing || !wantsShare() || MOCK() || !steam.signedIn()) return; syncing = true; lastErr = '';
  try {
    const l = loadLook();
    if (l.banner.mode === 'image' && fs.existsSync(imgFile('banner')) && (!l.bannerId || l.pending.banner)) { const id = await upload(imgFile('banner')); if (id) l.bannerId = id; }
    if (l.pending.avatar) {
      if (fs.existsSync(imgFile('avatar'))) { const id = await upload(imgFile('avatar')); if (id) { l.avatarId = id; base = base || await account.base(); const r = await call('POST', '/me/avatar', { avatar: base + '/media/' + id }); if (r.ok) l.pending.avatar = false; else lastErr = 'avatar: ' + (r.error || '') + ' ' + (r.code || ''); } }
      else {                                                       // the picture was removed: your Steam picture goes back on
        const sp = steam.getProfile(sid()), url = sp && /^https:///.test(sp.avatar || '') ? sp.avatar : '';
        if (!url) l.pending.avatar = false; else { const r = await call('POST', '/me/avatar', { avatar: url }); if (r.ok) l.pending.avatar = false; }
      }
    }
    let top = []; try { top = (await require('./library').get({ cached: true })).games.filter((g) => !g.nonSteam && !(store.get('hiddenGames', []) || []).includes(g.id)).sort((a, b) => ((b.steamMinutes || 0) * 60 + (b.seconds || 0)) - ((a.steamMinutes || 0) * 60 + (a.seconds || 0))).slice(0, 5).map((g) => Number(g.id)).filter(Boolean); } catch (e) { }
    const b = l.banner, body = { tagline: l.tagline, accent: l.accent, frame: '', title: '', hideBadges: false, showcase: l.hidden.includes('top') ? [] : top, prestige: 0, widgets: { hidden: l.hidden, order: l.order }, banner: b.mode === 'image' ? (l.bannerId ? { mode: 'image', id: l.bannerId, blur: b.blur, dim: b.dim, x: 50, y: 50, zoom: 100 } : { mode: 'default' }) : b.mode === 'gradient' ? { mode: 'gradient', c1: b.c1, c2: b.c2, angle: b.angle, blur: b.blur, dim: b.dim } : { mode: 'default' } };
    const dlk = store.get('discordLink', null);
    if (store.get('pref.onlineDiscord', false) === true && dlk && dlk.username) body.discord = { name: String(dlk.name || '').slice(0, 40), username: String(dlk.username).slice(0, 40) };
    let r = await call('POST', '/social/customize', body, 20000);
    if (!r.ok && body.discord) { delete body.discord; r = await call('POST', '/social/customize', body, 20000); if (r.ok) lastErr = 'discord: the server did not accept it'; }      // an older server: everything else still goes out
    if (r.ok) { l.pending.banner = false; store.set('onlineSyncedAt', Date.now()); }
    saveLook(l);
  } finally { syncing = false; }
}

// ---- who you are on SteamLite Online ----
let meCache = { at: 0, v: null };
async function me() {
  if (MOCK()) return { ok: true, linked: true, name: 'Test Player', code: 'TEST-4821', steamid: sid(), share: wantsShare(), prompted: !!store.get('onlinePrompted', false) };
  if (!steam.signedIn()) return { ok: false, linked: false };
  if (Date.now() - meCache.at > 60000) { const r = await call('GET', '/me', null, 7000); meCache = { at: Date.now(), v: r }; }
  const r = meCache.v || {}; return { ok: !!r.ok, linked: !!r.ok, offline: !r.ok && r.error === 'offline', name: r.name || '', code: r.code || '', steamid: sid(), share: wantsShare(), prompted: !!store.get('onlinePrompted', false) };
}
function setShare(on, prompted = true) { store.set('pref.onlineShare', !!on); if (prompted) store.set('onlinePrompted', true); if (on) scheduleSync(300); return { ok: true, share: !!on }; }

// ---- friends ----
const MOCK_FRIENDS = [
  ['76561190000000011', 'Maya', 1, '', 0], ['76561190000000012', 'Jordan', 1, 'Elden Ring', 0], ['76561190000000013', 'Sasha', 3, '', 0], ['76561190000000014', 'Dev', 1, 'Counter-Strike 2', 0],
  ['76561190000000015', 'Noor', 0, '', 3 * 3600], ['76561190000000016', 'Kai', 0, '', 26 * 3600], ['76561190000000017', 'Riley', 2, '', 0], ['76561190000000018', 'Ana', 0, '', 5 * 86400]
].map(([steamid, name, state, game, off]) => ({ steamid, name, avatar: '', state, game, lastOff: off ? Math.floor(Date.now() / 1000) - off : 0 }));
const MOCK_LOOKS = {
  '76561190000000011': { name: 'Maya', tagline: 'Cozy games only', accent: '#ff7ab8', banner: { mode: 'gradient', c1: '#ff7ab8', c2: '#7b5cff', angle: 120, blur: 0, dim: 10 }, showcase: [413150, 105600, 1245620], level: 31, discord: 'maya.plays' },
  '76561190000000012': { name: 'Jordan', tagline: 'one more run', accent: '#46d17b', banner: { mode: 'gradient', c1: '#0b3d2e', c2: '#46d17b', angle: 200, blur: 0, dim: 0 }, showcase: [1245620, 292030], level: 58, discord: 'jordan_runs' },
  '76561190000000014': { name: 'Dev', tagline: '', accent: '#ff9f40', banner: { mode: 'default' }, showcase: [730, 570], level: 12 }
};
const rank = (f) => (f.game ? 0 : f.state > 0 ? 1 : 2);
let friendCache = { at: 0, v: null, sid: '' };
async function friends(force) {
  if (!steam.signedIn()) return { ok: false, friends: [] };
  if (MOCK()) return { ok: true, friends: MOCK_FRIENDS.slice().sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)) };
  if (!force && friendCache.v && friendCache.sid === sid() && Date.now() - friendCache.at < 45000) return friendCache.v;
  const c = steam.current();
  let ids = [];
  try { const r = await steam.api('ISteamUser/GetFriendList/v1/', { key: c.apiKey, steamid: c.steamId, relationship: 'friend' }, { cache: false, timeout: 9000 }); ids = ((r.friendslist || {}).friends || []).map((f) => f.steamid); }
  catch (e) { return { ok: false, private: true, friends: [] }; }
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    try { const r = await steam.api('ISteamUser/GetPlayerSummaries/v2/', { key: c.apiKey, steamids: ids.slice(i, i + 100).join(',') }, { cache: false, timeout: 9000 }); for (const p of (r.response || {}).players || []) out.push({ steamid: p.steamid, name: p.personaname, avatar: p.avatarfull || p.avatarmedium || '', state: p.personastate || 0, game: p.gameextrainfo || '', lastOff: p.lastlogoff || 0 }); } catch (e) { }
  }
  out.sort((a, b) => rank(a) - rank(b) || (b.state - a.state) || a.name.localeCompare(b.name));
  friendCache = { at: Date.now(), v: { ok: true, friends: out }, sid: sid() }; return friendCache.v;
}

// which people have a SteamLite profile, and what it looks like (looked up lazily and kept for a while)
const looks = new Map();
async function lookOf(steamid, uid) {
  const key = uid || steamid, hit = looks.get(key); if (hit && Date.now() - hit.at < 10 * 60000) return hit.v;
  let v = null;
  if (MOCK()) { const m = MOCK_LOOKS[steamid]; v = m ? { has: true, discord: m.discord || '', name: m.name, tagline: m.tagline, accent: m.accent, banner: m.banner, showcase: m.showcase, level: m.level, hidden: [] } : { has: false }; }
  else {
    const r = await call('GET', '/social/profile?uid=' + encodeURIComponent(uid || uidOf(steamid)), null, 9000);
    if (r.ok && r.uid) { const cu = r.custom || {}; v = { has: true, name: r.name || '', avatar: r.avatar || '', tagline: String(cu.tagline || ''), accent: hex(cu.accent), banner: cu.banner || { mode: 'default' }, showcase: Array.isArray(cu.showcase) ? cu.showcase.map(Number).filter(Boolean).slice(0, 5) : [], hidden: ((cu.widgets || {}).hidden || []).filter((x) => WIDGETS.includes(x)), bannerUrl: cu.banner && cu.banner.mode === 'image' && /^[a-f0-9]{24}$/.test(cu.banner.id || '') ? (await account.base()) + '/media/' + cu.banner.id : '', discord: String((cu.discord && (cu.discord.username || cu.discord.name)) || '').slice(0, 40) }; }
    else v = { has: false };
  }
  looks.set(key, { at: Date.now(), v }); return v;
}
async function badges(ids) {                       // { steamid: true } for friends that have a SteamLite profile
  const out = {}, list = (Array.isArray(ids) ? ids : []).map(String).filter((x) => /^7656119\d{10}$/.test(x)).slice(0, 80);
  let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < list.length) { const id = list[i++]; try { const lk = await lookOf(id); out[id] = lk.has ? (lk.discord ? 2 : true) : false; } catch (e) { out[id] = false; } } }));
  return out;
}
async function player(p) {
  p = p || {}; const id = String(p.steamid || ''), c = steam.current(); if (p.fresh) looks.delete(p.uid || id);
  let summary = null, level = 0;
  if (id) {
    if (MOCK()) { const f = MOCK_FRIENDS.find((x) => x.steamid === id); summary = f ? { personaname: f.name, avatarfull: '', personastate: f.state, gameextrainfo: f.game, lastlogoff: f.lastOff, profileurl: 'https://steamcommunity.com/' } : null; level = (MOCK_LOOKS[id] || {}).level || 8; }
    else {
      const [s, l] = await Promise.all([steam.api('ISteamUser/GetPlayerSummaries/v2/', { key: c.apiKey, steamids: id }, { cache: false, timeout: 9000 }).catch(() => null), steam.api('IPlayerService/GetSteamLevel/v1/', { key: c.apiKey, steamid: id }, { cache: false, timeout: 9000 }).catch(() => null)]);
      summary = s && s.response.players[0] || null; level = l && l.response.player_level || 0;
    }
  }
  const look = await lookOf(id, p.uid || '').catch(() => ({ has: false }));
  return { ok: !!(summary || look.has), steamid: id, summary, level, look };
}
async function find(code) {
  code = String(code || '').trim().toUpperCase().slice(0, 20); if (!code) return { ok: false, error: 'Type a friend code.' };
  if (MOCK()) { const f = MOCK_FRIENDS[0]; return { ok: true, found: code.startsWith('TEST') ? [] : [{ steamid: f.steamid, name: f.name, avatar: '' }] }; }
  const r = await call('POST', '/social/find', { code }, 9000);
  return r.ok ? { ok: true, found: (r.found || []).map((x) => ({ uid: x.uid, name: x.name, avatar: x.avatar || '' })) } : { ok: false, error: r.error === 'offline' ? 'SteamLite Online is not reachable.' : (r.error || 'Not found.') };
}

setTimeout(() => { if (wantsShare()) scheduleSync(0); }, 25000).unref();
module.exports = { getLook, setLook, setImage, me, setShare, friends, badges, player, find, WIDGETS };
