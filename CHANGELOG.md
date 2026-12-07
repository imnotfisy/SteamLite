# SteamLite 26.12.5

A floating Playing pill, and Christmas snow that settles.

- **A floating Playing pill.** While a game is starting or running, a small pill floats at the bottom of the window with a green dot, Playing (or Starting) and the game's name, over a soft blur of the game's art. Press it to open the game's page. It replaces the card that sat at the bottom of the sidebar, so the sidebar stays clean.
- **Snow that settles.** In the Christmas theme, snow that falls now lands along the bottom edge of the window and builds a soft, uneven drift. The drift is only a few pixels high, so it never covers buttons or the pill, and it starts fresh each time SteamLite starts.

# SteamLite 26.12.4

A cleaner game page, the Discord icon, and a Back button that stays with you.

- **A refined game page.** The game page has a plainer, more modern look. The banner fades smoothly into the page, the cover has a simpler edge, and the game's status (Installed, Epic Games and so on) sits above the title. Time played, last played and size are one line of text, and the tabs are now underlined text with the same sliding marker. The animations are all still there.
- **Overview, simplified.** Time played, tracked time, launches and achievements are one clean row of figures instead of four icon cards, and Notes sits under it.
- **Flatter lists.** Achievements, News, Collections and Options use thin dividers and solid colours instead of boxed cards and gradients.
- **The Back button follows you.** On a game page, Back stays in the corner while you scroll, so you never have to scroll up to leave.
- **The Discord icon.** The Discord section in Settings now shows the Discord logo.

# SteamLite 26.12.3

Epic Games in SteamLite: see your Epic library, and install and play Epic games from here.

- **Epic Games library.** Games the Epic Games launcher has already installed now show up in your library on their own Epic Games tab. Nothing to sign in to for that.
- **Connect your Epic account.** A popup offers to set up the Epic library the first time, and you can close it and come back to it later in Settings, under the new Connections section. SteamLite downloads a small helper (Legendary, an open source Epic client) once, you sign in on Epic's own page, and every game you own appears in the library. The helper keeps its own sign-in, separate from any copy you already have. You can turn Epic off or remove the helper at any time.
- **Install Epic games from SteamLite.** Press Install on an Epic game, pick a folder (it remembers your choice, and Settings, Connections lets you change it), and the download shows on the Downloads page with progress, speed and time left, a Cancel button, and a notification when it is done.
- **Play and uninstall.** Epic games launch from SteamLite, and a game that SteamLite installed has an Uninstall button on its page. Games installed by the Epic launcher are launched through it and left for it to uninstall.
- **Downloads page.** Epic installs are tagged Epic Games and sit in the same list and history as Steam downloads.

Epic support is new, so tell us about anything that does not work.

# SteamLite 26.12.2

Collections you can fill, four app sizes, a new Friends panel, and a fix for a slowdown.

- **A fix for slowdowns in the library.** Changing the library filter, or opening a collection, could make the whole app run at a few frames per second, because the app kept saving your filter over and over. It saves once now, and the library stays smooth.
- **Choose the games in a collection.** Open a collection and press Add games to tick the games that belong in it, with a search box and an In this collection filter. Every change is kept at once.
- **Collections next to the tabs.** All, Installed and Favorites sit on one row with your collections, each with a count, and a New button to make another. Opening a collection shows a bar with its name, Add games, Rename and Delete (the games stay in your library, and Undo is there).
- **App size.** Settings, Appearance has a new App size setting: Small (90%), Standard, Large (115%) and Larger (130%). Everything scales together, and it is kept between runs.
- **A new Friends panel.** Tabs for Online, All and SteamLite. A friend who is playing a game gets a card with the game's cover, and says whether you own it. The list shows when each friend was last online, and finding a SteamLite player by code is behind the add button in the header. The panel is see-through, with your page blurred behind it.
- **New icons.** Random game, Add game and Refresh in the library have new icons, and Refresh is now centred in its button.
- **Collections and Options on the game page** are plainer, and the Settings page keeps its section list in place while you scroll.

# SteamLite 26.12.1

Downloads, tracked properly, and a calmer, quicker app.

