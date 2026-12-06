<script>
  import { magnet } from '../lib/magnet.js';
  import { onMount } from 'svelte';
  import { fly, slide, fade } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, api, toast, game, go, goBack, play, stop, toggleFavorite, toggleHidden, saveCollections, loadLibrary } from '../lib/state.svelte.js';
  import { hours, played, ago, bytes, date } from '../lib/util.js';
  import { glowFor } from '../lib/color.js';
  import { parallax, tilt, reveal } from '../lib/actions.js';
  import Cover from '../parts/Cover.svelte';
  import Icon from '../parts/Icon.svelte';
  import Count from '../parts/Count.svelte';
  import Toggle from '../parts/Toggle.svelte';
  import PlayButton from '../parts/PlayButton.svelte';

  const g = $derived(game(S.gameId));
  const live = $derived(S.running && g && S.running.id === g.id);
  const fav = $derived(g && S.favorites.includes(g.id));
  let tab = $state('overview'), ach = $state(null), news = $state(null), notes = $state(''), cfg = $state({ args: '', exePath: '', admin: false });
  let menu = $state(''), newCol = $state(''), saveT, tabs = $state([]);

  onMount(async () => {
    if (!g) return;
    glowFor(g);
    notes = await api('game:notes', g.id); cfg = await api('game:config', g.id);
    if (!g.nonSteam) { api('game:achievements', g.id).then((a) => (ach = a)); api('game:news', g.id).then((n) => (news = n)); }
  });
  const saveNotes = () => { clearTimeout(saveT); saveT = setTimeout(() => api('game:saveNotes', { id: g.id, text: notes }), 600); };
  async function saveCfg() { await api('game:saveConfig', { id: g.id, ...cfg }); toast("Launch options saved."); }
  async function pickExe() { const p = await api('dialog:exe'); if (p) cfg.exePath = p; }
  const inCol = (c) => (S.collections[c] || []).map(String).includes(g.id);
  async function toggleCol(c) { const l = (S.collections[c] || []).map(String); S.collections[c] = l.includes(g.id) ? l.filter((x) => x !== g.id) : [...l, g.id]; await saveCollections(); }
  async function addCol() { const n = newCol.trim(); if (!n || S.collections[n]) return; S.collections[n] = [g.id]; newCol = ''; await saveCollections(); }
  async function removeCol(c) { const before = S.collections[c]; delete S.collections[c]; await saveCollections(); toast('Deleted the collection ' + c + '.', '', { label: 'Undo', fn: async () => { S.collections[c] = before; await saveCollections(); } }); }
  const prog = $derived(g && S.progress[g.id]), PL = { downloading: 'Downloading', installing: 'Installing', updating: 'Updating', verifying: 'Verifying files', paused: 'Download paused', waiting: 'Waiting in the Steam queue' };
  const run = $derived(prog && (prog.a === 'downloading' || prog.a === 'updating'));
  const rate = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB/s' : b >= 1024 ? Math.round(b / 1024) + ' KB/s' : '');
  const dur = (s) => (s < 60 ? 'under a minute' : s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h' + (Math.round((s % 3600) / 60) ? ' ' + Math.round((s % 3600) / 60) + ' min' : ''));
  const dl = $derived(prog ? [prog.total ? bytes(prog.done || 0) + ' of ' + bytes(prog.total) : '', run && prog.speed ? rate(prog.speed) : '', run && prog.eta != null ? dur(prog.eta) + ' left' : ''].filter(Boolean).join('  ·  ') : '');
  async function removeNonSteam() { await api('nonsteam:remove', g.id); await loadLibrary(); goBack(); }
  const done = $derived(ach ? ach.filter((a) => a.achieved).length : 0);
  const pct = $derived(ach && ach.length ? Math.round((done / ach.length) * 100) : 0);
  const steamAct = (action) => api('game:steamAction', { id: g.id, action });
  const TABS = $derived([['overview', 'Overview'], ...(g && !g.nonSteam ? [['ach', 'Achievements' + (ach && ach.length ? ' ' + done + '/' + ach.length : '')], ['news', 'News']] : []), ['col', 'Collections'], ['opt', 'Options']]);
  const ti = $derived(Math.max(0, TABS.findIndex((t) => t[0] === tab)));
  let tabEls = $state([]);
  const ind = $derived(tabEls[ti] ? { x: tabEls[ti].offsetLeft, w: tabEls[ti].offsetWidth } : { x: 0, w: 0 });
</script>

{#if !g}
  <div class="page"><button class="btn" onclick={goBack}><Icon name="back" size={17} />Back</button><p class="muted" style="margin-top:16px">That game is no longer in your library.</p></div>
{:else}
  <div class="backbar"><button class="btn back glass" onclick={goBack}><Icon name="back" size={17} />Back</button></div>
  <div class="hero">
    <div class="bg" ><Cover {g} kind="hero" /></div>
    <div class="shade"></div>
  </div>
  <div class="page body">
    <div class="top">
      <div class="cap" style:view-transition-name={S.morph ? 'gcover' : null} in:fly={S.morph ? { duration: 0, opacity: 1 } : { y: 24, duration: 600, easing: expoOut }}><Cover {g} /></div>
      <div class="grow info">
        <div class="eyebrow st-line rise" class:ok={g.installed && !prog} style="--i:1"><i></i>{g.epic ? (prog ? 'Installing' : g.installed ? 'Epic Games' : 'Epic Games, not installed') : g.nonSteam ? 'Non-Steam game' : prog ? (g.installed ? 'Updating' : 'Installing') : g.installed ? 'Installed' : 'Not installed'}</div>
        <h1 class="rise" style="--i:2">{g.name}</h1>
        <div class="facts rise" style="--i:3"><span>{hours(played(g))} played</span><span>{g.lastPlayed ? 'Last played ' + ago(g.lastPlayed).toLowerCase() : 'Never played'}</span>{#if g.size}<span>{bytes(g.size)}</span>{/if}</div>
        {#if prog}
          <div class="dlp rise" style="--i:3">
            <div class="dh"><b>{PL[prog.a] || 'Working'}</b><span class="dpc">{Math.round(prog.p * 100)}%</span></div>
            <div class="dlbar" class:idle={!run}><i style="width:{Math.round(prog.p * 1000) / 10}%"></i></div>
            <div class="dd"><span>{dl || (prog.a === 'waiting' ? 'It starts when Steam gets to it.' : prog.a === 'paused' ? 'Resume it in Steam.' : '')}</span><button class="dl" onclick={() => go('downloads')}>All downloads</button></div>
          </div>
        {/if}
        <div class="row act rise" style="--i:4">
          <PlayButton {g} onInstall={() => (g.epic ? (S.epicInstall = g.id) : steamAct('install'))} />
          <button class="btn icon" class:fav aria-label={fav ? 'Remove from favorites' : 'Add to favorites'} title="Favorite" onclick={() => toggleFavorite(g.id)}><Icon name="star" size={18} /></button>
        </div>
      </div>
    </div>

    <div class="tabs rise" use:magnet style="--i:5">
      <div class="ind" style="transform: translateX({ind.x}px); width:{ind.w}px"></div>
      {#each TABS as [id, label], i}<button bind:this={tabEls[i]} class:on={tab === id} onclick={() => (tab = id)}>{label}</button>{/each}
    </div>

    {#key tab}
      <div in:fly={{ y: 16, duration: 500, easing: expoOut }}>
        {#if tab === 'overview'}
          <div class="stats">
            <div class="st rise" style="--i:6"><span class="faint">Time played</span><b><Count value={played(g) / 3600} format={(n) => (n < 10 ? n.toFixed(1) : Math.round(n)) + ' h'} /></b></div>
            <div class="st rise" style="--i:7"><span class="faint">Tracked here</span><b>{hours(g.seconds)}</b></div>
            <div class="st rise" style="--i:8"><span class="faint">Launches</span><b><Count value={g.launches || 0} /></b></div>
            {#if ach && ach.length}<div class="st rise" style="--i:9"><span class="faint">Achievements</span><b><Count value={pct} format={(n) => Math.round(n) + '%'} /></b></div>{/if}
          </div>
          <div class="sech notes"><h2>Notes</h2></div>
          <textarea rows="5" placeholder="Anything worth remembering about this game" bind:value={notes} oninput={saveNotes}></textarea>
        {:else if tab === 'ach'}
          {#if ach === null}<div class="achs">{#each Array(6) as _}<div class="skel" style="height:72px"></div>{/each}</div>
          {:else if !ach.length}<div class="muted">No achievements to show. The game may have none, or its stats are private.</div>
          {:else}
            <div class="prog"><div class="row"><b class="grow">{done} of {ach.length} unlocked</b><span class="muted">{pct}%</span></div><div class="track"><i style="width:{pct}%"></i></div></div>
            <div class="achs">{#each [...ach].sort((a, b) => b.achieved - a.achieved) as a, i}
              <div class="ach rise" class:off={!a.achieved} style="--i:{Math.min(i, 12)}">{#if a.icon}<img src={a.icon} alt="" />{/if}<div><b>{a.name}</b><div class="muted">{a.description}</div></div></div>{/each}</div>
          {/if}
        {:else if tab === 'news'}
          {#if news === null}<div class="skel" style="height:110px"></div>
          {:else if !news.length}<div class="muted">No news for this game.</div>
          {:else}{#each news as n, i}<button class="nw rise" style="--i:{i}" onclick={() => n.url && api('app:openUrl', n.url)}><div class="eyebrow">{date(n.date)}</div><b>{n.title}</b><p class="muted">{n.text}</p></button>{/each}{/if}
        {:else if tab === 'col'}
          <div class="opts">
            <div class="card og">
              {#each Object.keys(S.collections) as c (c)}
                <div class="or cr"><button class="ck" onclick={() => toggleCol(c)}><span class="box" class:on={inCol(c)}><Icon name="check" size={13} stroke={3} /></span><span class="ot"><b>{c}</b><span>{(S.collections[c] || []).length} {(S.collections[c] || []).length === 1 ? 'game' : 'games'}{inCol(c) ? ' · this game is in it' : ''}</span></span></button><button class="x" aria-label={'Delete ' + c} title="Delete collection" onclick={() => removeCol(c)}><Icon name="x" size={15} /></button></div>
              {:else}
                <div class="or"><div class="ot"><b>No collections yet</b><span>Collections group games your own way, like Co-op or Finished. Make one below.</span></div></div>
              {/each}
              <div class="or mk"><input class="oi" placeholder="New collection name" bind:value={newCol} onkeydown={(e) => e.key === 'Enter' && addCol()} /><button class="btn" disabled={!newCol.trim()} onclick={addCol}>Create and add this game</button></div>
            </div>
          </div>
        {:else if tab === 'opt'}
          <div class="opts">
            <div class="card og">
              <div class="or"><div class="ot"><b>Launch options</b><span>Extra arguments passed to the game when it starts.</span></div><input class="oi" bind:value={cfg.args} placeholder="-windowed -novid" spellcheck="false" /></div>
              <div class="or"><div class="ot"><b>Game file</b><span>Run a different file than the one Steam uses. Leave empty for the default.</span></div><div class="ob"><input class="oi" bind:value={cfg.exePath} placeholder="Default" spellcheck="false" /><button class="btn" onclick={pickExe}><Icon name="folder" size={16} />Browse</button></div></div>
              <div class="or"><div class="ot"><b>Run as administrator</b><span>Needed by a few older games and mods.</span></div><Toggle checked={cfg.admin} onchange={(v) => (cfg.admin = v)} /></div>
              <div class="or sv"><span class="faint">Saved for this game only.</span><button class="btn primary" onclick={saveCfg}>Save</button></div>
            </div>
            <div class="card og">
              {#if (!g.nonSteam || g.epic) && g.installed}
              <div class="or"><div class="ot"><b>Game folder</b><span>Open the install folder in Explorer.</span></div><button class="btn" onclick={() => api('game:openFolder', g.id)}><Icon name="folder" size={16} />Open</button></div>
              {#if !g.epic}<div class="or"><div class="ot"><b>Verify files</b><span>Have Steam check the game for damaged or missing files.</span></div><button class="btn" onclick={() => steamAct('verify')}>Verify</button></div>{/if}
              {/if}
              <div class="or"><div class="ot"><b>{S.hidden.includes(g.id) ? 'Hidden from your library' : 'Hide from library'}</b><span>Hidden games stay installed and can be shown again.</span></div><button class="btn" onclick={() => toggleHidden(g.id)}><Icon name="eye" size={16} />{S.hidden.includes(g.id) ? 'Unhide' : 'Hide'}</button></div>
              {#if !g.nonSteam && g.installed}<div class="or"><div class="ot"><b>Uninstall</b><span>Remove the game files from this PC.</span></div><button class="btn danger" onclick={() => steamAct('uninstall')}>Uninstall</button></div>{/if}
              {#if g.epic && g.installed && g.epicVia === 'legendary'}<div class="or"><div class="ot"><b>Uninstall</b><span>Remove the game files installed by SteamLite from this PC.</span></div><button class="btn danger" onclick={async () => { const r = await api('epic:uninstall', g.id); if (r && r.ok) { toast(g.name + ' was uninstalled.'); loadLibrary(); } else toast((r && r.error) || 'Could not uninstall it.', 'bad'); }}>Uninstall</button></div>{/if}
              {#if g.nonSteam && !g.epic}<div class="or"><div class="ot"><b>Remove</b><span>Take this game out of SteamLite. Its files are not deleted.</span></div><button class="btn danger" onclick={removeNonSteam}>Remove</button></div>{/if}
            </div>
          </div>
        {/if}
      </div>
    {/key}
  </div>
{/if}

<style>
  .hero { position: relative; height: 420px; overflow: hidden; -webkit-mask-image: linear-gradient(180deg, #000 50%, transparent 98%); mask-image: linear-gradient(180deg, #000 50%, transparent 98%); }
  .bg { position: absolute; inset: 0; will-change: transform; transform: scale(1.06); animation: heroin 1.5s .1s ease-out backwards; } @keyframes heroin { from { opacity: 0; } } .bg :global(img) { filter: saturate(1.05); }
  .shade { position: absolute; inset: 0; background: linear-gradient(0deg, var(--bg) 2%, color-mix(in srgb, var(--bg) 60%, transparent) 38%, transparent 75%), linear-gradient(180deg, color-mix(in srgb, var(--bg) 55%, transparent), transparent 30%); }
  .backbar { position: sticky; top: 14px; height: 0; z-index: 20; } .back { position: absolute; left: 100px; top: 40px; height: 36px; padding: 0 14px 0 10px; border-radius: 10px; font-size: 13px; }
  .body { margin-top: -200px; position: relative; z-index: 2; }
  .top { display: flex; gap: 36px; align-items: flex-end; }
  .cap { --rx: 0deg; --ry: 0deg; --mx: 50%; --my: 50%; --on: 0; position: relative; width: 200px; aspect-ratio: 2 / 3; border-radius: 10px; overflow: hidden; flex: none; background: var(--bg-raise); box-shadow: 0 0 0 1px #ffffff14, 0 24px 48px -24px #000c; }
  .info { padding-bottom: 4px; min-width: 0; }
  .st-line { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
  .st-line i { width: 7px; height: 7px; border-radius: 50%; background: var(--faint); } .st-line.ok i { background: var(--ok, #3ddc97); }
  h1 { font-size: 44px; font-weight: 700; letter-spacing: -0.03em; line-height: 1.05; margin: 10px 0 12px; }
  .facts { display: flex; flex-wrap: wrap; margin-bottom: 22px; color: var(--muted); font-size: 14px; } .facts span + span::before { content: ''; display: inline-block; width: 1px; height: 12px; margin: 0 14px; background: var(--line2); vertical-align: -1px; }
  .act { flex-wrap: wrap; } .btn.fav { color: var(--warn); } .btn.fav :global(path) { fill: var(--warn); } .btn.open { background: var(--s3); border-color: var(--line2); }
  .wrap { flex-wrap: wrap; }
  .opts { display: grid; gap: 16px; max-width: 760px; margin-top: 18px; } .og { padding: 2px 22px; display: block; border-radius: 12px; }
  .or { display: flex; align-items: center; justify-content: space-between; gap: 28px; padding: 16px 0; } .or + .or { border-top: 1px solid var(--line); }
  .ot { display: grid; gap: 3px; min-width: 0; } .ot b { font-weight: 600; } .ot span { font-size: var(--t-sm, 13px); color: var(--muted); }
  .oi { width: 260px; max-width: 100%; flex: none; } .ob { display: flex; gap: 8px; align-items: center; } .ob .oi { width: 200px; }
  .or.sv { justify-content: space-between; padding: 14px 0; } .or.sv span { font-size: 13px; }
  .cr { padding: 8px 0; } .or.mk { justify-content: flex-start; } .or.mk .oi { flex: 1; width: auto; }
  .ck { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 8px 10px; border-radius: 8px; text-align: left; font-weight: 600; transition: background .2s; } .ck:hover { background: var(--s2); }
  .box { width: 20px; height: 20px; border-radius: 6px; display: grid; place-items: center; border: 1.5px solid var(--line2); color: transparent; transition: background .25s, border-color .25s, transform .3s var(--spring); } .box.on { background: var(--glow); border-color: transparent; color: var(--accent-ink); transform: scale(1.06); }
  .x { width: 32px; height: 32px; display: grid; place-items: center; border-radius: 8px; color: var(--faint); transition: all .2s; } .x:hover { color: var(--bad); background: color-mix(in srgb, var(--bad) 14%, transparent); }
  .tabs { position: relative; display: flex; gap: 28px; margin: 38px 0 26px; border-bottom: 1px solid var(--line); }
  .tabs button { position: relative; z-index: 1; height: 44px; padding: 0 2px; color: var(--muted); font-weight: 600; font-size: 14px; transition: color .25s; } .tabs button.on, .tabs button:hover { color: var(--text); }
  .ind { position: absolute; bottom: -1px; left: 0; height: 2px; border-radius: 2px; background: var(--glow); transition: transform .5s var(--spring), width .4s var(--ease); }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); max-width: 760px; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  .st { display: grid; gap: 6px; padding: 20px 24px 20px 0; } .st + .st { padding-left: 24px; border-left: 1px solid var(--line); }
  .st span { font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; } .st b { font-size: 30px; font-weight: 700; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .sech.notes { margin: 30px 0 10px; } .sech.notes h2 { font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
  textarea { width: 100%; max-width: 760px; min-height: 120px; border-radius: 10px; }
  .prog { margin-bottom: 18px; display: grid; gap: 10px; max-width: 760px; } .track { height: 4px; border-radius: 4px; background: var(--s3); overflow: hidden; } .track i { display: block; height: 100%; border-radius: 4px; background: var(--glow); animation: grow 1.2s var(--ease); } @keyframes grow { from { width: 0 !important; } }
  .achs { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 0 28px; } .ach { display: flex; gap: 14px; padding: 14px 0; align-items: center; border-top: 1px solid var(--line); } .ach img { width: 48px; height: 48px; border-radius: 8px; } .ach.off { opacity: .45; } .ach.off img { filter: grayscale(1); }
  .nw { display: block; width: 100%; max-width: 760px; text-align: left; padding: 18px 12px; margin: 0 -12px; border-top: 1px solid var(--line); border-radius: 8px; transition: background .25s; } .nw:hover { background: var(--s1); } .nw b { font-size: 17px; display: block; margin: 4px 0; } .nw p { line-height: 1.55; }
  .dlp { margin: 18px 0 22px; max-width: 520px; display: grid; gap: 10px; }
  .dh { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; } .dh b { font-weight: 600; } .dpc { font-size: 17px; font-weight: 650; font-variant-numeric: tabular-nums; }
  .dlbar { height: 4px; border-radius: 3px; background: var(--s3); overflow: hidden; } .dlbar i { display: block; height: 100%; background: var(--play-solid, var(--accent)); transition: width 1s linear; } .dlbar.idle i { opacity: .45; }
  .dd { display: flex; justify-content: space-between; gap: 14px; align-items: baseline; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; white-space: pre-wrap; } .dl { color: var(--muted); text-decoration: underline; text-underline-offset: 3px; flex: none; } .dl:hover { color: var(--text); }
</style>
