// One-off: the top blur goes behind the sidebar, and the library scrolls row by row.
const fs = require('fs'), root = __dirname + '/../ui-src/src/';
function patch(file, fn) { let s = fs.readFileSync(root + file, 'utf8'); const rep = (a, b) => { if (!s.includes(a)) throw new Error(file + ' missing: ' + a.slice(0, 70)); s = s.replace(a, b); }; fn(rep); fs.writeFileSync(root + file, s); }

patch('parts/Titlebar.svelte', (rep) => {
  rep(' .bar.chrome::before { content: \'\'; position: absolute; inset: 0; z-index: -1; pointer-events: none; background: color-mix(in srgb, var(--bg) 78%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); -webkit-mask-image: linear-gradient(to bottom, #000 62%, transparent); mask-image: linear-gradient(to bottom, #000 62%, transparent); }', '');
  rep("  /* a soft frosted strip, so the page scrolls under the top buttons without clashing with them */\n", "");
});

patch('App.svelte', (rep) => {
  rep("<Titlebar showMe=", "{#if !splash && S.ready && S.signedIn && !S.migrate}<div class=\"frost\" aria-hidden=\"true\"></div>{/if}\n<Titlebar showMe=");
  rep("  main { position: fixed;", "  /* a soft frosted strip under the top buttons, behind the sidebar (which is above it) */\n  .frost { position: fixed; top: 0; left: 0; right: 0; height: 52px; z-index: 35; pointer-events: none; background: color-mix(in srgb, var(--bg) 78%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); -webkit-mask-image: linear-gradient(to bottom, #000 62%, transparent); mask-image: linear-gradient(to bottom, #000 62%, transparent); }\n  main { position: fixed;");
});

patch('lib/actions.js', (rep) => {
  rep("    if (!raf) target = node.scrollTop;\n    target = Math.max(", "    if (!raf) target = node.scrollTop;\n    if (node.__snap) { const t = node.__snap(e.deltaY * unit, target); if (t !== null && t !== undefined) { target = t; if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } } return; }       // a page that scrolls row by row\n    target = Math.max(");
});

patch('views/Library.svelte', (rep) => {
  rep("  let box;\n", `  let box;
  // the games scroll one row at a time: the wheel moves to the next row, and a scroll that stops in between settles on the nearest row
  function stops(m) {
    const g = m.querySelector('.grid'), max = Math.max(0, m.scrollHeight - m.clientHeight); if (!g) return [0];
    const H = (m.querySelector('.phead') || {}).offsetHeight || 0, mt = m.getBoundingClientRect().top, rows = new Set();
    for (const c of g.children) rows.add(Math.round(c.getBoundingClientRect().top - mt + m.scrollTop));
    const out = [0]; for (const t of [...rows].sort((a, b) => a - b)) { const p = Math.round(t - H - 14); if (p > out[out.length - 1] + 8 && p < max - 8) out.push(p); }
    if (max > out[out.length - 1] + 8) out.push(max); return out;
  }
  onMount(() => {
    const m = document.querySelector('main'); if (!m) return;
    let acc = 0, accT = 0, lastMove = 0, idle = 0;
    m.__snap = (d, cur) => {
      const now = performance.now(); acc = (now - accT > 200 ? 0 : acc) + d; accT = now;
      if (Math.abs(acc) < 30 || now - lastMove < 130) return null;
      const dir = acc > 0 ? 1 : -1; acc = 0; const s = stops(m); let t = null;
      if (dir > 0) t = s.find((x) => x > cur + 3); else for (const x of s) if (x < cur - 3) t = x;
      if (t === null || t === undefined) return null; lastMove = now; return t;
    };
    const settle = () => { clearTimeout(idle); idle = setTimeout(() => { const s = stops(m); let b = s[0]; for (const x of s) if (Math.abs(x - m.scrollTop) < Math.abs(b - m.scrollTop)) b = x; if (Math.abs(b - m.scrollTop) > 3) m.scrollTo({ top: b, behavior: 'smooth' }); }, 220); };
    m.addEventListener('scroll', settle, { passive: true });
    return () => { delete m.__snap; clearTimeout(idle); m.removeEventListener('scroll', settle); };
  });
`);
});
console.log('ok');
