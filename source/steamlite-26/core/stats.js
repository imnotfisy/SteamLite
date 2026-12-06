'use strict';
// Play stats, worked out from the sessions SteamLite has counted (store 'sessionHistory': { gameId, name, start, seconds }).
// Everything is local: nothing here is sent anywhere.
const DAY = 864e5;
const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

// a session can run across midnight or several hours: its time is split into the days and hours it really covered
function spread(h, perDay, perHour) {
  let t = h.start, left = h.seconds * 1000;
  while (left > 0) {
    const d = new Date(t), hourEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime();
    const part = Math.min(left, hourEnd - t);
    perDay[dayKey(t)] = (perDay[dayKey(t)] || 0) + part / 1000;
    perHour[d.getHours()] += part / 1000;
    t += part; left -= part;
  }
}

function compute(history, range, now = Date.now()) {
  const all = (history || []).filter((h) => h && isFinite(h.start) && h.seconds > 0 && h.start <= now + DAY);
  const days = range === 'week' ? 7 : range === 'month' ? 30 : 0;
  const from = days ? startOfDay(now) - (days - 1) * DAY : 0;
  const inRange = all.filter((h) => h.start + h.seconds * 1000 >= from);

  const perDayAll = {}, perHourAll = new Array(24).fill(0);
  for (const h of all) spread(h, perDayAll, perHourAll);
  const perDay = {}, perHour = new Array(24).fill(0), perWeekday = new Array(7).fill(0);   // perWeekday[0] = Monday
  for (const h of inRange) spread(h, perDay, perHour);
  for (const [k, v] of Object.entries(perDay)) { const [y, m, d] = k.split('-').map(Number); perWeekday[(new Date(y, m - 1, d).getDay() + 6) % 7] += v; }

  const total = inRange.reduce((a, h) => a + h.seconds, 0);
  const longest = inRange.reduce((a, h) => (!a || h.seconds > a.seconds ? h : a), null);
  const playedDays = Object.keys(perDay).filter((k) => perDay[k] >= 60).length;

  // streaks run over every day ever played (not just the chosen range)
  const dayList = Object.keys(perDayAll).filter((k) => perDayAll[k] >= 60).sort();
  let best = 0, run = 0, prev = null;
  for (const k of dayList) { const [y, m, d] = k.split('-').map(Number), t = new Date(y, m - 1, d).getTime(); run = prev !== null && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
  let cur = 0; const set = new Set(dayList); let c = startOfDay(now); if (!set.has(dayKey(c))) c -= DAY;
  while (set.has(dayKey(c))) { cur++; c -= DAY; }

  // the last 17 weeks as a calendar (always), oldest first, ending today
  const cal = []; const end = startOfDay(now), weeks = 17, first = end - (weeks * 7 - 1) * DAY;
  for (let t = first; t <= end; t += DAY) cal.push({ day: dayKey(t), seconds: Math.round(perDayAll[dayKey(t)] || 0), dow: (new Date(t).getDay() + 6) % 7 });

  // this week against the week before
  const wk = (a, b) => all.filter((h) => h.start >= a && h.start < b).reduce((s, h) => s + h.seconds, 0);
  const thisWeek = wk(end - 6 * DAY, end + DAY), lastWeek = wk(end - 13 * DAY, end - 6 * DAY);

  const byGame = new Map();
  for (const h of inRange) { const g = byGame.get(h.gameId) || { id: String(h.gameId), name: h.name, seconds: 0, sessions: 0, last: 0 }; g.seconds += h.seconds; g.sessions++; g.last = Math.max(g.last, h.start); g.name = h.name || g.name; byGame.set(h.gameId, g); }
  const games = [...byGame.values()].sort((a, b) => b.seconds - a.seconds).slice(0, 10);

  // the chart under the numbers: each day in the range (a week or a month), or each month for "all time"
  let bars;
  if (days) { bars = []; for (let i = days - 1; i >= 0; i--) { const t = end - i * DAY; bars.push({ label: dayKey(t), seconds: Math.round(perDay[dayKey(t)] || 0) }); } }
  else {
    const m = {}; for (const [k, v] of Object.entries(perDayAll)) { const ym = k.slice(0, 7); m[ym] = (m[ym] || 0) + v; }
    const keys = Object.keys(m).sort(); bars = keys.slice(-12).map((k) => ({ label: k, seconds: Math.round(m[k]) }));
  }

  return {
    range, total, sessions: inRange.length, average: inRange.length ? total / inRange.length : 0,
    longest: longest ? { name: longest.name, seconds: longest.seconds, start: longest.start } : null,
    playedDays, spanDays: days || Math.max(1, dayList.length), streak: { current: cur, best },
    thisWeek, lastWeek, games, bars, perHour: perHour.map(Math.round), perWeekday: perWeekday.map(Math.round), calendar: cal,
    since: all.length ? Math.min(...all.map((h) => h.start)) : 0
  };
}

module.exports = { compute };
