// checks the Epic parts that need no sign-in: reading installed games, reading Legendary's list, finding the sign-in code
process.env.SL_USERDATA = require('fs').mkdtempSync(require('os').tmpdir() + '/sl-epic-');
const assert = require('assert'), epic = require('../core/epic'), store = require('../core/store');
assert.strictEqual(epic.codeFrom('{"redirectUrl":"x","authorizationCode":"abcdef0123456789abcdef0123456789","sid":null}'), 'abcdef0123456789abcdef0123456789');
assert.strictEqual(epic.codeFrom('  "abcdef0123456789abcdef0123456789" '), 'abcdef0123456789abcdef0123456789');
const l = epic.parseList(JSON.stringify([{ app_name: 'Fortnite', app_title: 'Fortnite', metadata: { id: 'i1', namespace: 'fn', keyImages: [{ type: 'DieselGameBox', url: 'w' }, { type: 'DieselGameBoxTall', url: 't' }] } }, { app_title: 'broken' }]));
assert.strictEqual(l.length, 1); assert.strictEqual(l[0].cover, 't'); assert.strictEqual(l[0].wide, 'w'); assert.strictEqual(l[0].ns, 'fn');
assert.deepStrictEqual(epic.games(), []);                                  // nothing until the user turns it on
epic.enable(true); store.set('epic', Object.assign(store.get('epic', {}), { lib: [...l, { app: 'Owned1', name: 'Owned Game', ns: 'n', item: 'i', cover: 'c', wide: '', dev: '' }] }));
const g = epic.games(); console.log(g.map((x) => (x.installed ? '[installed] ' : '[owned]     ') + x.name).join('\n'));
assert(g.every((x) => x.epic && x.nonSteam && x.id.startsWith('epic:')));
assert(g.some((x) => x.name === 'Owned Game' && !x.installed));
assert(!g.some((x) => /Unreal Engine|Plugin|Bridge/.test(x.name)));        // engines and plugins are not games
assert(epic.appUri({ epicNs: 'ns', epicItem: 'it', epicApp: 'App' }, 'launch').startsWith('com.epicgames.launcher://apps/ns%3Ait%3AApp?action=launch'));
// Legendary's progress lines
assert.deepStrictEqual(epic.parseProgress('[DLManager] INFO: = Progress: 12.50% (450/3600), Running for 00:01:02, ETA: 00:08:12'), { pct: 0.125, eta: 492 });
assert.deepStrictEqual(epic.parseProgress('[cli] INFO: Download size: 12.50 GiB (Compression savings: 17.2%)'), { total: 13421772800 });
assert.deepStrictEqual(epic.parseProgress('[DLManager] INFO:  - Downloaded: 100.00 MiB, Written: 107.34 MiB'), { done: 104857600 });
assert.deepStrictEqual(epic.parseProgress('[DLManager] INFO:  - Download\t- 14.00 MiB/s (raw) / 14.04 MiB/s (decompressed)'), { speed: 14680064 });
assert.strictEqual(epic.parseProgress('nothing to see'), null);
console.log('epic: all checks passed'); store.flush(); process.exit(0);
