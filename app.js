/* Unda · prototype app (ZL-002). Screens 1:1 from Figma, wave + Describe logic from wave.js (Wave Lab 1:1). */
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const QS=new URLSearchParams(location.search);
const KEY='unda-app';
const SW_V='unda-v12';
if(QS.has('reset')){try{localStorage.removeItem(KEY);localStorage.removeItem(WAVE_KEY);localStorage.removeItem('unda-a2hs');localStorage.removeItem('unda-log');localStorage.removeItem('unda-tester')}catch(e){}history.replaceState(null,'',location.pathname+(QS.has('debug')?'?debug=1':''));location.reload();return}
const DEBUG=QS.has('debug');

/* ---------- persisted app state ---------- */
const P=Object.assign({onboarded:false,genres:[],eq:null,noise:{mode:'adaptive',level:60},prefs:{touch:true,autopause:true},volume:46,track:0},(()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return{}}})());
function persist(){P.eq=W.eq.map(v=>+v.toFixed(3));try{localStorage.setItem(KEY,JSON.stringify(P))}catch(e){}}
if(P.eq&&P.eq.length===5)W.eq=P.eq.slice();
const APP={screen:null,view:'buds',disconnected:false,offline:false,micBlocked:false};

/* ---------- event log (always on, anonymous, localStorage; ZL-002 pt 13b) ---------- */
const LOGK='unda-log',SID=Date.now().toString(36);let LOGA=[];try{LOGA=JSON.parse(localStorage.getItem(LOGK)||'[]')}catch(e){LOGA=[]}
function logFlush(){try{localStorage.setItem(LOGK,JSON.stringify(LOGA))}catch(e){}}
function log(e,d){LOGA.push(Object.assign({t:Date.now(),s:SID,e},d||{}));if(LOGA.length>5000)LOGA.splice(0,LOGA.length-5000);clearTimeout(log.t);log.t=setTimeout(logFlush,400)}
addEventListener('pagehide',logFlush);document.addEventListener('visibilitychange',()=>{log(document.hidden?'app_hidden':'app_visible');if(document.hidden)logFlush()});
const r2=a=>a.map(v=>+(+v).toFixed(2));
function eqLog(method,before,after,extra){log('eq',Object.assign({method,before:r2(before),after:r2(after.map(v=>Math.max(-1,Math.min(1,v))))},extra||{}))}

/* ---------- stage scaling + safe areas ---------- */
const stage=$('#stage');
stage.addEventListener('scroll',()=>{if(stage.scrollTop||stage.scrollLeft){stage.scrollTop=0;stage.scrollLeft=0}});
const STANDALONE=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function safe(){const d=document.createElement('div');d.style.cssText='position:fixed;top:0;left:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';document.body.appendChild(d);const cs=getComputedStyle(d);const r=[parseFloat(cs.paddingTop)||0,parseFloat(cs.paddingBottom)||0];d.remove();return r}
/* Figma frames contain a fake status bar (0–55) and home indicator (34). They are not drawn here:
   their place is taken by the real safe areas. --dy/--db are computed in CSS from env() (always live,
   never a stale 0 read by script), divided by the stage scale --sc. Only the scale is computed in JS:
   fit the width, and also the height so the 763-px design zone + safe areas always fit (short phones). */
let SC=1;
/* ZL-002 pt 15: iOS standalone + black-translucent status bar – WebKit can report innerHeight / clientHeight /
   100% WITHOUT the status bar (e.g. 793 instead of 852). In standalone the stage height is the full screen height
   (max of every source incl. screen.height in portrait) and #frame is sized from JS, so nothing clips the stage. */
function screenH(){const sw=screen.width||0,sh=screen.height||0;const portrait=innerHeight>=innerWidth;return portrait?Math.max(sw,sh):Math.min(sw,sh)}
let layoutLogged=0;
function budsFit(){ // pt 15d: case pill 12 pt under Buds|Sound, L/R pills 20 pt above the player card; render scale from the space between
  if(stage.classList.contains('flat')){stage.style.setProperty('--bs',1);stage.style.removeProperty('--btop');return}
  requestAnimationFrame(()=>{const sr=stage.getBoundingClientRect(),y=v=>(v-sr.top)/SC;
    const seg=$('#seg').getBoundingClientRect(),pl=$('.player').getBoundingClientRect();if(!pl.height)return;
    const space=y(pl.top)-y(seg.bottom),pillH=30; // case-pill top → L/R-pill bottom = 227·s + 30 (Figma 227)
    let bs=1,gap=(space-(227+pillH))/2;if(gap<12){gap=12;bs=Math.max(.5,(space-24-pillH)/227)}
    const caseTop=y(seg.bottom)+gap;APP.budsGap=+gap.toFixed(1);
    stage.style.setProperty('--bs',bs.toFixed(4));stage.style.setProperty('--btop',caseTop.toFixed(1)+'px');APP.budsScale=+bs.toFixed(4)})}
function layout(){
  const vw=innerWidth,desk=vw>=600,vv=window.visualViewport?visualViewport.height:0;
  const vhBase=Math.max(innerHeight,document.documentElement.clientHeight);
  const vh=(STANDALONE&&!desk)?Math.max(vhBase,vv,screenH()):vhBase;
  document.body.classList.toggle('desk',desk);
  const fig=QS.has('fig'); // ?fig=1: Figma geometry (status bar + home indicator space), for comparison shots
  const fr=$('#frame');
  if(desk){SC=Math.min(1,(vh-40)/852);stage.style.height='852px';fr.style.height='';document.documentElement.style.minHeight=''}
  else{SC=vw/393;stage.style.height=(vh/SC)+'px';fr.style.height=vh+'px';document.documentElement.style.minHeight=vh+'px';document.body.style.minHeight=vh+'px'} // pt 9: always full width
  stage.style.transform=`scale(${SC})`;stage.style.setProperty('--sc',SC);stage.style.setProperty('--H',stage.style.height);
  stage.classList.toggle('flat',desk||fig);
  placeWave();budsFit();volTitle();
  if(layoutLogged<2&&typeof log==='function'){const [t,b]=safe();log('layout',{standalone:STANDALONE,innerHeight,clientHeight:document.documentElement.clientHeight,screenHeight:screen.height,screenWidth:screen.width,visualViewport:vv,safeTop:t,safeBottom:b,stageHeightPx:vh,stageHeightDesign:+(vh/SC).toFixed(1),scale:+SC.toFixed(4)});layoutLogged++}
}
addEventListener('resize',layout);addEventListener('orientationchange',()=>setTimeout(layout,250));addEventListener('load',layout);
if(window.visualViewport)visualViewport.addEventListener('resize',layout);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>layout());
setTimeout(layout,300);setTimeout(()=>{layoutLogged=1;layout()},1200);document.addEventListener('visibilitychange',()=>{if(!document.hidden)layout()});

