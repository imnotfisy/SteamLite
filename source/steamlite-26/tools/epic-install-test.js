// installs a pretend Epic game through the real code path with a stand-in for Legendary (see the scratch folder), and checks the Downloads feed
const path = require('path'), os = require('os'), fs = require('fs'), assert = require('assert');
const scratch = path.join(__dirname, '..', '..', 'scratch-epic');
process.env.SL_USERDATA = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-epic-i-'));
process.env.SL_LEGENDARY = path.join(scratch, 'fake-legendary.exe'); process.env.NODE_OPTIONS = '--require "' + path.join(scratch, 'fake.js').split(path.sep).join('/') + '"';
const epic = require('../core/epic'), store = require('../core/store');
store.set('epic', { enabled: true, asked: 'done', account: 'tester', lib: [{ app: 'FakeApp', name: 'Fake Game', ns: 'ns', item: 'it', cover: '', wide: '', dev: '' }], libAt: Date.now(), base: path.join(os.tmpdir(), 'sl-epic-games') });
const seen = [], done = [], events = [];
epic.setHooks({ progress: (id, x) => seen.push([id, x]), done: (e) => done.push(e) }); epic.setEmit((ch, d) => events.push(ch));
const r = epic.install('epic:FakeApp'); assert(r.ok, JSON.stringify(r));
assert.strictEqual(epic.install('epic:FakeApp').ok, false);              // not twice
const t = setInterval(() => {
  if (!done.length) return; clearInterval(t);
  const last = seen.filter((s) => s[1]).pop()[1];
  assert.strictEqual(last.total, 1073741824); assert(last.p === 1 && last.epic); assert(seen.some((x) => x[1] && x[1].speed === 20 * 1048576));
  assert.strictEqual(done[0].id, 'epic:FakeApp');
  const g = epic.games().find((x) => x.id === 'epic:FakeApp'); assert(g.installed && g.epicVia === 'legendary' && g.exePath.endsWith('fake.exe'));
  console.log('epic install: all checks passed'); process.exit(0);
}, 200);
setTimeout(() => { console.log('timed out', seen.length, done.length); process.exit(1); }, 15000);
