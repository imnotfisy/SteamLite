<script>
  import { onMount } from 'svelte';
  // Snow drifting down over the window (Christmas theme). Light on the PC: a few dozen flakes on one canvas, and it stops
  // when the window is hidden, when a game is running (with "Lighter animations during a game"), or when motion is reduced.
  let cv = $state(), raf = 0, flakes = [], W = 0, H = 0, last = 0;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';
  const quiet = () => document.hidden || document.documentElement.dataset.gaming === '1';
  function size() { const r = window.devicePixelRatio > 1.5 ? 1.5 : 1; W = innerWidth; H = innerHeight; cv.width = W * r; cv.height = H * r; cv.getContext('2d').setTransform(r, 0, 0, r, 0, 0); const n = Math.round(Math.min(150, Math.max(50, (W * H) / 11000)) * (document.documentElement.dataset.lite === '1' ? 0.5 : 1)); while (flakes.length < n) flakes.push(make(true)); flakes.length = n; }
  const make = (anywhere) => ({ x: Math.random() * W, y: anywhere ? Math.random() * H : -10, r: 1 + Math.random() * 2.6, v: 22 + Math.random() * 38, sw: Math.random() * 6.28, sp: 0.4 + Math.random() * 0.9, a: 0.45 + Math.random() * 0.5 });
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000); last = t; const c = cv.getContext('2d'); c.clearRect(0, 0, W, H);
    if (quiet()) return;
    for (const f of flakes) {
      f.y += f.v * dt; f.sw += f.sp * dt; const x = f.x + Math.sin(f.sw) * 14 * f.r * 0.5;
      if (f.y > H + 6) Object.assign(f, make(false), { x: Math.random() * W });
      c.globalAlpha = f.a; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, f.y, f.r, 0, 6.2832); c.fill();
    }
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
