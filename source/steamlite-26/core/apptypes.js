'use strict';
// What kind of thing each Steam app is (game, software, ...), asked from Steam's store and kept on this PC.
// Only used by "Smart library" in Settings. An app that has not been looked up yet, or that the store does not know, stays visible.
const fs = require('fs'), path = require('path');
const steam = require('./steam'), store = require('./store');

const file = path.join(store.userData, 'apptypes.json');
const MOCK = () => process.env.SL_MOCK === '1';
let mem = {}; try { mem = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch (e) { }
if (MOCK()) mem = Object.assign({ '105600': 6 }, mem);            // (test mode: one made-up game is software)
const queue = new Set(); let busy = false, onChange = () => { }, changeT = null;

const type = (id) => mem[String(id)];
// true when the store says this app is not a game (0 is a game; -1 means the store could not say)
const isApp = (id) => { const t = type(id); return t !== undefined && t !== -1 && t !== 0; };

function save() { try { fs.writeFileSync(file, JSON.stringify(mem)); } catch (e) { } }
async function run() {
  if (busy || MOCK()) return; busy = true;
  try {
    while (queue.size) {
      const batch = [...queue].slice(0, 50); batch.forEach((id) => queue.delete(id));
      const input = JSON.stringify({ ids: batch.map((appid) => ({ appid: Number(appid) })), context: { language: 'english', country_code: 'US' }, data_request: { include_basic_info: true } });
      let d = null;
      try { d = await steam.getJson('https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=' + encodeURIComponent(input), { timeout: 12000, cache: false }); } catch (e) { }
      if (!d || !d.response) { await new Promise((r) => setTimeout(r, 4000)); break; }        // offline: try again the next time the library loads
      const got = new Set();
      for (const it of d.response.store_items || []) { got.add(String(it.id || it.appid)); mem[String(it.id || it.appid)] = it.success === 1 && typeof it.type === 'number' ? it.type : -1; }
      for (const id of batch) if (!got.has(id)) mem[id] = -1;
      save(); clearTimeout(changeT); changeT = setTimeout(() => onChange(), 600);
      await new Promise((r) => setTimeout(r, 500));
    }
  } finally { busy = false; }
}
function request(ids) { for (const id of ids) if (/^\d+$/.test(String(id)) && mem[String(id)] === undefined) queue.add(String(id)); if (queue.size) run().catch(() => { }); }

module.exports = { isApp, request, setOnChange: (fn) => { onChange = fn; } };
