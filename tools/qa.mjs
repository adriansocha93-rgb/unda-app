// QA for the Unda app: comparison screenshots, console errors, frame rate, PWA installability (Chrome headless via CDP).
// Usage (server running on 8742): node tools/qa.mjs <outDir>
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const OUT=path.resolve(process.argv[2]||'qa-out');fs.mkdirSync(OUT,{recursive:true});
const BASE=process.env.BASE||'http://127.0.0.1:8742/';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'unda-qa-'));
const ch=spawn(CHROME,['--headless=new','--remote-debugging-port=9333','--user-data-dir='+prof,'--no-first-run','--hide-scrollbars','--autoplay-policy=no-user-gesture-required','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let tgt;for(let i=0;i<50;i++){try{const l=await (await fetch('http://127.0.0.1:9333/json/list')).json();tgt=l.find(t=>t.type==='page');if(tgt)break}catch(e){}await sleep(200)}
const ws=new WebSocket(tgt.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pend=new Map(),logs=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
  if(m.method==='Runtime.exceptionThrown')logs.push('EXCEPTION '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
  if(m.method==='Runtime.consoleAPICalled'&&(m.params.type==='error'||m.params.type==='warning'))logs.push(m.params.type+': '+m.params.args.map(a=>a.value??a.description).join(' '));
  if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')logs.push('log: '+m.params.entry.text+' '+(m.params.entry.url||''))};
const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
await cmd('Runtime.enable');await cmd('Log.enable');await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:2,mobile:true});
await cmd('Emulation.setTouchEmulationEnabled',{enabled:true});
const ev=async e=>(await cmd('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true})).result?.result?.value;
const go=async(q,wait=2500)=>{await cmd('Page.navigate',{url:BASE+q});await sleep(wait)};
// fresh state first
await go('?reset=1',1500);
const shots=['welcome','pairing','pairing-connected','pairing-notfound','setup','buds','buds-noise','buds-disconnected','sound','sound-result','sound-listening','sound-eq','sound-offline','sound-micblocked','settings','wavelab','taste'];
for(const s of shots){await go(`?fig=1&shot=${s}`,s==='sound-result'?4200:2600);const r=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(OUT,`app-${s}.png`),Buffer.from(r.result.data,'base64'))}
// frame rate on Sound view (max density 80 lines and default 46)
const fps=async()=>ev(`new Promise(r=>{let n=0,t0=performance.now();const f=()=>{n++;if(performance.now()-t0<3000)requestAnimationFrame(f);else r(+(n/((performance.now()-t0)/1000)).toFixed(1))};requestAnimationFrame(f)})`);
await go('?fig=1&shot=sound',2000);const fpsDef=await fps();
await ev(`(UNDA.S.lines=80,1)`);const fps80=await fps();
const frameCost=await ev(`(()=>{const c=document.createElement('canvas');c.width=786;c.height=504;const x=c.getContext('2d');x.scale(2,2);const t0=performance.now();for(let i=0;i<30;i++)drawWave(x,393,360,i/60);return +((performance.now()-t0)/30).toFixed(2)})()`);
await ev(`(UNDA.S.lines=46,1)`);
// PWA
await go('',4000);
const sw=await ev(`navigator.serviceWorker.getRegistration().then(r=>r?(r.active?'active':'registered'):'none')`);
const inst=await cmd('Page.getInstallabilityErrors');const man=await cmd('Page.getAppManifest');
const report={fpsDefault:fpsDef,fps80lines:fps80,drawWaveMsPerFrame_80lines_desktopCPU:frameCost,serviceWorker:sw,installabilityErrors:inst.result?.installabilityErrors,manifestErrors:man.result?.errors,manifestUrl:man.result?.url,console:[...new Set(logs)]};
fs.writeFileSync(path.join(OUT,'qa-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
ws.close();ch.kill();
