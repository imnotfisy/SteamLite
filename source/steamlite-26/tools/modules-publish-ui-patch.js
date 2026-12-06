// One-off: Publish to GitHub in the Customise page.
const fs = require('fs');
const f = __dirname + '/../ui-src/src/views/Customise.svelte';
let s = fs.readFileSync(f, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 70)); s = s.replace(a, b); };

rep("let editing = $state(null),", "let pub = $state(null), gh = $state({ signedIn: false, login: '' }), timer = 0;\n  let editing = $state(null),");
rep("onMount(async () => { await reload();", "onMount(async () => { api('github:status').then((g) => g && (gh = g)).catch(() => { }); await reload();");
rep("  async function update(m) {", `  // publishing: sign in to GitHub once (a short code), then the module becomes a public Gist
  async function publish(m) {
    pub = { m, step: 'work', link: '', code: '', uri: '', err: '' };
    if (!gh.signedIn) return signIn();
    await send();
  }
  async function send() {
    pub = { ...pub, step: 'work', err: '' };
    const r = await api('modules:publish', pub.m.id).catch(() => null);
    if (r && r.needAuth) { gh = { signedIn: false, login: '' }; return signIn(); }
    if (r && r.ok) return (pub = { ...pub, step: 'done', link: r.url });
    pub = { ...pub, step: 'err', err: (r && r.error) || 'It could not be published.' };
  }
  async function signIn() {
    const r = await api('github:start').catch(() => null);
    if (!r || !r.ok) return (pub = { ...pub, step: 'err', err: (r && r.error) || 'GitHub could not be reached.' });
    pub = { ...pub, step: 'code', code: r.code, uri: r.uri };
    clearInterval(timer);
    timer = setInterval(async () => {
      const p = await api('github:poll').catch(() => null);
      if (!pub || pub.step !== 'code') return clearInterval(timer);
      if (p && p.done) { clearInterval(timer); gh = { signedIn: true, login: p.login }; send(); }
      else if (p && p.error) { clearInterval(timer); pub = { ...pub, step: 'err', err: p.error }; }
    }, 2000);
  }
  function closePub() { clearInterval(timer); api('github:cancel'); pub = null; }
  async function copyLink() { try { await navigator.clipboard.writeText(pub.link); toast('Link copied.'); } catch (e) { toast('Select the link and copy it.', 'bad'); } }
  async function signOut() { await api('github:signOut'); gh = { signedIn: false, login: '' }; toast('Signed out of GitHub.'); }
  async function submitLink() { const m = pub.m, link = pub.link; await api('modules:submit', m.id, link); toast('The GitHub page is open. Your Gist link is in it.'); }
  async function update(m) {`);
rep("Type a repository that has a <code>steamlite-module.json</code> in it, like <code>someone/their-module</code>.", "Type a repository like <code>someone/their-module</code>, or paste the link to a module someone published as a Gist.");
rep('placeholder="owner/repository"', 'placeholder="owner/repository or Gist link"');
rep('{#if m.source && m.source.repo}<span class="t">GitHub</span>{/if}', '{#if m.source && (m.source.repo || m.source.gist)}<span class="t">GitHub</span>{/if}');
rep('<button class="btn sm ic" aria-label="Save as a file"', '<button class="btn sm ic" aria-label="Publish to GitHub" title="Publish to GitHub as a Gist" onclick={() => publish(m)}><Icon name="ext" size={15} /></button>\n              <button class="btn sm ic" aria-label="Save as a file"');
rep('aria-label="Submit to the gallery" title="Submit to the gallery"', 'aria-label="Submit to the gallery" title="Submit to the gallery (opens GitHub)"');
rep("    {/if}\n  {:else}\n    {#if gal === null}", "    {/if}\n    {#if gh.signedIn}<div class=\"muted sm\">Signed in to GitHub as <b>{gh.login || 'you'}</b>. SteamLite can only create and change Gists. <button class=\"lnk\" onclick={signOut}>Sign out</button></div>{/if}\n  {:else}\n    {#if gal === null}");
rep("{#if ask}", `{#if pub}
  <div class="back" role="presentation" onclick={closePub}><div class="dlg glass" role="dialog" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => { }}>
    {#if pub.step === 'work'}<h2>Publishing {pub.m.name}...</h2><p class="muted">Making a public Gist on your GitHub account.</p>
    {:else if pub.step === 'code'}<h2>Sign in to GitHub</h2><p class="muted">Open GitHub and type this code. SteamLite only asks to create and change Gists, nothing else on your account.</p>
      <div class="code">{pub.code}</div><div class="row"><button class="btn" onclick={closePub}>Cancel</button><button class="btn primary" onclick={() => api('app:openUrl', pub.uri)}>Open GitHub</button></div><p class="muted sm">Waiting for you to approve it...</p>
    {:else if pub.step === 'done'}<h2>Published</h2><p class="muted">Anyone can install {pub.m.name} by pasting this link into Install from GitHub.</p>
      <input class="txt" readonly value={pub.link} aria-label="Gist link" onfocus={(e) => e.currentTarget.select()} />
      <div class="row"><button class="btn" onclick={submitLink}>Submit to the gallery</button><button class="btn" onclick={() => api('app:openUrl', pub.link)}>View</button><button class="btn primary" onclick={copyLink}>Copy link</button></div><button class="btn" onclick={closePub}>Done</button>
    {:else}<h2>That did not work</h2><p class="muted">{pub.err}</p><div class="row"><button class="btn" onclick={closePub}>Close</button></div>{/if}
  </div></div>
{/if}

{#if ask}`);
rep("</style>", "  .code { font: 700 34px Consolas, monospace; letter-spacing: .18em; text-align: center; padding: 16px; border-radius: 16px; background: var(--s2); border: 1px solid var(--line2); user-select: all; }\n  .lnk { background: none; border: 0; color: var(--accent); cursor: pointer; font: inherit; padding: 0; text-decoration: underline; } .dlg .txt { height: 40px; width: 100%; }\n</style>");
fs.writeFileSync(f, s);
console.log('ok');
