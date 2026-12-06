<script>
  import { onMount, onDestroy } from 'svelte';
  import { S, A, api, toast, go, refreshAccounts, switchAccount, signOutAll, applySettings, loadLibrary } from '../lib/state.svelte.js';
  import Toggle from '../parts/Toggle.svelte';
  import Icon from '../parts/Icon.svelte';

  // Everything about who you are in SteamLite, in one place: your Steam accounts, your SteamLite profile and who can see it, and the services you linked.
  let me = $state(S.me), gh = $state({ signedIn: false, login: '' }), dlink = $state(S.discordLink), dbusy = $state(false), dmsg = $state('');
  let confirmOut = $state(false), pub = $state(null), timer = 0;
  const active = $derived(A.profiles.find((p) => p.steamId === A.activeId) || A.profiles[0] || null);
  const picture = $derived((S.look && S.look.avatarImage) || (active && active.avatar) || '');
  const share = $derived(!!S.settings.onlineShare);

  onMount(async () => {
    refreshAccounts();
    api('online:me').then((m) => { if (m) { me = m; S.me = m; } }).catch(() => { });
    api('github:status').then((g) => g && (gh = g)).catch(() => { });
    api('discord:link').then((l) => { dlink = l; S.discordLink = l; }).catch(() => { });
  });
  onDestroy(() => { clearInterval(timer); clearInterval(dTimer); api('github:cancel'); api('discord:oauthCancel'); });

  // ---- the SteamLite profile
  async function setShare(v) { await api('settings:set', { onlineShare: v }); S.settings = { ...S.settings, onlineShare: v }; applySettings(); api('online:me').then((m) => { if (m) { me = m; S.me = m; } }); toast(v ? 'Your profile can now be seen by other SteamLite players.' : 'Your profile is hidden from other SteamLite players.'); }
  const showDiscord = $derived(!!S.settings.onlineDiscord);
  async function setShowDiscord(v) { await api('settings:set', { onlineDiscord: v }); S.settings = { ...S.settings, onlineDiscord: v }; api('online:setLook', {}); toast(v ? 'Your Discord name is shown on your profile.' : 'Your Discord name is hidden.'); }
  async function copyCode() { const ok = await api('app:copyText', me.code); toast(ok ? 'Friend code copied.' : 'Could not copy it.', ok ? undefined : 'bad'); }
  const editProfile = () => { go('profile'); setTimeout(() => (S.editOpen = true), 450); };

  // ---- Steam accounts
  async function sw(id) { await switchAccount(id); toast('Switched account.'); refreshAccounts(); }
  async function rm(id) { await api('account:remove', id); refreshAccounts(); }
  async function out() { confirmOut = false; await signOutAll(); }

  // ---- Discord
  // sign in with Discord: the browser opens Discord's own page, you approve, and Discord tells SteamLite who you are
  let dflow = $state(null), dTimer = 0;
  async function connectDiscord() {
    dmsg = ''; dbusy = true; const r = await api('discord:oauthStart').catch(() => null); dbusy = false;
    if (!r || !r.ok) { dmsg = (r && r.error) || 'Could not start the sign-in.'; return; }
    dflow = { step: 'wait', url: r.url };
    clearInterval(dTimer);
    dTimer = setInterval(async () => {
      const p = await api('discord:oauthPoll').catch(() => null);
      if (!dflow) return clearInterval(dTimer);
      if (p && p.done) { clearInterval(dTimer); dlink = p.link; S.discordLink = p.link; dflow = null; toast('Signed in with Discord as ' + p.link.name + '.'); }
      else if (p && p.error) { clearInterval(dTimer); dflow = { step: 'err', err: p.error }; }
    }, 1500);
  }
  function dClose() { clearInterval(dTimer); api('discord:oauthCancel'); dflow = null; }
  async function unlinkDiscord() { await api('discord:unlink'); dlink = null; S.discordLink = null; }

  // ---- GitHub (used to publish modules): a short code you type on github.com
  async function ghStart() {
    pub = { step: 'work', code: '', uri: '', err: '' };
    const r = await api('github:start').catch(() => null);
    if (!r || !r.ok) return (pub = { ...pub, step: 'err', err: (r && r.error) || 'GitHub could not be reached.' });
    pub = { ...pub, step: 'code', code: r.code, uri: r.uri };
    clearInterval(timer);
    timer = setInterval(async () => {
      const p = await api('github:poll').catch(() => null);
      if (!pub || pub.step !== 'code') return clearInterval(timer);
      if (p && p.done) { clearInterval(timer); gh = { signedIn: true, login: p.login }; pub = null; toast('Signed in to GitHub as ' + (p.login || 'you') + '.'); }
      else if (p && p.error) { clearInterval(timer); pub = { ...pub, step: 'err', err: p.error }; }
    }, 2000);
  }
  function ghClose() { clearInterval(timer); api('github:cancel'); pub = null; }
  async function ghOut() { await api('github:signOut'); gh = { signedIn: false, login: '' }; toast('Signed out of GitHub.'); }
