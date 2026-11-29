/* Unda · prototype app (ZL-002). Screens 1:1 from Figma, wave + Describe logic from wave.js (Wave Lab 1:1). */
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const QS=new URLSearchParams(location.search);
const KEY='unda-app';
if(QS.has('reset')){try{localStorage.removeItem(KEY);localStorage.removeItem(WAVE_KEY);localStorage.removeItem('unda-a2hs')}catch(e){}history.replaceState(null,'',location.pathname+(QS.has('debug')?'?debug=1':''));location.reload();return}
const DEBUG=QS.has('debug');

/* ---------- persisted app state ---------- */
const P=Object.assign({onboarded:false,genres:[],eq:null,noise:{mode:'adaptive',level:60},prefs:{touch:true,autopause:true},volume:46,track:0},(()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return{}}})());
function persist(){P.eq=W.eq.map(v=>+v.toFixed(3));try{localStorage.setItem(KEY,JSON.stringify(P))}catch(e){}}
if(P.eq&&P.eq.length===5)W.eq=P.eq.slice();
const APP={screen:null,view:'buds',disconnected:false,offline:false,micBlocked:false};

/* ---------- stage scaling + safe areas ---------- */
const stage=$('#stage');
stage.addEventListener('scroll',()=>{if(stage.scrollTop||stage.scrollLeft){stage.scrollTop=0;stage.scrollLeft=0}});
const STANDALONE=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function safe(){const d=document.createElement('div');d.style.cssText='position:fixed;top:0;left:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';document.body.appendChild(d);const cs=getComputedStyle(d);const r=[parseFloat(cs.paddingTop)||0,parseFloat(cs.paddingBottom)||0];d.remove();return r}
let SC=1;
function layout(){
  const vw=innerWidth,vh=innerHeight,desk=vw>=600;
  document.body.classList.toggle('desk',desk);
  if(desk){SC=Math.min(1,(vh-40)/852);stage.style.height='852px';stage.style.transform=`scale(${SC})`;stage.style.setProperty('--dy','0px');stage.style.setProperty('--db','0px')}
  else{SC=vw/393;const H=vh/SC;stage.style.height=H+'px';stage.style.transform=`scale(${SC})`;const [t,b]=safe();
    const st=Math.max(t/SC,STANDALONE?20:12),sb=Math.max(b/SC,12);
    const fig=QS.has('fig'); // ?fig=1: Figma geometry (iPhone status bar + home indicator space), for comparison shots
    stage.style.setProperty('--dy',(fig?0:st-55)+'px');stage.style.setProperty('--db',(fig?0:sb-34)+'px')}
  placeWave();
}
addEventListener('resize',layout);addEventListener('orientationchange',()=>setTimeout(layout,200));

/* ---------- wave canvas (one, shared) ---------- */
const wave=$('#wave');
const WAVE_POS={welcome:[330,300],taste:[120,229],sound:[162,252],wavelab:[148,229]};
let wavePos=null;
function placeWave(){const p=WAVE_POS[wavePos];if(!p){wave.style.opacity=0;return}
  const dy=parseFloat(getComputedStyle(stage).getPropertyValue('--dy'))||0;wave.style.top=(p[0]+dy)+'px';wave.style.height=p[1]+'px';wave.style.opacity=''}
function setWave(k){wavePos=k;placeWave()}
function fit(cv,w,h){const d=Math.min(2,(window.devicePixelRatio||1)*SC);if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);return c}

/* ---------- screens + transitions (spec-ruchu §2) ---------- */
const anim=(el,kf,ms,easing)=>el.animate(kf,{duration:ms,easing,fill:'none'});
const OUT='cubic-bezier(.33,1,.68,1)';
function show(id,dir){
  const next=$('#'+id),prev=APP.screen&&$('#'+APP.screen);
  if(prev===next)return;
  closeSheets(true);
  if(prev){prev.classList.remove('on');if(dir&&!RM)anim(prev,[{opacity:1,transform:'translateX(0)',visibility:'visible'},{opacity:0,transform:`translateX(${dir>0?-16:16}px)`,visibility:'visible'}],300,OUT)}
  next.classList.add('on');
  if(dir)anim(next,RM?[{opacity:0},{opacity:1}]:[{opacity:0,transform:`translateX(${dir>0?16:-16}px)`},{opacity:1,transform:'translateX(0)'}],300,OUT);
  APP.screen=id;
  const wk=next.dataset.wave||(id==='s-home'&&APP.view==='sound'?'sound':null);
  if(dir&&wk&&WAVE_POS[wk]){wave.style.transition='none';wave.style.opacity=0;setWave(wk);requestAnimationFrame(()=>{wave.style.transition='';placeWave()})}else setWave(wk);
  if(id==='s-pair')pairStart();else pairStop();
  if(id==='s-wavelab')wlRender();
  if(id==='s-home')startMusicSoon();
}

/* ---------- onboarding top bars ---------- */
$$('.obar').forEach(b=>{const n=+b.dataset.step;
  b.innerHTML=`<button class="ib" type="button" data-oback aria-label="Back"><img src="assets/icons/back.svg" alt=""></button><div class="steps">${[1,2,3].map(i=>`<i class="${i<=n?'f':''}" data-i="${i}"><b></b></i>`).join('')}</div><button class="skip" type="button" data-oskip>Skip<img src="assets/icons/skip-chevron.svg" alt=""></button>`});
function fillStep(scr){const b=$('#'+scr+' .obar');if(!b)return;const n=+b.dataset.step;requestAnimationFrame(()=>b.querySelectorAll('.steps i').forEach((i,k)=>i.classList.toggle('f',k<n)))}
const FLOW=['s-welcome','s-pair','s-setup','s-taste','s-home'];
function go(i,dir){const id=FLOW[i];if(id==='s-home'){finishOnboarding();return}
  const b=$('#'+id+' .obar');if(b&&dir>0)b.querySelectorAll('.steps i').forEach((x,k)=>x.classList.toggle('f',k<(+b.dataset.step)-1));
  show(id,dir);fillStep(id)}
