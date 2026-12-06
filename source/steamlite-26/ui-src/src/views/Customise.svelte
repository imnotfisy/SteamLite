<script>
  import { onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, api, toast, remember, applySettings } from '../lib/state.svelte.js';
  import { applyModule, useModule, applying } from '../lib/modules.svelte.js';
  import { THEMES } from '../lib/themes.js';
  import { reveal } from '../lib/actions.js';
  import Seg from '../parts/Seg.svelte';
  import Toggle from '../parts/Toggle.svelte';
  import Icon from '../parts/Icon.svelte';
  import MiniApp from '../parts/MiniApp.svelte';
  import ModuleEditor from '../parts/ModuleEditor.svelte';
  import ModuleTour from '../parts/ModuleTour.svelte';
  import ThemePicker from '../parts/ThemePicker.svelte';
  import { themeOpen } from '../lib/util.js';

  // Customise: pick a theme, or make, install and share modules (a module changes colours, shapes, a logo, a background, what shows).
  let tab = $state(['mine', 'gallery', 'themes'].includes(S.ui.modTab) ? S.ui.modTab : 'themes'), list = $state([]), on = $state(true), gal = $state(null), updates = $state([]);
  let tour = $state(!S.ui.modTour), pub = $state(null), gh = $state({ signedIn: false, login: '' }), timer = 0;
  let editing = $state(null), repo = $state(''), busy = $state(''), ask = $state(null), adding = $state(false), menu = $state(''), file;
  const tabs = [['themes', 'Themes'], ['mine', 'My modules'], ['gallery', 'Gallery']];
  const active = $derived(list.find((m) => m.active) || null);
  // themes: picked here and kept straight away. They lock while a module is in use, because a module is styled on top of a theme and some combinations break.
  const locked = $derived(!!S.mod);
  const curTheme = $derived(themeOpen(S.settings.theme) ? (S.settings.theme || 'default') : 'default');
  const themeName = (id) => (THEMES.find((t) => t.id === id) || {}).name || 'your theme';
  async function setTheme(k, v) {
    if (locked) return;
    await applying(k === 'theme' ? 'Applying ' + themeName(v) : 'Updating your theme', async () => { await api('settings:set', { [k]: v }); S.settings = { ...S.settings, [k]: v }; applySettings(); });
  }
  async function stopModule() { await applying('Switching back to your theme', async () => { await useModule(null); await reload(); }); }
  async function reload() { const r = await api('modules:list').catch(() => null); if (r) { list = r.modules; on = r.on; } }
  async function loadGallery() { gal = null; gal = await api('modules:gallery').catch(() => ({ ok: false, error: 'The gallery could not be loaded.' })); }
  onMount(async () => { api('github:status').then((g) => g && (gh = g)).catch(() => { }); await reload(); api('modules:updates').then((u) => (updates = u || [])).catch(() => { }); if (tab === 'gallery') loadGallery(); });
  function endTour() { tour = false; if (!S.ui.modTour) remember({ modTour: '1' }); }
  function pick(v) { tab = v; menu = ''; remember({ modTab: v }); if (v === 'gallery' && !gal) loadGallery(); }
  const installed = (id) => list.some((m) => m.id === id);
  const away = (e) => { if (menu && !e.target.closest('.mw')) menu = ''; };

  // using a module: one that has its own CSS asks first
  async function use(m) { if (m.hasCss && !m.active) { ask = m; return; } await go(m); }
  async function go(m) { ask = null; await applying(m.active ? 'Switching back to your theme' : 'Applying ' + m.name, async () => { await useModule(m.active ? null : m.id); await reload(); }); }
  async function toggleOn(v) { on = v; await applying(v ? 'Turning modules on' : 'Turning modules off', async () => { await api('settings:set', { modulesOn: v }); S.settings = { ...S.settings, modulesOn: v }; applyModule(v ? await api('modules:active') : null); await reload(); }); }
  async function after(r, label) {
    busy = '';
    if (!r || !r.ok) return toast(((r && r.errors && r.errors[0]) || 'That did not work.'), 'bad');
    toast(label + ' installed.'); adding = false; await reload(); pick('mine');
  }
  async function fromGallery(id, name) { busy = id; after(await api('modules:installGallery', id).catch(() => null), name); }
  async function fromRepo() { if (!repo.trim()) return; busy = 'repo'; const r = await api('modules:installRepo', repo.trim()).catch(() => null); if (r && r.ok) repo = ''; after(r, 'The module'); }
  function importFile(e) { const f = e.currentTarget.files[0]; if (!f) return; if (f.size > 8e6) return toast('That file is too large.', 'bad'); const rd = new FileReader(); rd.onload = async () => { after(await api('modules:import', String(rd.result)).catch(() => null), 'The module'); }; rd.readAsText(f); e.currentTarget.value = ''; }
  async function remove(m) { menu = ''; await api('modules:remove', m.id); if (m.active) applyModule(null); await reload(); toast('Removed ' + m.name + '.'); }
  async function share(m) { menu = ''; const r = await api('modules:share', m.id).catch(() => null); toast(r && r.ok ? 'Saved ' + m.id + '.slmod in your Downloads folder.' : 'It could not be saved.', r && r.ok ? '' : 'bad'); }
  async function submit(m) { menu = ''; const r = await api('modules:submit', m.id).catch(() => null); toast(r && r.ok ? 'Your Downloads folder and the GitHub page are open. Drag ' + m.id + '.slmod into the issue.' : 'It could not be sent.', r && r.ok ? '' : 'bad'); }
  // publishing: sign in to GitHub once (a short code), then the module becomes a public Gist
  async function publish(m) {
    menu = ''; pub = { m, step: 'work', link: '', code: '', uri: '', err: '' };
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
  async function update(m) { busy = m.id; const r = await api('modules:installRepo', m.source.repo || m.source.gist).catch(() => null); updates = updates.filter((x) => x !== m.id); if (m.active) applyModule(await api('modules:active')); after(r, m.name + ' updated'); }
  async function done(id) { editing = null; await reload(); if (id) { const m = list.find((x) => x.id === id); if (m && m.active) await applying('Applying your changes', async () => applyModule(await api('modules:active'))); } }
</script>

<svelte:window onpointerdown={away} onkeydown={(e) => e.key === 'Escape' && (menu = '')} />

{#if editing !== null}
  <div class="page"><ModuleEditor id={editing} onclose={done} /></div>
{:else}
<div class="page">
  <div class="phead">
    <div class="top rise" style="--i:0">
      <div class="grow"><div class="eyebrow">Customise</div><h1 class="title">Make SteamLite yours</h1><div class="muted">Pick a theme, or use a module to change colours, shapes, a logo, a background and what shows.</div></div>
      <button class="btn help" onclick={() => (tour = true)} title="Play the tutorial"><Icon name="play" size={15} />Tutorial</button>
    </div>
    <div class="bar rise" style="--i:1"><Seg options={tabs} value={tab} label="Customise" onchange={pick} /></div>
  </div>

  {#if tab === 'themes'}
    {#if locked}<div class="lock card rise" style="--i:3"><Icon name="lock" size={20} /><div class="grow"><b>{S.mod.name || 'A module'} is replacing your theme</b><div class="muted sm">A module is its own whole look, so your theme is switched off while it is in use (unless the module includes one). Stop using the module to go back to your theme.</div></div><button class="btn primary" onclick={stopModule}>Stop using it</button></div>{/if}
    <div class="rise" style="--i:4"><ThemePicker cur={curTheme} snow={S.settings.snow !== false} {locked} onpick={(id) => setTheme('theme', id)} onsnow={(v) => setTheme('snow', v)} /></div>

  {:else if tab === 'mine'}
    <div class="acts2 rise" style="--i:2">
      <button class="btn primary" onclick={() => (editing = '')}><Icon name="plus" size={16} />Make a module</button>
      <button class="btn" onclick={() => (adding = true)}><Icon name="download" size={16} />Add a module</button>
      <div class="grow"></div>
      <label class="sw" title="Switch every module off without removing them"><span class="muted">Modules on</span><Toggle checked={on} onchange={toggleOn} /></label>
    </div>
    <input bind:this={file} type="file" accept=".slmod,.json,application/json" hidden onchange={importFile} />

    {#if active}<div class="now card rise" style="--i:3"><span class="live"></span><div class="grow"><b>Using {active.name}</b><div class="muted sm">It replaces your theme{active.base ? ', apart from the theme it includes' : ''}.</div></div><button class="btn" onclick={() => go(active)}>Stop using it</button></div>{/if}

    {#if !list.length}
      <div class="empty card rise" style="--i:4"><Icon name="sliders" size={28} /><b>No modules yet</b><span class="muted">A module is your own look for SteamLite. Make one in a minute, or get one from the Gallery.</span><div class="row"><button class="btn primary" onclick={() => (editing = '')}>Make a module</button><button class="btn" onclick={() => pick('gallery')}>Open the Gallery</button></div></div>
    {:else}
      <div class="grid" use:reveal>
        {#each list as m (m.id)}
          <article class="mc" class:on={m.active} class:open={menu === m.id}>
            <MiniApp tokens={m.tokens} />
            <div class="meta"><b>{m.name}</b>{#if m.active}<span class="pill use">In use</span>{/if}{#if updates.includes(m.id)}<span class="pill upd">Update</span>{/if}</div>
            <div class="muted sm">{m.description || 'No description.'}</div>
            <div class="tags"><span>{m.author ? 'by ' + m.author : 'v' + m.version}</span>{#if m.hasCss}<span class="t">CSS</span>{/if}{#if m.layout && (m.layout.sidebar || m.layout.home)}<span class="t">Layout</span>{/if}{#if m.base}<span class="t">Theme</span>{/if}{#if m.hasLogo}<span class="t">Logo</span>{/if}{#if m.hasBackground}<span class="t">Background</span>{/if}{#if m.source && (m.source.repo || m.source.gist)}<span class="t">GitHub</span>{/if}</div>
            <div class="acts">
              {#if updates.includes(m.id)}<button class="btn sm primary" disabled={busy === m.id} onclick={() => update(m)}>{busy === m.id ? 'Updating...' : 'Update'}</button>
              {:else}<button class="btn sm" class:primary={!m.active} onclick={() => use(m)}>{m.active ? 'Stop using' : 'Use'}</button>{/if}
              <button class="btn sm" onclick={() => (editing = m.id)}>Edit</button>
              <div class="mw">
                <button class="btn sm ic" aria-label="More for {m.name}" aria-haspopup="menu" aria-expanded={menu === m.id} onclick={() => (menu = menu === m.id ? '' : m.id)}><Icon name="more" size={16} /></button>
                {#if menu === m.id}
                  <div class="mm glass" role="menu" transition:fly={{ y: -8, duration: 220, easing: expoOut }}>
                    <button role="menuitem" onclick={() => publish(m)}><Icon name="ext" size={16} />Publish to GitHub</button>
                    <button role="menuitem" onclick={() => share(m)}><Icon name="download" size={16} />Save as a file</button>
                    <button role="menuitem" onclick={() => submit(m)}><Icon name="send" size={16} />Submit to the gallery</button>
                    {#if updates.includes(m.id)}<button role="menuitem" onclick={() => { menu = ''; use(m); }}><Icon name="check" size={16} />{m.active ? 'Stop using' : 'Use without updating'}</button>{/if}
                    <div class="sep"></div>
                    <button role="menuitem" class="bad" onclick={() => remove(m)}><Icon name="x" size={16} />Remove</button>
                  </div>
                {/if}
              </div>
            </div>
          </article>
        {/each}
      </div>
    {/if}
    <div class="muted sm foot">If a module ever makes SteamLite hard to use, press <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>M</kbd> to switch every module off.{#if gh.signedIn} Signed in to GitHub as <b>{gh.login || 'you'}</b>. <button class="lnk" onclick={signOut}>Sign out</button>{/if}</div>

  {:else}
    {#if gal === null}<div class="skel" style="height:180px"></div>
    {:else if !gal.ok}<div class="card empty rise"><b>{gal.error}</b><button class="btn" onclick={loadGallery}>Try again</button></div>
    {:else if !gal.modules.length}<div class="card empty rise"><b>The gallery is empty</b><span class="muted">Be the first: make a module and submit it.</span></div>
    {:else}
      <div class="grid" use:reveal>
        {#each gal.modules as m (m.id)}
          <article class="mc">
            <MiniApp tokens={m.tokens} />
            <div class="meta"><b>{m.name}</b>{#if installed(m.id)}<span class="pill use">Installed</span>{/if}</div>
            <div class="muted sm">{m.description}</div>
            <div class="tags"><span>by {m.author || 'someone'}</span>{#each m.tags as t}<span class="t">{t}</span>{/each}</div>
            <div class="acts"><button class="btn sm primary" disabled={busy === m.id} onclick={() => fromGallery(m.id, m.name)}>{busy === m.id ? 'Installing...' : installed(m.id) ? 'Reinstall' : 'Install'}</button></div>
          </article>
        {/each}
      </div>
      <div class="muted sm foot">Modules in the Gallery are made by people, so look at what a module changes before you use it. You can submit your own from My modules.</div>
    {/if}
  {/if}
</div>

{#if adding}
  <div class="back" role="presentation" onclick={() => (adding = false)}><div class="dlg glass" role="dialog" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.key === 'Escape' && (adding = false)}>
    <h2>Add a module</h2>
    <p class="muted">Paste a link to a module on GitHub: a repository like <code>someone/their-module</code>, or the link to a Gist. SteamLite saves exactly what it downloads and never runs anything from it.</p>
    <div class="line"><input class="txt" placeholder="owner/repository or Gist link" bind:value={repo} onkeydown={(e) => e.key === 'Enter' && fromRepo()} aria-label="GitHub link" /><button class="btn primary" disabled={busy === 'repo' || !repo.trim()} onclick={fromRepo}>{busy === 'repo' ? 'Installing...' : 'Install'}</button></div>
    <div class="or"><span>or</span></div>
    <button class="btn" onclick={() => file.click()}><Icon name="download" size={16} />Choose a file from your PC</button>
    <div class="row"><button class="btn" onclick={() => (adding = false)}>Close</button></div>
  </div></div>
{/if}

{#if tour}<ModuleTour onstep={(t) => { if (t !== tab) { tab = t; if (t === 'gallery' && !gal) loadGallery(); } }} onclose={endTour} />{/if}

{#if pub}
  <div class="back" role="presentation" onclick={closePub}><div class="dlg glass" role="dialog" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => { }}>
    {#if pub.step === 'work'}<h2>Publishing {pub.m.name}...</h2><p class="muted">Making a public Gist on your GitHub account.</p>
    {:else if pub.step === 'code'}<h2>Sign in to GitHub</h2><p class="muted">Open GitHub and type this code. SteamLite only asks to create and change Gists, nothing else on your account.</p>
      <div class="code">{pub.code}</div><div class="row"><button class="btn" onclick={closePub}>Cancel</button><button class="btn primary" onclick={() => api('app:openUrl', pub.uri)}>Open GitHub</button></div><p class="muted sm">Waiting for you to approve it...</p>
    {:else if pub.step === 'done'}<h2>Published</h2><p class="muted">Anyone can install {pub.m.name} by pasting this link into Add a module.</p>
      <input class="txt" readonly value={pub.link} aria-label="Gist link" onfocus={(e) => e.currentTarget.select()} />
      <div class="row"><button class="btn" onclick={submitLink}>Submit to the gallery</button><button class="btn" onclick={() => api('app:openUrl', pub.link)}>View</button><button class="btn primary" onclick={copyLink}>Copy link</button></div><button class="btn" onclick={closePub}>Done</button>
    {:else}<h2>That did not work</h2><p class="muted">{pub.err}</p><div class="row"><button class="btn" onclick={closePub}>Close</button></div>{/if}
  </div></div>
{/if}

{#if ask}
  <div class="back" role="presentation" onclick={() => (ask = null)}><div class="dlg glass" role="alertdialog" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => { }}>
    <h2>Use {ask.name}?</h2>
    <p class="muted">This module has its own CSS. It can change how anything in SteamLite looks, and it can hide or move things. It cannot run code, read your files, reach your Steam account or load anything from the internet, and anything unsafe in it is removed.</p>
    <p class="muted">If it makes SteamLite hard to use, press <kbd>Ctrl</kbd> <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>M</kbd> to switch modules off.</p>
    <div class="row"><button class="btn" onclick={() => (ask = null)}>Cancel</button><button class="btn primary" onclick={() => go(ask)}>Use it</button></div>
  </div></div>
{/if}
{/if}

<style>
  .top { display: flex; align-items: flex-start; gap: 20px; flex-wrap: wrap; margin-bottom: 14px; } h1 { margin: 2px 0 6px; } .help { margin-top: 6px; }
  kbd { font: 600 11.5px Consolas, monospace; padding: 2px 7px; border-radius: 6px; background: var(--s2); border: 1px solid var(--line2); }
  .bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .acts2 { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; } .sw { display: flex; align-items: center; gap: 10px; cursor: pointer; }
  code { font-family: Consolas, monospace; font-size: 12px; background: var(--s2); padding: 1px 6px; border-radius: 6px; }
  .now { display: flex; align-items: center; gap: 14px; padding: 14px 20px; margin-bottom: 18px; flex-wrap: wrap; border-color: color-mix(in srgb, var(--accent) 45%, var(--line)); } .live { width: 10px; height: 10px; border-radius: 50%; background: var(--good); box-shadow: 0 0 0 4px color-mix(in srgb, var(--good) 25%, transparent); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 18px; }
  .mc { position: relative; display: grid; gap: 8px; align-content: start; padding: 10px 10px 14px; border-radius: var(--r-lg); background: var(--slab); border: 1px solid var(--line); transition: border-color .2s, transform .3s var(--spring); } .mc:hover { transform: translateY(-3px); } .mc.on { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); } .mc.open { z-index: 8; }
  .meta { display: flex; align-items: center; gap: 8px; padding: 4px 4px 0; } .meta b { font-size: 15px; margin-right: auto; } .mc .muted { padding: 0 4px; line-height: 1.45; } .sm { font-size: 12.5px; }
  .pill { font-size: 11.5px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: rgba(0, 0, 0, 0.45); color: #fff; } .pill.use { background: color-mix(in srgb, var(--accent) 24%, transparent); color: var(--text); } .pill.upd { background: color-mix(in srgb, var(--warn) 30%, transparent); color: var(--text); }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 4px; font-size: 12px; color: var(--faint); } .tags .t { padding: 1px 8px; border-radius: 999px; background: var(--s2); color: var(--muted); }
  .acts { display: flex; gap: 6px; padding: 4px 4px 0; align-items: center; } .btn.ic { width: 34px; padding: 0; }
  .mw { position: relative; margin-left: auto; } .mm { position: absolute; right: 0; top: calc(100% + 6px); z-index: 20; width: 212px; padding: 6px; border-radius: 16px; background: rgba(16, 18, 26, 0.95); box-shadow: var(--shadow-lg); display: grid; gap: 1px; transform-origin: top right; }
  .mm button { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 11px; font-weight: 600; font-size: 13.5px; color: var(--muted); text-align: left; transition: background .15s, color .15s; } .mm button:hover { background: var(--s2); color: var(--text); } .mm button.bad:hover { color: var(--bad); } .mm .sep { height: 1px; background: var(--line); margin: 4px 6px; }
  .foot { margin-top: 20px; line-height: 1.6; }
  .empty { padding: 34px; display: grid; justify-items: center; gap: 10px; text-align: center; } .empty .row { display: flex; gap: 10px; }
  .lock { display: flex; align-items: center; gap: 14px; padding: 16px 20px; margin-bottom: 18px; flex-wrap: wrap; border-color: color-mix(in srgb, var(--warn) 50%, var(--line)); }
  .back { position: fixed; inset: 0; z-index: 170; display: grid; place-items: center; background: rgba(4, 5, 8, 0.7); backdrop-filter: blur(8px); } .dlg { width: min(460px, calc(100vw - 48px)); padding: 28px; display: grid; gap: 12px; border-radius: 24px; background: rgba(18, 20, 28, 0.96); box-shadow: var(--shadow-lg); } .dlg h2 { font-size: 22px; } .dlg p { font-size: 14px; line-height: 1.55; } .dlg .row { display: flex; gap: 10px; justify-content: flex-end; margin-top: 6px; }
  .line { display: flex; gap: 10px; } .line .txt { flex: 1; height: 42px; } .or { display: flex; align-items: center; gap: 12px; color: var(--faint); font-size: 12.5px; } .or::before, .or::after { content: ''; flex: 1; height: 1px; background: var(--line); }
  .code { font: 700 34px Consolas, monospace; letter-spacing: .18em; text-align: center; padding: 16px; border-radius: 16px; background: var(--s2); border: 1px solid var(--line2); user-select: all; }
  .lnk { background: none; border: 0; color: var(--accent); cursor: pointer; font: inherit; padding: 0; text-decoration: underline; } .dlg .txt { height: 40px; width: 100%; }
</style>
