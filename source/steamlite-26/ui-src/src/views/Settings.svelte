<script>
  import { onMount, onDestroy, tick } from 'svelte';
  import { S, api, toast, loadLibrary, refreshAccounts, applySettings, go, remember } from '../lib/state.svelte.js';
  import Toggle from '../parts/Toggle.svelte';
  import Seg from '../parts/Seg.svelte';
  import EpicSteps from '../parts/EpicSteps.svelte';
  import DiscordCard from '../parts/DiscordCard.svelte';
  import Icon from '../parts/Icon.svelte';
  import { magnet } from '../lib/magnet.js';
  import { themeOpen } from '../lib/util.js';
  import Ver from '../parts/Ver.svelte';
  import { fly, fade } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';

  const isBeta = $derived(S.version.endsWith('.beta'));
  // Changes are kept in a draft until you press Save. cfg is what the page shows: what is saved, with the draft on top.
  // the preview of the Discord card: it follows the switches below, before anything is saved
  let dprev = $state(null), dmode = $state('game'), dT = 0;
  $effect(() => { const o = { discordNames: cfg.discordNames !== false, discordStats: cfg.discordStats !== false, discordBrowse: cfg.discordBrowse !== false, discordButtons: cfg.discordButtons !== false }, m = dmode; clearTimeout(dT); dT = setTimeout(async () => { dprev = await api('presence:preview', { mode: m, options: o }).catch(() => null); }, 160); });
  let dlink = $state(null), dbusy = $state(false), dmsg = $state('');
  onMount(() => { api('discord:link').then((l) => (dlink = l)).catch(() => { }); });
  async function connectDiscord() { dbusy = true; dmsg = ''; const r = await api('discord:connect').catch(() => ({ ok: false, error: 'Could not connect.' })); dbusy = false; if (r && r.ok) { dlink = r.link; S.discordLink = r.link; toast('Discord connected.'); } else dmsg = (r && r.error) || 'Could not connect.'; }
  async function unlinkDiscord() { await api('discord:unlink'); dlink = null; S.discordLink = null; }
  // the 27.1 interface preview: downloaded from GitHub, then switched on and off here
  let pv = $state({ installed: null, enabled: false }), pvBusy = $state(''), pvAvail = $state(null);
  const pvMb = (n) => (n / 1048576).toFixed(1) + ' MB';
  async function pvLoad() { pv = (await api('uipreview:status').catch(() => null)) || pv; if (!pv.installed) pvAvail = await api('uipreview:available').catch(() => null); }
  onMount(pvLoad);
  async function pvGet() { pvBusy = 'get'; const r = await api('uipreview:download').catch(() => ({ ok: false, error: 'The download did not work.' })); pvBusy = ''; if (!r.ok) return toast(r.error, 'bad'); toast('The 27.1 preview is downloaded.'); await pvLoad(); }
  async function pvToggle(v) { const r = await api('uipreview:set', v); if (!r.ok) return toast(r.error, 'bad'); pvBusy = 'reload'; setTimeout(() => location.reload(), 350); }
  async function pvRemove() { await api('uipreview:remove'); toast('The preview is removed.'); const was = pv.enabled; await pvLoad(); if (was) location.reload(); }
  let draft = $state({}), stableAsk = $state(false), stableBusy = $state(false), stablePct = $state(0);
  // from a beta: download the newest stable Setup and run it (it knows the SteamLite here is a beta and says "Returning to stable...")
  async function goStable() {
    stableBusy = true; stablePct = 0; stableAsk = false;
    const off = window.sl.on('stable:progress', (p) => { stablePct = p.percent; });
    const r = await api('update:goStable').catch((e) => ({ ok: false, error: String(e && e.message || e) }));
    if (typeof off === 'function') off();
    if (!r || !r.ok) { stableBusy = false; toast((r && r.error) || 'Could not go back to stable.', 'bad'); }
  }
  const cfg = $derived({ ...S.settings, ...draft });
  const dirty = $derived(Object.keys(draft).length > 0);
  const channel = $derived(cfg.channel || 'beta');
  function set(k, v) {
    const saved = S.settings[k];
    if (v === saved || (!v && !saved)) { const { [k]: _gone, ...others } = draft; draft = others; } else draft = { ...draft, [k]: v };
  }
  // the sections down the left, the search above, and which rows are on show
  const CATS = [['general', 'General', 'cog'], ['appearance', 'Appearance', 'sliders'], ['library', 'Library', 'library'], ['notify', 'Notifications', 'news'], ['connections', 'Connections', 'ext'], ['discord', 'Discord', 'discord'], ['updates', 'Updates', 'refresh'], ['data', 'Data and help', 'folder']];
  let q = $state(''), cat = $state(CATS.some((c) => c[0] === S.ui.setcat) ? S.ui.setcat : 'general'), root = $state(null), panes = $state(null), nohit = $state(false);
  const show = (id) => !!q.trim() || cat === id;                      // searching looks through every section
  // switching section: the settings slide in from the direction of the section you picked (down the list: up from below), and the old ones slide away
  let dir = $state(1);
  const view = $derived(q.trim() ? 'all' : cat);
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || S.settings.reduceMotion;
  const slideIn = () => (still() ? { duration: 0 } : { y: 34 * dir, duration: 520, delay: 90, easing: expoOut });
  const slideOut = () => (still() ? { duration: 0 } : { y: -34 * dir, duration: 240 });
  function pick(id) { if (id === cat) { q = ''; return; } dir = CATS.findIndex((c) => c[0] === id) > CATS.findIndex((c) => c[0] === cat) ? 1 : -1; cat = id; q = ''; remember({ setcat: id }); panes && panes.scrollTo({ top: 0 }); }
  // searching hides the rows that do not match (and the sections left empty); it runs again whenever the page changes what it shows
  $effect(() => {
    q; cat; JSON.stringify(cfg); pv.installed; pv.enabled; stableAsk; stableBusy; dlink; S.settings.betaBuild;
    tick().then(() => {
      if (!root) return; const s = q.trim().toLowerCase(); let hits = 0;
      const rows = root.querySelectorAll('.row.opt, .notice, .dprev');
      rows.forEach((r) => { const on = !s || r.textContent.toLowerCase().includes(s); r.hidden = !on; if (on) hits++; });
      root.querySelectorAll('section.grp').forEach((sec) => { sec.hidden = !!s && !sec.querySelector('.row.opt:not([hidden]), .notice:not([hidden]), .dprev:not([hidden])'); });
      nohit = !!s && !hits;
    });
  });
  const pickChannel = (c) => set('channel', c);
  async function save() {
    const d = { ...draft }; await api('settings:set', d);
    Object.assign(S.settings, d); applySettings(); draft = {}; toast('Settings saved.');
    if ('showAllApps' in d || 'smartLibrary' in d) reload();
    if ('channel' in d) check();                                       // a new channel looks for its update straight away
  }
  let accounts = $state({ profiles: [], activeId: null }), checking = $state(false);
  const refresh = async () => { accounts = await api('account:list'); refreshAccounts(); };
  onMount(refresh);
  async function reload() { S.games = []; await loadLibrary(); }
  async function sw(id) { await api('account:switch', id); S.steamId = id; await refresh(); reload(); toast('Switched account.'); }
  async function rm(id) { await api('account:remove', id); refresh(); }
  $effect(() => { if (!S.addAccount) refresh(); });     // the list updates when the add-account dialog closes
  async function out() { await api('account:signOut'); S.signedIn = false; S.games = []; }
  async function check() { checking = true; const r = await api('update:check'); checking = false; if (!r.ok) toast(r.error, 'bad'); else if (r.available) { S.update = { version: r.version, notes: r.notes }; S.updateHidden = false; } else toast('You are on the latest version.'); }
  // the core copies it with Windows' own clip.exe, so the window never asks for clipboard permission
  async function copyDiag() { const ok = await api('app:copyDiagnostics'); toast(ok ? 'Copied. Paste it into your bug report.' : 'Could not copy. Try again.', ok ? undefined : 'bad'); }
  async function clearCache() { const r = await api('app:clearCache'); toast(r.files ? 'Cleared ' + r.files + ' saved Steam files. They load again when needed.' : 'Nothing saved to clear.'); }
  const open = (u) => api('app:openUrl', u);
  const scales = [['small', 'Small'], ['normal', 'Standard'], ['large', 'Large'], ['larger', 'Larger']], vols = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], pages = [['home', 'Home'], ['library', 'Library'], ['last', 'Last page']], sorts = [['name', 'A to Z'], ['played', 'Most played'], ['recent', 'Recent'], ['installed', 'Installed first'], ['size', 'Largest']];
