// One-off: the GTA 6 theme ends early, on 27 November 2026. It warns on every launch until then (everyLaunch), and the date shown everywhere changes.
const fs = require('fs');
const base = __dirname + '/../ui-src/src/';
const edit = (f, pairs) => { let t = fs.readFileSync(base + f, 'utf8'); for (const [a, b] of pairs) { if (!t.includes(a)) throw new Error(f + ' missing: ' + a.slice(0, 80)); t = t.split(a).join(b); } fs.writeFileSync(base + f, t); };

edit('lib/util.js', [
  ["to: new Date(2026, 11, 1, 23, 59, 59), startText: 'Starts Nov 15', endText: 'Ended Dec 1',", "to: new Date(2026, 10, 27, 23, 59, 59), everyLaunch: true, startText: 'Starts Nov 15', endText: 'Ended Nov 27',"],
  ["export function expiringTheme(days = 5) {\n  const n = clock(); let best = null;\n  for (const [id, w] of Object.entries(WINDOWS)) {\n    if (n < w.from || n > w.to) continue;\n    const left = (w.to - n) / 864e5; if (left > days) continue;\n    if (!best || left < best.left) best = { id, left, name: THEME_NAMES[id] || id, daysLeft: Math.max(0, Math.ceil(left)), endText: w.to.toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) };",
   "// A theme with everyLaunch is ending early: it is reported from the moment it is announced (not only in the last 5 days), and the window warns on every launch.\nexport function expiringTheme(days = 5) {\n  const n = clock(); let best = null;\n  for (const [id, w] of Object.entries(WINDOWS)) {\n    if (n < w.from || n > w.to) continue;\n    const left = (w.to - n) / 864e5; if (left > days && !w.everyLaunch) continue;\n    if (!best || left < best.left) best = { id, left, everyLaunch: !!w.everyLaunch, name: THEME_NAMES[id] || id, daysLeft: Math.max(0, Math.ceil(left)), endText: w.to.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) };"]
]);
edit('lib/themes.js', [["text: 'A sunset mix of pink, purple and plum.',", "text: 'A sunset mix of pink, purple and plum. Ending early: it is available until 27 November 2026.',"]]);
edit('parts/ThemeNotice.svelte', [
  ["  const when = $derived(t.daysLeft <= 0 ? 'today' : t.daysLeft === 1 ? 'tomorrow' : 'in ' + t.daysLeft + ' days');", "  const when = $derived(t.daysLeft <= 0 ? 'today' : t.daysLeft === 1 ? 'tomorrow' : 'in ' + t.daysLeft + ' days');\n  const early = $derived(!!t.everyLaunch);"],
  ["  function close(open) {\n    const seen =", "  function close(open) {\n    if (t.everyLaunch) { S.themeNotice = null; if (open === true) go('settings'); return; }          // an early end is shown on every launch, so it is not remembered\n    const seen ="],
  ["    <h2>The {t.name} theme ends {when}</h2>\n    <p class=\"muted\">{#if using}", "    <h2>{#if early}The {t.name} theme is ending early{:else}The {t.name} theme ends {when}{/if}</h2>\n    <p class=\"muted\">{#if early}It will not be available after <b>{t.endText}</b>.{#if using} You are using it now, and after that SteamLite goes back to the default look.{:else} You can still pick it until then.{/if}{:else if using}"]
]);
edit('App.svelte', [
  ["  function checkThemes() { const t = expiringTheme(5); if (t && !String(S.ui.themeNotice || '').split(',').includes(t.id)) S.themeNotice = t; }", "  let earlyShown = false;                       // a theme that ends early warns on every launch, once per launch\n  function checkThemes() {\n    const t = expiringTheme(5); if (!t) return;\n    if (t.everyLaunch) { if (!earlyShown) { earlyShown = true; S.themeNotice = t; } return; }\n    if (!String(S.ui.themeNotice || '').split(',').includes(t.id)) S.themeNotice = t;\n  }"]
]);
console.log('patched');
