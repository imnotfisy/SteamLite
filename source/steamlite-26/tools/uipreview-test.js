// Checks the 27.1 preview download: a good one is kept and loads, a changed file is refused, and a failure turns the preview off.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slpv-')); process.env.SL_USERDATA = tmp;
const src = path.join(tmp, 'offer'); fs.mkdirSync(src); process.env.SL_UIPREVIEW_DIR = src;
const pv = require('../core/uipreview'), store = require('../core/store');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const js = Buffer.from('export function start(t){ t.textContent = "preview"; }'), css = Buffer.from('body{}');
const manifest = (extra) => fs.writeFileSync(path.join(src, 'manifest.json'), JSON.stringify(Object.assign({ version: '27.1-test', size: js.length + css.length, files: [{ name: 'preview.js', sha256: sha(js) }, { name: 'preview.css', sha256: sha(css) }] }, extra)));
(async () => {
  assert.deepStrictEqual(pv.status().installed, null); assert.strictEqual(pv.load(), null);
  assert.ok(!(await pv.available()).ok, 'nothing on offer yet'); assert.ok(!(await pv.download()).ok);
  fs.writeFileSync(path.join(src, 'preview.js'), js); fs.writeFileSync(path.join(src, 'preview.css'), css); manifest();
  const a = await pv.available(); assert.ok(a.ok && a.version === '27.1-test');
  assert.ok(!pv.set(true).ok, 'cannot switch on before it is downloaded');
  const d = await pv.download(); assert.ok(d.ok, JSON.stringify(d)); assert.strictEqual(pv.status().installed.version, '27.1-test'); assert.strictEqual(pv.status().enabled, false);
  assert.strictEqual(pv.load(), null, 'off until it is switched on');
  assert.ok(pv.set(true).ok); const l = pv.load(); assert.ok(l && l.js.includes('start') && l.css === 'body{}');
  // a file that does not match its checksum is thrown away, and the good copy stays
  fs.writeFileSync(path.join(src, 'preview.js'), 'export function start(){ evil() }'); const bad = await pv.download(); assert.ok(!bad.ok && /checksum/.test(bad.error)); assert.ok(pv.load().js.includes('preview'), 'the old copy is kept');
  // a name that is not allowed
  fs.writeFileSync(path.join(src, 'preview.js'), js); manifest({ files: [{ name: 'preview.js', sha256: sha(js) }, { name: '../x.js', sha256: sha(js) }] }); assert.ok(!(await pv.download()).ok);
  pv.failed('boom'); assert.strictEqual(pv.load(), null, 'a failed start turns it off'); assert.strictEqual(store.get('uiPreviewError'), 'boom');
  pv.remove(); assert.strictEqual(pv.status().installed, null);
  console.log('uipreview ok');
})().catch((e) => { console.error('FAILED', e.stack || e.message); process.exitCode = 1; }).finally(() => fs.rmSync(tmp, { recursive: true, force: true }));