</script>

<div class="page set" bind:this={root}>
  <div class="phead"><div class="shead rise" style="--i:0"><div><h1 class="title">Settings</h1><p class="sub">SteamLite <Ver v={S.version} />{isBeta ? ' (beta build)' : ''}</p></div>
    <label class="find"><Icon name="search" size={16} /><input type="search" placeholder="Search settings" aria-label="Search settings" bind:value={q} />{#if q}<button class="clr" aria-label="Clear the search" onclick={(e) => { e.preventDefault(); q = ''; }}><Icon name="x" size={14} /></button>{/if}</label></div></div>
  <div class="cols">
    <nav class="cats rise" style="--i:1" aria-label="Settings sections">{#each CATS as [id, label, icon] (id)}<button class:on={!q.trim() && cat === id} onclick={() => pick(id)}><Icon name={icon} size={18} />{label}</button>{/each}</nav>
    <div class="panes" bind:this={panes}>
    <div class="stack">{#key view}<div class="pg" in:fly={slideIn()} out:fly={slideOut()}>
    {#if show('general')}
    <section class="grp">
      <h2>Account</h2>
  <div class="card list">
    <div class="row opt"><div class="grow"><b>Your accounts, profile and linked services</b><div class="muted">Steam accounts, who can see your profile, Discord and GitHub are all on the Account page now.</div></div><button class="btn" onclick={() => go('account')}><Icon name="user" size={17} />Open Account</button></div>
  </div>
    </section>
    {/if}
    {#if show('general')}
    <section class="grp">
      <h2>Startup and behaviour</h2>
  <div class="card list">
    <div class="row opt"><div class="grow"><b>Start with Windows</b><div class="muted">Open SteamLite when you sign in to your PC.</div></div><Toggle checked={cfg.startWithWindows} onchange={(v) => set('startWithWindows', v)} /></div>
    <div class="row opt"><div class="grow"><b>Start minimised</b><div class="muted">When Windows starts SteamLite for you, it waits in the tray instead of opening a window. Needs Start with Windows.</div></div><Toggle checked={!!cfg.startMinimised} onchange={(v) => set('startMinimised', v)} /></div>
    <div class="row opt"><div class="grow"><b>Close to the tray</b><div class="muted">The close button hides SteamLite to the tray instead of quitting, so play time keeps counting. Right-click the tray icon for your recent games.</div></div><Toggle checked={!!cfg.closeToTray} onchange={(v) => set('closeToTray', v)} /></div>
    <div class="row opt"><div class="grow"><b>Show in Island</b><div class="muted">If the separate Island app is running, SteamLite shows the game you are playing (with a Stop button), how long your session was, and update progress in its pill at the top of your screen.</div></div><Toggle checked={cfg.island !== false} onchange={(v) => set('island', v)} /></div>
    <div class="row opt"><div class="grow"><b>Open on</b><div class="muted">The page SteamLite shows when it starts.</div></div><Seg options={pages} value={cfg.startPage} label="Start page" onchange={(v) => set('startPage', v)} /></div>
    <div class="row opt"><div class="grow"><b>Show the opening screen</b><div class="muted">The short logo screen when SteamLite starts.</div></div><Toggle checked={cfg.splash !== false} onchange={(v) => set('splash', v)} /></div>
    <div class="row opt"><div class="grow"><b>Show what changed after an update</b><div class="muted">The first time SteamLite opens after an update, it shows the release notes.</div></div><Toggle checked={cfg.whatsNew !== false} onchange={(v) => set('whatsNew', v)} /></div>
    <div class="row opt"><div class="grow"><b>Ask before closing during a game</b><div class="muted">Closing SteamLite stops counting your play time, so it checks first.</div></div><Toggle checked={cfg.confirmClose !== false} onchange={(v) => set('confirmClose', v)} /></div>
  </div>
    </section>
    {/if}
    {#if show('appearance')}
    <section class="grp">
      <h2>Themes</h2>
  <div class="card list"><div class="row opt"><div class="grow"><b>Themes have moved</b><div class="muted">Pick a theme, and make your own look, in Customise.</div></div><button class="btn" onclick={() => { remember({ modTab: 'themes' }); go('customise'); }}><Icon name="sliders" size={17} />Open Customise</button></div></div>
    </section>
    {/if}
    {#if show('appearance')}
    <section class="grp">
      <h2>Appearance and performance</h2>
  <div class="card list">
    <div class="row opt"><div class="grow"><b>App size</b><div class="muted">Makes everything in SteamLite bigger: text, buttons, covers and spacing. Small is 90%, Standard is 100%, Large is 115% and Larger is 130%. Small fits more on a small screen, and the bigger sizes suit high resolution screens or sitting further back.</div></div><Seg options={scales} value={cfg.uiScale || 'normal'} label="App size" onchange={(v) => set('uiScale', v)} /></div>
    <div class="row opt"><div class="grow"><b>Colours from the game's art</b><div class="muted">The accent colour follows the game you are looking at. Off keeps the standard steel grey.</div></div><Toggle checked={!!cfg.artColour} onchange={(v) => set('artColour', v)} /></div>
    <div class="row opt"><div class="grow"><b>Animated background</b><div class="muted">The slowly moving glow behind the app.</div></div><Toggle checked={cfg.animBg !== false} onchange={(v) => set('animBg', v)} /></div>
    <div class="row opt"><div class="grow"><b>Lighter animations during a game</b><div class="muted">While a game is running, looping animations stop and the blur behind panels is switched off, so SteamLite uses less of your GPU.</div></div><Toggle checked={cfg.gameLite !== false} onchange={(v) => set('gameLite', v)} /></div>
    <div class="row opt"><div class="grow"><b>Pause SteamLite while you play</b><div class="muted">While a game is running and SteamLite is in the background, its window is paused completely: it draws nothing and uses almost no CPU, GPU or memory. It wakes up the moment you open it.</div></div><Toggle checked={!!cfg.pauseInGame} onchange={(v) => set('pauseInGame', v)} /></div>
    <div class="row opt"><div class="grow"><b>Simpler graphics</b><div class="muted">Turns off blur and large soft shadows. This makes SteamLite smoother on older PCs, virtual machines and Linux. It is on by default on Linux.</div></div><Toggle checked={!!cfg.lightGfx} onchange={(v) => set('lightGfx', v)} /></div>
    <div class="row opt"><div class="grow"><b>Reduce motion</b><div class="muted">Turns off most animations. SteamLite also follows the Windows setting.</div></div><Toggle checked={!!cfg.reduceMotion} onchange={(v) => set('reduceMotion', v)} /></div>
    <div class="row opt"><div class="grow"><b>Preview the 27.1 UI</b><div class="muted">A first look at the next interface: a floating dock, fluid springy animations and stretchy scrolling. It downloads from GitHub{#if !pv.installed && pvAvail && pvAvail.ok} ({pvMb(pvAvail.size)}){/if}, and the normal interface is untouched. If it ever misbehaves, press <b>Ctrl + Alt + Shift + U</b> to go back. {#if pv.installed}Downloaded: version {pv.installed.version}.{/if}</div></div>
      {#if !pv.installed}<button class="btn" disabled={pvBusy === 'get'} onclick={pvGet}><Icon name="download" size={17} />{pvBusy === 'get' ? 'Downloading...' : 'Download'}</button>
      {:else}{#if pv.enabled}<button class="btn sm" onclick={() => window.dispatchEvent(new Event('sl-showcase'))}>Take the tour</button>{/if}<Toggle checked={pv.enabled} onchange={pvToggle} /><button class="btn sm" onclick={pvRemove}>Remove</button>{/if}</div>
  </div>
    </section>
    {/if}
    {#if show('library')}
    <section class="grp">
      <h2>Library</h2>
  <div class="card list">
    <div class="row opt"><div class="grow"><b>Sort the library by</b><div class="muted">How games are ordered when you open the library.</div></div><Seg options={sorts} value={cfg.defaultSort} label="Default sort" onchange={(v) => set('defaultSort', v)} /></div>
    <div class="row opt"><div class="grow"><b>Smart library</b><div class="muted">Keeps only games in your library. Apps from Steam that are not games, like Wallpaper Engine and other software, are left out. SteamLite asks Steam's store what each app is the first time, so it can take a moment, and it needs a connection for that.</div></div><Toggle checked={!!cfg.smartLibrary} onchange={(v) => set('smartLibrary', v)} /></div>
    <div class="row opt"><div class="grow"><b>Show everything in the library</b><div class="muted">SteamLite hides soundtracks, demos, playtests, benchmarks, servers and tools by default. Turn this on to see them too.</div></div><Toggle checked={!!cfg.showAllApps} onchange={(v) => set('showAllApps', v)} /></div>
  </div>
    </section>
    {/if}
    {#if show('notify')}
    <section class="grp">
      <h2>Sounds and notifications</h2>
  <div class="card list">
    <div class="row opt"><div class="grow"><b>Navigation sounds</b><div class="muted">Short, soft sounds when you change page, press a button, or something is saved or goes wrong. They stay quiet while a game is running.</div></div><Toggle checked={!!cfg.navSounds} onchange={(v) => set('navSounds', v)} /></div>
    {#if cfg.navSounds}<div class="row opt"><div class="grow"><b>Sound volume</b><div class="muted">How loud the navigation sounds are.</div></div><Seg options={vols} value={cfg.soundVolume || 'medium'} label="Sound volume" onchange={(v) => set('soundVolume', v)} /></div>{/if}
    <div class="row opt"><div class="grow"><b>Tell me when a download finishes</b><div class="muted">A Windows notification when a game finishes installing or updating.</div></div><Toggle checked={cfg.notifyDone !== false} onchange={(v) => set('notifyDone', v)} /></div>
    <div class="row opt"><div class="grow"><b>Tell me when I stop playing</b><div class="muted">A Windows notification with how long you played.</div></div><Toggle checked={!!cfg.notifyStop} onchange={(v) => set('notifyStop', v)} /></div>
  </div>
    </section>
    {/if}
    {#if show('connections')}
    <section class="grp">
      <h2>Connections</h2>
  <div class="card list">
    <div class="row opt"><div class="grow"><b>Epic Games</b><div class="muted">Show your Epic Games next to your Steam games and start them from SteamLite. Installed games come from the Epic launcher; signing in adds everything you own.</div></div><Toggle checked={!!(S.epic && S.epic.enabled)} onchange={(v) => api('epic:enable', v).then((s) => { if (s) S.epic = s; })} /></div>
    {#if S.epic && S.epic.enabled}
    <div class="row opt epicrow"><div class="grow"><b>Your Epic library</b><div class="muted">{S.epic.installed} installed {S.epic.installed === 1 ? 'game' : 'games'} found{S.epic.launcher ? '' : '. The Epic Games launcher is not installed, so games start from their own file'}.</div>
      <div class="epicsteps"><EpicSteps /></div></div></div>
    {#if S.epic.toolReady}<div class="row opt"><div class="grow"><b>Install Epic games to</b><div class="muted">The folder new Epic games are installed in: {S.epic.base}</div></div><button class="btn" onclick={() => api('epic:chooseBase')}><Icon name="folder" size={16} />Change</button></div>{/if}
    {/if}
  </div>
    </section>
    {/if}
    {#if show('discord')}
    <section class="grp">
      <h2 class="dh"><img class="dlogo" src="/discord/logo-white.svg" alt="Discord" draggable="false" /></h2>
  <div class="card list">
    <div class="row opt"><div class="grow"><b>Show what I am doing on Discord</b><div class="muted">Your Discord profile shows the game you are playing, with its art and a live timer, and rotates through real numbers from your library: achievements (and what you unlocked this session), total and weekly play time, your day streak and where the game ranks. It needs the Discord app open on this PC.</div></div><Toggle checked={!!cfg.discord} onchange={(v) => set('discord', v)} /></div>
    {#if cfg.discord}
    <div class="row opt"><div class="grow"><b>Show game names</b><div class="muted">Off shows only "Playing a game", with no name, art or Steam link.</div></div><Toggle checked={cfg.discordNames !== false} onchange={(v) => set('discordNames', v)} /></div>
    <div class="row opt"><div class="grow"><b>Show my stats</b><div class="muted">Achievements, play time, streak and ranking in the second line.</div></div><Toggle checked={cfg.discordStats !== false} onchange={(v) => set('discordStats', v)} /></div>
    <div class="row opt"><div class="grow"><b>Show it while I browse</b><div class="muted">Shows the page you are on and your library numbers when no game is running.</div></div><Toggle checked={cfg.discordBrowse !== false} onchange={(v) => set('discordBrowse', v)} /></div>
    <div class="row opt"><div class="grow"><b>Buttons</b><div class="muted">"View on Steam" and "Get SteamLite" under your status.</div></div><Toggle checked={cfg.discordButtons !== false} onchange={(v) => set('discordButtons', v)} /></div>
    {/if}
    <div class="dprev"><div class="dph"><div class="grow"><b>Preview</b><div class="muted">This is how it looks on your Discord profile. It follows the switches above.{#if !cfg.discord} It is off at the moment.{/if}</div></div><Seg options={[['game', 'Playing a game'], ['browse', 'Browsing']]} value={dmode} label="Preview" onchange={(v) => (dmode = v)} /></div>{#if dprev}<div class="dpc" class:off={!cfg.discord}><DiscordCard p={dprev} /></div>{/if}</div>
    <div class="row opt"><div class="grow"><b>Join the SteamLite Discord</b><div class="muted">Ask for help, share an idea or just say hello in the SteamLite community server.</div></div><button class="btn discord" onclick={() => open('https://discord.gg/kBzXWQevw5')}><img src="/discord/symbol-white.svg" alt="" draggable="false" />Join</button></div>
  </div>
    </section>
    {/if}
    {#if show('updates')}
    <section class="grp">
      <h2>Updates</h2>
  <div class="card list">
    <div class="row opt"><div class="grow"><b>Check for updates automatically</b><div class="muted">SteamLite looks for a new version when it starts.</div></div><Toggle checked={cfg.autoUpdate} onchange={(v) => set('autoUpdate', v)} /></div>
    <div class="row opt chan"><div class="grow"><b>Update channel</b><div class="muted">Choose which updates SteamLite offers you.</div></div>
      <div class="seg2" use:magnet role="radiogroup" aria-label="Update channel">
        <div class="ind" style="transform: translateX({channel === 'release' ? 100 : 0}%)"></div>
        <button role="radio" aria-checked={channel === 'beta'} class:on={channel === 'beta'} onclick={() => pickChannel('beta')}>Beta</button>
        <button role="radio" aria-checked={channel === 'release'} class:on={channel === 'release'} onclick={() => pickChannel('release')}>Stable</button>
      </div></div>
    {#if S.settings.betaBuild}
      <div class="row opt"><div class="grow"><b>Go back to stable</b><div class="muted">{#if stableBusy}{stablePct < 100 ? 'Downloading the stable version... ' + Math.round(stablePct) + '%' : 'Starting the installer. SteamLite closes and the installer puts the stable version back.'}{:else if stableAsk}This downloads the newest stable SteamLite, closes this beta and installs it over it. Your games, collections and play time are kept. Go back now?{:else}Leave the beta and return to the newest stable version. Your games, collections and play time are kept.{/if}</div></div>
        {#if stableBusy}<button class="btn" disabled>Please wait</button>
        {:else if stableAsk}<div class="two"><button class="btn" onclick={() => (stableAsk = false)}>Cancel</button><button class="btn primary" onclick={goStable}>Go back</button></div>
        {:else}<button class="btn" onclick={() => (stableAsk = true)}><Icon name="back" size={17} />Go back to stable</button>{/if}</div>
    {/if}
    <div class="notice"><Icon name="news" size={20} /><div><b>SteamLite 26.11 is out as the stable version.</b><div class="muted">If you are on the Beta channel you can stay there. Beta gets new features first, so you can test them before the stable release gets them. Switch to Stable any time if you would rather have only finished updates.</div></div></div>
    <div class="row opt"><div class="grow"><b>Version <Ver v={S.version} /></b><div class="muted">Versions are the year and month, like 26.11.{isBeta ? ' This is a beta build.' : ''}</div></div><button class="btn" disabled={checking} onclick={check}><Icon name="refresh" size={17} />{checking ? 'Checking...' : 'Check now'}</button></div>
  </div>
    </section>
    {/if}
    {#if show('data')}
    <section class="grp">
      <h2>Data and help</h2>
  <div class="card list">
    <div class="row opt"><div class="grow"><b>Open the data folder</b><div class="muted">Where SteamLite keeps your settings and play time.</div></div><button class="btn" onclick={() => api('app:openDataFolder')}><Icon name="folder" size={17} />Open</button></div>
    <div class="row opt"><div class="grow"><b>Clear saved Steam data</b><div class="muted">Removes the saved copies SteamLite keeps for offline use. Your settings and play time stay.</div></div><button class="btn" onclick={clearCache}><Icon name="refresh" size={17} />Clear</button></div>
    <div class="row opt"><div class="grow"><b>Copy diagnostics</b><div class="muted">Copies your SteamLite and Windows versions to paste into a bug report. It has nothing personal in it.</div></div><button class="btn" onclick={copyDiag}><Icon name="layers" size={17} />Copy</button></div>
    <div class="row opt"><div class="grow"><b>Report a bug or ask for something</b><div class="muted">Open the SteamLite page on GitHub.</div></div><button class="btn" onclick={() => open('https://github.com/imnotfisy/SteamLite/issues')}><Icon name="ext" size={17} />Open</button></div>
  </div>
    </section>
    {/if}
      {#if nohit}<div class="nohit"><b>No settings match "{q}"</b><div class="muted">Try a shorter word, like "sound" or "update".</div></div>{/if}
    </div>{/key}</div>
    </div>
  </div>
</div>

{#if dirty}
  <div class="savebar" role="status" in:fly={{ y: 18, duration: 380, easing: expoOut }} out:fade={{ duration: 200 }}>
    <span class="msg">Careful, you have unsaved changes!</span>
    <button class="save" onclick={save}>Save</button>
  </div>
{/if}

<style>
  .epicsteps { margin-top: 16px; max-width: 560px; }
  .dprev { padding: 18px 22px 22px; border-top: 1px solid var(--line); display: grid; gap: 14px; } .dph { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; } .dpc { transition: opacity .25s; } .dpc.off { opacity: .45; }
  .dh { display: flex; align-items: center; } .dlogo { height: 22px; width: auto; display: block; }
  .btn.discord { background: #5865f2; border-color: transparent; color: #fff; gap: 9px; } .btn.discord:hover:not(:disabled) { background: #4752c4; } .btn.discord img { height: 15px; width: auto; display: block; } .btn.discord:disabled { opacity: .7; }
  .two { display: flex; gap: 8px; align-items: center; } .dav { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; } .dmsg { color: var(--bad); }
  .savebar { position: fixed; z-index: 70; left: calc(50% + 38px); bottom: 26px; transform: translateX(-50%); display: flex; align-items: center; gap: 18px; padding: 10px 10px 10px 22px; border-radius: 18px; background: var(--rail); border: 1px solid var(--line2); box-shadow: 0 24px 60px -18px #000, 0 0 0 1px rgba(0, 0, 0, 0.3); backdrop-filter: blur(12px); white-space: nowrap; }
  .savebar .msg { font-weight: 600; }
  .savebar .save { height: 42px; padding: 0 26px; border-radius: 12px; font-weight: 700; color: var(--accent-ink); background: var(--accent); transition: background .2s, transform .2s var(--spring); } .savebar .save:hover { filter: brightness(1.12); transform: translateY(-1px); } .savebar .save:active { transform: scale(.97); }
  .seg2 { position: relative; display: grid; grid-template-columns: 1fr 1fr; padding: 4px; border-radius: 14px; background: var(--s1); border: 1px solid var(--line); flex: none; }
  .seg2 button { position: relative; z-index: 1; height: 36px; min-width: 104px; padding: 0 16px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; font-weight: 650; color: var(--muted); transition: color .25s; }
  .seg2 button.on { color: var(--accent-ink); }
  .notice { display: flex; gap: 14px; align-items: flex-start; padding: 16px 0; color: var(--text); } .notice > :global(svg) { flex: none; margin-top: 2px; color: var(--accent); } .notice .muted { margin-top: 2px; line-height: 1.5; }
  .seg2 .ind { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc(50% - 4px); border-radius: 10px; background: linear-gradient(135deg, color-mix(in srgb, var(--glow) 70%, white), var(--accent2)); box-shadow: 0 6px 20px -6px color-mix(in srgb, var(--glow) 90%, transparent); transition: transform .5s var(--spring); }
  .av { width: 48px; height: 48px; border-radius: 15px; overflow: hidden; display: grid; place-items: center; background: linear-gradient(135deg, var(--glow), var(--accent2)); } .av img { width: 100%; height: 100%; object-fit: cover; } .av span { font-weight: 800; color: var(--accent-ink); font-size: 19px; }
  .signed { display: inline-flex; align-items: center; gap: 6px; color: var(--good); font-weight: 700; font-size: 13px; padding: 5px 12px; border-radius: 999px; background: color-mix(in srgb, var(--good) 14%, transparent); }

  /* the page: sections down the left, the settings of one section on the right */
  /* the page itself does not scroll: the sections stay where they are and only the settings on the right move */
  .set { max-width: 1180px; height: 100vh; box-sizing: border-box; display: flex; flex-direction: column; padding-bottom: 0; } .set > .phead { flex: none; }
  .shead { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; flex-wrap: wrap; margin-bottom: 4px; } .shead .sub { margin: 4px 0 0; }
  .find { display: flex; align-items: center; gap: 10px; height: 42px; padding: 0 12px 0 14px; width: 320px; max-width: 100%; border-radius: 12px; background: var(--s1); border: 1px solid var(--line); color: var(--faint); transition: border-color .2s, background .2s, color .2s; }
  .find:focus-within { border-color: var(--accent); background: var(--s2); color: var(--text); }
  .find input { flex: 1; min-width: 0; background: none; border: 0; outline: 0; color: var(--text); font-size: 14px; } .find input::-webkit-search-cancel-button { display: none; }
  .clr { width: 24px; height: 24px; border-radius: 6px; display: grid; place-items: center; color: var(--faint); } .clr:hover { background: var(--s3); color: var(--text); }
  .cols { flex: 1; min-height: 0; display: grid; grid-template-columns: 200px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); gap: 40px; align-items: stretch; margin-top: 22px; }
  .cats { align-self: start; display: grid; gap: 2px; }
  .cats button { position: relative; display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 12px; border-radius: 10px; color: var(--muted); font-weight: 600; font-size: 14px; text-align: left; transition: background .15s, color .15s; }
  .cats button:hover { background: var(--s1); color: var(--text); } .cats button.on { background: var(--s2); color: var(--text); }
  .cats button.on::before { content: ''; position: absolute; left: -10px; top: 10px; bottom: 10px; width: 3px; border-radius: 2px; background: var(--accent); }
  .stack { display: grid; } .stack > .pg { grid-area: 1 / 1; min-width: 0; }
  .panes { min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 0 14px 120px 0; margin-right: -14px; overscroll-behavior: contain; }
  .grp { margin-bottom: 30px; } .grp > h2 { font-size: 13px; font-weight: 650; color: var(--faint); margin: 0 4px 10px; }
  .set [hidden] { display: none !important; }
  .list { padding: 0; display: block; overflow: hidden; } .list > * { border-bottom: 1px solid var(--line); } .list > *:last-child { border-bottom: 0; }
  .list :global(.row.opt) { padding: 17px 22px; gap: 32px; transition: background .15s; } .list :global(.row.opt:hover) { background: var(--s1); }
  .list :global(.row.opt b) { font-size: 15px; font-weight: 600; } .list :global(.row.opt .muted) { font-size: 13px; line-height: 1.5; margin-top: 3px; max-width: 62ch; }
  .list .notice { padding: 16px 22px; } .list .dprev { padding: 18px 22px 22px; }
  .nohit { padding: 40px 6px; text-align: left; } .nohit b { font-size: 17px; display: block; margin-bottom: 4px; }
  @media (max-width: 900px) { .cols { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); gap: 18px; } .cats { display: flex; overflow-x: auto; gap: 6px; padding-bottom: 4px; } .cats button { flex: none; } .cats button.on::before { display: none; } .list :global(.row.opt) { gap: 16px; } }
</style>
