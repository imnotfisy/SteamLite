// One-off: the top of each page (title, tabs, search) stays put, and only the content under it scrolls.
const fs = require('fs'), root = __dirname + '/../ui-src/src/';
function patch(file, fn) { let s = fs.readFileSync(root + file, 'utf8'); const rep = (a, b) => { if (!s.includes(a)) throw new Error(file + ' missing: ' + a.slice(0, 70)); s = s.replace(a, b); }; fn(rep); fs.writeFileSync(root + file, s); }

patch('app.css', (rep) => {
  rep('.page { padding: 64px 44px 60px 100px;', '.page { --pl: 100px; --pr: 44px; padding: 64px var(--pr) 60px var(--pl);');
  rep('.page.mid { max-width: 900px; padding: 64px 24px 60px;', '.page.mid { --pl: 24px; --pr: 24px; max-width: 900px; padding: 64px 24px 60px;');
  rep('.page.mid {', `/* the top of a page stays on screen while the content under it scrolls */
.phead { position: sticky; top: 0; z-index: 30; margin: -64px calc(-1 * var(--pr)) 16px calc(-1 * var(--pl)); padding: 64px var(--pr) 12px var(--pl); background: color-mix(in srgb, var(--bg) 86%, transparent); backdrop-filter: blur(18px) saturate(1.1); -webkit-backdrop-filter: blur(18px) saturate(1.1); border-bottom: 1px solid var(--line); }
.page.mid {`);
});

patch('views/Library.svelte', (rep) => {
  rep('<div class="page">\n  <div class="head rise"', '<div class="page">\n  <div class="phead">\n  <div class="head rise"');
  rep('Hold Ctrl or Shift and click games to pick several</span>{/if}\n  </div>\n', 'Hold Ctrl or Shift and click games to pick several</span>{/if}\n  </div>\n  </div>\n');
  rep('.bar { position: sticky; top: 10px; z-index: 20; display: flex;', '.bar { position: relative; z-index: 20; display: flex;');
});

patch('views/News.svelte', (rep) => {
  rep('<div class="page mid">\n  <div class="hd rise"', '<div class="page mid">\n  <div class="phead">\n  <div class="hd rise"');
  const i = fs.readFileSync(root + 'views/News.svelte', 'utf8').indexOf('<div class="seg rise"');
  rep('\n\n  {#key tab}', '\n  </div>\n\n  {#key tab}');
});

patch('views/Stats.svelte', (rep) => {
  rep('<div class="page">\n  <div class="top rise"', '<div class="page">\n  <div class="phead">\n  <div class="top rise"');
  rep('\n\n  {#if !d}<div class="skel"', '\n  </div>\n\n  {#if !d}<div class="skel"');
});

patch('views/Settings.svelte', (rep) => {
  rep('<div class="hd rise" style="--i:0"><h1 class="title">Settings</h1><p class="sub">SteamLite <Ver v={S.version} /></p></div>', '<div class="phead"><div class="hd rise" style="--i:0"><h1 class="title">Settings</h1><p class="sub">SteamLite <Ver v={S.version} /></p></div></div>');
});

patch('views/Home.svelte', (rep) => {
  rep('<div class="rise" style="--i:0"><h1 class="title">Home</h1></div>', '<div class="phead"><div class="rise" style="--i:0"><h1 class="title">Home</h1></div></div>');
});

patch('views/Customise.svelte', (rep) => {
  rep('<div class="page">\n  <div class="top rise"', '<div class="page">\n  <div class="phead">\n  <div class="top rise"');
  rep("\n\n  {#if tab === 'themes'}", "\n  </div>\n\n  {#if tab === 'themes'}");
});
console.log('ok');
