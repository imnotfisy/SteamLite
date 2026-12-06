const fs = require('fs');
// ---- CHANGELOG ----
let c = fs.readFileSync('CHANGELOG.md', 'utf8').replace(/\r\n/g, '\n');
const i = c.indexOf('# SteamLite 26.11.9');
const top = `# SteamLite 26.12

Customise: make SteamLite your own with modules, and a calmer way to move around.

- **Customise.** A new page in the sidebar. Themes, your modules and a Gallery are in three tabs, and a short tutorial plays the first time you open it (and again from the Tutorial button).
- **Modules.** A module changes how SteamLite looks: colours, corner shapes, a font, your own logo and background picture, which parts of the app show, and your own CSS. The editor works out a whole theme from five colours, and every change shows on the real app while you work.
- **A module replaces your theme.** While a module is in use your theme is switched off, so the two never fight. A module can include one of the ready-made themes instead, and then the colours are that theme's own: the editor locks its colours and any colour set in the module's CSS is removed.
- **Install from the Gallery, GitHub or a file.** Pick a module from the Gallery, paste a GitHub repository or a Gist link, or choose a file a friend sent you. SteamLite keeps exactly the version it downloaded and shows an Update button when it changes.
- **Publish from the app.** Sign in to GitHub once with a short code and publish a module as a public Gist in one click. Anyone can install it by pasting the link. SteamLite can only create and change Gists.
- **Share and submit.** Save a module as a .slmod file, or submit it to the Gallery from the app.
- **Safe by design.** A module is plain data and CSS, never code. It cannot read your files or your Steam account or load anything from the internet, and unsafe CSS is removed. If one ever makes SteamLite hard to use, press Ctrl+Alt+Shift+M to turn every module off.
- **Themes moved to Customise.** The Themes section of Settings is now the Themes tab, and a theme is kept as soon as you pick it.
- **A loading screen for changes of look.** Applying a theme or a module shows the loading screen for a moment, so you never see it half done.
- **The top of a page stays put.** On Library, News, Stats, Customise, Settings and Home the title and controls stay on screen while only the content scrolls, with a frosted strip behind the top buttons. Pages start lower, so nothing sits against the window buttons.
- **The library scrolls row by row.** The mouse wheel moves the games one row at a time and the row lands under the pinned header.
- **The Christmas theme** unlocks on December 1 as planned, and stays until January 1.

`;
fs.writeFileSync('CHANGELOG.md', top + c.slice(i));

// ---- README ----
let r = fs.readFileSync('docs/README.new.md', 'utf8').replace(/\r\n/g, '\n');
const rep = (a, b) => { if (!r.includes(a)) throw new Error('readme missing: ' + a.slice(0, 60)); r = r.split(a).join(b); };
rep('alt="SteamLite 26.11.7"', 'alt="SteamLite 26.12"');
rep('Download-SteamLite%2026.11.7-', 'Download-SteamLite%2026.12-');
rep('version-26.11.9-', 'version-26.12-');
rep("[What's new](#whats-new-in-26119)", "[What's new](#whats-new-in-2612)");
rep("## What's new in 26.11.9\n\nVersions are the **year and the month**, so this is the **26.11** line, and 26.11.9 is the latest.\n\n|  |  |\n|---|---|\n",
"## What's new in 26.12\n\nVersions are the **year and the month**, so this is the **26.12** release.\n\n|  |  |\n|---|---|\n| **Customise** | A new page for your look: Themes, your own modules, and a Gallery. A short tutorial plays the first time. |\n| **Modules** | Change colours, corners, a font, a logo, a background, what shows and even your own CSS. Make one in the editor, install one from the Gallery, a GitHub link or a file, and publish yours to GitHub in one click. A module is only settings and CSS, never code. |\n| **Themes in modules** | A module replaces your theme, or includes one of the ready-made themes and then uses its colours. |\n| **A page header that stays** | The title and controls stay on screen while only the content scrolls. The library scrolls row by row. |\n| **A loading screen for changes of look** | Applying a theme or a module covers the window for a moment, so it is never half done. |\n| **Christmas** | The Christmas theme unlocks on December 1. |\n\nEarlier in the 26.11 line:\n\n|  |  |\n|---|---|\n");
rep("### Settings you can trust\nChanges wait until you press **Save**. A bar tells you when something is unsaved, so nothing changes by accident. **Settings, Themes** lets you try a look before you save it,", "### Settings you can trust\nChanges wait until you press **Save**. A bar tells you when something is unsaved, so nothing changes by accident. **Customise** has the themes and modules,");
rep('<tr>\n<td colspan="2" valign="top">\n\n### Settings you can trust', '<tr>\n<td colspan="2" valign="top">\n\n### Customise\nPick a theme, or make your own look with a **module**: colours, corners, a font, a logo, a background, what shows, even your own CSS. Install modules from the Gallery, GitHub or a file, and publish yours as a Gist in one click. Modules are plain settings, never code, and **Ctrl+Alt+Shift+M** switches them all off if one ever gets in your way. See [MODULES.md](MODULES.md).\n\n</td>\n</tr>\n<tr>\n<td colspan="2" valign="top">\n\n### Settings you can trust');
rep('are not in 26.11.', 'are not in 26.12.');
fs.writeFileSync('docs/README.new.md', r);
console.log('ok');
