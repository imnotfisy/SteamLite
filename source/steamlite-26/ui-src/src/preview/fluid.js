// Scrolling for the 27.1 preview: the wheel moves a spring, the page follows it, and at the top and the bottom the page stretches
// like rubber and springs back. While it moves fast it stretches a very little in the direction it is going.
import { Spring } from './spring.js';

export function fluid(node) {
  const sp = new Spring(node.scrollTop, { k: 140, c: 25, eps: 0.05 });
  const max = () => Math.max(0, node.scrollHeight - node.clientHeight);
  const wrap = () => node.querySelector('.stretch');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced' || document.documentElement.dataset.gaming === '1';
  let settleT = 0, acc = 0, accT = 0;

  const paint = (x, v) => {
    const m = max(), at = Math.max(0, Math.min(m, x)), over = x - at;
    if (Math.abs(node.scrollTop - at) > 0.4) node.scrollTop = at;
    const w = wrap(); if (!w) return;
    if (Math.abs(over) < 0.25) { if (w.style.getPropertyValue('--pull')) { w.style.removeProperty('--pull'); w.style.removeProperty('--grow'); w.style.removeProperty('--origin'); } return; }
    // beyond the ends: the content is pulled out like rubber (the header at the top of the page does not move)
    const pull = Math.sign(over) * Math.min(160, Math.abs(over) * 0.5), grow = 1 + Math.min(0.045, Math.abs(over) / 2600);
    w.style.setProperty('--origin', over < 0 ? '50% 0%' : '50% 100%'); w.style.setProperty('--pull', (-pull).toFixed(2) + 'px'); w.style.setProperty('--grow', grow.toFixed(4));
  };
  sp.on(paint);

  const wheel = (e) => {
    if (e.ctrlKey || e.shiftKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    let el = e.target; for (; el && el !== node; el = el.parentElement) { if (el.tagName === 'TEXTAREA') return; const o = getComputedStyle(el).overflowY; if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1) return; }
    if (reduced()) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? node.clientHeight : 1, m = max();
    const cur = sp.settled ? node.scrollTop : sp.t;
    if (node.__snap) { const t = node.__snap(e.deltaY * unit, cur); if (t !== null && t !== undefined) sp.to(t); return; }
    let t = cur + e.deltaY * unit;
    // past an end the wheel pulls less and less
    if (t < 0) t = Math.max(-240, cur < 0 ? cur + e.deltaY * unit * 0.3 : t * 0.5);
    else if (t > m) t = Math.min(m + 240, cur > m ? cur + e.deltaY * unit * 0.3 : m + (t - m) * 0.5);
    sp.to(t);
    clearTimeout(settleT); settleT = setTimeout(() => { const mm = max(); if (sp.t < 0 || sp.t > mm) sp.to(Math.max(0, Math.min(mm, sp.t))); }, 90);
  };
  // the scroll bar, the keyboard and the page changing under it
  const sync = () => { if (sp.settled && Math.abs(sp.x - node.scrollTop) > 1) sp.set(node.scrollTop); };
  const reset = () => { sp.set(0); node.scrollTop = 0; const w = wrap(); if (w) { w.style.removeProperty('--pull'); w.style.removeProperty('--grow'); w.style.removeProperty('--origin'); } };
  node.addEventListener('wheel', wheel, { passive: false }); node.addEventListener('scroll', sync, { passive: true }); node.addEventListener('sl-reset', reset);
  return { destroy() { node.removeEventListener('wheel', wheel); node.removeEventListener('scroll', sync); node.removeEventListener('sl-reset', reset); clearTimeout(settleT); } };
}
