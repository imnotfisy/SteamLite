<script>
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { escape } from '../lib/actions.js';
  import Icon from './Icon.svelte';
  // Pick a picture, move and zoom it inside the frame, and save it cut to size. Nothing leaves the PC until you save.
  let { title = 'Choose a picture', ratio = 1, outW = 256, outH = 256, round = false, format = 'image/jpeg', onsave, onclose } = $props();
  const PW = $derived(ratio >= 2 ? 560 : 380), PH = $derived(PW / ratio);
  let img = $state(null), zoom = $state(1), ox = $state(0), oy = $state(0), cv = $state(), err = $state(''), input = $state(), drag = null;
  const base = $derived(img ? Math.max(PW / img.naturalWidth, PH / img.naturalHeight) : 1);

  function pick(f) {
    err = ''; if (!f) return;
    if (!/^image\//.test(f.type)) { err = 'That is not a picture.'; return; }
    if (f.size > 12 * 1024 * 1024) { err = 'That picture is too large (12 MB at most).'; return; }
    const r = new FileReader();
    r.onload = () => { const i = new Image(); i.onload = () => { img = i; zoom = 1; ox = 0; oy = 0; }; i.onerror = () => { err = 'That picture could not be opened.'; }; i.src = r.result; };
    r.readAsDataURL(f);
  }
  const clamp = () => { if (!img) return; const mx = Math.max(0, (img.naturalWidth * base * zoom - PW) / 2), my = Math.max(0, (img.naturalHeight * base * zoom - PH) / 2); ox = Math.max(-mx, Math.min(mx, ox)); oy = Math.max(-my, Math.min(my, oy)); };
  function paint(c, W, H, k) {
    const x = c.getContext('2d'); x.fillStyle = '#10121a'; x.fillRect(0, 0, W, H); if (!img) return;
    const s = base * zoom * k, w = img.naturalWidth * s, h = img.naturalHeight * s; x.imageSmoothingQuality = 'high';
    x.drawImage(img, (W - w) / 2 + ox * k, (H - h) / 2 + oy * k, w, h);
  }
  $effect(() => { zoom; clamp(); if (cv) { cv.width = PW * 2; cv.height = PH * 2; paint(cv, PW * 2, PH * 2, 2); } });
  const down = (e) => { if (!img) return; drag = { x: e.clientX, y: e.clientY, ox, oy }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (!drag) return; ox = drag.ox + e.clientX - drag.x; oy = drag.oy + e.clientY - drag.y; clamp(); if (cv) paint(cv, PW * 2, PH * 2, 2); };
  const up = () => { drag = null; };
  function save() {
    const c = document.createElement('canvas'); c.width = outW; c.height = outH; paint(c, outW, outH, outW / PW);
    onsave && onsave(c.toDataURL(format, 0.88));
  }
</script>

<div class="back" role="presentation" onclick={onclose} transition:fade={{ duration: 200 }} use:escape={onclose}>
  <div class="dlg glass" role="dialog" tabindex="-1" aria-label={title} onclick={(e) => e.stopPropagation()} onkeydown={() => { }} in:scale={{ start: 0.94, duration: 380, easing: expoOut }}>
    <h2>{title}</h2>
    <div class="frame" class:round style="width:{PW}px;height:{PH}px;max-width:100%" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} role="presentation">
      <canvas bind:this={cv} style="width:100%;height:100%"></canvas>
      {#if !img}<button class="drop" onclick={() => input.click()}><Icon name="plus" size={26} /><b>Choose a picture</b><span class="muted">JPEG or PNG</span></button>{/if}
    </div>
    {#if img}
      <div class="ctl"><span class="muted">Zoom</span><input type="range" min="1" max="3" step="0.01" bind:value={zoom} /><button class="btn sm" onclick={() => input.click()}>Different picture</button></div>
      <div class="muted hint">Drag the picture to move it.</div>
    {/if}
    {#if err}<div class="err">{err}</div>{/if}
    <input bind:this={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onchange={(e) => pick(e.currentTarget.files[0])} />
    <div class="row"><button class="btn" onclick={onclose}>Cancel</button><button class="btn primary" disabled={!img} onclick={save}>Use this picture</button></div>
  </div>
</div>

<style>
  .back { position: fixed; inset: 0; z-index: 180; display: grid; place-items: center; background: rgba(4, 5, 8, 0.72); backdrop-filter: blur(8px); }
  .dlg { width: min(640px, calc(100vw - 40px)); padding: 26px; display: grid; gap: 14px; justify-items: center; border-radius: 26px; background: rgba(18, 20, 28, 0.96); box-shadow: var(--shadow-lg); }
  h2 { font-size: 20px; justify-self: start; }
  .frame { position: relative; border-radius: 16px; overflow: hidden; border: 1px solid var(--line2); cursor: grab; touch-action: none; background: #10121a; } .frame:active { cursor: grabbing; } .frame.round { border-radius: 50%; }
  .drop { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 6px; color: var(--muted); transition: color .2s, background .2s; } .drop:hover { color: var(--text); background: rgba(255, 255, 255, .04); }
  .ctl { display: flex; align-items: center; gap: 12px; width: 100%; } .ctl input { flex: 1; accent-color: var(--glow); }
  .hint { font-size: 12.5px; margin-top: -6px; } .err { color: var(--bad); font-size: 13.5px; }
  .row { display: flex; gap: 10px; justify-content: flex-end; width: 100%; margin-top: 4px; }
</style>
