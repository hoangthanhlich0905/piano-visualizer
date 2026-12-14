/* Nocturne · fixed-time, seekable video export. The clock comes from the score, not from the display. */
'use strict';
const tick=(time=0)=>new Promise(resolve=>setTimeout(resolve,time));
const stamp=(v,rate)=>Math.round(v*1e6/rate);
function cancelled(job){if(job.cancelled)throw new Error("Đã hủy xuất video.")}

function exportBitrate(w,h,fps){
 // SDR motion/edge detail budget, in decimal Mbit/s at 30 fps. Interpolate for other aspect ratios.
 const px=w*h, anchors=[[0,0],[854*480,2.5],[1280*720,5],[1920*1080,8.5],[2560*1440,16],[3840*2160,40],[5040*2160,52]];
 let mb=52;
 for(let i=1;i<anchors.length;i++){
  const [x,y]=anchors[i-1],[X,Y]=anchors[i];
  if(px<=X){mb=y+(Y-y)*(px-x)/(X-x);break}
 }
 const motion=fps<=30?1:fps<=60?1+(fps-30)/60:1.5*Math.sqrt(fps/60);
 return Math.round(Math.max(1.8,Math.min(160,mb*motion))*10)*100000;
}
function exportCodecs(w,h,fps,bitrate){
 // A fixed AVC level 4.2 is not sufficient for QHD/UHD.
 const mx=Math.ceil(w/16),my=Math.ceil(h/16),blocks=mx*my;
 const limits=[
  [31,3600,108000,14],[32,5120,216000,20],[40,8192,245760,20],[41,8192,245760,50],
  [42,8704,522240,50],[50,22080,589824,135],[51,36864,983040,240],[52,36864,2073600,240],
  [60,139264,4177920,240],[61,139264,8355840,480],[62,139264,16711680,800]
 ];
 const avc=limits.find(([,size,rate,bits])=>blocks<=size&&Math.max(mx,my)**2<=8*size&&blocks*fps<=rate&&bitrate<=bits*1e6);
 const avcIds=avc?['6400','4d00','4200'].map(profile=>'avc1.'+profile+avc[0].toString(16)):[];
 const pixels=w*h;
 const vp9=[
   [31,983040,36864000,12],[40,2228224,83558400,18],[41,2228224,160432128,30],
   [50,8912896,311951360,60],[51,8912896,588251136,120],[52,8912896,1176502272,180],
   [60,35651584,1176502272,180],[61,35651584,2353004544,240],[62,35651584,4706009088,480]
 ].find(([,size,rate,bits])=>pixels<=size&&pixels*fps<=rate&&bitrate<=bits*1e6);
 const webIds=['vp8'];
 if(vp9)webIds[pixels>1920*1080?'unshift':'push']('vp09.00.'+vp9[0]+'.08');
 return {avcIds,webIds};
}

async function planVideo({w,h,fps,format='auto',audio}){
 if(!Number.isFinite(fps)||fps<1||fps>240||Math.abs(fps*1000-Math.round(fps*1000))>1e-7)
  throw Error('Chọn từ 1 đến 240 fps, tối đa 3 chữ số thập phân.');
 if(![w,h].every(x=>Number.isInteger(x)&&x>0&&x%2===0&&x<=5040)||w*h>5040*2160)
  throw Error('Kích thước khung hình không hợp lệ. Hãy chọn lại tỉ lệ và độ phân giải.');
 const bitrate=exportBitrate(w,h,fps),audioRate=48000;
 const {avcIds,webIds}=exportCodecs(w,h,fps,bitrate);
 const attempts=[
  ...avcIds.map(v=>({fmt:'mp4',v,a:'mp4a.40.2',vc:'avc',ac:'aac'})),
  ...webIds.map(v=>({fmt:'webm',v,a:'opus',vc:v==='vp8'?'V_VP8':'V_VP9',ac:'A_OPUS'}))
 ];
 const allowed=fmt=>format==='auto'||format===fmt;
 if(globalThis.VideoEncoder&&globalThis.VideoFrame&&(!audio||globalThis.AudioEncoder&&globalThis.AudioData)){
  const audioSupport=new Map();
  for(const e of attempts){
   if(!allowed(e.fmt))continue;
   const video={codec:e.v,width:w,height:h,framerate:fps,bitrate,latencyMode:'quality'};
   if(e.fmt==='mp4')video.avc={format:'avc'};
   const audioConfig={codec:e.a,numberOfChannels:2,sampleRate:audioRate,bitrate:e.fmt==='mp4'?192000:160000};
   try{
    if(audio){
     if(!audioSupport.has(e.a))audioSupport.set(e.a,(await AudioEncoder.isConfigSupported(audioConfig)).supported);
     if(!audioSupport.get(e.a))continue;
    }
    if((await VideoEncoder.isConfigSupported(video)).supported)return {...e,video,audioConfig,rate:audioRate,bitrate,method:'frame'};
   }catch{}
  }
 }
 // A realtime capture depends on the refresh rate. Never pretend it can guarantee a high frame rate.
 if(fps<=60&&globalThis.MediaRecorder&&globalThis.HTMLCanvasElement?.prototype?.captureStream){
  const mimes=[
   ...avcIds.map(v=>'video/mp4;codecs='+v+(audio?',mp4a.40.2':'')),
   'video/webm;codecs=vp9'+(audio?',opus':''),'video/webm;codecs=vp8'+(audio?',opus':''),'video/webm','video/mp4'
  ];
  for(const mime of mimes){
   const fmt=mime.includes('webm')?'webm':'mp4';
   if(allowed(fmt)&&MediaRecorder.isTypeSupported(mime))return {fmt,mime,method:'real',bitrate};
  }
 }
 throw Error('Trình duyệt chưa hỗ trợ '+w+' × '+h+' · '+fps+' fps với cấu hình này. Thử Tự động hoặc WebM, giảm fps hoặc độ phân giải, dùng Chrome/Edge qua HTTPS.');
}

