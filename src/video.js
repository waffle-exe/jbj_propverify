// Decode locally. Each seek has a deadline and is cancelled when a review stops.
export const isVideo=f=>/\.(mp4|m4v|mov|webm)$/i.test(f.name)
export function stamp(t){
 return String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0')
}
function wait(v,event,signal,action){
 return new Promise((ok,no)=>{
  function done(e){
   clearTimeout(timer)
   v.removeEventListener(event,done);v.removeEventListener('error',done);signal.removeEventListener('abort',done)
   if(e?.type===event)ok()
   else no(Error(signal.aborted?'Video review cancelled':'Cannot decode this video. Try a local H.264 MP4 with a valid duration.'))
  }
  const timer=setTimeout(done,12000)
  v.addEventListener(event,done);v.addEventListener('error',done);signal.addEventListener('abort',done)
  if(signal.aborted)return done()
  try{action()}catch{done()}
 })
}
export function times(duration,interval,extra=''){
 const pinned=extra.trim()?extra.split(',').map(x=>{
  if(!/^\d+(?:\.\d{1,2})?$/.test(x.trim())||Number(x)<=0||Number(x)>=duration)throw Error('Use comma-separated seconds greater than zero and before the end of the clip.')
  return Number(x)
 }):[]
 if(pinned.length>8)throw Error('Choose up to eight extra timestamps.')
 const n=Math.min(24-pinned.length,Math.max(1,Math.ceil((duration-.01)/interval)))
 const regular=Array.from({length:n},(_,i)=>(i+.5)*duration/n)
 return [...pinned,...regular.filter(v=>!pinned.some(p=>Math.abs(v-p)<.02))].sort((a,b)=>a-b).filter((v,i,a)=>!i||v!==a[i-1])
}
export async function scan(file,signal,interval,extra,capacity,read){
 const v=document.createElement('video'),url=URL.createObjectURL(file)
 v.muted=true;v.playsInline=true;v.preload='auto'
 try{
  await wait(v,'loadedmetadata',signal,()=>{v.src=url;v.load()})
  if(!Number.isFinite(v.duration)||v.duration<=0||!v.videoWidth)throw Error('No readable video stream.')
  if(v.duration>120.05)throw Error('Trim videos to two minutes or less.')
  const marks=times(v.duration,interval,extra),n=marks.length
  if(n>capacity)throw Error('Over 40 pages and frames. Choose a wider sampling interval or fewer files.')
  const c=document.createElement('canvas'),s=Math.min(1.8,1550/Math.max(v.videoWidth,v.videoHeight))
  c.width=Math.round(v.videoWidth*s);c.height=Math.round(v.videoHeight*s)
  const ctx=c.getContext('2d')
  for(let i=0;i<n;i++){
   const time=marks[i]
   await wait(v,'seeked',signal,()=>v.currentTime=time)
   c.width=Math.round(v.videoWidth*s);c.height=Math.round(v.videoHeight*s)
   ctx.drawImage(v,0,0,c.width,c.height)
   const snapshot=await new Promise(r=>c.toBlob(r,'image/jpeg',.92))
   if(!snapshot)throw Error('Could not capture this frame.')
   await read(c,{time,stamp:stamp(time),duration:v.duration,snapshot},i+1,n)
  }
  c.width=c.height=1
 }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
}
