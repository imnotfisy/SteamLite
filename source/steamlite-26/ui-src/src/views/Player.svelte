<script>
  import { onMount } from 'svelte';
  import { S, api, goBack, openGame, toast } from '../lib/state.svelte.js';
  import { reveal } from '../lib/actions.js';
  import { ago } from '../lib/util.js';
  import Hero from '../parts/Hero.svelte';
  import Cover from '../parts/Cover.svelte';
  import Icon from '../parts/Icon.svelte';

  // Someone else's profile: what they have set for it on SteamLite (their banner, picture, tagline, colour and top games).
  let d = $state(undefined);
  onMount(async () => { d = await api('friends:player', S.player || {}).catch(() => null); });
  const look = $derived(d && d.look ? d.look : { has: false });
  const sum = $derived(d && d.summary);
  const name = $derived((sum && sum.personaname) || look.name || (S.player && S.player.name) || 'Player');
  const avatar = $derived(look.avatar || (sum && sum.avatarfull) || '');
  const states = ['Offline', 'Online', 'Busy', 'Away', 'Snoozing', 'Online', 'Online'];
  const status = $derived(sum ? (sum.gameextrainfo ? 'Playing ' + sum.gameextrainfo : sum.personastate > 0 ? states[sum.personastate] : sum.lastlogoff ? 'Last online ' + ago(sum.lastlogoff * 1000).toLowerCase() : 'Offline') : '');
  const online = $derived(!!(sum && (sum.personastate > 0 || sum.gameextrainfo)));
  const showTop = $derived(look.has && !(look.hidden || []).includes('top') && (look.showcase || []).length);
  const gameOf = (id) => S.games.find((g) => g.id === String(id)) || { id: String(id), name: '' };
  const mine = (id) => S.games.some((g) => g.id === String(id));
  const banner = $derived(look.banner || { mode: 'default' });
</script>

<div class="page" style={look.accent ? '--glow:' + look.accent + ';' : ''}>
  <button class="back btn sm" onclick={goBack}><Icon name="back" size={15} />Back</button>
  {#if d === undefined}<div class="skel" style="height:260px;border-radius:26px"></div>
  {:else if !d || !d.ok}<h1 class="title">Profile</h1><p class="muted">That profile could not be loaded. It may be private, or SteamLite Online may not be reachable.</p>
  {:else}
    <Hero {name} {avatar} level={d.level || look.level || 0} tagline={look.tagline || ''} eyebrow={look.has ? 'SteamLite profile' : 'Steam profile'} {banner} bannerImage={look.bannerUrl || ''} fav={showTop ? gameOf(look.showcase[0]) : null}>
      {#snippet meta()}
        <div class="meta">{#if sum}<span class="dot" class:on={online}></span><span>{status}</span>{/if}</div>
      {#if look.discord}<button class="dchip" title="Copy their Discord name" onclick={() => api('app:copyText', look.discord).then(() => toast('Discord name copied.'))}><img src="/discord/symbol-white.svg" alt="" draggable="false" />{look.discord}</button>{/if}
      {/snippet}
      {#snippet acts()}
        {#if sum && sum.profileurl}<button class="btn" onclick={() => api('app:openUrl', sum.profileurl)}><Icon name="ext" size={16} />Open on Steam</button>{/if}
      {/snippet}
    </Hero>

    {#if !look.has}
      <div class="card note rise" style="--i:1"><b>{name} has not set up a SteamLite profile yet.</b><div class="muted">When they do, their banner, picture and top games show up here.</div></div>
    {/if}

    {#if showTop}
      <div class="sech" use:reveal><h2>Top games</h2></div>
      <div class="cards" use:reveal>
        {#each look.showcase as id, i}
          <button class="pc" onclick={() => mine(id) && openGame(id)} class:dead={!mine(id)} title={gameOf(id).name}>
            <div class="pa"><Cover g={gameOf(id)} kind="capsule" /><span class="rk">{i + 1}</span></div>
            {#if gameOf(id).name}<div class="nm ellipsis">{gameOf(id).name}</div>{/if}
          </button>
        {/each}
      </div>
    {/if}
  {/if}
</div>

<style>
  .back { margin-bottom: 12px; }
  .meta { display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: 14px; }
  .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--faint); } .dot.on { background: #46d17b; box-shadow: 0 0 10px #46d17b; }
  .note { padding: 22px 24px; display: grid; gap: 4px; max-width: 640px; }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 16px; }
  .pc { text-align: left; display: grid; gap: 8px; align-content: start; cursor: pointer; } .pc.dead { cursor: default; }
  .pa { position: relative; aspect-ratio: 2 / 3; border-radius: 12px; overflow: hidden; background: var(--bg-raise); border: 1px solid var(--line); transition: transform .25s var(--ease), border-color .2s; } .pc:not(.dead):hover .pa { transform: translateY(-3px); border-color: var(--accent); }
  .rk { position: absolute; left: 8px; top: 8px; min-width: 26px; height: 26px; padding: 0 7px; border-radius: 9px; display: grid; place-items: center; font-size: 13px; font-weight: 750; background: rgba(10, 8, 20, .72); }
  .nm { font-weight: 650; font-size: 14px; }
  .dchip { margin-top: 10px; display: inline-flex; align-items: center; gap: 8px; padding: 5px 14px 5px 8px; border-radius: 999px; font-size: 13px; font-weight: 650; color: var(--text); background: rgba(88, 101, 242, 0.22); border: 1px solid rgba(88, 101, 242, 0.5); transition: transform .5s var(--spring, ease), background .2s; } .dchip:hover { background: rgba(88, 101, 242, 0.34); transform: translateY(-2px); } .dchip img { width: 18px; height: 18px; }
</style>