$$('[data-oback]').forEach(b=>b.onclick=()=>go(FLOW.indexOf(APP.screen)-1,-1));
$$('[data-oskip]').forEach(b=>b.onclick=()=>{if(APP.screen==='s-taste'){finishOnboarding();return}go(FLOW.indexOf(APP.screen)+1,1)});
$('#welcome-cta').onclick=()=>go(1,1);
$('#setup-cta').onclick=()=>go(3,1);
$('#taste-cta').onclick=()=>finishOnboarding();
function finishOnboarding(){P.onboarded=true;persist();APP.view='sound';setView('buds',true);show('s-home',1)}

/* ---------- Pairing (spec-ruchu §1) ---------- */
const casecv=$('#casecv'),echo=$('#echo');
const FR=[];for(let i=1;i<=54;i++){const im=new Image();im.decoding='async';im.src=`assets/case-open/f${String(i).padStart(2,'0')}.webp`;FR.push(im)}
const PR={state:'idle',t0:0,frame:0,openT:null,raf:0,timers:[],ringOp:.35,ringCol:[255,92,36],pulse:null,err:null};
const R0=136.5,CX=196.5,CY=196.5;
function pairStop(){PR.timers.forEach(clearTimeout);PR.timers=[];cancelAnimationFrame(PR.raf);PR.raf=0}
function pairSet(st){
  PR.state=st;const pill=$('#pair-pill'),dot=$('#pair-dot'),cta=$('#pair-cta');
  const txt={looking:'Looking for your buds…',found:'Found Unda Buds Pro',connecting:'Connecting…',connected:'You\'re connected.'}[st];
  const err=st==='notfound'||st==='btoff';
  pill.classList.toggle('hide',err);if(txt)$('#pair-status').textContent=txt;
  dot.classList.toggle('ok',st==='connected');
  $('#pair-title').textContent=st==='notfound'?'Can\'t find your buds':st==='btoff'?'Bluetooth is off':'Open your Unda case';
  $('#pair-body').textContent=st==='notfound'?'Close the case, wait a moment, then open it again next to your phone.':st==='btoff'?'Turn it on to connect your buds.':'Keep it close to your phone.';
  cta.textContent=st==='connected'?'Continue':st==='notfound'?'Try again':st==='btoff'?'Open Settings':'Connect';
  cta.disabled=st==='connecting';
  casecv.style.opacity=err?.45:1;$('.pair-glow').style.opacity=err?0:1;
  if(st==='found')PR.pulse={t:performance.now(),dur:1000,r1:1.4,a:.8,w:4,toGreen:false};
  if(st==='connected')PR.pulse={t:performance.now(),dur:900,r1:1.35,a:.75,w:4,toGreen:true};
  PR.ringFrom=PR.ringOp;PR.ringTo={looking:.35,found:.75,connecting:.55,connected:.7,notfound:.12,btoff:.12}[st];PR.ringT=performance.now();
}
function pairStart(force){
  pairStop();PR.err=force||null;
  if(force==='btoff'){PR.frame=0;pairSet('btoff');PR.raf=requestAnimationFrame(pairLoop);return}
  PR.frame=0;PR.openT=null;pairSet('looking');PR.echoOn=false;
  const T=(ms,f)=>PR.timers.push(setTimeout(f,ms));
  // lid opens first; first echo starts when the lid stops
  T(RM?0:400,()=>{PR.openT=performance.now()});
  const openDur=RM?0:400+54/30*1000;
  T(openDur,()=>{PR.echoOn=true;PR.echoT=performance.now()});
  if(force==='notfound'){T(openDur+3500,()=>{PR.echoOn=false;pairSet('notfound')});}
  else{T(openDur+3500,()=>pairSet('found'));T(openDur+3500+1200,()=>{pairSet('connecting');PR.echoT=performance.now()});T(openDur+3500+1200+2600,()=>{pairSet('connected')})}
  PR.raf=requestAnimationFrame(pairLoop);
}
function pairLoop(now){
  // case frames (30 fps)
  if(PR.openT!=null){PR.frame=Math.min(53,Math.floor((now-PR.openT)/1000*30))}
  if(RM&&PR.openT!=null)PR.frame=53;
  const fr=(PR.state==='btoff')?FR[0]:FR[PR.frame];
  const c=fit(casecv,336.3,216.2);c.clearRect(0,0,336.3,216.2);if(fr&&fr.complete)c.drawImage(fr,0,0,336.3,216.2);
  // ring + echo
  const e=fit(echo,393,393);e.clearRect(0,0,393,393);
  const rk=Math.min(1,(now-PR.ringT)/450),ro=PR.ringFrom+(PR.ringTo-PR.ringFrom)*rk;
  const green=PR.state==='connected',err=PR.state==='notfound'||PR.state==='btoff';
  const ringCol=err?[255,255,255]:green?mix([255,92,36],[16,197,77],Math.min(1,rk/.6)):[255,92,36];
  e.beginPath();e.arc(CX,CY,R0-.75,0,Math.PI*2);e.strokeStyle=rgb(ringCol,ro);e.lineWidth=1.5;e.stroke();
  const eo=t=>1-Math.pow(1-t,3);
  if(!err&&PR.echoOn&&(PR.state==='looking'||PR.state==='connecting')){
    const cyc=PR.state==='connecting'?1200:2400,a0=PR.state==='connecting'?.55:.45;
    if(RM){const p=.5+.5*Math.sin((now-PR.echoT)/(PR.state==='connecting'?1900:3800)*Math.PI*2);e.beginPath();e.arc(CX,CY,R0-.75,0,Math.PI*2);e.strokeStyle=rgb([255,92,36],.15+.3*p);e.lineWidth=3;e.stroke()}
    else for(let i=0;i<3;i++){const ph=((now-PR.echoT)/cyc+i/3)%1;if((now-PR.echoT)/cyc<i/3)continue;const p=eo(ph);e.beginPath();e.arc(CX,CY,R0*(1+.32*p),0,Math.PI*2);e.strokeStyle=rgb([255,92,36],a0*(1-p));e.lineWidth=3;e.stroke()}
  }
  if(PR.pulse&&!RM){const k=(now-PR.pulse.t)/PR.pulse.dur;if(k<1){const p=eo(k);const col=PR.pulse.toGreen?mix([255,92,36],[16,197,77],Math.min(1,k/.6)):[255,92,36];e.beginPath();e.arc(CX,CY,R0*(1+(PR.pulse.r1-1)*p),0,Math.PI*2);e.strokeStyle=rgb(col,PR.pulse.a*(1-p));e.lineWidth=PR.pulse.w;e.stroke()}else PR.pulse=null}
  PR.raf=requestAnimationFrame(pairLoop);
}
$('#pair-cta').onclick=()=>{const s=PR.state;
  if(s==='connected'){go(2,1);return}
  if(s==='notfound'||s==='btoff'){pairStart();return}
  if(s==='looking'||s==='found'){pairStop();PR.frame=53;PR.openT=PR.openT||performance.now()-2000;PR.echoOn=true;pairSet('connecting');PR.echoT=performance.now();PR.timers.push(setTimeout(()=>pairSet('connected'),2600));PR.raf=requestAnimationFrame(pairLoop)}
};

