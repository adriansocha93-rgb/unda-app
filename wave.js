/* Unda · wave engine
   Copied 1:1 from 03-prototyp/wave-lab/index.html (source of truth for the wave, mic button and "Describe" logic).
   Only changes: settings come from DEF (+ the app's own saved Wave Lab changes, key 'unda-app-wave'),
   no lab side panel, phone-stage rendering only. */

const PAL={
  unda:{name:'Unda',c:['#922500','#ff5c24','#ffb08f']},
  electronic:{name:'Electronic',c:['#3a0ca3','#7b2ff7','#2ee6d6']},
  rock:{name:'Rock',c:['#6b0010','#e5383b','#ff9b6b']},
  hiphop:{name:'Hip-hop',c:['#6b4500','#f2b705','#ffe9a8']},
  jazz:{name:'Jazz',c:['#123c7a','#e09f3e','#f7d9a8']},
  classical:{name:'Classical',c:['#4a4e69','#c9ada7','#f6eee9']},
  pop:{name:'Pop',c:['#7a0b5a','#ff4fa3','#ffd0e8']},
  chill:{name:'Chill',c:['#0f4c5c','#5fa8d3','#d7f1fa']}
};
const GENRE_EQ={unda:[0,0,0,0,0],electronic:[.7,.3,-.2,.3,.5],rock:[.45,.1,-.2,.35,.4],hiphop:[.9,.45,0,.1,.1],jazz:[.2,.3,.2,.1,-.1],classical:[0,0,.1,.2,.35],pop:[.3,0,.3,.4,.3],chill:[.4,.2,0,-.25,-.35]};
const GENRE_SENT={unda:'Pure Unda. Balanced, open, ready to shape.',electronic:'Deep sub-bass, crisp highs. Built for the drop.',rock:'Punchy drums, bright guitars, room for the voice.',hiphop:'Heavy low end, tight kick, every bar clear.',jazz:'Warm mids and an open top. Like a small club.',classical:'Natural and airy. Every instrument in its place.',pop:'Vocals up front, with a little extra sparkle.',chill:'Soft, warm and easy. Made for long listening.'};
const GENRE_ORDER=['unda','rock','jazz','hiphop','classical','electronic','pop','chill'];
const BANDS=['60','250','1k','4k','12k'];
const CEN=[.1,.3,.5,.7,.9];
const DEF={mode:'across',lines:46,points:190,amp:.81,eqAmt:1.13,organic:.34,speed:.81,persp:.31,horizon:0,camH:.72,spread:1.91,width:1.6,glow:.97,occlude:true,palette:'unda',depth:.93,colour:'auto',motionOff:false,react:true};
const WAVE_KEY='unda-app-wave';
function waveLoad(){try{const s=JSON.parse(localStorage.getItem(WAVE_KEY)||'{}');return Object.assign({},DEF,s)}catch(e){return Object.assign({},DEF)}}
function save(){try{localStorage.setItem(WAVE_KEY,JSON.stringify(S))}catch(e){}}
let S=waveLoad();
/* music → wave (React to music) – pt 21, 1:1 from Wave Lab (29.11, 23:56).
   Two separate waves. React to music OFF (or paused): the natural wave (organic + breath).
   ON + music playing: the music wave – frozen natural shape (EQ + organic without time) + live spectrum history,
   no natural motion. Blend M.mix (τ 0.6 s). Constants fixed in the app – Adrian's standard 30.11: reactAmt 0.32, memory 0.6 s (Wave Lab defaults are 1 / 1.6 s); no sliders. */
const M={mix:0};
const REACT_AMT=.32,SPEC_MEM=.6;
/* ---- music mode: live spectrum history ----
   48 log bands 40 Hz–12 kHz (x: left = bass). Each band: level above its own ~1.5 s average, normalised to the peak
   (decay 0.05/s), Gaussian smoothing across bands (±4), envelope attack 40 ms / release 180 ms.
   History: a new row every 1/30 s, front line = now, back lines = the past (SPEC_MEM s). Filled by musLevel() in app.js. */
