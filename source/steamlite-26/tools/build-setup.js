// Builds the modern Setup window (setup/) around the installer made by `npx tauri build`.
// Run:  npx tauri build   then   node tools/build-setup.js   then   node tools/release-kit.js
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const pkgVer = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const channel = JSON.parse(fs.readFileSync(path.join(root, 'core', 'package.json'), 'utf8')).channel;
const payload = path.join(root, 'src-tauri', 'target', 'release', 'bundle', 'nsis', `SteamLite_${JSON.parse(fs.readFileSync(path.join(root, 'src-tauri', 'tauri.conf.json'), 'utf8')).version}_x64-setup.exe`);
if (!fs.existsSync(payload)) { console.error('Build the installer first (npx tauri build):', payload); process.exit(1); }
const size = (p) => { const s = fs.statSync(p); return s.isDirectory() ? fs.readdirSync(p).reduce((n, f) => n + size(path.join(p, f)), 0) : s.size; };
const rel = path.join(root, 'src-tauri', 'target', 'release');
const expected = size(path.join(rel, 'SteamLite.exe')) + size(path.join(root, 'src-tauri', 'bin')) + size(path.join(root, 'core')) + 1500000;
const label = pkgVer.replace(/\.0$/, '') + (channel === 'beta' ? '.beta' : '');
console.log('payload', payload, '\nexpected installed size', expected, 'label', label);
const r = spawnSync('cargo', ['build', '--release'], { cwd: path.join(root, 'setup'), stdio: 'inherit', shell: true, env: { ...process.env, SETUP_PAYLOAD: payload, SETUP_EXPECTED: String(expected), SETUP_LABEL: label } });
if (r.status !== 0) process.exit(r.status);
console.log('setup ready:', path.join(root, 'setup', 'target', 'release', 'steamlite-setup.exe'));
