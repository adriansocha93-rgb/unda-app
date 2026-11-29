// iPhone-like screenshots (Chrome headless + safe-area override). Usage:
// BASE=<url> node tools/shots-iphone.mjs <outDir> <prefix> [w h top bottom]
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const [,,outDir,prefix='shot',W='393',Hh='852',T='59',B='34']=process.argv;
const OUT=path.resolve(outDir);fs.mkdirSync(OUT,{recursive:true});
const BASE=process.env.BASE||'http://127.0.0.1:8742/';
const SHOTS=(process.env.SHOTS||'buds,sound,sound-eq,buds-noise,wavelab,settings').split(',');
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'unda-shot-'));
const ch=spawn(CHROME,['--headless=new','--remote-debugging-port=9334','--user-data-dir='+prof,'--no-first-run','--hide-scrollbars','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let tgt;for(let i=0;i<50;i++){try{const l=await (await fetch('http://127.0.0.1:9334/json/list')).json();tgt=l.find(t=>t.type==='page');if(tgt)break}catch(e){}await sleep(200)}
const ws=new WebSocket(tgt.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pend=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}};
const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride',{width:+W,height:+Hh,deviceScaleFactor:3,mobile:true});
await cmd('Emulation.setTouchEmulationEnabled',{enabled:true});
const sa=await cmd('Emulation.setSafeAreaInsetsOverride',{insets:{top:+T,bottom:+B,left:0,right:0}});
if(sa.error)console.log('safe-area override not supported:',sa.error.message);
await cmd('Page.navigate',{url:BASE+'?reset=1'});await sleep(1500);
for(const s of SHOTS){await cmd('Page.navigate',{url:BASE+'?shot='+s});await sleep(2600);
  const r=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(OUT,`${prefix}-${W}x${Hh}-${s}.png`),Buffer.from(r.result.data,'base64'))}
// mark safe areas on a copy? (kept raw)
ws.close();ch.kill();console.log('ok',SHOTS.length);
