// Publishes SteamLite 26.12 to GitHub (imnotfisy/SteamLite). It is meant to be started by a scheduled task at 10:00 GMT on 28 November 2026.
//   node tools/publish-2612.js            publishes (it does nothing before 10:00 GMT, and nothing if the release already exists)
//   node tools/publish-2612.js --dry      checks everything and says what it would do, without uploading
// Order matters: the release and its installer first, version.json only after the installer is checked (that is what makes the update show up),
// then the preview, the Gallery, the documents and the news. Every step is logged in tools/publish-2612.log.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), kit = path.join(root, '..', 'release-kit-26.12.0');
const REPO = 'imnotfisy/SteamLite', TAG = 'v26.12.0', START = Date.UTC(2026, 10, 28, 10, 0, 0);
const DRY = process.argv.includes('--dry'), logFile = path.join(__dirname, 'publish-2612.log');
const GH = fs.existsSync('C:/Program Files/GitHub CLI/gh.exe') ? 'C:/Program Files/GitHub CLI/gh.exe' : 'gh';
const log = (m) => { const line = new Date().toISOString() + '  ' + m; console.log(line); try { fs.appendFileSync(logFile, line + '\n'); } catch (e) { } };
const gh = (args) => spawnSync(GH, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const die = (m) => { log('STOPPED: ' + m); process.exit(1); };

if (!DRY && Date.now() < START - 60000) die('it is before 10:00 GMT, so nothing was done');
const lock = path.join(__dirname, '.publish-2612.lock');
if (!DRY && fs.existsSync(lock)) die('another run already started (delete tools/.publish-2612.lock to run again)');

// ---- checks
const need = [path.join(kit, 'SteamLite.Setup.26.12.0.exe'), path.join(kit, 'version.json'), path.join(kit, 'RELEASE-NOTES-26.12.0.md'), path.join(root, 'ui-preview', 'manifest.json'), path.join(root, 'docs', 'README.new.md'), path.join(root, 'CHANGELOG.md'), path.join(root, 'docs', 'roadmap.json'), path.join(root, 'MODULES.md'), path.join(root, 'modules', 'index.json')];
for (const f of need) if (!fs.existsSync(f)) die('missing file: ' + f);
const installer = need[0], ver = JSON.parse(fs.readFileSync(need[1], 'utf8'));
if (ver.version !== '26.12.0') die('version.json says ' + ver.version);
const size = fs.statSync(installer).size; if (size < 5e6) die('the installer looks too small (' + size + ' bytes)');
if (gh(['auth', 'status']).status !== 0) die('GitHub is not signed in');
const exists = gh(['release', 'view', TAG, '--repo', REPO]).status === 0;
if (exists) die('release ' + TAG + ' already exists, so nothing was done');
const newsFiles = fs.readdirSync(path.join(root, 'news')).filter((f) => /^2026-11-28-steamlite-26-12-.*\.md$/.test(f));
if (newsFiles.length !== 2) die('expected the two 26.12 news posts, found ' + newsFiles.length);
log('checks passed: installer ' + (size / 1048576).toFixed(1) + ' MB, ' + newsFiles.length + ' news posts' + (DRY ? ' (dry run: nothing will be uploaded)' : ''));
if (DRY) { log('would: create the release ' + TAG + ' with the installer, then version.json, news, ui-preview, modules, README, CHANGELOG, roadmap'); process.exit(0); }
fs.writeFileSync(lock, new Date().toISOString());

// ---- 1. the release and the installer
let r = gh(['release', 'create', TAG, installer, '--repo', REPO, '--title', 'SteamLite 26.12', '--notes-file', need[2], '--target', 'main', '--latest']);
if (r.status !== 0) die('could not create the release: ' + r.stderr);
const a = JSON.parse(gh(['release', 'view', TAG, '--repo', REPO, '--json', 'assets']).stdout || '{"assets":[]}').assets || [];
if (!a.length || a[0].size !== size) die('the installer on GitHub does not match the one here, so version.json was not touched');
log('release created and the installer checked (' + a[0].name + ', ' + a[0].size + ' bytes)');

const put = (local, remote, msg) => { const p = spawnSync(process.execPath, [path.join(__dirname, 'put-file.js'), local, remote, msg], { encoding: 'utf8' }); const ok = /\bok\b/.test(p.stdout || ''); log((ok ? 'uploaded ' : 'FAILED   ') + remote + (ok ? '' : ' ' + (p.stdout || '') + (p.stderr || ''))); return ok; };
let bad = 0; const up = (l, rmt, m) => { if (!put(l, rmt, m)) bad++; };

// ---- 2. version.json: from here on SteamLite offers the update
up(need[1], 'version.json', 'Version 26.12.0');

// ---- 3. the news (both posts and the index)
const nb = spawnSync(process.execPath, [path.join(__dirname, 'news.js'), 'build'], { cwd: root, encoding: 'utf8' }); log(String(nb.stdout || nb.stderr).trim().split('\n').pop());
for (const f of newsFiles) up(path.join(root, 'news', f), 'news/' + f, 'News: ' + f.slice(11, 60));
up(path.join(root, 'news-out', 'news', 'index.json'), 'news/index.json', 'News: index'); up(path.join(root, 'news-out', 'news.json'), 'news.json', 'News: news.json');

// ---- 4. the 27.1 preview download
for (const f of ['manifest.json', 'preview.js', 'preview.css']) if (fs.existsSync(path.join(root, 'ui-preview', f))) up(path.join(root, 'ui-preview', f), 'ui-preview/' + f, 'The 27.1 interface preview');

// ---- 5. the Gallery and the module guide
up(path.join(root, 'modules', 'index.json'), 'modules/index.json', 'Gallery index');
for (const d of fs.readdirSync(path.join(root, 'modules'), { withFileTypes: true })) if (d.isDirectory()) for (const f of fs.readdirSync(path.join(root, 'modules', d.name), { withFileTypes: true, recursive: false })) if (f.isFile()) up(path.join(root, 'modules', d.name, f.name), 'modules/' + d.name + '/' + f.name, 'Gallery: ' + d.name);
up(path.join(root, 'MODULES.md'), 'MODULES.md', 'The module guide');

// ---- 6. the documents
up(path.join(root, 'docs', 'README.new.md'), 'README.md', 'README for 26.12'); up(path.join(root, 'CHANGELOG.md'), 'CHANGELOG.md', 'Changelog for 26.12'); up(path.join(root, 'docs', 'roadmap.json'), 'docs/roadmap.json', 'Roadmap: 26.12 is done');

log(bad ? 'FINISHED with ' + bad + ' upload(s) that failed: see above' : 'FINISHED: SteamLite 26.12 is published');
process.exit(bad ? 2 : 0);
