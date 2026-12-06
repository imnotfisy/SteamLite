<script>
  let { checked = false, onchange } = $props();
</script>
<button class="tg" class:on={checked} role="switch" aria-checked={checked} aria-label="Toggle" onclick={() => onchange && onchange(!checked)}><i></i></button>
<style>
  /* The coloured track is a layer that fades in (a background cannot fade from a plain colour to a gradient, it just jumps), and the knob
     slides with a gentle overshoot that stays inside the track. */
  .tg { width: 50px; height: 30px; border-radius: 999px; background: var(--s3); border: 1px solid var(--line2); position: relative; flex: none; isolation: isolate; transition: border-color .3s var(--ease), box-shadow .35s var(--ease); }
  .tg::before { content: ''; position: absolute; inset: -1px; border-radius: inherit; z-index: -1; background: linear-gradient(135deg, var(--glow), var(--accent2)); opacity: 0; transition: opacity .3s var(--ease); }
  .tg i { position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: white; box-shadow: 0 2px 8px #0006; transition: transform .32s cubic-bezier(.3, 1.2, .5, 1), width .18s var(--ease); }
  .tg:active i { width: 27px; }
  .tg.on { border-color: transparent; box-shadow: 0 6px 20px -6px var(--glow); } .tg.on::before { opacity: 1; } .tg.on i { transform: translateX(20px); } .tg.on:active i { transform: translateX(15px); }
  @media (prefers-reduced-motion: reduce) { .tg::before, .tg i { transition: none; } }
</style>
