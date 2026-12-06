<script>
  import { fade } from 'svelte/transition';
  import { S } from '../lib/state.svelte.js';
  // The loading screen shown while a theme or module is being applied.
</script>

<div class="ov" role="status" aria-live="polite" in:fade={{ duration: 180 }} out:fade={{ duration: 420 }}>
  <div class="orbs" aria-hidden="true"><i></i><i></i></div>
  <div class="center">
    <div class="mark"><span class="ring"></span><span class="ring r2"></span><img src="/icon.png" alt="" draggable="false" /></div>
    <div class="t">{S.applying ? S.applying.label : ''}</div>
    <div class="bar"><i></i></div>
  </div>
</div>

<style>
  .ov { position: fixed; inset: 0; z-index: 190; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 94%, transparent); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); }
  .orbs { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .orbs i { position: absolute; border-radius: 50%; filter: blur(90px); opacity: .32; background: var(--accent); } .orbs i:nth-child(1) { width: 420px; height: 420px; left: 18%; top: 14%; } .orbs i:nth-child(2) { width: 340px; height: 340px; right: 16%; bottom: 10%; background: var(--accent2); }
  .center { position: relative; display: grid; justify-items: center; gap: 22px; }
  .mark { position: relative; width: 84px; height: 84px; display: grid; place-items: center; } .mark img { width: 64px; height: 64px; border-radius: 50%; animation: pulse 1.3s ease-in-out infinite; }
  .ring { position: absolute; inset: 0; border-radius: 50%; border: 2px solid var(--accent); opacity: 0; animation: ring 1.6s ease-out infinite; } .ring.r2 { animation-delay: .8s; }
  .t { font-size: 17px; font-weight: 650; letter-spacing: .01em; }
  .bar { width: 180px; height: 4px; border-radius: 99px; background: var(--s2); overflow: hidden; } .bar i { display: block; height: 100%; width: 40%; border-radius: 99px; background: linear-gradient(90deg, var(--accent), var(--accent2)); animation: slide 1.1s ease-in-out infinite; }
  @keyframes pulse { 50% { transform: scale(1.12) rotate(6deg); } } @keyframes ring { 0% { transform: scale(.7); opacity: .7; } 100% { transform: scale(1.6); opacity: 0; } } @keyframes slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(350%); } }
</style>
