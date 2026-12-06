'use strict';
// The 27.1 interface preview. It is a second interface (a script and a style sheet) that is downloaded from the SteamLite repository
// on GitHub, kept in the data folder, and shown instead of the built-in one while you have it switched on.
//   ui-preview/manifest.json  { version, size, files: [{ name, sha256, size }] }   (in the repository, on the main branch)
//   ui-preview/preview.js, ui-preview/preview.css
// Every file is checked against the hash in the manifest before it is kept. SL_UIPREVIEW_DIR points at a folder on this PC instead (for testing).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const store = require('./store');

const BASE = 'https://raw.githubusercontent.com/imnotfisy/SteamLite/main/ui-preview/';
const NAME_RX = /^(preview\.js|preview\.css)$/;
const MAX_TOTAL = 12 * 1024 * 1024;
const dir = () => path.join(store.userData, 'ui-preview');
const localDir = () => process.env.SL_UIPREVIEW_DIR || '';

async function get(name) {
  if (localDir()) return fs.readFileSync(path.join(localDir(), name));
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await fetch(BASE + name + '?t=' + Date.now(), { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return Buffer.from(await r.arrayBuffer());
  } finally { clearTimeout(t); }
}
function installed() {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir(), 'manifest.json'), 'utf8'));
    if (fs.existsSync(path.join(dir(), 'preview.js'))) return m;
  } catch (e) { }
  return null;
}
function status() {
  const m = installed();
  return { installed: m ? { version: String(m.version), size: Number(m.size) || 0 } : null, enabled: !!m && !!store.get('uiPreview', false), local: !!localDir() };
}
// what is on offer (a small file, so it is quick)
async function available() {
  try {
    const m = JSON.parse((await get('manifest.json')).toString('utf8'));
    return { ok: true, version: String(m.version), size: Number(m.size) || 0 };
  } catch (e) { return { ok: false, error: localDir() ? 'The preview folder could not be read.' : 'The preview is not published yet. Try again later.' }; }
}
async function download() {
  let m;
  try { m = JSON.parse((await get('manifest.json')).toString('utf8')); }
  catch (e) { return { ok: false, error: localDir() ? 'The preview folder could not be read.' : 'The preview is not published yet. Try again later.' }; }
  const files = Array.isArray(m.files) ? m.files : [];
  if (!files.length || !files.some((f) => f.name === 'preview.js')) return { ok: false, error: 'The preview list is not valid.' };
  const tmp = dir() + '.new'; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  let total = 0;
  try {
    for (const f of files) {
      if (!NAME_RX.test(String(f.name))) throw new Error('A file in the list is not allowed.');
      const buf = await get(f.name); total += buf.length;
      if (total > MAX_TOTAL) throw new Error('The preview is too large.');
      if (crypto.createHash('sha256').update(buf).digest('hex') !== String(f.sha256).toLowerCase()) throw new Error('A downloaded file did not match its checksum, so it was thrown away.');
      fs.writeFileSync(path.join(tmp, f.name), buf);
    }
    fs.writeFileSync(path.join(tmp, 'manifest.json'), JSON.stringify({ version: String(m.version), size: total, files: files.map((f) => ({ name: f.name, sha256: f.sha256 })) }));
  } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); return { ok: false, error: e.message }; }
  fs.rmSync(dir(), { recursive: true, force: true }); fs.renameSync(tmp, dir());
  return { ok: true, version: String(m.version), size: total };
}
function set(on) { if (on && !installed()) return { ok: false, error: 'Download the preview first.' }; store.set('uiPreview', !!on); return { ok: true }; }
function remove() { store.set('uiPreview', false); fs.rmSync(dir(), { recursive: true, force: true }); return { ok: true }; }
// the window asks for it as it starts; null means "use the built-in interface"
function load() {
  if (!store.get('uiPreview', false)) return null;
  const m = installed(); if (!m) return null;
  try {
    return { version: String(m.version), js: fs.readFileSync(path.join(dir(), 'preview.js'), 'utf8'), css: fs.existsSync(path.join(dir(), 'preview.css')) ? fs.readFileSync(path.join(dir(), 'preview.css'), 'utf8') : '' };
  } catch (e) { return null; }
}
// the preview failed to start: go back to the built-in interface so the app is never stuck
function failed(msg) { store.set('uiPreview', false); store.set('uiPreviewError', String(msg || '').slice(0, 300)); return { ok: true }; }

module.exports = { status, available, download, set, remove, load, failed };
