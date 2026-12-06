// SteamLite news as Markdown files.
//   node tools/news.js migrate <old news.json>     turns the old news.json into news/*.md (once)
//   node tools/news.js add "Title" --tag Release --body path/to/body.md [--date 2026-11-18T14:30:00Z] [--release v26.11.5] [--pinned]
//   node tools/news.js build                       rebuilds news/index.json and the old-format news.json from the files
// Each post is news/<id>.md with a small header (title, date, tag, release) and the post in Markdown. The date includes the time it was published.
// news/index.json lists the posts (newest first) for the app; news.json is still written so older versions of SteamLite keep working.
const fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..'), dir = path.join(root, 'news');
const out = path.join(root, 'news-out');            // what gets uploaded: news/ (the posts and index.json) and news.json
const BASE = 'https://raw.githubusercontent.com/imnotfisy/SteamLite/main/';

async function md() {                                // the same reader the app uses (ui-src/src/lib/md.js)
  const f = path.join(os.tmpdir(), 'steamlite-md-' + process.pid + '.mjs'); fs.copyFileSync(path.join(root, 'ui-src', 'src', 'lib', 'md.js'), f);
  return import('file:///' + f.replace(/\\/g, '/'));
}
const slug = (s) => String(s).toLowerCase().replace(/['"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'post';
const longDate = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const header = (m) => '---\n' + Object.entries(m).filter(([, v]) => v !== undefined && v !== '' && v !== false).map(([k, v]) => k + ': ' + (/[:#"]/.test(String(v)) && k === 'title' ? JSON.stringify(v) : v)).join('\n') + '\n---\n\n';

function migrate(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8')); fs.mkdirSync(dir, { recursive: true });
  const seen = {}, used = new Set();
  for (const p of j.news) {
    const day = new Date(p.date + ' 12:00:00 UTC'); if (isNaN(day)) continue;
    const key = day.toISOString().slice(0, 10), n = (seen[key] = (seen[key] || 0) + 1) - 1;       // the first one in a day is the newest
    const when = new Date(day.getTime() - n * 7 * 60000).toISOString().replace(/\.\d+Z$/, 'Z');
    let id = key + '-' + slug(p.title); while (used.has(id)) id += '-2'; used.add(id);
    const tag = /\bis out\b|released/i.test(p.title) ? 'Release' : 'Announcement';
    let body = String(p.body || p.content || '') + '\n';
    for (const im of p.images || []) body += '\n![' + (im.caption || '') + '](' + im.src + ')\n';
    fs.writeFileSync(path.join(dir, id + '.md'), header({ title: p.title, date: when, tag, release: p.release }) + body.trim() + '\n');
  }
  console.log('migrated', used.size, 'posts');
}

function add(args) {
  const get = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : ''; };
  const title = args[0], bodyFile = get('body'); if (!title || !bodyFile) throw new Error('usage: add "Title" --body file.md [--tag Release] [--date ISO] [--release v1] [--pinned]');
  const date = get('date') || new Date().toISOString().replace(/\.\d+Z$/, 'Z'), id = date.slice(0, 10) + '-' + slug(title);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, id + '.md'), header({ title, date, tag: get('tag') || 'Announcement', release: get('release'), pinned: args.includes('--pinned') }) + fs.readFileSync(bodyFile, 'utf8').trim() + '\n');
  console.log('added', id);
}

async function build() {
  const { frontMatter, summary, firstImage } = await md();
  fs.mkdirSync(path.join(out, 'news'), { recursive: true });
  const posts = [];
  for (const f of fs.readdirSync(dir).filter((x) => /^[\w.-]+\.md$/.test(x))) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8'), { meta, body } = frontMatter(text), id = f.replace(/\.md$/, '');
    if (!meta.title || isNaN(new Date(meta.date))) { console.warn('skipped (needs a title and a date):', f); continue; }
    posts.push({ id, file: f, title: meta.title, date: new Date(meta.date).toISOString().replace(/\.\d+Z$/, 'Z'), tag: meta.tag || 'Announcement', release: meta.release || undefined, pinned: meta.pinned === 'true' || undefined, summary: summary(body, 220), cover: firstImage(body) || undefined, text: body });
    fs.copyFileSync(path.join(dir, f), path.join(out, 'news', f));
  }
  posts.sort((a, b) => new Date(b.date) - new Date(a.date));
  const index = { updated: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), posts: posts.map(({ text, ...rest }) => rest) };
  fs.writeFileSync(path.join(out, 'news', 'index.json'), JSON.stringify(index, null, 1));
  // the old format, for versions of SteamLite from before the new News page
  let old = {}; try { old = JSON.parse(fs.readFileSync(path.join(out, 'news.json'), 'utf8')); } catch (e) { }
  const plain = (t) => t.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/^#{1,4}\s+/gm, '').replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\n{2,}/g, ' ').replace(/\n/g, ' ').trim();
  const legacy = { changelog: old.changelog || undefined, news: posts.map((p) => ({ title: p.title, date: longDate(p.date), content: plain(p.text), release: p.release })) };
  fs.writeFileSync(path.join(out, 'news.json'), JSON.stringify(legacy, null, 2));
  console.log('built', posts.length, 'posts ->', out);
}

(async () => {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'migrate') migrate(rest[0]); else if (cmd === 'add') add(rest); else if (cmd === 'build') await build();
  else console.log('commands: migrate <news.json> | add "Title" --body file.md [--tag T] [--date ISO] [--release v1] [--pinned] | build');
})().catch((e) => { console.error(e.message); process.exit(1); });