/* ---------- wave canvas (one, shared) ---------- */
const wave=$('#wave');
const WAVE_POS={welcome:[330,300],taste:[120,229],sound:[162,252],wavelab:[148,229]};
let wavePos=null;
function placeWave(){const p=WAVE_POS[wavePos];if(!p){wave.style.opacity=0;return}
  wave.style.setProperty('--wt',p[0]+'px');wave.style.setProperty('--wh',p[1]+'px');wave.style.opacity=''}
function setWave(k){wavePos=k;placeWave()}
function fit(cv,w,h){const d=Math.min(2,(window.devicePixelRatio||1)*SC);if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);return c}

/* ---------- screens + transitions (spec-ruchu §2) ---------- */
const anim=(el,kf,ms,easing)=>el.animate(kf,{duration:ms,easing,fill:'none'});
const OUT='cubic-bezier(.33,1,.68,1)';
function show(id,dir){
  const next=$('#'+id),prev=APP.screen&&$('#'+APP.screen);
  if(prev===next)return;
  log('screen',{from:APP.screen,to:id});
  if(rec&&id!=='s-home'){micEnd('screen_change');W.viaMic=false;W.state='idle'}
  closeSheets(true);
  if(prev){prev.classList.remove('on');if(dir&&!RM)anim(prev,[{opacity:1,transform:'translateX(0)',visibility:'visible'},{opacity:0,transform:`translateX(${dir>0?-16:16}px)`,visibility:'visible'}],300,OUT)}
  next.classList.add('on');
  if(dir)anim(next,RM?[{opacity:0},{opacity:1}]:[{opacity:0,transform:`translateX(${dir>0?16:-16}px)`},{opacity:1,transform:'translateX(0)'}],300,OUT);
  APP.screen=id;
  const wk=next.dataset.wave||(id==='s-home'&&APP.view==='sound'?'sound':null);
  if(dir&&wk&&WAVE_POS[wk]){wave.style.transition='none';wave.style.opacity=0;setWave(wk);requestAnimationFrame(()=>{wave.style.transition='';placeWave()})}else setWave(wk);
  if(id==='s-pair')pairStart();else pairStop();
  if(id==='s-wavelab')wlRender();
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
function finishOnboarding(){log('onboarding_done',{genres:P.genres.slice(),noise:P.noise.mode,prefs:Object.assign({},P.prefs)});P.onboarded=true;persist();APP.view='sound';setView('buds',true);show('s-home',1)}

/* ---------- Pairing (spec-ruchu §1) ---------- */
const casecv=$('#casecv'),echo=$('#echo');
const FR=[];for(let i=1;i<=54;i++){const im=new Image();im.decoding='async';im.src=`assets/case-open/f${String(i).padStart(2,'0')}.webp`;FR.push(im)}
const PR={state:'idle',t0:0,frame:0,openT:null,raf:0,timers:[],ringOp:.35,ringCol:[255,92,36],pulse:null,err:null};
const R0=136.5,CX=196.5,CY=196.5;
function pairStop(){PR.timers.forEach(clearTimeout);PR.timers=[];cancelAnimationFrame(PR.raf);PR.raf=0}
function pairSet(st){
  log('pairing',{state:st});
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
function renderSetupModes(){const box=$('#setup-modes');box.innerHTML='';for(const [k,l] of MODES){const b=document.createElement('button');b.type='button';b.className='chip'+(P.noise.mode===k?' on':'');b.textContent=l;b.onclick=()=>setNoiseMode(k);box.appendChild(b)}}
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
  log('genre_tap',{genre:k,selected:P.genres.includes(k),count:P.genres.length});
  if(P.genres.includes(k)){P.genres=P.genres.filter(x=>x!==k);tasteLimit=false;const last=P.genres[P.genres.length-1]||'unda';if(last!==S.palette)setGenre(last,true)}
  else if(P.genres.length>=3){tasteLimit=true}
  else{P.genres.push(k);tasteLimit=false;setGenre(k,true)}
  persist();renderTaste()}

/* ---------- Home: view switch (Buds | Sound) ---------- */
function setView(v,instant){
  const old=APP.view;APP.view=v;if(v!=='sound'&&rec){micEnd('view_change');W.viaMic=false;setState('idle')}if(old!==v)log('view',{to:v});
  $('#seg').classList.toggle('snd',v==='sound');$$('#seg button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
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
  home.addEventListener('touchstart',e=>{if(e.target.closest('.vgraph,.pchips,.sheet,.track,input,.noise'))return;x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
  home.addEventListener('touchend',e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5){if(dx<0&&APP.view==='buds')setView('sound');if(dx>0&&APP.view==='sound')setView('buds')}},{passive:true})})();

/* ---------- Audio: 3 tracks + 5-band EQ (Web Audio) ---------- */
const TRACKS=[
  {t:'Funky Jazz Upbeat',a:'berrydeep',src:'assets/music/track1.mp3',cover:'linear-gradient(135deg,#f7d9a8 0%,#e09e3d 39%,#123d7a 71%)'},
  {t:'House Music',a:'iepmusic',src:'assets/music/track2.mp3',cover:'linear-gradient(135deg,#2ee6d6 0%,#7b2ff7 39%,#3a0ca3 71%)'},
  {t:'Nie pytaj',a:'u_y21m457ekh',src:'assets/music/track3.mp3',cover:'linear-gradient(135deg,#ffd0e8 0%,#ff4fa3 39%,#7a0b5a 71%)'}];
/* ZL-002 pt 13 (iOS): the AudioContext is created and resumed only inside the Play tap (a real user gesture;
   pointerdown is not one on iOS). The <audio> element starts playing on its own first, so music is heard even if
   the context stays suspended; the 5-band EQ is wired in (createMediaElementSource) only once the context is
   actually running. audioSession 'playback' is set at start-up, before any context exists (plays in silent mode). */
try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
const AU={ctx:null,el:new Audio(),src:null,f:[],g:null,pre:null,an:null,buf:null,playing:false,wanted:false};
AU.el.preload='metadata';AU.el.playsInline=true;AU.el.setAttribute('playsinline','');AU.el.setAttribute('webkit-playsinline','');
function audioCtx(){ // call only from a user gesture
  try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch(e){}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
  if(!AU.ctx){AU.ctx=new C();AU.ctx.onstatechange=()=>{log('audio_ctx',{state:AU.ctx.state});if(AU.ctx.state==='running')audioWire()}}
  if(AU.ctx.state!=='running'){const pr=AU.ctx.resume();if(pr&&pr.then)pr.then(audioWire,()=>{})}
  else audioWire();
  return AU.ctx;
}
function audioWire(){ // route <audio> through the EQ once the context runs (never into a suspended context)
  if(AU.src||!AU.ctx||AU.ctx.state!=='running')return;
  try{
    const src=AU.ctx.createMediaElementSource(AU.el);
    const spec=[['lowshelf',60],['peaking',250],['peaking',1000],['peaking',4000],['highshelf',12000]];
    let n=src;AU.pre=AU.ctx.createGain();n.connect(AU.pre);n=AU.pre;const f=[];
    for(const [type,fq] of spec){const b=AU.ctx.createBiquadFilter();b.type=type;b.frequency.value=fq;if(type==='peaking')b.Q.value=1.1;b.gain.value=0;n.connect(b);n=b;f.push(b)}
    AU.an=AU.ctx.createAnalyser();AU.an.fftSize=2048;AU.an.smoothingTimeConstant=0;AU.buf=new Uint8Array(AU.an.frequencyBinCount);n.connect(AU.an);n=AU.an; // pt 16
    AU.g=AU.ctx.createGain();AU.g.gain.value=volGain();n.connect(AU.g);AU.g.connect(AU.ctx.destination);
    AU.f=f;AU.src=src;lastDb=[];AU.el.volume=1;log('audio_eq_on',{ctx:AU.ctx.state});
  }catch(e){log('audio_eq_error',{name:e.name,msg:String(e.message||'').slice(0,120)})}
}
const volGain=()=>Math.pow(P.volume/100,1.6);
/* pt 21 – music mode, 1:1 from Wave Lab musLevel() (spectrum history + M.mix). Source: the app's <audio> through the
   EQ and the analyser. Off (M.mix smoothly → 0): paused, React to music off, Motion off, reduced motion, no EQ graph. */
function musLevel(dt){
  const live=S.react&&!S.motionOff&&!RM&&AU.an&&!AU.el.paused;
  if(live){AU.an.getByteFrequencyData(AU.buf);const hz=AU.ctx.sampleRate/AU.an.fftSize,n=AU.buf.length;let mx=0;const raw=new Float32Array(SB);
    for(let i=0;i<SB;i++){const f0=40*Math.pow(300,i/SB),f1=40*Math.pow(300,(i+1)/SB);const a=Math.max(1,Math.floor(f0/hz)),b=Math.min(n-1,Math.max(a,Math.ceil(f1/hz)));let v=0;for(let k=a;k<=b;k++)v=Math.max(v,AU.buf[k]);v/=255;
      SPEC.avg[i]+=(v-SPEC.avg[i])*(1-Math.exp(-dt/1.5));raw[i]=Math.max(0,v-SPEC.avg[i]*.82);if(raw[i]>mx)mx=raw[i]}
    SPEC.peak=Math.max(mx,SPEC.peak-dt*.05,.06);
    const sm=new Float32Array(SB);for(let i=0;i<SB;i++){let w=0,acc=0;for(let k=-4;k<=4;k++){const j=Math.max(0,Math.min(SB-1,i+k)),g=Math.exp(-k*k/8);acc+=raw[j]*g;w+=g}sm[i]=acc/w}
    for(let i=0;i<SB;i++){const v=sm[i]/SPEC.peak*1.6;const t=Math.min(1.2,v);
      SPEC.cur[i]+=(t-SPEC.cur[i])*(1-Math.exp(-dt/(t>SPEC.cur[i]?.04:.18)))}}
  else for(let i=0;i<SB;i++)SPEC.cur[i]*=Math.exp(-dt/.25);
  const HL=Math.max(8,Math.round(SPEC_MEM*30));SPEC.acc+=dt;
  while(SPEC.acc>=1/30){SPEC.acc-=1/30;SPEC.hist.unshift(SPEC.cur.slice());}
  if(SPEC.hist.length>HL)SPEC.hist.length=HL;
  const target=live?1:0;M.mix+=(target-M.mix)*(1-Math.exp(-dt/.6));
}
let lastDb=[];
function audioEq(){if(!AU.src||!AU.f.length)return;const t=AU.ctx.currentTime;let mx=0;
  for(let i=0;i<5;i++){const db=Math.max(-1,Math.min(1,W.eq[i]))*9;mx=Math.max(mx,db);if(Math.abs((lastDb[i]??99)-db)>.05){AU.f[i].gain.setTargetAtTime(db,t,.03);lastDb[i]=db}}
  const pre=Math.pow(10,-Math.max(0,mx)*.5/20);if(Math.abs(AU.pre.gain.value-pre)>.005)AU.pre.gain.setTargetAtTime(pre,t,.05)}
function loadTrack(i,play){SPEC.avg.fill(0);P.track=(i+3)%3;persist();const tr=TRACKS[P.track];AU.el.src=tr.src;renderPlayer();if(play)playAudio()}
function playAudio(){ // synchronous start (keeps the gesture); result is logged
  AU.wanted=true;audioCtx();
  if(!AU.src)AU.el.volume=volGain(); // without the EQ graph (no effect on iOS, which ignores element volume)
  log('audio_play_attempt',{track:P.track+1,ctx:AU.ctx?AU.ctx.state:'none',session:navigator.audioSession?navigator.audioSession.type:'n/a'});
  let pr;try{pr=AU.el.play()}catch(e){pr=Promise.reject(e)}
  return Promise.resolve(pr).then(()=>{AU.playing=true;renderPlayer();log('audio_play_ok',{track:P.track+1,ctx:AU.ctx?AU.ctx.state:'none',eq:!!AU.src})},
    e=>{AU.playing=false;renderPlayer();log('audio_play_error',{name:e&&e.name,msg:String(e&&e.message||'').slice(0,120),ctx:AU.ctx?AU.ctx.state:'none'})});
}
function pauseAudio(){AU.wanted=false;AU.el.pause();AU.playing=false;renderPlayer()}
AU.el.addEventListener('ended',()=>loadTrack(P.track+1,true));
AU.el.addEventListener('pause',()=>{AU.playing=false;renderPlayer()});
AU.el.addEventListener('play',()=>{AU.playing=true;renderPlayer()});
AU.el.addEventListener('error',()=>{const er=AU.el.error;log('audio_media_error',{code:er&&er.code,track:P.track+1})});
function renderPlayer(){const tr=TRACKS[P.track];$('#p-title').textContent=tr.t;$('#p-artist').textContent=tr.a;$('#p-count').textContent=`${P.track+1} / 3`;$('#p-cover').style.background=tr.cover;
  $('#p-play-ic').src=AU.playing?'assets/icons/pause-c.svg':'assets/icons/play-solo-c.svg';$('#p-play').setAttribute('aria-label',AU.playing?'Pause':'Play');
  // pt 28: mini player shares the same state
  $('#m-title').textContent=tr.t;$('#m-artist').textContent=tr.a;$('#m-cover').style.background=tr.cover;
  $('#m-play-ic').src=AU.playing?'assets/icons/pause-c.svg':'assets/icons/play-solo-c.svg';$('#m-play').setAttribute('aria-label',AU.playing?'Pause':'Play');
  if(AU.playing&&!APP.miniOn){APP.miniOn=true;$('#mini').classList.add('on');$('#mini').setAttribute('aria-hidden','false')}}
$('#m-play').onclick=()=>{log(AU.playing?'mini_pause':'mini_play',{track:P.track+1});AU.playing?pauseAudio():playAudio()};
$('#m-next').onclick=()=>{log('mini_next',{from:P.track+1});loadTrack(P.track+1,AU.playing||AU.wanted)};
$('#mini-open').onclick=()=>{log('mini_open_buds',{track:P.track+1});setView('buds')};
$('#p-play').onclick=()=>{log(AU.playing?'pause':'play',{track:P.track+1});AU.playing?pauseAudio():playAudio()};
$('#p-next').onclick=()=>{log('next',{from:P.track+1});loadTrack(P.track+1,AU.playing||AU.wanted)};
$('#p-prev').onclick=()=>{log('prev',{from:P.track+1});if(AU.el.currentTime>3){AU.el.currentTime=0;return}loadTrack(P.track-1,AU.playing||AU.wanted)};
$('#p-bar').addEventListener('pointerdown',e=>{if(!AU.el.duration)return;const r=e.currentTarget.getBoundingClientRect();AU.el.currentTime=AU.el.duration*Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))});
// ZL-002 pt 10: no autoplay – music starts only from Play. A later tap (click = real gesture on iOS) revives a
// context that iOS suspended/interrupted (calls, Siri, the mic), but never starts music by itself.
addEventListener('click',()=>{if(AU.ctx&&AU.ctx.state!=='running'&&(AU.playing||AU.wanted))audioCtx()},{capture:true});

