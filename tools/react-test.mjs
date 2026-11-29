// pt 21 check: React to music = music wave (M.mix, spectrum history) while track 2 plays, after pause, with the toggle off; plus layout numbers (pts 17–20).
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
  return {scale:UNDA.APP.budsScale,gapAboveCase:+(cp.top-seg.bottom).toFixed(1),gapBelowLR:+(pl.top-l.bottom).toFixed(1),cardsBottomGap:+(852-cards.bottom).toFixed(1),volTitleColor:getComputedStyle(document.querySelector('#vol .ctitle')).color,wlIconVisible:getComputedStyle(document.getElementById('wl-open')).opacity==='1'&&wl.width>0}})()`);
// play track 2 and sample M.lvl at 60 Hz for 4 s
await ev(`(UNDA.P.track=0,document.getElementById('p-next').click(),document.getElementById('p-play').click(),1)`);await sleep(300);
await ev(`(document.querySelector('#seg button[data-v=sound]').click(),1)`);await sleep(1500);
const sample=async ms=>ev(`new Promise(r=>{const a=[];const t0=performance.now();const f=()=>{a.push([M.mix,SPEC.hist[0]?Array.from(SPEC.hist[0]).reduce((x,y)=>x+y,0)/SB:0,SPEC.hist.length]);if(performance.now()-t0<${ms})requestAnimationFrame(f);else r(a)};requestAnimationFrame(f)})`);
const s1=await sample(4000);
const shot=await c('Page.captureScreenshot',{format:'png'});fs.writeFileSync(process.env.SHOT_OUT||'music-wave.png',Buffer.from(shot.result.data,'base64'));const mix=s1.map(v=>v[0]),en=s1.map(v=>v[1]);
const peaks=en.filter((v,i)=>i>0&&i<en.length-1&&v>Math.max(...en)*.5&&v>=en[i-1]&&v>en[i+1]).length;
R.playing={track:await ev('UNDA.P.track+1'),audioPlaying:await ev('UNDA.AU.playing'),eq:await ev('!!UNDA.AU.src'),mixEnd:+mix[mix.length-1].toFixed(2),frontRowMean:+(en.reduce((a,b)=>a+b,0)/en.length).toFixed(2),frontRowMax:+Math.max(...en).toFixed(2),pulsesPerSec:+(peaks/4).toFixed(2),historyRows:s1[s1.length-1][2]};
await ev(`(document.getElementById('p-play').click(),1)`);const pz=await sample(1500);
R.afterPause={mixAt0:+pz[0][0].toFixed(2),mixAt300ms:+pz[18][0].toFixed(2),mixAt600ms:+pz[36][0].toFixed(2),mixAtEnd:+pz[pz.length-1][0].toFixed(2)};
await ev(`(document.getElementById('p-play').click(),UNDA.S.react=false,1)`);await sleep(800);const off=await sample(2000);R.reactOff={mixMax:+Math.max(...off.map(v=>v[0])).toFixed(3)};
await ev(`(UNDA.S.react=true,UNDA.S.motionOff=true,1)`);await sleep(800);const mo=await sample(1500);R.motionOff={mixMax:+Math.max(...mo.map(v=>v[0])).toFixed(3)};
await ev(`(UNDA.S.motionOff=false,1)`);
const q=await ev(`new Promise(r=>{let n=0,t0=performance.now();const f=()=>{n++;if(performance.now()-t0<3000)requestAnimationFrame(f);else r(+(n/((performance.now()-t0)/1000)).toFixed(1))};requestAnimationFrame(f)})`);R.fpsWhilePlaying=q;
await ev(`(document.getElementById('p-play').click(),1)`);
await c('Page.navigate',{url:'about:blank'}).catch(()=>{});
R.errors=errs;console.log(JSON.stringify(R,null,1));ws.close();ch.kill();
