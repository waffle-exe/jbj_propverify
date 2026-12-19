import {ui,language,rtl} from './local.js'
import React,{useRef,useState,useEffect} from 'react'
import {preview} from './engine.js'
import {compare} from './rules.js'
function Crop({page,words}){
 const canvas=useRef(null),[error,set]=useState(false)
 useEffect(()=>{
  const ctrl=new AbortController()
  let src
  ;(async()=>{
   const blob=await preview(page,ctrl.signal)
   if(ctrl.signal.aborted)return
   const im=new Image();src=URL.createObjectURL(blob);im.src=src;await im.decode()
   if(ctrl.signal.aborted)return
   const l=Math.min(...words.map(w=>w.x)),r=Math.max(...words.map(w=>w.x+w.w)),t=Math.min(...words.map(w=>w.y)),b=Math.max(...words.map(w=>w.y+w.h))
   const h=im.height,w=im.width,H=(b-t)*h,W=(r-l)*w
   if(!W||!H)throw Error()
   const scale=Math.min(830/W,115/H)
   const c=canvas.current,ctx=c.getContext('2d')
   ctx.fillStyle='#e6ebf1';ctx.fillRect(0,0,960,210)
   ctx.translate(480,105);ctx.scale(scale,scale);ctx.translate(-(l+r)*w/2,-(t+b)*h/2)
   ctx.drawImage(im,0,0)
   ctx.strokeStyle='#ed982a';ctx.lineWidth=4/scale;ctx.strokeRect(l*w-9/scale,t*h-9/scale,W+18/scale,H+18/scale)
  })().catch(()=>{if(!ctrl.signal.aborted)set(true)})
  return ()=>{ctrl.abort();if(src)URL.revokeObjectURL(src)}
 },[page,words])
 return error?<p>Use Compare pages to inspect this source.</p>:<canvas width="960" height="210" ref={canvas} aria-label="Highlighted source words"/>
}
function Evidence({hit,pages,kind}){
 const page=pages.find(p=>p.kind===kind&&p.name===hit.file&&p.n===hit.page)
 return <div><b>{hit.edited?'Edited transcript':hit.method} · {hit.stamp||'p. '+hit.page}</b>
 {hit.words&&page&&<><Crop page={page} words={hit.words}/><p>OCR scores · {hit.words.map(w=>w.t+' '+w.score+'%').join('  /  ')}</p></>}
 <p>“{hit.phrase}” → <strong>{hit.v}</strong></p></div>
}
function Trial({x,pages,name}){
 const [value,set]=useState('')
 const actual=pages.filter(p=>p.kind==='refs')
 const result=value.trim()&&compare([{name,raw:value,text:value,n:1,method:'Trial'}],actual)[0].rows.find(y=>y.key===x.key)
 return <div className="trial"><label>Test replacement wording<input maxLength="240" placeholder={'Try a full claim, e.g. '+x.ref[0].phrase} value={value} onChange={e=>set(e.target.value)}/></label>
 <p role="status">{!value.trim()?'This tests one claim without changing the review.':result?result.state+' · '+result.why.reason:'No comparable field detected. Include the field label or unit.'}</p></div>
}
export function Explain({x,pages,name}){
 const [open,set]=useState(false)
 return <details className="explain" onToggle={e=>set(e.currentTarget.open)}><summary>Why this result? <span>{x.why.rule}</span></summary>
 {open&&<div className="explained"><b>{x.why.impact}</b> · {x.why.reason} {x.why.delta}
 {x.guidance&&<p className="instruction"><b>Listing instructions</b> · {x.guidance.loc}<br/>“{x.guidance.quote}”</p>}<div className="sources">{['ad','ref'].map(k=><div key={k}><small>{k==='ad'?'Ad evidence':'Record evidence'}</small>{x[k].map((hit,i)=><Evidence key={i} hit={hit} pages={pages} kind={k+'s'}/>)}</div>)}</div>
 {x.ref.length>0&&<Trial key={x.key+x.state} x={x} pages={pages} name={name}/>}
 </div>}</details>
}
