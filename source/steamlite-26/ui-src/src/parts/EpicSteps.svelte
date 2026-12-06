<script>
  import { S, api, toast } from '../lib/state.svelte.js';
  import { bytes, ago } from '../lib/util.js';
  import Icon from './Icon.svelte';
  // the steps to the whole Epic library: download Legendary (once), sign in with Epic's own page, then keep it fresh. Used by the popup and by Settings.
  let code = $state(''), err = $state(''), working = $state(false);
  const e = $derived(S.epic || {});
  const pct = $derived(e.progress && e.progress.total ? Math.round((e.progress.done / e.progress.total) * 100) : 0);
  const dl = async () => { err = ''; const s = await api('epic:download'); if (s) S.epic = s; };
  const openLogin = () => api('epic:loginUrl');
  async function connect() {
    err = ''; working = true;
    const r = await api('epic:login', code).catch(() => null); working = false;
    if (!r || !r.ok) { err = (r && r.error) || 'Could not sign in right now.'; return; }
    code = ''; toast('Signed in to Epic Games.');
  }
  async function refresh() { const r = await api('epic:refresh'); if (r && r.ok) toast('Epic library updated.'); }
  async function out() { await api('epic:logout'); toast('Signed out of Epic Games.'); }
  async function del() { await api('epic:remove'); toast('Removed the Epic download.'); }
</script>

<div class="steps">
  {#if !e.toolReady}
    {#if e.busy === 'download'}
      <div class="prg"><div class="top"><b>Downloading</b><span>{e.progress && e.progress.total ? bytes(e.progress.done) + ' of ' + bytes(e.progress.total) : 'Starting'}</span></div><div class="track"><i style="width:{pct}%"></i></div></div>
    {:else}
      <div class="line"><span class="n">1</span><div class="grow"><b>Download the Epic add-on</b><span>About 17 MB, from Legendary's own GitHub page. It only runs when SteamLite asks it to.</span></div><button class="btn primary" onclick={dl}><Icon name="download" size={17} />Download</button></div>
    {/if}
  {:else if !e.signedIn}
    <div class="line"><span class="n ok"><Icon name="check" size={13} stroke={3} /></span><div class="grow"><b>Epic add-on is ready</b></div></div>
    <div class="line"><span class="n">2</span><div class="grow"><b>Sign in on Epic's own page</b><span>The page opens in your browser. After you sign in it shows a code. SteamLite never sees your password.</span></div><button class="btn" onclick={openLogin}><Icon name="ext" size={16} />Open the page</button></div>
    <div class="line"><span class="n">3</span><div class="grow"><b>Paste the code here</b><span>Copy the whole page or just the long code.</span>
      <div class="cd"><input placeholder="Paste the code" aria-label="Epic sign-in code" bind:value={code} spellcheck="false" onkeydown={(ev) => ev.key === 'Enter' && code.trim() && !working && connect()} /><button class="btn primary" disabled={!code.trim() || working || e.busy === 'login'} onclick={connect}>{working || e.busy === 'login' ? 'Signing in' : 'Connect'}</button></div></div></div>
  {:else}
    <div class="line"><span class="n ok"><Icon name="check" size={13} stroke={3} /></span><div class="grow"><b>Signed in as {e.account}</b><span>{e.owned} {e.owned === 1 ? 'game' : 'games'} in your Epic library{e.libAt ? ', updated ' + ago(e.libAt).toLowerCase() : ''}.</span></div>
      <button class="btn sm" disabled={!!e.busy} onclick={refresh}>{e.busy === 'library' ? 'Updating' : 'Refresh'}</button><button class="btn sm" disabled={!!e.busy} onclick={out}>Sign out</button></div>
  {/if}
  {#if err || (e.error && !e.busy)}<div class="err">{err || e.error}</div>{/if}
  {#if e.toolReady && !e.custom}<button class="rm" onclick={del} disabled={!!e.busy}>Remove the Epic add-on</button>{/if}
</div>

<style>
  .steps { display: grid; gap: 14px; }
  .line { display: flex; align-items: center; gap: 14px; } .line .grow { display: grid; gap: 3px; min-width: 0; } .line b { font-weight: 600; } .line .grow > span { font-size: var(--t-sm, 13px); color: var(--muted); line-height: 1.45; }
  .n { width: 26px; height: 26px; border-radius: 50%; flex: none; display: grid; place-items: center; font-size: 13px; font-weight: 700; color: var(--muted); background: var(--s2); border: 1px solid var(--line2); align-self: flex-start; margin-top: 1px; }
  .n.ok { color: var(--accent-ink); background: var(--good, #46d17b); border-color: transparent; }
  .cd { display: flex; gap: 8px; margin-top: 8px; } .cd input { flex: 1; min-width: 0; height: 40px; }
  .prg { display: grid; gap: 8px; } .top { display: flex; justify-content: space-between; font-size: 13px; color: var(--muted); } .top b { color: var(--text); font-weight: 600; }
  .track { height: 8px; border-radius: 8px; background: var(--s3); overflow: hidden; } .track i { display: block; height: 100%; background: var(--accent); transition: width .25s linear; }
  .err { padding: 10px 14px; border-radius: 10px; font-size: 13px; color: var(--bad); background: color-mix(in srgb, var(--bad) 12%, transparent); }
  .rm { justify-self: start; font-size: 12.5px; color: var(--faint); text-decoration: underline; text-underline-offset: 3px; } .rm:hover { color: var(--bad); }
</style>