/* ---------- Quick setup ---------- */
const MODES=[['adaptive','Adaptive','Listens to the room and adjusts for you.'],['anc','Noise cancelling','Blocks the world out.'],['transparency','Transparency','Lets the room in, so you can talk and hear traffic.'],['off','Off','No processing. Saves battery.']];
function renderSetupModes(){const box=$('#setup-modes');box.innerHTML='';for(const [k,l] of MODES){const b=document.createElement('button');b.type='button';b.className='chip'+(P.noise.mode===k?' on':'');b.textContent=l;b.onclick=()=>{P.noise.mode=k;persist();renderNoise()};box.appendChild(b)}}
function renderPrefs(){$$('.tg[data-pref]').forEach(t=>t.classList.toggle('on',!!P.prefs[t.dataset.pref]))}
$$('.tg[data-pref]').forEach(t=>t.onclick=()=>{const k=t.dataset.pref;P.prefs[k]=!P.prefs[k];persist();renderPrefs()});

/* ---------- Your taste ---------- */
function gdot(k){const c=PAL[k].c;return `linear-gradient(135deg,${c[2]},${c[1]} 55%,${c[0]})`}
let tasteLimit=false;
function renderTaste(){const box=$('#taste-genres');box.innerHTML='';
  for(const k of GENRE_ORDER){const on=P.genres.includes(k);const b=document.createElement('button');b.type='button';b.className='chip g'+(on?' on':'');
    if(on)b.style.borderColor=rgb(hex(PAL[k].c[1]),.8);b.innerHTML=`<i class="dot" style="background:${gdot(k)}"></i>${PAL[k].name}`;b.onclick=()=>tasteTap(k);box.appendChild(b)}
  $('#taste-cta').disabled=!P.genres.length;
  const tb=$('#taste-body');tb.classList.toggle('lim',tasteLimit);tb.textContent=tasteLimit?'Three is the limit. Tap one to swap it.':'Pick up to three. The wave takes their colour.'}
function tasteTap(k){
  if(P.genres.includes(k)){P.genres=P.genres.filter(x=>x!==k);tasteLimit=false;const last=P.genres[P.genres.length-1]||'unda';if(last!==S.palette)setGenre(last,true)}
  else if(P.genres.length>=3){tasteLimit=true}
  else{P.genres.push(k);tasteLimit=false;setGenre(k,true)}
  persist();renderTaste()}

