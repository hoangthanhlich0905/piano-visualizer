/* Nocturne. Every element is sampled from musical time, never from frame count. */
'use strict';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const lerp=(a,b,f)=>a+(b-a)*f;
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const mix=(a,b,f)=>a.map((v,i)=>Math.round(lerp(v,b[i],clamp(f))));
const ink=(c,a=1)=>'rgba('+c.join(',')+','+clamp(a)+')';
const white=[250,253,255];
const rnd=i=>{let n=Math.imul(i^21319897,747796405)+2891336453;n=Math.imul(n^(n>>>16),2246822507);return ((n^(n>>>13))>>>0)/4294967296};
function gradient(ctx,x,y,X,Y,stops){
 const g=ctx.createLinearGradient(x,y,X,Y);for(const [v,col] of stops)g.addColorStop(v,col);return g;
}
function glow(ctx,x,y,rx,ry,color,a){
 if(a<=0||rx<=0||ry<=0)return;
 ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
 const g=ctx.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,ink(color,a));g.addColorStop(.28,ink(color,a*.64));g.addColorStop(.62,ink(color,a*.19));g.addColorStop(1,ink(color,0));
 ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function rect(c,x,y,w,h,r,fill){
 if(!(w>0&&h>0))return;
 c.beginPath();
 if(c.roundRect)c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));else c.rect(x,y,w,h);
 c.fillStyle=fill;c.fill();
}
function surface(w,h){
 const can=document.createElement('canvas');can.width=Math.max(1,Math.round(w));can.height=Math.max(1,Math.round(h));return can;
}
const black=k=>[1,3,6,8,10].includes(k%12);
function upper(list,t){let lo=0,hi=list.length;while(lo<hi){const mid=(lo+hi)>>>1;if(list[mid].s<=t)lo=mid+1;else hi=mid}return lo}
function pedalAt(score,t){
 let v=0;
 for(const p of score.pedals){const i=upper(p,t);if(i)v=Math.max(v,p[i-1].v)}
 return v;
}
function dimensions(aspect,h){
 if(aspect==='1:1')return [h,h];
 const w=2*Math.round((aspect==='21:9'?21:16)*h/18);
 return aspect==='9:16'?[h,w]:[w,h];
}
function backdropTime(bg,t,opt){
 if(!bg||!bg.video)return 0;
 return (Math.max(0,t)+opt.offset)%bg.el.duration;
}
function composeBackdrop(canvas,bg,o){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,s=bg.el,sw=s.videoWidth||s.naturalWidth,sh=s.videoHeight||s.naturalHeight;
 if(!sw||!sh)return;
 const ratio=(o.fit==='contain'?Math.min:Math.max)(w/sw,h/sh)*o.zoom/100;
 const W=sw*ratio,H=sh*ratio;
 c.fillStyle=o.bg;c.fillRect(0,0,w,h);
 c.drawImage(s,(w-W)*o.panX/100,(h-H)*o.panY/100,W,H);
}
function fxMix(x){
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}
function fxRand(seed, index, lane = 0) {
  return fxMix(seed ^ Math.imul(index+1, 0x9e3779b1) ^ Math.imul(lane+1, 0x85ebca77)) / 4294967296;
}
// Profile sampled once per note; index is in the full score, never a viewport.
// Playback time, resolution, FPS, and mutable random state do not enter the particle hash.
function fxVoice(note, index) {
  const key = (note.k & 127) | ((note.c & 15) << 7);
  const stream = fxMix(key ^ Math.imul(note.tr, 0x27d4eb2d));
  const onset = Math.round(note.s * 1e5);
  const seed = fxMix(fxMix(stream ^ onset) ^ Math.imul(index+1, 0x165667b1));
  const energy = Math.max(0, Math.min(1, (note.v-1)/126));
  const r = lane => fxRand(seed, -1, lane);
  return {
    seed, energy,
    drift: 2*r(0)-1,
    spread: .50+1.13*r(1),
    density: (.66+.68*r(2))*(.86+.26*energy),
    height: (.68+.79*r(3))*(.78+.34*energy),
    life: .76+.48*r(4),
    size: (.76+.55*r(5))*(.84+.26*energy),
    phase: 2*Math.PI*r(6),
    twist: .62+.92*r(7),
    light: 2*r(8)-1
  };
}