/* ---------- Volume card ---------- */
function renderVol(){const H=$('.vgraph').clientHeight-8||217;const h=Math.round(24+P.volume/100*(H-24));$('#vol-fill').style.height=h+'px';volTitle();$('#vol-num').textContent=Math.round(P.volume);$('#vol').setAttribute('aria-valuenow',Math.round(P.volume));if(AU.g)AU.g.gain.setTargetAtTime(volGain(),AU.ctx.currentTime,.03);else AU.el.volume=volGain()}
(()=>{const g=$('.vgraph');let d=false,v0=0;const set=e=>{const r=g.getBoundingClientRect();const pad=4*SC,min=24*SC;P.volume=Math.round(Math.min(100,Math.max(0,(r.bottom-pad-min-e.clientY+min*.5)/(r.height-2*pad-min)*100)));renderVol()};
  g.addEventListener('pointerdown',e=>{d=true;v0=P.volume;g.setPointerCapture(e.pointerId);set(e)});g.addEventListener('pointermove',e=>{if(d)set(e)});g.addEventListener('pointerup',()=>{d=false;persist();log('volume',{from:v0,to:P.volume})})})();

function volTitle(){ // pt 25: title turns --primary when the fill covers ≥ 90 % of the text height (layout box of the text)
  const t=$('#vol .ctitle'),f=$('#vol-fill');const tr=t.getBoundingClientRect(),fr=f.getBoundingClientRect();if(!tr.height)return;
  const cov=Math.max(0,Math.min(tr.bottom,fr.bottom)-Math.max(tr.top,fr.top))/tr.height;$('#vol').classList.toggle('on-fill',cov>=.9)}

