<script>
  import { onMount } from 'svelte';
  import { fly, fade, slide } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, api, openPlayer, toast } from '../lib/state.svelte.js';
  import { escape } from '../lib/actions.js';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';

  let list = $state(null), priv = $state(false), q = $state(''), badges = $state({}), busy = $state(false), tab = $state('online');
  let code = $state(''), found = $state(null), finding = $state(false), adding = $state(false), copied = $state(false);
  const close = () => { S.friendsOpen = false; };
  async function load(force = false) {
    busy = true;
    const r = await api('friends:list', { force }).catch(() => null);
    busy = false;
    if (!r) { list = []; return; }
    priv = !!r.private; list = r.friends || [];
    if (list.length) api('friends:badges', list.slice(0, 80).map((f) => f.steamid)).then((b) => { badges = b || {}; }).catch(() => { });
  }
  onMount(() => { load(); const t = setInterval(() => load(), 60000); return () => clearInterval(t); });

  const isOn = (f) => f.state > 0 || !!f.game;
  const all = $derived(list || []);
  const inTab = $derived(tab === 'online' ? all.filter(isOn) : tab === 'sl' ? all.filter((f) => badges[f.steamid]) : all);
  const shown = $derived(inTab.filter((f) => !q.trim() || f.name.toLowerCase().includes(q.trim().toLowerCase())));
  const playing = $derived(shown.filter((f) => f.game));
  const here = $derived(shown.filter((f) => !f.game && f.state > 0));
  const away = $derived(shown.filter((f) => !f.game && f.state === 0).sort((a, b) => (b.lastOff || 0) - (a.lastOff || 0)));
  const nOn = $derived(all.filter(isOn).length), nSl = $derived(all.filter((f) => badges[f.steamid]).length);
  const TABS = $derived([['online', 'Online', nOn], ['all', 'All', all.length], ['sl', 'SteamLite', nSl]]);

  const states = ['Offline', 'Online', 'Busy', 'Away', 'Snoozing', 'Online', 'Online'];
  const word = (f) => states[f.state] || 'Online';
  // how long ago, short: 5m, 3h, 2d, 4mo
  const since = (t) => { if (!t) return ''; const m = Math.max(1, Math.round((Date.now() / 1000 - t) / 60)); if (m < 60) return m + 'm'; const h = Math.round(m / 60); if (h < 24) return h + 'h'; const d = Math.round(h / 24); return d < 60 ? d + 'd' : Math.round(d / 30) + 'mo'; };
  const initial = (n) => ((n || '?').trim()[0] || '?').toUpperCase();
  const owned = (f) => (f.game ? S.games.find((g) => g.name === f.game) : null);

  async function find() {
    const c = code.trim(); if (!c) return; finding = true; found = null;
    const r = await api('friends:find', c).catch(() => null); finding = false;
    if (!r || !r.ok) return toast((r && r.error) || 'Could not search right now.', 'bad');
    found = r.found || []; if (!found.length) toast('No SteamLite player has that code.', 'bad');
  }
  async function copyMine() { if (!S.me || !S.me.code) return; await api('app:copyText', S.me.code).catch(() => { }); copied = true; setTimeout(() => (copied = false), 1400); }
  const open = (f) => openPlayer(f.uid ? { uid: f.uid, name: f.name } : { steamid: f.steamid, name: f.name });
  const focus = (n) => n.focus();
</script>

