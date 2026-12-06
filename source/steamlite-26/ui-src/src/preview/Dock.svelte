<script>
  import { onMount } from 'svelte';
  import { S, go, game } from '../lib/state.svelte.js';
  import Icon from '../parts/Icon.svelte';
  import { hiddenSidebar, sidebarOrder } from '../lib/modules.svelte.js';
  import { Spring } from './spring.js';

  // The 27.1 navigation: a floating dock. Icons swell toward the pointer and push their neighbours aside, and the highlight is a blob that
  // stretches from one icon to the next when you change page.
  const all = [['home', 'Home', 'home'], ['library', 'Library', 'library'], ['news', 'News', 'news'], ['stats', 'Stats', 'chart'], ['downloads', 'Downloads', 'download'], ['customise', 'Customise', 'sliders'], ['settings', 'Settings', 'cog']];
  const items = $derived([...sidebarOrder(all.filter((x) => !['customise', 'settings'].includes(x[0]) && !hiddenSidebar(x[0]))), ...all.filter((x) => ['customise', 'settings'].includes(x[0]))]);
  const now = $derived(S.running && (game(S.running.id) || { name: S.running.name }));
  const cur = $derived(S.view === 'game' ? 'library' : S.view);
  const idx = $derived(items.findIndex((x) => x[0] === cur));

  const BASE = 54, SWELL = 0.24, REACH = 70;      // a gentle swell
  let list, blob, btns = $state([]), springs = [], hover = false;
  const L = new Spring(0, { k: 360, c: 30, eps: 0.1 }), R = new Spring(0, { k: 260, c: 27, eps: 0.1 });   // the two ends of the blob: the right one is slower, so the blob stretches as it moves
  const place = () => { if (blob) { blob.style.transform = 'translate3d(' + L.x.toFixed(2) + 'px,0,0)'; blob.style.width = Math.max(12, R.x - L.x).toFixed(2) + 'px'; } };
  L.on(place); R.on(place);
  const aim = (jump) => {
    const b = btns[idx]; if (!b || !blob) { if (blob) blob.style.opacity = 0; return; }
    blob.style.opacity = 1;
    const l = b.offsetLeft, r = b.offsetLeft + b.offsetWidth;
    if (jump) { L.set(l); R.set(r); } else { L.to(l); R.to(r); }
  };
  $effect(() => { idx; items.length; queueMicrotask(() => aim(false)); });
  onMount(() => { setTimeout(() => aim(true), 30); });

  function sizeOf(i, s) {
    const b = btns[i]; if (!b) return;
    b.style.width = (BASE * s).toFixed(2) + 'px'; b.style.height = (BASE * s).toFixed(2) + 'px';
    b.firstElementChild.style.transform = 'scale(' + (0.9 + 0.1 * s).toFixed(3) + ')';
  }
  function mk() { items.forEach((_, i) => { if (!springs[i]) { const sp = new Spring(1, { k: 300, c: 30, eps: 0.002 }); sp.on((s) => { sizeOf(i, s); aim(true); }); springs[i] = sp; } }); }
  function move(e) {
    mk(); hover = true;
    items.forEach((_, i) => { const b = btns[i]; if (!b) return; const r = b.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2)); springs[i].to(1 + SWELL * Math.exp(-((d / REACH) ** 2))); });
  }
  function leave() { hover = false; springs.forEach((s) => s && s.to(1)); }
</script>

<nav class="dock" aria-label="Main" onpointermove={move} onpointerleave={leave}>
  <div class="list" bind:this={list}>
    <div class="blob" bind:this={blob}></div>
    {#each items as [id, label, icon], n}
      <button bind:this={btns[n]} class:on={cur === id} aria-label={label} onclick={(e) => { go(id); e.currentTarget.blur(); }}>
        <span class="ic"><Icon name={icon} size={23} /></span>
        <span class="tip">{label}</span>
      </button>
    {/each}
  </div>
  {#if now}
    <i class="sep"></i>
    <button class="now" onclick={(e) => { go('game', S.running.id); e.currentTarget.blur(); }} title={'Playing ' + now.name}>
      <span class="orb"><i></i></span><span class="nm"><small>{S.running.starting ? 'Starting' : 'Playing'}</small><b class="ellipsis">{now.name}</b></span>
    </button>
  {/if}
</nav>

<style>
  .dock { position: fixed; left: 50%; bottom: 16px; z-index: 45; display: flex; align-items: flex-end; gap: 10px; padding: 8px; border-radius: 28px; background: color-mix(in srgb, var(--rail) 88%, transparent); border: 1px solid var(--line2); box-shadow: 0 18px 50px -12px rgba(0, 0, 0, 0.6); backdrop-filter: blur(22px) saturate(1.25); -webkit-backdrop-filter: blur(22px) saturate(1.25); transform: translateX(-50%); animation: dockin .7s cubic-bezier(.2, .8, .2, 1) both .2s; }
  :global(:root[data-lite='1']) .dock { backdrop-filter: none; background: var(--rail); }
  @keyframes dockin { from { transform: translate(-50%, 40px); opacity: 0; } to { transform: translate(-50%, 0); opacity: 1; } }
  .list { position: relative; display: flex; align-items: flex-end; gap: 4px; height: 54px; }
  .list button { position: relative; flex: none; width: 54px; height: 54px; border-radius: 18px; display: grid; place-items: center; color: var(--muted); z-index: 1; transition: color .25s; }
  .list button:hover, .list button.on { color: var(--text); }
  .list button.on { color: var(--accent-ink); }
  .ic { display: grid; place-items: center; transform-origin: 50% 70%; pointer-events: none; }
  .blob { position: absolute; left: 0; top: 0; bottom: 0; width: 54px; border-radius: 18px; background: linear-gradient(135deg, color-mix(in srgb, var(--glow) 78%, white), var(--accent2)); box-shadow: 0 10px 28px -8px var(--glow); opacity: 0; will-change: transform, width; z-index: 0; }
  .tip { position: absolute; bottom: calc(100% + 12px); left: 50%; padding: 5px 12px; border-radius: 12px; background: var(--rail); border: 1px solid var(--line2); color: var(--text); font-size: 12.5px; font-weight: 650; white-space: nowrap; pointer-events: none; opacity: 0; transform: translate(-50%, 4px); transition: opacity .15s, transform .25s ease-out; }
  .list button:hover .tip { opacity: 1; transform: translate(-50%, 0) scale(1); }
  .sep { align-self: center; width: 1px; height: 30px; background: var(--line2); }
  .now { display: flex; align-items: center; gap: 10px; height: 54px; padding: 0 16px 0 10px; border-radius: 18px; background: color-mix(in srgb, var(--good) 14%, transparent); max-width: 210px; text-align: left; transition: transform .25s ease-out; } .now:hover { transform: translateY(-2px); }
  .orb { width: 30px; height: 30px; display: grid; place-items: center; } .orb i { width: 10px; height: 10px; border-radius: 50%; background: var(--good); box-shadow: 0 0 0 0 var(--good); animation: orbp 1.8s ease-out infinite; }
  @keyframes orbp { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--good) 70%, transparent); } 100% { box-shadow: 0 0 0 14px transparent; } }
  .nm { display: grid; min-width: 0; } .nm small { font-size: 10.5px; color: var(--good); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; } .nm b { font-size: 13px; }
</style>
