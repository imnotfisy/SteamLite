<script>
  import { onMount } from 'svelte';
  // Snow drifting down over the window (Christmas theme). Light on the PC: a few dozen flakes on one canvas, and it stops
  // when the window is hidden, when a game is running (with "Lighter animations during a game"), or when motion is reduced.
  // Snow that lands builds a thin drift along the bottom edge. It is capped at MAXPILE pixels so it never reaches the buttons or the
  // playing pill, and the cap itself is hilly (a few soft mounds and dips), so the drift never ends up as a flat strip.
  let cv = $state(), raf = 0, flakes = [], W = 0, H = 0, last = 0;
  const CW = 6, MAXPILE = 11; let pile = new Float32Array(0), cap = new Float32Array(0), seed = [Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28];
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';
  const quiet = () => document.hidden || document.documentElement.dataset.gaming === '1';
  // how high the drift may grow at each column: between about 35% and 100% of MAXPILE, from three slow waves of different lengths
  const limit = (i) => { const x = i * CW; return MAXPILE * (0.67 + 0.33 * (0.5 * Math.sin(x / 95 + seed[0]) + 0.3 * Math.sin(x / 41 + seed[1]) + 0.2 * Math.sin(x / 17 + seed[2]))); };
  function size() {
    const r = window.devicePixelRatio > 1.5 ? 1.5 : 1; W = innerWidth; H = innerHeight; cv.width = W * r; cv.height = H * r; cv.getContext('2d').setTransform(r, 0, 0, r, 0, 0);
    const n = Math.round(Math.min(150, Math.max(50, (W * H) / 11000)) * (document.documentElement.dataset.lite === '1' ? 0.5 : 1)); while (flakes.length < n) flakes.push(make(true)); flakes.length = n;
    const cols = Math.ceil(W / CW) + 1, old = pile; pile = new Float32Array(cols); pile.set(old.subarray(0, Math.min(old.length, cols))); cap = Float32Array.from({ length: cols }, (_, i) => limit(i));
  }
  const make = (anywhere) => ({ x: Math.random() * W, y: anywhere ? Math.random() * H : -10, r: 1 + Math.random() * 2.6, v: 22 + Math.random() * 38, sw: Math.random() * 6.28, sp: 0.4 + Math.random() * 0.9, a: 0.45 + Math.random() * 0.5 });
  // a flake lands: the drift grows under it and, a little less, on both sides, so it forms soft mounds rather than spikes
  function settle(x, r) {
    const i = Math.max(0, Math.min(pile.length - 1, Math.floor(x / CW))), h = r * 1.1;
    for (const [d, k] of [[0, 1], [1, 0.6], [-1, 0.6], [2, 0.3], [-2, 0.3]]) { const j = i + d; if (j >= 0 && j < pile.length) pile[j] = Math.min(cap[j], pile[j] + h * k); }
  }
  function drawPile(c) {
    if (!pile.some((v) => v > 0.2)) return;
    c.globalAlpha = 1; const g = c.createLinearGradient(0, H - MAXPILE, 0, H); g.addColorStop(0, 'rgba(255,255,255,.96)'); g.addColorStop(1, 'rgba(235,240,255,.8)'); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, H);
    let px = 0, py = H - pile[0];
    c.lineTo(px, py);
    for (let i = 1; i < pile.length; i++) { const x = i * CW, y = H - pile[i]; c.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); px = x; py = y; }
    c.lineTo(W, H); c.closePath(); c.fill();
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000); last = t; const c = cv.getContext('2d'); c.clearRect(0, 0, W, H);
    if (quiet()) return;
    for (const f of flakes) {
      f.y += f.v * dt; f.sw += f.sp * dt; const x = f.x + Math.sin(f.sw) * 14 * f.r * 0.5;
      if (f.y > H + 6) Object.assign(f, make(false), { x: Math.random() * W });
      else if (f.y + f.r >= H - pile[Math.max(0, Math.min(pile.length - 1, Math.floor(x / CW)))]) { settle(x, f.r); Object.assign(f, make(false), { x: Math.random() * W }); continue; }
      c.globalAlpha = f.a; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, f.y, f.r, 0, 6.2832); c.fill();
    }
    drawPile(c);
  }
  onMount(() => {
    size(); window.addEventListener('resize', size);
    if (reduce()) { const c = cv.getContext('2d'); for (const f of flakes) { c.globalAlpha = f.a; c.fillStyle = '#fff'; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.2832); c.fill(); } }     // motion reduced: a still scatter of snow
    else { last = performance.now(); raf = requestAnimationFrame(frame); }
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', size); };
  });
</script>

<canvas bind:this={cv} aria-hidden="true"></canvas>

<style>
  canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 40; pointer-events: none; }
</style>