// Stream muxed media into immutable Blob parts. Both muxers may later patch earlier
// bytes (metadata, cluster sizes); honor each explicit write position, including gaps.
// This avoids duplicating the entire movie in a growing JS ArrayBuffer at 4K.
function movieWriter(maker,fmt){
 const parts=[];
 function write(data,at){
  if(!data.byteLength)return;
  const end=at+data.byteLength;
  if(!Number.isSafeInteger(at)||at<0||!Number.isSafeInteger(end))throw Error('Vị trí ghi video không hợp lệ.');
  const patch={at,end,blob:new Blob([data])};
  if(!parts.length||at>=parts[parts.length-1].end){parts.push(patch);return}
  let i=0;while(i<parts.length&&parts[i].end<=at)i++;
  let j=i;while(j<parts.length&&parts[j].at<end)j++;
  const splice=[patch],before=parts[i],after=parts[j-1];
  if(i<j&&before.at<at)splice.unshift({at:before.at,end:at,blob:before.blob.slice(0,at-before.at)});
  if(i<j&&after.end>end)splice.push({at:end,end:after.end,blob:after.blob.slice(end-after.at)});
  parts.splice(i,j-i,...splice);
 }
 const target=new maker.StreamTarget({onData:write,chunked:true,chunkSize:2*1024*1024});
 function finish(){
  let pos=0;
  const result=[];
  for(const p of parts){
   if(p.at>pos)result.push(new Uint8Array(p.at-pos));
   result.push(p.blob);pos=p.end;
  }
  const out=new Blob(result,{type:'video/'+fmt});
  if(!pos||out.size!==pos)throw Error('Thiếu dữ liệu video. Thử xuất đoạn ngắn hơn.');
  parts.length=0;return out;
 }
 return {target,finish};
}
async function seekExact(bg,target,job){
 if(!bg?.video)return;
 const v=bg.el;
 if(!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-target)<.0005)return;
 await new Promise((resolve,reject)=>{
  let stop;
  const done=()=>{v.removeEventListener('seeked',ok);v.removeEventListener('error',err);clearTimeout(stop);job.cancelSeek=null};
  const ok=()=>{done();resolve()},err=()=>{done();reject(Error("Không thể đọc khung hình nền. Thử video MP4 H.264 hoặc dùng ảnh."))};
  job.cancelSeek=()=>{done();reject(Error('Đã hủy xuất video.'))};
  v.addEventListener('seeked',ok);v.addEventListener('error',err);stop=setTimeout(err,15000);
  try{v.currentTime=Math.max(0,Math.min(v.duration-.0001,target))}catch{err()}
 });
}