/* ---------- Home: view switch (Buds | Sound) ---------- */
function setView(v,instant){
  const old=APP.view;APP.view=v;
  $('#seg').classList.toggle('snd',v==='sound');$$('#seg button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  $('#wl-open').style.opacity=v==='sound'?1:0;$('#wl-open').style.pointerEvents=v==='sound'?'':'none';
  const a=$('#v-'+old),b=$('#v-'+v);
  if(instant||old===v){$('#v-buds').classList.toggle('off',v!=='buds');$('#v-sound').classList.toggle('off',v!=='sound');if(APP.screen==='s-home')setWave(v==='sound'?'sound':null);return}
  const dir=v==='sound'?1:-1;
  a.classList.add('off');if(!RM)anim(a,[{opacity:1,transform:'translateX(0)',visibility:'visible'},{opacity:0,transform:`translateX(${-12*dir}px)`,visibility:'visible'}],200,OUT);
  setTimeout(()=>{b.classList.remove('off');anim(b,RM?[{opacity:0},{opacity:1}]:[{opacity:0,transform:`translateX(${12*dir}px)`},{opacity:1,transform:'translateX(0)'}],200,OUT)},120);
  if(v==='sound'){wave.style.transition='none';wave.style.opacity=0;setWave('sound');setTimeout(()=>{wave.style.transition='opacity .2s '+OUT;wave.style.opacity=APP.offline?'':1;setTimeout(()=>{wave.style.transition='';wave.style.opacity=''},220)},120)}
  else{wave.style.transition='opacity .2s '+OUT;wave.style.opacity=0;setTimeout(()=>{setWave(null);wave.style.transition=''},200)}
}
$$('#seg button').forEach(b=>b.onclick=()=>setView(b.dataset.v));
(()=>{let x0=null,y0=null;const home=$('#s-home');
  home.addEventListener('touchstart',e=>{if(e.target.closest('.vgraph,.pchips,.sheet,.track,input'))return;x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
  home.addEventListener('touchend',e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5){if(dx<0&&APP.view==='buds')setView('sound');if(dx>0&&APP.view==='sound')setView('buds')}},{passive:true})})();

/* ---------- Audio: 3 tracks + 5-band EQ (Web Audio) ---------- */
const TRACKS=[
  {t:'Funky Jazz Upbeat',a:'berrydeep',src:'assets/music/track1.mp3',cover:'linear-gradient(135deg,#f7d9a8 0%,#e09e3d 39%,#123d7a 71%)'},
  {t:'House Music',a:'iepmusic',src:'assets/music/track2.mp3',cover:'linear-gradient(135deg,#2ee6d6 0%,#7b2ff7 39%,#3a0ca3 71%)'},
  {t:'Nie pytaj',a:'u_y21m457ekh',src:'assets/music/track3.mp3',cover:'linear-gradient(135deg,#ffd0e8 0%,#ff4fa3 39%,#7a0b5a 71%)'}];
const AU={ctx:null,el:new Audio(),f:[],g:null,pre:null,playing:false,wanted:false,unlocked:false};
AU.el.preload='auto';AU.el.playsInline=true;AU.el.setAttribute('playsinline','');
function audioInit(){
  if(AU.ctx)return;
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  AU.ctx=new C();const src=AU.ctx.createMediaElementSource(AU.el);
  const spec=[['lowshelf',60],['peaking',250],['peaking',1000],['peaking',4000],['highshelf',12000]];
  let n=src;AU.pre=AU.ctx.createGain();n.connect(AU.pre);n=AU.pre;
  for(const [type,fq] of spec){const b=AU.ctx.createBiquadFilter();b.type=type;b.frequency.value=fq;if(type==='peaking')b.Q.value=1.1;b.gain.value=0;n.connect(b);n=b;AU.f.push(b)}
  AU.g=AU.ctx.createGain();AU.g.gain.value=volGain();n.connect(AU.g);AU.g.connect(AU.ctx.destination);
}
const volGain=()=>Math.pow(P.volume/100,1.6);
let lastDb=[];
function audioEq(){if(!AU.ctx)return;const t=AU.ctx.currentTime;let mx=0;
  for(let i=0;i<5;i++){const db=Math.max(-1,Math.min(1,W.eq[i]))*9;mx=Math.max(mx,db);if(Math.abs((lastDb[i]??99)-db)>.05){AU.f[i].gain.setTargetAtTime(db,t,.03);lastDb[i]=db}}
  const pre=Math.pow(10,-Math.max(0,mx)*.5/20);if(Math.abs(AU.pre.gain.value-pre)>.005)AU.pre.gain.setTargetAtTime(pre,t,.05)}
function loadTrack(i,play){P.track=(i+3)%3;persist();const tr=TRACKS[P.track];AU.el.src=tr.src;renderPlayer();if(play)playAudio()}
async function playAudio(){audioInit();AU.wanted=true;try{if(AU.ctx&&AU.ctx.state!=='running')await AU.ctx.resume();await AU.el.play();AU.playing=true}catch(e){AU.playing=false}renderPlayer()}
function pauseAudio(){AU.wanted=false;AU.el.pause();AU.playing=false;renderPlayer()}
AU.el.addEventListener('ended',()=>loadTrack(P.track+1,true));
AU.el.addEventListener('pause',()=>{AU.playing=false;renderPlayer()});
AU.el.addEventListener('play',()=>{AU.playing=true;renderPlayer()});
function renderPlayer(){const tr=TRACKS[P.track];$('#p-title').textContent=tr.t;$('#p-artist').textContent=tr.a;$('#p-count').textContent=`${P.track+1} / 3`;$('#p-cover').style.background=tr.cover;
  $('#p-play-ic').src=AU.playing?'assets/icons/pause.svg':'assets/icons/play-solo.svg';$('#p-play').setAttribute('aria-label',AU.playing?'Pause':'Play')}
$('#p-play').onclick=()=>AU.playing?pauseAudio():playAudio();
$('#p-next').onclick=()=>loadTrack(P.track+1,AU.playing||AU.wanted);
$('#p-prev').onclick=()=>{if(AU.el.currentTime>3){AU.el.currentTime=0;return}loadTrack(P.track-1,AU.playing||AU.wanted)};
$('#p-bar').addEventListener('pointerdown',e=>{if(!AU.el.duration)return;const r=e.currentTarget.getBoundingClientRect();AU.el.currentTime=AU.el.duration*Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))});
let musicArmed=false;
function startMusicSoon(){if(musicArmed)return;musicArmed=true;if(AU.unlocked)playAudio()}
// iOS: audio may start only after a touch
addEventListener('pointerdown',e=>{if(AU.unlocked)return;AU.unlocked=true;audioInit();if(AU.ctx&&AU.ctx.state!=='running')AU.ctx.resume();if(musicArmed&&!AU.playing&&!e.target.closest('.pctl'))playAudio()},{capture:true});

/* ---------- Volume card ---------- */
function renderVol(){const h=Math.round(24+P.volume/100*(163-24));$('#vol-fill').style.height=h+'px';$('#vol-num').textContent=Math.round(P.volume);$('#vol').setAttribute('aria-valuenow',Math.round(P.volume));if(AU.g)AU.g.gain.setTargetAtTime(volGain(),AU.ctx.currentTime,.03)}
(()=>{const g=$('.vgraph');let d=false;const set=e=>{const r=g.getBoundingClientRect();P.volume=Math.round(Math.min(100,Math.max(0,(r.bottom-4*SC-e.clientY)/(r.height-8*SC)*100)));renderVol()};
  g.addEventListener('pointerdown',e=>{d=true;g.setPointerCapture(e.pointerId);set(e)});g.addEventListener('pointermove',e=>{if(d)set(e)});g.addEventListener('pointerup',()=>{d=false;persist()})})();

/* ---------- Noise control (card dial + sheet) ---------- */
function renderDial(){
  const svg=$('#dial'),N=24,cx=116.5,cy=126,r1=86,r2=101,on=P.noise.mode!=='off',auto=P.noise.mode==='adaptive',lv=auto?60:P.noise.level;
  const act=Math.round(lv/100*N);let s='<defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF5C24"/><stop offset="1" stop-color="#922500"/></linearGradient></defs>';
  for(let i=0;i<=N;i++){const a=Math.PI-(i/N)*Math.PI,cs=Math.cos(a),sn=Math.sin(a);
    const lit=on&&i<act;const isA=on&&i===act;const ro=isA?r2+5:r2,ri=isA?r1-12:r1;
    s+=`<line x1="${(cx+cs*ri).toFixed(1)}" y1="${(cy-sn*ri).toFixed(1)}" x2="${(cx+cs*ro).toFixed(1)}" y2="${(cy-sn*ro).toFixed(1)}" stroke="${lit||isA?'url(#tg)':'#8A8684'}" stroke-width="${isA?5:2}" stroke-linecap="round"/>`}
  svg.innerHTML=s;$('#dial-num').textContent=!on?'Off':auto?'Auto':lv+'%'}
