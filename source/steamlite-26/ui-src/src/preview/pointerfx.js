// Covers and cards lean toward the pointer while it is over them.

export function installPointerFx() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // covers and cards lean toward the pointer, then spring flat
  let cur = null;
  const lean = (e) => {
    const t = e.target.closest && e.target.closest('.gc, .tc, .mc, .gcard');
    if (cur && cur !== t) { cur.style.transform = ''; cur = null; }
    if (!t) return;
    cur = t; const r = t.getBoundingClientRect(), nx = ((e.clientX - r.left) / r.width - 0.5) * 2, ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
    t.style.transform = 'perspective(900px) rotateX(' + (-ny * 5).toFixed(2) + 'deg) rotateY(' + (nx * 6).toFixed(2) + 'deg) translateY(-4px) scale(1.018)';
  };
  addEventListener('pointermove', lean, { passive: true });
  document.addEventListener('pointerleave', () => { if (cur) { cur.style.transform = ''; cur = null; } });
}
