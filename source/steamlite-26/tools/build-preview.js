// Builds the 27.1 interface preview: ui-src -> ui-preview/ (preview.js, preview.css, manifest.json with checksums).
// This folder is what gets uploaded to the repository (ui-preview/) when the preview is published. Nothing is uploaded here.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'ui-preview'), tmp = path.join(root, 'ui-preview-build');
const r = spawnSync('npx vite build --config vite.preview.config.js', { cwd: path.join(root, 'ui-src'), stdio: 'inherit', shell: true });
if (r.status !== 0) { console.error('build failed'); process.exit(1); }
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const files = [];
for (const n of ['preview.js', 'preview.css']) {
  const p = path.join(tmp, n); if (!fs.existsSync(p)) { if (n === 'preview.css') continue; console.error('missing ' + n); process.exit(1); }
  const b = fs.readFileSync(p); fs.writeFileSync(path.join(out, n), b);
  files.push({ name: n, sha256: crypto.createHash('sha256').update(b).digest('hex'), size: b.length });
}
const ver = process.argv[2] || '27.1-preview.1';
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ version: ver, size: files.reduce((a, f) => a + f.size, 0), files }, null, 2));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('preview ' + ver + ': ' + files.map((f) => f.name + ' ' + (f.size / 1024).toFixed(0) + ' KB').join(', ') + ' -> ' + out);