- **A Downloads page.** Every game Steam is installing or updating is listed with its real progress, speed and time left, and a speed graph. Finished downloads are kept in a history, with what you downloaded this week and your usual speed. Steam only records its own progress when a download is paused, so SteamLite works the number out from Steam's own log and how much data Steam is writing. It is an estimate, and it tracks Steam's bar closely.
- **Paused downloads are noticed.** When you pause a download in Steam, SteamLite shows it as Paused straight away, and carries on when you resume it.
- **A message when a download finishes.** A Windows notification tells you when a game is ready to play or an update is done. You can turn it off in Settings, under Notifications.
- **Downloads on the game page and in the library.** A game that is downloading shows its progress, speed and time left on its page, with a link to all downloads. Its Play button is greyed out and reads Installing... until Steam is finished, on the game page and on the library cards. The sidebar shows a count of what is downloading.
- **A better way into a game page.** The cover now flies from the library card to the game page, the banner fades in, and Back reverses it. Going back no longer looks like the library refreshed.
- **A rebuilt Settings page.** Settings has its own list of sections on the left that stays in place while only the settings scroll, a search box, and a slide when you change section. Options are grouped by what they do.
- **Collections and Options are tabs.** On a game page they sit next to Overview, Achievements and News, with plainer layouts.
- **Make and delete collections in the library.** A New collection chip at the top of the library makes one, and a Delete chip removes the one you are looking at (the games stay in your library, and Undo is there).
- **Quicker.** The fade-in used on pages no longer blurs while it plays, the notification cards are cheaper to draw, and the library no longer redraws more than it needs when you make a collection.

# SteamLite 26.12

Customise, modules and an Account page. 26.12 releases early, on 28 November 2026, because development is finished.

- **Customise.** A new page in the sidebar. Themes, your modules and a Gallery are in three tabs, and a short tutorial plays the first time you open it (and again from the Tutorial button).
- **Modules.** A module changes how SteamLite looks: colours, corner shapes, a font, your own logo and background picture, which parts of the app show, and your own CSS. The editor works out a whole theme from five colours, and every change shows on the real app while you work.
- **A module replaces your theme.** While a module is in use your theme is switched off, so the two never fight. A module can include one of the ready-made themes instead, and then the colours are that theme's own: the editor locks its colours and any colour set in the module's CSS is removed.
- **Install from the Gallery, GitHub or a file.** Pick a module from the Gallery, paste a GitHub repository or a Gist link, or choose a file a friend sent you. SteamLite keeps exactly the version it downloaded and shows an Update button when it changes.
- **Publish from the app.** Sign in to GitHub once with a short code and publish a module as a public Gist in one click. Anyone can install it by pasting the link. SteamLite can only create and change Gists.
- **Share and submit.** Save a module as a .slmod file, or submit it to the Gallery from the app.
- **Safe by design.** A module is plain data and CSS, never code. It cannot read your files or your Steam account or load anything from the internet, and unsafe CSS is removed. If one ever makes SteamLite hard to use, press Ctrl+Alt+Shift+M to turn every module off.
- **An Account page.** Click your picture at the top right, then Account. Your Steam accounts (switch, add, remove, sign out), your friend code, who can see your profile, Discord and GitHub, and your data folder are all in one place. The Accounts, Share my profile and Connect Discord parts of Settings moved there.
- **Sign in with Discord.** Connect Discord now uses Discord's own sign-in page (OAuth). SteamLite only learns your Discord name and picture, never your password or messages, and the link shows as confirmed by Discord. Rich Presence is unchanged.
- **Your Discord on your profile.** If you turn it on, friends see your Discord name on your profile, and a small Discord mark next to you in their friends list. It is off until you choose it.
- **The library stays quick with any number of games.** It draws only the rows you can see and adds the next 500 games as you scroll, so a library of hundreds of thousands of games still opens at once.
- **The top of a page stays put.** On Library, News, Stats, Customise, Settings and Home the title and controls stay on screen while only the content scrolls, with a frosted strip behind the top buttons. The library scrolls one row at a time.
- **Themes moved to Customise.** The Themes section of Settings is now the Themes tab, and a theme is kept as soon as you pick it.
- **A loading screen for changes of look.** Applying a theme or a module shows the loading screen for a moment, so you never see it half done.
- **A first look at 27.1.** In Settings, Appearance, you can download a preview of the next interface from GitHub: a floating dock, springs in every animation and stretchy scrolling, with a short tour the first time. Your normal interface is untouched, and Ctrl+Alt+Shift+U takes you back at any time.
- **The Christmas theme** unlocks on December 1 as planned, and stays until January 1.

