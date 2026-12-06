<script>
  import { fade, scale } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, api, go } from '../lib/state.svelte.js';
  import { escape } from '../lib/actions.js';
  import Icon from './Icon.svelte';
  import EpicSteps from './EpicSteps.svelte';
  // asks once whether to add Epic Games. It can be closed any time; it never comes back by itself, and Settings, Connections has it too.
  let started = $state(false);
  const e = $derived(S.epic || {});
  const later = () => { if (!e.asked) api('epic:dismiss'); S.epicPrompt = false; };
  const settings = () => { later(); S.ui = { ...S.ui, setcat: 'connections' }; window.sl.call('ui:set', { setcat: 'connections' }).catch(() => { }); go('settings'); };
  const start = () => { started = true; api('epic:download').then((s) => { if (s) S.epic = s; }); };
  const finished = $derived(started && e.toolReady && e.signedIn);
</script>

<div class="back" role="presentation" onclick={later} transition:fade={{ duration: 220 }} use:escape={later}>
  <div class="dlg" role="dialog" tabindex="-1" aria-label="Add your Epic Games library" onclick={(ev) => ev.stopPropagation()} onkeydown={() => { }} in:scale={{ start: 0.94, duration: 420, easing: expoOut }}>
    <button class="x" aria-label="Close" onclick={later}><Icon name="x" size={18} /></button>
    <span class="ic"><Icon name="library" size={24} /></span>
    <h2>Add your Epic Games library?</h2>
    {#if !started && !(e.toolReady || e.busy)}
      <p class="muted">SteamLite can show the games you have on Epic Games next to your Steam games, so you can start them from one place. It needs a small extra download: Legendary, a free open-source tool that signs in to Epic and lists your games (about 17 MB).</p>
      <ul><li>Your installed Epic games appear straight away.</li><li>Sign in on Epic's own page to see everything you own.</li><li>SteamLite never sees your Epic password.</li></ul>
      <div class="row"><button class="btn" onclick={later}>Not now</button><button class="btn primary" onclick={start}><Icon name="download" size={17} />Download and set up</button></div>
      <p class="fine">You can set this up later in Settings, under <button class="lnk" onclick={settings}>Connections</button>.</p>
    {:else}
      <p class="muted">{finished ? 'All set. Your Epic games are in your library.' : 'Follow the steps below. You can close this at any time and finish later in Settings, Connections.'}</p>
      <div class="body"><EpicSteps /></div>
      <div class="row">{#if finished}<button class="btn primary" onclick={() => { S.epicPrompt = false; }}>Done</button>{:else}<button class="btn" onclick={later}>Close</button>{/if}</div>
    {/if}
  </div>
</div>

<style>
  .back { position: fixed; inset: 0; z-index: 170; display: grid; place-items: center; background: rgba(4, 5, 8, 0.66); }
  .dlg { position: relative; width: min(480px, calc(100vw - 48px)); max-height: calc(100vh - 60px); overflow-y: auto; padding: 30px 30px 24px; display: grid; gap: 12px; border-radius: 22px; background: var(--bg-raise); border: 1px solid var(--line2); box-shadow: 0 30px 60px -20px #000; }
  .x { position: absolute; top: 14px; right: 14px; width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; color: var(--muted); } .x:hover { background: var(--s2); color: var(--text); }
  .ic { width: 50px; height: 50px; border-radius: 15px; display: grid; place-items: center; background: var(--s2); border: 1px solid var(--line2); color: var(--text); }
  h2 { font-size: 22px; font-weight: 650; margin: 2px 0 0; } p { line-height: 1.55; font-size: 14px; margin: 0; }
  ul { margin: 0; padding-left: 20px; display: grid; gap: 5px; font-size: 14px; color: var(--muted); line-height: 1.45; }
  .row { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; } .body { padding: 4px 0 2px; }
  .fine { font-size: 12.5px; color: var(--faint); } .lnk { color: var(--muted); text-decoration: underline; text-underline-offset: 3px; } .lnk:hover { color: var(--text); }
</style>
