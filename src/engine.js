import {scan,isVideo} from './video.js'
import {tokens} from './trace.js'
import * as pdfjs from '../vendor/pdf.min.js'
import records from '../cases/index.json'
export const cases=records
const assets=window.PVdata,base=new URL('./vendor/',location.href).href
const unpack=key=>{
 const text=atob(assets[key]),bytes=new Uint8Array(text.length)
 for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i)
 return bytes
}
const isPDF=f=>/\.pdf$/i.test(f.name)
const samples=new Map()
export function cover(id){return assets?'data:image/jpeg;base64,'+assets[id+'/cover.jpg']:'cases/'+id+'/cover.jpg'}
export async function sample(item,fixed,signal){
 const [ad,ref]=await Promise.all([(fixed?'Corrected':'Ad')+'.'+item.ext,'Reference.pdf'].map(async n=>{
  const k=item.id+'/'+n
  if(!samples.has(k)){
   let bytes
   if(assets)bytes=unpack(k)
   else {const res=await fetch('cases/'+k,{signal});if(!res.ok)throw Error('Missing sample '+n);bytes=await res.blob()}
   samples.set(k,new File([bytes],item.title+'-'+n,{type:/mp4$/.test(n)?'video/mp4':/pdf$/.test(n)?'application/pdf':/png$/.test(n)?'image/png':'image/jpeg'}))
  }
  return samples.get(k)
 }))
 return {ads:[ad],refs:[ref]}
}
function limit(job,signal,label,ms=25000){
 return new Promise((resolve,reject)=>{
  const stop=()=>reject(new Error('Review cancelled'))
  const timer=setTimeout(()=>reject(Error(label+' timed out. Retry or use an unlocked PDF or a clear image.')),ms)
  if(signal?.aborted)stop()
  signal?.addEventListener('abort',stop,{once:true})
  Promise.resolve(job).then(resolve,reject).finally(clean)
  function clean(){clearTimeout(timer);signal?.removeEventListener('abort',stop)}
  signal?.addEventListener('abort',clean,{once:true})
 })
}
let cache=new WeakMap(),ocrSession,activeLog,workerUrl
function stopOCR(){
 const s=ocrSession;ocrSession=null
 if(s)s.ready.then(w=>w.terminate()).catch(()=>{})
}
export function reset(){stopOCR();cache=new WeakMap();samples.clear()}
function localWorker(){
 if(workerUrl)return workerUrl
 const preload=`const pack=${JSON.stringify({eng:assets.eng,ara:assets.ara})};
 self.fetch=async url=>{let key=String(url).split('/').pop().split('.')[0];
 if(!pack[key])throw Error('Missing model '+key);
 const s=atob(pack[key]),bytes=new Uint8Array(s.length);
 for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
 return new Response(bytes)};\n`
 workerUrl=URL.createObjectURL(new Blob([unpack('core'),'\n;\n',preload,unpack('worker')],{type:'text/javascript'}))
 return workerUrl
}
function engine(lang){
 if(ocrSession?.lang===lang)return ocrSession.ready
 stopOCR()
 const ready=Tesseract.createWorker(lang,1,{workerPath:assets?localWorker():base+'worker.min.js',langPath:base,corePath:base,gzip:false,workerBlobURL:false,cacheMethod:assets?'none':'write',logger:m=>activeLog?.(m),errorHandler:e=>console.warn('OCR engine',e)})
 ocrSession={lang,ready}
 ready.catch(()=>{if(ocrSession?.ready===ready)ocrSession=null})
 return ready
}
export function prepare(files,lang,force){
 if(force||files.some(f=>!isPDF(f)))try{engine(lang).catch(()=>{})}catch{}
}
class Fonts{async fetch({filename}){return unpack('standard_fonts/'+filename)}}
class Maps{async fetch({name}){return {cMapData:unpack('cmaps/'+name+'.bcmap'),isCompressed:true}}}
pdfjs.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.js'
async function openPDF(file,signal,fn){
 const data=new Uint8Array(await limit(file.arrayBuffer(),signal,'File read'))
 const task=pdfjs.getDocument({data,isEvalSupported:false,...(assets?{useWorkerFetch:false,StandardFontDataFactory:Fonts,CMapReaderFactory:Maps}:{standardFontDataUrl:base+'standard_fonts/',cMapUrl:base+'cmaps/',cMapPacked:true})})
 try{return await fn(await limit(task.promise,signal,'Opening PDF',15000))}
 finally{task.destroy().catch(()=>{})}
}
async function raster(page,size,signal){
 const vp=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(4,size/Math.max(vp.width,vp.height))})
 const c=document.createElement('canvas');c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height)
 const t=page.render({canvasContext:c.getContext('2d'),viewport})
 try{await limit(t.promise,signal,'Rendering page');return c}catch(e){t.cancel();throw e}
}
export async function preview(p,signal){
 if(typeof p.snapshot==='string')return grab(p.snapshot,signal)
 if(p.snapshot)return p.snapshot
 if(p.file.src)p={...p,file:await resolveSource(p.file,signal)}
 if(!isPDF(p.file))return p.file
 return openPDF(p.file,signal,async doc=>{
  const canvas=await raster(await doc.getPage(p.n),1860,signal)
  const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.91));canvas.width=canvas.height=1
  if(!blob)throw Error('Preview unavailable');return blob
 })
}
async function picture(file,deep,signal){
 const url=URL.createObjectURL(file),img=new Image()
 try{
  img.src=url;await limit(img.decode(),signal,'Decoding image')
  const long=Math.max(img.naturalHeight,img.naturalWidth)
  if(!deep&&long>=1050&&long<=1700&&/\.png$/i.test(file.name))return file
  const scale=deep?Math.min(2.2,2450/long):Math.min(2,1450/long)
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale))
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height)
  return c
 }finally{URL.revokeObjectURL(url)}
}
async function recognize(input,options,signal,update){
 const {lang,deep}=options
 update('Starting OCR')
 activeLog=m=>update(m.status==='recognizing text'?'Recognizing text · '+Math.round(m.progress*100)+'%':m.status)
 try{
  const worker=await limit(engine(lang),signal,'OCR startup',30000)
  const pass=async mode=>{
   const {data}=await limit(worker.recognize(input,{tessedit_pageseg_mode:mode},{text:true,tsv:true}),signal,'Text recognition',60000)
   const raw=data.text.trim()
   const score=(lang.includes('ara')?Math.min(5,(raw.match(/درهم|غرف|الحمام|وحد|مربع|التسليم|تصريح/g)||[]).length)*8:0)+Math.min(80,data.confidence)+Math.min(6,(raw.match(/\b(?:unit|AED|permit|bedroom|bathroom|sq|handover|reference|yield|plan)\w*/gi)||[]).length)*7+Math.min(8,raw.length/15)
   return {raw,conf:data.confidence,score,tokens:tokens(data.tsv)}
  }
  let best=await pass('3')
  if(deep||best.raw.length<20||best.conf<65){
   update('Checking a second layout')
   const second=await pass('11')
   if(second.score>best.score||!best.raw)best=second
  }
  // A bilingual OCR pass can collapse a long amount to one digit, even with high confidence.
  const retries=[]
  if(lang.includes('ara')&&/درهم/.test(best.raw)){
   for(const t of best.tokens.filter(t=>t.w>t.h*3&&t.t.length<=3).slice(0,32)){
    if(!best.tokens.some(c=>c.t.includes('درهم')&&Math.abs(c.y-t.y)<t.h*.7&&Math.min(Math.abs(c.x+c.w-t.x),Math.abs(t.x+t.w-c.x))<.06))continue
    const safe=t.t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
    const re=new RegExp('(?<!\\S)'+safe+'(?=\\s+درهم)|(?<=درهم\\s)'+safe+'(?=\\s|$)','gu')
    const stripped=best.raw.replace(/[\u200e\u200f\u061c]/g,'')
    if([...stripped.matchAll(re)].length!==1)continue
    update('Rechecking price digits')
    const img=input instanceof Blob?await createImageBitmap(input):input
    const crop=document.createElement('canvas')
    const width=Math.min(1300,Math.round(t.w*img.width*2)),height=Math.round(t.h*img.height*width/(t.w*img.width))
    crop.width=width+36;crop.height=height+36
    const ctx=crop.getContext('2d')
    ctx.drawImage(img,t.x*img.width,t.y*img.height,t.w*img.width,t.h*img.height,18,18,width,height)
    if(img!==input)img.close()
    const px=ctx.getImageData(18,18,width,height)
    const light=px.data[0]<130
    for(let i=0;i<px.data.length;i+=4){
     const v=px.data[i]>130
     px.data[i]=px.data[i+1]=px.data[i+2]=(light?v:!v)?0:255
    }
    ctx.fillStyle='white';ctx.fillRect(0,0,crop.width,crop.height);ctx.putImageData(px,18,18)
    const {data}=await limit(worker.recognize(crop,{tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789,.'},{text:true}),signal,'Price check',15000)
    const amount=data.text.trim()
    retries.push({first:t.t,second:amount,confidence:data.confidence})
    if(/^(?:[1-9]\d{3,9}|[1-9]\d{0,2}(?:,\d{3}){1,3})(?:\.\d{1,2})?$/.test(amount)){
     best.raw=stripped.replace(re,amount);t.t=amount;t.score=data.confidence
    }
    if(retries.length>=3)break
   }
  }
  return {retries,raw:best.raw,tokens:best.tokens,conf:best.conf,method:deep?'Detailed OCR':'OCR'}
 }finally{activeLog=null;if(input instanceof HTMLCanvasElement)input.width=input.height=1}
}
function lines(items){
 const groups=[]
 let last
 for(const item of items){
  if(!item.str)continue
  const y=item.transform[5]
  if(last==null||Math.abs(y-last)>Math.max(3,item.height*.5))groups.push([])
  groups.at(-1).push(item);last=y
 }
 return groups.map(row=>{
  const i=row.findIndex(it=>it.dir==='rtl')
  const plain=a=>a.map(it=>it.str).join(' ').trim()
  // Some PDFs draw contextual Arabic glyphs individually in visual order.
  if(i<0||!row.some(it=>/[\ufb50-\ufdff\ufe70-\ufefc]/.test(it.str)))return plain(row)
  const part=row.slice(i)
  if(part.some(it=>/[a-z]/i.test(it.str))||part.filter(it=>it.dir==='rtl').length<2||part[0].transform[4]>part.at(-1).transform[4])return plain(row)
  return [plain(row.slice(0,i)),part.reverse().map(it=>it.str).join('').normalize('NFKC').trim()].filter(Boolean).join('\n')
 }).join('\n')
}
export async function analyze(queue,opt,signal,notify){
 const start=performance.now(),out=[]
 const entries=Object.keys(queue).flatMap(kind=>queue[kind].map(file=>({kind,file})))
 let cached=0
 const key=[opt.lang,opt.deep,opt.force,opt.interval,opt.extra].join('|')
 const abort=()=>stopOCR()
 signal.addEventListener('abort',abort,{once:true})
 try{
  for(const [i,{file:input,kind}] of entries.entries()){
   let file=input
   const name=file.name
   let pageNum=1,count=1
   const update=stage=>{if(!signal.aborted)notify({stage,name,index:i+1,total:entries.length,pageNum,count})}
   if(signal.aborted)throw Error('Cancelled')
   update('Reading file')
   try{
    if(file.src){update('Downloading original for live analysis');file=await resolveSource(file,signal)}
    let values=cache.get(file)?.get(key)
    if(values){cached++;update('Reusing extraction')}
    else{
     values=[]
     if(isVideo(file)){
      update('Opening video')
      await scan(file,signal,opt.interval||2,opt.extra,40-out.length,async (canvas,info,index,total)=>{
       count=total;pageNum=index
       const result=await recognize(canvas,opt,signal,msg=>update(info.stamp+' · '+msg))
       values.push({...result,...info,method:'Video OCR'})
      })
     }else if(isPDF(file)){
      await openPDF(file,signal,async doc=>{
       count=doc.numPages
       if(out.length+count>40)throw Error('Limit of 40 pages exceeded.')
       for(let n=1;n<=count;n++){
        pageNum=n;update('Reading PDF text')
        const page=await limit(doc.getPage(n),signal,'Reading PDF page')
        try{
         let raw=''
         if(!opt.force){
          try{raw=lines((await limit(page.getTextContent(),signal,'Reading text layer',9000)).items)}
          catch(err){if(signal.aborted)throw err}
         }
         if(raw.replace(/\s/g,'').length>=28&&!/\uFFFD.*\uFFFD/.test(raw))values.push({raw,method:'PDF text',conf:null})
         else{
          update('Preparing page for OCR')
          values.push(await recognize(await raster(page,opt.deep?2450:1650,signal),opt,signal,update))
         }
        }finally{page.cleanup()}
       }
      })
     }else values.push(await recognize(await picture(file,opt.deep,signal),opt,signal,update))
     if(values.some(v=>v.raw.length>60000))throw Error('Page too dense. Split the document.')
     if(!signal.aborted){if(!cache.has(file))cache.set(file,new Map());cache.get(file).set(key,values)}
    }
    if(out.length+values.length>40)throw Error('Limit of 40 pages exceeded.')
    out.push(...values.map((v,j)=>({...v,file,name,kind,n:j+1,text:v.raw})))
   }catch(e){throw Error(name+' · '+(e.message||e))}
  }
  return {pages:out,cached,elapsed:performance.now()-start}
 }catch(e){if(!signal.aborted)stopOCR();throw e}
 finally{signal.removeEventListener('abort',abort)}
}

import extracts from './extractions.json'
async function grab(src,signal){
 const res=await fetch(src,{signal})
 if(!res.ok)throw Error('Could not open source. Check your connection or sign in again.')
 return res.blob()
}
async function resolveSource(f,signal){
 if(!samples.has(f.src)){
  const b=await grab(f.src,signal)
  samples.set(f.src,new File([b],f.name,{type:b.type}))
 }
 return samples.get(f.src)
}
export function instant(item,fixed){
 const queue={ads:[],refs:[]},pages=[]
 const part=id=>extracts[id+(fixed?'b':'a')]
 const rows=item.bundle?[...part('07').filter(p=>p.kind==='ads'),...part('08').filter(p=>p.kind==='ads'),...part('07').filter(p=>p.kind==='refs')]:part(item.id)
 for(const row of rows){
  const {size,...p}=row
  const id=item.bundle&&p.kind==='ads'&&p.stamp?'08':item.bundle?'07':item.id
  const name=p.name,src='cases/'+id+'/'+name.slice(cases.find(c=>c.id===id).title.length+1)
  const list=queue[p.kind]
  let file=list.find(f=>f.src===src)
  if(!file){file={name,size,src,type:src.endsWith('mp4')?'video/mp4':'application/octet-stream'};list.push(file)}
  pages.push({...p,file})
 }
 return {queue,result:{pages,quick:true,cached:0,elapsed:0}}
}
