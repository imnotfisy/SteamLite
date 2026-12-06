<script>
  import { fly, fade } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, saveCollections } from '../lib/state.svelte.js';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  // pick which games are in one collection: tick a game and it is in, untick and it is out. Every change is kept at once.
  let { name, onclose } = $props();
  let q = $state(''), only = $state(false), saveT, shown = $state(120);
  const ids = $derived((S.collections[name] || []).map(String));
  const all = $derived([...S.games].filter((g) => !S.hidden.includes(g.id)).sort((a, b) => a.name.localeCompare(b.name)));
  const rows = $derived(all.filter((g) => (!only || ids.includes(g.id)) && (!q.trim() || g.name.toLowerCase().includes(q.trim().toLowerCase()))));
  const part = $derived(rows.slice(0, shown));
  $effect(() => { q; only; shown = 120; });
  function toggle(g) {
    const l = ids.includes(g.id) ? ids.filter((x) => x !== g.id) : [...ids, g.id];
    S.collections[name] = l; clearTimeout(saveT); saveT = setTimeout(() => saveCollections(), 250);
  }
  const close = () => { clearTimeout(saveT); saveCollections(); onclose(); };
  const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const more = (e) => { const t = e.currentTarget; if (t.scrollTop + t.clientHeight > t.scrollHeight - 300 && shown < rows.length) shown += 120; };
  const focus = (n) => n.focus();
</script>

<svelte:window onkeydown={key} />
<div class="back" role="presentation" onclick={close} transition:fade={{ duration: 180 }}></div>
<div class="box" role="dialog" aria-label={'Add games to ' + name} transition:fly={{ y: 24, duration: 380, easing: expoOut }}>
  <div class="head">
    <div><h2>Add games to {name}</h2><div class="muted">{ids.length} {ids.length === 1 ? 'game' : 'games'} in it</div></div>
    <button class="x" aria-label="Close" onclick={close}><Icon name="x" size={18} /></button>
  </div>
  <div class="tools">
    <input class="grow" placeholder="Search your games" bind:value={q} use:focus spellcheck="false" />
    <button class="chip" class:on={only} onclick={() => (only = !only)}>In this collection</button>
  </div>
  <div class="list" onscroll={more}>
    {#each part as g (g.id)}
      {@const inn = ids.includes(g.id)}
      <button class="r" class:inn onclick={() => toggle(g)}>
        <span class="art"><Cover {g} /></span>
        <span class="nm"><b>{g.name}</b><span>{g.installed ? 'Installed' : 'Not installed'}</span></span>
        <span class="tick" class:on={inn}><Icon name="check" size={14} stroke={3} /></span>
      </button>
    {:else}<div class="empty muted">{q ? 'No games match "' + q + '".' : 'Nothing to show.'}</div>{/each}
  </div>
  <div class="foot"><button class="btn primary" onclick={close}>Done</button></div>
</div>

<style>
  .back { position: fixed; inset: 0; z-index: 120; background: rgba(5, 6, 10, 0.6); }
  .box { position: fixed; z-index: 121; left: 50%; top: 50%; translate: -50% -50%; width: min(560px, calc(100vw - 60px)); max-height: calc(100vh - 90px); display: flex; flex-direction: column; background: var(--bg-raise); border: 1px solid var(--line2); border-radius: 18px; box-shadow: 0 30px 60px -20px #000; overflow: hidden; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding: 20px 22px 12px; } .head h2 { font-size: var(--t-lg); margin: 0 0 2px; }
  .x { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 10px; color: var(--muted); } .x:hover { background: var(--s2); color: var(--text); }
  .tools { display: flex; gap: 10px; align-items: center; padding: 0 22px 12px; }
  .list { flex: 1; min-height: 120px; overflow-y: auto; padding: 0 12px; border-top: 1px solid var(--line); overscroll-behavior: contain; }
  .r { display: flex; align-items: center; gap: 14px; width: 100%; padding: 8px 10px; border-radius: 12px; text-align: left; transition: background .15s; } .r:hover { background: var(--s2); }
  .art { width: 40px; height: 60px; border-radius: 7px; overflow: hidden; flex: none; position: relative; background: var(--s1); border: 1px solid var(--line); }
  .nm { display: grid; gap: 2px; min-width: 0; flex: 1; } .nm b { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .nm span { font-size: var(--t-xs); color: var(--muted); }
  .tick { width: 24px; height: 24px; border-radius: 8px; display: grid; place-items: center; flex: none; border: 1.5px solid var(--line2); color: transparent; transition: background .15s, border-color .15s, color .15s; }
  .tick.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
  .empty { padding: 40px 0; text-align: center; }
  .foot { display: flex; justify-content: flex-end; padding: 12px 22px 16px; border-top: 1px solid var(--line); }
</style>