# SteamLite 26.11.9

Discord, with its own look.

- **The GTA 6 theme ends early.** It is now available until 27 November 2026 (it was December 1). SteamLite shows a notice about this every time it opens until then, and after that the theme is locked and SteamLite goes back to the default look.
- **A smoother switch.** Clicking a switch in Settings no longer freezes the knob for a moment before it jumps across. The knob now slides straight away with a small spring, stretches while you hold it, and the coloured track fades in instead of snapping.
- **A reworked Themes section.** Each theme is now a small picture of the app in its own colours, so you can see what you are picking before you pick it. They are grouped into Always available and Limited time, and the one in use says so.
- **A Discord theme.** Charcoal and Discord blurple, with tighter corners and Discord green for Play. It is always available.
- **Discord branding.** The Discord section in Settings now shows the Discord logo, and Connect Discord and Join are in Discord blurple with the Discord symbol. Your connected Discord name on the Profile page shows the symbol too. The logos are Discord's own, unchanged.

# SteamLite 26.11.8

Discord, connected.

- **Connect Discord.** In Settings, under Discord, link the Discord account that is signed in on your PC. SteamLite only reads which account it is, and your Discord name and picture show on your Profile page. Nothing is sent anywhere.
- **A preview of your Discord card.** Under the Discord switches in Settings, a preview shows how your profile will look, drawn like Discord draws it: the game and its art, the live timer, the rotating numbers and the buttons. It follows the switches before you save, and you can flip between Playing a game and Browsing.
- **Join the SteamLite Discord.** A button at the bottom of the Discord section in Settings opens the SteamLite community server.

# SteamLite 26.11.7

A Christmas theme that unlocks on December 1, a way back from the beta, and a lot of small things that get in your way less.

- **A Christmas theme.** Red and white gradients, a red and white SteamLite logo, and snow drifting down the window. It appears in Settings, under Themes, on December 1 and is open until January 1. Click the three dots on the theme and untick Snow to turn the snow off.
- **Go back to stable.** On a beta build, Settings has a Go back to stable button under Updates. It downloads the newest stable SteamLite and installs it. The Setup window knows it is replacing a beta and says Returning to stable.

