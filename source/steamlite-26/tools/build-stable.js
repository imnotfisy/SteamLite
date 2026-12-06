// Builds only the stable kit (no beta): node tools/build-stable.js <version>   (write the notes at the top of CHANGELOG.md first)
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v || '')) { console.error('usage: node tools/build-stable.js 26.11.3'); process.exit(1); }
const run = (cmd, cwd) => { const r = spawnSync(cmd, { cwd: cwd || root, stdio: 'inherit', shell: true }); if (r.status !== 0) { console.error('FAILED:', cmd); process.exit(1); } };
for (const f of ['package.json', 'src-tauri/tauri.conf.json']) { const p = path.join(root, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/"version": "[^"]+"/, `"version": "${v}"`)); }
const c = path.join(root, 'src-tauri/Cargo.toml'); fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace(/^version = "[^"]+"/m, `version = "${v}"`));
fs.writeFileSync(path.join(root, 'core/package.json'), JSON.stringify({ name: 'steamlite-core', version: v, private: true, main: 'boot.js' }));
run('npx vite build', path.join(root, 'ui-src')); run('npx tauri build'); run('node tools/build-setup.js'); run('node tools/release-kit.js');
console.log('=== done ===');
