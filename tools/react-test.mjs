// pt 16 check: React to music (M.lvl) while track 2 plays, after pause, with the toggle off; plus layout numbers (pts 17–20).
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const BASE=process.env.BASE||'http://127.0.0.1:8742/';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'unda-react-'));
const ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=9339','--user-data-dir='+prof,'--autoplay-policy=no-user-gesture-required','about:blank'],{stdio:'ignore'});
let t;for(let i=0;i<50;i++){try{t=(await (await fetch('http://127.0.0.1:9339/json/list')).json()).find(x=>x.type==='page');if(t)break}catch(e){}await sleep(200)}
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const p=new Map(),errs=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&p.has(m.id)){p.get(m.id)(m);p.delete(m.id)}if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description)};
const c=(m,pa={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pa}))});
const ev=async e=>(await c('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true})).result?.result?.value;
await c('Runtime.enable');await c('Page.enable');
await c('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:2,mobile:true});
await c('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
await c('Page.navigate',{url:BASE+'?reset=1'});await sleep(1500);
await c('Page.navigate',{url:BASE+'?shot=buds'});await sleep(2500);
const R={};
R.layoutBuds=await ev(`(()=>{const g=s=>document.querySelector(s).getBoundingClientRect();const seg=g('#seg'),cp=g('#case-pill'),l=g('#pill-l'),pl=g('.player'),cards=g('#cards'),wl=g('#wl-open');
  return {scale:UNDA.APP.budsScale,gapAboveCase:+(cp.top-seg.bottom).toFixed(1),gapBelowLR:+(pl.top-l.bottom).toFixed(1),cardsBottomGap:+(852-cards.bottom).toFixed(1),wlIconVisible:getComputedStyle(document.getElementById('wl-open')).opacity==='1'&&wl.width>0}})()`);
// play track 2 and sample M.lvl at 60 Hz for 4 s
await ev(`(UNDA.P.track=0,document.getElementById('p-next').click(),document.getElementById('p-play').click(),1)`);await sleep(300);
await ev(`(document.querySelector('#seg button[data-v=sound]').click(),1)`);await sleep(1500);
const sample=async ms=>ev(`new Promise(r=>{const a=[];const t0=performance.now();const f=()=>{a.push(M.lvl);if(performance.now()-t0<${ms})requestAnimationFrame(f);else r(a)};requestAnimationFrame(f)})`);
const s1=await sample(4000);
const peaks=s1.filter((v,i)=>i>0&&i<s1.length-1&&v>.5&&v>=s1[i-1]&&v>s1[i+1]).length;
R.playing={track:await ev('UNDA.P.track+1'),audioPlaying:await ev('UNDA.AU.playing'),eq:await ev('!!UNDA.AU.src'),maxLvl:+Math.max(...s1).toFixed(2),meanLvl:+(s1.reduce((a,b)=>a+b,0)/s1.length).toFixed(2),peaksPerSec:+(peaks/4).toFixed(2),frames:s1.length};
await ev(`(document.getElementById('p-play').click(),1)`);const pz=await sample(700);
R.afterPause={lvlAt0ms:+pz[0].toFixed(2),lvlAt250ms:+pz[15].toFixed(2),lvlAt500ms:+pz[30].toFixed(2),lvlAt700ms:+pz[pz.length-1].toFixed(3)};
await ev(`(document.getElementById('p-play').click(),UNDA.S.react=false,1)`);await sleep(800);const off=await sample(2000);R.reactOff={maxLvl:+Math.max(...off).toFixed(3)};
await ev(`(UNDA.S.react=true,UNDA.S.motionOff=true,1)`);await sleep(800);const mo=await sample(1500);R.motionOff={maxLvl:+Math.max(...mo).toFixed(3)};
await ev(`(UNDA.S.motionOff=false,1)`);
const q=await ev(`new Promise(r=>{let n=0,t0=performance.now();const f=()=>{n++;if(performance.now()-t0<3000)requestAnimationFrame(f);else r(+(n/((performance.now()-t0)/1000)).toFixed(1))};requestAnimationFrame(f)})`);R.fpsWhilePlaying=q;
await ev(`(document.getElementById('p-play').click(),1)`);
await c('Page.navigate',{url:'about:blank'}).catch(()=>{});
R.errors=errs;console.log(JSON.stringify(R,null,1));ws.close();ch.kill();
