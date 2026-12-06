<script>
  import { onMount } from 'svelte';
  import { S, api, game, openGame, toast } from '../lib/state.svelte.js';
  import { bytes } from '../lib/util.js';
  import Cover from '../parts/Cover.svelte';
  import Icon from '../parts/Icon.svelte';

  let hist = $state([]), ready = $state(false), shown = $state(15);
  async function load() { try { hist = (await api('downloads:get')).history; } catch (e) { } ready = true; }
  onMount(load);
  $effect(() => { S.dlTick; if (ready) load(); });

  const RANK = { downloading: 0, installing: 1, verifying: 2, updating: 3, waiting: 4, paused: 5 };
  const LABEL = { downloading: 'Downloading', installing: 'Installing', updating: 'Updating', verifying: 'Verifying files', paused: 'Paused', waiting: 'Waiting in the queue' };
  const running = (x) => x.a === 'downloading' || x.a === 'updating';
  const active = $derived(Object.values(S.progress).sort((a, b) => (RANK[a.a] ?? 9) - (RANK[b.a] ?? 9) || (a.since || 0) - (b.since || 0)));
  const rate = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB/s' : b >= 1024 ? Math.round(b / 1024) + ' KB/s' : '');
  const dur = (s) => { if (s == null) return ''; if (s < 60) return 'under a minute'; if (s < 3600) return Math.round(s / 60) + ' min'; const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h + ' h' + (m ? ' ' + m + ' min' : ''); };
  const g = (x) => game(x.id) || { id: x.id, name: x.name };
  const nowSpeed = $derived(active.filter(running).reduce((n, x) => n + (x.speed || 0), 0));
  const left = $derived(active.reduce((n, x) => n + Math.max(0, (x.total || 0) - (x.done || 0)), 0));
  const line = (x) => [LABEL[x.a] || 'Working', x.total ? (bytes(x.done) || '0 B') + ' of ' + bytes(x.total) : '', running(x) && x.speed ? rate(x.speed) : '', x.eta != null && running(x) ? dur(x.eta) + ' left' : ''].filter(Boolean).join('  ·  ');

  // the speed graph: a plain line over a light grid
  const pts = $derived(S.dlSpeed);
  const top = $derived.by(() => { const p = Math.max(1048576, ...pts), step = p > 40e6 ? 20e6 : p > 16e6 ? 10e6 : p > 8e6 ? 5e6 : p > 3e6 ? 2e6 : 1e6; return Math.ceil(p / step) * step; });
  const W = 700, H = 120;
  const xs = (i, n) => (n <= 1 ? W : (i / (n - 1)) * W), ys = (v) => H - (v / top) * H;
  const path = $derived(pts.length > 1 ? pts.map((v, i) => (i ? 'L' : 'M') + xs(i, pts.length).toFixed(1) + ' ' + ys(v).toFixed(1)).join(' ') : '');
  const fill = $derived(path ? path + ` L${W} ${H} L0 ${H} Z` : '');
  const ago = $derived(Math.max(1, Math.round((pts.length * 1.8) / 60)));

  // finished downloads
  const day = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const week = $derived.by(() => { const t0 = day(Date.now()); return Array.from({ length: 7 }, (_, i) => { const d = t0 - (6 - i) * 864e5; return { label: new Date(d).toLocaleDateString(undefined, { weekday: 'short' }), bytes: hist.filter((e) => day(e.finishedAt) === d).reduce((n, e) => n + (e.bytes || 0), 0) }; }); });
  const wmax = $derived(Math.max(1, ...week.map((b) => b.bytes)));
  const weekTotal = $derived(week.reduce((n, b) => n + b.bytes, 0));
  const allTotal = $derived(hist.reduce((n, e) => n + (e.bytes || 0), 0));
  const avg = $derived.by(() => { const l = hist.filter((e) => e.bytes && e.finishedAt > e.startedAt); const s = l.reduce((n, e) => n + (e.finishedAt - e.startedAt) / 1000, 0); return s > 0 ? l.reduce((n, e) => n + e.bytes, 0) / s : 0; });
  const groups = $derived.by(() => {
    const out = [], t0 = day(Date.now());
    for (const e of hist.slice(0, shown)) {
      const d = day(e.finishedAt), name = d === t0 ? 'Today' : d === t0 - 864e5 ? 'Yesterday' : d > t0 - 7 * 864e5 ? new Date(d).toLocaleDateString(undefined, { weekday: 'long' }) : new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
      const last = out[out.length - 1]; if (last && last.name === name) last.items.push(e); else out.push({ name, items: [e] });
    }
    return out.map((x) => ({ ...x, total: x.items.reduce((n, e) => n + (e.bytes || 0), 0) }));
  });
  const hm = (t) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const took = (e) => dur(Math.round((e.finishedAt - e.startedAt) / 1000));
  async function remove(e) { await api('downloads:remove', e.finishedAt); hist = hist.filter((x) => x.finishedAt !== e.finishedAt); }
  async function clear() { await api('downloads:clear'); hist = []; toast('Download history cleared.'); }