- **Faster start.** Your library now appears straight away from the saved copy, then updates when Steam answers, instead of waiting on Steam first.
- **Steam not running.** If Steam is closed when you press Play, SteamLite says so, starts Steam for you, and launches the game when it is ready. The sidebar shows "Starting Steam" while it waits.
- **Remembers where you were.** The Library keeps its sort and filter, the window opens where you left it, and "Open on" has a new "Last page" choice.
- **Download progress.** Games Steam is downloading, installing or updating show a progress bar and a status on their cards and on the game page.
- **Cleaner library.** Soundtracks, demos, playtests, benchmarks, servers and tools are hidden by default. "Show everything in the library" in Settings brings them back.
- **Disk usage.** The Library shows how much space your installed games take and how much is free on each drive, with a new "Largest first" sort and each game's size on its card.
- **Select several games.** Hold Ctrl or Shift and click games in the Library, then favorite, hide, or add them to a collection together.
- **Undo.** Hiding games, deleting a collection, and bulk actions show an Undo button for a few seconds.
- **Pause while you play.** A new setting, off by default: while a game is running and SteamLite is in the background, its window is paused completely, so it draws nothing and uses almost no CPU, GPU or memory. It wakes up the moment you open it.
- **Navigation sounds are back.** Short, soft sounds when you change page, press a button, or something is saved or goes wrong, with a volume setting. They are off until you turn them on in Settings, and they stay quiet while a game is running.
- **A fixed installer.** Setup no longer needs administrator rights: it installs for your own account, so it works on admin and standard accounts alike. An older install in Program Files is still updated in place, and Windows only asks for permission then.
- **Discord Rich Presence is back, and much better.** Off until you turn it on in Settings, under Discord. While you play, your profile shows the game, its art and a live timer, and a second line rotates through real numbers from your library: achievements (and the one you just unlocked), total play time, this week's play time, your day streak and where the game ranks. While you browse it shows the page you are on and your library numbers. You can hide game names, stats, browsing and the buttons separately.
- **Play stats.** A new Stats page in the sidebar shows your time in games for the week, the month or all time: play time, sessions, day streak (and your best), this week against last week, a chart by day or month, your most played games, the hours and weekdays you play most, and a calendar of the last 17 weeks. It is worked out on your PC from the sessions SteamLite counts.
- **A new Profile page.** A banner built from your most played game, your avatar with a ring that fills as your Steam level grows, whether you are online, and how long you have been on Steam. Below it: your games and hours, this week and your day streak, your top three games, how much of your library you have played, the last 30 days at a glance, and your recent sessions with their covers.
- **Edit your profile.** On the Profile page, Edit profile lets you change your picture, set a banner (the art of a game, two colours, or your own picture, with blur and darkening), write a tagline, pick a colour, and hide or reorder the widgets. It all shows straight away.
- **A friends drawer.** A new button next to your picture opens your Steam friends in a panel at the side, with who is playing what, who is online and when the others were last seen. It goes away when you click off it or change page. Friends who have a SteamLite profile are marked, and opening one shows their banner, picture, tagline and top games. You can also find a SteamLite player by their friend code.
- **Your SteamLite account.** Signing in with Steam already makes your SteamLite account and links it to your Steam account. After you sign in, SteamLite now says so once and asks whether other players may see your profile. Nothing is shared until you choose, and you can change it later in Settings, under Profile and friends.
- **A heads-up before a theme ends.** A theme that is only available for a while (like GTA 6, until December 1) now shows a notice once, 5 days before it ends.
- **A Filters menu in the Library.** The sort buttons and the cover-size slider moved into one Filters menu, so the toolbar fits in a narrow window.
- **Smart library.** A new setting that keeps only games in your library. Apps from Steam that are not games, like Wallpaper Engine and other software, are left out. SteamLite asks Steam's store what each app is and remembers the answer. It is off by default.
- **Tray.** Two new settings: "Close to the tray" keeps SteamLite (and your play time count) running when you close the window, and "Start minimised" lets it start quietly with Windows. Right-click the tray icon for your five most recent games.
- **Fixes.** A page you switch to now always starts at the top (a scroll that was still gliding no longer carries over from the last page). The library toolbar no longer runs off the edge in a narrow window (it wraps instead), the cover-size slider matches the rest of the app, and "1 months ago" now reads "1 month ago".

# SteamLite 26.11.6

Optimised animations.

# SteamLite 26.11.5

A feature update to the stable release.

- **A new News page.** The newest post is featured, and posts are listed under the day and time they were published. Search the news, filter it by tag, and see which posts are new.
- **News is now written in Markdown.** Posts can have headings, lists, quotes, tables, links and pictures. Click a picture to see it full size.
- **A Roadmap tab in News.** See what we are working on, when it is coming, and how far along it is. It is kept up to date from GitHub without needing a release.

# SteamLite 26.11.4.2

A fix for 26.11.4.1.

- Fixed minor bugs.

# SteamLite 26.11.4.1

A small fix for 26.11.4.

- **GTA 6 theme message.** After Dec 1, the greyed-out GTA 6 theme in Settings now says it will return when the game releases for the PC platform, or when it is available on Steam.

# SteamLite 26.11.4

An update to the stable release.

- **Themes.** Settings has a new Themes section: the Default look, the Original purple and blue look, and a GTA 6 theme. Pick one to see it straight away, then press Save. The GTA 6 theme celebrates the upcoming release and can be picked from Nov 15 to Dec 1; after that it stays in the list, greyed out.
- **What changed after an update.** The first time SteamLite opens after an update, it shows the release notes. You can turn this off in Settings.
- **Copy diagnostics.** Settings, Data and help has a button that copies your SteamLite and Windows versions to paste into a bug report. Nothing personal is in it.
- **Keyboard shortcuts.** Press / or Ctrl+F to jump to the library search from any page, and Esc to clear it.

