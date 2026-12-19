import {ui,language,rtl} from './local.js'
import React,{useRef,useEffect,useState} from 'react'
import {cases,preview,sample} from './engine.js'
export function thumb(id){
 return window.PVdata?'data:image/jpeg;base64,'+window.PVdata[id+'/poster.jpg']:'cases/'+id+'/poster.jpg'
}
function Viewer({item,close,start}){
 const dialog=useRef(null),[tab,change]=useState(0),[imgs,set]=useState([]),[err,error]=useState(''),[zoom,size]=useState(1)
 useEffect(()=>{
  dialog.current.showModal()
  const ctl=new AbortController(),urls=[]
  const url=file=>{const u=URL.createObjectURL(file);urls.push(u);return u}
  ;(async()=>{
   const [q,newq]=await Promise.all([sample(item,false,ctl.signal),sample(item,true,ctl.signal)])
   for(const file of [q.ads[0],q.refs[0],newq.ads[0]]){
    const video=file.type==='video/mp4',pic=video?file:await preview({file,n:1},ctl.signal)
    if(ctl.signal.aborted)return
    const d={video,name:file.name,pic:url(pic),href:url(file)}
    set(old=>[...old,d])
   }
  })().catch(e=>{if(!ctl.signal.aborted)error(e.message)})
  return()=>{ctl.abort();urls.forEach(s=>URL.revokeObjectURL(s))}
 },[])
 const current=imgs[tab]
 return <dialog ref={dialog} className="viewer" onClose={close}>
 <div className="top"><h2>{item.title}</h2><button onClick={close}>Close ×</button></div>
 <div className="tabs">{['Original','Listing record','Revised','Compare versions'].map((v,i)=><button key={v} aria-pressed={tab===i} onClick={()=>{change(i);size(1)}}>{v}</button>)}</div>
 <div className={'stage '+(tab===3?'duo':'')}>{err||((tab===3?[imgs[0],imgs[2]]:[current]).map((d,i)=>d?<div key={d.name}>{d.video?<video src={d.pic} controls playsInline preload="metadata"/>:<img alt={d.name} src={d.pic} style={zoom===1?{}:{width:zoom*100+'%',maxWidth:'none',height:'auto',maxHeight:'none'}}/>}</div>:<p key={i}>Opening file…</p>))}</div>
 <div className="tabs">{!(current?.video||item.ext==='mp4'&&tab===3)&&<button onClick={()=>size(zoom===1?1.65:1)}>{zoom===1?'Zoom in':'Fit'}</button>}{current&&<a download={current.name} href={current.href}>Download {current.name}</a>}{tab===3&&<p>Original on the left · Revised on the right</p>}<button className="primary" onClick={()=>start(item,tab===2)}>{tab===2?'Review revision →':'Review original →'}</button></div></dialog>
}
export function Gallery({start,manual}){
 const [item,show]=useState(null)
 const lead=rtl()?cases[5]:cases[7]
 return <div className="view gallery">
 <div className="heading"><div><small>PREPARED FOR JBJ GLOBAL REAL ESTATE</small><h1>Campaign gallery</h1></div><button onClick={manual}>Upload files</button></div>
 <div className="lead"><button className="poster" aria-label={'View '+lead.title} onClick={()=>show(lead)}><img src={thumb(lead.id)} alt={lead.title}/></button>
 <div className="feature"><small>{rtl()?'نموذج عربي وإنجليزي في مرسى خور دبي':'DUBAI MARINA  ·  12 SECOND FILM'}</small><h2>{lead.title}</h2><p>{rtl()?'قارن السعر في النسختين العربية والإنجليزية بسجل الوحدة ١٤٠٨، ثم راجع النسخة المعدّلة.':'Watch a launch film, then check the on-screen offer against the listing record. Open any sampled frame to inspect its wording.'}</p>
 <div className="pairbtn"><button onClick={()=>show(lead)}>{lead.ext==='mp4'?'Watch film':'View files'}</button><button className="primary" data-id={lead.id} onClick={()=>start(lead)}>Run review →</button></div></div></div>
 <div className="campaign"><div><h2>{rtl()?'مراجعة الحملة كاملة':'Review print and video together'}</h2><p>{rtl()?'قارن الإعلان والفيديو بسجل الوحدة نفسه.':'Compare the Maris Pier poster and reel with one unit record. See where the two offers disagree.'}</p></div><button id="bundle" onClick={()=>start({...cases[7],bundle:true})}>{rtl()?'مراجعة الملفين':'Check both assets →'}</button></div>
 <div className="links"><details><summary>{rtl()?'أمثلة عامة من السوق':'Public campaign references'}</summary><p>Study how developers present offers. These external examples are separate from the fictional reviews. No files are sent to these sites.</p>
<a target="_blank" rel="noreferrer" href="https://promotions.danubeproperties.com/paymentplan_offer/">Danube · Reservation and payment terms</a>
<a target="_blank" rel="noreferrer" href="https://danubeproperties.com/danube-launches-new-project-prices-start-from-dh399k/">Skyz · Prices by apartment type</a>
<a target="_blank" rel="noreferrer" href="https://www.damacproperties.com/en-us/communities/damac-hills-2/projects/evergreens/">DAMAC Evergreens · Price, plan and handover</a></details></div>
<div className="galleryline"><h2>More campaigns</h2><p>Demo uses saved text and live comparisons. Uploads run the full analysis.</p></div>
 <div className="shelf">{cases.filter(c=>c.id!==lead.id).map(c=><div className="piece" key={c.id}><button className="poster" onClick={()=>show(c)} aria-label={'View '+c.title}><img loading="lazy" src={thumb(c.id)} alt={c.title}/></button><h3>{c.title}{c.id==='06'?' · English + العربية':''}</h3><p>{c.kind} · {c.ext.toUpperCase()}</p><div className="pairbtn"><button onClick={()=>show(c)}>View files</button><button data-id={c.id} onClick={()=>start(c)}>Review →</button></div></div>)}</div>
 {item&&<Viewer item={item} start={start} close={()=>show(null)}/>}
 <p className="disclosure">An independent demonstration by PropVerify. All campaign material is fictional. Use fictional documents only.</p></div>
}