</script>

<div class="page">
  <div class="phead">
    <div class="top rise" style="--i:0">
      <div class="grow"><div class="eyebrow">Steam</div><h1 class="title">Downloads</h1>
        <div class="muted">{#if active.length}{active.length === 1 ? '1 game' : active.length + ' games'} in progress{left ? ', ' + bytes(left) + ' to go' : ''}{left && nowSpeed ? ', about ' + dur(Math.round(left / nowSpeed)) + ' left' : ''}.{:else}Nothing is downloading. Steam's installs and updates appear here while they run.{/if}</div></div>
    </div>
  </div>

  {#if active.length}
    <div class="card block rise" style="--i:1">
      {#each active as x (x.id)}
        <div class="job">
          <button class="art" onclick={() => openGame(x.id)} aria-label={'Open ' + x.name}><Cover g={g(x)} kind="capsule" /></button>
          <div class="mid">
            <div class="nm"><span class="ellipsis">{x.name}</span><span class="kd">{x.epic || x.ext ? 'Epic Games' : x.kind === 'update' ? 'Update' : 'Install'}</span></div>
            <div class="sub">{line(x)}</div>
            <div class="bar" class:idle={!running(x)}><i style="width:{Math.round(x.p * 1000) / 10}%"></i></div>
          </div>
          <div class="pc">{Math.round(x.p * 100)}%</div>
          {#if x.ext}<button class="cx" title="Cancel this download" onclick={() => api('downloads:cancel', x.id)}>Cancel</button>{/if}
        </div>
      {/each}
      {#if nowSpeed}
        <div class="chart">
          <div class="ch"><span>Download speed</span><b>{rate(nowSpeed)}</b></div>
          {#if pts.length > 1}
            <div class="plot">
              <span class="yl" style="top:0">{rate(top)}</span><span class="yl" style="top:50%">{rate(top / 2)}</span>
              <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 0.5H{W}M0 {H / 2}H{W}M0 {H - 0.5}H{W}" class="grid" vector-effect="non-scaling-stroke" />
                <path d={fill} class="area" /><path d={path} class="ln" vector-effect="non-scaling-stroke" />
              </svg>
              <div class="xl"><span>{ago} min ago</span><span>now</span></div>
            </div>
          {:else}<div class="muted small">Measuring...</div>{/if}
        </div>
      {/if}
    </div>
  {/if}

  <div class="card facts rise" style="--i:2">
    <div><span>Last 7 days</span><b>{weekTotal ? bytes(weekTotal) : '0 B'}</b>
      <div class="wk">{#each week as b}<div class="wc" title={b.label + ': ' + (b.bytes ? bytes(b.bytes) : 'nothing')}><i style="height:{Math.max(b.bytes ? 10 : 3, (b.bytes / wmax) * 100)}%" class:z={!b.bytes}></i></div>{/each}</div></div>
    <div><span>All time</span><b>{allTotal ? bytes(allTotal) : '0 B'}</b><em>{hist.length} {hist.length === 1 ? 'download' : 'downloads'}</em></div>
    <div><span>Typical speed</span><b>{avg ? rate(avg) : '-'}</b><em>{avg ? 'over finished downloads' : 'after your first one'}</em></div>
  </div>

  <div class="sech"><h2>Finished</h2>{#if hist.length}<button class="lnk" onclick={clear}>Clear history</button>{/if}</div>
  {#if !hist.length}
    <div class="muted none">Finished downloads are listed here.</div>
  {:else}
    <div class="card block table rise" style="--i:3">
      {#each groups as grp}
        <div class="gh"><span>{grp.name}</span><span>{grp.total ? bytes(grp.total) : ''}</span></div>
        {#each grp.items as e (e.finishedAt)}
          <div class="fin">
            <button class="art s" onclick={() => openGame(e.id)} aria-label={'Open ' + e.name}><Cover g={g(e)} kind="capsule" /></button>
            <div class="fn ellipsis">{e.name}</div>
            <div class="ft">{e.kind === 'update' ? 'Update' : 'Install'}</div>
            <div class="fs">{e.bytes ? bytes(e.bytes) : ''}</div>
            <div class="fw">{took(e) ? 'took ' + took(e) : ''}</div>
            <div class="fh">{hm(e.finishedAt)}</div>
            <button class="x" onclick={() => remove(e)} aria-label="Remove from the list" title="Remove from the list"><Icon name="x" size={15} /></button>
          </div>
        {/each}
      {/each}
    </div>
    {#if hist.length > shown}<button class="more" onclick={() => (shown += 20)}>Show {Math.min(20, hist.length - shown)} more</button>{/if}
  {/if}
</div>

<style>
  .top { display: flex; align-items: flex-end; gap: 20px; margin-bottom: 18px; flex-wrap: wrap; } h1 { margin: 2px 0 4px; }
  .block { padding: 6px 0; } .block > :global(* + *) { border-top: 1px solid var(--line); }
  .job { display: flex; align-items: center; gap: 16px; padding: 16px 22px; }
  .art { position: relative; width: 52px; aspect-ratio: 2 / 3; flex: none; border-radius: 6px; overflow: hidden; background: var(--bg-raise); border: 1px solid var(--line); padding: 0; cursor: pointer; } .art.s { width: 28px; border-radius: 4px; }
  .mid { flex: 1; min-width: 0; display: grid; gap: 5px; }
  .nm { display: flex; align-items: baseline; gap: 10px; font-size: 16px; font-weight: 650; min-width: 0; } .kd { font-size: 12.5px; font-weight: 500; color: var(--faint); flex: none; }
  .sub { font-size: 13.5px; color: var(--muted); font-variant-numeric: tabular-nums; white-space: pre-wrap; }
  .bar { height: 4px; border-radius: 2px; background: var(--s3); overflow: hidden; margin-top: 3px; } .bar i { display: block; height: 100%; background: var(--accent); transition: width 1s linear; } .bar.idle i { opacity: .4; }
  .pc { font-size: 22px; font-weight: 650; min-width: 62px; text-align: right; font-variant-numeric: tabular-nums; }

  .chart { padding: 16px 22px 14px; }
  .ch { display: flex; justify-content: space-between; align-items: baseline; font-size: 13.5px; color: var(--muted); margin-bottom: 10px; } .ch b { font-size: 15px; font-weight: 650; color: var(--text); font-variant-numeric: tabular-nums; }
  .plot { position: relative; padding-left: 62px; } .plot svg { display: block; width: 100%; height: 120px; overflow: visible; }
  .yl { position: absolute; left: 0; font-size: 11.5px; color: var(--faint); transform: translateY(-50%); font-variant-numeric: tabular-nums; }
  .grid { fill: none; stroke: var(--line); stroke-width: 1; } .area { fill: color-mix(in srgb, var(--accent) 14%, transparent); } .ln { fill: none; stroke: var(--accent); stroke-width: 1.75; stroke-linejoin: round; }
  .xl { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--faint); margin-top: 6px; } .small { font-size: 13px; }

  .facts { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 14px; padding: 0; } .facts > div { padding: 18px 22px; display: grid; gap: 4px; align-content: start; } .facts > div + div { border-left: 1px solid var(--line); }
  .facts span { font-size: 13px; color: var(--muted); } .facts b { font-size: 24px; font-weight: 650; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; } .facts em { font-style: normal; font-size: 13px; color: var(--faint); }
  .wk { display: flex; align-items: flex-end; gap: 5px; height: 26px; margin-top: 6px; } .wc { flex: 1; height: 100%; display: flex; align-items: flex-end; } .wc i { display: block; width: 100%; border-radius: 2px; background: var(--accent); opacity: .85; } .wc i.z { background: var(--s3); opacity: 1; }

  .sech { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; } .lnk { color: var(--muted); font-size: 13px; } .lnk:hover { color: var(--text); text-decoration: underline; text-underline-offset: 3px; }
  .table { padding: 4px 0 8px; } .table > :global(* + *) { border-top: 0; }
  .gh { display: flex; justify-content: space-between; padding: 14px 22px 6px; font-size: 12.5px; color: var(--faint); }
  .fin { display: grid; grid-template-columns: 28px minmax(0, 1fr) 70px 90px 130px 70px 28px; align-items: center; gap: 14px; padding: 7px 22px; font-size: 14px; color: var(--muted); font-variant-numeric: tabular-nums; } .fin:hover { background: var(--s1); }
  .fn { color: var(--text); font-weight: 600; } .fs { text-align: right; color: var(--text); } .fh { text-align: right; }
  .x { width: 26px; height: 26px; display: grid; place-items: center; border-radius: 6px; color: var(--faint); opacity: 0; transition: opacity .15s; } .fin:hover .x { opacity: 1; } .x:hover { background: var(--s3); color: var(--text); }
  .more { margin: 14px auto 0; display: block; padding: 8px 18px; border-radius: 8px; background: var(--s2); border: 1px solid var(--line); color: var(--muted); font-size: 13.5px; } .more:hover { color: var(--text); border-color: var(--line2); }
  .none { padding: 4px 2px; }
  @media (max-width: 900px) { .fin { grid-template-columns: 28px minmax(0, 1fr) 80px 60px; } .ft, .fw, .x { display: none; } .facts { grid-template-columns: 1fr; } .facts > div + div { border-left: 0; border-top: 1px solid var(--line); } }
  .cx { flex: none; font-size: 12.5px; font-weight: 600; color: var(--muted); padding: 6px 12px; border-radius: 9px; border: 1px solid var(--line); transition: color .2s, background .2s; } .cx:hover { color: var(--bad); background: color-mix(in srgb, var(--bad) 12%, transparent); }
</style>