<div class="scrim" role="presentation" onclick={close} use:escape={close} transition:fade={{ duration: 160 }}></div>
<aside class="panel" aria-label="Friends" transition:fly={{ x: 420, duration: 420, easing: expoOut, opacity: 1 }}>
  <header>
    <h2>Friends</h2>
    <div class="hb">
      <button class="ib" class:on={adding} aria-label="Find a SteamLite player" title="Find a SteamLite player by code" onclick={() => (adding = !adding)}><Icon name="userplus" size={18} /></button>
      <button class="ib" class:spin={busy} aria-label="Refresh" title="Refresh" onclick={() => load(true)}><Icon name="reload" size={17} /></button>
      <button class="ib" aria-label="Close friends" title="Close" onclick={close}><Icon name="x" size={17} /></button>
    </div>
  </header>

  {#if adding}
    <div class="add" transition:slide={{ duration: 300, easing: expoOut }}>
      <div class="at"><b>Find a SteamLite player</b>{#if S.me && S.me.code}<button class="mine" title="Copy your friend code" onclick={copyMine}>{copied ? 'Copied' : 'Your code: ' + S.me.code}<Icon name={copied ? 'check' : 'copy'} size={13} /></button>{/if}</div>
      <div class="finder"><input placeholder="Their friend code" aria-label="Friend code" bind:value={code} use:focus spellcheck="false" onkeydown={(e) => e.key === 'Enter' && find()} /><button class="btn sm primary" disabled={finding || !code.trim()} onclick={find}>{finding ? 'Looking' : 'Find'}</button></div>
      {#if found && found.length}{#each found as f}<button class="row res" onclick={() => open(f)}><span class="av">{#if f.avatar}<img src={f.avatar} alt="" />{:else}<b>{initial(f.name)}</b>{/if}</span><span class="nm"><span class="ellipsis">{f.name}</span><small>View profile</small></span></button>{/each}{/if}
    </div>
  {/if}

  <nav class="tabs" aria-label="Friend lists">
    {#each TABS as [id, label, n] (id)}<button class:on={tab === id} onclick={() => (tab = id)}>{label}<i>{n}</i></button>{/each}
  </nav>
  <div class="search"><Icon name="search" size={16} /><input placeholder="Search friends" aria-label="Search friends" bind:value={q} />{#if q}<button class="clr" aria-label="Clear search" onclick={() => (q = '')}><Icon name="x" size={14} /></button>{/if}</div>

  <div class="body">
    {#if list === null}{#each Array(6) as _}<div class="sk"></div>{/each}
    {:else if priv}<div class="empty"><Icon name="eye" size={26} /><b>Your friends list is private</b><span>Set "Friends list" to Public in your Steam privacy settings, then press refresh.</span></div>
    {:else if !all.length}<div class="empty"><Icon name="user" size={26} /><b>No friends to show yet</b><span>Add friends on Steam and they appear here. You can also find a SteamLite player by their code with the button above.</span></div>
    {:else if !shown.length}<div class="empty"><Icon name="users" size={26} /><b>{q ? 'No friend called "' + q + '"' : tab === 'online' ? 'Nobody is online' : tab === 'sl' ? 'No SteamLite players yet' : 'No friends'}</b><span>{tab === 'online' && !q ? 'Open the All tab to see everyone.' : tab === 'sl' && !q ? 'Friends who use SteamLite show here.' : ''}</span></div>
    {:else}
      {#if playing.length}
        <div class="gh">Playing now</div>
        {#each playing as f (f.steamid)}
          {@const g = owned(f)}
          <button class="play" onclick={() => open(f)}>
            <span class="art">{#if g}<Cover {g} />{:else}<b>{initial(f.game)}</b>{/if}</span>
            <span class="pi">
              <span class="who"><span class="av sm">{#if f.avatar}<img src={f.avatar} alt="" draggable="false" />{:else}<b>{initial(f.name)}</b>{/if}</span><span class="ellipsis">{f.name}</span></span>
              <span class="game ellipsis">{f.game}</span>
              <small>{g ? 'You own this game' : 'Not in your library'}</small>
            </span>
          </button>
        {/each}
      {/if}
      {#snippet person(f)}
        <button class="row" onclick={() => open(f)}>
          <span class="av" class:off={!isOn(f)}>{#if f.avatar}<img src={f.avatar} alt="" draggable="false" />{:else}<b>{initial(f.name)}</b>{/if}<i class="st" class:on={isOn(f)}></i></span>
          <span class="nm"><span class="ellipsis">{f.name}</span><small class="ellipsis">{isOn(f) ? word(f) : f.lastOff ? 'Last online ' + since(f.lastOff) + ' ago' : 'Offline'}</small></span>
          {#if badges[f.steamid]}<span class="sl" title="Has a SteamLite profile">SL</span>{/if}{#if badges[f.steamid] === 2}<span class="dd" title="Shows a Discord name on their profile"><img src="/discord/symbol-white.svg" alt="" draggable="false" /></span>{/if}
        </button>
      {/snippet}
      {#if here.length}<div class="gh">Online <span>{here.length}</span></div>{#each here as f (f.steamid)}{@render person(f)}{/each}{/if}
      {#if away.length}<div class="gh">Offline <span>{away.length}</span></div>{#each away as f (f.steamid)}{@render person(f)}{/each}{/if}
    {/if}
  </div>
</aside>

<style>
  .scrim { position: fixed; inset: 0; z-index: 54; background: rgba(6, 7, 12, 0.22); }
  .panel { position: fixed; top: 0; right: 0; bottom: 0; z-index: 55; width: 400px; max-width: 100vw; display: flex; flex-direction: column; padding: 52px 0 0; background: color-mix(in srgb, var(--bg-raise) 52%, transparent); backdrop-filter: blur(22px) saturate(1.2); -webkit-backdrop-filter: blur(22px) saturate(1.2); border-left: 1px solid var(--line2); box-shadow: -30px 0 60px -30px #000; }
  header { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px 10px 26px; }
  h2 { font-size: 26px; font-weight: 650; letter-spacing: -0.02em; margin: 0; }
  .hb { display: flex; gap: 2px; }
  .ib { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; color: var(--muted); transition: background .15s, color .15s; } .ib:hover, .ib.on { background: var(--s2); color: var(--text); }
  .spin :global(svg) { animation: sp .9s linear infinite; } @keyframes sp { to { transform: rotate(360deg); } }

  .add { margin: 0 20px 6px; padding: 14px 16px; border-radius: 14px; background: var(--s1); border: 1px solid var(--line); display: grid; gap: 10px; }
  .at { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; } .at b { font-weight: 600; }
  .mine { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); padding: 3px 8px; margin: -3px -8px; border-radius: 8px; transition: background .2s, color .2s; } .mine:hover { background: var(--s2); color: var(--text); }
  .finder { display: flex; gap: 8px; } .finder input { flex: 1; min-width: 0; height: 38px; text-transform: uppercase; }

  .tabs { display: flex; gap: 4px; padding: 0 20px; border-bottom: 1px solid var(--line); }
  .tabs button { position: relative; padding: 10px 12px 12px; font-weight: 600; font-size: 14px; color: var(--muted); display: inline-flex; align-items: baseline; gap: 6px; transition: color .2s; } .tabs button:hover { color: var(--text); }
  .tabs i { font-style: normal; font-size: 12px; color: var(--faint); font-variant-numeric: tabular-nums; }
  .tabs button::after { content: ''; position: absolute; left: 8px; right: 8px; bottom: -1px; height: 2px; border-radius: 2px; background: var(--accent); transform: scaleX(0); transition: transform .3s var(--spring); }
  .tabs button.on { color: var(--text); } .tabs button.on::after { transform: scaleX(1); } .tabs button.on i { color: var(--muted); }

  .search { display: flex; align-items: center; gap: 9px; margin: 14px 20px 4px; padding: 0 10px 0 14px; height: 40px; border-radius: 12px; background: var(--s1); border: 1px solid var(--line); color: var(--faint); transition: border-color .2s; } .search:focus-within { border-color: var(--accent); color: var(--muted); }
  .search input { flex: 1; min-width: 0; border: 0 !important; background: transparent !important; height: 100% !important; padding: 0 !important; box-shadow: none !important; color: var(--text); outline: none; }
  .clr { width: 24px; height: 24px; border-radius: 7px; display: grid; place-items: center; color: var(--muted); } .clr:hover { background: var(--s2); color: var(--text); }

  .body { flex: 1; overflow-y: auto; padding: 0 12px 16px; overscroll-behavior: contain; }
  .gh { display: flex; align-items: center; gap: 8px; padding: 18px 10px 6px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--faint); } .gh span { font-weight: 600; letter-spacing: 0; color: var(--muted); }

  .play { display: flex; gap: 14px; width: 100%; padding: 10px; margin-bottom: 4px; border-radius: 14px; text-align: left; background: color-mix(in srgb, #46d17b 8%, var(--s1)); border: 1px solid color-mix(in srgb, #46d17b 22%, var(--line)); transition: background .2s, border-color .2s; } .play:hover { background: color-mix(in srgb, #46d17b 13%, var(--s1)); border-color: color-mix(in srgb, #46d17b 38%, var(--line)); }
  .art { position: relative; width: 56px; height: 84px; flex: none; border-radius: 9px; overflow: hidden; background: var(--s2); display: grid; place-items: center; border: 1px solid var(--line2); } .art b { font-size: 22px; color: var(--muted); }
  .pi { min-width: 0; flex: 1; display: grid; align-content: center; gap: 3px; }
  .who { display: flex; align-items: center; gap: 8px; font-weight: 600; color: var(--muted); font-size: 13px; min-width: 0; }
  .game { font-weight: 650; font-size: 16px; color: #46d17b; } .pi small { font-size: 12px; color: var(--faint); }

  .row { width: 100%; display: flex; align-items: center; gap: 13px; padding: 9px 10px; border-radius: 12px; text-align: left; transition: background .2s; } .row:hover { background: var(--s2); }
  .av { position: relative; width: 42px; height: 42px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--s2); } .av img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; } .av b { font-weight: 800; } .av.off img { filter: grayscale(.6); opacity: .7; }
  .av.sm { width: 22px; height: 22px; } .av.sm b { font-size: 11px; }
  .st { position: absolute; right: -1px; bottom: -1px; width: 13px; height: 13px; border-radius: 50%; background: var(--faint); border: 3px solid #14161f; box-sizing: border-box; } .st.on { background: #4a9bff; }
  .nm { flex: 1; min-width: 0; display: grid; gap: 1px; font-weight: 600; } .nm small { font-weight: 500; font-size: 12.5px; color: var(--faint); }
  .sl { flex: none; font-size: 10.5px; font-weight: 800; letter-spacing: .06em; padding: 3px 7px; border-radius: 8px; background: var(--s2); color: var(--muted); }
  .dd { display: inline-grid; place-items: center; width: 20px; height: 20px; flex: none; border-radius: 6px; background: #5865F2; } .dd img { width: 12px; height: 12px; }
  .res { background: var(--s2); }

  .empty { display: grid; justify-items: center; gap: 8px; text-align: center; padding: 56px 28px; color: var(--muted); } .empty b { color: var(--text); font-size: 16px; } .empty span { font-size: 13.5px; }
  .sk { height: 58px; margin: 6px 4px; border-radius: 12px; background: var(--s1); animation: pulse 1.4s ease-in-out infinite; } @keyframes pulse { 50% { opacity: .5; } }
  .body::-webkit-scrollbar { width: 10px; } .body::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.16); border: 3px solid transparent; background-clip: content-box; border-radius: 8px; } .body::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.3); background-clip: content-box; } .body::-webkit-scrollbar-track { background: transparent; }
</style>
