/* Nocturne • local MIDI playback. No instrument banks or external scripts.
 * Inputs: Standard MIDI Files type 0/1 with a PPQ time division. The worker
 * produces 48 kHz stereo PCM from a small, deterministic oscillator bank. */
'use strict';
const SR=48000;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const send=(type,fields={},transfer=[])=>postMessage({type,...fields},transfer);
function requireValid(ok,msg){ if(!ok) throw Error(msg) }
let score;

function readScore(bytes){
  requireValid(bytes && bytes.byteLength>=14 && bytes.byteLength<=8*1024*1024,'Chọn tệp MIDI có dung lượng tối đa 8 MB.');
  const dv=new DataView(bytes),raw=new Uint8Array(bytes);
  requireValid(dv.getUint32(0)===0x4d546864&&dv.getUint32(4)===6,'Tệp này không có phần đầu MIDI hợp lệ.');
  const count=dv.getUint16(10),division=dv.getUint16(12),sorted=[];
  requireValid(dv.getUint16(8)<=1&&division>0&&division<32768,'Hãy dùng MIDI loại 0 hoặc 1, theo nhịp PPQ.');
  requireValid(count>0&&count<=256,'Số track MIDI nằm ngoài giới hạn 1–256.');
  let pos=14,end=14,total=0;
  const bad='Tệp MIDI bị thiếu hoặc hỏng dữ liệu.';
  function byte(){ if(pos>=end) throw Error(bad); return raw[pos++] }
  function data(){const x=byte(); if(x>127)throw Error(bad);return x}
  function vlen(){let n=0;for(let j=0;j<4;j++){const x=byte();n=n*128+(x&127);if(x<128)return n}throw Error(bad)}
  for(let tr=0;tr<count;tr++){
    requireValid(pos+8<=bytes.byteLength&&dv.getUint32(pos)===0x4d54726b,bad);
    end=pos+8+dv.getUint32(pos+4);pos+=8;requireValid(end<=bytes.byteLength,bad);
    let tick=0,lastStatus=0;
    while(pos<end){
      requireValid(++total<=250000,'Tệp có quá nhiều sự kiện. Hãy thử một đoạn ngắn hơn.');
      tick+=vlen();
      let status=byte();
      if(status<128){ if(!lastStatus)throw Error(bad);status=lastStatus;--pos }
      if(status<240){
        lastStatus=status;
        const kind=status&240,c=status&15,a=data(),b=kind===192||kind===208?0:data();
        if(kind===128||kind===144||kind===176||kind===224)sorted.push({tick,tr,kind,c,a,b});
      }else{
        lastStatus=0;
        if(status!==255&&status!==240&&status!==247)throw Error(bad);
        const type=status===255?byte():-1,len=vlen();
        if(pos+len>end)throw Error(bad);
        if(type===81&&len===3){
          const tempo=raw[pos]*65536+raw[pos+1]*256+raw[pos+2];
          requireValid(tempo>0,'Tempo MIDI không hợp lệ.');
          sorted.push({tick,tr,kind:81,a:tempo});
        }
        pos+=len;
        if(type===47){pos=end;break}
      }
    }
  }
  sorted.sort((a,b)=>a.tick-b.tick);
  const events=[],notes=[],open=new Map(),pedals=Array.from({length:16},()=>[]),tracks=new Set();
  let last=0,pedalCount=0,tempo=120,us=500000,prev=0,seconds=0,tempoChanges=1,prevTempoTick=0;
  for(const {tick,tr,kind,c,a,b} of sorted){
    seconds+=(tick-prev)*us/1e6/division;prev=tick;
    requireValid(Number.isFinite(seconds)&&seconds>=0&&seconds<=1800,'Tệp quá dài hoặc thời gian trong MIDI không hợp lệ.');
    if(kind===81){
      if(tick!==prevTempoTick)tempoChanges++;prevTempoTick=tick;us=a;if(!notes.length)tempo=60e6/us;continue;
    }
    if(kind===144&&b>0){
      requireValid(notes.length<65000,'Tệp có hơn 65.000 nốt. Hãy chia bài thành từng đoạn.');
      const k=c*128+a,n={s:seconds,e:seconds+.35,k:a,v:b,c,tr};
      if(!open.has(k))open.set(k,{notes:[],head:0});
      open.get(k).notes.push(n);notes.push(n);tracks.add(tr);last=seconds;
    }else if(kind===128||kind===144){
      const k=c*128+a,q=open.get(k);
      if(q){q.notes[q.head++].e=seconds;if(q.head===q.notes.length)open.delete(k);last=seconds}
    }else if(kind===176&&a===64){pedals[c].push({s:seconds,v:b});pedalCount++;last=seconds}
    else if(kind===176&&[7,10,11,66,67].includes(a))events.push({s:seconds,t:2,c,a,b});
    else if(kind===224)events.push({s:seconds,t:3,c,a:(b<<7)|a});
  }
  requireValid(notes.length>0,'Không tìm thấy nốt nhạc trong MIDI.');
  for(const {notes:q,head} of open.values())for(let i=head;i<q.length;i++)q[i].e=Math.max(last,q[i].s+.48);
  const duration=Math.max(last,notes.at(-1).s+.5);
  requireValid(duration<=600,'Bản nhạc dài hơn 10 phút. Hãy chia bài thành từng đoạn.');
  for(const n of notes){n.e=Math.max(n.s+.012,n.e);while(n.k<21)n.k+=12;while(n.k>108)n.k-=12;}
  return {events,notes,pedals,duration,summary:{duration:duration+3,notes,pedals,tracks:tracks.size,tempo:Math.round(tempo),tempoChanges,pedalCount}};
}
function playbackEvents(s){
  const events=s.events.filter(e=>e.s<=s.duration);
  const next=new Map();
  // Sustain keeps the sound ringing, but the key in the picture lifts on the physical note-off.
  const up=s.pedals.map(list=>{
    let stop=s.duration;const result=[];
    for(let i=list.length-1;i>=0;i--){
      if(list[i].v<64)stop=list[i].s;result[i]=stop;
    }return result;
  });
  for(let i=s.notes.length-1;i>=0;i--){
    const n=s.notes[i], key=n.c*128+n.k, p=s.pedals[n.c];let end=n.e;
    let lo=0,hi=p.length;
    while(lo<hi){const j=(lo+hi)>>>1;if(p[j].s<=end)lo=j+1;else hi=j}
    if(lo){
      const v=p[lo-1].v;
      if(v>=64)end=Math.max(end,up[n.c][lo-1]);
      else if(v>0)end+=Math.min(.9,Math.max(0,(p[lo]?.s??s.duration)-end))*(v/64)**1.5;
    }
    end=Math.min(end,next.get(key)??Infinity);next.set(key,n.s);
    if(end<=n.s)continue;
    events.push({s:n.s,t:1,c:n.c,a:n.k,b:n.v},{s:end,t:0,c:n.c,a:n.k});
  }
  // Process releases before re-strikes, but make same-tick controller
  // values (especially soft pedal) available before a new hammer attack.
  const order=[0,2,1,1];
  events.sort((a,b)=>a.s-b.s||order[a.t]-order[b.t]);return events;
}

