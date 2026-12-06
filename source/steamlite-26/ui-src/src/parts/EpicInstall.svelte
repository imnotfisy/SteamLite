<script>
  import { fade, scale } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, api, go, game, toast } from '../lib/state.svelte.js';
  import { escape } from '../lib/actions.js';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  // installing an Epic game from SteamLite: where it goes, then Legendary downloads it (it shows on the Downloads page)
  const g = $derived(game(S.epicInstall)), e = $derived(S.epic || {});
  const can = $derived(e.signedIn && e.toolReady);
  let busy = $state(false);
  const close = () => { S.epicInstall = ''; };
  const choose = () => api('epic:chooseBase');
  async function install() {
    busy = true; const r = await api('epic:install', g.id).catch(() => null); busy = false;
    if (!r || !r.ok) return toast((r && r.error) || 'Could not start the install.', 'bad');
    toast('Installing ' + g.name + '. Follow it on the Downloads page.'); close();
  }
  const launcher = () => { api('game:steamAction', { id: g.id, action: 'install' }); close(); };
  const connections = () => { S.ui = { ...S.ui, setcat: 'connections' }; window.sl.call('ui:set', { setcat: 'connections' }).catch(() => { }); close(); go('settings'); };
</script>

{#if g}
<div class="back" role="presentation" onclick={close} transition:fade={{ duration: 200 }} use:escape={close}>
  <div class="dlg" role="dialog" tabindex="-1" aria-label={'Install ' + g.name} onclick={(ev) => ev.stopPropagation()} onkeydown={() => { }} in:scale={{ start: 0.94, duration: 380, easing: expoOut }}>
    <div class="top"><span class="art"><Cover {g} /></span><div class="grow"><div class="eb">Epic Games</div><h2>Install {g.name}</h2></div></div>
    {#if can}
      <div class="where"><div class="grow"><b>Install to</b><span class="path">{e.base}</span></div><button class="btn sm" onclick={choose}><Icon name="folder" size={15} />Change</button></div>
      <p class="muted">The game goes in its own folder there. The download shows on the Downloads page with its speed and time left, and you can cancel it from there.</p>
      <div class="row"><button class="btn" onclick={close}>Cancel</button><button class="btn primary" disabled={busy} onclick={install}><Icon name="download" size={17} />{busy ? 'Starting' : 'Install'}</button></div>
    {:else}
      <p class="muted">To install Epic games from SteamLite, add the Epic library and sign in under Settings, Connections. Or let the Epic Games launcher do the install.</p>
      <div class="row"><button class="btn" onclick={close}>Cancel</button>{#if e.launcher}<button class="btn" onclick={launcher}>Use the Epic launcher</button>{/if}<button class="btn primary" onclick={connections}>Open Connections</button></div>
    {/if}
  </div>
</div>
{/if}

<style>
  .back { position: fixed; inset: 0; z-index: 170; display: grid; place-items: center; background: rgba(4, 5, 8, 0.66); }
  .dlg { width: min(460px, calc(100vw - 48px)); padding: 26px; display: grid; gap: 16px; border-radius: 22px; background: var(--bg-raise); border: 1px solid var(--line2); box-shadow: 0 30px 60px -20px #000; }
  .top { display: flex; gap: 16px; align-items: center; } .art { width: 56px; height: 84px; flex: none; border-radius: 9px; overflow: hidden; position: relative; background: var(--s1); border: 1px solid var(--line2); }
  .eb { font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--faint); } h2 { font-size: 21px; font-weight: 650; margin: 3px 0 0; line-height: 1.2; }
  .where { display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 12px; background: var(--s1); border: 1px solid var(--line); } .where .grow { display: grid; gap: 3px; min-width: 0; } .where b { font-weight: 600; font-size: 13px; }
  .path { font-size: 13px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left; }
  p { margin: 0; font-size: 13.5px; line-height: 1.55; } .row { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }
</style>