# SteamLite 26.11.3

A small update to the stable release.

- **Game pictures load for new games.** Some newer games keep their pictures under a code in the address, so their covers never loaded. SteamLite now asks Steam's store for the exact picture files when the usual addresses fail, and remembers the answer.
- **A clearer Stop and Cancel.** Stop is a solid square, and Cancel (while a game is starting) now shows a cross instead of a small hollow square that looked like a missing icon.

# SteamLite 26.11.2

A small update to the stable release.

- **Open any news post or release.** In News, click a card and it grows into a full view with the whole post, the full notes of that release, and its pictures. Click a picture to see it full size. Press Esc or click outside to close.

# SteamLite 26.11.8.beta

The ninth beta of the new SteamLite. It has everything in stable 26.11.2.

- **Open any news post or release.** In News, click a card and it grows into a full view with the whole post, the full notes of that release, and its pictures. Click a picture to see it full size.


# SteamLite 26.11.1

A small update to the stable release.

- **A new icon.** The same mark, now in the app's grey gradient instead of purple and blue. It is in the app, the installer and the shortcuts.
- **A Save button in Settings.** Changes now wait until you press Save. A bar at the bottom says "Careful, you have unsaved changes!" with the Save button next to it, and it goes away when you save or change things back.

# SteamLite 26.11.7.beta

The eighth beta of the new SteamLite. It has everything in stable 26.11.1.

- **A new icon.** The same mark, now in the app's grey gradient instead of purple and blue.
- **A Save button in Settings.** Changes wait until you press Save. A bar at the bottom says "Careful, you have unsaved changes!" with the Save button next to it.


# SteamLite 26.11

The first stable release of the new SteamLite, rebuilt from the ground up. Versions are now the year and the month.

- **A new look.** A calm dark design with a curved side rail, plain covers, and clear status on every game: installed or not, play time, and when you last played it.
- **Sign in with Steam.** SteamLite signs you in through Steam's own sign-in page, so it never sees your password. Your library, favorites, collections and play time carry over from 10.x.
- **Play and Stop.** One green Play button on every game. Play time is tracked for games that start through a launcher, and for Steam games started from Steam itself.
- **A faster library.** Instant search, sorting (recently played, A to Z, installed first, most played), filters, collections and a cover size slider.
- **A new installer.** A modern installer that is also how SteamLite updates: Update now closes SteamLite, updates it in place and opens it again.
- **Update channels.** Stable is the default. Beta stays available if you want new features before they reach the stable release.
- **Island support.** Show your game, its timer and a Stop button in Island, a separate small app.
- **More settings.** Open on Home or Library, the opening screen, close confirmation, reduce motion, a default sort, and more.

Not in 26.11: Messages and friends, themes, the in-game overlay, streaks, the rewards system, cloud backup and Discord presence.

# SteamLite 26.11.6.beta

The seventh beta of the new SteamLite. It has everything in the stable 26.11 release, and it is the start of the line that gets new features first.

- **A new base look.** Deep navy surfaces with one steel colour, and green only for Play. Plain 2:3 covers with no glow.
- **A clearer library.** Every game shows Installed or Not installed, its play time and when you last played it. Sort by recently played, A to Z, installed first or most played.
- **Plain messages.** Loading, an empty library, a library that did not load and a failed sign-in each say what happened and what to do next.
- **Stable channel unlocked.** Settings > Updates now lets you switch between Beta and Stable. Stay on Beta to get new features before the stable release.
- **Updates.** The stable 26.11 release is newer than the betas 26.11.1 to 26.11.5, and betas numbered 26.11.6 or higher are newer than it.
- **Fixed:** the press animation on buttons no longer makes chips and tabs flicker.


# SteamLite 26.11.5.beta

The sixth beta of the new SteamLite.

