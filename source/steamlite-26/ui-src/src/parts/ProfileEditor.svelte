<script>
  import { fly } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, api, setLook, loadLook, toast } from '../lib/state.svelte.js';
  import Seg from './Seg.svelte';
  import Toggle from './Toggle.svelte';
  import Icon from './Icon.svelte';
  import ImageCrop from './ImageCrop.svelte';

  let crop = $state(null);                                  // 'avatar' | 'banner' | null
  const look = $derived(S.look || { banner: { mode: 'default' }, hidden: [], order: [], tagline: '', accent: '' });
  const b = $derived(look.banner || { mode: 'default' });
  const names = { tiles: 'The numbers at the top', top: 'Your top games', library: 'Library ring', recent30: 'The last 30 days', recent: 'Recent sessions', disk: 'Disk space' };
  const swatches = ['#7b5cff', '#b57cff', '#ff7ab8', '#ff5a6a', '#ff9f40', '#ffc84a', '#46d17b', '#2ec4b6', '#4a9bff'];
  const close = () => { S.editOpen = false; };

  // sliders and colours move the page at once, and are saved when you let go
  const live = (patch) => { S.look = { ...S.look, banner: { ...b, ...patch } }; };
  const saveBanner = (patch) => setLook({ banner: { ...b, ...patch } });
  const mode = (m) => { if (m === 'image' && !look.bannerImage) { crop = 'banner'; return; } saveBanner({ mode: m }); };
  let tag = $state(S.look ? S.look.tagline || '' : '');
  const saveTag = () => { if (tag !== (S.look && S.look.tagline)) setLook({ tagline: tag }); };
  const move = (i, d) => { const o = [...look.order]; const j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; S.look = { ...S.look, order: o }; setLook({ order: o }); };
  const toggleW = (w) => { const h = look.hidden.includes(w) ? look.hidden.filter((x) => x !== w) : [...look.hidden, w]; S.look = { ...S.look, hidden: h }; setLook({ hidden: h }); };
  async function saved(kind, data) {
    crop = null; const r = await api('online:image', { kind, data }).catch(() => null);
    if (!r || !r.ok) return toast((r && r.error) || 'That picture could not be saved.', 'bad');
    await loadLook(); toast(kind === 'avatar' ? 'Picture changed.' : 'Banner changed.');
  }
  async function remove(kind) { await api('online:image', { kind, data: '' }); await loadLook(); }
  async function share(on) { await api('online:share', { on, keepPrompt: false }); await loadLook(); S.me = await api('online:me'); }
</script>

