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
const railParams=[['railIntensity','Độ sáng',0,100,77,1,'%'],['railWidth','Độ dày',.5,6,1.7,.1,' px']];
const skyParams=[['density','Mật độ sao',0,180,70,1,'%']];
const bgParams=[['dark','Độ tối',0,100,58,1,'%'],['blur','Độ mờ',0,32,2,1,' px'],['zoom','Phóng to',100,260,100,1,'%'],['panX','Vị trí ngang',0,100,50,1,'%'],['panY','Vị trí dọc',0,100,50,1,'%'],['offset','Video bắt đầu từ',0,60,0,.1,' s']];
const keyParams=[['keyHeight','Chiều cao bàn phím',8,38,22,1,'%']];
const controls=[...fxParams,...impactParams,...railParams,...skyParams,...bgParams,...keyParams];
const setFields=['left','right','bg','mapping','fit','aspect','range','caption','impact','rail'];
const boolFields=['stars','grid','aurora','keyboard','octaves','titleOn','pedal'];
const loading=$('loading'),stageCanvas=$('canvas'),hot=$('toggle'),timeline=$('timeline'),dlg=$('exportBox');
let score=null,worker=null,scene=null,backdrop=null,playing=false,ctx=null,pcm=null,src=null,monitor=null,time=0,startTime=0,armed=0,building=false,preparing=null,req=null,job=null,doneURL=null,sizing=0,codecToken=0;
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
 const raw=$('customFps').value.trim().replace(',','.');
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
 $('volumeLevel').value=.85;volume();refreshControls();
}
function tab(page){
 for(const b of $('tabs').children){$(b.dataset.page).hidden=b.dataset.page!==page;b.setAttribute('aria-pressed',b.dataset.page===page)}
}
function update(){
 refreshControls();cancelAnimationFrame(sizing);sizing=requestAnimationFrame(()=>{makeScene();draw(time,true)});
}
for(const e of $('tabs').children)e.onclick=()=>tab(e.dataset.page);
for(const e of $('palettes').children)e.onclick=()=>{theme(+e.dataset.i);update()};
$('reset').onclick=()=>{defaults();update();notice('Đã đặt lại hiệu ứng. Tệp MIDI và phông nền của bạn vẫn được giữ.')};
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
 const ok=Boolean(score)&&!building;
 for(const id of ['toggle','back','timeline','prefs','export'])$(id).disabled=!ok;
 hot.innerHTML=use(playing?'pause':'play');hot.setAttribute('aria-label',playing?'Tạm dừng':'Phát');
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
let animation;
function pause(){
 cancelAnimationFrame(animation);
 if(playing){time=Math.min(score.duration,Math.max(0,ctx.currentTime-startTime));playing=false}
 if(src){src.onended=null;try{src.stop()}catch{}src.disconnect();src=null}
 if(backdrop?.video)backdrop.el.pause();
 transport();
}
function live(){
 if(!playing)return;
 draw(ctx.currentTime-startTime);if(time>=score.duration){pause();return}
 animation=requestAnimationFrame(live);
}
function playNow(t){
 if(!pcm)return;
 pause();
 time=t>=score.duration-.01?0:t;
 startTime=ctx.currentTime-time;src=ctx.createBufferSource();src.buffer=pcm;src.connect(monitor);src.onended=()=>{if(playing){pause();draw(score.duration)}};
 playing=true;draw(time,true);if(backdrop?.video)backdrop.el.play().catch(()=>{});
 src.start(0,time);transport();animation=requestAnimationFrame(live);
}
function requestPCM(){
 if(pcm)return Promise.resolve(pcm);
 if(preparing)return preparing;
 if(!worker)throw Error('Hãy mở lại tệp MIDI rồi thử lần nữa.');
 loading.hidden=false;$('loadText').textContent='Chuẩn bị tiếng đàn…';$('loadBar').value=0;building=true;transport();
 preparing=new Promise((resolve,reject)=>{req={resolve,reject};worker.postMessage({action:'audio'})});
 return preparing;
}
function clearPCM(){
 if(req)req.reject(new Error('Đã dừng tạo âm thanh.'));
 req=null;preparing=null;loading.hidden=true;building=false;
}
async function toggle(){
 if(!score||building||job||dlg.open)return;
 if(playing){pause();return}
 const key=++armed;
 try{await enableAudio();await requestPCM();if(armed===key&&!job&&!dlg.open)playNow(time)}
 catch(e){if(key===armed)notice(e.message,true)}
}
function load(file,name,example=false){
 ++armed;pause();if(worker)worker.terminate();clearPCM();score=pcm=scene=null;time=0;transport();loading.hidden=true;
 $('demo').hidden=false;notice('Đang đọc MIDI…');
 if(location.protocol==='file:'){notice('Hãy mở qua GitHub Pages hoặc máy chủ nội bộ, không mở trực tiếp file HTML.',true);return}
 const work=worker=new Worker('piano.js');
 function fault(message){
  if(worker!==work)return;
  if(!score){
   const clear=stageCanvas.getContext('2d');clear.fillStyle='#080d1b';clear.fillRect(0,0,stageCanvas.width,stageCanvas.height);
   const q=$('wave');q.getContext('2d').clearRect(0,0,q.width,q.height);
   $('label').textContent='Tệp MIDI';$('song').textContent='Chọn một bản nhạc';$('stats').textContent='';
   $('current').textContent='0:00';$('length').textContent=' / 0:00';$('pedalValue').textContent='PED 0';$('pedalValue').parentElement.classList.remove('on');
  }
  notice(message,true);if(req)req.reject(Error(message));req=null;clearPCM();transport();work.terminate();worker=null;
 }
 work.onerror=()=>fault('Không chạy được bộ xử lý MIDI. Kiểm tra kết nối và các tệp của trang rồi thử lại.');
 work.onmessage=({data:d})=>{
  if(work!==worker)return;
  if(d.type==='error')return fault(d.message);
  if(d.type==='score'){
   score=d;time=0;
   $('label').textContent=example?'Bản nhạc mẫu':'Tệp MIDI';$('song').textContent=name;$('song').title=name;$('caption').value='';$('caption').placeholder=name;$('demo').hidden=example;
   $('stats').textContent=d.notes.length.toLocaleString('vi-VN')+' nốt  ·  '+d.tracks+' track  ·  '+d.tempo+' BPM'+(d.tempoChanges>1?' +':'');
   timeline.max=d.duration;$('length').textContent=' / '+formatTime(score.duration);
   $('start').value=0;$('end').value=d.duration.toFixed(2);$('trim').checked=false;
   notice(example?'Nhấn phát để thử, hoặc thả MIDI của bạn vào trang.':'Đã mở MIDI · phát thử hoặc chọn Xuất video.');transport();makeScene();draw(0,true);
  }
  if(d.type==='progress'){
   $('loadText').textContent=d.label;$('loadBar').value=d.value;
   if(job){$('runStatus').textContent=d.label;$('progress').value=d.value*.10}
  }
  if(d.type==='audio'){
   try{
    pcm=new AudioBuffer({length:d.L.length,numberOfChannels:2,sampleRate:48000});
    pcm.copyToChannel(d.L,0);pcm.copyToChannel(d.R,1);req.resolve(pcm);req=null;clearPCM();transport();
    work.terminate();worker=null;
    notice('Yamaha Disklavier Pro · Zenph  /  Stereo 48 kHz');
   }catch{fault('Thiết bị thiếu bộ nhớ. Hãy thử MIDI ngắn hơn.')}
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
$('sound').onclick=()=>{$('volumeLevel').value=+$('volumeLevel').value?0:.85;volume()};
$('volumeLevel').oninput=volume;
hot.onclick=stageCanvas.onclick=toggle;
$('back').onclick=()=>{if(playing)playNow(0);else draw(0,true)};
timeline.addEventListener('input',()=>{const to=+timeline.value;if(playing)playNow(to);else draw(to,true)});
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('preview').requestFullscreen()}catch{notice('Trình duyệt chưa hỗ trợ chế độ toàn màn hình.',true)}};
window.addEventListener('resize',wave);
window.addEventListener('keydown',e=>{
 if(dlg.open||e.target.closest('button,input,select,textarea,a')||!score||building)return;
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();const at=clamp(time+(e.code==='ArrowLeft'?-5:5),0,score.duration);if(playing)playNow(at);else draw(at,true)}
});
let dragDepth=0,backTicket=0;
function revoke(bg){
 if(!bg)return;
 if(bg.video){bg.el.pause();bg.el.removeAttribute('src');bg.el.load()}
 URL.revokeObjectURL(bg.url);
}
function clearBack(){
 backTicket++;const old=backdrop;backdrop=null;revoke(old);$('backgroundName').textContent='Bầu trời mặc định';$('clearBack').hidden=true;update();
}
async function setBack(file){
 if(!file||job)return;
 const my=++backTicket,video=file.type.startsWith('video/')||/\.(webm|m4v|mov|mp4)$/i.test(file.name);
 if(!video&&!/\.(png|jpe?g|webp|avif)$/i.test(file.name)){notice('Chọn ảnh PNG, JPEG, WebP hoặc video nền MP4, WebM.',true);return}
 const asset={video,el:video?document.createElement('video'):new Image(),url:URL.createObjectURL(file)};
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
  if(video){
   $('offset').max=Math.max(.1,Math.floor(v.duration*10-1)/10);$('offset').value=0;
   v.onseeked=()=>{if(!playing&&!job&&backdrop===asset&&scene)scene(time)};
   if(playing)v.play().catch(()=>{});
  }
  $('backgroundName').textContent=file.name;$('clearBack').hidden=false;update();notice('Đã đặt '+(video?'video nền · tự lặp, tắt tiếng.':'ảnh nền.'));
 }catch{revoke(asset);if(my===backTicket)notice('Không đọc được nền. Thử ảnh JPG, video MP4 H.264 hoặc WebM.',true)}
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
 if(!score||building||job)return;
 ++armed;pause();
 if(doneURL){URL.revokeObjectURL(doneURL);doneURL=null;$('save').removeAttribute('href')}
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
defaults();demo();
