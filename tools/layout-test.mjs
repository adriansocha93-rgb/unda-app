// ZL-002 pt 15: simulate the iOS standalone bug (innerHeight/clientHeight/visualViewport = screen − status bar)
// and measure where the stage, the Describe field and the bottom sheets end. Usage:
// BASE=<url> node tools/layout-test.mjs <outDir> [w h top bottom reportedH]
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const [,,outDir='layout-out',W='393',Hh='852',T='59',B='34',REP='793']=process.argv;
const OUT=path.resolve(outDir);fs.mkdirSync(OUT,{recursive:true});
const BASE=process.env.BASE||'http://127.0.0.1:8742/';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'unda-lay-'));
const ch=spawn(CHROME,['--headless=new','--remote-debugging-port=9336','--user-data-dir='+prof,'--hide-scrollbars','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let tgt;for(let i=0;i<50;i++){try{const l=await (await fetch('http://127.0.0.1:9336/json/list')).json();tgt=l.find(t=>t.type==='page');if(tgt)break}catch(e){}await sleep(200)}
const ws=new WebSocket(tgt.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pend=new Map(),errs=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description)};
const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
const ev=async e=>(await cmd('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true})).result?.result?.value;
await cmd('Runtime.enable');await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride',{width:+W,height:+Hh,deviceScaleFactor:3,mobile:true,screenWidth:+W,screenHeight:+Hh});
await cmd('Emulation.setSafeAreaInsetsOverride',{insets:{top:+T,bottom:+B,left:0,right:0}});
await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`
  Object.defineProperty(navigator,'standalone',{get:()=>true});
  const _mm=window.matchMedia.bind(window);window.matchMedia=q=>/display-mode:\\s*standalone/.test(q)?{matches:true,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:_mm(q);
  Object.defineProperty(window,'innerHeight',{get:()=>${REP}});
  {const d=Object.getOwnPropertyDescriptor(Element.prototype,'clientHeight');Object.defineProperty(Element.prototype,'clientHeight',{configurable:true,get(){return this===document.documentElement?${REP}:d.get.call(this)}})}
  if(window.visualViewport)Object.defineProperty(visualViewport,'height',{get:()=>${REP}});`});
const res={};
await cmd('Page.navigate',{url:BASE+'?reset=1'});await sleep(1500);
for(const s of ['sound','buds-noise','sound-eq']){
  await cmd('Page.navigate',{url:BASE+'?shot='+s});await sleep(2800);
  res[s]=await ev(`(()=>{const r=e=>{if(!e)return null;const b=e.getBoundingClientRect();return {top:+b.top.toFixed(1),bottom:+b.bottom.toFixed(1)}};
    const sh=document.querySelector('.sheet.open');return {screen:${Hh},stage:r(document.getElementById('stage')),frame:r(document.getElementById('frame')),ask:r(document.getElementById('ask')),sheet:r(sh),
    title:r(document.querySelector('#s-home .hname')),layoutLog:JSON.parse(localStorage.getItem('unda-log')||'[]').filter(x=>x.e==='layout').slice(-1)[0]}})()`);
  const shot=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(OUT,`sim-ios-${W}x${Hh}-rep${REP}-${s}.png`),Buffer.from(shot.result.data,'base64'));
}
res.errors=errs;console.log(JSON.stringify(res,null,1));ws.close();ch.kill();
