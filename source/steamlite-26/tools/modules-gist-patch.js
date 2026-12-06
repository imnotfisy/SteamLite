// One-off: modules can be published to a GitHub Gist from the app, and installed from a Gist.
const fs = require('fs');
const f = __dirname + '/../core/modules.js';
let s = fs.readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 80)); s = s.replace(a, b); };

rep("const HOSTS = ['raw.githubusercontent.com', 'api.github.com'];", "const HOSTS = ['raw.githubusercontent.com', 'api.github.com', 'gist.githubusercontent.com'];");
rep("async function updates() {", `// ---- Gists: published from the app, installed by link ----
function parseGist(input) {
  const m = String(input || '').trim().match(/^(?:https:\\/\\/gist\\.github\\.com\\/(?:[A-Za-z0-9_-]{1,39}\\/)?)?([a-f0-9]{20,40})\\/?$/);
  return m ? m[1] : null;
}
async function installFromGist(input) {
  const id = parseGist(input); if (!id) return { ok: false, errors: ['That is not a Gist link.'] };
  try {
    const head = JSON.parse(await fetchAny('https://api.github.com/gists/' + id)), rev = String(((head.history || [])[0] || {}).version || '');
    const g = /^[a-f0-9]{40}$/.test(rev) ? JSON.parse(await fetchAny('https://api.github.com/gists/' + id + '/' + rev)) : head;       // the exact revision, so what you install is what you saw
    const byName = g.files || {}, file = async (n) => { const x = byName[n]; if (!x || !/^https:\\/\\/gist\\.githubusercontent\\.com\\//.test(x.raw_url || '')) return null; return fetchAny(x.raw_url); };
    const mj = await file('steamlite-module.json'); if (!mj) return { ok: false, errors: ['That Gist has no steamlite-module.json.'] };
    const manifest = JSON.parse(mj), files = {};
    for (const n of Object.keys(byName)) { const m = n.match(/^asset-([a-z0-9._-]{1,60})\\.b64$/i); if (m && Object.keys(files).length < ASSET_MAX) { const t = await file(n); if (t) files['assets/' + m[1]] = Buffer.from(String(t).replace(/\\s+/g, ''), 'base64'); } }
    return save(manifest, files, { gist: id, rev });
  } catch (e) { return { ok: false, errors: ['Could not install it: ' + e.message] }; }
}
// publishing: the module and its pictures become one public Gist (pictures as text, because a Gist only holds text)
async function publish(id) {
  const m = readFolder(id); if (!m) return { ok: false, error: 'That module is not installed.' };
  const p = pack(id), files = { 'steamlite-module.json': { content: JSON.stringify(p.module, null, 2) } };
  for (const [path2, b] of Object.entries(p.assets)) files['asset-' + path2.slice(7) + '.b64'] = { content: b };
  files['README.md'] = { content: '# ' + m.module.name + '\\n\\nA module for [SteamLite](https://github.com/imnotfisy/SteamLite). In SteamLite, open Customise, then Install from GitHub, and paste the link to this Gist.\\n\\n' + (m.module.description || '') + '\\n' };
  const gh = require('./github'), pub = store.get('publishedGists', {}) || {};
  const r = await gh.createOrUpdateGist(files, 'SteamLite module: ' + m.module.name, pub[id] || null);
  if (r.ok) { pub[id] = r.id; store.set('publishedGists', pub); }
  return r;
}
async function updates() {`);
rep("    if (!m.source || !m.source.repo) continue;", `    if (m.source && m.source.gist) {
      try { const h = JSON.parse(await fetchAny('https://api.github.com/gists/' + m.source.gist)), rev = String(((h.history || [])[0] || {}).version || ''); if (rev && rev !== m.source.rev) out.push(m.id); } catch (e) { }
      continue;
    }
    if (!m.source || !m.source.repo) continue;`);
rep("async function installFromRepo(input) {\n  const r = parseRepo(input);", "async function installFromRepo(input) {\n  if (parseGist(input)) return installFromGist(input);\n  const r = parseRepo(input);");
rep("errors: ['Type a GitHub repository like owner/name.']", "errors: ['Type a GitHub repository like owner/name, or the link to a Gist.']");
rep("const submitUrl = (id) => {", "const submitUrl = (id, link) => {");
rep("'Module id: ' + id + '\\nBy: '", "'Module id: ' + id + (link ? '\\nLink: ' + link : '') + '\\nBy: '");
rep("module.exports = { validate,", "module.exports = { parseGist, installFromGist, publish, validate,");
fs.writeFileSync(f, s);

// the core handlers
const m = __dirname + '/../core/main.js';
let t = fs.readFileSync(m, 'utf8');
const r2 = (a, b) => { if (!t.includes(a)) throw new Error('main missing: ' + a.slice(0, 80)); t = t.replace(a, b); };
r2("on('modules:updates',", `const ghub = require('./github');
on('github:status', () => ghub.status());
on('github:start', () => ghub.start());
on('github:poll', () => ghub.poll());
on('github:cancel', () => ghub.cancel());
on('github:signOut', () => ghub.signOut());
on('modules:publish', (id) => modules.publish(String(id)));
on('modules:updates',`);
r2("on('modules:submit', async (id) => { const r = modules.exportFile(String(id)), url = modules.submitUrl(String(id));", "on('modules:submit', async (id, link) => { const r = modules.exportFile(String(id)), url = modules.submitUrl(String(id), /^https:\\/\\/gist\\.github\\.com\\//.test(String(link || '')) ? String(link) : '');");
fs.writeFileSync(m, t);
console.log('patched');
