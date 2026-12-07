<script>
  import { S, go, game } from '../lib/state.svelte.js';
  import Icon from './Icon.svelte';
  import Ver from './Ver.svelte';
  import { art } from '../lib/util.js';
  import { hiddenSidebar, sidebarOrder } from '../lib/modules.svelte.js';
  const all = [['home', 'Home', 'home'], ['library', 'Library', 'library'], ['news', 'News', 'news'], ['stats', 'Stats', 'chart'], ['downloads', 'Downloads', 'download'], ['customise', 'Customise', 'sliders'], ['settings', 'Settings', 'cog']];
  // a module can hide Home, Library, News and Stats and put them in another order; Customise and Settings are always there, last
  const items = $derived([...sidebarOrder(all.filter((x) => !['customise', 'settings'].includes(x[0]) && !hiddenSidebar(x[0]))), ...all.filter((x) => ['customise', 'settings'].includes(x[0]))]);
  const busy = $derived(Object.keys(S.progress).length);
  const now = $derived(S.running && (game(S.running.id) || { name: S.running.name }));
  const cover = $derived(now && (now.id || now.cover) ? art.header(now) : '');
  let bad = $state('');   // the cover address that failed to load, so the card falls back to the plain glow
  const cur = $derived(S.view === 'game' ? 'library' : S.view);
  const idx = $derived(items.findIndex((x) => x[0] === cur));   // -1 on pages that are not in the rail (the profile page): no highlight
</script>