// Each row is a decaying partial: [ratio, alignment, relative strength, decay in seconds].
// The quiet split strings make gentle beating; no delay-locked or sampled attacks.
const VOICES={
  piano:{level:1,attack:.0028,release:.042,room:.115,partials:[
    [1,0,.78,1.57],[1.00118,.15,.24,1.92],[2.0004,.55,.48,.72],
    [3.0015,1.04,.29,.51],[4.004,.25,.095,.36],[5.008,.42,.145,.25],
    [7.021,.9,.066,.15],[9.046,.35,.039,.087],[12.11,.04,.023,.052]]},
  felt:{level:1.07,attack:.007,release:.058,room:.16,partials:[
    [1,.03,.82,1.15],[.99888,.23,.23,1.72],[2.0004,.38,.32,.48],
    [3.0012,.8,.13,.34],[4.004,.32,.06,.22],[6.012,1.2,.046,.094]]},
  electric:{level:.93,attack:.005,release:.08,room:.16,partials:[
    [1,.1,.80,1.99],[.997,.32,.24,2.2],[1.004,.4,.13,1.9],
    [2.005,1,.195,.65],[3.012,1.3,.22,.21],[5.033,.05,.083,.079],[7.04,.8,.039,.12]]},
  glass:{level:.92,attack:.003,release:.26,room:.21,partials:[
    [1,.04,.78,1.01],[1.0022,.2,.24,1.14],[2.005,.35,.28,1.51],
    [2.756,.15,.32,.93],[4.073,.3,.17,.57],[5.406,0,.13,.29],[6.82,.12,.043,.16]]}
};
function oscillator(hz,phase,level,tau){
  const a=2*Math.PI*hz/SR,r=Math.exp(-1/(SR*tau));
  return {x:Math.sin(phase)*level,y:Math.cos(phase)*level,a,r,re:r*Math.cos(a),im:r*Math.sin(a)};
}
function voice(e,ch,preset){
  const v=e.b/127,k=e.a,hz=440*2**((k-69)/12);
  const decay=clamp(2**((60-k)/29),.31,2.05);
  const bright=(.41+.76*v)*(ch.soft?.62:1),parts=[];
  for(const [ratio,phase,amount,tau] of preset.partials){
    if(hz*ratio>19800)continue; // Includes headroom for the standard +2 bend.
    const colour=ratio<1.1?1:bright**(ratio<3?1:1.8);
    const level=amount*colour*(k<=39&&ratio>=1.9?1.25:1);
    parts.push(oscillator(hz*ratio,phase,level,tau*decay));
  }
  const v0={ch,n:k,parts,atk:1/(SR*preset.attack),env:0,release:Math.exp(-1/(SR*preset.release*clamp(decay,.7,1.7))),
    off:false,held:false,released:false,vol:.312*preset.level*(ch.soft?.66:1)*v*(.62+.38*v),
    l:0,r:0,age:0};
  bendVoice(v0);return v0;
}
function bendVoice(v){
  for(const p of v.parts){
    p.re=p.r*Math.cos(p.a*v.ch.bend);p.im=p.r*Math.sin(p.a*v.ch.bend);
  }
}
// Render voices in bounded blocks. Exact frame numbers determine onset, release
// and controller changes; retaining phase and level across blocks lets the player
// switch from live chunks to the complete export buffer without an audible join.
function engine(s,timbre){
  const p=Object.hasOwn(VOICES,timbre)?VOICES[timbre]:VOICES.piano;
  const channels=Array.from({length:16},()=>({volume:1,expression:1,pan:0,bend:1,soft:false,sostenuto:false}));
  const events=playbackEvents(s),voices=[],temp=new Float32Array(1024);
  const size=Math.ceil(s.summary.duration*SR);
  let cursor=0,pos=0,peak=0;
  const len=[1559,1871,2081,2393],delay=len.map(n=>new Float32Array(n)),idx=[0,0,0,0],damp=[0,0,0,0];
  function event(e){
    const ch=channels[e.c];
    if(e.t===1){
      if(voices.length>=128){
        let i=voices.findIndex(v=>v.released);if(i<0)i=0;voices.splice(i,1);
      }
      voices.push(voice(e,ch,p));
    }else if(e.t===0){
      for(const v of voices)if(v.ch===ch&&v.n===e.a&&!v.off){v.off=true;if(!v.held)v.released=true}
    }else if(e.t===2){
      if(e.a===7)ch.volume=e.b/100;
      if(e.a===10)ch.pan=(e.b-64)/64;
      if(e.a===11)ch.expression=e.b/127;
      if(e.a===67)ch.soft=e.b>=64;
      if(e.a===66&&ch.sostenuto!==(e.b>=64)){
        ch.sostenuto=e.b>=64;
        for(const v of voices)if(v.ch===ch){
          if(ch.sostenuto&&!v.off)v.held=true;
          if(!ch.sostenuto&&v.held){v.held=false;if(v.off)v.released=true}
        }
      }
    }else if(e.t===3){
      ch.bend=2**((e.a-8192)/49152);for(const v of voices)if(v.ch===ch)bendVoice(v);
    }
  }
  function mixVoice(v,L,R,start,n){
    temp.fill(0,0,n);
    let alive=false;
    for(const q of v.parts){
      let x=q.x,y=q.y;
      if(Math.abs(x)+Math.abs(y)<.000015)continue;
      alive=true;const re=q.re,im=q.im;
      for(let j=0;j<n;j++){
        temp[j]+=x; const z=x*re+y*im; y=y*re-x*im; x=z;
      }
      q.x=x;q.y=y;
    }
    if(!alive)return false;
    const pan=clamp((v.n-62)/160+v.ch.pan,-1,1),level=v.vol*v.ch.volume*v.ch.expression;
    const gl=level*Math.sqrt(1-pan),gr=level*Math.sqrt(1+pan);
    let l=v.age?v.l:gl,r=v.age?v.r:gr,env=v.env;
    const dl=(gl-l)/n,dr=(gr-r)/n,attack=v.atk,rel=v.release,off=v.released;
    for(let j=0;j<n;j++){
      env=off?env*rel:Math.min(1,env+attack);
      const q=temp[j]*env;l+=dl;r+=dr;L[start+j]+=q*l;R[start+j]+=q*r;
    }
    v.env=env;v.l=gl;v.r=gr;v.age+=n;
    return !(off&&env<.00004);
  }
  function room(L,R,start){
    // Small stereo room plus a smooth, stereo-linked overload knee. The gain
    // below the knee stays linear, preserving MIDI dynamics even on a single note.
    const wet=p.room;
    for(let i=0;i<L.length;i++){
      const x=L[i],y=R[i],dry=.21*(x+y);
      let sum=0;
      for(let k=0;k<4;k++){damp[k]+=.55*(delay[k][idx[k]]-damp[k]);sum+=damp[k]}
      sum*=.5;
      for(let k=0;k<4;k++){
        delay[k][idx[k]]=(k&1?-dry:dry)+.73*(sum-damp[k]);
        if(++idx[k]===len[k])idx[k]=0;
      }
      const l=x+wet*(damp[0]-damp[1]+damp[3]),r=y+wet*(damp[2]-damp[3]+damp[1]);
      const a=Math.max(Math.abs(l),Math.abs(r)),excess=a-.52;
      // Bound samples below ~−1.72 dBFS, with some AAC/Opus headroom.
      const g=(a>.52?(.52+.30*excess/(.30+excess))/a:1)*Math.min(1,(size-start-i)/(.16*SR));
      L[i]=l*g;R[i]=r*g;peak=Math.max(peak,a*g);
    }
  }
  function render(length){
    const start=pos,end=Math.min(size,pos+length),L=new Float32Array(end-pos),R=new Float32Array(end-pos);
    while(pos<end){
      while(cursor<events.length&&Math.round(events[cursor].s*SR)<=pos)event(events[cursor++]);
      const next=cursor<events.length?Math.round(events[cursor].s*SR):end;
      const n=Math.min(end-pos,next-pos,temp.length);
      for(let i=voices.length-1;i>=0;i--)if(!mixVoice(voices[i],L,R,pos-start,n))voices.splice(i,1);
      pos+=n;
    }
    room(L,R,start);return {start,L,R};
  }
  return {render,size,get cursor(){return pos},get peak(){return peak}};
}
let generation=0;
self.onmessage=async({data})=>{
  const token=++generation,{id}=data;
  try{
    if(data.action==='load'){
      score=null;score=readScore(data.midi);
      send('score',{...score.summary,id});return;
    }
    if(data.action!=='audio')return;
    requireValid(score,'Chưa có MIDI.');
    const {timbre='piano',progressive=false}=data;
    const mix=engine(score,timbre);
    const L=progressive?null:new Float32Array(mix.size),R=progressive?null:new Float32Array(mix.size);
    while(mix.cursor<mix.size){
      const chunk=mix.render(mix.cursor===0?36000:mix.cursor===36000?60000:144000);
      if(progressive)send('chunk',{...chunk,id},[chunk.L.buffer,chunk.R.buffer]);
      else{L.set(chunk.L,chunk.start);R.set(chunk.R,chunk.start)}
      send('progress',{id,value:Math.round(100*mix.cursor/mix.size),label:'Đang chuẩn bị âm thanh…'});
      if(progressive&&mix.cursor<mix.size){
        await new Promise(r=>setTimeout(r,0));
        if(token!==generation)return;
      }
    }
    const stats={peak:mix.peak?+(20*Math.log10(mix.peak)).toFixed(2):null,timbre};
    if(progressive)send('ready',{id,stats});
    else send('audio',{id,L,R,stats},[L.buffer,R.buffer]);
  }catch(e){if(token===generation)send('error',{id,message:e.message||'Không xử lý được MIDI.'})}
};
