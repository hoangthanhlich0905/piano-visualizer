/* Nocturne export: render from the timeline in fixed time steps; track audio independently. */
'use strict';
const tick=(time=0)=>new Promise(resolve=>setTimeout(resolve,time));
const stamp=(v,rate)=>Math.round(v*1e6/rate);
function cancelled(job){if(job.cancelled)throw new Error("Đã hủy xuất video.")}
async function planVideo({w,h,fps,format,audio}){
 const bitrate=Math.min(28e6,Math.round((w*h)*(.085*fps+1))), audioRate=48000;
 const attempts=[
  ...['avc1.42002a','avc1.4d002a','avc1.64002a','avc1.640033'].map(v=>({fmt:'mp4',v,a:'mp4a.40.2',vc:'avc',ac:'aac'})),
  {fmt:'webm',v:'vp8',a:'opus',vc:'V_VP8',ac:'A_OPUS'},
  {fmt:'webm',v:'vp09.00.51.08',a:'opus',vc:'V_VP9',ac:'A_OPUS'}
 ];
 if(globalThis.VideoEncoder&&globalThis.VideoFrame&&(!audio||globalThis.AudioEncoder&&globalThis.AudioData)){
  for(const e of attempts){
   if(format!=='auto'&&e.fmt!==format)continue;
   const video={codec:e.v,width:w,height:h,framerate:fps,bitrate,latencyMode:'quality'};
   if(e.fmt==='mp4')video.avc={format:'avc'};
   const audioConfig={codec:e.a,numberOfChannels:2,sampleRate:audioRate,bitrate:e.fmt==='mp4'?192000:160000};
   try{
    if(audio&&!(await AudioEncoder.isConfigSupported(audioConfig)).supported)continue;
    if((await VideoEncoder.isConfigSupported(video)).supported)return {...e,video,audioConfig,rate:audioRate,bitrate,method:'frame'};
   }catch{}
  }
 }
 if(globalThis.MediaRecorder&&HTMLCanvasElement.prototype.captureStream){
  const mp4=audio?'video/mp4;codecs=avc1.42E01E,mp4a.40.2':'video/mp4;codecs=avc1.42E01E';
  for(const mime of [mp4,'video/webm;codecs=vp9'+(audio?',opus':''),'video/webm;codecs=vp8'+(audio?',opus':''),'video/webm']){
   const fmt=mime.includes('webm')?'webm':'mp4';
   if(format!=='auto'&&format!==fmt)continue;
   if(MediaRecorder.isTypeSupported(mime))return {fmt,mime,method:'real',bitrate};
  }
 }
 throw new Error("Thiết bị chưa hỗ trợ cấu hình này. Thử Tự động, 720p, 30 fps trên Chrome/Edge qua HTTPS.");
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
 const maker=p.fmt==='mp4'?Mp4Muxer:WebMMuxer;
 const target=new maker.ArrayBufferTarget(),config={
  target,video:{codec:p.vc,width:w,height:h,frameRate:fps},firstTimestampBehavior:'offset'
 };
 if(p.fmt==='mp4')config.fastStart='in-memory';
 if(audio)config.audio={codec:p.ac,sampleRate:ratio,numberOfChannels:2};
 const mux=new maker.Muxer(config),paint=createScene(canvas,score,o,bg);
 let fault=null,last=-1,first=performance.now(),queued=0,videoEnc,audioEnc;
 const error=e=>{fault=e},check=()=>{cancelled(job);if(fault)throw Error("Bộ mã hóa dừng: "+(fault.message||fault)+". Thử WebM, 720p hoặc 30 fps.")};
 const samples=Math.min(Math.round(secs*ratio),pcm?.length||Infinity),initial=Math.round(from*ratio);
 function addSound(limit){
  if(!audio)return;
  const step=p.fmt==='mp4'?1024:960;
  while(queued<limit&&queued<samples){
   const count=Math.min(step,samples-queued);
   const x=new Float32Array(count*2),j=initial+queued;
   x.set(pcm.getChannelData(0).subarray(j,j+count));x.set(pcm.getChannelData(1).subarray(j,j+count),count);
   const data=new AudioData({timestamp:stamp(queued,ratio),numberOfFrames:count,numberOfChannels:2,sampleRate:ratio,format:'f32-planar',data:x});
   audioEnc.encode(data);data.close();queued+=count;
  }
 }
 try{
  videoEnc=new VideoEncoder({output:(chunk,meta)=>{try{mux.addVideoChunk(chunk,meta)}catch(e){error(e)}},error});videoEnc.configure(p.video);
  if(audio){audioEnc=new AudioEncoder({output:(chunk,meta)=>{try{mux.addAudioChunk(chunk,meta)}catch(e){error(e)}},error});audioEnc.configure(p.audioConfig)}
  const key=fps*2;
  for(let i=0;i<frames;i++){
   check();
   const t=from+i/fps;
   if(bg?.video)await seekExact(bg,backdropTime(bg,t,o),job);
   check();paint(t);
   const a=stamp(i,fps),duration=stamp(i+1,fps)-a;
   const frame=new VideoFrame(canvas,{timestamp:a,duration,alpha:'discard'});
   try{videoEnc.encode(frame,{keyFrame:i%key===0})}finally{frame.close()}
   addSound(Math.round((i+1)*ratio/fps));
   if(videoEnc.encodeQueueSize>8||audioEnc?.encodeQueueSize>16){
    const began=performance.now();
    while(videoEnc.encodeQueueSize>4||audioEnc?.encodeQueueSize>9){await tick(4);check();if(performance.now()-began>60000)throw Error("Bộ mã hóa quá tải. Thử 720p, 30 fps.")}
   }
   if(performance.now()-last>130||i===frames-1){
    last=performance.now();report((i+1)/frames*98,(i+1)+' / '+frames+' khung hình · '+((i+1)*1000/Math.max(1,last-first)).toFixed(1)+' hình/giây xử lý');await tick();
   }
  }
  addSound(samples);check();report(99,'Đang đóng gói '+p.fmt.toUpperCase());
  await Promise.all([videoEnc.flush(),audioEnc?.flush()]);check();mux.finalize();
  return new Blob([target.buffer],{type:'video/'+p.fmt});
 }finally{
  if(videoEnc&&videoEnc.state!=='closed')videoEnc.close();
  if(audioEnc&&audioEnc.state!=='closed')audioEnc.close();
 }
}
async function exportRealtime(job){
 const {score,options:o,canvas,plan:p,spec:s,source:bg,pcm,report,ctx}=job;
 const {fps,from,to,audio}=s,secs=to-from;
 const paint=createScene(canvas,score,o,bg),stream=canvas.captureStream(fps);
 const chunks=[];let rec,src,output;
 try{
  if(audio){output=ctx.createMediaStreamDestination();src=ctx.createBufferSource();src.buffer=pcm;src.connect(output);stream.addTrack(output.stream.getAudioTracks()[0])}
  rec=new MediaRecorder(stream,{mimeType:p.mime,videoBitsPerSecond:p.bitrate,audioBitsPerSecond:160000});
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const stopped=new Promise(res=>{rec.onstop=()=>res()});
  let problem;
  rec.onerror=()=>{problem="Trình ghi video gặp lỗi. Thử giảm độ phân giải và tốc độ khung hình."};
  await seekExact(bg,backdropTime(bg,from,o),job);cancelled(job);
  if(bg?.video)await bg.el.play();
  paint(from);rec.start(500);const t0=ctx.currentTime;
  if(src)src.start(t0,from,secs);
  let last=-1;
  while(true){
   cancelled(job);if(problem)throw Error(problem);
   if(document.hidden)throw Error("Ghi thời gian thực cần giữ trang hiển thị. Hãy mở lại và xuất từ đầu.");
   const t=ctx.currentTime-t0;if(t>=secs)break;
   const frame=Math.floor(t*fps);
   if(frame!==last){last=frame;paint(t+from);report(t/secs*99,'Ghi thời gian thực · giữ trang hiển thị')}
   await new Promise(resolve=>{let called=false;function next(){if(called)return;called=true;clearTimeout(id);resolve()}const id=setTimeout(next,220);requestAnimationFrame(next)});
  }
  rec.stop();await stopped;cancelled(job);if(problem)throw Error(problem);
  return new Blob(chunks,{type:'video/'+p.fmt});
 }finally{
  if(bg?.video)bg.el.pause();
  if(rec&&rec.state!=='inactive')rec.stop();
  if(src){try{src.stop()}catch{}src.disconnect()}
  stream.getTracks().forEach(t=>t.stop());
 }
}