- **A new installer.** The SteamLite installer is now a modern window with a living background, a progress dial and a checklist, and a finish screen. Everything the old installer did is kept (shortcuts, the uninstaller, updating in place).
- **Updating is the installer.** When an update is found, Update now downloads it, closes SteamLite and opens the installer, which updates SteamLite where it is and opens it again. Your games, collections and play time are kept.
- **The installer checks GitHub.** If you run an older installer, it tells you when a newer version is out and can get it for you.
- **Game pictures load more often.** If a picture is missing from one Steam image server, SteamLite tries three more, and then the store's own smaller pictures.

# SteamLite 26.11.4.beta

The fifth beta of the new SteamLite.

- **Game pictures load more often.** If a game's picture is missing from one Steam image server, SteamLite now tries three more, and then the store's own smaller pictures, before showing the letter tile.
- **Island support.** SteamLite can show your game, its timer and a Stop button on Island, a separate small app. You can turn this off in Settings.

# SteamLite 26.11.3.beta

The fourth beta of the new SteamLite.

- **More settings.** Open on (Home or Library), show or hide the opening screen, ask before closing while a game is running, colours from the game's art on or off, an animated background on or off, reduce motion, the default library sort, a notification when you stop playing, open the data folder, clear saved Steam data, and a link to report a bug.
- **Close confirmation.** Closing SteamLite while a game is running now asks first, because closing stops counting your play time. You can turn this off in Settings.
- **News and Settings are centred** in the window.

# SteamLite 26.11.2.beta

The third beta of the new SteamLite.

- **A proper update popup.** When a new version is found, SteamLite now opens a popup in the middle of the screen with what is new in that version (the release notes), the version you have and the version you are getting, and the Update now and Later buttons. While it downloads, the popup shows the progress, and if you close it the slim progress bar still shows it. Check now in Settings opens it again.

# SteamLite 26.11.1.beta

The second beta of the new SteamLite.

- **Sign in with Steam.** SteamLite now signs you in with Steam's own sign-in page, through the SteamLite server. Typing a Steam ID and API key to sign in is gone. Everyone signs in with Steam once, even if they were already signed in, and your library, favorites, collections and play time are kept. Adding another account works the same way, from a dialog in the middle of the screen.
- **Update channel.** Settings > Updates has a new channel picker. Beta is selected; Release is greyed out until the beta is finished. A beta is offered the next beta and the final release.
- **Game tracking.** A game that starts through a launcher which then quits is followed correctly (anything running from the game's folder counts). A Steam game started from Steam itself is now noticed and its time is counted too.
- **Play and Stop.** The button animates when it switches between Play, Stop, Cancel and Install.
- **Fixed:** opening Collections or Options on a game page no longer makes the header grow and push the title under the banner.
- **Fixed:** the sign-in card is now centred on the screen.

# SteamLite 26.11.beta

A new SteamLite, rebuilt from the ground up. Versions are now the year and the month, so this is 26.11. It is a beta: it is for trying out and telling us what to fix.

- A new look: a deep dark design with a living accent colour taken from the art you are looking at, a curved side rail, and smooth motion everywhere (it respects the Windows "reduce motion" setting).
- Home: a rotating "Jump back in" banner, your totals, and rows for recently played, most played and favorites, plus the latest news from your games.
- Library: search, sort (A to Z, most played, recently played), filters (installed, favorites, non-Steam, your collections, hidden), a cover size slider, and "Pick for me".
- Game pages: Play and Stop, favorites, collections, per-game launch options (including "run as administrator"), achievements, game news, notes, open folder, verify files and uninstall.
- Add games that are not on Steam, and have their play time counted too.
- Play time is counted from the moment a game is really running until it is last seen running (the wait that decides a game has closed is no longer added).
- News: SteamLite news and the news from the games you play.
- Accounts: sign in with your SteamID64 and a Steam Web API key (they stay on your PC). Your picture in the top right opens an account menu to switch accounts.
- Updates are built in, with versions compared by number (26.11 is newer than 10.1.5), and a beta is older than the final release of the same version.
- A 3 second opening screen. The window is a fixed size so everything fits.
- Your existing settings, logins, favorites, collections and play time are read from the same folder as before.

What is gone: Messages and friends, themes, the in-game overlay, streaks, achievements, XP, levels and the shop, cloud backup and Discord presence. SteamLite now focuses on your library, your games and your time.
