const fs=require('fs');const f=__dirname+'/../ui-src/src/parts/Titlebar.svelte';let s=fs.readFileSync(f,'utf8');
const rep=(a,b)=>{if(!s.includes(a))throw new Error(a);s=s.replace(a,b)};
rep('<div class="bar" data-tauri-drag-region>','<div class="bar" class:chrome={showMe} data-tauri-drag-region>');
rep('  .grow { flex: 1; height: 100%; }',"  /* a soft frosted strip, so the page scrolls under the top buttons without clashing with them */\n  .bar.chrome { height: 52px; } .bar.chrome::before { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; background: color-mix(in srgb, var(--bg) 78%, transparent); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); -webkit-mask-image: linear-gradient(to bottom, #000 62%, transparent); mask-image: linear-gradient(to bottom, #000 62%, transparent); }\n  .grow { flex: 1; height: 100%; }");
fs.writeFileSync(f,s);
