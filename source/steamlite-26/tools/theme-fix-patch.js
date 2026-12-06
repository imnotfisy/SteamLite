const fs=require('fs');const f=__dirname+'/../ui-src/src/parts/ModuleEditor.svelte';let s=fs.readFileSync(f,'utf8');
const rep=(a,b)=>{if(!s.includes(a))throw new Error(a.slice(0,60));s=s.replace(a,b)};
rep("const tokens = $derived(base && !mine ? Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('--r') || k === '--font')) : all);",
"const SHAPE = ['--r-xl', '--r-lg', '--r', '--r-sm', '--font'];\n  const tokens = $derived(base && !mine ? Object.fromEntries(Object.entries(all).filter(([k]) => SHAPE.includes(k))) : (base && !all['--page'] ? { ...all, '--page': 'none' } : all));       // your own colours cover the theme's page fill too");
rep('<select class="txt" bind:value={base}>','<select class="txt" bind:value={base} onchange={() => { mine = !base; }}>');
fs.writeFileSync(f,s);
