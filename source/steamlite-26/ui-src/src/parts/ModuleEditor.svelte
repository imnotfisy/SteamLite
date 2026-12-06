<script>
  import { onMount, onDestroy } from 'svelte';
  import { S, api, toast } from '../lib/state.svelte.js';
  import { applyDraft, clearDraft, deriveTokens, slug, FONTS } from '../lib/modules.svelte.js';
  import { THEMES } from '../lib/themes.js';
  import { themeOpen } from '../lib/util.js';
  import Icon from './Icon.svelte';
  import Toggle from './Toggle.svelte';
  import MiniApp from './MiniApp.svelte';
  import ImageCrop from './ImageCrop.svelte';

  // Make or change a module. Everything you change shows on the real app straight away; nothing is kept until you press Save.
  let { id = '', onclose } = $props();
  let name = $state(''), author = $state(''), desc = $state(''), modId = $state(id);
  let c = $state({ bg: '#1A1D2A', text: '#E9EBF2', accent: '#8D99AE', accent2: '#A0AABB', play: '#3ddc97' });
  let page = $state(false), pageColour = $state('#2b2252'), angle = $state(160), radius = $state(12), font = $state('');
  let logo = $state(''), bgimg = $state(''), dim = $state(30), blur = $state(0), crop = $state(null);
  let base = $state(''), sbHide = $state([]), homeHide = $state([]), cover = $state(0), css = $state('');
  let warn = $state([]), errs = $state([]), loaded = $state(!id), saving = $state(false), T = 0;
  const SB = [['home', 'Home'], ['library', 'Library'], ['news', 'News'], ['stats', 'Stats']], HM = [['hero', 'The big game at the top'], ['stats', 'The number tiles'], ['recent', 'Recently played'], ['most', 'Most played'], ['favorites', 'Favorites'], ['news', 'News from your games']];

  const all = $derived(deriveTokens(c, { page: page ? pageColour : '', angle, radius, font }));
  // with a theme included you can keep its own colours: only the corners and the font are then set by this module
  const SHAPE = ['--r-xl', '--r-lg', '--r', '--r-sm', '--font'];
  const tokens = $derived(base ? Object.fromEntries(Object.entries(all).filter(([k]) => SHAPE.includes(k))) : all);       // with a theme included the colours are the theme's own
  const b64 = (d) => String(d || '').replace(/^data:[^,]+,/, '');
  const files = () => ({ ...(logo ? { 'assets/logo.png': b64(logo) } : {}), ...(bgimg ? { 'assets/bg.jpg': b64(bgimg) } : {}) });
  const manifest = $derived({
    schema: 1, base, id: modId || slug(name) || 'my-module', name: name || 'My module', version: '1.0.0', author, description: desc, tokens,
    editor: { ...c, radius, font }, ...(logo ? { logo: 'assets/logo.png' } : {}), ...(bgimg ? { background: { image: 'assets/bg.jpg', dim, blur } } : {}),
    layout: { sidebar: { hide: sbHide }, home: { hide: homeHide }, ...(cover ? { library: { coverSize: cover } } : {}) }, ...(css.trim() ? { css } : {})
  });

  onMount(async () => {
    if (!id) return;
    const r = await api('modules:get', id).catch(() => null); if (!r) { onclose && onclose(); return; }
    const m = r.manifest, t = m.tokens || {}, e = m.editor || {};
    name = m.name || ''; author = m.author || ''; desc = m.description || '';
    c = { bg: e.bg || t['--bg'] || c.bg, text: e.text || t['--text'] || c.text, accent: e.accent || t['--accent'] || c.accent, accent2: e.accent2 || t['--accent2'] || c.accent2, play: e.play || t['--play'] || c.play };
    radius = e.radius != null ? e.radius : (parseInt(t['--r']) || 12); font = e.font || '';
    const pg = String(t['--page'] || '').match(/^linear-gradient\(\s*(\d+)deg,\s*#[0-9a-f]{6},\s*(#[0-9a-f]{6})\s*\)$/i); if (pg) { page = true; angle = +pg[1]; pageColour = pg[2]; }
    if (m.logo && r.assets[m.logo.slice(7)]) logo = r.assets[m.logo.slice(7)];
    if (m.background && r.assets[m.background.image.slice(7)]) { bgimg = r.assets[m.background.image.slice(7)]; dim = m.background.dim; blur = m.background.blur; }
    sbHide = (m.layout && m.layout.sidebar && m.layout.sidebar.hide) || []; homeHide = (m.layout && m.layout.home && m.layout.home.hide) || []; cover = (m.layout && m.layout.library && m.layout.library.coverSize) || 0; css = m.css || '';
    base = m.base || ''; loaded = true;
  });
  // the draft shows on the app while you edit
  $effect(() => { if (!loaded) return; const m = JSON.parse(JSON.stringify(manifest)), f = files(); clearTimeout(T); T = setTimeout(async () => { const r = await api('modules:preview', { manifest: m, files: f }).catch(() => null); if (!r) return; errs = r.errors || []; warn = r.warnings || []; applyDraft(r.css, r.base); }, 220); });
  onDestroy(() => { clearTimeout(T); clearDraft(); });
  const flip = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  async function save() {
    saving = true; const r = await api('modules:save', { manifest: JSON.parse(JSON.stringify(manifest)), files: files() }).catch(() => null); saving = false;
    if (!r || !r.ok) { errs = (r && r.errors) || ['It could not be saved.']; return; }
    toast('Module saved.'); onclose && onclose(r.id);
  }
  const picked = (kind, d) => { crop = null; if (kind === 'logo') logo = d; else bgimg = d; };
</script>

<div class="ed">
  <header class="eh"><button class="btn sm" onclick={() => onclose && onclose()}><Icon name="back" size={15} />Back</button><div class="grow"><h2>{id ? 'Edit ' + (name || 'module') : 'Make a module'}</h2><div class="muted">Changes show on the app right now. Press Save to keep them.</div></div><button class="btn primary" disabled={saving || !loaded || !!errs.length} onclick={save}><Icon name="check" size={16} stroke={3} />Save</button></header>

  {#if loaded}
  <div class="cols">
    <div class="col">
      <section class="card"><h3>About</h3>
        <label>Name<input class="txt" maxlength="40" bind:value={name} placeholder="My look" /></label>
        <label>Your name<input class="txt" maxlength="40" bind:value={author} placeholder="Shown with the module" /></label>
        <label>What it does<input class="txt" maxlength="200" bind:value={desc} placeholder="A short line" /></label>
      </section>

      <section class="card"><h3>Theme</h3>
        <div class="muted sm">A module replaces the theme you picked. You can include one of the ready-made themes in it, and people who use your module get that theme.</div>
        <label>Include a theme<select class="txt" bind:value={base}><option value="">None (the plain look)</option>{#each THEMES.filter((t) => themeOpen(t.id) && t.id !== 'default') as t}<option value={t.id}>{t.name}</option>{/each}</select></label>
        {#if base}<div class="muted sm">The colours are the theme's own, so the Colours below are locked. Corners, font, pictures, layout and CSS (without colours) still apply. Choose None to pick your own colours.</div>{/if}
      </section>
      <section class="card" class:locked={!!base}><h3>Colours{#if base}<span class="lk">Locked by the theme</span>{/if}</h3>
        <div class="cg" inert={!!base}>
          {#each [['bg', 'Background'], ['text', 'Text'], ['accent', 'Accent'], ['accent2', 'Second accent'], ['play', 'Play button']] as [k, l]}<label class="cp"><input type="color" bind:value={c[k]} />{l}</label>{/each}
        </div>
        <div class="muted sm">Everything else (panels, lines, the sidebar, hover colours) is worked out from these five. A light background gives a light theme.</div>
        <label class="row2" inert={!!base}><Toggle checked={page} onchange={(v) => (page = v)} /> Fade the background into a second colour</label>
        {#if page}<div class="cg"><label class="cp"><input type="color" bind:value={pageColour} />Fade to</label><label class="sl">Angle<input type="range" min="0" max="360" bind:value={angle} /></label></div>{/if}
      </section>

      <section class="card"><h3>Shape and text</h3>
        <label class="sl">Corners<input type="range" min="0" max="26" bind:value={radius} /><span>{radius}px</span></label>
        <label>Font<select class="txt" bind:value={font}>{#each FONTS as [v, l]}<option value={v}>{l}</option>{/each}</select></label>
      </section>

      <section class="card"><h3>Pictures</h3>
        <div class="pics">
          <div class="pic"><div class="pv logo">{#if logo}<img src={logo} alt="" />{:else}<span class="muted">SteamLite logo</span>{/if}</div><div class="pb"><button class="btn sm" onclick={() => (crop = 'logo')}><Icon name="image" size={15} />{logo ? 'Change' : 'Use your own logo'}</button>{#if logo}<button class="lnk" onclick={() => (logo = '')}>Remove</button>{/if}</div></div>
          <div class="pic"><div class="pv bgp">{#if bgimg}<img src={bgimg} alt="" />{:else}<span class="muted">Background</span>{/if}</div><div class="pb"><button class="btn sm" onclick={() => (crop = 'bg')}><Icon name="image" size={15} />{bgimg ? 'Change' : 'Add a background'}</button>{#if bgimg}<button class="lnk" onclick={() => (bgimg = '')}>Remove</button>{/if}</div></div>
        </div>
        {#if bgimg}<label class="sl">Darken<input type="range" min="0" max="80" bind:value={dim} /><span>{dim}%</span></label><label class="sl">Blur<input type="range" min="0" max="24" bind:value={blur} /><span>{blur}px</span></label>{/if}
        <div class="muted sm">PNG, JPEG or WebP. Pictures are kept inside the module.</div>
      </section>
    </div>

    <div class="col">
      <section class="card"><h3>Preview</h3><div class="pvw"><MiniApp tokens={tokens} /></div></section>

      <section class="card"><h3>What shows</h3>
        <div class="muted sm">Turn off the parts of the app you do not use. Settings is always there.</div>
        <div class="lt"><b>Sidebar</b>{#each SB as [k, l]}<label class="row2"><Toggle checked={!sbHide.includes(k)} onchange={() => (sbHide = flip(sbHide, k))} /> {l}</label>{/each}</div>
        <div class="lt"><b>Home page</b>{#each HM as [k, l]}<label class="row2"><Toggle checked={!homeHide.includes(k)} onchange={() => (homeHide = flip(homeHide, k))} /> {l}</label>{/each}</div>
        <label class="sl">Library cover size<input type="range" min="0" max="260" step="2" value={cover || 176} oninput={(e) => (cover = +e.currentTarget.value)} /><span>{cover ? cover + 'px' : 'yours'}</span></label>
        {#if cover}<button class="lnk" onclick={() => (cover = 0)}>Use my own cover size</button>{/if}
      </section>

      <section class="card"><h3>Advanced: your own CSS</h3>
        <div class="muted sm">For people who know CSS. It can restyle anything in the app. It cannot run code, load anything from the internet or use fixed or sticky positions, and anything unsafe is removed. Use <code>asset(logo.png)</code> to use a picture from this module.</div>
        <textarea class="txt code" rows="7" spellcheck="false" bind:value={css} placeholder=".btn {'{'} letter-spacing: .03em; {'}'}"></textarea>
      </section>

      {#if errs.length || warn.length}
        <section class="card">{#each errs as e}<div class="bad">{e}</div>{/each}{#each warn as w}<div class="muted sm">{w}</div>{/each}</section>
      {/if}
    </div>
  </div>
  {:else}<div class="skel" style="height:200px"></div>{/if}
</div>

{#if crop === 'logo'}<ImageCrop title="Your logo" ratio={1} outW={256} outH={256} format="image/png" onsave={(d) => picked('logo', d)} onclose={() => (crop = null)} />{/if}
{#if crop === 'bg'}<ImageCrop title="Your background" ratio={1.78} outW={1600} outH={900} onsave={(d) => picked('bg', d)} onclose={() => (crop = null)} />{/if}

<style>
  .ed { display: grid; gap: 16px; } .eh { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; } h2 { font-size: 24px; letter-spacing: -0.02em; }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; align-items: start; } .col { display: grid; gap: 16px; min-width: 0; }
  .card { padding: 20px 22px; display: grid; gap: 14px; } h3 { font-size: 11.5px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--faint); }
  label { display: grid; gap: 6px; font-size: 13px; color: var(--muted); } .txt { width: 100%; height: 40px; } select.txt { padding: 0 12px; } textarea.txt { height: auto; padding: 12px; font: 12.5px/1.5 Consolas, monospace; resize: vertical; }
  .cg { display: flex; flex-wrap: wrap; gap: 12px 18px; align-items: center; } .cp { display: flex; align-items: center; gap: 8px; grid-auto-flow: column; } input[type=color] { width: 40px; height: 32px; padding: 0; border: 1px solid var(--line2); border-radius: 9px; background: none; cursor: pointer; }
  .sm { font-size: 12.5px; } .row2 { display: flex; align-items: center; gap: 12px; color: var(--text); font-size: 14px; } .sl { display: flex; align-items: center; gap: 12px; } .sl input[type=range] { flex: 1; accent-color: var(--glow); } .sl span { min-width: 44px; text-align: right; font-size: 12.5px; }
  .pics { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; } .pic { display: grid; gap: 10px; } .pv { height: 110px; border-radius: 12px; border: 1px dashed var(--line2); display: grid; place-items: center; overflow: hidden; background: var(--s1); } .pv img { width: 100%; height: 100%; object-fit: contain; } .pv.bgp img { object-fit: cover; } .pb { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .lnk { color: var(--glow); font-weight: 650; font-size: 13px; } .lnk:hover { text-decoration: underline; } .pvw { max-width: 420px; } .lt { display: grid; gap: 10px; } .lt b { font-size: 13.5px; } .bad { color: var(--bad); font-size: 13px; } code { font-family: Consolas, monospace; font-size: 12px; background: var(--s2); padding: 1px 6px; border-radius: 6px; }
  .row2 { display: flex; align-items: center; gap: 14px; margin-top: 10px; }
  .locked > :not(h3) { opacity: .4; pointer-events: none; } .lk { margin-left: 10px; font-size: 11.5px; font-weight: 700; padding: 2px 9px; border-radius: 999px; background: var(--s2); color: var(--muted); }
</style>
