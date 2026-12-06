<script>
  import { fade, scale } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, A, api, go, loadLook } from '../lib/state.svelte.js';
  import Icon from './Icon.svelte';
  // Shown once after signing in. The SteamLite account already exists (Sign in with Steam made it and linked it to this Steam account);
  // this asks whether other SteamLite players may see the profile, and lets you start customising it.
  let share = $state(true), busy = $state(false);
  const me = $derived(A.profiles.find((p) => p.steamId === A.activeId) || A.profiles[0]);
  const name = $derived((S.me && S.me.name) || (me && me.name) || 'your Steam account');
  async function finish(edit) {
    busy = true; await api('online:share', { on: share }).catch(() => { }); await loadLook(); busy = false; S.onboard = false;
    if (edit) { go('profile'); S.editOpen = true; }
  }
</script>

<div class="back" role="presentation" transition:fade={{ duration: 220 }}>
  <div class="dlg glass" role="dialog" tabindex="-1" aria-label="Set up your SteamLite profile" in:scale={{ start: 0.92, duration: 420, easing: expoOut }}>
    <div class="top">
      <span class="av">{#if (S.look && S.look.avatarImage) || (me && me.avatar)}<img src={(S.look && S.look.avatarImage) || me.avatar} alt="" />{:else}<b>{(name || '?')[0].toUpperCase()}</b>{/if}</span>
      <span class="link"><Icon name="check" size={15} stroke={3} /></span>
      <span class="steam"><Icon name="user" size={22} /></span>
    </div>
    <h2>Your SteamLite account is ready</h2>
    <p class="muted">You signed in with Steam, so your SteamLite account is linked to <b>{name}</b>. SteamLite never sees your Steam password.</p>
    <p class="muted">Your SteamLite profile is what other SteamLite players see: your picture, banner, tagline and top games. You can change any of it, and hide the parts you would rather keep to yourself.</p>
    <div class="opts" role="radiogroup" aria-label="Who can see your profile">
      <button class="opt" class:on={share} role="radio" aria-checked={share} onclick={() => (share = true)}><span class="rd"></span><span><b>Share my profile</b><small>Other SteamLite players can see it, and you can see theirs.</small></span></button>
      <button class="opt" class:on={!share} role="radio" aria-checked={!share} onclick={() => (share = false)}><span class="rd"></span><span><b>Keep it private for now</b><small>Nothing is sent anywhere. You can change this later in Settings.</small></span></button>
    </div>
    <div class="row"><button class="btn" disabled={busy} onclick={() => finish(false)}>Continue</button><button class="btn primary" disabled={busy} onclick={() => finish(true)}><Icon name="pencil" size={16} />Customise my profile</button></div>
  </div>
</div>

<style>
  .back { position: fixed; inset: 0; z-index: 175; display: grid; place-items: center; background: rgba(4, 5, 8, 0.74); backdrop-filter: blur(10px); }
  .dlg { width: min(480px, calc(100vw - 40px)); padding: 30px; display: grid; gap: 12px; border-radius: 28px; background: rgba(18, 20, 28, 0.96); box-shadow: var(--shadow-lg); }
  .top { display: flex; align-items: center; justify-content: center; gap: 12px; margin-bottom: 4px; }
  .av, .steam { width: 62px; height: 62px; border-radius: 50%; display: grid; place-items: center; overflow: hidden; } .av { background: linear-gradient(135deg, var(--glow), var(--accent2)); font-size: 24px; } .av img { width: 100%; height: 100%; object-fit: cover; }
  .steam { background: var(--s2); color: var(--muted); border: 1px solid var(--line2); }
  .link { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--good) 22%, transparent); color: var(--good); }
  h2 { font-size: 23px; text-align: center; letter-spacing: -0.02em; } p { line-height: 1.55; font-size: 14px; text-align: center; }
  .opts { display: grid; gap: 8px; margin: 6px 0 2px; }
  .opt { display: flex; gap: 12px; align-items: flex-start; text-align: left; padding: 13px 15px; border-radius: 16px; background: var(--s1); border: 1px solid var(--line); transition: border-color .2s, background .2s; } .opt:hover { background: var(--s2); } .opt.on { border-color: var(--glow); background: color-mix(in srgb, var(--glow) 10%, transparent); }
  .opt b { display: block; } .opt small { display: block; color: var(--muted); font-size: 12.5px; margin-top: 2px; font-weight: 500; }
  .rd { flex: none; width: 18px; height: 18px; margin-top: 2px; border-radius: 50%; border: 2px solid var(--faint); position: relative; } .on .rd { border-color: var(--glow); } .on .rd::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: var(--glow); }
  .row { display: flex; gap: 10px; justify-content: flex-end; margin-top: 6px; flex-wrap: wrap; }
</style>
