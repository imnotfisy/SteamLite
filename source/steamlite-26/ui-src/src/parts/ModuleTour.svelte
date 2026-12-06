<script>
  import { fly, fade } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import Icon from './Icon.svelte';
  // The Customise tutorial: a few short steps. Each one can switch the page behind it to the tab it talks about.
  let { onstep, onclose } = $props();
  const steps = [
    { icon: 'sliders', title: 'Welcome to Customise', text: 'Here you make SteamLite look the way you like. A module changes colours, shapes, a font, a logo, a background, and what shows in the app. Modules are plain settings, never code.', tab: 'mine' },
    { icon: 'plus', title: 'Make your own', text: 'Press Make a module. Pick five colours and SteamLite works out the whole theme. Everything you change shows on the real app while you work, and nothing is kept until you press Save.', tab: 'mine' },
    { icon: 'download', title: 'Get one from someone else', text: 'The Gallery has modules people have made. You can also press Add a module to paste a GitHub or Gist link, or to choose a file a friend sent you.', tab: 'gallery' },
    { icon: 'ext', title: 'Share yours', text: 'Open the three dots on a module to publish it to GitHub in one click, save it as a file, or submit it to the Gallery. You sign in to GitHub once with a short code, and SteamLite can only create Gists.', tab: 'mine' },
    { icon: 'layers', title: 'Themes', text: 'The Themes tab has the ready-made looks. While a module is in use your theme is switched off, because a module is its own whole look. A module can include a theme if its maker added one.', tab: 'themes' },
    { icon: 'lock', title: 'If something goes wrong', text: 'If a module ever makes SteamLite hard to use, press Ctrl + Alt + Shift + M. It switches every module off, and pressing it again switches them back on. You can play this tutorial again from the Tutorial button at the top.', tab: 'mine' }
  ];
  let i = $state(0);
  const s = $derived(steps[i]);
  $effect(() => { onstep && onstep(s.tab); });
  const next = () => (i < steps.length - 1 ? i++ : onclose());
  const prev = () => { if (i > 0) i--; };
  function key(e) { if (e.key === 'Escape') onclose(); else if (e.key === 'ArrowRight' || e.key === 'Enter') next(); else if (e.key === 'ArrowLeft') prev(); }
</script>

<svelte:window onkeydown={key} />
<div class="back" role="presentation" transition:fade={{ duration: 160 }}>
  <div class="dlg glass" role="dialog" aria-modal="true" aria-label="Customise tutorial" tabindex="-1">
    {#key i}
      <div class="step" in:fly={{ x: 24, duration: 360, easing: expoOut }}>
        <div class="ico"><Icon name={s.icon} size={30} /></div>
        <h2>{s.title}</h2>
        <p class="muted">{s.text}</p>
      </div>
    {/key}
    <div class="dots" aria-hidden="true">{#each steps as _, n}<i class:on={n === i}></i>{/each}</div>
    <div class="row">
      <button class="btn" onclick={onclose}>{i === steps.length - 1 ? 'Close' : 'Skip'}</button>
      <div class="grow"></div>
      {#if i > 0}<button class="btn" onclick={prev}>Back</button>{/if}
      <button class="btn primary" onclick={next}>{i === steps.length - 1 ? 'Got it' : 'Next'}</button>
    </div>
  </div>
</div>

<style>
  .back { position: fixed; inset: 0; z-index: 180; display: grid; place-items: center; background: rgba(4, 5, 8, 0.6); backdrop-filter: blur(6px); }
  .dlg { width: min(480px, calc(100vw - 48px)); padding: 30px; display: grid; gap: 18px; border-radius: 24px; background: rgba(18, 20, 28, 0.97); box-shadow: var(--shadow-lg); }
  .step { display: grid; gap: 10px; min-height: 178px; align-content: start; }
  .ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); }
  h2 { font-size: 22px; margin: 4px 0 0; } p { font-size: 14.5px; line-height: 1.6; }
  .dots { display: flex; gap: 7px; justify-content: center; } .dots i { width: 7px; height: 7px; border-radius: 99px; background: var(--s3); transition: width .3s var(--spring), background .2s; } .dots i.on { width: 22px; background: var(--accent); }
  .row { display: flex; gap: 10px; align-items: center; }
</style>
