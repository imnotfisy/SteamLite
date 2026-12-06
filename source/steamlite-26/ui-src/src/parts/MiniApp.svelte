<script>
  // A small picture of the app drawn from a module's colours (the gallery, My modules and the editor use it).
  let { tokens = {}, radius = 6 } = $props();
  const bg = $derived(tokens['--page'] && tokens['--page'] !== 'none' ? tokens['--page'] : tokens['--bg'] || '#1A1D2A');
  const rail = $derived(tokens['--rail'] || '#262B40'), card = $derived(tokens['--face'] || tokens['--slab'] || tokens['--bg-raise'] || '#2E3349');
  const accent = $derived(tokens['--accent'] || '#8D99AE'), play = $derived(tokens['--play'] || '#3ddc97'), rr = $derived(Math.min(10, Math.max(2, parseInt(tokens['--r']) / 2 || radius)));
</script>
<span class="mini" style="background:{bg}; --rr:{rr}px">
  <i class="rail" style="background:{rail}"><u style="background:{accent}"></u><u></u><u></u></i>
  <i class="main"><em class="top" style="background:{card}"></em><em class="c1" style="background:{card}"></em><em class="c2" style="background:{card}"></em><em class="play" style="background:{play}"></em></i>
</span>
<style>
  .mini { position: relative; display: block; aspect-ratio: 16 / 10; border-radius: 12px; overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.1); }
  .rail { position: absolute; left: 0; top: 0; bottom: 0; width: 15%; display: flex; flex-direction: column; align-items: center; gap: 7%; padding-top: 12%; } .rail u { display: block; width: 46%; aspect-ratio: 1; border-radius: 28%; background: rgba(255, 255, 255, 0.22); }
  .main { position: absolute; left: 19%; right: 5%; top: 8%; bottom: 8%; } .main em { position: absolute; display: block; border-radius: var(--rr); opacity: .95; }
  .top { left: 0; top: 0; width: 55%; height: 13%; } .c1 { left: 0; top: 22%; width: 47%; height: 46%; } .c2 { left: 53%; top: 22%; width: 47%; height: 46%; } .play { left: 0; bottom: 0; width: 34%; height: 15%; border-radius: 999px !important; opacity: 1 !important; }
</style>
