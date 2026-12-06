// Springs for the 27.1 preview: a value that is pulled toward a target and overshoots a little before it settles.
// One shared animation loop drives every spring, and it stops by itself when everything has settled.
const live = new Set();
let raf = 0, last = 0;

function frame(now) {
  const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000)); last = now;
  const steps = Math.ceil(dt / 0.008), h = dt / steps;
  for (const s of [...live]) {
    for (let i = 0; i < steps; i++) { const a = (-s.k * (s.x - s.t) - s.c * s.v) / s.m; s.v += a * h; s.x += s.v * h; }
    if (Math.abs(s.x - s.t) < s.eps && Math.abs(s.v) < s.eps * 8) { s.x = s.t; s.v = 0; live.delete(s); }
    s.fire();
  }
  raf = live.size ? requestAnimationFrame(frame) : 0;
}
function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

export class Spring {
  constructor(value = 0, { k = 170, c = 20, m = 1, eps = 0.01 } = {}) { this.x = value; this.t = value; this.v = 0; this.k = k; this.c = c; this.m = m; this.eps = eps; this.fns = new Set(); }
  on(fn) { this.fns.add(fn); return () => this.fns.delete(fn); }
  fire() { for (const f of this.fns) f(this.x, this.v); }
  to(t) { this.t = t; live.add(this); wake(); return this; }
  set(x) { this.x = this.t = x; this.v = 0; live.delete(this); this.fire(); return this; }
  push(v) { this.v += v; live.add(this); wake(); return this; }       // a kick
  get settled() { return !live.has(this); }
}

// the same spring as an easing curve, for Svelte transitions: it overshoots and settles at 1
export function springEase(t, damping = 8.5, freq = 10.5) { return t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-damping * t) * Math.cos(freq * t); }

// a page that arrives: it rises, stretches a little taller as it comes up, and settles with a small bounce
export function springPage(node, { duration = 950, delay = 0 } = {}) {
  return {
    delay, duration,
    css: (t) => { const e = springEase(t), u = 1 - e; return 'opacity:' + Math.min(1, t * 2.4) + ';transform:translateY(' + (u * 54).toFixed(2) + 'px) scale(' + (1 - u * 0.05).toFixed(4) + ',' + (1 + u * 0.018).toFixed(4) + ');transform-origin:50% 100%;'; }
  };
}
