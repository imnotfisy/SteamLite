<script>
  import Cover from './Cover.svelte';
  // The top of a profile page: banner (the art of a game, two colours, or your own picture), picture with a level ring, name and a line of text.
  let { name = '', avatar = '', level = 0, tagline = '', eyebrow = '', banner = { mode: 'default' }, bannerImage = '', fav = null, meta, acts } = $props();
  const R = 62, C = 2 * Math.PI * R;
  const ring = $derived(((level % 10) / 10) * C || (level > 0 ? C : 0));            // each level is a tenth of the way round
  const tier = $derived(level >= 100 ? 'gold' : level >= 50 ? 'purple' : level >= 20 ? 'blue' : 'plain');
  const mode = $derived(banner && banner.mode === 'image' && bannerImage ? 'image' : banner && banner.mode === 'gradient' ? 'gradient' : 'default');
  const blur = $derived(Number((banner && banner.blur) || 0)), dim = $derived(Number((banner && banner.dim) || 0));
</script>

<div class="card hero rise" style="--i:0">
  {#if mode === 'image'}<div class="bgi" style="background-image:url({bannerImage}); filter: blur({blur}px); transform: scale({1 + blur / 120})"></div>
  {:else if mode === 'gradient'}<div class="bgi" style="background: linear-gradient({banner.angle ?? 135}deg, {banner.c1}, {banner.c2}); filter: blur({blur}px)"></div>
  {:else if fav}<div class="bg" aria-hidden="true"><Cover g={fav} kind="hero" /></div>{/if}
  <div class="shade" class:flat={mode !== 'default'}></div><div class="dimmer" style="opacity:{dim / 100}"></div>
  <div class="hin">
    <div class="avwrap {tier}">
      <svg class="ringsvg" viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r={R} class="rt" /><circle cx="70" cy="70" r={R} class="rp" stroke-dasharray="{ring} {C}" transform="rotate(-90 70 70)" /></svg>
      <div class="av">{#if avatar}<img src={avatar} alt="" />{:else}<span>{(name || '?').trim()[0]?.toUpperCase()}</span>{/if}</div>
      {#if level}<span class="lv" title="Steam level">{level}</span>{/if}
    </div>
    <div class="who">
      {#if eyebrow}<div class="eyebrow">{eyebrow}</div>{/if}
      <h1>{name}</h1>
      {#if tagline}<div class="tag">{tagline}</div>{/if}
      {@render meta?.()}
    </div>
    <div class="acts">{@render acts?.()}</div>
  </div>
</div>

<style>
  .hero { position: relative; overflow: hidden; padding: 0; margin-bottom: 16px; min-height: 230px; display: flex; align-items: flex-end; border-radius: 26px; }
  .bg { position: absolute; inset: -20px; filter: blur(10px) saturate(1.25); transform: scale(1.08); opacity: .8; } .bg :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .bgi { position: absolute; inset: -12px; background-size: cover; background-position: center; }
  .shade { position: absolute; inset: 0; background: linear-gradient(100deg, color-mix(in srgb, var(--bg) 78%, transparent) 20%, color-mix(in srgb, var(--bg) 30%, transparent) 100%), linear-gradient(0deg, color-mix(in srgb, var(--bg) 70%, transparent), transparent 60%); } .shade.flat { background: linear-gradient(0deg, color-mix(in srgb, var(--bg) 62%, transparent), transparent 70%); }
  .dimmer { position: absolute; inset: 0; background: #000; pointer-events: none; }
  .hin { position: relative; width: 100%; display: flex; align-items: center; gap: 28px; padding: 34px 34px 30px; flex-wrap: wrap; }
  .avwrap { position: relative; width: 140px; height: 140px; flex: none; }
  .ringsvg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke-width: 5; stroke-linecap: round; } .rt { stroke: rgba(255, 255, 255, .12); } .rp { stroke: var(--glow); filter: drop-shadow(0 0 6px var(--glow)); transition: stroke-dasharray 1s var(--ease); }
  .blue .rp { stroke: #5ab0ff; } .purple .rp { stroke: #b57cff; } .gold .rp { stroke: #ffc84a; }
  .av { position: absolute; inset: 13px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; font-size: 44px; font-weight: 800; background: linear-gradient(135deg, var(--glow), var(--accent2)); box-shadow: 0 18px 44px -16px #000; } .av img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .lv { position: absolute; right: 2px; bottom: 6px; min-width: 34px; height: 34px; padding: 0 8px; border-radius: 17px; display: grid; place-items: center; font-weight: 800; font-size: 15px; background: var(--bg); border: 2px solid var(--glow); box-shadow: 0 6px 16px -6px #000; }
  .who { flex: 1; min-width: 240px; } h1 { font-size: 40px; margin: 2px 0 6px; letter-spacing: -0.03em; text-shadow: 0 2px 18px rgba(0, 0, 0, .35); }
  .tag { font-size: 16px; color: var(--text); opacity: .88; margin-bottom: 8px; text-shadow: 0 1px 10px rgba(0, 0, 0, .4); }
  .acts { display: flex; gap: 10px; flex-wrap: wrap; }
  @media (max-width: 760px) { .hin { padding: 24px; } h1 { font-size: 32px; } }
</style>
