// node tools/put-file.js <local file> <path in repo> <commit message>   (uploads one file to main of imnotfisy/SteamLite)
const fs = require('fs'), { spawnSync } = require('child_process'), os = require('os'), path = require('path');
const [local, remote, msg] = process.argv.slice(2);
const gh = (args, input) => spawnSync('gh', args, { encoding: 'utf8', input, maxBuffer: 1 << 26 });
const cur = gh(['api', `repos/imnotfisy/SteamLite/contents/${remote}?ref=main`, '--jq', '.sha']);
const body = { message: msg, branch: 'main', content: fs.readFileSync(local).toString('base64') };
if (cur.status === 0 && cur.stdout.trim()) body.sha = cur.stdout.trim();
const tmp = path.join(os.tmpdir(), 'put-body.json'); fs.writeFileSync(tmp, JSON.stringify(body));
const r = gh(['api', '-X', 'PUT', `repos/imnotfisy/SteamLite/contents/${remote}`, '--input', tmp, '--jq', '.commit.sha']);
console.log(remote, r.status === 0 ? 'ok ' + r.stdout.trim() : 'FAILED ' + r.stderr);