const SB=48,SPEC={hist:[],avg:new Float32Array(SB),cur:new Float32Array(SB),peak:.15,acc:0};
const ZERO=new Float32Array(SB);
function specAt(x,z){const H=SPEC.hist;if(!H.length)return 0;const a=z*(H.length-1),i=Math.floor(a),f=a-i;const r0=H[i]||ZERO,r1=H[i+1]||r0;
  const b=Math.max(0,Math.min(SB-1.001,x*(SB-1))),j=Math.floor(b),g=b-j;
  const v0=r0[j]+(r0[j+1]-r0[j])*g,v1=r1[j]+(r1[j+1]-r1[j])*g;return v0+(v1-v0)*f}
const RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);

const W={state:'idle',st:0,eq:[0,0,0,0,0],from:[0,0,0,0,0],to:[0,0,0,0,0],hist:[],voice:0,think:0,sentence:'Here’s your sound. Tell me how it should feel.',prevPal:null,palT:-10,mic:null,timer:null};
W.eq=(GENRE_EQ[S.palette]||[0,0,0,0,0]).slice();

/* ---------- color ---------- */
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const mix=(a,b,k)=>a.map((v,i)=>Math.round(v+(b[i]-v)*k));
const rgb=(c,a=1)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
let NOW=0;
function colorsNow(){
  const cur=PAL[(S.colour&&S.colour!=='auto'&&PAL[S.colour])?S.colour:S.palette].c.map(hex);
  if(!W.prevPal)return cur;
  const k=Math.min(1,(NOW-W.palT)/1.2);
  if(k>=1){W.prevPal=null;return cur}
  const e=k*k*(3-2*k);
  return W.prevPal.map((c,i)=>mix(c,cur[i],e));
}
function colorAt(cols,x){const n=cols.length-1;const p=Math.max(0,Math.min(.999,x))*n;const i=Math.floor(p);return mix(cols[i],cols[i+1],p-i)}

/* ---------- wave height ---------- */
function eqAt(x){let s=0;for(let i=0;i<5;i++){const d=x-CEN[i];s+=W.eq[i]*Math.exp(-d*d/.024)}return s}
function H(x,z,t){
  const sp=(S.motionOff||RM)?0:S.speed;
  const edge=Math.pow(Math.sin(Math.PI*x),.8);
  const env=.55+.45*Math.sin(Math.PI*(.15+z*.85));
  const mw=M.mix||0;
  let y=0;
  if(mw<.999){ // natural wave (as before)
    const breath=1+.12*Math.sin(t*1.3*sp);
    let n=eqAt(x)*S.eqAmt*env;
    n+=S.organic*(.5*Math.sin(x*6.3+t*.6*sp+z*3.1)+.33*Math.sin(x*13.7-t*.9*sp+z*6.7)+.25*Math.sin(z*8.3+t*.45*sp+x*2))*env;
    y+=n*breath*(1-mw)}
  if(mw>.001){ // music wave: EQ shape (frozen natural shape, no time) + music spectrum over time
    const base=(eqAt(x)*S.eqAmt+S.organic*(.5*Math.sin(x*6.3+z*3.1)+.33*Math.sin(x*13.7+z*6.7)+.25*Math.sin(z*8.3+x*2)))*env;
    const m=base+.85*Math.tanh(1.5*specAt(x,z))*REACT_AMT*(1-.25*z);
    y+=m*mw}
  if(W.voice>.01)y+=W.voice*.6*Math.sin(x*22-t*9)*Math.exp(-z*2.2);
  if(W.think>.01){const dx=x-.5,dz=(z-.35)*1.4,r=Math.sqrt(dx*dx+dz*dz);y+=W.think*.45*Math.sin(r*30-t*7)*Math.exp(-r*2.2)}
  return y*edge*S.amp;
}

