// one-off patch: the Roadmap tab in News (run from the steamlite26 folder)
const fs = require('fs');
const edit = (f, pairs) => { let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of pairs) { if (!t.includes(a)) throw new Error(f + ' missing: ' + a.slice(0, 80)); t = t.split(a).join(b); } fs.writeFileSync(f, t); };

edit('core/main.js', [["on('news:steamlite', async () => {", `// the roadmap lives in roadmap.json on GitHub, so it can change without a release
on('news:roadmap', async () => {
  try {
    const d = (process.env.SL_MOCK === '1' && process.env.SL_ROADMAP_FILE) ? JSON.parse(fs.readFileSync(process.env.SL_ROADMAP_FILE, 'utf8')) : await steam.getJson('https://raw.githubusercontent.com/imnotfisy/SteamLite/main/roadmap.json', { timeout: 8000, cache: false });
    return { updated: String(d.updated || ''), items: Array.isArray(d.items) ? d.items.slice(0, 30) : [] };
  } catch (e) { return { updated: '', items: [] }; }
});
on('news:steamlite', async () => {`]]);

let t = fs.readFileSync('ui-src/src/views/News.svelte', 'utf8');
const rep = (a, b) => { if (!t.includes(a)) throw new Error('News missing: ' + a.slice(0, 80)); t = t.split(a).join(b); };
rep("  import NewsDetail from '../parts/NewsDetail.svelte';", "  import NewsDetail from '../parts/NewsDetail.svelte';\n  import Roadmap from '../parts/Roadmap.svelte';");
rep("translateX({tab === 'steamlite' ? 0 : 100}%)", "translateX({tab === 'steamlite' ? 0 : tab === 'roadmap' ? 100 : 200}%)");
rep("<button class:on={tab === 'games'}", "<button class:on={tab === 'roadmap'} onclick={() => (tab = 'roadmap')}>Roadmap</button><button class:on={tab === 'games'}");
rep("      {:else if feed === null}", "      {:else if tab === 'roadmap'}<Roadmap />\n      {:else if feed === null}");
rep("grid-template-columns: 1fr 1fr; padding: 4px; border-radius: 16px;", "grid-template-columns: repeat(3, 1fr); padding: 4px; border-radius: 16px;");
rep("width: calc(50% - 4px); border-radius: 12px;", "width: calc((100% - 8px) / 3); border-radius: 12px;");
fs.writeFileSync('ui-src/src/views/News.svelte', t);
console.log('patched');