async function exportExact(job){
 const {score,options:o,canvas,plan:p,spec:s,source:bg,pcm,report}=job;
 const {w,h,fps,from,to,audio}=s,secs=to-from,frames=Math.ceil(secs*fps-1e-7),ratio=48000;
 if(!Number.isSafeInteger(frames)||frames<1||from<0)throw Error('Đoạn xuất không hợp lệ.');
 if(canvas.width!==w||canvas.height!==h)throw Error('Không khởi tạo được khung hình đúng kích thước. Thử giảm độ phân giải.');
 if(audio&&(!pcm||!pcm.length||pcm.sampleRate&&pcm.sampleRate!==ratio))throw Error('Không có âm thanh stereo 48 kHz cho đoạn xuất.');
 const mp4=p.fmt==='mp4',maker=mp4?Mp4Muxer:WebMMuxer,writer=movieWriter(maker,p.fmt);
 // The bundled MP4 muxer uses the integer frameRate field as its timebase.
 // A rate with 3 fractional digits takes exactly 1000 ticks at fps × 1000.
 const timescale=mp4&&!Number.isInteger(fps)?Math.round(fps*1000):fps;
 const config={target:writer.target,video:{codec:p.vc,width:w,height:h,frameRate:timescale},firstTimestampBehavior:'offset'};
 const samples=Math.round(secs*ratio),initial=Math.round(from*ratio);
 if(mp4)config.fastStart={expectedVideoChunks:frames+4,expectedAudioChunks:audio?Math.ceil(samples/1024)+16:0};
 if(audio)config.audio={codec:p.ac,sampleRate:ratio,numberOfChannels:2};
 const mux=new maker.Muxer(config),paint=createScene(canvas,score,o,bg);
 const pixels=w*h,lowRAM=(globalThis.navigator?.deviceMemory||8)<=4;
 const queueMax=pixels>=7e6||lowRAM?2:pixels>2.1e6?4:7;
 const key=Math.max(1,Math.round(fps*2)),context=canvas.getContext('2d');
 let fault=null,last=-1,first=performance.now(),queued=0,videoEnc,audioEnc,written=0,soundChunks=0;
 const error=e=>{if(!fault)fault=e},check=()=>{
  cancelled(job);
  if(fault)throw Error('Bộ mã hóa dừng: '+(fault.message||fault)+'. Thử WebM, chỉnh fps hoặc giảm độ phân giải.');
  if(context?.isContextLost?.())throw Error('Không đủ tài nguyên để vẽ video. Thử giảm độ phân giải hoặc đóng bớt các thẻ.');
 };
 const L=audio&&pcm.getChannelData(0),R=audio&&pcm.getChannelData(1);
 function addSound(limit){
  if(!audio)return;
  const step=mp4?1024:960;
  // Encode whole packets plus a final tail. Timestamp every block from its sample index.
  while(queued<limit&&queued<samples){
   check();
   const count=Math.min(step,samples-queued),x=new Float32Array(count*2),j=initial+queued;
   x.set(L.subarray(j,j+count));x.set(R.subarray(j,j+count),count);
   const data=new AudioData({timestamp:stamp(queued,ratio),numberOfFrames:count,numberOfChannels:2,sampleRate:ratio,format:'f32-planar',data:x});
   try{audioEnc.encode(data)}finally{data.close()}queued+=count;
  }
 }
 function writeFrame(chunk,meta){
  if(fault||job.cancelled)return;
  try{
   if(mp4){
    // Some encoders omit duration. Keep PTS and derive monotonic DTS from encode order.
    const pts=chunk.timestamp,dts=stamp(written,fps),bytes=new Uint8Array(chunk.byteLength);
    chunk.copyTo(bytes);
    mux.addVideoChunkRaw(bytes,chunk.type,pts,stamp(written+1,fps)-dts,meta,pts-dts);
   }else {
    // A canvas can report its source as RGB even when VP9 profile 0 has encoded YUV.
    // Do not let webm-muxer patch that bitstream's keyframe matrix to illegal value 7.
    const cs=meta?.decoderConfig?.colorSpace;
    if(cs&&(!['bt709','bt470bg','smpte170m'].includes(cs.matrix)||
       !['bt709','smpte170m','iec61966-2-1'].includes(cs.transfer)||
       !['bt709','bt470bg','smpte170m'].includes(cs.primaries)))
      meta={...meta,decoderConfig:{...meta.decoderConfig,colorSpace:undefined}};
    mux.addVideoChunk(chunk,meta);
   }
   written++;
  }catch(e){error(e)}
 }
 try{
  videoEnc=new VideoEncoder({output:writeFrame,error});videoEnc.configure(p.video);
  if(audio){
   audioEnc=new AudioEncoder({output:(chunk,meta)=>{
    if(fault||job.cancelled)return;
    try{mux.addAudioChunk(chunk,meta);soundChunks++}catch(e){error(e)}
   },error});
   audioEnc.configure(p.audioConfig);
  }
  for(let i=0;i<frames;i++){
   check();
   const t=from+i/fps;
   if(bg?.video)await seekExact(bg,backdropTime(bg,t,o),job);
   check();paint(t);
   const a=stamp(i,fps),duration=stamp(i+1,fps)-a;
   const frame=new VideoFrame(canvas,{timestamp:a,duration,alpha:'discard'});
   try{videoEnc.encode(frame,{keyFrame:i%key===0})}finally{frame.close()}
   addSound(Math.round((i+1)*ratio/fps));
   if(videoEnc.encodeQueueSize>=queueMax||audioEnc?.encodeQueueSize>16){
    const began=performance.now();
    while(videoEnc.encodeQueueSize>Math.floor(queueMax/2)||audioEnc?.encodeQueueSize>9){
     await tick(4);check();
     if(performance.now()-began>90000)throw Error('Bộ mã hóa quá tải. Thử rút ngắn đoạn xuất hoặc giảm độ phân giải.');
    }
   }
   if(performance.now()-last>130||i===frames-1){
    last=performance.now();report((i+1)/frames*98,(i+1)+' / '+frames+' khung hình · '+((i+1)*1000/Math.max(1,last-first)).toFixed(1)+' hình/giây xử lý');await tick();
   }
  }
  addSound(samples);check();report(99,'Đang đóng gói '+p.fmt.toUpperCase());
  await Promise.all([videoEnc.flush(),audioEnc?.flush()]);check();
  if(written!==frames||audio&&!soundChunks)throw Error('Bộ mã hóa đã bỏ khung hình hoặc thiếu tiếng. Hãy đổi định dạng hoặc giảm fps.');
  mux.finalize();return writer.finish();
 }finally{
  if(videoEnc&&videoEnc.state!=='closed')videoEnc.close();
  if(audioEnc&&audioEnc.state!=='closed')audioEnc.close();
 }
}