</script>

<div class="page mid">
  <div class="phead"><div class="hd rise" style="--i:0"><h1 class="title">Account</h1><p class="sub">You, your Steam accounts and everything you have linked</p></div></div>

  <!-- you -->
  <div class="card me rise" style="--i:1">
    <div class="pic">{#if picture}<img src={picture} alt="" draggable="false" />{:else}<span>{((active && active.name) || '?')[0].toUpperCase()}</span>{/if}<i class="dot" class:off={me && me.offline}></i></div>
    <div class="who">
      <h2>{(S.look && S.look.name) || (me && me.name) || (active && active.name) || 'You'}</h2>
      <div class="faint">Steam ID {(active && active.steamId) || (me && me.steamid) || ''}</div>
      <div class="chips">
        <span class="pill" class:ok={me && me.linked}>{me && me.linked ? 'SteamLite account linked' : me && me.offline ? 'SteamLite is offline' : 'Not linked yet'}</span>
        {#if share}<span class="pill ok">Profile shared</span>{:else}<span class="pill">Profile private</span>{/if}
      </div>
    </div>
    <div class="acts"><button class="btn primary" onclick={editProfile}><Icon name="pencil" size={16} />Edit profile</button><button class="btn" onclick={() => go('profile')}><Icon name="user" size={16} />View profile</button></div>
    {#if me && me.code}
      <button class="code" onclick={copyCode} title="Copy your friend code"><span><small>Your friend code</small><b>{me.code}</b></span><Icon name="layers" size={18} /></button>
    {/if}
  </div>

  <!-- Steam accounts -->
  <div class="sech rise" style="--i:2"><h2>Steam accounts</h2></div>
  <div class="card list rise" style="--i:3">
    {#each A.profiles as a (a.steamId)}
      <div class="row acc"><div class="av">{#if a.avatar}<img src={a.avatar} alt="" />{:else}<span>{(a.name || '?')[0].toUpperCase()}</span>{/if}</div>
        <div class="grow"><b>{a.name}</b><div class="faint">{a.steamId}</div></div>
        {#if a.steamId === A.activeId}<span class="signed"><Icon name="check" size={14} stroke={3} />In use</span>{:else}<button class="btn sm" onclick={() => sw(a.steamId)}>Switch</button><button class="btn sm danger" onclick={() => rm(a.steamId)}>Remove</button>{/if}</div>
    {/each}
    <div class="row"><button class="btn" onclick={() => (S.addAccount = true)}><Icon name="plus" size={17} />Add a Steam account</button><div class="grow"></div><button class="btn danger" onclick={() => (confirmOut = true)}><Icon name="logout" size={17} />Sign out of everything</button></div>
  </div>

  <!-- privacy -->
  <div class="sech rise" style="--i:4"><h2>Profile and privacy</h2></div>
  <div class="card list rise" style="--i:5">
    <div class="row opt"><div class="grow"><b>Share my profile</b><div class="muted">Other SteamLite players can see your picture, banner, tagline, top games and the widgets you leave on. Off, and nobody but you can see it.</div></div><Toggle checked={share} onchange={setShare} /></div>
    <div class="row opt"><div class="grow"><b>Show my Discord on my profile</b><div class="muted">{#if !dlink}Sign in with Discord below first.{:else if !share}Turn on Share my profile first.{:else}Friends see your Discord name on your profile and a small Discord mark next to you in their friends list. It is off until you turn it on.{/if}</div></div><span class:off={!dlink || !share}><Toggle checked={showDiscord && !!dlink && share} onchange={setShowDiscord} /></span></div>
    <div class="row opt"><div class="grow"><b>What others see</b><div class="muted">Change your picture, banner, tagline, colour and widgets, and hide any of them, from the profile editor.</div></div><button class="btn" onclick={editProfile}>Open the editor</button></div>
  </div>

  <!-- linked services -->
  <div class="sech rise" style="--i:6"><h2>Linked services</h2></div>
  <div class="card list rise" style="--i:7">
    <div class="row opt"><div class="svc discord"><img src="/discord/symbol-white.svg" alt="" draggable="false" /></div>
      <div class="grow"><b>Discord</b><div class="muted">{#if dlink}Signed in as <b>{dlink.name}</b>{dlink.username && dlink.username !== dlink.name ? ' (' + dlink.username + ')' : ''}{dlink.verified ? ', confirmed by Discord' : ''}. It shows on your profile.{:else}Sign in with your Discord account. Discord's own page opens in your browser, and SteamLite only learns your name and picture. It never sees your password or your messages.{/if}{#if dmsg} <span class="bad">{dmsg}</span>{/if}</div></div>
      {#if dlink}<button class="btn" onclick={unlinkDiscord}>Disconnect</button>{:else}<button class="btn discordb" disabled={dbusy} onclick={connectDiscord}>{dbusy ? 'Opening...' : 'Sign in with Discord'}</button>{/if}</div>
    <div class="row opt"><div class="svc github"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.4-5.27 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z"/></svg></div>
      <div class="grow"><b>GitHub</b><div class="muted">{#if gh.signedIn}Signed in as <b>{gh.login || 'you'}</b>. It is only used to publish your modules as Gists, and it cannot touch anything else on your account.{:else}Sign in to publish your own modules from Customise. SteamLite only asks to create and change Gists.{/if}</div></div>
      {#if gh.signedIn}<button class="btn" onclick={ghOut}>Sign out</button>{:else}<button class="btn" onclick={ghStart}>Sign in</button>{/if}</div>
  </div>

  <!-- your data -->
  <div class="sech rise" style="--i:8"><h2>Your data</h2></div>
  <div class="card list rise" style="--i:9">
    <div class="row opt"><div class="grow"><b>Open the data folder</b><div class="muted">Where SteamLite keeps your settings, favorites, modules and play time, on this PC. Nothing in it is sent anywhere unless you share your profile.</div></div><button class="btn" onclick={() => api('app:openDataFolder')}><Icon name="folder" size={17} />Open</button></div>
  </div>
</div>

{#if dflow}
  <div class="back" role="presentation" onclick={dClose}><div class="dlg glass" role="dialog" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => { }}>
    {#if dflow.step === 'wait'}<h2>Continue in your browser</h2><p class="muted">Discord's page opened in your browser. Approve it there and this window updates by itself. SteamLite only asks who you are.</p>
      <div class="wait"><span class="spin"></span>Waiting for Discord...</div>
      <div class="dr"><button class="btn" onclick={dClose}>Cancel</button><button class="btn" onclick={() => api('app:openUrl', dflow.url)}>Open it again</button></div>
    {:else}<h2>That did not work</h2><p class="muted">{dflow.err}</p><div class="dr"><button class="btn" onclick={dClose}>Close</button><button class="btn primary" onclick={() => { dflow = null; connectDiscord(); }}>Try again</button></div>{/if}
  </div></div>
{/if}

{#if confirmOut}
  <div class="back" role="presentation" onclick={() => (confirmOut = false)}><div class="dlg glass" role="alertdialog" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => { }}>
    <h2>Sign out of SteamLite?</h2><p class="muted">This signs out of every Steam account in SteamLite on this PC. Your settings and play time stay where they are.</p>
    <div class="dr"><button class="btn" onclick={() => (confirmOut = false)}>Cancel</button><button class="btn danger" onclick={out}>Sign out</button></div>
  </div></div>
{/if}

{#if pub}
  <div class="back" role="presentation" onclick={ghClose}><div class="dlg glass" role="dialog" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => { }}>
    {#if pub.step === 'work'}<h2>Starting...</h2><p class="muted">Asking GitHub for a code.</p>
    {:else if pub.step === 'code'}<h2>Sign in to GitHub</h2><p class="muted">Open GitHub and type this code. SteamLite only asks to create and change Gists, nothing else on your account.</p>
      <div class="gcode">{pub.code}</div><div class="dr"><button class="btn" onclick={ghClose}>Cancel</button><button class="btn primary" onclick={() => api('app:openUrl', pub.uri)}>Open GitHub</button></div><p class="muted sm">Waiting for you to approve it...</p>
    {:else}<h2>That did not work</h2><p class="muted">{pub.err}</p><div class="dr"><button class="btn" onclick={ghClose}>Close</button></div>{/if}
  </div></div>
{/if}

<style>
  .hd { text-align: center; }
  .list { padding: 6px 22px; display: grid; } .list > * { padding: 18px 0; border-bottom: 1px solid var(--line); } .list > *:last-child { border-bottom: 0; }
  .list > .row { display: flex; align-items: center; gap: 16px; } .grow { flex: 1; min-width: 0; } .muted { line-height: 1.5; margin-top: 2px; }
  .me { display: grid; grid-template-columns: auto 1fr auto; gap: 18px 22px; align-items: center; padding: 22px 26px; margin-bottom: 8px; }
  .pic { position: relative; width: 84px; height: 84px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(135deg, var(--glow), var(--accent2)); } .pic img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; } .pic span { font-size: 34px; font-weight: 800; color: var(--accent-ink); }
  .dot { position: absolute; right: 2px; bottom: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--good); border: 3px solid var(--bg-raise); } .dot.off { background: var(--faint); }
  .who h2 { font-size: 26px; margin: 0 0 2px; } .chips { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
  .pill { font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 999px; background: var(--s2); color: var(--muted); } .pill.ok { background: color-mix(in srgb, var(--good) 20%, transparent); color: var(--good); }
  .acts { display: flex; flex-direction: column; gap: 8px; }
  .code { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 18px; border-radius: var(--r); background: var(--s1); border: 1px solid var(--line2); text-align: left; color: var(--muted); transition: background .2s, transform .5s var(--spring, ease); } .code:hover { background: var(--s2); transform: translateY(-2px); }
  .code small { display: block; font-size: 12px; color: var(--faint); } .code b { font-size: 22px; letter-spacing: .14em; color: var(--text); }
  .acc .av { width: 42px; height: 42px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; background: linear-gradient(135deg, var(--glow), var(--accent2)); flex: none; } .acc .av img { width: 100%; height: 100%; object-fit: cover; } .acc .av span { font-weight: 800; color: var(--accent-ink); }
  .signed { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; color: var(--good); }
  .svc { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; flex: none; background: var(--s2); color: var(--text); } .svc.discord { background: #5865F2; } .svc.discord img { width: 24px; } .svc.github { background: #24292f; color: #fff; }
  .discordb { background: #5865F2; border-color: transparent; color: #fff; } .bad { color: var(--bad); }
  .back { position: fixed; inset: 0; z-index: 170; display: grid; place-items: center; background: rgba(4, 5, 8, 0.7); backdrop-filter: blur(8px); } .dlg { width: min(440px, calc(100vw - 48px)); padding: 26px; display: grid; gap: 12px; border-radius: 24px; background: rgba(18, 20, 28, 0.96); box-shadow: var(--shadow-lg); } .dlg h2 { font-size: 21px; } .dlg p { font-size: 14px; line-height: 1.55; } .dr { display: flex; gap: 10px; justify-content: flex-end; }
  .off { opacity: .4; pointer-events: none; }
  .wait { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 14px; background: var(--s2); color: var(--muted); font-weight: 600; } .spin { width: 18px; height: 18px; border-radius: 50%; border: 3px solid var(--s3); border-top-color: var(--accent); animation: spinr .8s linear infinite; } @keyframes spinr { to { transform: rotate(360deg); } }
  .gcode { font: 700 34px Consolas, monospace; letter-spacing: .18em; text-align: center; padding: 16px; border-radius: 16px; background: var(--s2); border: 1px solid var(--line2); user-select: all; } .sm { font-size: 12.5px; }
</style>
