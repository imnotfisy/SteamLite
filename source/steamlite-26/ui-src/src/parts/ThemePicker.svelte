<script>
  import { THEMES, GROUPS } from '../lib/themes.js';
  import { themeOpen, themeState, themeVisible } from '../lib/util.js';
  import Icon from './Icon.svelte';
  // The theme choices: each one is a small picture of the app in its own colours, so you can see what you are picking.
  let { cur = 'default', snow = true, locked = false, onpick, onsnow } = $props();
  let menu = $state('');
  const away = (e) => { if (menu && !e.target.closest('.tw')) menu = ''; };
  const groups = $derived(GROUPS.map(([id, label]) => ({ id, label, items: THEMES.filter((t) => t.group === id && themeVisible(t.id)) })).filter((g) => g.items.length));
  const label = (t) => (cur === t.id ? 'In use' : themeOpen(t.id) ? '' : themeState(t.id).note);
</script>

<svelte:window onpointerdown={away} onkeydown={(e) => e.key === 'Escape' && (menu = '')} />

<div class="tp" class:locked role="radiogroup" aria-label="Theme">
  {#each groups as g}
    <div class="gl">{g.label}</div>
    <div class="grid">
      {#each g.items as t (t.id)}
        <div class="tw">
          <button class="tc" class:on={cur === t.id} class:locked={!themeOpen(t.id)} role="radio" aria-checked={cur === t.id} disabled={!themeOpen(t.id) || locked} onclick={() => onpick && onpick(t.id)}>
            <span class="mini" style="background:{t.prev.bg}">
              <i class="rail" style="background:{t.prev.rail}"><u style="background:{t.prev.accent}"></u><u></u><u></u></i>
              <i class="main"><em class="top" style="background:{t.prev.card}"></em><em class="c1" style="background:{t.prev.card}"></em><em class="c2" style="background:{t.prev.card}"></em><em class="play" style="background:{t.prev.play}"></em></i>
              {#if cur === t.id}<span class="tick" aria-hidden="true"><Icon name="check" size={13} stroke={3} /></span>{/if}
            </span>
            <span class="meta"><b>{t.name}</b>{#if label(t)}<span class="pill" class:use={cur === t.id}>{label(t)}</span>{/if}</span>
            <small>{themeState(t.id).text || t.text}</small>
          </button>
          {#if t.menu && themeOpen(t.id) && !locked}
            <button class="dots" class:shift={cur === t.id} aria-label="{t.name} options" aria-haspopup="menu" aria-expanded={menu === t.id} onclick={(e) => { e.stopPropagation(); menu = menu === t.id ? '' : t.id; }}><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="3" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="13" cy="8" r="1.5"/></svg></button>
            {#if menu === t.id}
              <div class="tmenu glass" role="menu"><button role="menuitemcheckbox" aria-checked={snow} onclick={() => onsnow && onsnow(!snow)}><span class="cb" class:on={snow}>{#if snow}<Icon name="check" size={13} stroke={3} />{/if}</span>Snow</button></div>
            {/if}
          {/if}
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .tp.locked .tc { opacity: .45; cursor: not-allowed; filter: grayscale(.5); }
  .tp { display: grid; gap: 10px; }
  .gl { font-size: 11.5px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--faint); margin: 8px 0 -2px 2px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 16px; }
  .tw { position: relative; }
  .tc { width: 100%; display: grid; gap: 8px; align-content: start; text-align: left; padding: 10px 10px 16px; border-radius: var(--r-lg); background: var(--slab); border: 1px solid var(--line); transition: border-color .2s, transform .3s var(--spring), box-shadow .3s; }
  .tc:hover:not(:disabled) { transform: translateY(-3px); box-shadow: 0 18px 36px -22px #000; border-color: var(--line2); }
  .tc.on { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent), 0 18px 36px -24px var(--glow); }
  .tc.locked { opacity: .5; filter: grayscale(.85); cursor: not-allowed; }
  .mini { position: relative; display: block; aspect-ratio: 16 / 10; border-radius: 12px; overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.1); }
  .rail { position: absolute; left: 0; top: 0; bottom: 0; width: 15%; display: flex; flex-direction: column; align-items: center; gap: 7%; padding-top: 12%; } .rail u { display: block; width: 46%; aspect-ratio: 1; border-radius: 28%; background: rgba(255, 255, 255, 0.22); } .rail u:first-child { opacity: 1; }
  .main { position: absolute; left: 19%; right: 5%; top: 8%; bottom: 8%; } .main em { position: absolute; display: block; border-radius: 7px; opacity: .92; }
  .top { left: 0; top: 0; width: 55%; height: 13%; } .c1 { left: 0; top: 22%; width: 47%; height: 46%; } .c2 { left: 53%; top: 22%; width: 47%; height: 46%; } .play { left: 0; bottom: 0; width: 34%; height: 15%; border-radius: 999px !important; opacity: 1 !important; }
  .tick { position: absolute; top: 8px; right: 8px; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; background: var(--accent); color: var(--accent-ink); box-shadow: 0 4px 12px -2px rgba(0, 0, 0, .5); }
  .meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 4px; } .meta b { font-size: 15px; }
  .pill { font-size: 11.5px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: rgba(0, 0, 0, 0.45); color: #fff; white-space: nowrap; } .pill.use { background: color-mix(in srgb, var(--accent) 24%, transparent); color: var(--text); }
  small { padding: 0 4px; font-size: 12.5px; line-height: 1.45; color: var(--muted); }
  .dots { position: absolute; top: 18px; right: 18px; z-index: 3; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: rgba(0, 0, 0, 0.5); backdrop-filter: blur(6px); transition: background .15s, transform .2s var(--spring); } .dots:hover { background: rgba(0, 0, 0, 0.72); transform: scale(1.08); } .dots.shift { right: 42px; }
  .tmenu { position: absolute; top: 54px; right: 14px; z-index: 5; min-width: 150px; padding: 6px; border-radius: 14px; background: rgba(16, 18, 26, 0.96); box-shadow: var(--shadow-lg); } .tmenu button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 10px; font-weight: 600; text-align: left; } .tmenu button:hover { background: var(--s2); }
  .cb { width: 18px; height: 18px; border-radius: 6px; border: 2px solid var(--faint); display: grid; place-items: center; color: var(--accent-ink); } .cb.on { background: var(--accent); border-color: var(--accent); }
</style>
