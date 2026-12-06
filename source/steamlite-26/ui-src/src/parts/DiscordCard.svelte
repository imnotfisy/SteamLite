<script>
  import { onMount } from 'svelte';
  // What your Discord profile shows, drawn like Discord draws it: the picture, the name, two lines, the timer, and the buttons other people see.
  let { p } = $props();
  let now = $state(Date.now()), idx = $state(0);
  onMount(() => { const a = setInterval(() => (now = Date.now()), 1000), b = setInterval(() => idx++, 4000); return () => { clearInterval(a); clearInterval(b); }; });
  const c = $derived(p && p.card), states = $derived((p && p.states) || []);
  const state = $derived(states.length ? states[idx % states.length] : (c && c.state) || '');
  const fmt = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s % 60).padStart(2, '0'); };
  const img = (u) => (/raw\.githubusercontent\.com\/.*icon\.png$/.test(u || '') ? '/icon.png' : u);
  const timer = $derived(c && c.timestamps ? fmt(now - c.timestamps.start) : '');
</script>

{#if c}
  <div class="dc" role="img" aria-label="A preview of your Discord profile">
    <div class="hd">Playing</div>
    <div class="row">
      <div class="big"><img src={img(c.assets.large_image)} alt="" /><img class="small" src={img(c.assets.small_image) || '/icon.png'} alt="" onerror={(e) => (e.currentTarget.style.display = 'none')} />{#if !c.assets.small_image}{/if}</div>
      <div class="tx">
        <b class="nm">{p.appName}</b>
        <span class="ln">{c.details}</span>
        {#if state}<span class="ln">{state}</span>{/if}
        {#if timer}<span class="tm"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 7h9A5.5 5.5 0 0122 12.5v1a4.5 4.5 0 01-7.9 3l-.9-1h-2.4l-.9 1a4.5 4.5 0 01-7.9-3v-1A5.5 5.5 0 017.5 7zm.5 2.5H7v1.5H5.5V12H7v1.5h1V12h1.5v-1H8zm8.5.5a1 1 0 100 2 1 1 0 000-2zm2 2a1 1 0 100 2 1 1 0 000-2z"/></svg>{timer}</span>{/if}
      </div>
    </div>
    {#if c.buttons && c.buttons.length}<div class="bt">{#each c.buttons as b}<span class="b">{b.label}</span>{/each}</div>{/if}
  </div>
{:else}
  <div class="none">Nothing shows on Discord here. This part is switched off.</div>
{/if}

<style>
  .dc { width: min(360px, 100%); padding: 14px; border-radius: 12px; background: #1a1b1e; border: 1px solid rgba(255, 255, 255, 0.06); color: #dbdee1; font-family: 'gg sans', 'Segoe UI', system-ui, sans-serif; }
  .hd { font-size: 13px; font-weight: 700; color: #f2f3f5; margin-bottom: 10px; }
  .row { display: flex; gap: 12px; }
  .big { position: relative; flex: none; width: 66px; height: 66px; } .big img:not(.small) { width: 100%; height: 100%; border-radius: 8px; object-fit: cover; background: #2b2d31; } .small { position: absolute; right: -5px; bottom: -5px; width: 24px; height: 24px; border-radius: 50%; border: 2px solid #1a1b1e; background: #2b2d31; object-fit: cover; }
  .tx { display: grid; align-content: center; gap: 1px; min-width: 0; } .nm { font-size: 14px; color: #f2f3f5; } .ln { font-size: 13px; color: #dbdee1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tm { display: flex; align-items: center; gap: 5px; font-size: 13px; color: #23a55a; margin-top: 2px; }
  .bt { display: grid; gap: 6px; margin-top: 12px; } .b { display: grid; place-items: center; height: 32px; border-radius: 4px; background: #4e5058; color: #fff; font-size: 14px; font-weight: 500; }
  .none { padding: 18px; border-radius: 12px; background: var(--s1); border: 1px dashed var(--line2); color: var(--muted); font-size: 14px; max-width: 360px; }
</style>
