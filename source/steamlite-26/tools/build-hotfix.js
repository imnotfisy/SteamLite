// Builds a stable hotfix with a 4-part number: node tools/build-hotfix.js 26.11.4.1
// Windows and Cargo only take 3 parts, so the shell keeps the base version (26.11.4); the 4-part number is in package.json and core/package.json.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), v = process.argv[2];
if (!/^\d+\.\d+\.\d+\.\d+$/.test(v || '')) { console.error('usage: node tools/build-hotfix.js 26.11.4.1'); process.exit(1); }
const base = v.split('.').slice(0, 3).join('.');
const run = (cmd, cwd) => { const r = spawnSync(cmd, { cwd: cwd || root, stdio: 'inherit', shell: true }); if (r.status !== 0) { console.error('FAILED:', cmd); process.exit(1); } };
const pj = path.join(root, 'package.json'); fs.writeFileSync(pj, fs.readFileSync(pj, 'utf8').replace(/"version": "[^"]+"/, `"version": "${v}"`));
for (const f of ['src-tauri/tauri.conf.json']) { const p = path.join(root, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/"version": "[^"]+"/, `"version": "${base}"`)); }
const c = path.join(root, 'src-tauri/Cargo.toml'); fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace(/^version = "[^"]+"/m, `version = "${base}"`));
fs.writeFileSync(path.join(root, 'core/package.json'), JSON.stringify({ name: 'steamlite-core', version: v, private: true, main: 'boot.js' }));
run('npx vite build', path.join(root, 'ui-src')); run('npx tauri build'); run('node tools/build-setup.js'); run('node tools/release-kit.js');
console.log('=== done ===');
