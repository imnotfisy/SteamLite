<script>
  import { onMount } from 'svelte';
  import { S, api, openGame } from '../lib/state.svelte.js';
  import { hours, played } from '../lib/util.js';
  import { reveal } from '../lib/actions.js';
  import Seg from '../parts/Seg.svelte';
  import Count from '../parts/Count.svelte';
  import Cover from '../parts/Cover.svelte';

  let range = $state(S.ui.statsRange === 'week' || S.ui.statsRange === 'all' ? S.ui.statsRange : 'month'), d = $state(null), ver = 0;
  async function load() { const v = ++ver; const r = await api('stats:get', range); if (v === ver) d = r; }
  onMount(load);
  function pick(v) { range = v; api('ui:set', { statsRange: v }).catch(() => { }); load(); }
  const ranges = [['week', 'Week'], ['month', 'Month'], ['all', 'All time']];
  const names = { week: 'the last 7 days', month: 'the last 30 days', all: 'all time' };
  const hrs = (n) => n.toFixed(1) + ' h';
  const maxBar = $derived(d ? Math.max(1, ...d.bars.map((b) => b.seconds)) : 1);
  const maxHour = $derived(d ? Math.max(1, ...d.perHour) : 1);
  const maxDay = $derived(d ? Math.max(1, ...d.perWeekday) : 1);
  const maxGame = $derived(d && d.games.length ? d.games[0].seconds : 1);
  const calMax = $derived(d ? Math.max(1, ...d.calendar.map((c) => c.seconds)) : 1);
  const level = (s) => (s < 60 ? 0 : Math.min(4, 1 + Math.floor((s / calMax) * 3.999)));
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const label = (b) => { if (range === 'all') { const [y, m] = b.label.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString(undefined, { month: 'short' }); } const [y, m, dd] = b.label.split('-'); return new Date(+y, +m - 1, +dd).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
  const tip = (b) => { if (range === 'all') { const [y, m] = b.label.split('-'); return new Date(+y, +m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) + ': ' + hours(b.seconds); } const [y, m, dd] = b.label.split('-'); return new Date(+y, +m - 1, +dd).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + ': ' + hours(b.seconds); };
  const hourName = (h) => (h === 0 ? '12 am' : h < 12 ? h + ' am' : h === 12 ? '12 pm' : h - 12 + ' pm');
  const busiest = $derived(d && d.total > 0 ? d.perHour.indexOf(Math.max(...d.perHour)) : -1);
  const busyDay = $derived(d && d.total > 0 ? d.perWeekday.indexOf(Math.max(...d.perWeekday)) : -1);
  const delta = $derived(d && d.lastWeek > 0 ? Math.round(((d.thisWeek - d.lastWeek) / d.lastWeek) * 100) : null);
  const weeksCal = $derived(d ? Array.from({ length: Math.ceil(d.calendar.length / 7) }, (_, i) => d.calendar.slice(i * 7, i * 7 + 7)) : []);
  const known = (id) => S.games.some((g) => g.id === String(id));
  // all time uses the whole play time (Steam's own count plus SteamLite's); a week or a month uses the sessions SteamLite counted
  const top = $derived.by(() => {
    if (!d) return [];
    if (range === 'all') return S.games.filter((g) => played(g) > 0).sort((a, b) => played(b) - played(a)).slice(0, 12).map((g) => ({ g, known: true, seconds: played(g), sessions: g.launches || 0 }));
    return d.games.map((x) => { const g = S.games.find((y) => y.id === x.id); return { g: g || { id: x.id, name: x.name }, known: !!g, seconds: x.seconds, sessions: x.sessions }; });
  });
</script>

<div class="page">
  <div class="phead">
  <div class="top rise" style="--i:0">
    <div class="grow"><div class="eyebrow">Play stats</div><h1 class="title">Your time in games</h1><div class="muted">Counted by SteamLite while you play, and kept on this PC. {d && d.since ? 'Counting since ' + new Date(d.since).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : ''}</div></div>
    <Seg options={ranges} value={range} label="Time range" onchange={pick} />
  </div>
  </div>

  {#if !d}<div class="skel" style="height:160px"></div>
  {:else if !d.since}
    <div class="card empty rise" style="--i:1"><b>Nothing counted yet</b><div class="muted">Play a game from SteamLite, or start one in Steam while SteamLite is open, and its time shows up here.</div></div>
  {:else}
    <div class="stats">
      <div class="card st rise" style="--i:1"><div class="faint">Play time, {names[range]}</div><b><Count value={d.total / 3600} format={hrs} /></b><div class="muted">{d.playedDays} {d.playedDays === 1 ? 'day' : 'days'} played</div></div>
      <div class="card st rise" style="--i:2"><div class="faint">Sessions</div><b><Count value={d.sessions} /></b><div class="muted">{d.sessions ? 'Average ' + hours(d.average) : 'None in this time'}</div></div>
      <div class="card st rise" style="--i:3"><div class="faint">Day streak</div><b><Count value={d.streak.current} /></b><div class="muted">Best: {d.streak.best} {d.streak.best === 1 ? 'day' : 'days'}</div></div>
      <div class="card st rise" style="--i:4"><div class="faint">This week</div><b><Count value={d.thisWeek / 3600} format={hrs} /></b><div class="muted">{delta === null ? (d.thisWeek ? 'Nothing the week before' : 'Nothing yet') : (delta >= 0 ? '+' : '') + delta + '% against last week'}</div></div>
    </div>

    <div class="sech" use:reveal><h2>{range === 'all' ? 'By month' : 'By day'}</h2></div>
    <div class="card chart" use:reveal>
      <div class="bars" class:many={d.bars.length > 14}>
        {#each d.bars as b, i}
          <div class="col" title={tip(b)}><i style="height:{Math.max(b.seconds ? 4 : 0, (b.seconds / maxBar) * 100)}%; --d:{i * 14}ms"></i>{#if d.bars.length <= 14 || i % 5 === 0 || i === d.bars.length - 1}<span>{label(b)}</span>{/if}</div>
        {/each}
      </div>
    </div>

    {#if top.length}
      <div class="sech" use:reveal><h2>{range === 'all' ? 'Most played of all time' : 'Most played, ' + names[range]}</h2></div>
      <div class="cards" use:reveal>
        {#each top as t, i}
          <button class="tc" onclick={() => t.known && openGame(t.g.id)} class:dead={!t.known} title={t.g.name}>
            <div class="art"><Cover g={t.g} kind="capsule" /><span class="rk">{i + 1}</span></div>
            <div class="nm ellipsis">{t.g.name}</div>
            <div class="meter"><span class="track"><i style="width:{(t.seconds / top[0].seconds) * 100}%"></i></span><span class="hr"><b>{hours(t.seconds)}</b>{#if t.sessions}<small>{t.sessions} {t.sessions === 1 ? 'session' : 'sessions'}</small>{/if}</span></div>
          </button>
        {/each}
      </div>
    {/if}

    <div class="pair">
      <div>
        <div class="sech" use:reveal><h2>Time of day</h2></div>
        <div class="card mini" use:reveal>
          <div class="hours">{#each d.perHour as s, h}<div class="hc" title={hourName(h) + ': ' + hours(s)}><i style="height:{Math.max(s ? 5 : 0, (s / maxHour) * 100)}%"></i></div>{/each}</div>
          <div class="axis"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span></div>
          {#if busiest >= 0}<div class="muted note">You play most around {hourName(busiest)}.</div>{/if}
        </div>
      </div>
      <div>
        <div class="sech" use:reveal><h2>Day of the week</h2></div>
        <div class="card mini" use:reveal>
          <div class="days">{#each d.perWeekday as s, i}<div class="dc" title={wd[i] + ': ' + hours(s)}><i style="height:{Math.max(s ? 5 : 0, (s / maxDay) * 100)}%"></i><span>{wd[i]}</span></div>{/each}</div>
          {#if busyDay >= 0}<div class="muted note">{['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'][busyDay]} are your busiest.</div>{/if}
        </div>
      </div>
    </div>

    <div class="sech" use:reveal><h2>The last 17 weeks</h2></div>
    <div class="card cal" use:reveal>
      <div class="grid">{#each weeksCal as wk}<div class="wk">{#each wk as c}<i class="l{level(c.seconds)}" title={new Date(c.day.replace(/-/g, '/')).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + ': ' + (c.seconds ? hours(c.seconds) : 'no play')}></i>{/each}</div>{/each}</div>
      <div class="key"><span>Less</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>More</span></div>
    </div>

    {#if d.longest}<div class="card long rise" use:reveal><div class="faint">Longest session, {names[range]}</div><b>{hours(d.longest.seconds)}</b><span class="muted"> in {d.longest.name}, on {new Date(d.longest.start).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>{/if}
  {/if}
</div>

<style>
  .top { display: flex; align-items: flex-end; gap: 20px; margin-bottom: 18px; flex-wrap: wrap; } h1 { margin: 2px 0 4px; }
  .empty { padding: 28px; display: grid; gap: 6px; max-width: 640px; } .empty b { font-size: 20px; }
  .stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 14px; } .st { padding: 20px 22px; display: grid; gap: 4px; } .st b { font-size: 30px; font-weight: 750; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .chart { padding: 22px 22px 14px; } .bars { height: 200px; display: flex; align-items: stretch; gap: 8px; } .bars.many { gap: 3px; }
  .col { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; position: relative; padding-bottom: 22px; }
  .col i { display: block; width: 100%; max-width: 46px; border-radius: 6px 6px 3px 3px; background: linear-gradient(180deg, var(--glow), color-mix(in srgb, var(--glow) 45%, var(--accent2))); transform-origin: bottom; animation: grow 700ms var(--ease) both; animation-delay: var(--d); opacity: .92; transition: opacity .2s, filter .2s; }
  .col:hover i { opacity: 1; filter: brightness(1.2); }
  .col span { position: absolute; bottom: 0; font-size: 11px; color: var(--muted); white-space: nowrap; }
  @keyframes grow { from { transform: scaleY(0); } }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 18px 16px; }
  .tc { display: grid; gap: 8px; text-align: left; min-width: 0; align-content: start; cursor: pointer; } .tc.dead { cursor: default; }
  .art { position: relative; aspect-ratio: 2 / 3; border-radius: 12px; overflow: hidden; background: var(--bg-raise); border: 1px solid var(--line); transition: border-color .2s, transform .25s var(--ease), box-shadow .25s; }
  .tc:not(.dead):hover .art { border-color: var(--accent); transform: translateY(-2px); box-shadow: 0 10px 24px -14px #000; }
  .rk { position: absolute; left: 8px; top: 8px; min-width: 26px; height: 26px; padding: 0 7px; border-radius: 9px; display: grid; place-items: center; font-size: 13px; font-weight: 750; background: rgba(10, 8, 20, .72); backdrop-filter: blur(6px); }
  .nm { font-weight: 650; font-size: 14px; }
  .meter { display: grid; gap: 6px; } .track { display: block; height: 7px; border-radius: 7px; background: var(--s3); overflow: hidden; } .track i { display: block; height: 100%; border-radius: 7px; background: linear-gradient(90deg, var(--glow), var(--accent2)); }
  .hr { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; } .hr small { color: var(--muted); font-size: 12px; }
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 0 14px; }
  .mini { padding: 20px 22px 16px; } .hours, .days { height: 110px; display: flex; align-items: flex-end; gap: 3px; } .days { gap: 10px; height: 130px; }
  .hc, .dc { flex: 1; height: 100%; display: flex; align-items: flex-end; justify-content: center; position: relative; } .dc { padding-bottom: 20px; }
  .hc i, .dc i { display: block; width: 100%; border-radius: 4px 4px 2px 2px; background: linear-gradient(180deg, var(--glow), color-mix(in srgb, var(--glow) 45%, var(--accent2))); }
  .dc span { position: absolute; bottom: 0; font-size: 11px; color: var(--muted); }
  .axis { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); margin-top: 8px; } .note { margin-top: 10px; font-size: 13px; }
  .cal { padding: 20px 22px; overflow-x: auto; } .grid { display: flex; gap: 4px; } .wk { display: grid; gap: 4px; grid-template-rows: repeat(7, 1fr); }
  .grid i, .key i { display: block; width: 17px; height: 17px; border-radius: 5px; background: var(--s3); } .grid i.l1, .key i.l1 { background: color-mix(in srgb, var(--glow) 28%, var(--s3)); } .grid i.l2, .key i.l2 { background: color-mix(in srgb, var(--glow) 52%, var(--s3)); } .grid i.l3, .key i.l3 { background: color-mix(in srgb, var(--glow) 76%, var(--s3)); } .grid i.l4, .key i.l4 { background: var(--glow); }
  .key { display: flex; align-items: center; gap: 4px; margin-top: 14px; font-size: 11px; color: var(--muted); } .key span { margin: 0 6px; }
  .long { margin-top: 28px; padding: 20px 22px; display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px 12px; } .long .faint { width: 100%; } .long b { font-size: 26px; font-weight: 750; letter-spacing: -0.02em; }
</style>