function renderNoise(){
  const m=MODES.find(x=>x[0]===P.noise.mode)||MODES[0];
  $('#noise-mode').textContent=m[1];$('#set-noise-mode').textContent=m[1];renderDial();renderSetupModes();
  const box=$('#nmodes');box.innerHTML='';for(const [k,l,d] of MODES){const b=document.createElement('button');b.type='button';b.className='nmode'+(P.noise.mode===k?' on':'');b.innerHTML=`<div><b>${l}</b><small>${d}</small></div><img src="assets/icons/radio-${P.noise.mode===k?'on':'off'}.svg" alt="">`;b.onclick=()=>{P.noise.mode=k;persist();renderNoise()};box.appendChild(b)}
  const manual=P.noise.mode==='anc'||P.noise.mode==='transparency';
  $('.nlevel').classList.toggle('off',!manual);$('#nlevel-t').textContent=manual?`Level · ${P.noise.level}%`:P.noise.mode==='adaptive'?'Level · Auto':'Level · Off';
  $('#nlevel b').style.width=`calc(${manual?P.noise.level:P.noise.mode==='adaptive'?60:0}% - 4px)`}
(()=>{const t=$('#nlevel');let d=false;const set=e=>{const r=t.getBoundingClientRect();P.noise.level=Math.round(Math.min(100,Math.max(0,(e.clientX-r.left)/r.width*100)));renderNoise()};
  t.addEventListener('pointerdown',e=>{d=true;t.setPointerCapture(e.pointerId);set(e)});t.addEventListener('pointermove',e=>{if(d)set(e)});t.addEventListener('pointerup',()=>{d=false;persist()})})();

/* ---------- Sheets (one component, dim per sheet; spec-ruchu §2) ---------- */
function openSheet(id){closeSheets(true);const sh=$('#'+id);sh.classList.add('open');sh.style.transform='';if(sh.dataset.dim==='1')$('#dim').classList.add('on')}
function closeSheets(instant){$$('.sheet.open').forEach(sh=>{if(instant){sh.style.transition='none';sh.classList.remove('open');sh.offsetHeight;sh.style.transition=''}else sh.classList.remove('open');sh.style.transform=''});$('#dim').classList.remove('on')}
$('#dim').onclick=()=>closeSheets();
$$('[data-close]').forEach(b=>b.onclick=()=>closeSheets());
$$('.sheet .grab').forEach(g=>{const sh=g.parentElement;let y0=null;
  g.addEventListener('pointerdown',e=>{y0=e.clientY;g.setPointerCapture(e.pointerId);sh.classList.add('drag')});
  g.addEventListener('pointermove',e=>{if(y0==null)return;sh.style.transform=`translateY(${Math.max(0,(e.clientY-y0)/SC)}px)`});
  g.addEventListener('pointerup',e=>{if(y0==null)return;const dy=(e.clientY-y0)/SC;y0=null;sh.classList.remove('drag');sh.style.transform='';if(dy>80)closeSheets()})});
$('#noise-open').onclick=()=>openSheet('sh-noise');
$('#gbtn').onclick=()=>openSheet('sh-eq');
$('#advbtn').onclick=()=>openSheet('sh-eq');

/* ---------- Sound view (Wave Lab logic) ---------- */
window.onWaveState=()=>updatePhone();
function updatePhone(){
  const pill=$('#pill');
  const lab={listening:'Listening…',thinking:'Thinking…',changing:'Tuning your sound…'}[W.state];
  pill.textContent=lab||'';pill.classList.toggle('show',!!lab);
  $('#sent').textContent=W.state==='listening'?'I’m listening. Describe the sound you want.':W.sentence;
  $('#gname').textContent=PAL[S.palette].name;
  {const c=PAL[S.palette].c;$('#gdot').style.background=`linear-gradient(180deg,${c[1]},${c[0]})`;}
  $('#v-sound').classList.toggle('busy',W.state!=='idle');
  renderGenreChips();
  const pcs=$('#pchips');pcs.innerHTML='';
  const items=W.hist.length?[['A bit more','more'],['Less','less'],['Undo','undo'],['Try something else','else']]:[['More bass','more bass'],['Brighter','brighter'],['Clearer vocals','clear vocals']];
  for(const [l,a] of items){const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=l;b.onclick=()=>refine(a);pcs.appendChild(b)}
  if(W.state==='idle')persist();
}
function busyBlock(){if(APP.offline){W.sentence='Can’t reach your buds. Check they’re connected.';updatePhone();return true}return false}
function ask(q,fromMic){
  if(busyBlock())return;
  if(!fromMic)W.viaMic=false;
  const inp=$('#q');
  if(fromMic)inp.value=q;
  setState('thinking');clearTimeout(W.timer);
  W.timer=setTimeout(()=>{if(fromMic)inp.value='';const r=parse(q);if(r)changeTo(r[0],r[1]);else{W.sentence='I didn’t catch that. Try “warmer” or “more bass”.';setState('idle')}},1100);
}
function refine(a){
  if(busyBlock())return;
  if(a==='more'){if(W.eq.some(v=>Math.abs(v)>=.99)){W.sentence='That’s as far as it goes. Try something else?';updatePhone();return}changeTo(W.eq.map(v=>v*1.35),'Pushed it a little further.');return}
  if(a==='less'){changeTo(W.eq.map(v=>v*.6),'Dialled it back a touch.');return}
  if(a==='undo'){if(!W.hist.length)return;const prev=W.hist.pop();W.from=W.eq.slice();W.to=prev;W.sentence='Back to how it was.';setState('changing');return}
  if(a==='else'){ask(DEMO[Math.floor(Math.random()*DEMO.length)]);return}
  ask(a);
}
$('#ask').addEventListener('submit',e=>{e.preventDefault();const inp=$('#q');const q=inp.value.trim();if(q){inp.value='';inp.blur();ask(q)}});