async function exportRealtime(job){
 const {score,options:o,canvas,plan:p,spec:s,source:bg,pcm,report,ctx}=job;
 const {w,h,fps,from,to,audio}=s,secs=to-from;
 if(canvas.width!==w||canvas.height!==h)throw Error('Không tạo được đúng kích thước video. Hãy chọn lại độ phân giải.');
 const paint=createScene(canvas,score,o,bg),stream=canvas.captureStream(fps);
 const chunks=[];let rec,src,output;
 try{
  const track=stream.getVideoTracks()[0],settings=track?.getSettings?.();
  if(!track||settings?.width&&settings.width!==w||settings?.height&&settings.height!==h)
   throw Error('Trình ghi không giữ được kích thước đã chọn. Thử WebM hoặc chọn độ phân giải khác.');
  if(audio){
   if(!ctx||!pcm)throw Error('Không thể phát âm thanh khi ghi. Thử bật tiếng trong trình phát trước.');
   if(ctx.state==='suspended')await ctx.resume();
   output=ctx.createMediaStreamDestination();src=ctx.createBufferSource();src.buffer=pcm;src.connect(output);
   stream.addTrack(output.stream.getAudioTracks()[0]);
  }
  rec=new MediaRecorder(stream,{mimeType:p.mime,videoBitsPerSecond:p.bitrate,audioBitsPerSecond:192000});
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const stopped=new Promise(res=>{rec.onstop=()=>res()});
  let problem;
  rec.onerror=()=>{problem='Trình ghi video gặp lỗi. Thử giảm độ phân giải hoặc tốc độ khung hình.'};
  await seekExact(bg,backdropTime(bg,from,o),job);cancelled(job);
  if(bg?.video)await bg.el.play();
  const now=()=>audio?ctx.currentTime:performance.now()/1000;
  paint(from);rec.start(500);const t0=now();
  if(src)src.start(t0,from,secs);
  let last=-1;
  while(true){
   cancelled(job);if(problem)throw Error(problem);
   if(document.hidden)throw Error('Ghi thời gian thực cần giữ trang hiển thị. Hãy mở lại và xuất từ đầu.');
   if(audio&&ctx.state!=='running')throw Error('Âm thanh bị gián đoạn. Giữ tab mở và thử lại.');
   if(rec.state==='inactive'||track.readyState==='ended')throw Error('Ghi video bị gián đoạn. Hãy thử đặt fps thấp hơn.');
   const t=now()-t0;if(t>=secs)break;
   const frame=Math.floor(t*fps);
   if(frame!==last){last=frame;paint(t+from);report(t/secs*99,'Ghi thời gian thực · mục tiêu '+fps+' fps · giữ trang hiển thị')}
   await new Promise(resolve=>{
    let called=false;function next(){if(called)return;called=true;clearTimeout(id);resolve()}
    const id=setTimeout(next,220);requestAnimationFrame(next);
   });
  }
  rec.stop();await stopped;cancelled(job);if(problem)throw Error(problem);
  if(!chunks.length)throw Error('Không có dữ liệu ghi. Hãy thử cấu hình nhẹ hơn.');
  return new Blob(chunks,{type:'video/'+p.fmt});
 }finally{
  if(bg?.video)bg.el.pause();
  if(rec&&rec.state!=='inactive')rec.stop();
  if(src){try{src.stop()}catch{}src.disconnect()}
  stream.getTracks().forEach(t=>t.stop());
 }
}

