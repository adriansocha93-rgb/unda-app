// pt 28 check: mini player visibility, shared state with the Buds player, open Buds; geometry (pts 28, 30).
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const BASE=process.env.BASE||'http://127.0.0.1:8742/';const OUT=process.env.SHOT_OUT||'';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'unda-mini-'));
const ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=9341','--user-data-dir='+prof,'--autoplay-policy=no-user-gesture-required','--hide-scrollbars','about:blank'],{stdio:'ignore'});
let t;for(let i=0;i<50;i++){try{t=(await (await fetch('http://127.0.0.1:9341/json/list')).json()).find(x=>x.type==='page');if(t)break}catch(e){}await sleep(200)}
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const p=new Map(),errs=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&p.has(m.id)){p.get(m.id)(m);p.delete(m.id)}if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description)};
const c=(m,pa={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pa}))});
const ev=async e=>{const r=await c("Runtime.evaluate",{expression:e,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)console.error("EVAL ERR",JSON.stringify(r.result.exceptionDetails).slice(0,300));return r.result?.result?.value};
await c('Runtime.enable');await c('Page.enable');
await c('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:2,mobile:true});
await c('Emulation.setSafeAreaInsetsOverride',{insets:{top:+(process.env.T||59),bottom:+(process.env.B||34),left:0,right:0}});
await c('Page.navigate',{url:BASE+'?reset=1'});await sleep(1500);
await c('Page.navigate',{url:BASE+'?shot=sound'});await sleep(2500);
const st=`({mini:document.getElementById('mini').classList.contains('on'),miniTitle:document.getElementById('m-title').textContent,budsTitle:document.getElementById('p-title').textContent,miniBtn:document.getElementById('m-play').getAttribute('aria-label'),budsBtn:document.getElementById('p-play').getAttribute('aria-label'),view:UNDA.APP.view,playing:UNDA.AU.playing})`;
const R={};
R.beforePlay=await ev(st);
const geo=`(()=>{const g=q=>document.querySelector(q).getBoundingClientRect();const st=g('#stage'),m=g('#mini'),sb=g('.sblock'),ask=g('#ask');return {miniTopFromStage:+(m.top-st.top).toFixed(1),miniH:+m.height.toFixed(1),gapMiniToYourSound:+(sb.top-m.bottom).toFixed(1),sblockLeft:+(sb.left-st.left).toFixed(1),coverLeft:+(g('#m-cover').left-st.left).toFixed(1),nextRight:+(st.right-g('#m-next').right).toFixed(1),askBottomGap:+(st.bottom-ask.bottom).toFixed(1)}})()`;
R.geoBefore=await ev(geo);
await ev(`(UNDA.setView('buds',true),document.getElementById('p-play').click(),1)`);await sleep(800);await ev(`(UNDA.setView('sound',true),1)`);await sleep(600);
R.afterPlay=await ev(st);R.geoAfter=await ev(geo);
if(OUT){const s=await c('Page.captureScreenshot',{format:'png'});fs.writeFileSync(OUT,Buffer.from(s.result.data,'base64'))}
await ev(`(document.getElementById('m-play').click(),1)`);await sleep(300);R.afterMiniPause=await ev(st);
await ev(`(document.getElementById('m-next').click(),1)`);await sleep(300);R.afterMiniNext=await ev(st);
await ev(`(document.getElementById('m-play').click(),1)`);await sleep(500);R.afterMiniPlay=await ev(st);
await ev(`(document.getElementById('mini-open').click(),1)`);await sleep(600);R.afterOpen=await ev(st);
R.log=await ev(`JSON.parse(localStorage.getItem('unda-log')||'[]').filter(x=>/^mini_/.test(x.e)).map(x=>x.e)`);
R.errors=errs;console.log(JSON.stringify(R,null,1));ws.close();ch.kill();