function createScene(canvas,score,o,bg){
 const c=canvas.getContext('2d',{alpha:false}),w=canvas.width,h=canvas.height,scale=Math.min(w/1280,h/600),n=score.notes;
 const floorY=o.keyboard?Math.round(h-h*o.keyHeight/100):Math.round(h*.97),kh=h-floorY;
 let low=21,high=108;
 if(o.range==='fit'){
  low=108;high=21;
  for(const a of n){low=Math.min(low,a.k);high=Math.max(high,a.k)}
  const padding=Math.max(4,Math.ceil((35-high+low)/2));low=Math.max(21,low-padding);high=Math.min(108,high+padding);
  if(black(low))low--;if(black(high))high++;
 }
 let whiteCount=0;const keys=[],byKey=new Map();for(let k=low;k<=high;k++)if(!black(k))whiteCount++;
 const step=w/whiteCount,aw=step*.615,amount=o.glow/100,body=o.body/100;
 let ix=0;
 const left=rgb(o.left),right=rgb(o.right),base=rgb(o.bg),tone=mix(left,right,.55);
 for(let k=low;k<=high;k++){
  const b=black(k),off=({1:-.055,3:.055,6:-.07,8:0,10:.07})[k%12]||0;
  const x=step*(ix+(b?off:.5)),key={k,x,b,w:b?aw:step,h:b?kh*.666:kh};keys.push(key);byKey.set(k,key);if(!b)ix++;
 }
 const mapV=[...new Set(n.map(a=>a.c))].sort((a,b)=>a-b),mapT=[...new Set(n.map(a=>a.tr))].sort((a,b)=>a-b);
 const pitches=n.reduce((a,b)=>[Math.min(a[0],b.k),Math.max(a[1],b.k)],[108,21]);
 const notes=n.map((a,i)=>{
  let d=0;
  switch(o.mapping){
   case 'hands':d=+(a.k>=60);break;
   case 'velocity':d=clamp((a.v-18)/100);break;
   case 'channel':d=mapV.indexOf(a.c)/Math.max(1,mapV.length-1);break;
   case 'track':d=mapT.indexOf(a.tr)/Math.max(1,mapT.length-1);break;
   default:d=clamp((a.k-pitches[0])/Math.max(1,pitches[1]-pitches[0]));break;
  }
  // Thin out densely packed chords at note-on, without changing the
  // profile/count of a live note whenever its neighbours come or go.
  const group=upper(n,a.s+.125)-upper(n,a.s-.26);
  const detail=clamp(Math.sqrt(6/Math.max(1,group)),.32,1);
  return {...a,i,voice:fxVoice(a,i),detail,tint:Math.round(d*24),shade:mix(left,right,d),key:byKey.get(a.k)};
 });
 // An upper envelope allows logarithmic skipping even over very long held notes.
 const trail=o.trail??1.65;
 const envelope=[];let max=-1;
 for(const a of notes){max=Math.max(max,a.e+Math.max(.96,trail*a.voice.life));envelope.push({s:max})}
 const stock=bg?surface(1,1):surface(w,h),p=stock.getContext('2d');
 p.fillStyle=gradient(p,0,0,w,h,[[0,ink(mix(base,left,.033))],[.6,o.bg],[1,ink(mix(base,right,.04))]]);
 p.fillRect(0,0,w,h);
 if(o.aurora&&!bg){
  glow(p,w*.24,floorY*.83,w*.84,h*.94,left,.21);
  glow(p,w*.81,floorY*.33,w*.7,h*.95,right,.14);
  for(let j=0;j<3;j++){
   const y=floorY*(.28+j*.13);
   for(let i=0;i<22;i++){
    const f=i/22;
    p.beginPath();p.moveTo(-w*.1,y+f*h*.19);
    p.bezierCurveTo(w*.27,y-h*(.26+.15*f),w*.49,y+h*(.60-.10*f),w*1.09,y-h*(.23-.24*f));
    p.lineWidth=(.45+f*1.7)*scale;
    p.strokeStyle=ink(mix(left,right,.7-j*.31),.016+Math.pow(1-f,5)*.038);p.stroke();
   }
  }
  // Tiny panoramic horizon in layered indigo. No third-party images.
  for(let j=0;j<3;j++){
   p.beginPath();p.moveTo(0,floorY);
   for(let i=0;i<=220;i++){
    let f=i/220;
    const v=Math.sin(f*17+j*7)*.058+Math.cos(f*42-j*2)*.029+Math.sin(f*81+1.6*j)*.017+rnd(3*i+j)*.025;
    p.lineTo(w*f,floorY*(.77+j*.09+v*(1-j*.19)));
   }
   p.lineTo(w,floorY);p.fillStyle=ink(mix(base,tone,.045-j*.015),.36+.1*j);p.fill();
  }
 }
 const media=bg?surface(w/(o.blur>0?Math.max(1,o.blur/5):1),h/(o.blur>0?Math.max(1,o.blur/5):1)):null;
 const blur=bg&&o.blur>0?surface(media.width,media.height):null;
 function updateMedia(){
  composeBackdrop(media,bg,o);
  if(blur){
   const d=blur.getContext('2d'),rad=o.blur*scale*media.width/w;
   d.fillStyle=o.bg;d.fillRect(0,0,blur.width,blur.height);
   if('filter' in d){
    d.filter='blur('+rad+'px)';d.drawImage(media,0,0);d.filter='none';
   }else{
    // Downsampled, separable-looking multisample blur for browsers without canvas filters.
    const s=rad*.7;let sample=0;
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){d.globalAlpha=1/(++sample);d.drawImage(media,s*i,s*j)}
    d.globalAlpha=1;
   }
  }
 }
 if(bg&&!bg.video)updateMedia();
 const overlay=surface(w,h),u=overlay.getContext('2d');
 if(o.grid)for(const k of keys)if(!k.b){u.fillStyle=k.k%12===0?'#cedaff22':'#cedaff09';u.fillRect(Math.round(k.x-step*.5),0,Math.max(1,scale*.7),floorY)}
 if(o.stars){
  for(let i=1;i<=Math.round(230*o.density/100);i++){
   const x=rnd(i*51)*w,y=rnd(i*113)*floorY,r=(.23+Math.pow(rnd(i*1687),4)*1.22)*scale;
   const a=rnd(i*69)*.54+.1;
   u.fillStyle=ink(white,a);u.beginPath();u.arc(x,y,Math.max(.46,r),0,Math.PI*2);u.fill();if(i%15===0)glow(u,x,y,9*scale,9*scale,tone,.34);
  }
 }
 u.fillStyle=gradient(u,0,0,0,floorY,[[0,'#0000002d'],[.35,'#00000000'],[.85,'#00000000'],[1,'#06091849']]);u.fillRect(0,0,w,floorY);
 const ordered=keys.filter(k=>!k.b).concat(keys.filter(k=>k.b));
 function keyPaint(cx,q,note){
  const {x,b,w:ww,h:hh}=q,g=note?.shade,l=x-ww/2,y=0,m=Math.max(.6,.76*scale),pressed=!!note;
  if(!b){
   const depth=pressed?2.2*scale:0;
   const col=pressed?
    [[0,ink(mix(g,white,.82))],[.23,ink(mix(g,white,.31))],[.97,ink(g)],[1,ink(mix(g,[0,0,0],.33))]]:
    [[0,'#969eaf'],[.07,'#c9cfd8'],[.43,'#e1e4e9'],[.82,'#f9f9fb'],[.965,'#e7e7ed'],[.975,'#a1a4ae'],[1,'#757b87']];
   cx.fillStyle='#0c1019';cx.fillRect(l-.1,0,ww+.2,hh);
   rect(cx,l+m*.5,y+depth,ww-m,hh-depth-1,1.75*scale,gradient(cx,0,y,0,hh,col));
   cx.fillStyle=gradient(cx,l,0,l+ww,0,[[0,'#0407113b'],[.15,'#12172809'],[.66,'#ffffff00'],[.85,'#ffffff20'],[1,'#02061944']]);cx.fillRect(l+m*.5,y,ww-m,hh);
   if(o.octaves&&q.k%12===0){
    cx.font='650 '+Math.min(ww*.48,kh*.11,12*scale)+'px Body, sans-serif';cx.textAlign='center';cx.fillStyle=pressed?'#f3fbff':'#626a7d';cx.fillText('C'+(q.k/12-1),x,hh*.89);
   }
  }else{
   cx.fillStyle='#02051b4e';cx.fillRect(l+ww*.12,0,ww,hh*.98);
   rect(cx,l,0,ww,hh,1.85*scale,pressed?ink(mix(g,[0,0,0],.25)):'#050610');
   const col=pressed?[[0,ink(mix(g,white,.9))],[.22,ink(mix(g,white,.25))],[1,ink(g)]]:[[0,'#141825'],[.35,'#222634'],[.91,'#10131e'],[1,'#3d4351']];
   rect(cx,l+ww*.09,0,ww*.81,hh*.914,1.7*scale,gradient(cx,0,0,0,hh*.92,col));
   cx.fillStyle=pressed?'#ffffff8b':'#ffffff20';cx.fillRect(l+ww*.1,3*scale,ww*.06,hh*.84);
   cx.fillStyle='#ffffff30';cx.fillRect(l+ww*.16,hh*.907,ww*.65,Math.max(.5,scale*.5));
  }
 }
 const keybed=surface(w,kh),keyC=keybed.getContext('2d');
 if(o.keyboard)for(const k of ordered)keyPaint(keyC,k);
 const horizonSpeed=floorY*o.speed/320,interval=floorY/horizonSpeed;
 // Rounded-rectangle distance field with three isotropic penumbrae. One soft
 // silhouette per note: no stretched side highlights or distinct end caps.
 // Textures are sampled in *note* space and cached, not full-frame filters.
 const tiles=new Map(),colours=Array.from({length:25},(_,i)=>mix(left,right,i/24));
 let pixels=0;
 function halo(item){
  const {ww,hh,round,a,x,y,fade}=item;
  const detail=16,ht=clamp(Math.round(hh/ww*detail),2,760);
  const rad=Math.min(ht/2,Math.round(round/ww*detail*2)/2),toneID=a.tint;
  const hash=ht*1024+rad*64+toneID;
  let tile=tiles.get(hash);
  if(!tile){
   const pad=38,W=detail+2*pad,H=ht+2*pad;
   const canvas=surface(W,H),cc=canvas.getContext('2d'),im=cc.createImageData(W,H),img=im.data;
   const [r,g,b]=colours[toneID],hf=ht/detail;
   const f1=.50*Math.min(1,hf*3),f2=.29*Math.min(1,hf*1.8),f3=.118*Math.min(1,.9*hf);
   for(let j=0;j<Math.ceil(H/2);j++){
    const dy=pad+rad-j-.5;
    for(let i=0;i<W/2;i++){
     const dx=pad+rad-i-.5;
     const dist=Math.max(0,Math.sqrt(Math.max(0,dx)**2+Math.max(0,dy)**2)+Math.min(0,Math.max(dx,dy))-rad);
     const d2=dist*dist/(detail*detail);
     const v=Math.round(255*(f1*Math.exp(-d2*36)+f2*Math.exp(-d2*4.15)+f3*Math.exp(-d2*.82)));
     if(!v)continue;
     let n=(j*W+i)*4;
     img[n]=r;img[n+1]=g;img[n+2]=b;img[n+3]=v;
     n=(j*W+W-1-i)*4;
     img[n]=r;img[n+1]=g;img[n+2]=b;img[n+3]=v;
    }
    if(j!==H-1-j)img.copyWithin((H-1-j)*W*4,j*W*4,(j+1)*W*4);
   }
   cc.putImageData(im,0,0);tile={canvas,area:W*H};
   while(pixels+W*H>2300000&&tiles.size){
    const k=tiles.keys().next().value;pixels-=tiles.get(k).area;tiles.delete(k);
   }
   tiles.set(hash,tile);pixels+=tile.area;
  }
  const dx=ww*38/detail,dy=hh*38/ht;
  c.globalAlpha=fade*clamp(amount*(.74+a.v*.0031));
  c.drawImage(tile.canvas,x-dx,y-dy,ww+2*dx,hh+2*dy);
 }
 // Soft points, coloured mist and sparkling motes share a small feathered stamp.
 const stamps=new Map();
 function fleck(x,y,sx,sy,tint,lit,alpha){
  if(alpha<.004||sx<.1||sy<.1)return;
  const key=tint*3+lit;let img=stamps.get(key);
  if(!img){
   img=surface(48,48);const d=img.getContext('2d'),m=colours[tint],g=d.createRadialGradient(24,24,0,24,24,24);
   g.addColorStop(0,ink(mix(m,white,lit===2?.97:lit===1?.62:0)));
   g.addColorStop(.18,ink(mix(m,white,lit===2?.89:lit===1?.36:0),lit===2?.84:.82));
   g.addColorStop(.43,ink(mix(m,white,lit===2?.36:0),lit===2?.32:.31));
   g.addColorStop(.73,ink(m,.064));g.addColorStop(1,ink(m,0));
   d.fillStyle=g;d.fillRect(0,0,48,48);stamps.set(key,img);
  }
  c.globalAlpha=clamp(alpha);c.drawImage(img,x-sx,y-sy,sx*2,sy*2);c.globalAlpha=1;
 }
 const impact=o.impact||'mist',strength=o.sparks/100,SU=Math.max(.48,scale);
 const tau=Math.PI*2;
 const smooth=v=>{const x=clamp(v);return x*x*(3-2*x)};
 const riseAt=p=>1-(1-clamp(p))**1.85;
 const widthUnit=Math.min(step*1.12,34*SU);
 // The key state follows note-on/off, not the damper pedal. Every emitter is
 // a function of *score* time. We need neither a simulation warmup nor a
 // stream of random numbers carried from the previous frame.
 function hit(a,t,cap){
  if(impact==='off'||strength<=0)return;
  const age=t-a.s,held=a.e-a.s,release=Math.max(0,t-a.e);
  const v=a.voice,seed=v.seed,life=trail*v.life;
  if(age<0||release>=life)return;
  const tint=clamp(a.tint+Math.round(v.light*2),0,24),x=a.key.x;
  const vel=v.energy,detail=a.detail;
  const amp=strength*(.77+.51*vel)*(.99+.095*v.light)*(.69+.31*detail);
  const unit=widthUnit*(a.key.b?.90:1);
  const spread=unit*v.spread,drift=unit*v.drift;
  const rise=SU*clamp((102+24*vel)*v.height,78,176);
  const attack=Math.exp(-age*(7.5+1.6*v.twist));
  const breath=.87+.09*Math.sin(age*(2.36+v.twist)+v.phase)+.04*Math.sin(age*6.1-v.phase);
  const after=1-smooth(release/life),ring=age/life;
  const flash=amp*(.57+.22*vel)*(.74*breath+1.04*attack)*(1-smooth(release/Math.min(life,.43)));
  if(flash>.002){
   const flare=unit*(.8+.25*v.spread);
   fleck(x,floorY,flare*2.74,SU*48,tint,0,.59*flash);
   fleck(x,floorY,flare*1.44,SU*28,tint,1,.82*flash);
   fleck(x,floorY,flare*.88,SU*13,tint,2,.97*flash);
  }
  if(impact==='pulse'){
   // The initial wave has an echo. Quiet overlapping rings continue to
   // expand while held. Each succeeding wave has its own width and lean.
   const period=life*(.30+.092*fxRand(seed,0,46));
   const first=Math.max(0,Math.floor((age-life)/period)),last=Math.floor(Math.min(age,held)/period);
   const wave=(i,birth,level)=>{
    if(birth>held&&i!==0)return;
    const p=(age-birth)/(life*(.74+.22*fxRand(seed,i,43)));
    if(p<=0||p>=1)return;
    const u=riseAt(p),pulse=amp*level*smooth(p/.09)*Math.pow(1-p,1.64);
    const r=unit*(.29+(1.70+.58*v.spread)*u*(.78+.47*fxRand(seed,i,42)));
    const b=SU*4+rise*(.54+.26*fxRand(seed,i,44))*u;
    const xc=x+u*(drift*.61+unit*.64*(fxRand(seed,i,45)-.5));
    fleck(xc,floorY-SU*3,r*1.35,b*1.28,tint,0,pulse*.42);
    c.beginPath();c.ellipse(xc,floorY,r,b,0,Math.PI,tau);
    c.lineWidth=SU*(2.10-1.03*u)*v.size;
    c.strokeStyle=ink(mix(a.shade,white,.56+.16*v.light),pulse*.9);c.stroke();
   };
   for(let i=first;i<=last;i++)wave(i,(i+(i?.23*fxRand(seed,i,40):0))*period,i===0?1.3:.77);
   if(age<life*1.14)wave(0,life*.124,.60);
   return;
  }

  if(impact==='shafts'){
   // Fine columns rising from the key, with soft shafts behind them. Their
   // individual phases breathe independently; there is no texture animation.
   const up=riseAt(age/(.47*life)),drain=smooth(release/life);
   const beams=Math.max(3,Math.min(cap,Math.round((8+5*v.density)*detail)));
   const horizon=amp*after*(.82*breath+.24*attack);
   for(let i=0;i<beams;i++){
    const p=fxRand(seed,i,93),z=fxRand(seed,i,94),s=fxRand(seed,i,95);
    const sign=(i%2)?1:-1,tilt=drift*.43+sign*unit*(.11+.32*z);
    const foot=x+sign*unit*(.21+.76*p);
    const wave=.78+.22*Math.sin(age*(2.15+1.06*p)+tau*s);
    const height=rise*up*(.47+.94*z)*wave;
    if(height<.75)continue;
    const top=foot+tilt*up,baseY=floorY-drain*height*.56;
    const light=horizon*(.38+.65*wave)*(.38+.62*s);
    const shade=c.createLinearGradient(foot,baseY,top,floorY-height);
    shade.addColorStop(0,ink(mix(a.shade,white,.62),light*.88));
    shade.addColorStop(.23,ink(mix(a.shade,white,.21),light*.66));
    shade.addColorStop(.62,ink(a.shade,light*.26));shade.addColorStop(1,ink(a.shade,0));
    c.beginPath();c.moveTo(foot,baseY);c.lineTo(top,floorY-height);c.strokeStyle=shade;
    for(const [sz,opacity] of [[12,.12],[4,.28],[1,1]]){
     c.lineWidth=SU*sz*(.46+.76*p);c.globalAlpha=opacity;c.stroke();
    }
    c.globalAlpha=1;
   }
   return;
  }
  if(impact!=='mist'){
   // Each particle travels independently. Dust and sparks use round, sub-key
   // specks only: no ribbon, path connecting particles, or elongated sprite.
   const spark=impact==='spark',driftDust=impact==='ribbon',pearl=impact==='pearl';
   const limit=Math.ceil(cap*(spark?2.65:driftDust?1.76:pearl?.27:.35));
   const count=clamp(Math.round((spark?172:driftDust?110:pearl?13:19)*amp*v.density*detail),Math.min(limit,pearl?4:7),limit);
   const dots=Array.from({length:8},()=>[]);
   const flecks=driftDust||spark;
   function particle(serial,p,weight){
    if(p<=0||p>=1||weight<.004)return;
    const a1=fxRand(seed,serial,31),a2=fxRand(seed,serial,32),a3=fxRand(seed,serial,33);
    const az=fxRand(seed,serial,34),phase=fxRand(seed,serial,35)*tau,hue=fxRand(seed,serial,36);
    const side=a2<.5?-1:1,dx=(a2-.5)*2;
    const brightness=weight*smooth(p/.065)*Math.pow(1-p,spark?1.25:.89);
    const edge=x+side*unit*(.23+.44*az);
    if(flecks){
     let px,y,r,alpha;
     if(spark){
      // Fast, fine ballistic dust. A weak gravity term rounds off the last
      // portion of flight; opacity and size both fall continuously.
      const u=1-(1-p)**2.9;
      px=edge+(dx*spread*(.55+1.17*a3)+drift*.38)*u+SU*2.5*Math.sin(p*4+phase);
      y=floorY-1-rise*(.20+.65*a1)*(u-.21*p*p);
      r=Math.max(.37,SU*(.32+.61*hue)*(.84+.16*v.size)*(1-.56*p));
      alpha=brightness*(.75+.65*a3)*(.93+.07*Math.sin(p*12+phase));
     }else{
      // Loosely drifting motes: birth, rise, horizontal wandering and
      // lifetime are unrelated across particles, even within one note.
      const u=p*(1.41-.41*p);
      px=edge+u*(dx*spread*(.65+1.07*az)+drift*.75)+unit*(.10+.29*a3)*Math.sin(phase+p*(2.3+3.1*hue));
      y=floorY-1-rise*(.32+.96*a1)*u;
      r=Math.max(.45,SU*(.41+1.13*a3*a3)*(.80+.20*v.size)*(1-.40*p));
      alpha=brightness*(.95+.3*hue)*(.76+.24*Math.cos(phase+6*p));
      if(hue>.67)fleck(px,y,3.15*r,3.15*r,tint,1,alpha*.6);
     }
     const bin=Math.round(clamp(alpha)*8)-1;
     if(bin>=0)dots[bin].push(px,y,r);
     return;
    }
    if(pearl){
     const u=riseAt(p),px=edge+u*(drift*.68+dx*spread*1.13)+Math.sin(phase+p*5)*unit*.27;
     const y=floorY-rise*(.43+.80*a1)*u;
     const r=Math.max(1,SU*(1.5+4.1*hue*hue)*(.66+.38*v.size)*(.76+.49*u));
     fleck(px,y,1.65*r,1.65*r,tint,0,brightness*.47);
     c.lineWidth=Math.max(.45,SU*.81);
     c.strokeStyle=ink(mix(a.shade,white,.43),brightness*.73);
     c.beginPath();c.arc(px,y,r,0,tau);c.stroke();
     c.lineWidth=Math.max(.55,SU*1.16);c.strokeStyle=ink(white,brightness*.92);
     c.beginPath();c.arc(px,y,r*.84,3.52,4.31+hue*.31);c.stroke();
    }else{
     // Short, independently launched tapered strokes follow parabolic paths.
     const progress=1-(1-p)**2.33;
     const dx=side*spread*(.59+1.43*a3)+drift*.67;
     const dy=rise*(.42+.71*a1);
     const px=edge+progress*dx,y=floorY-progress*dy+dy*p*p*.28;
     const q=Math.max(0,p-(.039+.063*az)*(1-p*.68)),tail=1-(1-q)**2.33;
     const tx=edge+dx*tail,ty=floorY-dy*tail+dy*q*q*.28;
     if(Math.abs(tx-px)+Math.abs(ty-y)<.18)return;
     const color=c.createLinearGradient(tx,ty,px,y);
     color.addColorStop(0,ink(a.shade,0));color.addColorStop(.64,ink(a.shade,brightness*.77));
     color.addColorStop(1,ink(mix(a.shade,white,.95),brightness));
     c.strokeStyle=color;c.lineWidth=Math.max(.54,SU*(.8+hue*.74));
     c.beginPath();c.moveTo(tx,ty);c.lineTo(px,y);c.stroke();
     const m=SU*(2.4+1.66*hue);fleck(px,y,m,m,tint,2,brightness);
    }
   }
   const lifespan=life*(spark?.61:driftDust?.99:pearl?.93:.76);
   if(age<lifespan){
    const burst=Math.round(count*(spark?1:.82));
    for(let i=0;i<burst;i++){
     const delay=lifespan*.112*fxRand(seed,i,2),dur=lifespan*(.58+.30*fxRand(seed,i,3));
     particle(i,(age-delay)/dur,amp*(spark?1.67:1.35));
    }
   }
   const start=Math.min(.09,lifespan*.10);
   if(held>start&&age>start){
    for(let i=0;i<count;i++){
     const span=lifespan*(.58+.40*fxRand(seed,i,21)),offset=start+span*fxRand(seed,i,22);
     if(age<offset)continue;
     const gen=Math.floor((age-offset)/span),birth=offset+gen*span;
     if(birth>held)continue;
     const serial=(gen+1)*256+i;
     const level=amp*(.89+.29*fxRand(seed,serial,23))*smooth((birth-start)/Math.min(.17,lifespan*.20));
     particle(serial,(age-birth)/span,level*(spark?1.34:1));
    }
   }
   if(flecks)for(let i=0;i<8;i++){
    const group=dots[i];if(!group.length)continue;
    c.fillStyle=ink(mix(a.shade,white,spark?.61+.04*i:.31+.082*i),(i+1)/8);c.beginPath();
    for(let k=0;k<group.length;k+=3){
     const px=group[k],py=group[k+1],r=group[k+2];c.moveTo(px+r,py);c.arc(px,py,r,0,tau);
    }
    c.fill();
   }
   return;
  }
  // Preserve the original star mist exactly: same hash lanes, gain, density,
  // twinkle and envelopes, independent of the new dust and spark emitters.
  const mist=true;
  const count=clamp(Math.round(54*amp*v.density*detail),9,74);
  // Each lane carries *one* live particle at most. Generations are computed
  // directly, even after a seek ten minutes into a note. An initial transient
  // is independent of the ongoing, phase-staggered lower-energy stream.
  function mote(serial,p,amplitude){
   if(p<=0||p>=1||amplitude<=.002)return;
   const b=fxRand(seed,serial,15),j=fxRand(seed,serial,16),d=fxRand(seed,serial,17),q=fxRand(seed,serial,18);
   const u=riseAt(p),fade=amplitude*smooth(p/.10)*(1-p)**.94;
   const r=Math.max(1.52,SU*(1.93+3.85*d)*(.32+.73*v.size)*(1-p*.34));
   {
    const side=j>.5?1:-1,accel=mist?u:1-(1-p)**2.45;
    const x1=x+side*unit*.45+drift*accel+(j-.5)*spread*(.55+accel*(mist?3.1:2.84))+Math.sin(p*6*v.twist+q*tau)*unit*(mist?.38:.115);
    const y=floorY-SU*1.4-rise*accel*(.23+(mist?.94:.68)*b);
    const twinkle=.58+.42*Math.sin(q*23+p*16);
    if(mist&&serial%5===0){
     const size=SU*(15+28*p+9*q)*v.size;fleck(x1,y,size,size*1.24,tint,0,fade*.146);
    }else{
     fleck(x1,y,r,r*(mist?1:1.78),tint,2,fade*(mist?.31+.86*twinkle:1));
     if(mist&&twinkle>.76)fleck(x1,y,r*3.2,r*3.2,tint,1,fade*(twinkle-.76)*1.37);
    }
   }
  }
  const burst=Math.min(Math.round(count*.82),cap);
  if(ring<1)for(let k=0;k<burst;k++){
   const delay=.105*fxRand(seed,k,2),duration=.53+.36*fxRand(seed,k,3);
   mote(k,(ring-delay)/duration,amp*1.34);
  }
  const start=Math.min(.13,life*.14);
  if(held<=start||age<=start)return;
  for(let k=0;k<Math.min(count,cap);k++){
   const span=life*(.51+.48*fxRand(seed,k,21)),offset=start+span*fxRand(seed,k,22);
   if(age<offset)continue;
   const gen=Math.floor((age-offset)/span),birth=offset+gen*span;
   if(birth>held)continue; // no new material after release; old motes still fade
   const serial=(gen+1)*96+k;
   const gain=amp*(.98+.22*fxRand(seed,serial,23))*smooth((birth-start)/Math.min(.24,life*.26));
   mote(serial,(age-birth)/span,gain);
  }
 }
 // Ambient divider: its inputs are the clock, palette and visual controls only.
 // All offsets are analytic, so a seek or a different export FPS cannot reset it.
 const strike=(()=>{
  const rail=o.rail||'silk',alpha=clamp((o.railIntensity??77)/100);
  if(rail==='off'||!alpha)return ()=>{};
  const line=Math.max(.38,SU*(o.railWidth??1.7)),rate=clamp((o.railFlow??100)/100,0,2);
  const unit=Math.max(.26,scale),rim=unit*1.6+line,beam=SU*11+line*6;
  const edge=gradient(c,0,0,w,0,[[0,ink(mix(left,white,.45))],[.55,ink(mix(tone,white,.75))],[1,ink(mix(right,white,.45))]]);
  const haze=gradient(c,0,floorY-beam,0,floorY+beam,[[0,ink(tone,0)],[.30,ink(tone,.05)],[.42,ink(tone,.23)],[.5,ink(tone,.56)],[.58,ink(tone,.23)],[.70,ink(tone,.05)],[1,ink(tone,0)]]);
  // The broad silk sheen and the narrow pearly reflections move in counterpoint.
  function silk(s){
   for(let i=0;i<5;i++){
    const z=.5+.43*Math.cos(i*2.43+s*.39),u=(i+.47)/5+.096*Math.sin(s*.35+i*2.18)+.027*Math.sin(s*.84-i);
    const x=w*u,tint=3+i*4;
    fleck(x,floorY,w*(.107+.043*z),rim*(3.6+z),tint,0,alpha*(.3+.14*z));
    fleck(x,floorY,w*(.057+.028*z),rim*(1.5+.25*z),tint,2,alpha*(.49+.35*z));
   }
  }
  // Bake two horizontally seamless bands of light. During playback each costs
  // one cropped blit, including at 4K. No full-canvas blur or pixel readback.
  function curtain(j){
   const W=640,H=60,can=surface(W*2,H),cc=can.getContext('2d');
   const texture=cc.createImageData(W*2,H),data=texture.data;
   for(let i=0;i<W;i++){
    const p=tau*i/W,t=p+1.54*j,warp=2.4*Math.sin(3*t)+1.6*Math.sin(5*t);
    const fold=.5+.26*Math.cos(3*t+warp*.34)+.24*Math.sin(7*t+warp*.28);
    const light=.38+.62*(.5+.5*Math.cos(2*t-1.2*Math.sin(4*t)));
    const filament=.74+.16*Math.sin(53*t+warp*4)+.1*Math.cos(109*t+warp*7);
    const col=mix(mix(left,right,.5+.5*Math.cos(t+j)),white,j?.24:.055);
    const bottom=.04+.22*fold,rise=.14+.26*(1-fold);
    for(let y=0;y<H;y++){
     const v=1-y/H,d=v-bottom;
     const fade=d<0?Math.exp(-d*d*180):Math.exp(-d/rise)*(1-v*v);
     const a=Math.round(255*light*fade*(.61*filament+.19*Math.exp(-d*d*480)));
     const offset=(y*2*W+i)*4;
     for(const idx of [offset,offset+4*W]){
      data[idx]=col[0];data[idx+1]=col[1];data[idx+2]=col[2];data[idx+3]=a;
     }
    }
   }
   cc.putImageData(texture,0,0);
   return can;
  }
  const curtains=rail==='aurora'?[curtain(0),curtain(1)]:null;
  function aurora(s){
   for(let j=0;j<2;j++){
    const f=s*(j?-.021:.013)+.36*j,H=(44*unit+line*3)*(j?.64:1.1)*(1+.08*Math.sin(s*.57+j*2.4));
    c.globalAlpha=alpha*(j?.82:1);
    c.drawImage(curtains[j],(f-Math.floor(f))*640,0,640,60,0,floorY-H,w,H);
   }
  }
  const laces=rail==='filigree'?[.25,.77,.42].map(d=>gradient(c,0,0,w,0,
   [[0,ink(mix(left,white,d),.71)],[.26,ink(mix(tone,white,1-d),.96)],[.62,ink(mix(right,white,d),.58)],[1,ink(mix(tone,white,1-d),.91)]])):null;
  function filigree(s){
   const amp=12.5*unit+line*1.3;
   for(let j=0;j<3;j++){
    const a=j*tau/3;
    c.beginPath();
    for(let k=0;k<=160;k++){
     const u=k/160,b=u*tau;
     const weave=3.2*b+.78*Math.sin(1.6*b+s*.32)-s*.91;
     const drift=.53+.33*Math.sin(weave+a)+.13*Math.cos(5.2*b+a*1.6+s*.62);
     const y=floorY-amp*drift;
     if(k)c.lineTo(w*u,y);else c.moveTo(0,y);
    }
    c.strokeStyle=laces[j];c.lineWidth=unit*3+line;c.globalAlpha=alpha*.135;c.stroke();
    c.lineWidth=Math.max(.48,unit*.49+line*(j===1?.37:.22));c.globalAlpha=alpha*(j===1?.95:.73);c.stroke();
   }
  }
  const motes=rail==='dust'?Array.from({length:112},(_,i)=>{
   const u=(i+rnd(i*29+17))/112,z=rnd(i*31+712);
   return {u,z,p:rnd(i*37+267)*tau,h:Math.pow(rnd(i*41+12),2),tint:Math.round(24*u),radius:Math.max(.88,unit*(1.1+2.28*z*z)+.26*line)};
  }):null;
  function dust(s){
   for(const m of motes){
    const theta=m.p+s*(.33+m.z*.62),shine=.5+.5*Math.sin(m.p*2.75+s*(.51+m.h*1.5));
    const x=w*(m.u+.014*Math.sin(theta)),y=floorY-rim*.54-(22*unit+line*2)*m.h*(.74+.24*Math.cos(theta));
    const a=alpha*(.26+.71*shine)*(.63+.55*m.z);
    if(m.z>.78)fleck(x,y,m.radius*3.6,m.radius*3.6,m.tint,0,a*.38);
    fleck(x,y,m.radius,m.radius,m.tint,m.z>.31?2:1,a);
   }
  }
  const decor=rail==='aurora'?aurora:rail==='filigree'?filigree:rail==='dust'?dust:silk;
  return t=>{
   c.save();c.globalAlpha=alpha;
   c.fillStyle=haze;c.fillRect(0,floorY-beam,w,2*beam);
   c.fillStyle=edge;c.fillRect(0,floorY-line*.5,w,line);
   c.globalAlpha=1;c.globalCompositeOperation='screen';decor(t*rate);
   c.restore();
  };
 })();


 const caption=o.titleOn&&o.caption?.trim();let lastFrame=-1;
 return function paint(t){
  if(bg){
   if(bg.video&&!bg.el.seeking&&bg.el.readyState>=2&&bg.el.currentTime!==lastFrame){updateMedia();lastFrame=bg.el.currentTime}
   c.drawImage(blur||media,0,0,w,h);
   c.fillStyle=ink([0,0,0],o.dark/100);c.fillRect(0,0,w,h);
  }else c.drawImage(stock,0,0);
  c.drawImage(overlay,0,0);
  const on=new Map(),a0=upper(envelope,t-1e-6),a1=upper(notes,t+interval+.02);
  c.save();c.beginPath();c.rect(0,0,w,floorY);c.clip();
  if(o.stars)for(let i=0;i<o.density*.38;i++){
   const x=w*rnd(97*i+44),y=floorY*(1-(rnd(19*i+19)+t*.014*(.43+rnd(17*i)))%1);
   glow(c,x,y,2.6*scale,2.6*scale,white,.24+.20*Math.sin(t+i*7));
  }
  // First the complete light field, then the opaque cores: stacked chords
  // retain sharp outlines, instead of later glows bleaching their neighbors.
  const visible=[];
  for(let i=a0;i<a1;i++){
   const a=notes[i],q=a.key;
   if(a.e<t||!q)continue;
   const end=floorY-(a.s-t)*horizonSpeed,top=floorY-(a.e-t)*horizonSpeed;
   const ww=Math.max(1.55,step*(q.b?.56:.83)*o.thickness/100);
   const bottom=Math.min(end,floorY+ww*3),y=Math.max(-ww*3,Math.min(end-5*scale,top+2*scale));
   const hh=bottom-y,x=q.x-ww*.5,round=Math.min(hh*.5,ww*.37,7*scale);
   if(a.s<=t)on.set(a.k,a);
   if(hh<.02)continue;
   const fade=clamp((end+ww*.9)/Math.max(44*scale,floorY*.14));
   visible.push({a,x,y,ww,hh,round,fade});
  }
  if(amount>0){
   c.globalCompositeOperation='screen';
   for(const item of visible)halo(item);
   c.globalCompositeOperation='source-over';
  }
  for(const {a,x,y,ww,hh,round,fade} of visible){
   c.globalAlpha=fade;
   const g=a.shade,b=clamp(body*(.85+a.v*.00165));
   rect(c,x,y,ww,hh,round,gradient(c,x,0,x+ww,0,[
    [0,ink(mix(g,white,.18+b*.38))],[.16,ink(mix(g,white,b*.84+.12))],
    [.43,ink(mix(g,white,.12+.90*b))],[.8,ink(mix(g,white,.05+.89*b))],[1,ink(mix(g,white,.12+b*.44))]]));
  }
  c.restore();
  if(o.keyboard){
   c.drawImage(keybed,0,floorY);
   c.save();c.translate(0,floorY);
   for(const [k,a] of on)if(!a.key.b)keyPaint(c,a.key,a);
   // Restore only the neighboring sharps that a pressed white key painted over.
   for(const q of keys)if(q.b&&(on.has(q.k)||on.has(q.k-1)||on.has(q.k+1)))keyPaint(c,q,on.get(q.k));
   c.restore();
  }
  // At most one sustained emitter per physical key, plus the latest 48
  // fading releases, even when tracks duplicate or rapidly retrigger notes.
  const emitters=Array.from(on.values()),end=upper(notes,t);
  let tails=0;
  for(let i=end-1;i>=a0&&tails<48;i--){
   const a=notes[i];
   if(a.e>=t||!a.key||t-a.e>Math.max(.96,trail*a.voice.life))continue;
   emitters.push(a);tails++;
  }
  strike(t);
  c.save();c.globalCompositeOperation='screen';c.lineJoin='round';c.lineCap='round';
  const cap=Math.min(74,Math.floor(1280/Math.max(1,emitters.length)));
  for(const a of emitters)hit(a,t,cap);
  c.restore();
  if(caption){
   const textSize=Math.max(14,33*scale);c.textAlign='left';c.font='500 '+textSize+'px Book, Georgia, serif';
   c.shadowBlur=10*scale;c.shadowColor='#000';c.fillStyle='#f0f4fceb';c.fillText(caption,w*.048,Math.max(h*.105,textSize*1.55),w*.83);c.shadowBlur=0;
  }
  if(o.pedal){
   const val=pedalAt(score,t);c.fillStyle='#03081796';rect(c,w*.04,floorY-37*scale,100*scale,24*scale,7*scale,'#05091899');
   c.textAlign='left';c.font='700 '+12*scale+'px Body, sans-serif';c.fillStyle='#f3f7ff';c.fillText('PED',w*.04+9*scale,floorY-21*scale);
   rect(c,w*.04+41*scale,floorY-27*scale,51*scale,4*scale,2*scale,'#ffffff45');rect(c,w*.04+41*scale,floorY-27*scale,51*scale*val/127,4*scale,2*scale,ink(mix(tone,white,.4)));
  }
 };
}
