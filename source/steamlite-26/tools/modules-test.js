// Checks the module rules: what is accepted, what is removed, and the whole life of a module (save, use, share, install from a gallery).
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slmod-'));
process.env.SL_USERDATA = tmp; process.env.SL_MODULES_DIR = path.join(__dirname, '..', 'modules');
const mods = require('../core/modules'), store = require('../core/store');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
  // ---- the rules ----
  let v = mods.validate({ id: 'Bad Id!', name: 'x' }); assert.ok(!v.ok, 'a bad id is refused');
  v = mods.validate({ id: 'test-one', name: 'Test', tokens: { '--bg': '#101010', '--accent': 'red', '--nope': '1', '--r': '99', '--page': 'linear-gradient(180deg, #000, #333)', '--font': "Segoe UI, sans-serif" } });
  assert.ok(v.ok && v.module.tokens['--bg'] && v.module.tokens['--r'] === '40px' && v.module.tokens['--page'] && v.module.tokens['--font'], 'good settings are kept, sizes are limited');
  assert.ok(!v.module.tokens['--accent'] && !v.module.tokens['--nope'] && v.warnings.length === 2, 'a word that is not a colour, and unknown settings, are left out');
  v = mods.validate({ id: 'test-two', name: 'T', tokens: { '--bg': 'url(https://evil.example/x.png)', '--page': 'url(http://evil.example/a)' } }); assert.ok(!v.module.tokens['--bg'] && !v.module.tokens['--page'], 'addresses in colours are refused');
  v = mods.validate({ id: 'test-grad', name: 'T', tokens: { '--page': 'linear-gradient(red, url(//evil.example/x))', '--slab': 'linear-gradient(180deg, #111, #222)' } }); assert.ok(!v.module.tokens['--page'] && v.module.tokens['--slab'], 'a gradient cannot hide an address');
  v = mods.validate({ id: 'test-three', name: 'T', layout: { sidebar: { hide: ['news', 'settings', 'bogus'], order: ['stats', 'home'] }, home: { hide: ['hero', 'x'] }, library: { coverSize: 999 } } });
  assert.deepStrictEqual(v.module.layout.sidebar.hide, ['news'], 'Settings can never be hidden'); assert.strictEqual(v.module.layout.library.coverSize, 260); assert.deepStrictEqual(v.module.layout.home.hide, ['hero']);

  // ---- pictures ----
  v = mods.validate({ id: 'pics', name: 'P', logo: 'assets/logo.png', background: { image: 'assets/bg.svg' } }, { 'assets/logo.png': PNG, 'assets/bg.svg': Buffer.from('<svg onload="alert(1)"/>') });
  assert.ok(v.module.logo && !v.module.background, 'a PNG is accepted, an SVG is not'); assert.ok(v.warnings.some((w) => /bg\.svg/.test(w)));
  assert.ok(!mods.validate({ id: 'pics', name: 'P', logo: 'assets/logo.png' }, { 'assets/logo.png': Buffer.from('MZ not a picture') }).module.logo, 'a file that is not a picture is refused');

  // ---- CSS ----
  const bad = `@import url(https://evil.example/x.css);
    @font-face { font-family: x; src: url(https://evil.example/f.woff); }
    .a { background: url(https://evil.example/t.gif); color: red; }
    .b { position: fixed; top: 0; width: 100vw; height: 100vh; }
    .c::after { content: "Enter your password"; }
    .d { width: expression(alert(1)); behavior: url(x.htc); color: blue; }
    .e { background: image-set("x.png" 1x); }
    .f { color: green; }
    @media (max-width: 600px) { .g { color: purple; position: sticky; } }
    .h { -moz-binding: url(x); margin: 4px; }
    .i { background: url(\\68ttp://x); }
    .j { background: u\\72l(http://x); }
    .m { background: u\rl(http://x); }
    .k { z-index: 99999; color: teal; }
    .l { background: u/**/rl(http://x); }`;
  const s = mods.sanitizeCss(bad, {});
  for (const evil of ['evil.example', '@import', 'font-face', 'fixed', 'sticky', 'Enter your password', 'z-index', 'expression', 'behavior', 'image-set', 'binding', 'url(']) assert.ok(!s.css.includes(evil), 'removed: ' + evil + ' -> ' + s.css);
  assert.ok(s.css.includes('color:red') && s.css.includes('color:green') && s.css.includes('color:blue') && s.css.includes('@media') && s.css.includes('color:purple') && s.css.includes('margin:4px'), 'the harmless parts stay');
  assert.ok(s.removed.length >= 6, 'it says what it removed: ' + s.removed.join('; '));
  const withAsset = mods.sanitizeCss('.x { background: asset(bg.png); } .y { background: asset(nope.png); }', { 'bg.png': 'data:image/png;base64,AAAA' });
  assert.ok(withAsset.css.includes('url("data:image/png;base64,AAAA")') && withAsset.css.includes('background:none'), 'asset() becomes the module picture, or nothing');
  { const t = mods.sanitizeCss('.x { color: red; background: #000; border-radius: 8px; border: 1px solid red; box-shadow: 0 0 4px red; filter: hue-rotate(90deg); padding: 4px; text-decoration: underline; outline-color: red; }', {}, true).css; assert.ok(/border-radius:8px/.test(t) && /padding:4px/.test(t) && !/color|background|box-shadow|filter|border:|text-decoration/.test(t.replace('border-radius', '')), 'with a theme included, CSS cannot set colours: ' + t); assert.ok(/color:red/.test(mods.sanitizeCss('.x{color:red}', {}, false).css)); }
  assert.ok(mods.sanitizeCss('a{b:c}'.repeat(30000)).css.length <= 60 * 1024 + 10, 'very long CSS is cut');
  console.log('rules ok');

  // ---- saving, using, sharing ----
  const man = { id: 'my-look', name: 'My Look', author: 'me', tokens: { '--bg': '#112233', '--accent': '#ff8800' }, logo: 'assets/logo.png', css: '.btn { letter-spacing: .02em; }', layout: { home: { hide: ['news'] } } };
  const saved = mods.save(man, { 'assets/logo.png': PNG }); assert.ok(saved.ok);
  assert.strictEqual(mods.list().length, 1); assert.ok(mods.list()[0].hasLogo && mods.list()[0].hasCss);
  assert.strictEqual(mods.active(), null, 'nothing is active until you choose');
  assert.ok(mods.setActive('my-look').ok); const act = mods.active();
  assert.ok(act.css.includes('--bg:#112233') && act.css.includes('letter-spacing') && act.css.includes('img[src="/icon.png"]') && act.css.includes('data:image/png'), 'the active module becomes CSS');
  assert.deepStrictEqual(act.layout.home.hide, ['news']);
  store.set('pref.modulesOn', false); assert.strictEqual(mods.active(), null, 'switching modules off turns them all off at once'); store.set('pref.modulesOn', true);
  const file = mods.exportFile('my-look'); assert.ok(file.ok && fs.existsSync(file.file));
  const packed = mods.pack('my-look'); assert.ok(packed.slmod === 1 && packed.assets['assets/logo.png']);
  mods.remove('my-look'); assert.strictEqual(mods.list().length, 0); assert.strictEqual(mods.active(), null, 'removing the active module switches it off');
  const again = mods.importText(fs.readFileSync(file.file, 'utf8')); assert.ok(again.ok && mods.list()[0].id === 'my-look', 'a shared file installs again');
  assert.ok(!mods.importText('{"slmod":1,"module":{"id":"../../evil","name":"x"}}').ok && !mods.importText('not json').ok, 'bad files are refused');
  fs.unlinkSync(file.file);
  const pv = mods.preview({ id: 'draft', name: 'D', tokens: { '--glow': '#00ff00' } }, {}); assert.ok(pv.ok && pv.css.includes('--glow:#00ff00'), 'a draft can be previewed before it is saved');
  console.log('life of a module ok');

  // ---- the gallery and repositories ----
  assert.deepStrictEqual(mods.parseRepo('https://github.com/someone/my-module'), { owner: 'someone', repo: 'my-module' }); assert.ok(!mods.parseRepo('../../etc/passwd') && !mods.parseRepo('http://evil.example/a/b'));
  const g = await mods.gallery(); assert.ok(g.ok && g.modules.length >= 4, 'the gallery lists the modules'); assert.ok(g.modules.find((m) => m.id === 'neon-night'));
  const ins = await mods.installFromGallery('neon-night'); assert.ok(ins.ok && mods.list().some((m) => m.id === 'neon-night'), 'a gallery module installs');
  assert.ok(mods.compile(mods.readFolder('neon-night')).includes('--accent:#ff2bd6'));
  assert.ok(!(await mods.installFromGallery('../x')).ok, 'a bad gallery id is refused');
  const sub = mods.submitUrl('neon-night'); assert.ok(sub.startsWith('https://github.com/imnotfisy/SteamLite/issues/new') && sub.includes('Neon%20Night'));
  console.log('gallery ok:', g.modules.map((m) => m.id).join(', '));
})().catch((e) => { console.error('FAILED', e.stack || e.message); process.exitCode = 1; }).finally(() => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } });
