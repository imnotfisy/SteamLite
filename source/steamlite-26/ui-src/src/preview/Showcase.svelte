<script>
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { go } from '../lib/state.svelte.js';
  import Icon from '../parts/Icon.svelte';
  import { Spring, springPage } from './spring.js';
  import { fluid } from './fluid.js';

  // The tour shown the first time 27.1 opens. Each step is something you can touch, so you feel the new interface instead of reading about it.
  let { onclose } = $props();
  const steps = [
    { t: 'Welcome to 27.1', d: 'A new way to move around SteamLite. Everything here reacts to you: it swells, squashes, stretches and springs back. This takes under a minute, and you can try each part.' },
    { t: 'A dock that follows you', d: 'The sidebar is now a floating dock. Icons swell toward the pointer and push their neighbours aside, and the highlight stretches from one icon to the next.', h: 'Move your mouse over the dock, then click an icon.' },
    { t: 'Everything springs', d: 'Buttons squash when you press them and spring back. Panels and covers lean toward the pointer. Nothing just appears: it arrives.', h: 'Press the buttons, then drag the card and let go.' },
    { t: 'Stretchy scrolling', d: 'Scrolling glides, and at the top and bottom the page stretches like rubber. The title and controls at the top of a page stay where they are while the content moves.', h: 'Scroll inside the box, past either end.' },
    { t: 'Make it yours', d: 'Customise has themes and modules: your own colours, corners, logos and backgrounds, shared on GitHub. A module can even include a theme.', h: 'If anything ever misbehaves, press Ctrl + Alt + Shift + U to go back to the normal interface.' }
  ];
  let i = $state(0), dir = 1;
  const go2 = (n) => { dir = n > i ? 1 : -1; i = Math.max(0, Math.min(steps.length - 1, n)); };
  const last = $derived(i === steps.length - 1);
  function key(e) { if (e.key === 'Escape') onclose(); else if (e.key === 'ArrowRight' || e.key === 'Enter') (last ? onclose() : go2(i + 1)); else if (e.key === 'ArrowLeft') go2(i - 1); }

  // ---- step 1: a small dock that works like the real one
  const icons = ['home', 'library', 'news', 'chart', 'sliders', 'cog'];
  let sel = $state(1), mdock, blob, mb = $state([]), sw = [];
  const BASE = 52, SWELL = 0.3, REACH = 66;
  const L = new Spring(0, { k: 360, c: 30, eps: 0.1 }), R = new Spring(0, { k: 260, c: 27, eps: 0.1 });
  const place = () => { if (blob) { blob.style.transform = 'translate3d(' + L.x.toFixed(2) + 'px,0,0)'; blob.style.width = Math.max(12, R.x - L.x).toFixed(2) + 'px'; } };
  L.on(place); R.on(place);
  const aim = (jump) => { const b = mb[sel]; if (!b || !blob) return; const l = b.offsetLeft, r = l + b.offsetWidth; if (jump) { L.set(l); R.set(r); } else { L.to(l); R.to(r); } };
  function size(n, s) { const b = mb[n]; if (!b) return; b.style.width = b.style.height = (BASE * s).toFixed(2) + 'px'; b.firstElementChild.style.transform = 'scale(' + (0.9 + 0.1 * s).toFixed(3) + ')'; }
  function mk() { icons.forEach((_, n) => { if (!sw[n]) { const sp = new Spring(1, { k: 300, c: 30, eps: 0.002 }); sp.on((s) => { size(n, s); aim(true); }); sw[n] = sp; } }); }
  function mmove(e) { mk(); icons.forEach((_, n) => { const b = mb[n]; if (!b) return; const r = b.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2)); sw[n].to(1 + SWELL * Math.exp(-((d / REACH) ** 2))); }); }
  const mleave = () => sw.forEach((s) => s && s.to(1));

  // ---- step 2: a card you can drag; it stretches while you pull and springs back when you let go
  let card, dragging = false, ox = 0, oy = 0;
  const px = new Spring(0, { k: 150, c: 11, eps: 0.05 }), py = new Spring(0, { k: 150, c: 11, eps: 0.05 });
  const draw = () => {
    if (!card) return; const d = Math.hypot(px.x, py.x), s = Math.min(0.42, d / 520), a = Math.atan2(py.x, px.x);
    card.style.transform = 'translate3d(' + px.x.toFixed(1) + 'px,' + py.x.toFixed(1) + 'px,0) rotate(' + a.toFixed(3) + 'rad) scale(' + (1 + s).toFixed(3) + ',' + (1 / (1 + s * 0.8)).toFixed(3) + ') rotate(' + (-a).toFixed(3) + 'rad)';
  };
  px.on(draw); py.on(draw);
  const down = (e) => { dragging = true; ox = e.clientX - px.x; oy = e.clientY - py.x; card.setPointerCapture(e.pointerId); px.t = px.x; py.t = py.x; };
  const move = (e) => { if (!dragging) return; const dx = e.clientX - ox, dy = e.clientY - oy, k = 0.6; px.set(dx * k); py.set(dy * k); };
  const up = () => { if (!dragging) return; dragging = false; px.to(0); py.to(0); };

  onMount(() => { addEventListener('keydown', key, true); const t = setTimeout(() => aim(true), 60); return () => { removeEventListener('keydown', key, true); clearTimeout(t); }; });
  $effect(() => { if (i === 1) setTimeout(() => aim(true), 30); });
  const rows = ['Counter-Strike 2', 'Dota 2', 'ELDEN RING', 'Cyberpunk 2077', 'The Witcher 3', 'Terraria', 'Stardew Valley', 'Red Dead Redemption 2', 'Don\'t Starve', 'Hades', 'Portal 2', 'Hollow Knight'];
</script>

<div class="back" role="dialog" aria-modal="true" aria-label="Tour of the 27.1 interface" transition:fade={{ duration: 260 }}>
  <div class="orbs" aria-hidden="true"><i></i><i></i></div>
  <div class="panel">
    <div class="stage">
      {#key i}
        <div class="step" in:springPage={{ duration: 800 }}>
          {#if i === 0}
            <div class="logo"><span class="ring"></span><span class="ring r2"></span><img src="/icon.png" alt="" draggable="false" /></div>
            <h1 class="big">{#each 'SteamLite 27.1'.split('') as ch, n}<span style="--n:{n}">{ch === ' ' ? ' ' : ch}</span>{/each}</h1>
          {:else}
            <h2>{steps[i].t}</h2>
          {/if}
          <p class="muted">{steps[i].d}</p>

          {#if i === 1}
            <div class="demo dockdemo">
              <div class="mdock" bind:this={mdock} onpointermove={mmove} onpointerleave={mleave}>
                <div class="blob" bind:this={blob}></div>
                {#each icons as ic, n}<button bind:this={mb[n]} class:on={sel === n} aria-label={ic} onclick={() => { sel = n; aim(false); }}><span class="ic"><Icon name={ic} size={23} /></span></button>{/each}
              </div>
            </div>
          {:else if i === 2}
            <div class="demo springs">
              <div class="btns"><button class="btn primary">Press me</button><button class="btn">And me</button><button class="btn">Squash</button></div>
              <div class="pad"><div class="drag" bind:this={card} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} role="button" tabindex="-1" aria-label="A card to drag"><Icon name="library" size={26} /><b>Drag me</b></div></div>
            </div>
          {:else if i === 3}
            <div class="demo sbox">
              <div class="sh"><b>Your library</b><span>12 games</span></div>
              <div class="sscroll" use:fluid><div class="stretch">{#each rows as r, n}<div class="srow"><i style="--h:{(n * 47) % 360}"></i><span>{r}</span><em>{(n * 7 + 3) % 40} h</em></div>{/each}</div></div>
            </div>
          {:else if i === 4}
            <div class="demo makeit">
              <div class="mk"><div class="sw s1"></div><div class="sw s2"></div><div class="sw s3"></div><b>Themes</b><small>Ready-made looks</small></div>
              <div class="mk"><div class="sw m1"></div><div class="sw m2"></div><div class="sw m3"></div><b>Modules</b><small>Your colours, corners and logo</small></div>
              <button class="btn" onclick={() => { onclose(); go('customise'); }}><Icon name="sliders" size={16} />Open Customise</button>
            </div>
          {/if}
          {#if steps[i].h}<div class="hint"><Icon name="check" size={14} />{steps[i].h}</div>{/if}
        </div>
      {/key}
    </div>
    <div class="dots" aria-hidden="true">{#each steps as _, n}<i class:on={n === i}></i>{/each}</div>
    <div class="foot">
      <button class="btn" onclick={onclose}>{last ? 'Close' : 'Skip the tour'}</button>
      <div class="grow"></div>
      {#if i > 0}<button class="btn" onclick={() => go2(i - 1)}>Back</button>{/if}
      <button class="btn primary" onclick={() => (last ? onclose() : go2(i + 1))}>{last ? 'Start using 27.1' : i === 0 ? 'Take the tour' : 'Next'}</button>
    </div>
  </div>
</div>

<style>
  .back { position: fixed; inset: 0; z-index: 185; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 82%, transparent); backdrop-filter: blur(22px) saturate(1.2); -webkit-backdrop-filter: blur(22px) saturate(1.2); }
  .orbs i { position: absolute; border-radius: 50%; filter: blur(90px); opacity: .35; background: var(--accent); animation: drift 14s ease-in-out infinite alternate; } .orbs i:nth-child(1) { width: 460px; height: 460px; left: 12%; top: 8%; } .orbs i:nth-child(2) { width: 380px; height: 380px; right: 10%; bottom: 6%; background: var(--accent2); animation-delay: -6s; }
  @keyframes drift { to { transform: translate3d(60px, -40px, 0) scale(1.2); } }
  .panel { position: relative; width: min(720px, calc(100vw - 48px)); padding: 30px 32px 24px; display: grid; gap: 18px; border-radius: 30px; background: color-mix(in srgb, var(--rail) 90%, transparent); border: 1px solid var(--line2); box-shadow: 0 40px 100px -30px rgba(0, 0, 0, .7); }
  .stage { min-height: 400px; display: grid; align-items: start; }
  .step { display: grid; gap: 14px; justify-items: center; text-align: center; align-content: start; }
  h2 { font-size: 28px; margin: 6px 0 0; } p { max-width: 560px; font-size: 15px; line-height: 1.6; }
  .logo { position: relative; width: 92px; height: 92px; display: grid; place-items: center; margin-top: 10px; } .logo img { width: 72px; height: 72px; border-radius: 50%; animation: pop 1.1s var(--spring) both; }
  .ring { position: absolute; inset: 0; border-radius: 50%; border: 2px solid var(--accent); opacity: 0; animation: ring 2s ease-out infinite; } .ring.r2 { animation-delay: 1s; }
  @keyframes ring { 0% { transform: scale(.7); opacity: .7; } 100% { transform: scale(1.7); opacity: 0; } } @keyframes pop { from { transform: scale(.4) rotate(-12deg); opacity: 0; } to { transform: none; opacity: 1; } }
  .big { font-size: 46px; letter-spacing: -.01em; margin: 6px 0 0; } .big span { display: inline-block; animation: letter .9s var(--spring) both; animation-delay: calc(.25s + var(--n) * 45ms); }
  @keyframes letter { from { transform: translateY(26px) scale(.8, 1.2); opacity: 0; } to { transform: none; opacity: 1; } }
  .demo { width: 100%; display: grid; justify-items: center; gap: 16px; margin-top: 6px; }
  .hint { display: flex; align-items: center; gap: 8px; padding: 7px 16px; border-radius: 999px; background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--text); font-size: 13px; font-weight: 600; }
  /* the dock */
  .dockdemo { padding: 34px 0 10px; }
  .mdock { position: relative; display: flex; align-items: flex-end; gap: 4px; height: 52px; padding: 8px; border-radius: 26px; box-sizing: content-box; background: var(--rail); border: 1px solid var(--line2); }
  .mdock button { position: relative; flex: none; width: 52px; height: 52px; display: grid; place-items: center; border-radius: 17px; color: var(--muted); z-index: 1; transition: color .25s; } .mdock button.on { color: var(--accent-ink); } .mdock button:hover { color: var(--text); } .mdock button.on:hover { color: var(--accent-ink); }
  .ic { display: grid; place-items: center; pointer-events: none; }
  .blob { position: absolute; left: 8px; top: 8px; bottom: 8px; width: 52px; border-radius: 17px; background: linear-gradient(135deg, color-mix(in srgb, var(--glow) 78%, white), var(--accent2)); box-shadow: 0 10px 28px -8px var(--glow); z-index: 0; }
  /* the springs */
  .springs { grid-template-columns: 1fr 1fr; align-items: center; gap: 24px; } .btns { display: grid; gap: 12px; justify-items: stretch; }
  .pad { height: 170px; display: grid; place-items: center; border-radius: 22px; background: var(--s1); border: 1px dashed var(--line2); touch-action: none; }
  .drag { width: 130px; height: 96px; display: grid; place-items: center; align-content: center; gap: 6px; border-radius: 22px; background: linear-gradient(135deg, var(--accent), var(--accent2)); color: var(--accent-ink); cursor: grab; user-select: none; box-shadow: 0 16px 34px -12px var(--glow); } .drag:active { cursor: grabbing; }
  /* the scroll box */
  .sbox { width: min(440px, 100%); border-radius: 20px; overflow: hidden; background: var(--s1); border: 1px solid var(--line2); }
  .sh { display: flex; align-items: baseline; justify-content: space-between; padding: 12px 18px; background: var(--rail); border-bottom: 1px solid var(--line2); position: relative; z-index: 2; } .sh b { font-size: 16px; } .sh span { color: var(--faint); font-size: 12.5px; }
  .sscroll { height: 230px; overflow-y: auto; scrollbar-width: none; } .sscroll::-webkit-scrollbar { display: none; }
  .sscroll :global(.stretch[style*='--pull']) { transform: translate3d(0, var(--pull, 0), 0) scaleY(var(--grow, 1)); transform-origin: var(--origin, 50% 50%); }
  .srow { display: flex; align-items: center; gap: 12px; padding: 11px 18px; border-bottom: 1px solid var(--line); text-align: left; } .srow i { width: 28px; height: 38px; border-radius: 6px; background: hsl(var(--h) 55% 45%); flex: none; } .srow span { flex: 1; font-weight: 600; } .srow em { color: var(--faint); font-style: normal; font-size: 12.5px; }
  /* make it yours */
  .makeit { grid-template-columns: 1fr 1fr; gap: 14px; justify-items: stretch; max-width: 520px; } .makeit .btn { grid-column: 1 / -1; }
  .mk { display: grid; gap: 4px; padding: 16px; border-radius: 20px; background: var(--s1); border: 1px solid var(--line2); text-align: left; grid-template-columns: repeat(3, 1fr); } .mk b, .mk small { grid-column: 1 / -1; } .mk small { color: var(--faint); } .mk b { margin-top: 8px; font-size: 16px; }
  .sw { height: 44px; border-radius: 12px; } .s1 { background: linear-gradient(135deg, #1A1D2A, #8D99AE); } .s2 { background: linear-gradient(135deg, #07080c, #7c8cff); } .s3 { background: linear-gradient(135deg, #1e1f22, #5865F2); }
  .m1 { background: linear-gradient(135deg, #0a0a14, #ff2bd6); } .m2 { background: linear-gradient(135deg, #0d1f12, #6cd17a); } .m3 { background: linear-gradient(135deg, #f3efe6, #c2410c); }
  .dots { display: flex; gap: 8px; justify-content: center; } .dots i { width: 8px; height: 8px; border-radius: 99px; background: var(--s3); transition: width .5s var(--spring), background .25s; } .dots i.on { width: 26px; background: var(--accent); }
  .foot { display: flex; gap: 10px; align-items: center; }
</style>
