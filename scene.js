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
  return {...a,i,shade:mix(left,right,d),key:byKey.get(a.k)};
 });
 // An upper envelope allows logarithmic skipping even over very long held notes.
 const envelope=[];let max=-1;
 for(const a of notes){max=Math.max(max,a.e,a.s+1.45);envelope.push({s:max})}
 const stock=surface(w,h),p=stock.getContext('2d');
 p.fillStyle=gradient(p,0,0,w,h,[[0,ink(mix(base,left,.033))],[.6,o.bg],[1,ink(mix(base,right,.04))]]);
 p.fillRect(0,0,w,h);
 if(o.aurora){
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
 const horizon=surface(w,Math.ceil(90*scale));const hc=horizon.getContext('2d');
 hc.fillStyle=gradient(hc,0,0,0,horizon.height,[[0,ink(tone,0)],[.45,ink(tone,.12)],[.48,ink(tone,.68)],[.5,'#f5fbff'],[.52,ink(tone,.65)],[.56,ink(tone,.07)],[1,ink(tone,0)]]);hc.fillRect(0,0,w,horizon.height);
 const horizonSpeed=floorY*o.speed/320,interval=floorY/horizonSpeed;
 const sparkList=Array.from({length:128},(_,i)=>[rnd(407+i),rnd(8217+i),rnd(24+i),rnd(55+i),rnd(625+i)]);
 const particles=(a,age)=>{
  const q=a.key,g=a.shade;
  const count=Math.floor(o.sparks*.39*(.52+a.v/127*.75)),seed=a.i*13;
  if(age<0||age>1.42)return;
  for(let i=0;i<count;i++){
   const [f,j,l,d,m]=sparkList[(i+seed)%128],duration=.36+f*.88,delay=l*.14,pct=(age-delay)/duration;
   if(pct<=0||pct>=1)continue;
   const x=q.x+(j-.5)*step*(.55+pct*2.3)+Math.sin(pct*5+m*6)*step*.09,y=floorY-scale*(2+(1-(1-pct)**2)*(19+80*d))*.99;
   const radius=scale*(.45+1.35*m)*(1-pct*.66);
   c.fillStyle=ink(mix(g,white,m),Math.sin(Math.sqrt(pct)*Math.PI)*.87);c.fillRect(x-radius,y-radius,Math.max(.8,2*radius),Math.max(.8,2*radius));
  }
 };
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
  for(let i=a0;i<a1;i++){
   const a=notes[i],q=a.key,g=a.shade;
   if(a.e<t||!q)continue;
   const bot=floorY-(a.s-t)*horizonSpeed,top=floorY-(a.e-t)*horizonSpeed;
   const hh=Math.max(5*scale,bot-top-2*scale),ww=Math.max(2,step*(q.b?.56:.83)*o.thickness/100);
   const y=bot-hh,x=q.x-ww*.5,round=Math.min(ww*.35,5.3*scale);
   if(a.s<=t)on.set(a.k,a);
   const luminous=clamp(.58+a.v/250);
   c.globalAlpha=clamp((bot+12*scale)/Math.max(44*scale,floorY*.14),.18,1);
   if(amount>0){
    const edge=ww*(.38+amount*.87);
    c.fillStyle=gradient(c,x-edge,0,x+ww+edge,0,[[0,ink(g,0)],[.22,ink(g,.15*amount)],[.4,ink(g,.51*amount)],[.6,ink(g,.51*amount)],[.78,ink(g,.15*amount)],[1,ink(g,0)]]);
    c.fillRect(x-edge,y,ww+edge*2,hh);
    glow(c,q.x,y,edge+ww*.5,edge*.6,g,.34*amount);
    glow(c,q.x,bot,edge+ww*.5,edge*.66,g,.37*amount);
    c.shadowColor=ink(g,.89);c.shadowBlur=8*scale*amount;
   }
   rect(c,x,y,ww,hh,round,gradient(c,x,0,x+ww,0,[[0,ink(mix(g,white,.19+body*.4),luminous)],[.18,ink(mix(g,white,body*.9+.09))],[.67,ink(mix(g,white,body*.79+.11))],[1,ink(mix(g,white,.38*body+.15))]]));
   c.shadowBlur=0;c.globalAlpha=1;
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
  c.globalAlpha=Math.min(1,.28+.75*amount);c.drawImage(horizon,0,floorY-horizon.height/2);c.globalAlpha=1;
  c.fillStyle=ink(mix(white,tone,.24),.95);c.fillRect(0,floorY-1.1*scale,w,Math.max(1,1.9*scale));
  c.save();c.globalCompositeOperation='lighter';
  for(let i=a0;i<a1;i++){
   const a=notes[i],age=t-a.s;
   if(age<0||!a.key)continue;
   const x=a.key.x,g=a.shade;
   const energy=clamp((a.e-t+.24)/.24)*(.39+.52*(a.v/127)+.7*Math.exp(-age*7))*amount;
   if(energy>0){
    glow(c,x,floorY,step*3.9,scale*53,g,.47*energy);glow(c,x,floorY,step*1.45,scale*31,g,.92*energy);glow(c,x,floorY,step*1.1,scale*12,white,.72*energy);
   }
   if(o.sparks>0)particles(a,age);
  }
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
