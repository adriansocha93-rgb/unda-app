// Mic lifecycle test (ZL-002 pt 8) in Chrome headless with a fake SpeechRecognition.
// Checks: music pauses while listening, every path ends listening, music resumes at the same position, log events.
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const BASE=process.env.BASE||'http://127.0.0.1:8742/';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'unda-mic-'));
const ch=spawn(CHROME,['--headless=new','--remote-debugging-port=9335','--user-data-dir='+prof,'--autoplay-policy=no-user-gesture-required','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let tgt;for(let i=0;i<50;i++){try{const l=await (await fetch('http://127.0.0.1:9335/json/list')).json();tgt=l.find(t=>t.type==='page');if(tgt)break}catch(e){}await sleep(200)}
const ws=new WebSocket(tgt.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pend=new Map(),errs=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description)};
const cmd=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
const ev=async e=>{const r=await cmd('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});return r.result?.result?.value};
await cmd('Runtime.enable');await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:2,mobile:true});
// fake recogniser: window.__rec gives control over the active instance
await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`
  window.__recs=[];class FakeSR{constructor(){this.active=false;window.__recs.push(this)}start(){this.active=true;window.__rec=this}stop(){this.active=false}abort(){this.active=false}}
  window.SpeechRecognition=FakeSR;window.webkitSpeechRecognition=FakeSR;
  window.__say=(t,fin=true)=>{const r=window.__rec;r&&r.onresult&&r.onresult({results:[Object.assign([{transcript:t}],{isFinal:fin})]})};
  window.__err=e=>{const r=window.__rec;r&&r.onerror&&r.onerror({error:e})};`});
await cmd('Page.navigate',{url:BASE+'?reset=1'});await sleep(1500);
await cmd('Page.navigate',{url:BASE+'?shot=sound'});await sleep(2000);
const play=`(async()=>{UNDA.AU.unlocked=true;await (async()=>{document.querySelector('#p-play').click()})();await new Promise(r=>setTimeout(r,1500));return {playing:UNDA.AU.playing,t:+UNDA.AU.el.currentTime.toFixed(2)}})()`;
const state=`({state:UNDA.W.state,recActive:(window.__recs||[]).some(r=>r.active),paused:UNDA.AU.el.paused,t:+UNDA.AU.el.currentTime.toFixed(2),sent:document.getElementById('sent').textContent,pill:document.getElementById('pill').textContent})`;
const tap=`document.getElementById('micb').click()`;
const R={};
// 1) music → mic → tap again (nothing said) → mic off, music back at the same place
R.start=await ev(play);
await ev(tap);await sleep(300);R.listening=await ev(state);
await sleep(1000);await ev(tap);await sleep(300);R.afterTap=await ev(state);
await sleep(3500);R.musicBack=await ev(state);
// 2) result path
await ev(tap);await sleep(300);await ev(`__say('more bass please')`);await sleep(400);R.afterResult=await ev(state);await sleep(3500);R.afterResult2=await ev(state);
// 3) silence 5 s
await ev(tap);await sleep(5600);R.afterSilence=await ev(state);
// 4) permission error
await ev(tap);await sleep(300);await ev(`__err('not-allowed')`);await sleep(300);R.afterDenied=await ev(state);
// 5) other error
await ev(tap);await sleep(300);await ev(`__err('network')`);await sleep(300);R.afterNetErr=await ev(state);
// 6) chips/text never start the mic
const before=await ev(`window.__recs.length`);await ev(`document.querySelector('#pchips .chip').click()`);await ev(`(document.getElementById('q').value='brighter',document.getElementById('ask').requestSubmit())`);await sleep(300);R.recsCreatedByChipsText=(await ev(`window.__recs.length`))-before;
await sleep(3000);R.final=await ev(state);
R.log=await ev(`JSON.parse(localStorage.getItem('unda-log')||'[]').filter(x=>/^mic_|audio_resumed/.test(x.e)).map(x=>x.e+(x.reason?':'+x.reason:'')+(x.e==='audio_resumed'?':played='+x.played+'@'+x.time:''))`);
R.errors=errs;
console.log(JSON.stringify(R,null,1));ws.close();ch.kill();
