// Builds the stable kit, then the beta kit from the same code, then puts the project back on the stable version.
// Set STABLE and BETA below, write the stable notes at the top of CHANGELOG.md and the beta notes in tools/beta-notes.md, then run: node tools/build-both.js
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const STABLE = '26.11.2', BETA = '26.11.8';
const run = (cmd, cwd) => { const r = spawnSync(cmd, { cwd: cwd || root, stdio: 'inherit', shell: true }); if (r.status !== 0) { console.error('FAILED:', cmd); process.exit(1); } };
const setVersion = (v, beta) => {
  for (const f of ['package.json', 'src-tauri/tauri.conf.json']) { const p = path.join(root, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/"version": "[^"]+"/, `"version": "${v}"`)); }
  const c = path.join(root, 'src-tauri/Cargo.toml'); fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace(/^version = "[^"]+"/m, `version = "${v}"`));
  fs.writeFileSync(path.join(root, 'core/package.json'), JSON.stringify(Object.assign({ name: 'steamlite-core', version: v, private: true, main: 'boot.js' }, beta ? { channel: 'beta' } : {})));
};
const build = () => { run('npx vite build', path.join(root, 'ui-src')); run('npx tauri build'); run('node tools/build-setup.js'); run('node tools/release-kit.js'); };
const log = path.join(root, 'CHANGELOG.md'); const original = fs.readFileSync(log, 'utf8');
const NL = String.fromCharCode(10);

console.log('=== stable ' + STABLE + ' ==='); setVersion(STABLE, false); build();

console.log('=== beta ' + BETA + ' ===');
const betaNotes = fs.readFileSync(path.join(root, 'tools/beta-notes.md'), 'utf8');
fs.writeFileSync(log, betaNotes + NL + original); setVersion(BETA, true); build();

// keep the beta notes in the history: right after the top (stable) section
const stableEnd = original.indexOf(NL + '# ', 5);
fs.writeFileSync(log, original.slice(0, stableEnd) + NL + betaNotes + original.slice(stableEnd));
setVersion(STABLE, false);
console.log('=== done ===');
