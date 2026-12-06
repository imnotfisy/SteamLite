<script>
  import { onMount, onDestroy } from 'svelte';
  import { S, api, openGame, go } from '../lib/state.svelte.js';
  import { hours, played, ago } from '../lib/util.js';
  import { reveal } from '../lib/actions.js';
  import Count from '../parts/Count.svelte';
  import Icon from '../parts/Icon.svelte';
  import Cover from '../parts/Cover.svelte';
  import Hero from '../parts/Hero.svelte';
  import ProfileEditor from '../parts/ProfileEditor.svelte';

  let p = $state(undefined), disk = $state([]), st = $state(null);
  onMount(async () => { api('stats:get', 'month').then((r) => (st = r)).catch(() => { }); disk = (await api('library:storage').catch(() => [])) || []; p = await api('account:profile'); });

  const mine = $derived(S.games.filter((g) => !g.nonSteam && !S.hidden.includes(g.id)));
  const totalSec = $derived(mine.reduce((a, g) => a + played(g), 0));
  const playedN = $derived(mine.filter((g) => played(g) >= 600).length);       // ten minutes or more counts as played
  const unplayed = $derived(mine.length - playedN);
  const installedN = $derived(mine.filter((g) => g.installed).length);
  const pct = $derived(mine.length ? Math.round((playedN / mine.length) * 100) : 0);
  const top = $derived([...mine].sort((a, b) => played(b) - played(a)).filter((g) => played(g) > 0).slice(0, 3));
  const fav = $derived(top[0] || null);

  const gb = (n) => (n / 1073741824).toFixed(0) + ' GB';
  const initial = (n) => (n || '?').trim()[0].toUpperCase();
  const states = ['Offline', 'Online', 'Busy', 'Away', 'Snooze', 'Looking to trade', 'Looking to play'];
  const status = $derived(p && p.summary ? (p.summary.gameextrainfo ? 'In game: ' + p.summary.gameextrainfo : states[p.summary.personastate] || 'Offline') : '');
  const online = $derived(!!(p && p.summary && (p.summary.personastate > 0 || p.summary.gameextrainfo)));
  const since = $derived(p && p.summary && p.summary.timecreated ? new Date(p.summary.timecreated * 1000) : null);
  const years = $derived(since ? Math.max(0, Math.floor((Date.now() - since.getTime()) / (365.25 * 864e5))) : 0);
  const lvl = $derived(p ? p.level || 0 : 0);
  const look = $derived(S.look || { banner: { mode: 'default' }, hidden: [], order: ['tiles', 'top', 'library', 'recent30', 'recent', 'disk'], tagline: '', accent: '' });
  onDestroy(() => { S.editOpen = false; });
  const D = 2 * Math.PI * 54;
  const barMax = $derived(st ? Math.max(1, ...st.bars.map((b) => b.seconds)) : 1);
  const known = (id) => S.games.some((g) => g.id === String(id));
  const gameOf = (id, name) => S.games.find((g) => g.id === String(id)) || { id: String(id), name };
</script>