/* ---------- draw ---------- */
function drawWave(ctx,w,h,t){
  ctx.clearRect(0,0,w,h);
  const f=h*.9,hor=h*S.horizon,cols=colorsNow();
  ctx.lineJoin='round';ctx.lineCap='round';
  const proj=(x,z,y)=>{const Z=1.4+z*3.6;const k=Math.pow(1.4/Z,S.persp);return[w/2+(x-.5)*w*S.spread*k,hor+(S.camH-y)*f/Z]};
  const occ=S.occlude&&S.mode==='across';
  if(S.mode!=='depth'){
    const R=Math.round(S.lines),P=Math.round(S.points);
    for(let r=R-1;r>=0;r--){
      const z=R>1?r/(R-1):0;const pts=new Array(P);
      for(let p=0;p<P;p++){const x=p/(P-1);pts[p]=proj(x,z,H(x,z,t))}
      const dk=(S.depth??.8)*Math.pow(z,.85);
      const a=Math.max(.05,1-dk*.92);
      const rg=ctx.createLinearGradient(w*.05,0,w*.95,0);
      cols.forEach((c,i)=>rg.addColorStop(i/(cols.length-1),rgb(mix(c,[11,3,0],dk*.75))));
      if(occ){ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=1;ctx.beginPath();ctx.moveTo(pts[0][0],h);for(const q of pts)ctx.lineTo(q[0],q[1]);ctx.lineTo(pts[P-1][0],h);ctx.closePath();ctx.fill();ctx.globalCompositeOperation='source-over'}
      ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<P;i++)ctx.lineTo(pts[i][0],pts[i][1]);
      ctx.strokeStyle=rg;
      if(S.glow>0){ctx.globalAlpha=a*a*.16*S.glow;ctx.lineWidth=S.width*6;ctx.stroke()}
      ctx.globalAlpha=a;ctx.lineWidth=S.width*(.5+.7*(1-z));ctx.stroke();
    }
  }
  if(S.mode!=='across'){
    const C=Math.round(S.mode==='grid'?S.lines*.8:S.lines*1.4),P=Math.max(30,Math.round(S.points*.6));
    for(let c=0;c<C;c++){
      const x=C>1?c/(C-1):.5;const col=colorAt(cols,x);
      const pts=[];for(let p=0;p<P;p++){const z=1-p/(P-1);pts.push(proj(x,z,H(x,z,t)))}
      const g=ctx.createLinearGradient(pts[0][0],pts[0][1],pts[P-1][0],pts[P-1][1]);
      g.addColorStop(0,rgb(mix(col,[11,3,0],(S.depth??.8)*.75),Math.max(.04,.3-(S.depth??.8)*.26)));g.addColorStop(1,rgb(col,1));
      ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<P;i++)ctx.lineTo(pts[i][0],pts[i][1]);
      ctx.strokeStyle=g;
      if(S.glow>0){ctx.globalAlpha=.16*S.glow;ctx.lineWidth=S.width*5;ctx.stroke()}
      ctx.globalAlpha=1;ctx.lineWidth=S.width*.9;ctx.stroke();
    }
  }
  ctx.globalAlpha=1;
}

/* ---------- state machine ---------- */
const ease=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
function setState(s){W.state=s;W.st=NOW;if(window.onWaveState)onWaveState()}
function changeTo(eq,sentence){W.hist.push(W.eq.slice());if(W.hist.length>20)W.hist.shift();W.from=W.eq.slice();W.to=eq.map(v=>Math.max(-1,Math.min(1,v)));W.sentence=sentence;setState('changing')}
function update(t){
  if(W.state==='changing'){const p=Math.min(1,(t-W.st)/1.4);const e=ease(p);W.eq=W.from.map((f,i)=>f+(W.to[i]-f)*e);if(p>=1){W.state='idle';if(window.onWaveState)onWaveState()}}
  let vt=0;
  if(W.state==='listening'){
    if(W.mic){const a=W.mic.an,b=W.mic.buf;a.getByteTimeDomainData(b);let s=0;for(let i=0;i<b.length;i++){const v=(b[i]-128)/128;s+=v*v}vt=Math.min(1,Math.sqrt(s/b.length)*6)}
    else vt=.35+.65*Math.abs(Math.sin(t*6.1)*Math.sin(t*2.3+1.2));
  }
  W.voice+=(vt-W.voice)*.15;
  W.think+=((W.state==='thinking'?1:0)-W.think)*.08;
  W.gL=(W.gL||0)+(((W.state==='listening')?1:0)-(W.gL||0))*.18;
  W.gT=(W.gT||0)+(((W.state==='thinking'&&W.viaMic)?1:0)-(W.gT||0))*.18;
  if(W.state==='idle')W.viaMic=false;
}

