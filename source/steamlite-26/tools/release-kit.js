// Prepares a release folder that works with the SteamLite Updater and the in-app update check:
//   SteamLite.Setup.<version>.exe   (the updater and the in-app fallback look for exactly this name)
//   version-beta.json / version.json  ({version, downloadUrl, notes}; beta builds go to version-beta.json)
//   RELEASE-NOTES-<version>.md
// Usage: node tools/release-kit.js            (builds into ../release-kit-<version>)
// Nothing is uploaded: publishing stays a separate, deliberate step.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const pkgVer = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version, channel = JSON.parse(fs.readFileSync(path.join(root, 'core', 'package.json'), 'utf8')).channel, ver = pkgVer + (channel === 'beta' ? '-beta' : '');
const built = path.join(root, 'src-tauri', 'target', 'release', 'bundle', 'nsis', `SteamLite_${JSON.parse(fs.readFileSync(path.join(root, 'src-tauri', 'tauri.conf.json'), 'utf8')).version}_x64-setup.exe`);
if (!fs.existsSync(built)) { console.error('Build the installer first (npx tauri build):', built); process.exit(1); }
const out = path.join(root, '..', 'release-kit-' + ver); fs.mkdirSync(out, { recursive: true });
const wrapped = path.join(root, 'setup', 'target', 'release', 'steamlite-setup.exe');   // the modern Setup window (node tools/build-setup.js), used when it was built after the installer
const useWrap = fs.existsSync(wrapped) && fs.statSync(wrapped).mtimeMs >= fs.statSync(built).mtimeMs;
const name = `SteamLite.Setup.${ver}.exe`; fs.copyFileSync(useWrap ? wrapped : built, path.join(out, name)); console.log(useWrap ? 'using the modern Setup window' : 'using the plain installer');
const beta = /beta/i.test(ver);
const notes = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n').split(/\n# /)[0].replace(/^# .*\n+/, '').trim();
const manifest = { version: ver, downloadUrl: `https://github.com/imnotfisy/SteamLite/releases/download/v${ver}/${name}`, notes };
fs.writeFileSync(path.join(out, beta ? 'version-beta.json' : 'version.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(path.join(out, `RELEASE-NOTES-${ver}.md`), `# SteamLite ${ver}\n\n${notes}\n`);
console.log('release kit ready:', out); console.log(fs.readdirSync(out).join('\n'));