/* mic: Web Speech API; without support → typing only */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,silT=null,heard='';
function micEnd(){clearTimeout(silT);silT=null;if(rec){const r=rec;rec=null;try{r.abort()}catch(e){}}}
function silence(){micEnd();W.viaMic=false;W.sentence='Still here. Say it, or type it below.';setState('idle')}
function blocked(){micEnd();APP.micBlocked=true;W.viaMic=false;W.sentence='I can’t hear you. Allow the microphone, or type instead.';setState('idle');renderMic()}
function renderMic(){$('#v-sound').classList.toggle('micoff',APP.micBlocked||APP.offline||!SR)}
function listen(){
  clearTimeout(W.timer);
  if(busyBlock())return;
  if(W.state==='listening'){const q=heard.trim();micEnd();if(q)ask(q,true);else silence();return}
  if(!SR){$('#q').focus();return}
  W.viaMic=true;heard='';$('#q').value='';
  try{rec=new SR();rec.lang='en-US';rec.interimResults=true;rec.continuous=false;rec.maxAlternatives=1}catch(e){rec=null;$('#q').focus();return}
  const me=rec;
  rec.onresult=ev=>{if(rec!==me)return;let s='',fin=false;for(let i=0;i<ev.results.length;i++){s+=ev.results[i][0].transcript;if(ev.results[i].isFinal)fin=true}heard=s;clearTimeout(silT);silT=setTimeout(()=>{if(rec===me){const q=heard.trim();micEnd();q?ask(q,true):silence()}},fin?50:1600)};
  rec.onerror=ev=>{if(rec!==me)return;if(ev.error==='not-allowed'||ev.error==='service-not-allowed'||ev.error==='audio-capture')blocked();else if(ev.error==='no-speech')silence();else if(ev.error!=='aborted'){micEnd();W.viaMic=false;setState('idle')}};
  rec.onend=()=>{if(rec!==me)return;const q=heard.trim();micEnd();q?ask(q,true):silence()};
  try{rec.start();APP.micBlocked=false;renderMic();setState('listening');silT=setTimeout(()=>{if(rec===me&&!heard.trim())silence()},5000)}catch(e){blocked()}
}
$('#micb').addEventListener('click',listen);

/* ---------- Advanced EQ sheet (1:1 Wave Lab) ---------- */
function setGenre(k,quiet){if(k===S.palette&&!genreDirty())return;if(k!==S.palette){W.prevPal=colorsNow();W.palT=NOW;S.palette=k;save()}W.viaMic=false;changeTo(GENRE_EQ[k],GENRE_SENT[k]);if(quiet)W.hist=[]}
function genreDirty(){const p=GENRE_EQ[S.palette];return W.eq.some((v,i)=>Math.abs(v-p[i])>.02)}
function renderGenreChips(){const box=$('#gchips');box.innerHTML='';
  for(const k of GENRE_ORDER){const p=PAL[k];const on=k===S.palette;const b=document.createElement('button');b.type='button';b.className='chip g'+(on?' on':'');
    b.style.borderColor=on?rgb(hex(p.c[1]),.8):'';b.innerHTML=`<i class="dot" style="background:${gdot(k)}"></i>${p.name}`;b.onclick=()=>{if(!busyBlock())setGenre(k)};box.appendChild(b)}}
const fills=[];
BANDS.forEach((lab,i)=>{const d=document.createElement('div');d.className='band';const t=document.createElement('div');t.className='track';const f=document.createElement('b');t.appendChild(f);fills.push(f);const sp=document.createElement('span');sp.textContent=lab;d.appendChild(t);d.appendChild(sp);$('#bands').appendChild(d);
  let drag=false;const setFrom=e=>{const r=t.getBoundingClientRect();const v=1-2*Math.min(1,Math.max(0,(e.clientY-r.top)/r.height));if(W.state==='changing')W.state='idle';W.eq[i]=v;W.to=W.eq.slice()};
  t.addEventListener('pointerdown',e=>{if(APP.offline)return;drag=true;t.setPointerCapture(e.pointerId);W.hist.push(W.eq.slice());setFrom(e)});
  t.addEventListener('pointermove',e=>{if(drag)setFrom(e)});
  t.addEventListener('pointerup',()=>{if(!drag)return;drag=false;updatePhone()})});
$('#rst').onclick=()=>{if(genreDirty()&&!busyBlock()){W.viaMic=false;changeTo(GENRE_EQ[S.palette],'Back to how it was.')}};
function renderBands(){const H0=fills[0].parentElement.clientHeight-4;for(let i=0;i<5;i++){const v=Math.max(-1,Math.min(1,W.eq[i]));fills[i].style.height=(4+(v+1)/2*(H0-4))+'px'}$('#rst').disabled=!genreDirty()}

/* ---------- Wave Lab screen (1:1) ---------- */
let WLT='shape',WLtw=null;
function wlApply(p){const from={},to={};for(const k of WLK){if(typeof p[k]==='number'){from[k]=S[k];to[k]=p[k]}}
  if(p.colour!==S.colour){W.prevPal=colorsNow();W.palT=NOW;S.colour=p.colour}S.mode=p.mode;
  const t0=performance.now();cancelAnimationFrame(WLtw);
  const step=()=>{const k=Math.min(1,(performance.now()-t0)/400),e=1-Math.pow(1-k,3);
    for(const n in to){S[n]=from[n]+(to[n]-from[n])*e;if(n==='lines')S[n]=Math.round(S[n])}
    wlSync();if(k<1)WLtw=requestAnimationFrame(step);else{save();wlRender()}};step()}
function wlBar(k,label){const w=document.createElement('div');const l=document.createElement('span');l.className='wll';l.textContent=label;
  const t=document.createElement('div');t.className='wlbar';t.dataset.k=k;const f=document.createElement('b');t.appendChild(f);
  const set=e=>{const r=t.getBoundingClientRect(),q=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),R=WLR[k];let v=R[0]+q*(R[1]-R[0]);v=Math.round(v/R[2])*R[2];S[k]=+v.toFixed(3);wlSync()};
  let d=false;t.addEventListener('pointerdown',e=>{d=true;t.setPointerCapture(e.pointerId);set(e)});t.addEventListener('pointermove',e=>{if(d)set(e)});
  t.addEventListener('pointerup',()=>{d=false;save()});w.appendChild(l);w.appendChild(t);return w}
