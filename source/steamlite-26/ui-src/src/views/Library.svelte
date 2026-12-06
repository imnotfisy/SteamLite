<script>
  import { flip } from 'svelte/animate';
  import { onMount, onDestroy, tick, untrack } from 'svelte';
  import { fly, fade, slide } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, api, toast, openGame, loadLibrary, remember, bulk, saveCollections } from '../lib/state.svelte.js';
  import { played, bytes } from '../lib/util.js';
  import GameCard from '../parts/GameCard.svelte';
  import AddGame from '../parts/AddGame.svelte';
  import CollectionPicker from '../parts/CollectionPicker.svelte';
  import Icon from '../parts/Icon.svelte';
  import Seg from '../parts/Seg.svelte';

  let box;
  // ---- only the rows on screen (and a few above and below) are drawn, so a library of any size stays quick ----
  const GAPX = 20, GAPY = 26;
  let wrap = $state(null), W = $state(900), VH = $state(700), ST = $state(0), GT = $state(0), cardH = $state(0);
  const colCount = $derived(Math.max(1, Math.floor((W + GAPX) / (size + GAPX))));
  const cardW = $derived((W - (colCount - 1) * GAPX) / colCount);
  const rowH = $derived((cardH || cardW * 1.5 + 78) + GAPY);
  const CAP = 500;
  let shown = $state(CAP);
  $effect(() => { filter; sort; q; shown = CAP; });                                      // a new view starts with the first 500 again
  const part = $derived(list.length > shown ? list.slice(0, shown) : list);
  const totalRows = $derived(Math.ceil(part.length / colCount));
  const startRow = $derived(Math.max(0, Math.floor((ST - GT) / rowH) - 3));
  const endRow = $derived(Math.min(totalRows, Math.ceil((ST + VH - GT) / rowH) + 3));
  const slice = $derived(part.slice(startRow * colCount, endRow * colCount));
  $effect(() => { if (shown < list.length && endRow * colCount >= shown - colCount * 3) shown = Math.min(list.length, shown + CAP); });
  let measureNow = () => { };
  $effect(() => { wrap; if (wrap) queueMicrotask(() => measureNow()); });
  // the height of a card is measured once it is drawn (the row height follows it)
  $effect(() => { slice.length; size; colCount; const w = wrap; if (!w) return; tick().then(() => { const c = w.querySelector('.gc'); const h = c && c.parentElement ? Math.round(c.parentElement.getBoundingClientRect().height) : 0; if (h && Math.abs(h - untrack(() => cardH)) > 1) cardH = h; }); });

  // the games scroll one row at a time: the wheel moves to the next row, and a scroll that stops in between settles on the nearest row
  onMount(() => {
    const m = document.querySelector('main'); if (!m) return;
    let acc = 0, accT = 0, lastMove = 0, idle = 0, raf = 0;
    const head = () => (m.querySelector('.phead') || {}).offsetHeight || 0, maxTop = () => Math.max(0, m.scrollHeight - m.clientHeight);
    measureNow = () => {
      ST = m.scrollTop; VH = m.clientHeight;
      if (wrap) { W = wrap.clientWidth; const st = m.querySelector('.stretch'); if (!(st && (st.style.transform || st.style.getPropertyValue('--pull')))) GT = wrap.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop; }
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; measureNow(); }); };
    const stopFor = (r) => { const p = Math.round(GT + r * rowH - head() - 14); return Math.max(0, Math.min(maxTop(), p < 8 ? 0 : p)); };
    m.__snap = (d, cur) => {
      const now = performance.now(); acc = (now - accT > 200 ? 0 : acc) + d; accT = now;
      if (Math.abs(acc) < 30 || now - lastMove < 130) return null;
      const dir = acc > 0 ? 1 : -1; acc = 0;
      const rf = (cur + head() + 14 - GT) / rowH, r = dir > 0 ? Math.floor(rf + 0.02) + 1 : Math.ceil(rf - 0.02) - 1;
      let t = r < 0 ? 0 : stopFor(r); if (dir > 0 && t <= cur + 3) return null; if (dir < 0 && t >= cur - 3) { if (cur > 3 && r <= 0) t = 0; else return null; }
      lastMove = now; return t;
    };
    const settle = () => { clearTimeout(idle); if (!wrap) return; idle = setTimeout(() => { const rf = (m.scrollTop + head() + 14 - GT) / rowH, near = [0, stopFor(Math.max(0, Math.round(rf))), maxTop()]; let b = near[0]; for (const x of near) if (Math.abs(x - m.scrollTop) < Math.abs(b - m.scrollTop)) b = x; if (Math.abs(b - m.scrollTop) > 3) m.scrollTo({ top: b, behavior: 'smooth' }); }, 220); };
    const onScroll = () => { soon(); settle(); };
    m.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(soon); ro.observe(m); if (wrap) ro.observe(wrap);
    window.addEventListener('resize', soon); measureNow();
    return () => { delete m.__snap; clearTimeout(idle); cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('resize', soon); m.removeEventListener('scroll', onScroll); };
  });
  $effect(() => { if (S.focusSearch && box) { box.focus(); box.select(); S.focusSearch = false; } });
  let q = $state(''), filter = $state(S.ui.filter || 'all'), sort = $state(S.ui.sort || S.settings.defaultSort || 'recent'), adding = $state(false), spin = $state(false);
  let size = $state(Number((() => { try { return localStorage.getItem('sl-size'); } catch (e) { return null; } })()) || (S.mod && S.mod.layout && S.mod.layout.library && S.mod.layout.library.coverSize) || 176);
  $effect(() => { try { localStorage.setItem('sl-size', String(size)); } catch (e) { } });
  const cols = $derived(Object.keys(S.collections));
  const list = $derived.by(() => {
    let l = S.games.filter((g) => (filter === 'hidden' ? S.hidden.includes(g.id) : !S.hidden.includes(g.id)));
    if (filter === 'installed') l = l.filter((g) => g.installed);
    else if (filter === 'favorites') l = l.filter((g) => S.favorites.includes(g.id));
    else if (filter === 'nonsteam') l = l.filter((g) => g.nonSteam && !g.epic);
    else if (filter === 'epic') l = l.filter((g) => g.epic);
    else if (filter.startsWith('c:')) { const ids = (S.collections[filter.slice(2)] || []).map(String); l = l.filter((g) => ids.includes(g.id)); }
    const t = q.trim().toLowerCase(); if (t) l = l.filter((g) => g.name.toLowerCase().includes(t));
    const by = { name: (a, b) => a.name.localeCompare(b.name), played: (a, b) => played(b) - played(a), recent: (a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0), installed: (a, b) => (b.installed ? 1 : 0) - (a.installed ? 1 : 0) || a.name.localeCompare(b.name), size: (a, b) => (b.size || 0) - (a.size || 0) || a.name.localeCompare(b.name) };
    return [...l].sort(by[sort]);
  });
  const hasNon = $derived(S.games.some((g) => g.nonSteam && !g.epic)), hasEpic = $derived(S.games.some((g) => g.epic));
  const pick = () => { const pool = list.filter((g) => g.installed); if (pool.length) openGame(pool[Math.floor(Math.random() * pool.length)].id); else toast('No installed games match this view.'); };
  async function refresh() { spin = true; await loadLibrary(); setTimeout(() => (spin = false), 400); }
  const sorts = [['recent', 'Recently played'], ['name', 'A to Z'], ['installed', 'Installed first'], ['played', 'Most played'], ['size', 'Largest first']];
  const open = (u) => api('app:openUrl', u);
  const clear = () => { q = ''; filter = 'all'; };
  // the library remembers its sort and filter between runs (a filter for something that is gone falls back to All)
  $effect(() => { if ((filter.startsWith('c:') && !cols.includes(filter.slice(2))) || (filter === 'hidden' && !S.hidden.length) || (filter === 'nonsteam' && !hasNon) || (filter === 'epic' && !hasEpic)) filter = 'all'; });
  const focus = (n) => n.focus();
  let mounted = false; $effect(() => { const f = filter, s = sort; if (mounted) remember({ filter: f, sort: s }); });
  $effect(() => { S.visible = part.map((g) => g.id); });
  // storage: what the installed games take, and what is left on each drive
  let drives = $state([]);
  onMount(async () => { mounted = true; try { drives = await api('library:storage'); } catch (e) { } window.addEventListener('keydown', esc); });
  onDestroy(() => { window.removeEventListener('keydown', esc); S.sel = []; });
  const esc = (e) => { if (e.key === 'Escape' && S.sel.length) { S.sel = []; e.stopPropagation(); } };
  const inst = $derived(S.games.filter((g) => g.installed && !g.nonSteam && !S.hidden.includes(g.id))), used = $derived(inst.reduce((a, g) => a + (g.size || 0), 0));
  const storageLine = $derived(inst.length ? inst.length + ' installed, ' + bytes(used) + ' on disk' + (drives.length ? ', ' + drives.map((d) => bytes(d.free) + ' free on ' + d.drive.slice(0, 2).toUpperCase()).join(', ') : '') : '');
  // act on the games picked with Ctrl or Shift
  let colMenu = $state(false), fmenu = $state(false), pickCol = $state(''), mk = $state(false), mkName = $state('');
  async function makeCol() {
    if (!mk) return;                                   // Enter and the blur that follows it must not both run
    const n = mkName.trim(); mk = false; mkName = ''; if (!n) return;
    if (S.collections[n]) { filter = 'c:' + n; return; }
    S.collections[n] = []; filter = 'c:' + n; saveCollections();         // the view changes at once, the save follows
    toast('Created the collection ' + n + '.');
  }
  const VIEWS = $derived([['all', 'All'], ['installed', 'Installed'], ['favorites', 'Favorites'], ...(hasEpic ? [['epic', 'Epic Games']] : []), ...(hasNon ? [['nonsteam', 'Non-Steam']] : []), ...(S.hidden.length ? [['hidden', 'Hidden']] : [])]);
  const count = (id) => {
    const vis = S.games.filter((g) => !S.hidden.includes(g.id));
    if (id === 'all') return vis.length; if (id === 'installed') return vis.filter((g) => g.installed).length; if (id === 'favorites') return vis.filter((g) => S.favorites.includes(g.id)).length;
    if (id === 'nonsteam') return vis.filter((g) => g.nonSteam && !g.epic).length; if (id === 'epic') return vis.filter((g) => g.epic).length; if (id === 'hidden') return S.games.length - vis.length;
    const ids = (S.collections[id.slice(2)] || []).map(String); return vis.filter((g) => ids.includes(g.id)).length;
  };
  let ren = $state(null);
  async function renameCol(old) {
    const n = (ren || '').trim(); ren = null; if (!n || n === old) return;
    if (S.collections[n]) { toast('A collection called ' + n + ' already exists.', 'bad'); return; }
    const l = S.collections[old]; const next = {}; for (const k of Object.keys(S.collections)) next[k === old ? n : k] = k === old ? l : S.collections[k];
    S.collections = next; filter = 'c:' + n; await saveCollections();
  }
  async function dropCol(c) {
    const before = S.collections[c]; delete S.collections[c]; filter = 'all'; await saveCollections();
    toast('Deleted the collection ' + c + '.', '', { label: 'Undo', fn: async () => { S.collections[c] = before; await saveCollections(); } });
  }
  // the filters menu closes when you click anywhere else or press Escape
  const away = (e) => { if (fmenu && !e.target.closest('.fwrap')) fmenu = false; };
  async function addToCol(c) {
    const before = (S.collections[c] || []).map(String), ids = [...S.sel];
    S.collections[c] = [...new Set([...before, ...ids])]; await saveCollections(); colMenu = false; S.sel = [];
    toast('Added ' + ids.length + (ids.length === 1 ? ' game' : ' games') + ' to ' + c + '.', '', { label: 'Undo', fn: async () => { S.collections[c] = before; await saveCollections(); } });
  }
