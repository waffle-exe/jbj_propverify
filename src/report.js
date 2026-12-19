let source
import {tex} from './latex.js'
export async function downloadPDF(data){
 if(!source){const r=await fetch('vendor/compiler.txt');if(!r.ok)throw Error('Unable to download LaTeX engine');source=await r.text()}
 const url=URL.createObjectURL(new Blob([source],{type:'application/javascript'}))
 let worker,timer
 try{
  const pdf=await new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error('PDF compilation timed out. Export the LaTeX source and retry.')),35000)
   worker=new Worker(url)
   worker.onerror=()=>reject(Error('Unable to start local pdfLaTeX. Check browser permissions.'))
   worker.onmessage=({data:d})=>{
    if(d.result!=='ok')return reject(Error('LaTeX compilation failed. Save the source to inspect it.'))
    if(!d.cmd)worker.postMessage({cmd:'writefile',url:'main.tex',src:tex(data)})
    if(d.cmd==='writefile')worker.postMessage({cmd:'compilelatex'})
    if(d.cmd==='compile')resolve(d.pdf)
   }
  })
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}))
  a.download='PropVerify-'+data.reports[0].name.replace(/\.[^.]+$/,'').replace(/[^a-z0-9-]/gi,'-')+'.pdf'
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }finally{clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)}
}