<aside class="panel glass" aria-label="Edit your profile" transition:fly={{ x: 400, duration: 420, easing: expoOut, opacity: 1 }}>
  <header><div class="grow"><h2>Edit profile</h2><div class="muted">Changes show straight away.</div></div><button class="btn primary sm" onclick={close}><Icon name="check" size={15} stroke={3} />Done</button></header>
  <div class="body">
    <section>
      <h3>Picture</h3>
      <div class="pic"><span class="av">{#if look.avatarImage}<img src={look.avatarImage} alt="" />{:else}<Icon name="user" size={24} />{/if}</span>
        <div class="col"><button class="btn sm" onclick={() => (crop = 'avatar')}><Icon name="image" size={15} />Change picture</button>{#if look.avatarImage}<button class="lnk" onclick={() => remove('avatar')}>Use my Steam picture</button>{/if}</div></div>
      {#if look.avatarImage && look.share}<div class="muted sm">For now, other players still see your Steam picture. Only you see this one.</div>{/if}
    </section>

    <section>
      <h3>Banner</h3>
      <Seg options={[['default', 'Game art'], ['gradient', 'Colours'], ['image', 'Picture']]} value={b.mode} label="Banner style" onchange={mode} />
      {#if b.mode === 'gradient'}
        <div class="cols"><label>From<input type="color" value={b.c1} oninput={(e) => live({ c1: e.currentTarget.value })} onchange={(e) => saveBanner({ c1: e.currentTarget.value })} /></label><label>To<input type="color" value={b.c2} oninput={(e) => live({ c2: e.currentTarget.value })} onchange={(e) => saveBanner({ c2: e.currentTarget.value })} /></label></div>
        <label class="sl">Angle<input type="range" min="0" max="360" value={b.angle} oninput={(e) => live({ angle: +e.currentTarget.value })} onchange={(e) => saveBanner({ angle: +e.currentTarget.value })} /></label>
      {/if}
      {#if b.mode === 'image'}<div class="rowb"><button class="btn sm" onclick={() => (crop = 'banner')}><Icon name="image" size={15} />Choose another</button><button class="lnk" onclick={() => remove('banner')}>Remove</button></div>{/if}
      <label class="sl">Blur<input type="range" min="0" max="24" value={b.blur || 0} oninput={(e) => live({ blur: +e.currentTarget.value })} onchange={(e) => saveBanner({ blur: +e.currentTarget.value })} /></label>
      <label class="sl">Darken<input type="range" min="0" max="80" value={b.dim || 0} oninput={(e) => live({ dim: +e.currentTarget.value })} onchange={(e) => saveBanner({ dim: +e.currentTarget.value })} /></label>
    </section>

    <section>
      <h3>Tagline</h3>
      <input class="txt" maxlength="80" placeholder="A short line under your name" bind:value={tag} onblur={saveTag} onkeydown={(e) => e.key === 'Enter' && (saveTag(), e.currentTarget.blur())} aria-label="Tagline" />
      <div class="faint cnt">{tag.length}/80</div>
    </section>

    <section>
      <h3>Colour</h3>
      <div class="sw">{#each swatches as c}<button class="chip" class:on={look.accent === c} style="background:{c}" aria-label={'Use ' + c} onclick={() => setLook({ accent: c })}></button>{/each}<input type="color" value={look.accent || '#7b5cff'} onchange={(e) => setLook({ accent: e.currentTarget.value })} aria-label="Pick a colour" />{#if look.accent}<button class="lnk" onclick={() => setLook({ accent: '' })}>Automatic</button>{/if}</div>
      <div class="muted sm">Colours the ring, bars and glow on your profile.</div>
    </section>

    <section>
      <h3>Widgets</h3>
      <div class="muted sm">Hide what you do not want on your profile, and put the rest in the order you like.</div>
      <div class="ws">
        {#each look.order as w, i (w)}
          <div class="w" class:off={look.hidden.includes(w)}>
            <span class="grow">{names[w]}</span>
            <button class="ib" aria-label="Move up" disabled={i === 0} onclick={() => move(i, -1)}><Icon name="up" size={15} /></button>
            <button class="ib" aria-label="Move down" disabled={i === look.order.length - 1} onclick={() => move(i, 1)}><Icon name="down" size={15} /></button>
            <button class="ib eye" aria-label={look.hidden.includes(w) ? 'Show ' + names[w] : 'Hide ' + names[w]} aria-pressed={!look.hidden.includes(w)} onclick={() => toggleW(w)}><Icon name={look.hidden.includes(w) ? 'eyeoff' : 'eye'} size={16} /></button>
          </div>
        {/each}
      </div>
    </section>

    <section>
      <h3>Who can see it</h3>
      <div class="shr"><div class="grow"><b>Share my profile</b><div class="muted sm">Other SteamLite players can see your picture, banner, tagline, top games and the widgets you leave on.</div></div><Toggle checked={!!look.share} onchange={share} /></div>
    </section>
  </div>
</aside>

{#if crop === 'avatar'}<ImageCrop title="Your picture" ratio={1} outW={256} outH={256} round onsave={(d) => saved('avatar', d)} onclose={() => (crop = null)} />{/if}
{#if crop === 'banner'}<ImageCrop title="Your banner" ratio={4.5} outW={1440} outH={320} onsave={(d) => saved('banner', d)} onclose={() => (crop = null)} />{/if}

<style>
  .panel { position: fixed; top: 0; right: 0; bottom: 0; z-index: 55; width: 370px; max-width: 100vw; display: flex; flex-direction: column; border-radius: 26px 0 0 26px; padding: 52px 0 0; background: rgba(14, 16, 24, 0.94); border-left: 1px solid var(--line2); box-shadow: -24px 0 60px -30px #000; }
  header { display: flex; align-items: center; gap: 10px; padding: 8px 18px 10px 22px; } h2 { font-size: 22px; letter-spacing: -0.02em; }
  .body { flex: 1; overflow-y: auto; padding: 0 18px 24px 22px; display: grid; gap: 22px; align-content: start; }
  section { display: grid; gap: 10px; } h3 { font-size: 11.5px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--faint); }
  .sm { font-size: 12.5px; } .lnk { color: var(--glow); font-weight: 650; font-size: 13px; text-align: left; } .lnk:hover { text-decoration: underline; }
  .pic { display: flex; align-items: center; gap: 16px; } .av { width: 76px; height: 76px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; background: var(--s2); border: 1px solid var(--line2); color: var(--muted); } .av img { width: 100%; height: 100%; object-fit: cover; } .col { display: grid; gap: 8px; justify-items: start; }
  .rowb { display: flex; align-items: center; gap: 14px; }
  .cols { display: flex; gap: 14px; } .cols label { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 13px; }
  input[type=color] { width: 40px; height: 32px; padding: 0; border: 1px solid var(--line2); border-radius: 9px; background: none; cursor: pointer; }
  .sl { display: flex; align-items: center; gap: 12px; color: var(--muted); font-size: 13px; } .sl input { flex: 1; accent-color: var(--glow); }
  .txt { width: 100%; height: 42px; } .cnt { font-size: 12px; text-align: right; margin-top: -6px; }
  .sw { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; } .chip { width: 28px; height: 28px; border-radius: 50%; border: 2px solid transparent; transition: transform .2s var(--spring), border-color .2s; } .chip:hover { transform: scale(1.12); } .chip.on { border-color: #fff; box-shadow: 0 0 0 2px var(--bg); }
  .ws { display: grid; gap: 6px; } .w { display: flex; align-items: center; gap: 4px; padding: 6px 6px 6px 14px; border-radius: 13px; background: var(--s1); border: 1px solid var(--line); font-weight: 600; font-size: 14px; transition: opacity .2s; } .w.off { opacity: .5; }
  .ib { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; color: var(--muted); } .ib:hover:not(:disabled) { background: var(--s3); color: var(--text); } .ib:disabled { opacity: .3; cursor: default; } .eye[aria-pressed=true] { color: var(--glow); }
  .shr { display: flex; gap: 14px; align-items: flex-start; padding: 14px; border-radius: 16px; background: var(--s1); border: 1px solid var(--line); }
  .body::-webkit-scrollbar { width: 10px; } .body::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.16); border: 3px solid transparent; background-clip: content-box; border-radius: 8px; } .body::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.3); background-clip: content-box; } .body::-webkit-scrollbar-track { background: transparent; }
</style>