<!-- the rail runs from the very top to the bottom; its right edge is curved, and the page runs underneath it, so the curve never leaves a gap -->
<nav class="glass" aria-label="Main">
  <div class="logo"><img src="/icon.png" alt="SteamLite" draggable="false" /><span class="lb">SteamLite</span></div>
  <div class="list">
    <div class="pill" class:none={idx < 0} style="transform: translateY({Math.max(idx, 0) * 54}px)"></div>
    {#each items as [id, label, icon], n}
      <button class:on={cur === id} style="--n:{n}" onclick={(e) => { go(id); e.currentTarget.blur(); }} aria-label={label}>
        <span class="ic"><Icon name={icon} size={21} />{#if id === 'downloads' && busy}<i class="dot"></i>{/if}</span><span class="lb">{label}</span>{#if id === 'downloads' && busy}<span class="cnt lb">{busy}</span>{/if}
      </button>
    {/each}
  </div>
  <div class="grow"></div>
  <div class="ver lb">v<Ver v={S.version} /></div>
</nav>

{#if now}
  <button class="now" onclick={(e) => { go('game', S.running.id); e.currentTarget.blur(); }} title={'Playing ' + now.name}>
    {#if cover && bad !== cover}<img class="bg" src={cover} alt="" draggable="false" onerror={() => (bad = cover)} />{/if}
    <span class="orb"></span>
    <span class="tx"><small>{S.running.starting ? (S.running.steam ? 'Starting Steam' : 'Starting') : 'Playing'}</small><b class="ellipsis">{now.name}</b></span>
  </button>
{/if}

<style>
  nav { position: fixed; left: 0; top: 0; bottom: 0; width: 76px; z-index: 40; border-radius: 0 30px 30px 0; border-left: 0; padding: 18px 12px 14px; display: flex; flex-direction: column; overflow: hidden; background: var(--rail); transition: width .55s var(--ease), box-shadow .4s; animation: slidein .8s var(--ease) both; }
  @keyframes slidein { from { transform: translateX(-100%); } }
  nav:hover, nav:has(:focus-visible) { width: 236px; box-shadow: var(--shadow-lg); }
  .logo { display: flex; align-items: center; gap: 14px; height: 48px; padding-left: 5px; margin-bottom: 16px; font-weight: 800; font-size: 16px; letter-spacing: .01em; white-space: nowrap; }
  .logo img { width: 40px; height: 40px; flex: none; border-radius: 50%; animation: logoin .8s var(--ease) both .2s; }
  @keyframes logoin { from { transform: scale(.3) rotate(-120deg); opacity: 0; } }
  .list { position: relative; display: grid; gap: 6px; align-content: start; }
  .pill.none { opacity: 0; transform: scale(.9); } .pill { position: absolute; left: 0; right: 0; top: 0; height: 48px; border-radius: 12px; background: var(--s3); border: 1px solid var(--line2); transition: transform .4s var(--ease); }
  .list button { position: relative; height: 48px; display: flex; align-items: center; gap: 14px; padding: 0 14px; border-radius: 16px; color: var(--muted); font-weight: 600; white-space: nowrap; transition: color .25s; animation: itemin .7s var(--spring) both; animation-delay: calc(350ms + var(--n) * 80ms); }
  @keyframes itemin { from { opacity: 0; transform: translateX(-26px); } }
  .list button:hover { color: var(--text); } .list button.on { color: #fff; }
  .ic { display: grid; place-items: center; flex: none; transition: transform .4s var(--spring); } .list button:hover .ic { transform: scale(1.16) rotate(-5deg); } .list button:active .ic { transform: scale(.9); }
  .lb { opacity: 0; transform: translateX(-8px); transition: opacity .3s, transform .45s var(--ease); } nav:hover .lb, nav:has(:focus-visible) .lb { opacity: 1; transform: none; transition-delay: .06s; }
  .ic { position: relative; }
  /* something is downloading: a dot on the icon while the rail is narrow, and the number beside the name when it is open */
  .dot { position: absolute; right: -3px; top: -3px; width: 9px; height: 9px; border-radius: 50%; background: var(--good); box-shadow: 0 0 0 2.5px var(--rail, #262B40); animation: pop .5s var(--spring) both; }
  .cnt { margin-left: auto; min-width: 22px; height: 22px; padding: 0 7px; border-radius: 11px; display: grid; place-items: center; font-size: 12px; font-weight: 700; color: var(--good); background: color-mix(in srgb, var(--good) 16%, transparent); font-variant-numeric: tabular-nums; }
  .grow { flex: 1; }
  /* the "playing" pill: it floats over the page, bottom centre of the page (centred in the space right of the rail). The game's art sits faintly behind frosted glass. */
  .now { position: fixed; left: 76px; right: 0; margin: 0 auto; width: fit-content; bottom: 20px; z-index: 39; max-width: min(380px, calc(100vw - 150px)); height: 44px; display: flex; align-items: center; gap: 10px; padding: 0 18px 0 16px; border-radius: 999px; overflow: hidden; isolation: isolate; text-align: left; background: color-mix(in srgb, var(--bg) 78%, transparent); backdrop-filter: blur(18px) saturate(1.3); -webkit-backdrop-filter: blur(18px) saturate(1.3); border: 1px solid color-mix(in srgb, var(--good) 32%, rgba(255, 255, 255, .1)); box-shadow: 0 14px 34px -12px rgba(0, 0, 0, .75), 0 0 0 1px rgba(0, 0, 0, .25); transition: transform .3s var(--spring), border-color .3s, box-shadow .3s; animation: pillin .7s var(--spring) both; }
  @keyframes pillin { from { opacity: 0; transform: translateY(18px) scale(.9); } }
  .now:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--good) 60%, transparent); box-shadow: 0 18px 38px -12px rgba(0, 0, 0, .8), 0 0 0 1px rgba(0, 0, 0, .25); }
  .now:active { transform: scale(.97); }
  .now .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; opacity: .32; filter: saturate(1.15) blur(2px); transform: scale(1.1); transition: opacity .4s; }
  .now:hover .bg { opacity: .45; }
  .now::after { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(90deg, color-mix(in srgb, var(--bg) 85%, transparent), transparent 130%); }
  .orb { width: 9px; height: 9px; flex: none; border-radius: 50%; background: var(--good); }
  .tx { display: flex; align-items: baseline; gap: 9px; min-width: 0; }
  .now small { flex: none; color: var(--good); font-weight: 800; letter-spacing: .09em; text-transform: uppercase; font-size: 10px; }
  .now b { min-width: 0; font-size: 13.5px; font-weight: 700; color: #fff; }
  .ver { padding: 4px 14px 0; font-size: 11.5px; color: var(--faint); white-space: nowrap; }
</style>
