// The themes you can pick in Settings. "prev" is the handful of colours the little preview in the picker is drawn with.
// Limited-time themes (Christmas, GTA 6) have their dates in util.js.
export const THEMES = [
  { id: 'default', name: 'Default look', group: 'main', text: 'Deep navy and steel grey, with a green Play button.',
    prev: { bg: '#1A1D2A', rail: '#151827', card: '#2E3349', accent: '#8D99AE', play: '#3ddc97' } },
  { id: 'purple', name: 'Original purple and blue', group: 'main', text: 'The first look of the new SteamLite, with a purple and blue glow.',
    prev: { bg: 'linear-gradient(160deg, #07080c, #1b1f3d)', rail: '#0c0e14', card: '#1f2347', accent: '#7c8cff', play: '#7c8cff' } },
  { id: 'discord', name: 'Discord', group: 'main', text: 'Blurple and charcoal, like the Discord app, with Discord green for Play.',
    prev: { bg: '#313338', rail: '#1e1f22', card: '#2b2d31', accent: '#5865f2', play: '#23a55a' } },
  { id: 'xmas', name: 'Christmas', group: 'limited', menu: true, text: 'Red and white, with a red and white logo and snow drifting down.',
    prev: { bg: 'linear-gradient(170deg, #4a0d1c, #c1121f 62%, #f3c9ce)', rail: '#36081a', card: '#a31a30', accent: '#ffffff', play: '#ffffff' } },
  { id: 'gta6', name: 'GTA 6', group: 'limited', text: 'A sunset mix of pink, purple and plum. Ending early: it is available until 27 November 2026.',
    prev: { bg: 'linear-gradient(170deg, #2b2252, #5D549C 55%, #7E3A63)', rail: '#20183e', card: '#6F70A2', accent: '#EB9998', play: '#EB9998' } }
];
export const GROUPS = [['main', 'Always available'], ['limited', 'Limited time']];
