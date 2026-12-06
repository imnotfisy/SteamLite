'use strict';
// Customisation modules: a module changes how SteamLite looks. It is plain data (colours, shapes, a background, a logo, which parts of the app show,
// and optionally some CSS), never code, so a module cannot run anything or reach your files or your Steam account.
//   - Modules live in the app's data folder, one folder each: modules/<id>/module.json and modules/<id>/assets/*
//   - One module is active at a time, on top of the theme you picked.
//   - They come from three places: you make one in the editor, you install one from the gallery (the modules/ folder of the SteamLite repository on GitHub),
//     or you install one from any GitHub repository that has a steamlite-module.json in it.
//   - Everything is checked before it is saved or used: only known settings, colours that really are colours, pictures that really are pictures,
//     and CSS with the dangerous parts removed (see sanitizeCss). The format is described in MODULES.md.
const fs = require('fs'), path = require('path'), https = require('https');
const store = require('./store');

const ID_RX = /^[a-z0-9][a-z0-9-]{1,38}$/;
const COLOR_TOKENS = ['--bg', '--bg-raise', '--text', '--muted', '--faint', '--glow', '--accent', '--accent2', '--accent-ink', '--play', '--play-ink', '--good', '--bad', '--warn', '--s1', '--s2', '--s3', '--line', '--line2'];
const FILL_TOKENS = ['--page', '--slab', '--face', '--face-hi', '--rail'];                       // a colour or a gradient
const SIZE_TOKENS = ['--r-xl', '--r-lg', '--r', '--r-sm'];
const SIDEBAR = ['home', 'library', 'news', 'stats'];                                            // Settings cannot be hidden, so there is always a way back
const HOME = ['hero', 'stats', 'recent', 'most', 'favorites', 'news'];
const IMG_MAX = 1.5 * 1024 * 1024, ASSET_MAX = 4, CSS_MAX = 60 * 1024;

