<script>
  import { fade, scale } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, go, remember } from '../lib/state.svelte.js';
  import { escape } from '../lib/actions.js';
  import Icon from './Icon.svelte';
  // A theme that is only available for a while is about to end. Shown once per theme, when it has 5 days or less left.
  let { t } = $props();
  const using = $derived(S.settings.theme === t.id);
  const when = $derived(t.daysLeft <= 0 ? 'today' : t.daysLeft === 1 ? 'tomorrow' : 'in ' + t.daysLeft + ' days');
  const early = $derived(!!t.everyLaunch);
  function close(open) {
    if (t.everyLaunch) { S.themeNotice = null; if (open === true) go('settings'); return; }          // an early end is shown on every launch, so it is not remembered
    const seen = String(S.ui.themeNotice || '').split(',').filter(Boolean); if (!seen.includes(t.id)) seen.push(t.id);
    remember({ themeNotice: seen.join(',') }); S.themeNotice = null;
    if (open === true) go('settings');
  }
</script>

<div class="back" role="presentation" onclick={() => close()} transition:fade={{ duration: 220 }} use:escape={() => close()}>
  <div class="dlg glass" role="alertdialog" tabindex="-1" aria-label="A theme is ending soon" onclick={(e) => e.stopPropagation()} onkeydown={() => { }} in:scale={{ start: 0.92, duration: 420, easing: expoOut }}>
    <span class="ic"><Icon name="clock" size={22} /></span>
    <h2>{#if early}The {t.name} theme is ending early{:else}The {t.name} theme ends {when}{/if}</h2>
    <p class="muted">{#if early}It will not be available after <b>{t.endText}</b>.{#if using}{" "}You are using it now, and after that SteamLite goes back to the default look.{:else}{" "}You can still pick it until then.{/if}{:else if using}You are using it now. After <b>{t.endText}</b> it is locked, and SteamLite goes back to the default look.{:else}It is only available for a short time, until <b>{t.endText}</b>. After that it is locked. You can still pick it until then.{/if}</p>
    <div class="row"><button class="btn" onclick={() => close()}>Got it</button><button class="btn primary" onclick={() => close(true)}>Open themes</button></div>
  </div>
</div>

<style>
  .back { position: fixed; inset: 0; z-index: 172; display: grid; place-items: center; background: rgba(4, 5, 8, 0.7); backdrop-filter: blur(8px); }
  .dlg { width: min(420px, calc(100vw - 48px)); padding: 30px; display: grid; gap: 12px; justify-items: center; text-align: center; border-radius: 26px; background: rgba(18, 20, 28, 0.95); box-shadow: var(--shadow-lg); }
  .ic { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; color: var(--glow); background: color-mix(in srgb, var(--glow) 16%, transparent); }
  h2 { font-size: 22px; } p { line-height: 1.55; font-size: 14px; } .row { margin-top: 8px; display: flex; gap: 10px; }
</style>