/* ---------- mic button: living orb ---------- */
function drawMic(c,t){
  c.clearRect(0,0,140,140);
  const cx=70,cy=70,R=23,lv=W.state==='listening'?W.voice:0,gL=W.gL||0,gT=W.gT||0,th=gT;
  const O=[255,92,36],OL=[255,148,112],OS=[146,37,0];
  if(gL>.02){for(let i=0;i<3;i++){const p=((t*.55+i/3)%1);const rr=R+3+p*24*(.6+.6*lv);c.beginPath();c.arc(cx,cy,rr,0,Math.PI*2);c.strokeStyle=rgb(O,(1-p)*(1-p)*.26*(.4+.6*lv)*gL);c.lineWidth=1.2;c.stroke()}}
  if(gT>.02){const a0=t*4.2;for(let k=0;k<2;k++){const a=a0+k*Math.PI;const g=c.createConicGradient?c.createConicGradient(a,cx,cy):null;c.beginPath();c.arc(cx,cy,R+7,a,a+Math.PI*.7);c.strokeStyle=g?(g.addColorStop(0,rgb(OL,0)),g.addColorStop(.35,rgb(OL,.5*gT)),g):rgb(OL,.45*gT);c.lineWidth=1.6;c.lineCap='round';c.stroke()}
    const hr=R+8+1.5*Math.sin(t*2);const hg=c.createRadialGradient(cx,cy,R,cx,cy,hr+8);hg.addColorStop(0,rgb(O,.12*gT));hg.addColorStop(1,rgb(O,0));c.fillStyle=hg;c.beginPath();c.arc(cx,cy,hr+8,0,Math.PI*2);c.fill()}
  if(W.state==='changing'&&W.viaMic){const p=Math.min(1,(t-W.st)/.8);c.beginPath();c.arc(cx,cy,R+p*24,0,Math.PI*2);c.strokeStyle=rgb(OL,(1-p)*(1-p)*.4);c.lineWidth=1.5*(1-p)+.4;c.stroke()}
  const wob=.12+lv*1.3+th*.7,Rb=R*(1+.08*lv+.03*Math.sin(t*2.2)*th);
  c.save();c.shadowColor=rgb(O,.4);c.shadowBlur=6+10*(lv+th*.6);
  c.beginPath();for(let i=0;i<=64;i++){const a=i/64*Math.PI*2;const r=Rb*(1+wob*(.055*Math.sin(3*a+t*3.1)+.04*Math.sin(5*a-t*4.3)+.03*Math.sin(2*a+t*1.7)));const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;i?c.lineTo(x,y):c.moveTo(x,y)}c.closePath();
  const bg=c.createLinearGradient(cx-R,cy-R,cx+R,cy+R);bg.addColorStop(0,rgb(OL));bg.addColorStop(.55,rgb(O));bg.addColorStop(1,rgb(OS));c.fillStyle=bg;c.fill();c.restore();
  const ink='#0b0300',wm=Math.max(0,1-Math.max(gL,gT));
  if(wm>.02){c.globalAlpha=wm;c.fillStyle=ink;c.strokeStyle=ink;c.lineWidth=2;c.lineCap='round';
    c.beginPath();c.roundRect?c.roundRect(cx-5,cy-12,10,15,5):c.rect(cx-5,cy-12,10,15);c.fill();
    c.beginPath();c.arc(cx,cy-2,8,.15*Math.PI,.85*Math.PI);c.stroke();c.beginPath();c.moveTo(cx,cy+6);c.lineTo(cx,cy+10);c.stroke();c.globalAlpha=1}
  if(gL>.02){c.globalAlpha=gL;c.fillStyle=ink;for(let i=0;i<5;i++){const k=1-Math.abs(i-2)*.18;const hh=5+20*k*(.25+.75*lv)*(.55+.45*Math.sin(t*11+i*1.35));const x=cx-14+i*7;c.beginPath();c.roundRect?c.roundRect(x-1.75,cy-hh/2,3.5,hh,1.75):c.rect(x-1.75,cy-hh/2,3.5,hh);c.fill()}c.globalAlpha=1}
  if(gT>.02){c.globalAlpha=gT;c.fillStyle=ink;for(let i=0;i<3;i++){const a=t*5+i*Math.PI*2/3;const rr=2.2+1*Math.sin(t*6+i*2);c.beginPath();c.arc(cx+Math.cos(a)*7,cy+Math.sin(a)*7,rr,0,Math.PI*2);c.fill()}c.globalAlpha=1}
}