const onlyColours = (v) => !/[a-z-]+\(/i.test(v.replace(/(repeating-)?(linear|radial|conic)-gradient\(|rgba?\(|hsla?\(/gi, '('));       // no url() or any other function hidden in a gradient
const COLOR_RX =/^(#[0-9a-f]{3,8}|(rgb|hsl)a?\(\s*[-0-9.%\s,\/deg]+\))$/i;
const GRAD_RX = /^(repeating-)?(linear|radial|conic)-gradient\(\s*[-#0-9a-z.%\s,()\/]+\)$/i;
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const num = (v, lo, hi, d) => { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };

// ---- CSS: only the safe parts of what a module wrote ----
// Removed: @import, @font-face and other at-rules (only @media, @supports and @keyframes stay), every url() except asset(name) (which becomes the module's own picture),
// position fixed or sticky, content other than empty, and the old script-in-CSS tricks.
// with a theme included, the colours are the theme's: CSS that sets a colour, a shadow, a background or a filter is removed
const COLOUR_PROP = /^(color|background(-[a-z-]+)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|border-image(-[a-z]+)?|outline(-color)?|box-shadow|text-shadow|fill|stroke|accent-color|caret-color|text-decoration(-color)?|scrollbar-color|column-rule(-color)?|filter|backdrop-filter|mix-blend-mode|-webkit-text-fill-color|-webkit-text-stroke(-color)?)$/;
function sanitizeCss(css, assets = {}, noColour = false) {
  const removed = [];
  css = String(css || '').replace(/\/\*[\s\S]*?\*\//g, '').slice(0, CSS_MAX);
  const okValue = (prop, value) => {
    const v = value.toLowerCase();
    if (/expression\s*\(|javascript:|vbscript:|-moz-binding|behavior\s*:|@import|image-set\s*\(|\\[0-9a-f]{2,6}/i.test(v)) return 'a script trick';
    if (prop === 'position' && /(fixed|sticky)/.test(v)) return 'fixed or sticky position';
    if (prop === 'content' && !/^(none|normal|""|'')$/.test(v.trim())) return 'generated content';
    if (prop === 'behavior' || prop === '-moz-binding') return 'a script trick';
    if (v.includes('\\')) return 'an escape (it can hide an address)';
    if (prop === 'z-index' && !(Number(v) <= 50)) return 'a layer above the app';
    return '';
  };
  // asset(name) -> the picture, as a data address
  const withAssets = (value) => value.replace(/asset\(\s*['"]?([a-z0-9._-]+)['"]?\s*\)/gi, (m, n) => (assets[n] ? 'url("' + assets[n] + '")' : 'none'));
  const out = [];
  let i = 0;
  const readBlock = (start) => { let d = 0, j = start; for (; j < css.length; j++) { if (css[j] === '{') d++; else if (css[j] === '}') { d--; if (d === 0) return j; } } return css.length - 1; };
  const clean = (text) => {                                                                     // rules and declarations of one level
    let res = '', k = 0;
    while (k < text.length) {
      while (/\s/.test(text[k] || '')) k++;
      if (k >= text.length) break;
      if (text[k] === '@') {
        const m = text.slice(k).match(/^@([a-z-]+)/i), name = m ? m[1].toLowerCase() : '', open = text.indexOf('{', k), semi = text.indexOf(';', k);
        if (open < 0 || (semi >= 0 && semi < open)) { removed.push('@' + name); k = semi >= 0 ? semi + 1 : text.length; continue; }
        const end = readBlockIn(text, open);
        if (['media', 'supports', 'keyframes', '-webkit-keyframes'].includes(name)) res += text.slice(k, open + 1) + clean(text.slice(open + 1, end)) + '}';
        else removed.push('@' + name);
        k = end + 1; continue;
      }
      const open = text.indexOf('{', k), semi = text.indexOf(';', k);
      if (open >= 0 && (semi < 0 || open < semi)) {                                              // a rule: selector { declarations }
        const end = readBlockIn(text, open), sel = text.slice(k, open).trim(), body = text.slice(open + 1, end);
        if (/[<>]|\bjavascript\b/i.test(sel)) removed.push('a selector'); else res += sel + '{' + declarations(body) + '}';
        k = end + 1;
      } else { res += declarations(text.slice(k, semi < 0 ? text.length : semi + 1)); k = semi < 0 ? text.length : semi + 1; }
    }
    return res;
  };
  const readBlockIn = (text, start) => { let d = 0; for (let j = start; j < text.length; j++) { if (text[j] === '{') d++; else if (text[j] === '}') { d--; if (d === 0) return j; } } return text.length - 1; };
  const declarations = (body) => {
    const parts = []; let cur = '', depth = 0, q = '';
    for (const ch of body) { if (q) { cur += ch; if (ch === q) q = ''; continue; } if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; } if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ';' && depth <= 0) { parts.push(cur); cur = ''; } else cur += ch; }
    if (cur.trim()) parts.push(cur);
    return parts.map((d) => {
      const c = d.indexOf(':'); if (c < 0) return '';
      const prop = d.slice(0, c).trim().toLowerCase(), raw = d.slice(c + 1).trim();
      if (!/^-?[a-z][a-z0-9-]*$/.test(prop)) { removed.push('a property'); return ''; }
      if (noColour && COLOUR_PROP.test(prop)) { removed.push(prop + ': the theme sets the colours'); return ''; }
      const value = withAssets(raw), why = okValue(prop, raw.replace(/asset\(\s*['"]?[a-z0-9._-]+['"]?\s*\)/gi, 'asset')) || (/(^|[^a-z-])url\s*\(/i.test(raw.replace(/asset\(\s*['"]?[a-z0-9._-]+['"]?\s*\)/gi, '')) ? 'an outside address' : '');
      if (why) { removed.push(prop + ': ' + why); return ''; }
      return prop + ':' + value + ';';
    }).join('');
  };
  let result = clean(css);
  if (result.length > CSS_MAX) { result = result.slice(0, CSS_MAX); result = result.slice(0, result.lastIndexOf('}') + 1); removed.push('some of the CSS was too long'); }
  return { css: result, removed: [...new Set(removed)] };
}

// ---- checking a whole module ----
function dataUrl(buf) {
  if (buf.length > IMG_MAX) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'data:image/png;base64,' + buf.toString('base64');
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'data:image/jpeg;base64,' + buf.toString('base64');
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'data:image/webp;base64,' + buf.toString('base64');
  return null;                                                                                    // not a picture we accept (SVG is left out on purpose: it can carry scripts)
}
// manifest: what the file said. files: { 'assets/name.png': Buffer }. Returns { ok, module, assets (data addresses by name), errors, warnings }
function validate(m, files = {}) {
  const errors = [], warnings = [];
  if (!m || typeof m !== 'object') return { ok: false, errors: ['The module file is not valid.'] };
  const id = str(m.id, 40);
  if (!ID_RX.test(id)) errors.push('The id must be 2 to 39 letters, numbers or dashes, like "neon-night".');
  const out = { schema: 1, id, name: str(m.name, 40) || id, version: str(m.version, 20) || '1.0.0', author: str(m.author, 40), description: str(m.description, 200), tokens: {}, layout: {}, base: ['default', 'purple', 'discord', 'xmas', 'gta6'].includes(m.base) ? m.base : '' };
  const t = m.tokens && typeof m.tokens === 'object' ? m.tokens : {};
  for (const [k, vRaw] of Object.entries(t)) {
    const v = str(vRaw, 200);
    if (COLOR_TOKENS.includes(k)) { if (COLOR_RX.test(v)) out.tokens[k] = v; else warnings.push(k + ' is not a colour and was left out.'); }
    else if (FILL_TOKENS.includes(k)) { if (v === 'none' || COLOR_RX.test(v) || (GRAD_RX.test(v) && onlyColours(v))) out.tokens[k] = v; else warnings.push(k + ' is not a colour or gradient and was left out.'); }
    else if (SIZE_TOKENS.includes(k)) { const n = Number(String(v).replace('px', '')); if (isFinite(n)) out.tokens[k] = Math.min(40, Math.max(0, n)) + 'px'; }
    else if (k === '--font') { if (/^[A-Za-z0-9 ,'"-]{1,120}$/.test(v)) out.tokens[k] = v; else warnings.push('--font was left out.'); }
    else warnings.push(k + ' is not a setting a module can change.');
  }
  // what the editor needs to show its own controls again (the colours it made the rest from)
  if (m.editor && typeof m.editor === 'object') { out.editor = {}; for (const k of ['bg', 'text', 'accent', 'accent2', 'play']) if (COLOR_RX.test(str(m.editor[k], 40))) out.editor[k] = str(m.editor[k], 40); out.editor.radius = Math.round(num(m.editor.radius, 0, 40, 12)); out.editor.font = str(m.editor.font, 20); }
  // pictures
  const assets = {}, wanted = [];
  const ref = (p) => (typeof p === 'string' && /^assets\/[a-z0-9._-]{1,60}$/i.test(p) ? p : null);
  if (m.logo && !ref(m.logo)) warnings.push('The logo path must be in the assets folder.');
  if (m.background && m.background.image && !ref(m.background.image)) warnings.push('The background picture path must be in the assets folder.');
  for (const p of [ref(m.logo), m.background && ref(m.background.image)].filter(Boolean)) wanted.push(p);
  for (const p of Object.keys(files)) if (/^assets\/[a-z0-9._-]{1,60}$/i.test(p) && !wanted.includes(p)) wanted.push(p);
  for (const p of wanted.slice(0, ASSET_MAX)) {
    const buf = files[p]; if (!buf) { warnings.push(p + ' is missing.'); continue; }
    const d = dataUrl(buf); if (!d) { warnings.push(p + ' is not a PNG, JPEG or WebP picture under 1.5 MB.'); continue; }
    assets[p.slice(7)] = d;
  }
  if (wanted.length > ASSET_MAX) warnings.push('Only the first ' + ASSET_MAX + ' pictures are used.');
  if (ref(m.logo) && assets[m.logo.slice(7)]) out.logo = m.logo;
  if (m.background && m.background.image && ref(m.background.image) && assets[m.background.image.slice(7)]) out.background = { image: m.background.image, dim: num(m.background.dim, 0, 80, 30), blur: num(m.background.blur, 0, 24, 0) };
  // layout
  const L = m.layout && typeof m.layout === 'object' ? m.layout : {};
  const pick = (a, list) => [...new Set((Array.isArray(a) ? a : []).map(String))].filter((x) => list.includes(x));
  if (L.sidebar) out.layout.sidebar = { hide: pick(L.sidebar.hide, SIDEBAR), order: pick(L.sidebar.order, SIDEBAR) };
  if (L.home) out.layout.home = { hide: pick(L.home.hide, HOME) };
  if (L.library && L.library.coverSize != null) out.layout.library = { coverSize: Math.round(num(L.library.coverSize, 130, 260, 176)) };
  // advanced CSS
  let cssRemoved = [];
  if (m.css) { const s = sanitizeCss(m.css, assets, !!out.base); out.css = s.css; cssRemoved = s.removed; if (cssRemoved.length) warnings.push('Some CSS was removed: ' + cssRemoved.join(', ') + '.'); }
  return { ok: errors.length === 0, errors, warnings, module: out, assets, cssRemoved };
}

// the CSS the window applies for a module
function compile(v) {
  if (!v || !v.ok) return '';
  const m = v.module, rules = [], dec = Object.entries(m.tokens).filter(([k]) => !m.base || ['--r-xl', '--r-lg', '--r', '--r-sm', '--font'].includes(k)).map(([k, val]) => k + ':' + val + ';').join('');
  if (dec) rules.push(':root[data-module]{' + dec + '}');
  if (m.background) {
    const a = v.assets[m.background.image.slice(7)];
    rules.push(':root[data-module] body{background-image:linear-gradient(rgba(0,0,0,' + (m.background.dim / 100).toFixed(2) + '),rgba(0,0,0,' + (m.background.dim / 100).toFixed(2) + ')),url("' + a + '");background-size:cover;background-position:center;background-attachment:fixed}');
    if (m.background.blur) rules.push(':root[data-module] body::after{content:"";position:fixed;inset:0;pointer-events:none;backdrop-filter:blur(' + m.background.blur + 'px)}');
  }
  if (m.logo) rules.push(':root[data-module] img[src="/icon.png"],:root[data-module][data-theme] img[src="/icon.png"]{content:url("' + v.assets[m.logo.slice(7)] + '")}');
  if (m.css) rules.push(m.css);
  return rules.join('\n');
}

// ---- the modules on this PC ----
const root = () => { const d = path.join(store.userData, 'modules'); fs.mkdirSync(d, { recursive: true }); return d; };
const dirOf = (id) => path.join(root(), id);
function readFolder(id) {
  const d = dirOf(id); if (!ID_RX.test(id) || !fs.existsSync(path.join(d, 'module.json'))) return null;
  let m; try { m = JSON.parse(fs.readFileSync(path.join(d, 'module.json'), 'utf8')); } catch (e) { return null; }
  const files = {}; try { for (const f of fs.readdirSync(path.join(d, 'assets'))) files['assets/' + f] = fs.readFileSync(path.join(d, 'assets', f)); } catch (e) { }
  const v = validate(m, files); if (!v.ok) return null;
  return Object.assign(v, { source: m.source || null, files });
}
function save(manifest, files = {}, source = null) {
  const v = validate(manifest, files); if (!v.ok) return v;
  const d = dirOf(v.module.id); fs.mkdirSync(path.join(d, 'assets'), { recursive: true });
  const keep = new Set(Object.keys(v.assets).map((n) => n));
  try { for (const f of fs.readdirSync(path.join(d, 'assets'))) if (!keep.has(f)) fs.unlinkSync(path.join(d, 'assets', f)); } catch (e) { }
  for (const [p, buf] of Object.entries(files)) if (keep.has(p.slice(7))) fs.writeFileSync(path.join(d, p), buf);
  const written = Object.assign({}, v.module, source ? { source } : {});
  if (manifest.css && v.module.css !== undefined) written.css = manifest.css;                   // the author's CSS is kept as written; it is cleaned again every time it is used
  fs.writeFileSync(path.join(d, 'module.json'), JSON.stringify(written, null, 2));
  return v;
}
const summary = (v, active) => ({ id: v.module.id, name: v.module.name, version: v.module.version, author: v.module.author, description: v.module.description, tokens: v.module.tokens, base: v.module.base, hasCss: !!v.module.css, hasLogo: !!v.module.logo, hasBackground: !!v.module.background, layout: v.module.layout, source: v.source || null, active: active === v.module.id, warnings: v.warnings });
function list() {
  const act = store.get('module.active', null), out = [];
  try { for (const id of fs.readdirSync(root())) { const v = readFolder(id); if (v) out.push(summary(v, act)); } } catch (e) { }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
const enabled = () => store.get('pref.modulesOn', true) !== false && process.env.SL_NO_MODULES !== '1';
function active() {
  if (!enabled()) return null;
  const id = store.get('module.active', null); if (!id) return null;
  const v = readFolder(id); if (!v) return null;
  return { id, name: v.module.name, base: v.module.base, css: compile(v), layout: v.module.layout };
}
function setActive(id) { if (id && !readFolder(id)) return { ok: false, error: 'That module is not installed.' }; store.set('module.active', id || null); return { ok: true, active: active() }; }
function remove(id) { if (!ID_RX.test(id)) return { ok: false }; fs.rmSync(dirOf(id), { recursive: true, force: true }); if (store.get('module.active', null) === id) store.set('module.active', null); return { ok: true }; }
function preview(manifest, files) { const v = validate(manifest, files); return { ok: v.ok, errors: v.errors, warnings: v.warnings, css: compile(v), layout: v.module && v.module.layout, base: v.module && v.module.base }; }

// ---- sharing: a .slmod file is the module and its pictures in one JSON file ----
function pack(id) {
  const v = readFolder(id); if (!v) return null;
  const m = JSON.parse(fs.readFileSync(path.join(dirOf(id), 'module.json'), 'utf8')); delete m.source;
  const a = {}; for (const [p, b] of Object.entries(v.files)) a[p] = b.toString('base64');
  return { slmod: 1, module: m, assets: a };
}
function unpack(obj) {
  if (!obj || obj.slmod !== 1 || !obj.module) return { ok: false, errors: ['That is not a SteamLite module file.'] };
  const files = {}; for (const [p, b] of Object.entries(obj.assets || {})) { if (/^assets\/[a-z0-9._-]{1,60}$/i.test(p) && typeof b === 'string' && b.length < IMG_MAX * 1.4) files[p] = Buffer.from(b, 'base64'); }
  return { manifest: obj.module, files };
}
function importText(text) {
  let obj; try { obj = JSON.parse(String(text).slice(0, 8 * 1024 * 1024)); } catch (e) { return { ok: false, errors: ['That file could not be read.'] }; }
  const u = unpack(obj); if (u.ok === false) return u;
  return save(u.manifest, u.files);
}
function exportFile(id) {
  const p = pack(id); if (!p) return { ok: false, error: 'That module is not installed.' };
  const dir = path.join(require('os').homedir(), 'Downloads'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, id + '.slmod'); fs.writeFileSync(file, JSON.stringify(p, null, 1)); return { ok: true, file };
}

// ---- GitHub: the gallery and installing from a repository ----
const HOSTS = ['raw.githubusercontent.com', 'api.github.com', 'gist.githubusercontent.com'];
function get(url, bin) {
  return new Promise((resolve, reject) => {
    let u; try { u = new URL(url); } catch (e) { return reject(new Error('Bad address')); }
    if (u.protocol !== 'https:' || !HOSTS.includes(u.hostname)) return reject(new Error('Only GitHub addresses are allowed.'));
    const req = https.get(u, { headers: { 'User-Agent': 'SteamLite', Accept: '*/*' }, timeout: 9000 }, (res) => {
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('GitHub answered ' + res.statusCode)); }
      const chunks = []; let n = 0;
      res.on('data', (c) => { n += c.length; if (n > 4 * 1024 * 1024) { req.destroy(); reject(new Error('Too large')); } else chunks.push(c); });
      res.on('end', () => resolve(bin ? Buffer.concat(chunks) : Buffer.concat(chunks).toString('utf8')));
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Timed out')); }); req.on('error', reject);
  });
}
const readLocal = (u) => (process.env.SL_MODULES_DIR && /^local:/.test(u) ? fs.readFileSync(path.join(process.env.SL_MODULES_DIR, u.slice(6))) : null);       // (tests: a folder on this PC stands in for GitHub)
const fetchAny = async (url, bin) => { if (global.__slModulesGet) return global.__slModulesGet(url, bin); const l = readLocal(url); return l ? (bin ? l : l.toString('utf8')) : get(url, bin); };
const GALLERY = 'https://raw.githubusercontent.com/imnotfisy/SteamLite/main/modules/';
async function gallery() {
  const base = process.env.SL_MODULES_DIR ? 'local:' : GALLERY;
  try { const d = JSON.parse(await fetchAny(base + 'index.json')); return { ok: true, modules: (d.modules || []).filter((x) => ID_RX.test(x.id)).slice(0, 200).map((x) => ({ id: x.id, name: str(x.name, 40), author: str(x.author, 40), version: str(x.version, 20), description: str(x.description, 200), tokens: x.tokens && typeof x.tokens === 'object' ? x.tokens : {}, tags: (x.tags || []).slice(0, 6).map((t) => str(t, 20)) })) }; }
  catch (e) { return { ok: false, error: 'The gallery could not be loaded. Check your connection.' }; }
}
async function fetchModule(prefix, ref) {                                                      // module.json and its pictures, from a folder or a repository at one commit
  const j = JSON.parse(await fetchAny(prefix + (ref.manifest || 'module.json'))), files = {};
  const names = [j.logo, j.background && j.background.image].filter((p) => typeof p === 'string' && /^assets\/[a-z0-9._-]{1,60}$/i.test(p));
  for (const p of new Set(names)) { try { files[p] = await fetchAny(prefix + p, true); } catch (e) { } }
  return { manifest: j, files };
}
async function installFromGallery(id) {
  if (!ID_RX.test(id)) return { ok: false, errors: ['Unknown module.'] };
  try { const { manifest, files } = await fetchModule((process.env.SL_MODULES_DIR ? 'local:' : GALLERY) + id + '/', {}); if (manifest.id !== id) return { ok: false, errors: ['The module does not match its name in the gallery.'] }; return save(manifest, files, { gallery: true }); }
  catch (e) { return { ok: false, errors: ['Could not download it: ' + e.message] }; }
}
function parseRepo(s) {
  const m = String(s || '').trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, '').match(/^([A-Za-z0-9_.-]{1,39})\/([A-Za-z0-9_.-]{1,100})$/);
  return m ? { owner: m[1], repo: m[2] } : null;
}
async function installFromRepo(input) {
  if (parseGist(input)) return installFromGist(input);
  const r = parseRepo(input); if (!r) return { ok: false, errors: ['Type a GitHub repository like owner/name, or the link to a Gist.'] };
  try {
    const head = JSON.parse(await fetchAny(`https://api.github.com/repos/${r.owner}/${r.repo}/commits/HEAD`)), sha = String(head.sha || '').slice(0, 40);
    if (!/^[a-f0-9]{40}$/.test(sha)) return { ok: false, errors: ['Could not find that repository.'] };
    const { manifest, files } = await fetchModule(`https://raw.githubusercontent.com/${r.owner}/${r.repo}/${sha}/`, { manifest: 'steamlite-module.json' });
    return save(manifest, files, { repo: r.owner + '/' + r.repo, sha });
  } catch (e) { return { ok: false, errors: ['Could not install it: ' + e.message + '. The repository needs a steamlite-module.json at its top level.'] }; }
}
// ---- Gists: published from the app, installed by link ----
function parseGist(input) {
  const m = String(input || '').trim().match(/^(?:https:\/\/gist\.github\.com\/(?:[A-Za-z0-9_-]{1,39}\/)?)?([a-f0-9]{20,40})\/?$/);
  return m ? m[1] : null;
}
async function installFromGist(input) {
  const id = parseGist(input); if (!id) return { ok: false, errors: ['That is not a Gist link.'] };
  try {
    const head = JSON.parse(await fetchAny('https://api.github.com/gists/' + id)), rev = String(((head.history || [])[0] || {}).version || '');
    const g = /^[a-f0-9]{40}$/.test(rev) ? JSON.parse(await fetchAny('https://api.github.com/gists/' + id + '/' + rev)) : head;       // the exact revision, so what you install is what you saw
    const byName = g.files || {}, file = async (n) => { const x = byName[n]; if (!x || !/^https:\/\/gist\.githubusercontent\.com\//.test(x.raw_url || '')) return null; return fetchAny(x.raw_url); };
    const mj = await file('steamlite-module.json'); if (!mj) return { ok: false, errors: ['That Gist has no steamlite-module.json.'] };
    const manifest = JSON.parse(mj), files = {};
    for (const n of Object.keys(byName)) { const m = n.match(/^asset-([a-z0-9._-]{1,60})\.b64$/i); if (m && Object.keys(files).length < ASSET_MAX) { const t = await file(n); if (t) files['assets/' + m[1]] = Buffer.from(String(t).replace(/\s+/g, ''), 'base64'); } }
    return save(manifest, files, { gist: id, rev });
  } catch (e) { return { ok: false, errors: ['Could not install it: ' + e.message] }; }
}
// publishing: the module and its pictures become one public Gist (pictures as text, because a Gist only holds text)
async function publish(id) {
  const m = readFolder(id); if (!m) return { ok: false, error: 'That module is not installed.' };
  const p = pack(id), files = { 'steamlite-module.json': { content: JSON.stringify(p.module, null, 2) } };
  for (const [path2, b] of Object.entries(p.assets)) files['asset-' + path2.slice(7) + '.b64'] = { content: b };
  files['README.md'] = { content: '# ' + m.module.name + '\n\nA module for [SteamLite](https://github.com/imnotfisy/SteamLite). In SteamLite, open Customise, then Install from GitHub, and paste the link to this Gist.\n\n' + (m.module.description || '') + '\n' };
  const gh = require('./github'), pub = store.get('publishedGists', {}) || {};
  const r = await gh.createOrUpdateGist(files, 'SteamLite module: ' + m.module.name, pub[id] || null);
  if (r.ok) { pub[id] = r.id; store.set('publishedGists', pub); }
  return r;
}
async function updates() {                                                                    // modules installed from a repository: has it changed?
  const out = [];
  for (const m of list()) {
    if (m.source && m.source.gist) {
      try { const h = JSON.parse(await fetchAny('https://api.github.com/gists/' + m.source.gist)), rev = String(((h.history || [])[0] || {}).version || ''); if (rev && rev !== m.source.rev) out.push(m.id); } catch (e) { }
      continue;
    }
    if (!m.source || !m.source.repo) continue;
    try { const [o, r] = m.source.repo.split('/'), h = JSON.parse(await fetchAny(`https://api.github.com/repos/${o}/${r}/commits/HEAD`)); if (h.sha && h.sha !== m.source.sha) out.push(m.id); } catch (e) { }
  }
  return out;
}
const submitUrl = (id, link) => {
  const v = readFolder(id); if (!v) return '';
  return 'https://github.com/imnotfisy/SteamLite/issues/new?labels=module&title=' + encodeURIComponent('Module: ' + v.module.name) + '&body=' + encodeURIComponent('Module id: ' + id + (link ? '\nLink: ' + link : '') + '\nBy: ' + (v.module.author || '') + '\n\nDrag the .slmod file here (the app saved it in your Downloads folder), or link the GitHub repository it is in.\n\nWhat it does:\n');
};

module.exports = { parseGist, installFromGist, publish, validate, compile, sanitizeCss, save, list, active, setActive, remove, preview, enabled, exportFile, importText, gallery, installFromGallery, installFromRepo, updates, submitUrl, parseRepo, readFolder, pack, SIDEBAR, HOME };