function wlChip(label,on,fn){const b=document.createElement('button');b.type='button';b.className='chip'+(on?' on':'');b.textContent=label;b.onclick=fn;return b}
function wlRender(){for(const k in WLR)S[k]=clampR(k,S[k]);
  const pane=$('#wlpane');pane.innerHTML='';
  if(WLT==='shape'){const w=document.createElement('div');const l=document.createElement('span');l.className='wll';l.textContent='Style';w.appendChild(l);
    const row=document.createElement('div');row.className='wlrow';
    for(const [m,n] of [['depth','Terrain'],['across','Lines'],['grid','Grid']])row.appendChild(wlChip(n,S.mode===m,()=>{S.mode=m;save();wlRender()}));
    w.appendChild(row);pane.appendChild(w);pane.appendChild(wlBar('lines','Density'));pane.appendChild(wlBar('amp','Height'));pane.appendChild(wlBar('depth','Depth'))}
  if(WLT==='light'){const w=document.createElement('div');const l=document.createElement('span');l.className='wll';l.textContent='Colour';w.appendChild(l);
    const row=document.createElement('div');row.className='wlrow';
    row.appendChild(wlChip('Auto',S.colour==='auto',()=>{if(S.colour!=='auto'){W.prevPal=colorsNow();W.palT=NOW;S.colour='auto';save();wlRender()}}));
    for(const k of ['unda','electronic','rock','hiphop','jazz','classical','pop','chill']){const c=PAL[k].c;const b=document.createElement('button');b.type='button';b.className='sw'+(S.colour===k?' on':'');b.title=PAL[k].name;b.setAttribute('aria-label',PAL[k].name);
      b.style.background=`linear-gradient(135deg,${c[2]},${c[1]} 55%,${c[0]})`;b.onclick=()=>{if(S.colour!==k){W.prevPal=colorsNow();W.palT=NOW;S.colour=k;save();wlRender()}};row.appendChild(b)}
    w.appendChild(row);pane.appendChild(w);pane.appendChild(wlBar('glow','Glow'));pane.appendChild(wlBar('width','Line weight'))}
  if(WLT==='motion'){pane.appendChild(wlBar('speed','Speed'));pane.appendChild(wlBar('organic','Flow'));
    const m=document.createElement('div');m.className='wlmo';m.innerHTML='<div><span class="wll" style="margin:0">Motion off</span><small>Follows your system’s reduced-motion setting.</small></div>';
    const tg=document.createElement('button');tg.type='button';tg.className='tg'+((S.motionOff||RM)?' on':'');tg.setAttribute('aria-label','Motion off');tg.innerHTML='<i></i>';
    tg.onclick=()=>{S.motionOff=!S.motionOff;save();wlRender()};m.appendChild(tg);pane.appendChild(m)}
  const pre=$('#wlpre');pre.innerHTML='';
  for(const k in PRESETS)pre.appendChild(wlChip(PRESETS[k].name,wlMatch(PRESETS[k]),()=>wlApply(PRESETS[k])));
  $$('#wltabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===WLT));wlSync()}
function wlSync(){$$('#wlpane .wlbar').forEach(t=>{const k=t.dataset.k,R=WLR[k];const q=(clampR(k,S[k])-R[0])/(R[1]-R[0]);t.firstChild.style.width=`calc(${(q*100).toFixed(1)}% - 4px)`});
  $$('#wlpre .chip').forEach((b,i)=>b.classList.toggle('on',wlMatch(Object.values(PRESETS)[i])));
  $('#wlrst').disabled=wlMatch(PRESETS.classic)&&!S.motionOff}
$$('#wltabs button').forEach(b=>b.onclick=()=>{if(WLT===b.dataset.t)return;const p=$('#wlpane');p.style.opacity=0;setTimeout(()=>{WLT=b.dataset.t;wlRender();p.style.opacity=1},120)});
$('#wlrst').onclick=()=>{S.motionOff=false;wlApply(PRESETS.classic)};

/* ---------- navigation inside Home ---------- */
const stack=[];
function push(id){stack.push(APP.screen);show(id,1)}
function pop(){const id=stack.pop()||'s-home';save();show(id,-1);if(id==='s-home')setView(APP.view,true)}
$$('[data-back]').forEach(b=>b.onclick=pop);
$('#wl-open').onclick=()=>push('s-wavelab');
$('#set-open').onclick=()=>push('s-settings');
$('#wl-set').onclick=()=>push('s-settings');
$('#set-wl').onclick=()=>push('s-wavelab');
$('#set-noise').onclick=()=>openSheet('sh-noise');
$('#set-reset').onclick=()=>{const p=GENRE_EQ[S.palette];W.hist=[];W.from=W.eq.slice();W.to=p.slice();W.sentence=GENRE_SENT[S.palette];setState('changing');toast('Back to your genre’s default EQ.')};
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2200)}

/* ---------- connection states (debug / demo) ---------- */
function setDisconnected(on){APP.disconnected=on;$('#s-home').classList.toggle('disc-on',on);$('#sdot').classList.toggle('off',on||APP.offline);$('#set-conn').textContent=on?'Not connected · Firmware 1.0.2':'Connected · Firmware 1.0.2'}
function setOffline(on){APP.offline=on;$('#s-home').classList.toggle('offline',on);stage.classList.toggle('offline',on);$('#sdot').classList.toggle('off',on||APP.disconnected);if(on){micEnd();clearTimeout(W.timer);W.state='idle';W.sentence='Can’t reach your buds. Check they’re connected.'}else if(W.sentence.startsWith('Can’t reach')){W.sentence='Here’s your sound. Tell me how it should feel.'}renderMic();updatePhone()}

/* ---------- Add to Home Screen hint (browser only, first open) ---------- */
(()=>{if(STANDALONE||DEBUG)return;let seen=false;try{seen=!!localStorage.getItem('unda-a2hs')}catch(e){}if(seen)return;
  const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  $('#a2hs-how').textContent=ios?'Tap Share, then “Add to Home Screen”.':'Open the browser menu, then “Add to Home screen”.';
  $('#a2hs').hidden=false;const close=()=>{$('#a2hs').hidden=true;try{localStorage.setItem('unda-a2hs','1')}catch(e){}};
  $('#a2hs-x').onclick=close;setTimeout(close,12000)})();

