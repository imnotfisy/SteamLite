// Builds only the beta kit from the current code, then puts the project back on the stable settings: node tools/build-beta.js 26.12.0
// (the notes are the top section of CHANGELOG.md)
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v || '')) { console.error('usage: node tools/build-beta.js 26.12.0'); process.exit(1); }
const run = (cmd, cwd) => { const r = spawnSync(cmd, { cwd: cwd || root, stdio: 'inherit', shell: true }); if (r.status !== 0) { console.error('FAILED:', cmd); process.exit(1); } };
const setVersion = (ver, beta) => {
  for (const f of ['package.json', 'src-tauri/tauri.conf.json']) { const p = path.join(root, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/"version": "[^"]+"/, `"version": "${ver}"`)); }
  const c = path.join(root, 'src-tauri/Cargo.toml'); fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace(/^version = "[^"]+"/m, `version = "${ver}"`));
  fs.writeFileSync(path.join(root, 'core/package.json'), JSON.stringify(Object.assign({ name: 'steamlite-core', version: ver, private: true, main: 'boot.js' }, beta ? { channel: 'beta' } : {})));
};
const prev = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
setVersion(v, true);
run('npx vite build', path.join(root, 'ui-src')); run('npx tauri build'); run('node tools/build-setup.js'); run('node tools/release-kit.js');
setVersion(prev, false);
console.log('=== done (beta kit built; project is back on ' + prev + ' stable) ===');