/* ---------- Noise control (card dial + sheet) ----------
   Modes: adaptive (Auto) · anc · transparency · off · manual. Dragging the dial (card) or the level bar (sheet) = Manual. */
const MODE_LABEL={adaptive:'Adaptive',anc:'Noise cancelling',transparency:'Transparency',off:'Off',manual:'Manual'};
function noiseLevel(){return P.noise.mode==='adaptive'?60:P.noise.mode==='off'?0:P.noise.level}
function renderDial(){
  const svg=$('#dial'),N=24,cx=116.5,cy=126,r1=86,r2=101,on=P.noise.mode!=='off',auto=P.noise.mode==='adaptive',lv=noiseLevel();
  const act=Math.round(lv/100*N);let s='';
  // gradients in user space along each tick: an objectBoundingBox gradient on a vertical/horizontal line has a
  // zero-size box and is not painted at all (that was the "missing tooth" at the top of the arc)
  let defs='';
  const ln=(i,ri,ro,lit,w,id)=>{const a=Math.PI-(i/N)*Math.PI,cs=Math.cos(a),sn=Math.sin(a);const x1=(cx+cs*ro).toFixed(2),y1=(cy-sn*ro).toFixed(2),x2=(cx+cs*ri).toFixed(2),y2=(cy-sn*ri).toFixed(2);
    if(lit)defs+=`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="#FF5C24"/><stop offset="1" stop-color="#922500"/></linearGradient>`;
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${lit?`url(#${id})`:'#8A8684'}" stroke-width="${w}" stroke-linecap="round"/>`};
  // pt 14: every tick always drawn (even spacing on the whole arc); ticks up to the level orange, the rest grey;
  // the needle snaps to the tick nearest the level and is drawn on top of it
  let body='';for(let i=0;i<=N;i++)body+=ln(i,r1,r2,on&&i<=act,2,'dt'+i);
  if(on)body+=ln(act,r1-12,r2+5,true,5,'dn');
  s=`<defs>${defs}</defs>`+body;
  svg.innerHTML=s;$('#dial-num').textContent=!on?'Off':auto?'Auto':lv+'%'}
function renderNoise(){
  const lab=MODE_LABEL[P.noise.mode]||'Adaptive';
  $('#noise-mode').textContent=lab;$('#set-noise-mode').textContent=lab;renderDial();renderSetupModes();
  const box=$('#nmodes');box.innerHTML='';for(const [k,l,d] of MODES){const b=document.createElement('button');b.type='button';b.className='nmode'+(P.noise.mode===k?' on':'');b.innerHTML=`<div><b>${l}</b><small>${d}</small></div><img src="assets/icons/radio-${P.noise.mode===k?'on':'off'}.svg" alt="">`;b.onclick=()=>setNoiseMode(k);box.appendChild(b)}
  const m=P.noise.mode;$('.nlevel').classList.remove('off');
  $('#nlevel-t').textContent=m==='adaptive'?'Level · Auto':m==='off'?'Level · Off':`Level · ${P.noise.level}%`;
  $('#nlevel b').style.width=`calc(${noiseLevel()}% - 4px)`}
function setNoiseMode(k){const from=P.noise.mode;P.noise.mode=k;persist();renderNoise();if(from!==k)log('noise_mode',{from,to:k})}
function setNoiseLevel(v){if(P.noise.mode!=='manual'&&P.noise.mode!=='anc'&&P.noise.mode!=='transparency')P.noise.mode='manual';else if(P.noise.mode!=='manual')P.noise.mode='manual';P.noise.level=Math.round(Math.min(100,Math.max(0,v)));renderNoise()}
(()=>{const t=$('#nlevel');let d=false,f=null;const set=e=>{const r=t.getBoundingClientRect();setNoiseLevel((e.clientX-r.left)/r.width*100)};
  t.addEventListener('pointerdown',e=>{d=true;f={mode:P.noise.mode,level:noiseLevel()};t.setPointerCapture(e.pointerId);set(e)});t.addEventListener('pointermove',e=>{if(d)set(e)});t.addEventListener('pointerup',()=>{if(!d)return;d=false;persist();log('noise_level',{via:'sheet',from:f,to:P.noise.level})})})();
/* dial on the card: drag along the arc (or sideways) sets the level; a tap still opens the sheet */
(()=>{const card=$('#noise-open'),svg=$('#dial');let st=null,dragged=false,f=null;
  const lvAt=e=>{const r=svg.getBoundingClientRect(),k=r.width/233;const cx=r.left+116.5*k,cy=r.top+126*k;const dx=e.clientX-cx,dy=cy-e.clientY;let a=Math.atan2(Math.max(dy,0),dx);return (1-a/Math.PI)*100};
  card.addEventListener('pointerdown',e=>{st={x:e.clientX,y:e.clientY};dragged=false;f={mode:P.noise.mode,level:noiseLevel()};card.setPointerCapture(e.pointerId)});
  card.addEventListener('pointermove',e=>{if(!st)return;if(!dragged&&Math.hypot(e.clientX-st.x,e.clientY-st.y)>6*SC)dragged=true;if(dragged)setNoiseLevel(lvAt(e))});
  card.addEventListener('pointerup',()=>{if(dragged){persist();log('noise_level',{via:'dial',from:f,to:P.noise.level})}st=null});
  card.addEventListener('pointercancel',()=>{st=null;dragged=false});
  card.addEventListener('click',e=>{if(dragged){e.preventDefault();e.stopImmediatePropagation();dragged=false;return}openSheet('sh-noise')},true)})();

/* ---------- Sheets (one component, dim per sheet; spec-ruchu §2) ---------- */
function openSheet(id){closeSheets(true);log('panel_open',{id});const sh=$('#'+id);sh.classList.add('open');sh.style.transform='';if(sh.dataset.dim==='1')$('#dim').classList.add('on')}
function closeSheets(instant){$$('.sheet.open').forEach(sh=>{log('panel_close',{id:sh.id});if(instant){sh.style.transition='none';sh.classList.remove('open');sh.offsetHeight;sh.style.transition=''}else sh.classList.remove('open');sh.style.transform=''});$('#dim').classList.remove('on')}
$('#dim').onclick=()=>closeSheets();
$$('[data-close]').forEach(b=>b.onclick=()=>closeSheets());
$$('.sheet .grab').forEach(g=>{const sh=g.parentElement;let y0=null;
  g.addEventListener('pointerdown',e=>{y0=e.clientY;g.setPointerCapture(e.pointerId);sh.classList.add('drag')});
  g.addEventListener('pointermove',e=>{if(y0==null)return;sh.style.transform=`translateY(${Math.max(0,(e.clientY-y0)/SC)}px)`});
  g.addEventListener('pointerup',e=>{if(y0==null)return;const dy=(e.clientY-y0)/SC;y0=null;sh.classList.remove('drag');sh.style.transform='';if(dy>80)closeSheets()})});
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
/* Polish keywords (ZL-002 pt 13a): mapped to English tokens before parse(); parse() and answers stay 1:1 (English). */
const PLW=[['flat',['plasko','neutralnie','reset','oryginalnie','jak bylo']],['less',['mniej','sciszyc','scisz','za duzo','za mocno','slabiej','ogranicz','ograniczyc']],
 ['bass',['bas','basu','basy','basow','niskie','niskich','dol','dolu','cieplej','cieplo','cieply','mocniej','dudni','dudnienie']],
 ['bright',['jasniej','jasno','wysokie','wysokich','gora','gory','soprany','sopranow','czysciej','klarowniej','szczegoly','szczegolow']],
 ['vocal',['wokal','wokalu','glos','glosu','glosy','glosow','spiew','spiewu','podcast','mowa','mowy','slychac slowa']],
 ['calm',['spokojniej','spokojnie','lagodniej','relaks','relaksu','sen','snu','wyciszyc','wycisz']],
 ['party',['impreza','imprezy','energia','energii','glosniej','silownia','silowni','trening','klub']]];
function plNorm(t){return (' '+t.toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ')+' ')}
function withPL(q){const n=plNorm(q),add=[];for(const [en,ws] of PLW)if(ws.some(w=>n.includes(' '+w+' ')))add.push(en);return add.length?q+' '+add.join(' '):q}
function ask(q,fromMic,method){
  if(busyBlock())return;
  method=method||(fromMic?'voice':'chip');
  if(!fromMic)W.viaMic=false;
  const inp=$('#q');
  if(fromMic)inp.value=q;
  setState('thinking');clearTimeout(W.timer);
  W.timer=setTimeout(()=>{if(fromMic)inp.value='';const r=parse(withPL(q));log('describe',{via:method,text:q,understood:!!r});if(r){eqLog(method,W.eq,r[0],{text:q});changeTo(r[0],r[1])}else{W.sentence='I didn’t catch that. Try “warmer” or “more bass”.';setState('idle')}},1100);
}
function refine(a){
  if(busyBlock())return;
  if(a==='more'){if(W.eq.some(v=>Math.abs(v)>=.99)){W.sentence='That’s as far as it goes. Try something else?';updatePhone();return}eqLog('chip',W.eq,W.eq.map(v=>v*1.35),{chip:'A bit more'});changeTo(W.eq.map(v=>v*1.35),'Pushed it a little further.');return}
  if(a==='less'){eqLog('chip',W.eq,W.eq.map(v=>v*.6),{chip:'Less'});changeTo(W.eq.map(v=>v*.6),'Dialled it back a touch.');return}
  if(a==='undo'){if(!W.hist.length)return;const prev=W.hist.pop();eqLog('undo',W.eq,prev);W.from=W.eq.slice();W.to=prev;W.sentence='Back to how it was.';setState('changing');return}
  if(a==='else'){ask(DEMO[Math.floor(Math.random()*DEMO.length)],false,'chip');return}
  ask(a,false,'chip');
}
$('#ask').addEventListener('submit',e=>{e.preventDefault();const inp=$('#q');const q=inp.value.trim();if(q){inp.value='';inp.blur();ask(q,false,'text')}});

/* mic: Web Speech API; without support → typing only.
   ZL-002 pt 8 (critical, iOS): the mic starts ONLY from the mic button; a second tap, a result, 5 s of silence,
   any error, leaving the app or a 12 s safety limit always end it. While listening the music is paused; after the
   mic is released the audio session goes back to playback, the AudioContext is resumed and the track is reloaded
   at the same position (iOS switches the audio route to record mode and lowers the quality). No getUserMedia is used. */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,silT=null,capT=null,heard='',micMusic=null,restoreT=null,restorePending=null;
function micEnd(reason){
  clearTimeout(silT);silT=null;clearTimeout(capT);capT=null;
  const r=rec;rec=null;
  if(r){r.onresult=r.onerror=r.onend=null;try{r.stop()}catch(e){}try{r.abort()}catch(e){}log('mic_stop',{reason:reason||'end'})}
  if(micMusic){const m=micMusic;micMusic=null;restorePending=m;clearTimeout(restoreT);restoreT=setTimeout(()=>{restorePending=null;audioRestore(m)},350)}
}
async function audioRestore(m){
  if(rec)return; // a new listening session took over; it restores later
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
  try{if(AU.ctx&&AU.ctx.state!=='running')await AU.ctx.resume()}catch(e){}
  if(!m.was){log('audio_resumed',{played:false,time:+m.t.toFixed(1),ctx:AU.ctx&&AU.ctx.state});return}
  try{
    const t=m.t,src=TRACKS[m.track].src;AU.el.pause();AU.el.src=src;AU.el.load();
    await new Promise(res=>{const done=()=>{AU.el.removeEventListener('loadedmetadata',done);res()};AU.el.addEventListener('loadedmetadata',done);setTimeout(done,2500)});
    try{AU.el.currentTime=t}catch(e){}
    await playAudio();
  }catch(e){}
  log('audio_resumed',{played:AU.playing,track:m.track+1,time:+m.t.toFixed(1),ctx:AU.ctx&&AU.ctx.state});
}
function micMusicPause(){if(restorePending){clearTimeout(restoreT);micMusic=restorePending;restorePending=null}else micMusic={was:!AU.el.paused&&AU.playing,t:AU.el.currentTime||0,track:P.track};AU.el.pause()}
function silence(reason){micEnd(reason||'silence');W.viaMic=false;W.sentence='Still here. Say it, or type it below.';setState('idle')}
function blocked(){log('mic_denied');micEnd('denied');APP.micBlocked=true;W.viaMic=false;W.sentence='I can’t hear you. Allow the microphone, or type instead.';setState('idle');renderMic()}
function renderMic(){$('#v-sound').classList.toggle('micoff',APP.micBlocked||APP.offline||!SR)}
function finishHeard(reason){const q=heard.trim();if(q){micEnd(reason);ask(q,true)}else silence(reason==='result'?'silence':reason)}
function listen(){
  clearTimeout(W.timer);
  if(rec||W.state==='listening'){finishHeard('user_tap');return}   // a second tap always stops
  if(busyBlock())return;
  if(!SR){$('#q').focus();return}
  W.viaMic=true;heard='';$('#q').value='';
  let r;try{r=new SR();r.lang=/^pl\b/i.test(navigator.language||'')?'pl-PL':'en-US';r.interimResults=true;r.continuous=false;r.maxAlternatives=1}catch(e){W.viaMic=false;$('#q').focus();return}
  rec=r;micMusicPause();log('mic_start',{lang:r.lang,musicWasPlaying:micMusic.was});
  r.onresult=ev=>{if(rec!==r)return;let s='',fin=false;for(let i=0;i<ev.results.length;i++){s+=ev.results[i][0].transcript;if(ev.results[i].isFinal)fin=true}heard=s;clearTimeout(silT);silT=setTimeout(()=>{if(rec===r)finishHeard('result')},fin?50:1600)};
  r.onerror=ev=>{if(rec!==r)return;if(ev.error==='not-allowed'||ev.error==='service-not-allowed'||ev.error==='audio-capture')blocked();else if(ev.error==='no-speech')silence();else{micEnd('error_'+ev.error);W.viaMic=false;setState('idle')}};
  r.onend=()=>{if(rec!==r)return;finishHeard('ended')};
  try{r.start();APP.micBlocked=false;renderMic();setState('listening');
    silT=setTimeout(()=>{if(rec===r&&!heard.trim())silence()},5000);
    capT=setTimeout(()=>{if(rec===r)finishHeard('limit')},12000);
  }catch(e){blocked()}
}
// leaving the app / screen always releases the mic
document.addEventListener('visibilitychange',()=>{if(document.hidden&&rec){micEnd('hidden');W.viaMic=false;setState('idle')}});
addEventListener('pagehide',()=>{if(rec)micEnd('pagehide')});
$('#micb').addEventListener('click',listen);

/* ---------- Advanced EQ sheet (1:1 Wave Lab) ---------- */
function setGenre(k,quiet){if(k===S.palette&&!genreDirty())return;if(k!==S.palette){W.prevPal=colorsNow();W.palT=NOW;S.palette=k;save()}W.viaMic=false;eqLog('genre',W.eq,GENRE_EQ[k],{genre:k,via:quiet?'taste':'advanced_eq'});changeTo(GENRE_EQ[k],GENRE_SENT[k]);if(quiet)W.hist=[]}
function genreDirty(){const p=GENRE_EQ[S.palette];return W.eq.some((v,i)=>Math.abs(v-p[i])>.02)}
function renderGenreChips(){const box=$('#gchips');box.innerHTML='';
  for(const k of GENRE_ORDER){const p=PAL[k];const on=k===S.palette;const b=document.createElement('button');b.type='button';b.className='chip g'+(on?' on':'');
    b.style.borderColor=on?rgb(hex(p.c[1]),.8):'';b.innerHTML=`<i class="dot" style="background:${gdot(k)}"></i>${p.name}`;b.onclick=()=>{if(!busyBlock())setGenre(k)};box.appendChild(b)}}
const fills=[];
BANDS.forEach((lab,i)=>{const d=document.createElement('div');d.className='band';const t=document.createElement('div');t.className='track';const f=document.createElement('b');t.appendChild(f);fills.push(f);const sp=document.createElement('span');sp.textContent=lab;d.appendChild(t);d.appendChild(sp);$('#bands').appendChild(d);
  let drag=false;const setFrom=e=>{const r=t.getBoundingClientRect();const v=1-2*Math.min(1,Math.max(0,(e.clientY-r.top)/r.height));if(W.state==='changing')W.state='idle';W.eq[i]=v;W.to=W.eq.slice()};
  t.addEventListener('pointerdown',e=>{if(APP.offline)return;drag=true;t.setPointerCapture(e.pointerId);W.hist.push(W.eq.slice());setFrom(e)});
  t.addEventListener('pointermove',e=>{if(drag)setFrom(e)});
  t.addEventListener('pointerup',()=>{if(!drag)return;drag=false;eqLog('slider',W.hist[W.hist.length-1]||W.eq,W.eq,{band:BANDS[i]});updatePhone()})});
$('#rst').onclick=()=>{if(genreDirty()&&!busyBlock()){W.viaMic=false;eqLog('reset',W.eq,GENRE_EQ[S.palette],{via:'advanced_eq'});changeTo(GENRE_EQ[S.palette],'Back to how it was.')}};
function renderBands(){const H0=fills[0].parentElement.clientHeight-4;for(let i=0;i<5;i++){const v=Math.max(-1,Math.min(1,W.eq[i]));fills[i].style.height=(4+(v+1)/2*(H0-4))+'px'}$('#rst').disabled=!genreDirty()}

/* ---------- Wave Lab screen (1:1) ---------- */
let WLT='shape',WLtw=null;
function wlApply(p){log('wavelab',{action:'preset',preset:p.name});const from={},to={};for(const k of WLK){if(typeof p[k]==='number'){from[k]=S[k];to[k]=p[k]}}
  if(p.colour!==S.colour){W.prevPal=colorsNow();W.palT=NOW;S.colour=p.colour}S.mode=p.mode;
  const t0=performance.now();cancelAnimationFrame(WLtw);
  const step=()=>{const k=Math.min(1,(performance.now()-t0)/400),e=1-Math.pow(1-k,3);
    for(const n in to){S[n]=from[n]+(to[n]-from[n])*e;if(n==='lines')S[n]=Math.round(S[n])}
    wlSync();if(k<1)WLtw=requestAnimationFrame(step);else{save();wlRender()}};step()}
function wlBar(k,label){const w=document.createElement('div');const l=document.createElement('span');l.className='wll';l.textContent=label;
  const t=document.createElement('div');t.className='wlbar';t.dataset.k=k;const f=document.createElement('b');t.appendChild(f);
  const set=e=>{const r=t.getBoundingClientRect(),q=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),R=WLR[k];let v=R[0]+q*(R[1]-R[0]);v=Math.round(v/R[2])*R[2];S[k]=+v.toFixed(3);wlSync()};
  let d=false;t.addEventListener('pointerdown',e=>{d=true;t.setPointerCapture(e.pointerId);set(e)});t.addEventListener('pointermove',e=>{if(d)set(e)});
  t.addEventListener('pointerup',()=>{if(!d)return;d=false;save();log('wavelab',{action:'slider',key:k,value:S[k]})});w.appendChild(l);w.appendChild(t);return w}
function wlChip(label,on,fn){const b=document.createElement('button');b.type='button';b.className='chip'+(on?' on':'');b.textContent=label;b.onclick=fn;return b}
function wlRender(){for(const k in WLR)S[k]=clampR(k,S[k]);
  const pane=$('#wlpane');pane.innerHTML='';
  if(WLT==='shape'){const w=document.createElement('div');const l=document.createElement('span');l.className='wll';l.textContent='Style';w.appendChild(l);
    const row=document.createElement('div');row.className='wlrow';
    for(const [m,n] of [['depth','Terrain'],['across','Lines'],['grid','Grid']])row.appendChild(wlChip(n,S.mode===m,()=>{S.mode=m;save();log('wavelab',{action:'style',value:m});wlRender()}));
    w.appendChild(row);pane.appendChild(w);pane.appendChild(wlBar('lines','Density'));pane.appendChild(wlBar('amp','Height'));pane.appendChild(wlBar('depth','Depth'))}
  if(WLT==='light'){const w=document.createElement('div');const l=document.createElement('span');l.className='wll';l.textContent='Colour';w.appendChild(l);
    const row=document.createElement('div');row.className='wlrow';
    row.appendChild(wlChip('Auto',S.colour==='auto',()=>{if(S.colour!=='auto'){W.prevPal=colorsNow();W.palT=NOW;S.colour='auto';save();log('wavelab',{action:'colour',value:'auto'});wlRender()}}));
    for(const k of ['unda','electronic','rock','hiphop','jazz','classical','pop','chill']){const c=PAL[k].c;const b=document.createElement('button');b.type='button';b.className='sw'+(S.colour===k?' on':'');b.title=PAL[k].name;b.setAttribute('aria-label',PAL[k].name);
      b.style.background=`linear-gradient(135deg,${c[2]},${c[1]} 55%,${c[0]})`;b.onclick=()=>{if(S.colour!==k){W.prevPal=colorsNow();W.palT=NOW;S.colour=k;save();log('wavelab',{action:'colour',value:k});wlRender()}};row.appendChild(b)}
    w.appendChild(row);pane.appendChild(w);pane.appendChild(wlBar('glow','Glow'));pane.appendChild(wlBar('width','Line weight'))}
  if(WLT==='motion'){pane.appendChild(wlBar('speed','Speed'));pane.appendChild(wlBar('organic','Flow'));
    const m=document.createElement('div');m.className='wlmo';m.innerHTML='<div><span class="wll" style="margin:0">Motion off</span><small>Follows your system’s reduced-motion setting.</small></div>';
    const tg=document.createElement('button');tg.type='button';tg.className='tg'+((S.motionOff||RM)?' on':'');tg.setAttribute('aria-label','Motion off');tg.innerHTML='<i></i>';
    tg.onclick=()=>{S.motionOff=!S.motionOff;save();log('wavelab',{action:'motion_off',value:S.motionOff});wlRender()};m.appendChild(tg);
    const r=document.createElement('div');r.className='wlmo';r.innerHTML='<div><span class="wll" style="margin:0">React to music</span><small>Your wave moves only to your music.</small></div>';
    const t2=document.createElement('button');t2.type='button';const mo=S.motionOff||RM;t2.className='tg'+(S.react&&!mo?' on':'')+(mo?' dis':'');t2.setAttribute('aria-label','React to music');t2.setAttribute('aria-pressed',String(!!S.react));t2.innerHTML='<i></i>';
    t2.onclick=()=>{S.react=!S.react;save();log('react_toggle',{on:S.react});wlRender()};r.appendChild(t2);pane.appendChild(r);pane.appendChild(m)}
  const pre=$('#wlpre');pre.innerHTML='';
  for(const k in PRESETS)pre.appendChild(wlChip(PRESETS[k].name,wlMatch(PRESETS[k]),()=>wlApply(PRESETS[k])));
  $$('#wltabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===WLT));wlSync()}
function wlSync(){$$('#wlpane .wlbar').forEach(t=>{const k=t.dataset.k,R=WLR[k];const q=(clampR(k,S[k])-R[0])/(R[1]-R[0]);t.firstChild.style.width=`calc(${(q*100).toFixed(1)}% - 4px)`});
  $$('#wlpre .chip').forEach((b,i)=>b.classList.toggle('on',wlMatch(Object.values(PRESETS)[i])));
  $('#wlrst').disabled=wlMatch(PRESETS.classic)&&!S.motionOff&&S.react}
$$('#wltabs button').forEach(b=>b.onclick=()=>{if(WLT===b.dataset.t)return;const p=$('#wlpane');p.style.opacity=0;log('wavelab',{action:'tab',value:b.dataset.t});setTimeout(()=>{WLT=b.dataset.t;wlRender();p.style.opacity=1},120)});
$('#wlrst').onclick=()=>{S.motionOff=false;if(!S.react){S.react=true;log('react_toggle',{on:true,via:'reset'})}wlApply(PRESETS.classic)};

/* ---------- navigation inside Home ---------- */
const stack=[];
function push(id){stack.push(APP.screen);show(id,1)}
function pop(){const id=stack.pop()||(P.onboarded?'s-home':'s-welcome');save();show(id,-1);if(id==='s-home')setView(APP.view,true)}
$$('[data-back]').forEach(b=>b.onclick=pop);
$('#wl-open').onclick=()=>push('s-wavelab');
$('#set-open').onclick=()=>push('s-settings');
$('#wl-set').onclick=()=>push('s-settings');
$('#set-wl').onclick=()=>push('s-wavelab');
$('#set-noise').onclick=()=>openSheet('sh-noise');
$('#set-reset').onclick=()=>{const p=GENRE_EQ[S.palette];eqLog('reset',W.eq,p,{via:'settings'});W.hist=[];W.from=W.eq.slice();W.to=p.slice();W.sentence=GENRE_SENT[S.palette];setState('changing');toast('Back to your genre’s default EQ.')};
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2200)}

/* ---------- Share test results (Settings › Share test results, or ?results) ---------- */
const TK='unda-tester';
function resSummary(){
  const ev=LOGA,sess=[...new Set(ev.map(x=>x.s))];const first=ev[0],last=ev[ev.length-1];
  const eq=ev.filter(x=>x.e==='eq'),by={};eq.forEach(x=>by[x.method]=(by[x.method]||0)+1);
  const desc=ev.filter(x=>x.e==='describe'),ok=desc.filter(x=>x.understood).length;
  const mins=first&&last?Math.max(1,Math.round((last.t-first.t)/60000)):0;
  const st=ev.filter(x=>x.e==='session').some(x=>x.standalone);
  return {sessions:sess.length,minutes:mins,events:ev.length,eqChanges:eq.length,eqByMethod:by,descriptions:desc.length,understood:ok,standalone:st};
}
function renderResults(){const r=resSummary();const m=Object.entries(r.eqByMethod).map(([k,v])=>k+' '+v).join(' · ')||'none';
  $('#res-sum').innerHTML=`Sessions: ${r.sessions} · ${r.minutes} min<br>Sound changes: ${r.eqChanges} (${m})<br>Descriptions: ${r.descriptions} · understood ${r.understood}<br>Home Screen app: ${r.standalone?'yes':'no'} · events: ${r.events}`;
  let t='';try{t=localStorage.getItem(TK)||''}catch(e){}$('#tester').value=t;
  $('#res-share').textContent=navigator.share?'Share':'Copy results'}
$('#tester').addEventListener('input',e=>{try{localStorage.setItem(TK,e.target.value.trim())}catch(err){}});
$('#res-share').onclick=async()=>{
  logFlush();const tester=($('#tester').value||'').trim()||'unknown';
  const payload={app:'unda',version:SW_V,tester,exported:new Date().toISOString(),summary:resSummary(),events:LOGA};
  const json=JSON.stringify(payload);const name=`unda-results-${tester.replace(/[^a-z0-9_-]/gi,'')||'tester'}.json`;
  const text=`Unda test results – ${tester}\n`+json;
  try{
    if(navigator.share){const file=typeof File==='function'?new File([json],name,{type:'application/json'}):null;
      if(file&&navigator.canShare&&navigator.canShare({files:[file]}))await navigator.share({title:`Unda test results – ${tester}`,files:[file]});
      else await navigator.share({title:`Unda test results – ${tester}`,text});
      log('results_shared',{tester});return}
  }catch(e){if(e&&e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(text);toast('Results copied.');log('results_copied',{tester})}catch(e){toast('Could not copy results.')}
};
$('#set-results').onclick=()=>{renderResults();push('s-results')};

/* ---------- connection states (debug / demo) ---------- */
function setDisconnected(on){APP.disconnected=on;$('#s-home').classList.toggle('disc-on',on);$('#sdot').classList.toggle('off',on||APP.offline);$('#set-conn').textContent=on?'Not connected · Firmware 1.0.2':'Connected · Firmware 1.0.2'}
function setOffline(on){APP.offline=on;$('#s-home').classList.toggle('offline',on);stage.classList.toggle('offline',on);$('#sdot').classList.toggle('off',on||APP.disconnected);if(on){micEnd('offline');clearTimeout(W.timer);W.state='idle';W.sentence='Can’t reach your buds. Check they’re connected.'}else if(W.sentence.startsWith('Can’t reach')){W.sentence='Here’s your sound. Tell me how it should feel.'}renderMic();updatePhone()}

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
  const t1=ms/1000;musLevel(Math.min(.1,Math.max(0,t1-(NOW||t1))));NOW=t1;update(NOW);
  if(wavePos&&WAVE_POS[wavePos]){const h=WAVE_POS[wavePos][1],full=wave.clientHeight||h,off=full-h;const c=fit(wave,393,full);c.clearRect(0,0,393,full);c.save();c.translate(0,off);drawWave(c,393,360,NOW);c.restore()} // pt 15c: drawn where it was, canvas reaches the top edge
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
log('session',{standalone:STANDALONE,ua:navigator.userAgent,lang:navigator.language,screen:screen.width+'x'+screen.height,dpr:devicePixelRatio,onboarded:P.onboarded,version:SW_V});
if(QS.has('results')){show(P.onboarded?'s-home':'s-welcome');renderResults();push('s-results')}else show(P.onboarded?'s-home':'s-welcome');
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
    buds, 'buds-manual':()=>{buds();P.volume=100;P.noise.mode='manual';P.noise.level=60;renderVol();renderNoise()}, 'results':()=>{buds();renderResults();push('s-results')}, 'buds-noise':()=>{buds();P.noise.mode='anc';renderNoise();openSheet('sh-noise')}, 'buds-disconnected':()=>{buds();setDisconnected(true)},
    sound, 'sound-result':()=>{sound();ask('more bass')}, 'sound-listening':()=>{sound();W.viaMic=true;setState('listening')},
    'sound-eq':()=>{sound();openSheet('sh-eq')}, 'sound-offline':()=>{sound();setOffline(true)}, 'sound-micblocked':()=>{sound();blocked()},
    settings:()=>{buds();push('s-settings')}, wavelab:()=>{sound();push('s-wavelab')}, 'wavelab-motion':()=>{sound();push('s-wavelab');setTimeout(()=>$('#wltabs button[data-t=motion]').click(),400)}, 'wavelab-light':()=>{sound();push('s-wavelab');setTimeout(()=>{$('#wltabs button[data-t=light]').click();setTimeout(()=>{const b=$$('#wlpane .sw')[2];b&&b.click()},300)},400)}, 'buds-vol90':()=>{buds();P.volume=90;renderVol()}, 'buds-vol80':()=>{buds();P.volume=80;renderVol()}};
  setTimeout(()=>SH[SHOT]&&SH[SHOT](),50);}
window.UNDA={APP,P,W,S,AU,show,setView,openSheet,setDisconnected,setOffline,pairStart};
})();