/* ---------- debug panel (?debug=1) ---------- */
if(DEBUG){const d=$('#debug');d.hidden=false;if(innerWidth<600)d.classList.add('mini');
  const B=(l,f,isOn)=>{const b=document.createElement('button');b.type='button';b.textContent=l;b.onclick=()=>{f();sync()};b._on=isOn;return b};
  const groups=[
    ['Go to',[['Welcome',()=>show('s-welcome',1)],['Pairing',()=>{show('s-pair',1);fillStep('s-pair')}],['Quick setup',()=>{show('s-setup',1);fillStep('s-setup')}],['Your taste',()=>{show('s-taste',1);fillStep('s-taste')}],['Home · Buds',()=>{show('s-home',1);setView('buds')}],['Home · Sound',()=>{show('s-home',1);setView('sound')}],['Settings',()=>push('s-settings')],['Wave Lab',()=>push('s-wavelab')]]],
    ['Pairing',[['Not found',()=>{show('s-pair',1);pairStart('notfound')}],['Bluetooth off',()=>{show('s-pair',1);pairStart('btoff')}],['Restart',()=>{show('s-pair',1);pairStart()}]]],
    ['Buds',[['Disconnected',()=>setDisconnected(!APP.disconnected),()=>APP.disconnected],['Noise panel',()=>{show('s-home',1);setView('buds');openSheet('sh-noise')}]]],
    ['Sound',[['Listening',()=>{show('s-home',1);setView('sound');clearTimeout(W.timer);W.viaMic=true;$('#q').value='';setState('listening')}],['Thinking',()=>{show('s-home',1);setView('sound');W.viaMic=true;$('#q').value='warmer and punchy';setState('thinking')}],['Tuning',()=>{show('s-home',1);setView('sound');W.viaMic=true;changeTo(GENRE_EQ.hiphop,'Added depth to the low end. Vocals stay clear.')}],['Not understood',()=>{show('s-home',1);setView('sound');W.sentence='I didn’t catch that. Try “warmer” or “more bass”.';setState('idle')}],['Mic blocked',()=>{show('s-home',1);setView('sound');blocked()}],['Silence',()=>{show('s-home',1);setView('sound');silence()}],['Offline',()=>{show('s-home',1);setView('sound');setOffline(!APP.offline)},()=>APP.offline],['Advanced EQ',()=>{show('s-home',1);setView('sound');openSheet('sh-eq')}]]],
    ['Data',[['Reset all',()=>{location.href=location.pathname+'?reset=1&debug=1'}]]]];
  const mn=document.createElement('button');mn.className='min';mn.textContent='–';mn.onclick=()=>d.classList.toggle('mini');d.appendChild(mn);
  const all=[];for(const [h,items] of groups){const t=document.createElement('h4');t.textContent=h;d.appendChild(t);for(const [l,f,on] of items){const b=B(l,f,on);all.push(b);d.appendChild(b)}}
  function sync(){all.forEach(b=>b._on&&b.classList.toggle('on',!!b._on()))}
}

/* ---------- main loop ---------- */
function loop(ms){
  NOW=ms/1000;update(NOW);
  if(wavePos&&WAVE_POS[wavePos]){const h=WAVE_POS[wavePos][1];const c=fit(wave,393,h);drawWave(c,393,360,NOW)}
  if(APP.screen==='s-home'&&APP.view==='sound'){drawMic(fit($('#mc'),140,140),NOW)}
  if($('#sh-eq').classList.contains('open'))renderBands();
  audioEq();
  if(AU.el.duration)$('#p-fill').style.width=(AU.el.currentTime/AU.el.duration*100).toFixed(2)+'%';
  requestAnimationFrame(loop);
}

/* ---------- init ---------- */
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('dblclick',e=>e.preventDefault());
document.addEventListener('touchmove',e=>{if(!e.target.closest('.set-content,.pchips'))e.preventDefault()},{passive:false});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
AU.el.src=TRACKS[P.track].src;
renderPlayer();renderVol();renderNoise();renderPrefs();renderTaste();renderMic();updatePhone();setView('buds',true);
layout();
show(P.onboarded?'s-home':'s-welcome');
requestAnimationFrame(loop);
/* ---------- ?shot=<name>: jump to a state for comparison screenshots ---------- */
const SHOT=QS.get('shot');
if(SHOT){$('#debug').hidden=true;$('#a2hs').hidden=true;
  const sound=()=>{show('s-home');setView('sound',true)},buds=()=>{show('s-home');setView('buds',true)};
  const SH={welcome:()=>show('s-welcome'),pairing:()=>{show('s-pair');PR.timers.forEach(clearTimeout);PR.timers=[]},
    'pairing-connected':()=>{show('s-pair');PR.timers.forEach(clearTimeout);PR.timers=[];PR.openT=performance.now()-5000;pairSet('connected')},
    'pairing-notfound':()=>{show('s-pair');pairStart('notfound');PR.timers.forEach(clearTimeout);PR.timers=[];PR.openT=performance.now()-5000;pairSet('notfound')},
    setup:()=>show('s-setup'),
    taste:()=>{show('s-taste');['unda','jazz','electronic'].forEach(k=>tasteTap(k));setTimeout(()=>tasteTap('rock'),50)},
    buds, 'buds-noise':()=>{buds();P.noise.mode='anc';renderNoise();openSheet('sh-noise')}, 'buds-disconnected':()=>{buds();setDisconnected(true)},
    sound, 'sound-result':()=>{sound();ask('more bass')}, 'sound-listening':()=>{sound();W.viaMic=true;setState('listening')},
    'sound-eq':()=>{sound();openSheet('sh-eq')}, 'sound-offline':()=>{sound();setOffline(true)}, 'sound-micblocked':()=>{sound();blocked()},
    settings:()=>{buds();push('s-settings')}, wavelab:()=>{sound();push('s-wavelab')}};
  setTimeout(()=>SH[SHOT]&&SH[SHOT](),50);}
window.UNDA={APP,P,W,S,AU,show,setView,openSheet,setDisconnected,setOffline,pairStart};
})();
