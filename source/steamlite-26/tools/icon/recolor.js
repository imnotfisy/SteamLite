// Recolours the original SteamLite icon (steam-original.png: the Steam-logo mark on a purple-blue circle) into the app's grey gradient.
// The white mark is kept; the coloured background becomes a dusk gradient (navy to steel). Writes out/icon-*.png and out/icon.ico.
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const get=(u)=>new Promise((res,rej)=>http.get(u,(r)=>{let s='';r.on('data',d=>s+=d);r.on('end',()=>res(JSON.parse(s)));}).on('error',rej));
(async()=>{
  const src='data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'steam-original.png')).toString('base64');
  const edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--remote-debugging-port=9335','--remote-allow-origins=*','--user-data-dir='+process.env.TEMP+'/edge-icon2','--no-first-run','about:blank'],{stdio:'ignore'});
  await new Promise(r=>setTimeout(r,3500));
  const tabs=await get('http://127.0.0.1:9335/json'); const page=tabs.find(t=>t.type==='page');
  const ws=new WebSocket(page.webSocketDebuggerUrl); let id=0; const pend={}; await new Promise(r=>ws.onopen=r);
  ws.onmessage=(m)=>{const d=JSON.parse(m.data); if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id];}};
  const send=(method,params={})=>new Promise(res=>{const i=++id;pend[i]=res;ws.send(JSON.stringify({id:i,method,params}));});
  const sizes=[16,24,32,48,64,128,256];
  const expr=`(async()=>{
    const img=new Image(); img.src=${JSON.stringify(src)}; await img.decode();
    const N=256, c=document.createElement('canvas'); c.width=c.height=N; const x=c.getContext('2d'); x.drawImage(img,0,0,N,N);
    const d=x.getImageData(0,0,N,N), p=d.data;
    const stops=[[0,[28,31,48]],[0.5,[74,82,107]],[1,[154,166,187]]];
    const grad=(t)=>{ t=Math.max(0,Math.min(1,t)); for(let i=1;i<stops.length;i++){ if(t<=stops[i][0]){ const a=stops[i-1],b=stops[i],k=(t-a[0])/(b[0]-a[0]); return a[1].map((v,j)=>v+(b[1][j]-v)*k); } } return stops[2][1]; };
    for(let yy=0;yy<N;yy++) for(let xx=0;xx<N;xx++){
      const i=(yy*N+xx)*4, a=p[i+3]; if(!a) continue;
      const r=p[i],g=p[i+1],b=p[i+2], m=Math.min(r,g,b);
      const w=Math.max(0,Math.min(1,(m-110)/(235-110)));          // how much of this pixel is the white mark
      const t=((xx/N)*0.42+(yy/N)*0.58-0.02)/0.96;                 // diagonal gradient, darker at the top left
      let bg=grad(t); const hi=Math.max(0,1-Math.hypot(xx/N-0.3,yy/N-0.14)/0.62)*0.2; bg=bg.map(v=>v+(255-v)*hi);
      const mark=[244,246,251];
      p[i]=bg[0]*(1-w)+mark[0]*w; p[i+1]=bg[1]*(1-w)+mark[1]*w; p[i+2]=bg[2]*(1-w)+mark[2]*w;
    }
    x.putImageData(d,0,0);
    const out={}; for(const s of ${JSON.stringify(sizes)}){ let cur=c; let w=N; while(w/2>=s){ const n=document.createElement('canvas'); w=w/2; n.width=n.height=w; const nx=n.getContext('2d'); nx.imageSmoothingQuality='high'; nx.drawImage(cur,0,0,w,w); cur=n; } const f=document.createElement('canvas'); f.width=f.height=s; const fx=f.getContext('2d'); fx.imageSmoothingQuality='high'; fx.drawImage(cur,0,0,s,s); out[s]=f.toDataURL('image/png').split(',')[1]; }
    return JSON.stringify(out); })()`;
  const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});
  if(!r.result.result.value){console.log(JSON.stringify(r.result).slice(0,400));process.exit(1);}
  const png=JSON.parse(r.result.result.value); const dir=path.join(__dirname,'out'); fs.mkdirSync(dir,{recursive:true});
  for(const s of sizes) fs.writeFileSync(path.join(dir,'icon-'+s+'.png'),Buffer.from(png[s],'base64'));
  const bufs=sizes.map(s=>Buffer.from(png[s],'base64')); const head=Buffer.alloc(6); head.writeUInt16LE(1,2); head.writeUInt16LE(sizes.length,4);
  let off=6+16*sizes.length; const dirs=sizes.map((s,i)=>{const e=Buffer.alloc(16); e[0]=s>=256?0:s; e[1]=s>=256?0:s; e.writeUInt16LE(1,4); e.writeUInt16LE(32,6); e.writeUInt32LE(bufs[i].length,8); e.writeUInt32LE(off,12); off+=bufs[i].length; return e;});
  fs.writeFileSync(path.join(dir,'icon.ico'),Buffer.concat([head,...dirs,...bufs]));
  console.log('done'); ws.close(); edge.kill(); process.exit(0);
})().catch(e=>{console.log('fail',e.message);process.exit(1)});
