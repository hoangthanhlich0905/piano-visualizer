'use strict';
const $=id=>document.getElementById(id),use=name=>'<svg><use href="#'+name+'"/></svg>';
const themes=[
 ['Băng lam','#3774ff','#679aff','#080d1b',91,86],
 ['Cực quang','#4eebb8','#a891ff','#0a0e1d',41,63],
 ['Nắng tàn','#ff9563','#f3b5cc','#180f1f',38,69],
 ['Lam ngọc','#0ee0eb','#1588ff','#04131c',49,84],
 ['Hoa tím','#9179ff','#fc91db','#160c26',55,77],
 ['Hổ phách','#efae47','#ffde91','#14120f',50,64]
];
const fxParams=[
 ['speed','Tốc độ rơi',40,225,102,1,'%'],['glow','Độ phát sáng',0,150,86,1,'%'],['body','Lõi sáng',0,100,91,1,'%'],
 ['thickness','Độ rộng nốt',40,115,100,1,'%']
];
const impactParams=[['sparks','Cường độ',0,140,70,1,'%'],['trail','Thời gian tan',.35,3,1.65,.05,' s']];
const railParams=[['railIntensity','Độ sáng',0,100,77,1,'%'],['railWidth','Độ dày',.5,6,1.7,.1,' px'],['railFlow','Tốc độ chuyển động',0,200,100,1,'%']];
const skyParams=[['density','Mật độ sao',0,180,70,1,'%']];
const bgParams=[['dark','Độ tối',0,100,58,1,'%'],['blur','Độ mờ',0,32,2,1,' px'],['zoom','Phóng to',100,260,100,1,'%'],['panX','Vị trí ngang',0,100,50,1,'%'],['panY','Vị trí dọc',0,100,50,1,'%'],['offset','Video bắt đầu từ',0,60,0,.1,' s']];
const keyParams=[['keyHeight','Chiều cao bàn phím',8,38,22,1,'%']];
const controls=[...fxParams,...impactParams,...railParams,...skyParams,...bgParams,...keyParams];
const setFields=['left','right','bg','mapping','fit','aspect','range','caption','impact','rail'];
const boolFields=['stars','grid','aurora','keyboard','octaves','titleOn','pedal'];
const loading=$('loading'),stageCanvas=$('canvas'),hot=$('toggle'),timeline=$('timeline'),dlg=$('exportBox');
let score=null,worker=null,scene=null,backdrop=null,playing=false,ctx=null,monitor=null,time=0,startTime=0,armed=0,job=null,doneURL=null,sizing=0,codecToken=0;
const formatTime=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function notice(text,error=false){$('hint').textContent=text;$('hint').classList.toggle('error',error)}
function fill(input){input.style.setProperty('--fill',(Number(input.value)-Number(input.min))*100/(input.max-input.min)+'%')}
function inject(list,box){
 box.innerHTML=list.map(([id,title,a,b,v,step,unit])=>'<label class="range" id="row-'+id+'"><span class="flex"><span>'+title+'</span><output id="'+id+'Value"></output></span><input type="range" id="'+id+'" min="'+a+'" max="'+b+'" step="'+step+'" value="'+v+'"></label>').join('');
}
inject(fxParams,$('ranges'));
inject(impactParams,$('impactRanges'));inject(railParams,$('railRanges'));inject(skyParams,$('skyRanges'));
inject(bgParams,$('backRanges'));
const keyRange=document.createElement('div');$('layout').insertBefore(keyRange,$('octaves').parentElement);inject(keyParams,keyRange);
$('palettes').innerHTML=themes.map(([title,a,b],i)=>'<button data-i="'+i+'" style="--a:'+a+';--b:'+b+'"><i class="orb"></i>'+title+use('tick')+'</button>').join('');
function appearance(){
 const o={};
 for(const id of setFields)o[id]=$(id).value;
 for(const id of boolFields)o[id]=$(id).checked;
 for(const [id] of controls)o[id]=Number($(id).value);
 o.caption=o.caption.trim()||$('song').textContent;
 return o;
}
function frameRate(){
 if($('fps').value!=='custom')return Number($('fps').value);
 return parseRate($('customFps').value);
}
function parseRate(value){
 const raw=value.trim().replace(',','.');
 if(!/^[0-9]{1,3}(?:[.][0-9]{1,3})?$/.test(raw))return NaN;
 const f=Number(raw);
 return f>=1&&f<=240?f:NaN;
}
function refreshControls(){
 for(const [id,,,,,,unit] of controls){$(id+'Value').textContent=$(id).value+unit;fill($(id))}
 for(const e of $('palettes').children){
  const [,a,b,c]=themes[+e.dataset.i],yes=a===$('left').value&&b===$('right').value&&c===$('bg').value;
  e.setAttribute('aria-pressed',yes);e.querySelector('svg').style.display=yes?'':'none';
 }
 $('row-offset').hidden=!backdrop?.video;
 $('impactRanges').hidden=$('impact').value==='off';
 $('railRanges').hidden=$('rail').value==='off';
 $('skyRanges').hidden=!$('stars').checked;
 $('aurora').disabled=!!backdrop;
 $('noteLabel').textContent='Phát sáng '+$('glow').value+'%';
 $('hitLabel').textContent=$('impact').selectedOptions[0].textContent;
 $('railLabel').textContent=$('rail').selectedOptions[0].textContent;
 $('skyLabel').textContent=$('stars').checked?'Bầu trời sao':$('grid').checked?'Vạch theo phím':'Nền';
 const fps=frameRate(),custom=$('fps').value==='custom';
 $('customRow').hidden=$('fpsGuide').hidden=!custom;
 $('customFps').setAttribute('aria-invalid',String(custom&&!fps));
 $('range').title='Phím ngoài âm vực piano được quy về quãng tám tương ứng';
 $('summaryText').textContent=$('aspect').value+' · '+$('size').value+'p · '+(fps||'?')+' fps';
 $('octaves').disabled=!$('keyboard').checked;$('keyHeight').disabled=!$('keyboard').checked;
 fill($('volumeLevel'));
}
function theme(i){
 const [,l,r,b,body,g]=themes[i];$('left').value=l;$('right').value=r;$('bg').value=b;$('body').value=body;$('glow').value=g;
}
function defaults(){
 theme(0);
 for(const [id,,,,v] of controls)$(id).value=v;
 for(const id of boolFields)$(id).checked=['keyboard','aurora','stars'].includes(id);
 for(const id of ['aspect','range','fit','mapping','impact','rail'])$(id).selectedIndex=0;
 $('caption').value='';$('size').value=720;$('fps').value='60';$('customFps').value='59.94';$('format').value='auto';$('includeAudio').checked=true;$('trim').checked=false;
 $('timbre').value='piano';$('volumeLevel').value=.85;volume();refreshControls();
}
function tab(page){
 for(const b of $('tabs').children){$(b.dataset.page).hidden=b.dataset.page!==page;b.setAttribute('aria-pressed',b.dataset.page===page)}
}
function update(){
 refreshControls();cancelAnimationFrame(sizing);sizing=requestAnimationFrame(()=>{makeScene();draw(time,true)});
}
for(const e of $('tabs').children)e.onclick=()=>tab(e.dataset.page);
for(const e of $('palettes').children)e.onclick=()=>{theme(+e.dataset.i);update();saveSettings()};
for(const id of [...controls.map(x=>x[0]),...setFields,...boolFields])$(id).addEventListener('input',()=>{
 if(id==='caption')$('titleOn').checked=!!$('caption').value.trim();update();
});
function makeScene(){
 if(!score)return;
 const o=appearance(),small=matchMedia('(max-width:720px)').matches,[w,h]=dimensions(o.aspect,small?480:720);
 if(stageCanvas.width!==w||stageCanvas.height!==h){stageCanvas.width=w;stageCanvas.height=h}
 scene=createScene(stageCanvas,score,o,backdrop);
}
function wave(){
 if(!score)return;
 const can=$('wave'),c=can.getContext('2d'),r=can.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1),W=Math.max(1,Math.round(r.width*d)),H=Math.max(1,Math.round(r.height*d));
 if(can.width!==W||can.height!==H){can.width=W;can.height=H}
 const bins=Math.max(1,Math.ceil(W/(3.5*d)));
 if(score.bins?.length!==bins){
  score.bins=new Float32Array(bins);
  for(const n of score.notes){let i=Math.floor(n.s/score.duration*bins);score.bins[i]=Math.min(1,score.bins[i]+n.v/151)}
 }
 const f=time/score.duration;
 c.clearRect(0,0,W,H);
 for(let i=0;i<bins;i++){
  const b=score.bins[i],hh=Math.max(2*d,H*b*.86);c.fillStyle=i/bins<f?'#b3cdfc':b?'#505d76':'#374050';c.fillRect(i*W/bins,(H-hh)/2,1.7*d,hh);
 }
 c.fillStyle='#dfecff';c.fillRect(clamp(f*W,d,W-d)-d,0,2*d,H);
}
function draw(t,exact=false){
 if(!score||!scene||job)return;
 time=Math.min(score.duration,Math.max(0,t));
 if(backdrop?.video){
  const v=backdrop.el,at=backdropTime(backdrop,time,appearance());
  if((!v.seeking||exact)&&(exact||Math.abs(v.currentTime-at)>.14)&&Math.abs(v.currentTime-at)>.006)v.currentTime=at;
 }
 scene(time);timeline.value=time;$('current').textContent=formatTime(time);
 const ped=pedalAt(score,time);$('pedalValue').textContent='PED '+ped;$('pedalValue').parentElement.classList.toggle('on',ped>=64);
 wave();
}
function transport(){
 const ok=Boolean(score);
 for(const id of ['toggle','back','timeline','prefs','export'])$(id).disabled=!ok;
 hot.innerHTML=use(playing||waiting?'pause':'play');hot.setAttribute('aria-label',playing||waiting?'Tạm dừng':'Phát');
}
function volume(){
 if(monitor)monitor.gain.value=+$('volumeLevel').value;
 const audible=+$('volumeLevel').value>0;$('sound').innerHTML=use(audible?'volume':'mute');$('sound').setAttribute('aria-label',audible?'Tắt tiếng':'Bật tiếng');fill($('volumeLevel'));
}
function enableAudio(){
 if(!ctx){
  ctx=new AudioContext({sampleRate:48000});
  monitor=ctx.createGain();monitor.connect(ctx.destination);volume();
 }
 return ctx.resume();
}
const rate=48000,nodes=new Set(),toneName=()=>$('timbre').selectedOptions[0].textContent;
let animation,kit=null,soundID=0,waiting=false,unlocked=false,nextPart=0;
// The worker generates a short first block, then keeps building snapshots
// in the background. The monitor never waits for the whole piece to finish.
function warm(){
 const timbre=$('timbre').value;
 if(kit?.timbre===timbre)return kit;
 if(!worker||!score)throw Error('Hãy mở lại tệp MIDI rồi thử lần nữa.');
 kit={id:++soundID,timbre,parts:[],through:0,length:Math.ceil(score.duration*rate),ready:false};
 worker.postMessage({action:'audio',progressive:true,id:kit.id,timbre});
 return kit;
}
function clearPCM(message='Đã dừng tạo âm thanh.'){
 kit?.reject?.(Error(message));kit=null;loading.hidden=true;
}
function pause(){
 ++armed;cancelAnimationFrame(animation);
 if(playing)time=Math.min(score.duration,Math.max(0,ctx.currentTime-startTime));
 playing=waiting=unlocked=false;loading.hidden=true;
 for(const s of nodes){s.onended=null;try{s.stop()}catch{}s.disconnect()}
 nodes.clear();
 if(backdrop?.video)backdrop.el.pause();
 transport();
}
function audioPart(p){
 if(!p.buffer){
  const b=new AudioBuffer({length:p.end-p.start,numberOfChannels:2,sampleRate:rate});
  b.copyToChannel(p.L,0);b.copyToChannel(p.R,1);p.buffer=b;p.L=p.R=null;
 }
 return p.buffer;
}
function queueSound(){
 if(!playing||!kit)return;
 while(nextPart<kit.parts.length){
  const p=kit.parts[nextPart],target=startTime+p.start/rate;
  if(nodes.size&&target>ctx.currentTime+5)break;
  nextPart++;
  const when=Math.max(ctx.currentTime,target,startTime+playOrigin);
  const offset=Math.max(0,when-target);
  if(offset*rate>=p.end-p.start)continue;
  const s=ctx.createBufferSource();s.buffer=audioPart(p);s.connect(monitor);
  nodes.add(s);
  s.onended=()=>{
   if(!nodes.delete(s))return;
   s.disconnect();
   if(!playing||!kit)return;
   if(p.end>=kit.length){pause();draw(score.duration);return}
   // A slow device may only have produced this block. Hold the musical
   // clock at its boundary instead of silently skipping the next notes.
   if(!nodes.size&&p.end===kit.through&&!kit.ready){playNow(p.end/rate);return}
   queueSound();
  };
  s.start(when,offset);
 }
}
function live(){
 if(!playing)return;
 queueSound();draw(Math.max(playOrigin,ctx.currentTime-startTime));
 if(time>=score.duration){pause();return}
 animation=requestAnimationFrame(live);
}
let playOrigin=0;
function startIfReady(){
 if(!kit||!waiting||!unlocked||job||dlg.open||time*rate>=kit.through)return;
 nextPart=kit.parts.findIndex(p=>p.end>time*rate);
 if(nextPart<0)return;
 waiting=false;playing=true;loading.hidden=true;playOrigin=time;
 startTime=ctx.currentTime+.012-time;
 queueSound();transport();draw(time,true);
 if(backdrop?.video)backdrop.el.play().catch(()=>{});
 animation=requestAnimationFrame(live);
}
async function playNow(t){
 if(!score||job||dlg.open)return;
 pause();
 const key=armed;
 time=t>=score.duration-.01?0:Math.max(0,t);
 waiting=true;transport();
 try{
  const resume=enableAudio();warm();await resume;
  if(armed!==key||job||dlg.open)return;
  unlocked=true;startIfReady();
  if(waiting){
   draw(time,true);
   setTimeout(()=>{if(armed===key&&waiting){loading.hidden=false;$('loadText').textContent='Đang chuẩn bị đoạn đã chọn…'}},250);
  }
 }catch(e){if(key===armed){pause();notice(e.message||'Không phát được âm thanh.',true)}}
}
function toggle(){
 if(!score||job||dlg.open)return;
 if(playing||waiting)pause();else playNow(time);
}
function acceptChunk(d){
 const p=kit;
 if(!p||p.id!==d.id)return;
 const end=d.start+d.L.length;
 if(d.start!==p.through||d.L.length!==d.R.length||end>p.length)throw Error('Dữ liệu âm thanh bị gián đoạn, hãy mở lại MIDI.');
 p.parts.push({start:d.start,end,L:d.L,R:d.R});p.through=end;
 startIfReady();queueSound();
}
// Build a contiguous buffer only for the exporter, never for initial play.
// Once an export has joined the blocks, the monitor reuses the same buffer.
async function requestPCM(){
 const p=warm();
 if(!p.ready){
  if(!p.complete)p.complete=new Promise((resolve,reject)=>{p.resolve=resolve;p.reject=reject});
  await p.complete;
 }
 if(kit!==p)throw Error('Âm sắc đã thay đổi. Hãy xuất lại.');
 if(p.parts.length===1)return audioPart(p.parts[0]);
 let b;
 try{
  b=new AudioBuffer({length:p.length,numberOfChannels:2,sampleRate:rate});
  for(const q of p.parts){
   b.copyToChannel(q.L||q.buffer.getChannelData(0),0,q.start);
   b.copyToChannel(q.R||q.buffer.getChannelData(1),1,q.start);
  }
 }catch{throw Error('Không đủ bộ nhớ. Hãy thử một đoạn MIDI ngắn hơn hoặc xuất không tiếng.')}
 p.parts=[{start:0,end:p.length,buffer:b}];
 return b;
}
$('timbre').onchange=()=>{
 if(!score||job)return;
 const resume=playing||waiting;
 pause();clearPCM();
 try{
  warm();notice('Tiếng đàn: '+toneName()+'.');if(resume)playNow(time);
 }catch(e){notice(e.message,true)}
};
function load(file,name,example=false){
 ++armed;pause();if(worker)worker.terminate();clearPCM();score=scene=null;time=0;transport();loading.hidden=true;
 $('demo').hidden=false;notice('Đang đọc MIDI…');
 if(location.protocol==='file:'){notice('Hãy mở qua GitHub Pages hoặc máy chủ nội bộ, không mở trực tiếp file HTML.',true);return}
 const work=worker=new Worker('piano.js?v=4');
 function fault(message){
  if(worker!==work)return;
  if(!score){
   const clear=stageCanvas.getContext('2d');clear.fillStyle='#080d1b';clear.fillRect(0,0,stageCanvas.width,stageCanvas.height);
   const q=$('wave');q.getContext('2d').clearRect(0,0,q.width,q.height);
   $('label').textContent='Tệp MIDI';$('song').textContent='Chọn một bản nhạc';$('stats').textContent='';
   $('current').textContent='0:00';$('length').textContent=' / 0:00';$('pedalValue').textContent='PED 0';$('pedalValue').parentElement.classList.remove('on');
  }
  pause();notice(message,true);clearPCM(message);transport();work.terminate();worker=null;
 }
 work.onerror=()=>fault('Không chạy được bộ xử lý MIDI. Kiểm tra kết nối và các tệp của trang rồi thử lại.');
 work.onmessage=({data:d})=>{
  if(work!==worker||d.id!==undefined&&d.type!=='score'&&d.id!==kit?.id)return;
  if(d.type==='error')return fault(d.message);
  if(d.type==='score'){
   score=d;time=0;warm();
   $('label').textContent=example?'Bản nhạc mẫu':'Tệp MIDI';$('song').textContent=name;$('song').title=name;$('caption').placeholder=name;$('demo').hidden=example;
   $('stats').textContent=d.notes.length.toLocaleString('vi-VN')+' nốt  ·  '+d.tracks+' track  ·  '+d.tempo+' BPM'+(d.tempoChanges>1?' +':'');
   timeline.max=d.duration;$('length').textContent=' / '+formatTime(score.duration);
   $('start').value=0;$('end').value=d.duration.toFixed(2);$('trim').checked=false;
   notice(example?'Nhấn phát để thử, hoặc thả MIDI của bạn vào trang.':'Đã mở MIDI · phát thử hoặc chọn Xuất video.');transport();makeScene();draw(0,true);
  }
  if(d.type==='progress'){
   $('loadText').textContent=d.label;$('loadBar').value=d.value;
   if(job?.spec.audio&&!job.pcm&&!job.cancelled){$('runStatus').textContent=d.label;$('progress').value=d.value*.10}
  }
  if(d.type==='chunk'){
   try{acceptChunk(d)}catch(e){fault(e.message||'Không tạo được âm thanh.')}
  }
  if(d.type==='ready'&&d.id===kit?.id){
   if(kit.through!==kit.length||d.stats.timbre!==kit.timbre)return fault('Âm thanh chưa đầy đủ, hãy mở lại tệp MIDI.');
   kit.ready=true;kit.resolve?.();kit.resolve=kit.reject=null;
  }
 };
 work.postMessage({action:'load',midi:file},[file]);
}
let ticket=0;
async function openMidi(f){
 if(!f||job)return;
 const my=++ticket;
 if(!/\.midi?$/i.test(f.name)||f.size>8*1048576){notice('Chọn tệp .mid hoặc .midi tối đa 8 MiB.',true);return}
 try{
  const ab=await f.arrayBuffer();if(my===ticket)load(ab,f.name.replace(/\.midi?$/i,''));
 }catch{notice('Không đọc được MIDI. Thử mở lại từ thiết bị.',true)}
}
async function demo(){
 const my=++ticket;
 if(location.protocol==='file:'){notice('Mở qua GitHub Pages hoặc localhost để chạy trang này. Xem README.md.',true);return}
 try{const r=await fetch('media/May-ngau.mid');if(!r.ok)throw Error();const data=await r.arrayBuffer();if(my===ticket)load(data,'Mây ngâu',true)}
 catch{if(my===ticket)notice('Không tải được bài mẫu. Hãy nhấn Mở MIDI để dùng bản nhạc của bạn.',true)}
}
$('demo').onclick=demo;
$('open').onclick=()=>$('file').click();$('file').onchange=e=>{openMidi(e.target.files[0]);e.target.value=''};
$('sound').onclick=()=>{$('volumeLevel').value=+$('volumeLevel').value?0:.85;volume();saveSettings()};
$('volumeLevel').oninput=volume;
hot.onclick=stageCanvas.onclick=toggle;
$('back').onclick=()=>{if(playing||waiting)playNow(0);else draw(0,true)};
timeline.addEventListener('input',()=>{const to=+timeline.value;if(playing||waiting)playNow(to);else draw(to,true)});
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('preview').requestFullscreen()}catch{notice('Trình duyệt chưa hỗ trợ chế độ toàn màn hình.',true)}};
window.addEventListener('resize',wave);
window.addEventListener('keydown',e=>{
 if(dlg.open||e.target.closest('button,input,select,textarea,a')||!score)return;
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();const at=clamp(time+(e.code==='ArrowLeft'?-5:5),0,score.duration);if(playing||waiting)playNow(at);else draw(at,true)}
});
let dragDepth=0,backTicket=0;
function revoke(bg){
 if(!bg)return;
 if(bg.video){bg.el.pause();bg.el.removeAttribute('src');bg.el.load()}
 URL.revokeObjectURL(bg.url);
}
function clearBack(){
 backTicket++;const old=backdrop;backdrop=null;revoke(old);$('backgroundName').textContent='Bầu trời mặc định';$('clearBack').hidden=true;forgetBack();saveSettings();update();
}
async function setBack(file,restoring=false){
 if(!file||job)return;
 const my=++backTicket,video=file.type.startsWith('video/')||/\.(webm|m4v|mov|mp4)$/i.test(file.name);
 if(!video&&!/\.(png|jpe?g|webp|avif)$/i.test(file.name)){notice('Chọn ảnh PNG, JPEG, WebP hoặc video nền MP4, WebM.',true);return}
 const asset={file,video,el:video?document.createElement('video'):new Image(),url:URL.createObjectURL(file)};
 const v=asset.el;
 try{
  const ready=new Promise((ok,no)=>{
   const timeout=setTimeout(()=>no(Error()),25000);
   v.onerror=()=>{clearTimeout(timeout);no(Error())};
   const success=()=>{clearTimeout(timeout);ok()};
   if(video){v.playsInline=true;v.preload='auto';v.loop=true;v.muted=true;v.defaultMuted=true;v.onloadeddata=success}
   else v.onload=success;
   v.src=asset.url;
  });
  await ready;
  if(video&&(!(v.duration>0&&isFinite(v.duration))||!v.videoWidth))throw Error();
  if(my!==backTicket||job){revoke(asset);return}
  const old=backdrop;backdrop=asset;revoke(old);
  if(!restoring)forgetBack();
  if(video){
   const offset=+$('offset').value;
   $('offset').max=Math.max(.1,Math.floor(v.duration*10-1)/10);
   $('offset').value=Math.min(offset,+$('offset').max);
   v.onseeked=()=>{if(!playing&&!job&&backdrop===asset&&scene)scene(time)};
   if(playing)v.play().catch(()=>{});
  }
  $('backgroundName').textContent=file.name;$('clearBack').hidden=false;backControls();update();
  if(restoring)return;
  saveSettings();notice('Đã đặt '+(video?'video nền · tự lặp, tắt tiếng.':'ảnh nền.'));
 }catch{revoke(asset);if(my===backTicket&&restoring)backHint('Không đọc được nền đã lưu. Chọn lại tệp hoặc bấm Gỡ nền.',true);else if(my===backTicket)notice('Không đọc được nền. Thử ảnh JPG, video MP4 H.264 hoặc WebM.',true)}
}
$('chooseBack').onclick=()=>$('backFile').click();$('backFile').onchange=e=>{setBack(e.target.files[0]);e.target.value=''};
$('clearBack').onclick=clearBack;
window.addEventListener('dragenter',e=>{e.preventDefault();if(!dlg.open){dragDepth++;$('drop').hidden=false;$('drop').textContent='Thả MIDI, ảnh hoặc video nền vào đây'}});
window.addEventListener('dragover',e=>e.preventDefault());
window.addEventListener('dragleave',e=>{if(--dragDepth<=0){dragDepth=0;$('drop').hidden=true}});
window.addEventListener('drop',e=>{e.preventDefault();dragDepth=0;$('drop').hidden=true;if(dlg.open)return;const f=e.dataTransfer.files[0];if(!f)return;if(/\.midi?$/i.test(f.name))openMidi(f);else{tab('media');setBack(f)}});
window.addEventListener('pagehide',e=>{if(!e.persisted){if(doneURL)URL.revokeObjectURL(doneURL);revoke(backdrop)}});
function outputSpec(){
 const [w,h]=dimensions($('aspect').value,+$('size').value);
 return {w,h,fps:frameRate(),format:$('format').value,audio:$('includeAudio').checked,from:$('trim').checked?+$('start').value:0,to:$('trim').checked?Math.min(score.duration,+$('end').value):score.duration};
}
function warning(s){$('fail').textContent=s;$('fail').hidden=!s}
async function checkCodec(){
 const id=++codecToken;$('bounds').hidden=!$('trim').checked;refreshControls();
 const s=outputSpec();
 $('begin').disabled=true;warning('');
 $('specHint').textContent=s.w+' × '+s.h+(s.fps?' · '+s.fps+' fps':'');
 if(!s.fps){$('codec').textContent='Nhập tốc độ từ 1 đến 240 fps, tối đa 3 chữ số thập phân.';return}
 $('codec').textContent='Đang kiểm tra bộ mã hóa…';
 try{
  const p=await planVideo(s);if(id!==codecToken||job)return;
  const exact=p.method==='frame',rate=p.bitrate+(s.audio?(p.audioConfig?.bitrate||160000):0);
  const bytes=Math.max(0,Math.ceil(rate*(s.to-s.from)/8/1048576));
  $('specHint').textContent=s.w+' × '+s.h+' · '+p.fmt.toUpperCase()+' · '+s.fps+' fps'+(bytes?' · ≈ '+bytes+' MiB':'');
  $('codec').textContent=(exact?'Dựng từng khung hình. Thời gian dựng phụ thuộc thiết bị.':'Ghi thời gian thực. FPS là mục tiêu, máy chậm có thể bỏ khung. Giữ trang hiển thị.')+
   (s.w*s.h>2200000||s.fps>60||bytes>350?' Nên thử đoạn ngắn trước vì cấu hình này cần nhiều bộ nhớ.':'')+
   (backdrop?.video?' Video nền lặp, tắt tiếng.':'');
  $('begin').disabled=false;
 }catch(e){if(id===codecToken)$('codec').textContent=e.message}
}
for(const id of ['fps','size','format','includeAudio','trim'])$(id).onchange=checkCodec;
$('customFps').oninput=checkCodec;
for(const id of ['start','end'])$(id).onchange=checkCodec;
function stopExport(){
 if(!job)return;job.cancelled=true;job.cancelSeek?.();job.cancelAudio?.();$('abort').disabled=true;$('runStatus').textContent='Đang hủy…';
}
function popup(){
 if(!score||job)return;
 ++armed;pause();
 if(doneURL){URL.revokeObjectURL(doneURL);doneURL=null;$('save').removeAttribute('href')}
 $('voiceInVideo').textContent='Âm thanh · '+toneName();
 $('trackExport').textContent=$('song').textContent+' · '+formatTime(score.duration)+' · '+$('aspect').value;
 $('config').hidden=$('begin').hidden=false;
 $('run').hidden=$('save').hidden=$('abort').hidden=true;warning('');checkCodec();dlg.showModal();
}
$('dismiss').onclick=()=>{if(!job)dlg.close()};
$('exportForm').onsubmit=e=>e.preventDefault();
$('abort').onclick=stopExport;
dlg.oncancel=e=>{if(job){e.preventDefault();stopExport()}};
$('export').onclick=$('prefs').onclick=popup;
$('begin').onclick=async()=>{
 if(job||!score)return;
 const s=outputSpec();
 if(!s.fps){warning('Nhập tốc độ khung hình hợp lệ.');return}
 if(!Number.isFinite(s.from+s.to)||s.from<0||s.from>=s.to||s.to-s.from<.08){warning('Chọn đoạn hợp lệ dài ít nhất 0,08 giây.');return}
 const currentJob=job={cancelled:false,spec:s,source:backdrop,options:appearance(),score,canvas:null,pcm:null};
 $('begin').hidden=$('config').hidden=true;$('abort').hidden=$('run').hidden=false;$('abort').disabled=false;$('dismiss').disabled=true;
 $('runStatus').textContent='Chuẩn bị xuất…';$('progress').value=0;$('exportDetail').textContent='';warning('');
 try{
  if(s.audio&&globalThis.MediaRecorder)await enableAudio();
  const p=currentJob.plan=await planVideo(s);cancelled(currentJob);
  if(s.audio){
   const signal=new Promise((_,reject)=>{currentJob.cancelAudio=()=>reject(Error('Đã hủy.'))});
   try{currentJob.pcm=await Promise.race([requestPCM(),signal])}finally{currentJob.cancelAudio=null}
  }
  cancelled(currentJob);
  currentJob.ctx=ctx;
  currentJob.canvas=surface(s.w,s.h);
  if(!currentJob.canvas.getContext('2d',{alpha:false}))throw Error('Không đủ bộ nhớ đồ họa. Hãy chọn kích thước nhỏ hơn.');
  await document.fonts.ready;
  currentJob.report=(percent,detail)=>{
   $('runStatus').textContent='Xuất '+p.fmt.toUpperCase()+' · '+Math.floor(percent)+'%';$('progress').value=10+percent*.9;$('exportDetail').textContent=detail;
  };
  const data=p.method==='frame'?await exportExact(currentJob):await exportRealtime(currentJob);
  cancelled(currentJob);if(!data.size)throw Error('Video trống. Hãy chọn cấu hình khác.');
  doneURL=URL.createObjectURL(data);
  $('save').href=doneURL;$('save').download=($('song').textContent.replace(/[<>:"/\\|?*]/g,'-').slice(0,92)||'Nocturne')+'-'+Math.min(s.w,s.h)+'p-'+s.fps+'fps.'+p.fmt;
  $('runStatus').textContent='Video đã sẵn sàng';$('progress').value=100;
  $('exportDetail').textContent=[p.fmt.toUpperCase(),s.w+' × '+s.h,(p.method==='frame'?s.fps+' fps':'ghi thời gian thực'),(data.size/1048576).toFixed(1)+' MiB'].join(' · ');
  $('save').hidden=false;
 }catch(e){
  $('begin').hidden=$('config').hidden=false;$('run').hidden=true;warning(currentJob.cancelled?'Đã hủy. Bạn có thể thay đổi cấu hình và xuất lại.':e.message||'Không xuất được video. Hãy thử định dạng WebM ở 720p.');
 }finally{
  if(currentJob.canvas){currentJob.canvas.width=currentJob.canvas.height=1;currentJob.canvas=null}
  $('abort').hidden=true;$('dismiss').disabled=false;job=null;transport();draw(time,true);
 }
};
// Only UI preferences belong in localStorage. One project folder = one profile,
// regardless of index.html, the query string or the hash used to open it.
const profileKey='nocturne:'+new URL('.',location.href).pathname+':settings';
const prefFields=[...setFields,...boolFields,...controls.map(x=>x[0]),'volumeLevel','timbre','size','fps','customFps','format','includeAudio'];
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
let lastCustom='59.94',backgroundKey='',newerProfile=false;
function statusText(id,s,error=false){
 const el=$(id);if(el.textContent!==s)el.textContent=s;
 el.classList.toggle('error',error);el.hidden=!s;
}
function profileHint(s,error){statusText('settingsStatus',s,error)}
function readPreference(id){
 const el=$(id);
 if(el.type==='checkbox')return el.checked;
 if(el.type==='range')return +el.value;
 if(id==='customFps'){
  if(parseRate(el.value))lastCustom=el.value.trim();
  return lastCustom;
 }
 return el.value;
}
function applyPreference(id,value){
 const el=$(id);
 if(el.type==='checkbox'){
  if(typeof value!=='boolean')return false;
  el.checked=value;
 }else if(el.type==='range'){
  const min=+el.min,step=+el.step,max=id==='offset'?1e8:+el.max;
  if(!Number.isFinite(value)||value<min||value>max)return false;
  if(id==='offset')el.max=Math.max(60,value);
  el.value=+(min+Math.round((value-min)/step)*step).toFixed(4);
 }else{
  if(typeof value!=='string')return false;
  if(el.type==='color'&&!/^#[0-9a-f]{6}$/i.test(value))return false;
  if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===value))return false;
  if(id==='caption'&&(value.length>el.maxLength||/[\x00-\x1f]/.test(value)))return false;
  if(id==='customFps'){
   if(!parseRate(value)||value.length>el.maxLength)return false;
   lastCustom=value.trim();
  }
  el.value=value;
 }
 return true;
}
function saveSettings(manual=false){
 if(newerProfile&&!manual)return false;
 const preferences={};
 for(const id of prefFields)preferences[id]=readPreference(id);
 try{
  const bytes=JSON.stringify({version:1,preferences,backgroundKey});
  localStorage.setItem(profileKey,bytes);
  if(localStorage.getItem(profileKey)!==bytes)throw Error();
  newerProfile=false;
  if(!frameRate())profileHint('FPS không hợp lệ. Đã giữ giá trị hợp lệ gần nhất.',true);
  else profileHint(manual?'Đã lưu cài đặt trên trình duyệt này.':'Đã tự lưu trên trình duyệt này.');
  return true;
 }catch{
  profileHint('Chưa lưu được. Kiểm tra quyền lưu dữ liệu và dung lượng trống.',true);
  return false;
 }
}
function restoreSettings(){
 let text;
 try{text=localStorage.getItem(profileKey)}
 catch{profileHint('Trình duyệt đang chặn lưu cài đặt.',true);return}
 if(text===null)return;
 try{
  if(text.length>32768)throw Error();
  const source=JSON.parse(text);
  if(!record(source))throw Error();
  // Accept earlier flat/unnumbered preference objects, not arbitrary fields.
  const version=source.version??0;
  if(Number.isInteger(version)&&version>1){
   newerProfile=true;profileHint('Bản lưu mới hơn trang này. Bấm Lưu để ghi đè.',true);return;
  }
  if(version!==0&&version!==1)throw Error();
  const prefs=version===0?(source.settings??source):source.preferences;
  if(!record(prefs))throw Error();
  let bad=false,seen=false;
  for(const id of prefFields)if(Object.hasOwn(prefs,id)){
   seen=true;if(!applyPreference(id,prefs[id]))bad=true;
  }
  if(!seen)throw Error();
  volume();refreshControls();
  if(version===0)saveSettings();
  profileHint(bad?'Đã bỏ qua vài cài đặt không hợp lệ.':'Đã khôi phục cài đặt trên trình duyệt này.',bad);
  if(version===1&&typeof source.backgroundKey==='string'&&/^[a-z0-9-]{6,80}$/i.test(source.backgroundKey)){
   backgroundKey=source.backgroundKey;
   restoreBack(backgroundKey);
  }
 }catch{
  profileHint('Bản lưu không hợp lệ. Bấm Lưu để tạo lại.',true);
 }
}
function resetSettings(){
 const previous=$('timbre').value;
 ++backTicket;
 forgetBack(true);
 try{
  localStorage.removeItem(profileKey);
  newerProfile=false;
  profileHint('Đã xóa cài đặt đã lưu.');
 }catch{profileHint('Đã đặt lại trong tab này, không thể xóa bản lưu.',true)}
 lastCustom='59.94';defaults();
 if(previous!==$('timbre').value)$('timbre').onchange();
 update();notice('Đã đặt lại cài đặt. MIDI và nền đang mở vẫn ở trong tab này.');
}
function bindSettings(){
 for(const id of prefFields){
  const el=$(id);
  el.setAttribute('autocomplete','off');
  // Write on the edit itself. Even reloading mid-drag or hiding a mobile tab
  // needs no unload callback, and idle tabs cannot undo newer settings.
  for(const event of ['input','change'])el.addEventListener(event,()=>saveSettings());
 }
 $('saveSettings').onclick=()=>saveSettings(true);
 $('reset').onclick=resetSettings;
 $('rememberBack').onchange=()=>{if($('rememberBack').checked)saveBack();else{forgetBack();saveSettings()}};
}

// A background is private media, not a setting. Store at most one opt-in
// local copy per project, separate from the small JSON preferences.
const maxBackBytes=32*1024*1024;
let mediaGeneration=0,backQueue=Promise.resolve();
function backHint(text,error){statusText('backMemory',text,error)}
function fileStore(action,data){
 const task=()=>new Promise((resolve,reject)=>{
  const open=indexedDB.open(profileKey+':media',1);
  let expired=false;
  const fail=()=>{expired=true;reject(Error('IndexedDB'))};
  open.onblocked=open.onerror=fail;
  open.onupgradeneeded=()=>{if(!expired)open.result.createObjectStore('background')};
  open.onsuccess=()=>{
   const db=open.result;
   if(expired){db.close();return}
   try{
    const tx=db.transaction('background',action==='read'?'readonly':'readwrite');
    const store=tx.objectStore('background');
    const req=action==='read'?store.get('current'):action==='write'?store.put(data,'current'):store.delete('current');
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=tx.onerror=fail;
   }catch{fail()}finally{db.close()}
  };
 });
 // Serialize writes and deletions when files or switches change rapidly.
 const result=backQueue.then(task);
 backQueue=result.catch(()=>{});
 return result;
}
function backControls(){
 $('rememberRow').hidden=!backdrop;
 const large=backdrop?.file.size>maxBackBytes;
 $('rememberBack').disabled=!!large;
 $('rememberBack').checked=!!backgroundKey;
 if(!backdrop){$('clearBack').hidden=!backgroundKey;backHint('');return}
 if(large)backHint('Nền trên 32 MiB chỉ dùng trong tab này.');
 else if(backgroundKey)backHint('Đã nhớ nền. Tắt tùy chọn này để xóa bản sao.');
 else backHint('Tùy chọn này lưu một bản sao trong trình duyệt (tối đa 32 MiB).');
}
function forgetBack(force=false){
 const erase=backgroundKey||$('rememberBack').checked||$('rememberBack').dataset.busy;
 const generation=++mediaGeneration;
 backgroundKey='';
 delete $('rememberBack').dataset.busy;
 backControls();
 if(erase||force)fileStore('delete').catch(()=>{
  if(erase&&generation===mediaGeneration)backHint('Chưa xóa được bản sao nền. Hãy xóa dữ liệu trang trong trình duyệt.',true);
 });
}
async function saveBack(){
 const file=backdrop?.file;
 if(!file||file.size>maxBackBytes||newerProfile){backControls();return}
 const generation=++mediaGeneration;
 const key=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 $('rememberBack').dataset.busy='1';
 backHint('Đang lưu nền trên thiết bị…');
 try{
  await fileStore('write',{key,name:file.name,blob:file});
  if(generation!==mediaGeneration)return;
  backgroundKey=key;
  if(!saveSettings()){forgetBack();backHint('Không thể lưu nền cùng cài đặt.',true);return}
  delete $('rememberBack').dataset.busy;
  backControls();
 }catch{
  if(generation!==mediaGeneration)return;
  delete $('rememberBack').dataset.busy;
  $('rememberBack').checked=false;
  backHint('Không thể nhớ nền. Kiểm tra quyền lưu và dung lượng trống.',true);
 }
}
async function restoreBack(key){
 const ticket=backTicket;
 $('clearBack').hidden=false;backHint('Đang mở lại nền…');
 try{
  const data=await fileStore('read');
  if(ticket!==backTicket||key!==backgroundKey)return;
  if(!data||data.key!==key||typeof data.name!=='string'||!(data.blob instanceof Blob)||!data.blob.size||data.blob.size>maxBackBytes)throw Error();
  await setBack(new File([data.blob],data.name,{type:data.blob.type}),true);
 }catch{
  if(ticket===backTicket&&key===backgroundKey)backHint('Không mở được nền đã lưu. Chọn lại tệp hoặc bấm Gỡ nền.',true);
 }
}


defaults();restoreSettings();bindSettings();demo();
