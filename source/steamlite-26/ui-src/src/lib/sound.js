// Navigation sounds: short, soft sounds made on the spot (no audio files), for moving between pages, pressing buttons, and good or bad news.
// They are off until you turn them on in Settings, and they stay quiet while a game is running.
let ctx = null, on = false, vol = 0.5, gaming = () => false;

export function configureSound(s, isGaming) {
  on = !!(s && s.navSounds);
  vol = { low: 0.3, medium: 0.6, high: 1 }[(s && s.soundVolume) || 'medium'] || 0.6;
  if (isGaming) gaming = isGaming;
}

function tone(f0, f1, dur, type = 'sine', gain = 1, delay = 0) {
  if (!on || gaming()) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 * vol * gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.03);
  } catch (e) { /* no sound is better than a broken page */ }
}

export const sfx = {
  nav() { tone(460, 700, 0.12); },                                   // changing page
  click() { tone(880, 660, 0.05, 'triangle', 0.8); },                // pressing a button
  ok() { tone(660, 660, 0.1); tone(990, 990, 0.18, 'sine', 0.9, 0.09); },   // saved, done
  bad() { tone(240, 170, 0.22, 'triangle'); },                       // something went wrong
  play() { tone(380, 820, 0.2); },                                   // a game is starting
  stop() { tone(620, 300, 0.2); }                                    // a game is stopped
};