<div class="page" style={look.accent ? "--glow:" + look.accent + ";" : ""}>
  {#if p === undefined}<div class="skel" style="height:260px;border-radius:26px"></div>
  {:else if !p || !p.summary}<h1 class="title">Profile</h1><p class="muted">Could not load your Steam profile. Check your connection.</p>
  {:else}
    <Hero name={p.summary.personaname} avatar={look.avatarImage || p.summary.avatarfull} level={lvl} tagline={look.tagline} eyebrow="Signed in" banner={look.banner} bannerImage={look.bannerImage} {fav}>
      {#snippet meta()}
        <div class="meta"><span class="dot" class:on={online}></span><span>{status}</span>{#if since}<i>·</i><span>On Steam since {since.getFullYear()}{years ? ' (' + years + (years === 1 ? ' year' : ' years') + ')' : ''}</span>{/if}{#if p.summary.loccountrycode}<i>·</i><span>{p.summary.loccountrycode}</span>{/if}</div>
        {#if S.discordLink}<div class="dchip" title="Connected Discord account">{#if S.discordLink.avatar}<img src={S.discordLink.avatar} alt="" />{/if}<img class="dsym" src="/discord/symbol-white.svg" alt="Discord" draggable="false" /><b>{S.discordLink.name}</b></div>{/if}
        {#if p.bans && (p.bans.VACBanned || p.bans.NumberOfGameBans)}<div class="warn">Has bans on record</div>{/if}
      {/snippet}
      {#snippet acts()}
        <button class="btn primary" onclick={() => (S.editOpen = !S.editOpen)}><Icon name="pencil" size={16} />Edit profile</button>
        <button class="btn" onclick={() => go('stats')}><Icon name="chart" size={16} />Play stats</button>
        <button class="btn" onclick={() => api('app:openUrl', p.summary.profileurl)}><Icon name="ext" size={16} />Open on Steam</button>
      {/snippet}
    </Hero>

    <div class="wgrid">
      {#each look.order as w (w)}
        {#if !look.hidden.includes(w)}
          {#if w === 'tiles'}<div class="w2">
    <div class="tiles">
      <div class="card tile rise" style="--i:1"><div class="faint">Games</div><b><Count value={mine.length} /></b><div class="muted">{installedN} installed</div></div>
      <div class="card tile rise" style="--i:2"><div class="faint">Time in games</div><b><Count value={totalSec / 3600} format={(n) => Math.round(n).toLocaleString() + ' h'} /></b><div class="muted">Steam and SteamLite together</div></div>
      <div class="card tile rise" style="--i:3"><div class="faint">This week</div><b><Count value={p.stats.weekSeconds / 3600} format={(n) => n.toFixed(1) + ' h'} /></b><div class="muted">{p.stats.sessions} {p.stats.sessions === 1 ? 'session' : 'sessions'} tracked</div></div>
      <div class="card tile rise" style="--i:4"><div class="faint">Day streak</div><b><Count value={st ? st.streak.current : 0} /></b><div class="muted">{st ? 'Best: ' + st.streak.best + (st.streak.best === 1 ? ' day' : ' days') : ''}</div></div>
    </div>

          </div>
          {:else if w === 'top'}<div class="w2">
    {#if top.length}
      <div class="sech" use:reveal><h2>Your top games</h2></div>
      <div class="podium" use:reveal>
        {#each top as g, i}
          <button class="pc" onclick={() => openGame(g.id)} title={g.name}>
            <div class="pa"><Cover {g} kind="header" /><span class="rk">{i + 1}</span></div>
            <div class="pm"><b class="ellipsis">{g.name}</b><span class="muted">{hours(played(g))}{g.lastPlayed ? ' · played ' + ago(g.lastPlayed).toLowerCase() : ''}</span><span class="track"><i style="width:{(played(g) / played(top[0])) * 100}%"></i></span></div>
          </button>
        {/each}
      </div>
    {/if}

          </div>
          {:else if w === 'library'}<div class="w1">
        <div class="sech" use:reveal><h2>Your library</h2></div>
        <div class="card lib" use:reveal>
          <svg viewBox="0 0 130 130" class="donut" aria-label="{pct} percent of your games have been played"><circle cx="65" cy="65" r="54" class="dt" /><circle cx="65" cy="65" r="54" class="dp" stroke-dasharray="{(pct / 100) * D} {D}" transform="rotate(-90 65 65)" /><text x="65" y="63" text-anchor="middle" class="dn">{pct}%</text><text x="65" y="82" text-anchor="middle" class="dl">played</text></svg>
          <div class="legend">
            <div><i class="k1"></i><b>{playedN}</b> played</div>
            <div><i class="k2"></i><b>{unplayed}</b> not played yet</div>
            <div class="muted sm">A game counts as played after ten minutes.</div>
          </div>
        </div>
          </div>
          {:else if w === 'recent30'}<div class="w1">
        <div class="sech" use:reveal><h2>The last 30 days</h2></div>
        <div class="card act" use:reveal>
          {#if st && st.total > 0}
            <div class="big"><b><Count value={st.total / 3600} format={(n) => n.toFixed(1) + ' h'} /></b><span class="muted">over {st.playedDays} {st.playedDays === 1 ? 'day' : 'days'}</span></div>
            <div class="trend">{#each st.bars as b, i}<i title="{b.label}: {hours(b.seconds)}" style="height:{Math.max(b.seconds ? 6 : 2, (b.seconds / barMax) * 100)}%; --d:{i * 12}ms" class:z={!b.seconds}></i>{/each}</div>
            <button class="lnk" onclick={() => go('stats')}>See all your play stats</button>
          {:else}<div class="muted">No play counted in the last 30 days. Play a game from SteamLite and it shows up here.</div>{/if}
        </div>
          </div>
          {:else if w === 'recent'}<div class="w2">
    {#if p.recent.length}
      <div class="sech" use:reveal><h2>Recent sessions</h2></div>
      <div class="card rec" use:reveal>
        {#each p.recent.slice(0, 10) as s}
          <button class="rrow" onclick={() => known(s.gameId) && openGame(s.gameId)} class:dead={!known(s.gameId)}>
            <span class="th"><Cover g={gameOf(s.gameId, s.name)} kind="capsule" /></span>
            <span class="grow rn"><b class="ellipsis">{s.name}</b><span class="muted">{ago(s.start)}</span></span>
            <span class="rt2">{hours(s.seconds)}</span>
          </button>
        {/each}
      </div>
    {/if}

          </div>
          {:else if w === 'disk'}<div class="w2">
    {#if disk.length}
      <div class="sech" use:reveal><h2>Disk space</h2></div>
      <div class="disks" use:reveal>{#each disk as d}<div class="card dk"><div class="row"><b class="grow">{d.drive}</b><span class="muted">{gb(d.free)} free of {gb(d.total)}</span></div><div class="track"><i style="width:{Math.round((1 - d.free / d.total) * 100)}%"></i></div></div>{/each}</div>
    {/if}
          </div>
          {/if}
        {/if}
      {/each}
    </div>
    {#if S.editOpen}<ProfileEditor />{/if}
  {/if}
</div>

<style>
  .wgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 14px; grid-auto-flow: dense; } .w2 { grid-column: span 2; min-width: 0; } .w1 { min-width: 0; } @media (max-width: 900px) { .w1 { grid-column: span 2; } }
  .meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; color: var(--muted); font-size: 14px; } .meta i { font-style: normal; opacity: .5; }
  .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--faint); } .dot.on { background: #46d17b; box-shadow: 0 0 10px #46d17b; }
  .dchip { margin-top: 10px; display: inline-flex; align-items: center; gap: 8px; padding: 4px 12px 4px 5px; border-radius: 999px; font-size: 13px; background: rgba(88, 101, 242, 0.22); border: 1px solid rgba(88, 101, 242, 0.5); } .dchip img { width: 20px; height: 20px; border-radius: 50%; } .dchip .dsym { width: auto; height: 12px; border-radius: 0; }
  .warn { margin-top: 10px; display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 13px; background: rgba(255, 90, 90, .15); color: #ff8a8a; border: 1px solid rgba(255, 90, 90, .3); }
  .acts { display: flex; gap: 10px; flex-wrap: wrap; }

  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; }
  .tile { padding: 20px 22px; display: grid; gap: 4px; } .tile b { font-size: 32px; font-weight: 780; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }

  .podium { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
  .pc { text-align: left; border-radius: 18px; background: var(--s1); border: 1px solid var(--line); overflow: hidden; display: grid; transition: transform .3s var(--ease), border-color .2s, box-shadow .3s; } .pc:hover { transform: translateY(-4px); border-color: var(--accent); box-shadow: 0 18px 40px -22px #000; }
  .pa { position: relative; aspect-ratio: 460 / 215; background: var(--bg-raise); overflow: hidden; }
  .rk { position: absolute; left: 12px; top: 12px; min-width: 32px; height: 32px; padding: 0 9px; border-radius: 11px; display: grid; place-items: center; font-weight: 800; background: rgba(10, 8, 20, .72); backdrop-filter: blur(6px); }
  .pm { padding: 14px 16px 16px; display: grid; gap: 4px; } .pm b { font-size: 17px; }
  .track { display: block; height: 7px; border-radius: 7px; background: var(--s3); overflow: hidden; margin-top: 8px; } .track i { display: block; height: 100%; border-radius: 7px; background: linear-gradient(90deg, var(--glow), var(--accent2)); }

  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 0 14px; }
  .lib { padding: 24px; display: flex; align-items: center; gap: 28px; flex-wrap: wrap; min-height: 190px; }
  .donut { width: 150px; height: 150px; flex: none; fill: none; stroke-width: 12; stroke-linecap: round; } .dt { stroke: var(--s3); } .dp { stroke: var(--glow); transition: stroke-dasharray 1s var(--ease); }
  .dn { fill: var(--text, #fff); font-size: 28px; font-weight: 780; stroke: none; } .dl { fill: var(--muted); font-size: 11px; stroke: none; }
  .legend { display: grid; gap: 10px; font-size: 15px; } .legend i { display: inline-block; width: 11px; height: 11px; border-radius: 4px; margin-right: 9px; } .k1 { background: var(--glow); } .k2 { background: var(--s3); } .sm { font-size: 12px; max-width: 200px; }
  .act { padding: 24px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; min-height: 190px; align-content: start; } .big { display: flex; align-items: baseline; gap: 12px; } .big b { font-size: 32px; font-weight: 780; letter-spacing: -0.03em; }
  .trend { width: 100%; height: 74px; display: flex; align-items: flex-end; gap: 3px; } .trend i { flex: 1; border-radius: 3px; background: linear-gradient(180deg, var(--glow), color-mix(in srgb, var(--glow) 40%, var(--accent2))); transform-origin: bottom; animation: gr 600ms var(--ease) both; animation-delay: var(--d); } .trend i.z { background: var(--s3); }
  @keyframes gr { from { transform: scaleY(0); } }
  .lnk { justify-self: start; color: var(--glow); font-weight: 650; font-size: 14px; } .lnk:hover { text-decoration: underline; }

  .rec { padding: 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 2px 10px; } .rrow { width: 100%; display: flex; align-items: center; gap: 14px; padding: 8px 12px 8px 8px; border-radius: 14px; text-align: left; transition: background .2s, transform .25s var(--ease); } .rrow:hover { background: var(--s2); transform: translateX(4px); } .rrow.dead { cursor: default; } .rrow.dead:hover { transform: none; background: none; }
  .th { width: 38px; height: 56px; border-radius: 8px; overflow: hidden; flex: none; background: var(--bg-raise); position: relative; display: block; }
  .rn { display: grid; gap: 2px; min-width: 0; } .rt2 { font-weight: 650; font-variant-numeric: tabular-nums; }
  .disks { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 14px; } .dk { padding: 18px 20px; }
  @media (max-width: 760px) { .hin { padding: 24px; } h1 { font-size: 32px; } }
</style>
