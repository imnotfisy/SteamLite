<script>
  import { onMount } from 'svelte';
  import { fly, fade } from 'svelte/transition';
  import { expoOut } from 'svelte/easing';
  import { S, init, go, remember, api } from '../lib/state.svelte.js';
  import { sfx } from '../lib/sound.js';
  import NewsDetail from '../parts/NewsDetail.svelte';
  import { resetGlow } from '../lib/color.js';
  import { installClickFx } from '../lib/actions.js';
  import { fluid } from './fluid.js';
  import { springPage } from './spring.js';
  import ApplyOverlay from '../parts/ApplyOverlay.svelte';
  import Titlebar from '../parts/Titlebar.svelte';
  import Dock from './Dock.svelte';
  import Showcase from './Showcase.svelte';
  import Splash from '../parts/Splash.svelte';
  import Toasts from '../parts/Toasts.svelte';
  import AddAccount from '../parts/AddAccount.svelte';
  import ConfirmClose from '../parts/ConfirmClose.svelte';
  import UpdateDialog from '../parts/UpdateDialog.svelte';
  import UpdateBar from '../parts/UpdateBar.svelte';
  import Setup from '../views/Setup.svelte';
  import Home from '../views/Home.svelte';
  import Library from '../views/Library.svelte';
  import GamePage from '../views/GamePage.svelte';
  import News from '../views/News.svelte';
  import Profile from '../views/Profile.svelte';
  import Stats from '../views/Stats.svelte';
  import Downloads from '../views/Downloads.svelte';
  import Player from '../views/Player.svelte';
  import Customise from '../views/Customise.svelte';
  import FriendsPanel from '../parts/FriendsPanel.svelte';
  import ProfileSetup from '../parts/ProfileSetup.svelte';
  import ThemeNotice from '../parts/ThemeNotice.svelte';
  import Snow from '../parts/Snow.svelte';
  import { expiringTheme } from '../lib/util.js';
  import Settings from '../views/Settings.svelte';
  import Account from '../views/Account.svelte';

  // While a game runs, animations that loop are stopped and blur is switched off (and everything pauses while SteamLite is behind the game)
  $effect(() => { document.documentElement.dataset.gaming = S.running && S.settings.gameLite !== false ? '1' : ''; });
  function idle() { document.documentElement.dataset.idle = document.documentElement.dataset.gaming === '1' && (document.hidden || !document.hasFocus()) ? '1' : ''; }
  $effect(() => { S.running; S.settings.gameLite; idle(); });
  // the tour of the new interface: the first time it opens, and again whenever it is asked for in Settings
  let tour = $state(false), tourAsked = false;
  $effect(() => { if (!tourAsked && S.ready && S.signedIn && !S.migrate && !splash && !S.onboard && !S.whatsNew && !S.themeNotice && !S.ui.showcase) { tourAsked = true; setTimeout(() => (tour = true), 600); } });
  const endTour = () => { tour = false; if (!S.ui.showcase) remember({ showcase: '1' }); };
  onMount(() => { const f = () => (tour = true); addEventListener('sl-showcase', f); return () => removeEventListener('sl-showcase', f); });
  let splash = $state(true);   // the opening screen: three seconds
  // / or Ctrl+F jumps to the library search, from any page (unless you are typing, or a pop-up is open)
  function shortcut(e) {
    const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if (!S.ready || !S.signedIn || S.migrate || S.addAccount || S.confirmClose || document.querySelector('[role="dialog"]')) return;
    const find = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f', slash = e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (find || slash) { e.preventDefault(); S.focusSearch = true; if (S.view !== 'library') go('library'); }
  }
  onMount(() => { installClickFx(); init().catch((e) => console.error(e)); addEventListener('keydown', shortcut); document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button, .chip'); if (b && !b.disabled && !b.closest('nav, .gc')) sfx.click(); }, true); addEventListener('focus', idle); addEventListener('blur', idle); document.addEventListener('visibilitychange', idle); return () => { removeEventListener('keydown', shortcut); removeEventListener('focus', idle); removeEventListener('blur', idle); document.removeEventListener('visibilitychange', idle); }; });
  const centre = () => ({ left: innerWidth / 2 - 160, top: innerHeight / 2 - 50, width: 320, height: 100 });
  const views = { home: Home, library: Library, game: GamePage, news: News, profile: Profile, stats: Stats, downloads: Downloads, player: Player, customise: Customise, settings: Settings, account: Account };
  const View = $derived(views[S.view] || Home);
  $effect(() => { if (S.ready && S.settings.splash === false && splash) splash = false; });
  $effect(() => { if (S.view !== 'home' && S.view !== 'game') resetGlow(); });
  // the page you were on is remembered, for "Open on: Last page"
  $effect(() => { if (S.ready && ['home', 'library', 'news', 'stats', 'settings'].includes(S.view) && S.ui.page !== S.view) remember({ page: S.view }); });
  // Discord presence: the core is told which page is open (it only uses it when presence is switched on)
  $effect(() => { const v = S.view, id = S.gameId; if (S.ready && S.settings.discord) api('presence:page', { view: v, gameId: id }).catch(() => { }); });
  // the friends drawer goes away when you click off it or change page
  $effect(() => { S.view; S.gameId; S.friendsOpen = false; });
  // a time-limited theme with 5 days or less left: said once, when nothing else is on screen
  let earlyShown = false;                       // a theme that ends early warns on every launch, once per launch
  function checkThemes() {
    const t = expiringTheme(5); if (!t) return;
    if (t.everyLaunch) { if (!earlyShown) { earlyShown = true; S.themeNotice = t; } return; }
    if (!String(S.ui.themeNotice || '').split(',').includes(t.id)) S.themeNotice = t;
  }
  $effect(() => { if (S.ready && S.signedIn && !S.migrate && !splash && !S.onboard && !S.whatsNew && !S.themeNotice) { checkThemes(); const i = setInterval(checkThemes, 3600000); window.addEventListener('focus', checkThemes); return () => { clearInterval(i); window.removeEventListener('focus', checkThemes); }; } });
  let scroller;
  $effect(() => { S.view; S.gameId; S.player; if (scroller) { scroller.dispatchEvent(new Event('sl-reset')); scroller.scrollTop = 0; } });
</script>

{#if S.friendsOpen && S.signedIn && !S.migrate}<FriendsPanel />{/if}
{#if S.live.theme === 'xmas' && S.live.snow && S.signedIn && !S.migrate}<Snow />{/if}
{#if !splash && S.ready && S.signedIn && !S.migrate}<div class="frost" aria-hidden="true"></div>{/if}
<Titlebar showMe={!splash && S.ready && S.signedIn && !S.migrate} />
{#if splash}
  <Splash duration={2500} ondone={() => (splash = false)} />
{:else if !S.ready}
  <div class="boot" out:fade={{ duration: 300 }}><img src="/icon.png" alt="" /></div>
{:else if !S.signedIn || S.migrate}
  <main class="solo" in:fade={{ duration: 500 }}><Setup /></main>
{:else}
  <Dock />
  <main bind:this={scroller} use:fluid>
    <div class="stretch">
      <UpdateBar />
      {#key S.view + (S.gameId || '')}<div class="view" in:springPage><View /></div>{/key}
    </div>
  </main>
{/if}
{#if S.addAccount && S.signedIn}<AddAccount />{/if}
{#if S.update && !S.updateHidden && S.signedIn && !S.migrate}<UpdateDialog />{/if}
{#if S.confirmClose}<ConfirmClose />{/if}
{#if S.themeNotice && !S.onboard && !S.whatsNew && S.signedIn && !S.migrate && !splash}<ThemeNotice t={S.themeNotice} />{/if}
{#if S.onboard && S.signedIn && !S.migrate && !splash}<ProfileSetup />{/if}
{#if S.whatsNew && !splash && S.ready && S.signedIn && !S.migrate}<NewsDetail item={{ title: 'SteamLite ' + S.whatsNew.to + ' is installed', tag: "What's new", content: 'You updated from ' + S.whatsNew.from + '. Here is what changed.', release: S.whatsNew.tag, date: '' }} rect={centre()} onclose={() => (S.whatsNew = null)} />{/if}
{#if S.applying}<ApplyOverlay />{/if}
{#if tour}<Showcase onclose={endTour} />{/if}
<Toasts />

<style>
  /* a soft frosted strip under the top buttons, behind the sidebar (which is above it) */
  .frost { position: fixed; top: 0; left: 0; right: 0; height: 52px; z-index: 35; pointer-events: none; background: color-mix(in srgb, var(--bg) 78%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); -webkit-mask-image: linear-gradient(to bottom, #000 62%, transparent); mask-image: linear-gradient(to bottom, #000 62%, transparent); }
  main { position: fixed; inset: 0; overflow-y: auto; overflow-x: hidden; }
  main.solo { inset: 0; display: grid; place-items: center; overflow: hidden; }
  .view { min-height: 100%; }
  .boot { position: fixed; inset: 0; display: grid; place-items: center; } .boot img { width: 64px; height: 64px; border-radius: 50%; animation: bp 1.4s ease-in-out infinite; }
  @keyframes bp { 50% { transform: scale(1.18) rotate(8deg); box-shadow: 0 0 60px var(--glow); } }
</style>
