// The gallery: modules/<id>/module.json (and assets/) in the SteamLite repository, and modules/index.json that lists them.
//   node tools/modules.js build      checks every module in modules/ with the same rules the app uses, and writes modules/index.json
//   node tools/modules.js check <folder>     checks one module folder (for people who are making one)
const fs = require('fs'), path = require('path');
const mods = require('../core/modules');
const root = path.join(__dirname, '..', 'modules');

function load(dir) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'module.json'), 'utf8')), files = {};
  try { for (const f of fs.readdirSync(path.join(dir, 'assets'))) files['assets/' + f] = fs.readFileSync(path.join(dir, 'assets', f)); } catch (e) { }
  return { m, v: mods.validate(m, files) };
}
const [cmd, arg] = process.argv.slice(2);
if (cmd === 'check') {
  const { v } = load(path.resolve(arg || '.'));
  console.log(v.ok ? 'OK: ' + v.module.name : 'NOT OK'); v.errors.forEach((e) => console.log('  error:', e)); v.warnings.forEach((w) => console.log('  warning:', w)); process.exit(v.ok ? 0 : 1);
} else if (cmd === 'build') {
  const list = []; let bad = 0;
  for (const id of fs.readdirSync(root)) {
    const dir = path.join(root, id); if (!fs.existsSync(path.join(dir, 'module.json'))) continue;
    const { m, v } = load(dir);
    if (!v.ok || m.id !== id) { console.log('SKIPPED', id, v.errors.join(' ') || 'the id does not match the folder'); bad++; continue; }
    v.warnings.forEach((w) => console.log('warning', id + ':', w));
    list.push({ id, name: v.module.name, author: v.module.author, version: v.module.version, description: v.module.description, tags: [v.module.css ? 'css' : null, v.module.layout.sidebar || v.module.layout.home ? 'layout' : null, Object.keys(v.module.tokens).length ? 'theme' : null].filter(Boolean), tokens: pick(v.module.tokens) });
  }
  fs.writeFileSync(path.join(root, 'index.json'), JSON.stringify({ updated: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), modules: list }, null, 1));
  console.log('wrote modules/index.json with', list.length, 'modules' + (bad ? ' (' + bad + ' skipped)' : ''));
} else console.log('usage: node tools/modules.js build | check <folder>');
function pick(t) { const keys = ['--bg', '--bg-raise', '--page', '--rail', '--slab', '--accent', '--play']; return Object.fromEntries(keys.filter((k) => t[k]).map((k) => [k, t[k]])); }     // the colours the gallery card is drawn with