/* ---------- language (simple rules, prototype) – parse() 1:1 ---------- */
function parse(q){
  q=q.toLowerCase();const has=(...w)=>w.some(x=>q.includes(x));
  const less=has('less','reduce','lower','too much','softer');
  if(has('flat','reset','neutral','original'))return[[0,0,0,0,0],'Back to neutral. Pure, uncoloured sound.'];
  if(has('bass','low','warm','punch','boom','kick','deep')){
    if(less)return[add([-.6,-.35,0,.05,0]),'Pulled the bass back. Tighter and cleaner.'];
    return[add([.65,.4,0,-.1,0]),'Added depth to the low end. Vocals stay clear.'];
  }
  if(has('bright','treble','crisp','sparkle','air','detail','clarity','sharp')){
    if(less)return[add([0,0,0,-.4,-.6]),'Softened the highs. Easier on long sessions.'];
    return[add([0,-.1,0,.45,.65]),'Lifted the highs for more air and detail.'];
  }
  if(has('vocal','voice','podcast','speech','singer','clear'))return[add([-.3,-.1,.6,.4,-.05]),'Brought voices forward and cleared the boom.'];
  if(has('calm','relax','sleep','soft','chill'))return[add([.2,.15,-.05,-.35,-.45]),'Smoothed it out. Calm, warm, unhurried.'];
  if(has('party','energy','loud','club','gym','workout'))return[add([.6,.2,-.15,.3,.45]),'More energy: deeper kick, crisper top.'];
  return null;
}
function add(d){return W.eq.map((v,i)=>v+d[i])}
const DEMO=['warmer and punchy','a bit brighter','clear vocals for podcasts','less bass','something calm'];

/* ---------- Wave Lab screen data (1:1) ---------- */
const WLR={lines:[20,80,1],amp:[.4,1.3,.01],depth:[.4,1,.01],glow:[0,1.2,.01],width:[.8,2.6,.05],speed:[.3,1.6,.01],organic:[0,.8,.01]};
const WLK=['mode','lines','amp','depth','glow','width','speed','organic','colour'];
const PRESETS={
 classic:{name:'Classic',mode:'across',lines:46,amp:.81,depth:.93,glow:.97,width:1.6,speed:.81,organic:.34,colour:'auto'},
 minimal:{name:'Minimal',mode:'across',lines:24,amp:.6,depth:.7,glow:.25,width:1.0,speed:.5,organic:.15,colour:'auto'},
 vivid:{name:'Vivid',mode:'across',lines:62,amp:1.15,depth:1,glow:1.1,width:2.0,speed:1.1,organic:.55,colour:'auto'},
 neon:{name:'Neon',mode:'grid',lines:40,amp:.95,depth:.6,glow:1.2,width:2.4,speed:.9,organic:.4,colour:'auto'}};
const clampR=(k,v)=>{const r=WLR[k];return r?Math.min(r[1],Math.max(r[0],v)):v};
function wlMatch(p){return WLK.every(k=>typeof p[k]==='number'?Math.abs(S[k]-p[k])<(k==='lines'?.5:.011):S[k]===p[k])}
