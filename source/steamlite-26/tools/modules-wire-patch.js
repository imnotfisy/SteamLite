// One-off: connect core/modules.js to the core's request handlers and the boot answer.
const fs = require('fs');
const f = __dirname + '/../core/main.js';
let s = fs.readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 80)); s = s.replace(a, b); };
rep("const stats = require('./stats'), online = require('./online');", "const stats = require('./stats'), online = require('./online'), modules = require('./modules');");
rep("smartLibrary: false, snow: true };", "smartLibrary: false, snow: true, modulesOn: true };");
rep("  ui: store.get('ui', {})\n}));", "  ui: store.get('ui', {}),\n  module: modules.active()\n}));");
rep("on('presence:page',", `// ---- customisation modules ----
const b64 = (files) => Object.fromEntries(Object.entries(files || {}).filter(([p, v]) => /^assets\\/[a-z0-9._-]{1,60}$/i.test(p) && typeof v === 'string' && v.length < 2200000).map(([p, v]) => [p, Buffer.from(v, 'base64')]));
on('modules:list', () => ({ modules: modules.list(), on: modules.enabled() }));
on('modules:active', () => modules.active());
on('modules:setActive', (id) => modules.setActive(id ? String(id) : null));
on('modules:remove', (id) => modules.remove(String(id)));
on('modules:get', (id) => { const v = modules.readFolder(String(id)); if (!v) return null; return { manifest: JSON.parse(fs.readFileSync(path.join(store.userData, 'modules', String(id), 'module.json'), 'utf8')), assets: v.assets }; });
on('modules:preview', (p) => modules.preview(p && p.manifest, b64(p && p.files)));
on('modules:save', (p) => { const v = modules.save(p && p.manifest, b64(p && p.files)); return { ok: v.ok, errors: v.errors, warnings: v.warnings, id: v.module && v.module.id }; });
on('modules:gallery', () => modules.gallery());
on('modules:installGallery', async (id) => { const v = await modules.installFromGallery(String(id)); return { ok: v.ok, errors: v.errors, warnings: v.warnings, id: v.module && v.module.id }; });
on('modules:installRepo', async (r) => { const v = await modules.installFromRepo(String(r || '')); return { ok: v.ok, errors: v.errors, warnings: v.warnings, id: v.module && v.module.id }; });
on('modules:import', (text) => { const v = modules.importText(text); return { ok: v.ok, errors: v.errors, warnings: v.warnings, id: v.module && v.module.id }; });
on('modules:updates', () => modules.updates());
on('modules:share', async (id) => { const r = modules.exportFile(String(id)); if (!r.ok) return r; native('showItem', r.file).catch(() => { }); return { ok: true, file: r.file }; });
on('modules:submit', async (id) => { const r = modules.exportFile(String(id)), url = modules.submitUrl(String(id)); if (!r.ok || !url) return { ok: false }; native('openExternal', url).catch(() => { }); return { ok: true, file: r.file }; });
on('presence:page',`);
fs.writeFileSync(f, s);
console.log('wired');