</script>

{#if pickCol}<CollectionPicker name={pickCol} onclose={() => (pickCol = '')} />{/if}
<svelte:window onpointerdown={away} onkeydown={(e) => e.key === 'Escape' && (fmenu = false)} />
<div class="page">
  <div class="phead">
  <div class="head rise" style="--i:0">
    <div><h1 class="title">Your library <span class="count">{list.length} {list.length === 1 ? 'game' : 'games'}</span></h1>{#if storageLine}<div class="stor faint">{storageLine}</div>{/if}</div>
    <div class="row">
      <button class="btn" onclick={pick} title="Opens a random installed game from this view"><Icon name="shuffle" size={18} />Random game</button>
      <button class="btn" onclick={() => (adding = true)}><Icon name="plusbox" size={18} />Add game</button>
      <button class="btn icon" aria-label="Refresh library" onclick={refresh}><span class:spin><Icon name="reload" size={18} /></span></button>
    </div>
  </div>

  <div class="bar glass rise" style="--i:1">
    <div class="search"><Icon name="search" size={18} /><input placeholder="Search games (press /)" aria-label="Search your library" bind:this={box} bind:value={q} onkeydown={(e) => { if (e.key === 'Escape') { q = ''; box.blur(); } }} /></div>
    <div class="fwrap">
      <button class="btn fbtn" class:open={fmenu} aria-haspopup="true" aria-expanded={fmenu} onclick={() => (fmenu = !fmenu)}><Icon name="sliders" size={17} />Filters<span class="cur">{(sorts.find((x) => x[0] === sort) || [])[1]}</span></button>
      {#if fmenu}
        <div class="fmenu glass" role="menu" transition:fly={{ y: -10, duration: 260, easing: expoOut }}>
          <div class="fh">Sort by</div>
          {#each sorts as [v, name]}<button class="fi" class:on={sort === v} role="menuitemradio" aria-checked={sort === v} onclick={() => { sort = v; }}><span class="ck">{#if sort === v}<Icon name="check" size={15} stroke={3} />{/if}</span>{name}</button>{/each}
          <div class="sep"></div>
          <div class="fh">Cover size</div>
          <label class="size" title="Cover size"><Icon name="grid" size={16} /><input type="range" min="130" max="260" step="2" bind:value={size} style="--p:{((size - 130) / 130) * 100}%" aria-label="Cover size" /></label>
        </div>
      {/if}
    </div>
  </div>
  <div class="views rise" style="--i:2">
    <div class="vt">
      {#each VIEWS as [id, label] (id)}<button class="v" class:on={filter === id} onclick={() => (filter = id)}>{label}<i>{count(id)}</i></button>{/each}
    </div>
    <span class="vsep" aria-hidden="true"></span>
    <div class="cs">
      {#each cols as c (c)}<button class="cp" class:on={filter === 'c:' + c} onclick={() => (filter = 'c:' + c)}>{c}<i>{count('c:' + c)}</i></button>{/each}
      {#if mk}<input class="chipin" placeholder="Name it, then Enter" bind:value={mkName} use:focus onkeydown={(e) => { if (e.key === 'Enter') makeCol(); else if (e.key === 'Escape') { mk = false; mkName = ''; } }} onblur={makeCol} />{:else}<button class="cp new" onclick={() => (mk = true)}><Icon name="plus" size={14} stroke={2.4} />New</button>{/if}
    </div>
    {#if !S.sel.length}<span class="pickhint faint">Hold Ctrl or Shift and click games to pick several</span>{/if}
  </div>
  {#if filter.startsWith('c:')}
    {@const cn = filter.slice(2)}
    <div class="strip" transition:slide={{ duration: 320, easing: expoOut }}>
      <div class="sn">
        {#if ren !== null}<input class="rin" bind:value={ren} use:focus onkeydown={(e) => { if (e.key === 'Enter') renameCol(cn); else if (e.key === 'Escape') ren = null; }} onblur={() => renameCol(cn)} />{:else}<b>{cn}</b>{/if}
        <span class="faint">{count(filter)} {count(filter) === 1 ? 'game' : 'games'}</span>
      </div>
      <div class="sa">
        <button class="btn primary" onclick={() => (pickCol = cn)}><Icon name="plus" size={16} stroke={2.4} />Add games</button>
        <button class="btn" onclick={() => (ren = cn)}>Rename</button>
        <button class="btn danger" title="The games stay in your library" onclick={() => dropCol(cn)}>Delete</button>
      </div>
    </div>
  {/if}
  </div>

  {#if S.libLoading && !S.games.length}
    <div class="loading" role="status"><span class="spinner"></span>Loading your library from Steam...</div>
    <div class="grid" style="--size:{size}px">{#each Array(12) as _}<div class="skel" style="aspect-ratio:2/3"></div>{/each}</div>
  {:else if S.libError && !S.games.length}
    <div class="none"><Icon name="refresh" size={30} /><h3>Your library did not load</h3><p class="muted">{S.libError}</p><div class="row"><button class="btn primary" onclick={refresh}>Try again</button></div></div>
  {:else if !S.games.length}
    <div class="none"><Icon name="library" size={30} /><h3>No games found</h3><p class="muted">Steam returned no games for this account. If your profile is private, SteamLite cannot see them. Set "Game details" to Public in Steam, then refresh.</p>
      <div class="row"><button class="btn primary" onclick={() => open('https://steamcommunity.com/my/edit/settings?tab=privacy')}>Open Steam privacy settings</button><button class="btn" onclick={refresh}>Refresh library</button></div></div>
  {:else if !list.length}
    <div class="none"><Icon name="search" size={30} /><h3>{q ? 'No games match "' + q + '"' : 'No games in this view'}</h3><p class="muted">{q ? 'Check the spelling, or search with fewer words.' : filter.startsWith('c:') ? 'This collection is empty. Choose which games go in it.' : 'Try a different filter.'}</p><div class="row">{#if filter.startsWith('c:') && !q}<button class="btn primary" onclick={() => (pickCol = filter.slice(2))}><Icon name="plus" size={16} stroke={2.4} />Add games</button>{/if}<button class="btn" onclick={clear}>Show all games</button></div></div>
  {:else}
    {#key filter + sort}<div class="vwrap" bind:this={wrap}><div class="grid" style="--size:{size}px; grid-template-columns: repeat({colCount}, minmax(0, 1fr)); padding-top:{startRow * rowH}px; padding-bottom:{Math.max(0, totalRows - endRow) * rowH}px">{#each slice as g, k (g.id)}<div animate:flip={{ duration: list.length > 400 ? 0 : 400 }}><GameCard {g} i={k} /></div>{/each}</div></div>{/key}
  {/if}
</div>
{#if S.sel.length}
  <div class="selbar glass" role="toolbar" aria-label="Selected games" in:fly={{ y: 20, duration: 360, easing: expoOut }} out:fade={{ duration: 160 }}>
    <b>{S.sel.length} selected</b>
    <button class="btn sm" onclick={() => bulk('fav', S.sel)}><Icon name="star" size={15} />Favorite</button>
    <button class="btn sm" onclick={() => bulk('hide', S.sel)}><Icon name="eye" size={15} />Hide</button>
    <span class="colwrap"><button class="btn sm" class:open={colMenu} onclick={() => (colMenu = !colMenu)}><Icon name="layers" size={15} />Collection</button>
      {#if colMenu}<div class="colmenu glass">{#each cols as c}<button onclick={() => addToCol(c)}>{c}</button>{:else}<span class="faint">No collections yet. Make one on a game page.</span>{/each}</div>{/if}</span>
    <button class="btn sm" onclick={() => (S.sel = [])}>Clear</button>
  </div>
{/if}
{#if adding}<AddGame onclose={() => (adding = false)} />{/if}

<style>
  .head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 22px; } .count { font-size: 18px; font-weight: 600; color: var(--faint); margin-left: 8px; letter-spacing: 0; }
  .bar { position: relative; z-index: 20; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding: 8px; border-radius: 18px; margin-bottom: 14px; background: rgba(14, 16, 22, 0.7); }
  .search { flex: 1 1 220px; min-width: 180px; display: flex; align-items: center; gap: 10px; padding-left: 14px; color: var(--faint); border-radius: 12px; transition: color .2s; } .search:focus-within { color: var(--glow); } .search input { flex: 1; border: 0 !important; background: transparent !important; box-shadow: none !important; height: 40px; padding: 0; color: var(--text); }
  .seg { display: flex; padding: 3px; gap: 2px; border-radius: 12px; background: var(--s1); } .seg button { height: 34px; padding: 0 14px; border-radius: 9px; color: var(--muted); font-weight: 600; font-size: 13px; transition: all .25s var(--ease); } .seg button:hover { color: var(--text); } .seg button.on { background: var(--s3); color: var(--text); box-shadow: inset 0 1px 0 #ffffff14, 0 4px 14px -6px #000; }
  .fwrap { position: relative; margin-left: auto; } .fbtn { gap: 8px; } .fbtn .cur { color: var(--muted); font-weight: 500; padding-left: 8px; border-left: 1px solid var(--line2); } .fbtn.open { border-color: var(--accent); }
  .fmenu { position: absolute; right: 0; top: calc(100% + 10px); z-index: 30; width: 250px; padding: 8px; border-radius: 18px; background: rgba(16, 18, 26, 0.95); box-shadow: var(--shadow-lg); display: grid; gap: 2px; transform-origin: top right; }
  .fh { padding: 8px 10px 4px; font-size: 11.5px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--faint); }
  .fi { display: flex; align-items: center; gap: 8px; padding: 9px 10px; border-radius: 11px; text-align: left; font-weight: 600; color: var(--muted); transition: background .15s, color .15s; } .fi:hover { background: var(--s2); color: var(--text); } .fi.on { color: var(--text); } .fi .ck { width: 18px; color: var(--glow); display: grid; }
  .sep { height: 1px; background: var(--line); margin: 6px 4px; }
  .size { display: flex; align-items: center; gap: 12px; padding: 6px 10px 10px; color: var(--faint); }
  .size input { -webkit-appearance: none; appearance: none; flex: 1; min-width: 0; height: 20px; background: transparent; cursor: pointer; --p: 50%; }
  .size input::-webkit-slider-runnable-track { height: 6px; border-radius: 6px; background: linear-gradient(90deg, var(--glow) var(--p), var(--s3) var(--p)); }
  .size input::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; margin-top: -5px; border-radius: 50%; background: #fff; border: 0; box-shadow: 0 2px 8px rgba(0, 0, 0, .5), 0 0 0 3px color-mix(in srgb, var(--glow) 40%, transparent); transition: transform .15s var(--ease); }
  .size input:hover::-webkit-slider-thumb { transform: scale(1.15); }
  .chipin { height: 32px; width: 200px; border-radius: 10px; padding: 0 12px; font-size: 13px; font-weight: 600; background: var(--s2); border: 1px solid var(--accent); box-shadow: none; transition: none; } .chipin:focus { box-shadow: none; border-color: var(--accent); } .chipin::placeholder { color: var(--faint); font-weight: 500; }
  .views { display: flex; align-items: center; gap: 18px; border-bottom: 1px solid var(--line); margin-bottom: 18px; min-width: 0; }
  .vsep { width: 1px; height: 22px; background: var(--line2); flex: none; align-self: center; margin-bottom: 1px; }
  .views .cs { flex: 1; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding: 2px 2px 2px 0; margin-bottom: 1px; } .views .cs::-webkit-scrollbar { display: none; } .cp, .chipin { flex: none; } .views .pickhint { flex: none; margin-left: auto; }
  .vt { display: flex; gap: 4px; }
  .v { position: relative; padding: 10px 14px 12px; font-weight: 600; color: var(--muted); display: inline-flex; align-items: baseline; gap: 7px; transition: color .2s; } .v:hover { color: var(--text); }
  .v i { font-style: normal; font-size: var(--t-xs); font-weight: 600; color: var(--faint); font-variant-numeric: tabular-nums; }
  .v::after { content: ''; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 2px; border-radius: 2px; background: var(--accent); transform: scaleX(0); transition: transform .3s var(--spring); }
  .v.on { color: var(--text); } .v.on::after { transform: scaleX(1); } .v.on i { color: var(--muted); }
  .cols { display: flex; align-items: center; gap: 14px; margin-bottom: 18px; min-width: 0; }
  .cl { font-size: var(--t-xs); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--faint); flex: none; }
  .cs { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; min-width: 0; }
  .cp { height: 32px; padding: 0 14px; border-radius: 10px; display: inline-flex; align-items: center; gap: 8px; font-weight: 600; font-size: 13px; color: var(--muted); background: var(--s1); border: 1px solid var(--line); transition: color .2s, background .2s, border-color .2s; }
  .cp:hover { color: var(--text); background: var(--s2); } .cp i { font-style: normal; font-size: 12px; color: var(--faint); font-variant-numeric: tabular-nums; }
  .cp.on { color: var(--text); background: var(--s2); border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); } .cp.on i { color: var(--muted); }
  .cp.new { border-style: dashed; background: transparent; gap: 6px; }
  .strip { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 14px 18px; margin-bottom: 22px; border-radius: 14px; background: var(--s1); border: 1px solid var(--line); }
  .sn { display: flex; align-items: baseline; gap: 12px; min-width: 0; } .sn b { font-size: var(--t-lg); font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rin { height: 36px; width: 240px; font-size: var(--t-md); font-weight: 600; }
  .sa { display: flex; gap: 8px; flex: none; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 26px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--size), 1fr)); gap: 26px 20px; }
  .none { display: grid; justify-items: center; gap: 8px; padding: 80px 0; color: var(--faint); text-align: center; } .none h3 { color: var(--text); font-size: var(--t-lg); } .none p { max-width: 460px; } .none .row { margin-top: 8px; }
  .loading { display: flex; align-items: center; gap: 10px; color: var(--muted); margin-bottom: 16px; } .spinner { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--line2); border-top-color: var(--accent); animation: sp .9s linear infinite; }
  .btn.icon > span { display: inline-flex; } .spin { display: inline-flex; animation: sp .8s var(--ease); } @keyframes sp { to { transform: rotate(360deg); } }
  .stor { margin-top: 4px; font-size: var(--t-sm); } .pickhint { margin-left: auto; align-self: center; font-size: var(--t-xs); }
  .selbar { position: fixed; z-index: 60; left: calc(50% + 38px); bottom: 26px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; padding: 10px 12px 10px 20px; border-radius: 18px; background: var(--rail); border: 1px solid var(--line2); box-shadow: 0 24px 60px -18px #000; white-space: nowrap; } .selbar b { margin-right: 8px; }
  .colwrap { position: relative; } .colmenu { position: absolute; bottom: 46px; left: 0; min-width: 200px; max-height: 260px; overflow: auto; display: grid; padding: 6px; border-radius: 14px; background: var(--rail); border: 1px solid var(--line2); box-shadow: var(--shadow-lg); }
  .colmenu button { text-align: left; padding: 9px 12px; border-radius: 9px; font-weight: 600; } .colmenu button:hover { background: var(--s2); } .colmenu span { padding: 9px 12px; font-size: var(--t-sm); }
</style>
