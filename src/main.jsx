import {Invitation,Methods} from './Invitation.jsx'
import {ui,language,rtl} from './local.js'
import {Gallery,thumb} from './Gallery.jsx'
import {Explain} from './Explain.jsx'
import {explain} from './trace.js'
import {tex} from './latex.js'
import React,{useState as state,useRef,useEffect,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {instant,cases,cover,sample,prepare,analyze,preview,reset} from './engine.js'
import {isVideo} from './video.js'
import {compare} from './rules.js'
import {downloadPDF} from './report.js'
const fields=['Unit','AED amount','Bedrooms','Bathrooms','Area','Handover','Permit','Reference','Payment plan','Down payment','Monthly rate','Security deposit','Rent period','Rent cheques','Service charge','Parking','Furnishing']
const labels={setup:'Documents',results:'Findings',library:'Campaign gallery',guide:'Review guide'}
const paths={setup:'M4 4h6l2 3h8v13H4z M4 10h16',results:'M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h4',library:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',guide:'M3 5Q7 3 12 6Q17 3 21 5v15q-4-2-9 1q-5-3-9-1z M12 6v15',logo:'M3 21V3h10a6 6 0 1 1 0 12H9 M8 21V8h6',ads:'M3 4h18v16H3z M3 16l6-6 5 5 3-3 4 4 M16 8h.1',refs:'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6m-6 4h4',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3'}
function Icon({name}){return <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>}
function Drop({kind,files,add,remove}){
 const ad=kind==='ads'
 return <><label className="drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();add(e.dataTransfer.files)}}>
 <input type="file" multiple id={kind} accept={(ad?".mp4,.mov,.m4v,.webm,":"")+".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"} onChange={e=>{add(e.target.files);e.target.value=''}}/>
 <i><Icon name={kind}/></i><div><b>{ad?'Advertisements':'Reference documents'}</b><p>{ad?'One creative per file':'Records for the same unit'}</p></div><span>Browse</span></label>
 <div id={kind+'List'}>{files.map((f,i)=><div className="file" key={f.name}>{f.name} · {Math.ceil(f.size/1024)} KB<button aria-label={'Remove '+f.name} onClick={()=>remove(i)}>×</button></div>)}</div></>
}
function Status({progress,cancel}){
 const [seconds,set]=state(0)
 useEffect(()=>{const start=performance.now(),timer=setInterval(()=>set((performance.now()-start)/1000),250);return()=>clearInterval(timer)},[])
 const {stage,index,total,pageNum,count,name}=progress
 return <div id="message" role="status"><div><b>{stage}</b><p>{name} {index?' · file '+index+' of '+total+' · page or frame '+pageNum+' of '+count:''} · {seconds.toFixed(1)}s</p></div><button onClick={cancel}>Cancel</button></div>
}
function ImagePage({p,zoom=100,id}){
 const [url,set]=state(''),[err,fail]=state('')
 useEffect(()=>{let src;const ctl=new AbortController();set('');fail('')
 preview(p,ctl.signal).then(blob=>{if(!ctl.signal.aborted){src=URL.createObjectURL(blob);set(src)}}).catch(e=>{if(!ctl.signal.aborted)fail(e.message)})
 return()=>{ctl.abort();if(src)URL.revokeObjectURL(src)}
 },[p.file,p.n])
 return url?<a href={url} target="_blank" rel="noopener"><img id={id} alt={p.name} src={url} style={{width:zoom+'%'}}/></a>:<p>{err||'Rendering page…'}</p>
}
function Pane({pages,kind}){
 const [idx,select]=state(0),[zoom,setZoom]=state(100)
 return <div><small>{kind==='ads'?'Advertisement':'Reference'}</small><select aria-label={kind+' page'} onChange={e=>select(+e.target.value)}>{pages.map((p,i)=><option key={i} value={i}>{p.name} · {p.stamp||'p.'+p.n}</option>)}</select><div className="pan"><ImagePage p={pages[idx]} zoom={zoom} id={kind+'picture'}/></div><label>Zoom<input type="range" min="60" max="300" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label></div>
}
function download(data,format){
 if(format==='tex'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([tex(data)],{type:'text/plain;charset=utf-8'}));a.download='PropVerify-findings.tex';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return
 }
 if(format==='pdf')return downloadPDF(data)
 const rows=[['File','Decision','Field','Status','Ad','Reference','Ad evidence','Source evidence','Action','Rule','Reason','Difference']]
 for(const r of data.reports){
  for(const x of r.rows)rows.push([r.name,r.status,x.key,x.state,...['v','loc'].flatMap(k=>[x.ad,x.ref].map(list=>list.map(hit=>hit[k]).join(' | '))),x.action,x.why.rule,x.why.reason,x.why.delta])
  for(const w of r.warnings)rows.push([r.name,r.status,'Warning','Review','','','','',w,'','',''])
 }
 const quote=v=>'"'+(/^[\s]*[=+@-]/.test(v)?"'":'')+String(v).replaceAll('"','""')+'"'
 const body=format==='csv'?'\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n'):JSON.stringify(data,null,2)
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:format==='csv'?'text/csv':'application/json'}));a.download='PropVerify-findings.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function Matrix({reports}){
 const keys=[...new Set(reports.flatMap(r=>r.rows.map(x=>x.key)))]
 return <div className="matrix"><h2>{rtl()?'مقارنة الإعلانات':'Across the campaign'}</h2><p>Highlighted rows contain different extracted values across ads. A dash means no value was read. Check whether offers and units are comparable.</p><table><thead><tr><th>Field</th>{reports.map(r=><th key={r.name}>{r.name}</th>)}</tr></thead><tbody>{keys.map(k=>{
 const vals=reports.map(r=>[...new Set((r.rows.find(x=>x.key===k)?.ad||[]).map(h=>h.v))].sort().join(' · '))
 return <tr key={k} className={new Set(vals.filter(Boolean)).size>1?'diff':''}><td>{k}</td>{vals.map((v,i)=><td key={i}>{v||'—'}</td>)}</tr>
 })}</tbody></table></div>
}
function Clip({file}){
 const [url,set]=state('')
 useEffect(()=>{const staticURL=typeof file==="string"?file:file.src;const u=staticURL||URL.createObjectURL(file);set(u);return()=>{if(!staticURL)URL.revokeObjectURL(u)}},[file])
 return <details><summary>Play source clip</summary>{url&&<video controls playsInline preload="none" src={url}/>}</details>
}
function Frame({file}){
 const [url,set]=state('')
 useEffect(()=>{const staticURL=typeof file==="string"?file:file.src;const u=staticURL||URL.createObjectURL(file);set(u);return()=>{if(!staticURL)URL.revokeObjectURL(u)}},[file])
 return url?<img src={url} alt="Sampled frame"/>:null
}
function Results({live,run,reports,update,required,back,retry,demo,notes,setNotes}){
 const [filter,toggle]=state(false),[search,find]=state(''),[idx,select]=state(0),[open,expand]=state(false)
 const dlg=useRef(null),editor=useRef(null)
 const {pages,elapsed,cached}=run,p=pages[idx],rows=reports.flatMap(r=>r.rows)
 const total=s=>reports.filter(r=>r.status===s).length
 const active=x=>(!filter||x.state!=='Match')&&JSON.stringify(x).toLowerCase().includes(search.trim().toLowerCase())
 const issues=rows.filter(x=>x.state!=='Match')
 const [printing,print]=state(false)
 async function save(format){if(format==='pdf')print(true);try{await download({created:new Date().toISOString(),required,notes:(run.quick?"Demo using saved extractions. ":"")+notes,reports,pages:pages.map(({file,snapshot,...v})=>v)},format)}catch(e){alert(e.message)}finally{print(false)}}
 function show(r){select(pages.findIndex(x=>x.name===r.name&&x.kind==='ads'));expand(true);requestAnimationFrame(()=>editor.current.scrollIntoView())}
 return <div id="results" className="view">
 <div className="intro"><div><h1>Findings</h1><h2 id="summary">{total('Hold')}{rtl()?' موقوف · ':' hold · '}{total('Review')}{rtl()?' للمراجعة · ':' review · '}{total('Fields match')}{rtl()?' مطابق':' matching'}</h2></div>
 <div>{['csv','json','tex','pdf'].map(k=><button id={k} disabled={printing} key={k} className={k==='pdf'?'primary':''} onClick={()=>save(k)}>{k==='pdf'?(printing?'Typesetting…':'Export PDF'):k==='tex'?'LaTeX ↓':k.toUpperCase()}</button>)}</div></div>
 <div id="stats">{[['Fields checked',rows.length],['Conflicts',rows.filter(x=>x.state==='Conflict').length],['Needs review',rows.filter(x=>!['Match','Conflict'].includes(x.state)).length],['Matched',rows.length-issues.length]].map(([label,v])=><div key={label}><small>{label}</small><b>{v}</b></div>)}</div>
 {run.quick?<div className="actions"><p>{rtl()?'نص مستخرج مسبقاً والمقارنة مباشرة':'Demo · Saved OCR and PDF text, compared live'}</p><button id="live" onClick={live}>{rtl()?'تحليل الملفات الأصلية':'Analyze originals live'}</button></div>:( <p className="timing">{pages.length}{rtl()?' صفحات · صفحات التعرف الضوئي ':' pages / frames · '}{pages.filter(x=>x.conf!=null).length}{rtl()?' · ملفات أعيد استخدامها ':' OCR pages / frames · '}{cached}{rtl()?' · مدة الاستخراج ':' files reused · Extraction in '}{(elapsed/1000).toFixed(2)}{rtl()?' ثانية':'s'}</p>)}
 {demo?.fixed&&demo.initial&&<div id="delta">Original · {demo.initial.join(', ')||'No flagged fields'} — Revised · {issues.map(x=>x.key).join(', ')||'No flagged fields'}. Check any removed claims on the artwork.</div>}
 <div className="actions"><button id="sources" onClick={()=>dlg.current.showModal()}>Compare pages</button><input id="search" type="search" value={search} placeholder="Search fields or evidence" onChange={e=>find(e.target.value)}/><button id="back" onClick={back}>Edit inputs</button></div>
 <div className="filters"><button id="filter" aria-pressed={filter} onClick={()=>toggle(!filter)}>{filter?'Show all fields':'Show issues only'}</button>{demo&&<button id="retry" onClick={retry}>{demo.fixed?'Run original ad':'Run corrected ad'}</button>}</div>
 <dialog ref={dlg}><div className="top"><h2>Source comparison</h2><button id="close" onClick={()=>dlg.current.close()}>Close ×</button></div><div className="pair">{['ads','refs'].map(k=><Pane key={k} kind={k} pages={pages.filter(page=>page.kind===k)}/>)}</div></dialog>
 {reports.map(r=>{const frames=pages.filter(x=>x.stamp&&x.name===r.name&&x.kind==='ads');if(!frames.length)return null
 return <div className="reel" key={r.name}><h2>{rtl()?'إطارات الفيديو':'Frame evidence'} · {r.name}</h2><p>{frames.length} frames over {frames[0].duration.toFixed(1)}s. Select a frame to inspect or correct its text. Audio and unsampled footage require manual review.</p><Clip file={frames[0].file}/><div className="frames">{frames.map(f=>{
 const hits=r.rows.filter(row=>row.ad.some(h=>h.page===f.n))
 const flags=hits.filter(row=>row.state!=='Match')
 return <button key={f.n} className={flags.length?'attention':''} onClick={()=>{select(pages.indexOf(f));expand(true);requestAnimationFrame(()=>editor.current.scrollIntoView({block:'start'}))}}><Frame file={f.snapshot}/><b>{f.stamp}</b><span>{flags.length?flags.map(x=>x.key).join(', '):hits.length+' fields'}</span></button>})}</div></div>})}
 <details className="panel" ref={editor} open={open} onToggle={e=>expand(e.currentTarget.open)}><summary>Inspect source pages &amp; correct extracted text</summary>{open&&<>
 <p>Check numbers against the original. Edits update findings and appear in the export. A fresh analysis restores extracted text.</p>
 <select value={idx} onChange={e=>select(+e.target.value)}>{pages.map((x,i)=><option value={i} key={i}>{x.kind==='ads'?'Ad':'Reference'} · {x.name} · {x.stamp||'p.'+x.n}</option>)}</select>
 <div className="pair"><div><ImagePage id="image" p={p}/></div><div><p>{p.method} {p.conf!=null?' · '+p.conf+'% confidence':''}</p><textarea dir="auto" id="transcript" value={p.text} onChange={e=>update(idx,e.target.value)}/><button onClick={()=>update(idx,p.raw)}>Restore extraction</button></div></div></>}</details>
 {rtl()?<p className="keyline">افتح «لماذا ظهرت هذه النتيجة؟» لمراجعة الأدلة وتجربة التصحيح. تشير درجة الثقة إلى دقة قراءة النص فقط. يصدر ملف PDF بالإنجليزية في صفحة واحدة، ويحتفظ ملف JSON بالأدلة كاملة.</p>:<p className="keyline">Expand <b>Why this result?</b> to inspect evidence and test a replacement. OCR scores describe text recognition only. Export PDF typesets a one-page summary locally with pdfLaTeX. JSON retains the full evidence.</p>}
 {reports.length>1&&<Matrix reports={reports}/>}
 <div id="reports">{reports.map(r=><article key={r.name} className="panel"><div className="title"><h2>{r.name}</h2><button className="view" onClick={()=>show(r)}>View ad</button><span className={'badge '+(r.status==='Hold'?'conflict':r.status==='Review'?'':'match')}>{r.status}</span></div>
 {r.mixed&&<div className="mixed"><strong>{rtl()?'إعلان باللغتين العربية والإنجليزية':'Arabic and English detected'}</strong><span>{rtl()?'حقول مشتركة':'Paired fields'} <b>{r.rows.filter(x=>x.bilingual).length}</b></span><span>{rtl()?'اختلافات بين اللغتين':'Language differences'} <b>{r.rows.filter(x=>x.bilingual?.result==='Differ').length}</b></span></div>}
 {r.warnings.map((w,i)=><p className="warn" key={i}>{w}</p>)}
 {r.rows.filter(active).sort((a,b)=>(a.state==='Match')-(b.state==='Match')).map(x=><div key={x.key} className={'finding '+(x.state==='Match'?'same':'flag')}><div><h3>{x.key}</h3><span className={'badge '+x.state.toLowerCase()}>{x.state}</span></div>
 {['ad','ref'].map(k=><div key={k}><small>{k==='ad'?'Advertisement':'Reference'}</small>{!x[k].length?'No value detected':x[k].map((hit,i)=><div key={i}>{r.mixed&&hit.lang&&<span className="script">{hit.lang==='ar'?'العربية':'English'}</span>}<bdi dir="ltr"><b>{hit.v}</b></bdi>{hit.words?.some(w=>w.score<75)&&<small className="weak">Inspect low OCR score</small>}<p>{hit.loc}<br/><bdi>“{hit.original||hit.line}”</bdi></p></div>)}</div>)}
 <div><small>Reviewer action</small>{x.bilingual&&<strong className="cross">{({Differ:rtl()?'اختلاف بين اللغتين':'Language mismatch',Agree:rtl()?'تطابق بين اللغتين':'Both languages agree',Check:rtl()?'تحقق من السياق':'Check both versions'})[x.bilingual.result]}</strong>}{rtl()&&x.bilingual?.result==='Differ'?<>الإنجليزية <bdi>{x.bilingual.en[0]}</bdi> والعربية <bdi>{x.bilingual.ar[0]}</bdi>. راجع القيمتين مع السجل قبل النشر.</>:x.action}</div><Explain x={x} pages={pages} name={r.name}/></div>)}
 {!r.rows.some(active)&&<p>No fields in this view.</p>}{r.omitted.length>0&&<p>Reference fields absent from the extracted ad · {r.omitted.join(', ')}</p>}</article>)}</div>
 <div className="group"><h2>Reviewer notes</h2><p>The first 128 characters of longer notes appear on the one-page brief. JSON retains the full note.</p><textarea dir="auto" id="notes" maxLength="2000" value={notes} onChange={e=>setNotes(e.target.value)}/></div></div>
}
function App(){
 const [welcome,invite]=state(true)
 useEffect(()=>{const reload=e=>{if(e.persisted)location.reload()};window.addEventListener('pageshow',reload);return()=>window.removeEventListener('pageshow',reload)},[])
 const [arabic,setArabic]=state(false)
 const [view,go]=state('library'),[queue,setQueue]=state({ads:[],refs:[]}),[opts,setOpts]=state({lang:'eng+ara',force:false,deep:false}),[required,requireFields]=state([]),[progress,show]=state(null),[message,notify]=state(''),[run,setRun]=state(null),[demo,setDemo]=state(null),[cur,pick]=state(3),[notes,setNotes]=state('')
 const [checking,setChecking]=state(false),[health,setHealth]=state(null)
 const current=useRef(null),item=cases[cur],files=[...queue.ads,...queue.refs],busy=!!progress
 const reports=useMemo(()=>{
  if(!run)return []
  const list=compare(run.pages.filter(p=>p.kind==='ads'),run.pages.filter(p=>p.kind==='refs'))
  for(const r of list)for(const key of required)if(!r.rows.some(x=>x.key===key)){
   r.rows.push({key,state:'Missing',ad:[],ref:[],action:'Required field not detected. Check the artwork or add this detail.'})
   if(r.status!=='Hold')r.status='Review'
  }
  for(const r of list)for(const x of r.rows)x.why??=explain(x)
  return list
 },[run,required])
 const issues=reports.flatMap(r=>r.rows).filter(x=>x.state!=='Match')
 function nav(page){
  document.body.classList.remove('open')
  if(page==='results'&&!run){notify('Select both inputs and run a review first.');page='setup'}
  go(page);window.scrollTo(0,0)
 }
 function change(k,list,err=''){
  const q={...queue,[k]:list};setQueue(q);setRun(null);setDemo(null);setNotes('');notify(err)
  prepare([...q.ads,...q.refs],opts.lang,opts.force)
 }
 function add(k,entries){
  const list=[...queue[k]],errors=[]
  for(const f of entries){
   if(!f.size||(isVideo(f)?k!=='ads'||f.size>104857600:! /\.(png|jpe?g|webp|pdf)$/i.test(f.name)||f.size>20971520))errors.push('Unsupported file, wrong input or size limit exceeded · '+f.name)
   else if(list.some(x=>x.name===f.name))errors.push('Duplicate file name: '+f.name)
   else if(files.length+list.length-queue[k].length>=12)errors.push('Limit of 12 files.')
   else list.push(f)
  }
  change(k,list,errors.join(' '))
 }
 function setting(k,value){
  const next={...opts,[k]:value};setOpts(next);setRun(null);prepare(files,next.lang,next.force)
 }
 async function start(property=null,fixed=false){
  if(current.current)return
  if(!property&&(!queue.ads.length||!queue.refs.length))return notify('Add at least one advertisement and one reference document.')
  if(property&&!demo&&files.length&&!confirm('Replace your selected files with this sample?'))return
  if(property&&!opts.deep&&!opts.force){
   const {queue:q,result}=instant(property,fixed)
   setQueue(q);setDemo({item:property,fixed,initial:demo?.item.id===property.id&&!!demo?.item.bundle===!!property.bundle?issues.map(x=>x.key):null})
   setOpts({...opts,interval:2,extra:'',lang:property.id==='06'?'eng+ara':'eng'})
   setNotes('');notify('');setRun(result);go('results');window.scrollTo(0,0);return
  }
  const ctl=new AbortController();current.current=ctl
  nav('setup');notify('');show({stage:'Opening documents'})
  try{
   const selected=property?{...opts,interval:2,extra:'',lang:property.id==='06'?'eng+ara':'eng'}:opts
   let q=queue
   if(property){
    q=await sample(property,fixed,ctl.signal)
    if(property.bundle){
     const print=await sample(cases.find(x=>x.id==='07'),fixed,ctl.signal)
     q={ads:[...print.ads,...q.ads],refs:print.refs}
    }
    if(ctl.signal.aborted)return
    setQueue(q);setDemo({item:property,fixed,initial:demo?.item.id===property.id&&!!demo?.item.bundle===!!property.bundle?issues.map(x=>x.key):null})
    setRun(null);setNotes('');prepare([...q.ads,...q.refs],selected.lang,opts.force)
   }

   const result=await analyze(q,selected,ctl.signal,show)
   if(!ctl.signal.aborted){setRun(result);go('results');window.scrollTo(0,0)}
  }catch(e){notify(ctl.signal.aborted?'Review cancelled. Files are still selected.':e.message)}
  finally{if(current.current===ctl){current.current=null;show(null)}}
 }
 function cancel(){current.current?.abort()}
 async function checkBrowser(){
  if(current.current)return
  const ctl=new AbortController()
  current.current=ctl;setChecking(true);setHealth(null)
  try{
   const q=await sample(cases[0],false,ctl.signal)
   const fresh=Object.fromEntries(Object.entries(q).map(([key,list])=>[key,list.map(f=>new File([f],f.name,{type:f.type}))]))
   const check=await analyze(fresh,{lang:'eng',deep:false,force:false},ctl.signal,({stage})=>setHealth({label:stage}))
   const ad=check.pages.filter(x=>x.kind==='ads'),ref=check.pages.filter(x=>x.kind==='refs')
   const amount=compare(ad,ref)[0]?.rows.find(x=>x.key==='AED amount')
   const passed=ad[0]?.method==='OCR'&&ref[0]?.method==='PDF text'&&amount?.state==='Conflict'&&amount.ad[0]?.v==='AED 5,805,000'&&amount.ref[0]?.v==='AED 5,850,000'
   setHealth({passed,label:passed?'Passed · The image and PDF show a price difference of AED 45,000.':'Review needed · The two expected prices were not both recognized.'})
  }catch(e){setHealth({passed:false,label:ctl.signal.aborted?'Check cancelled.':e.message})}
  finally{setChecking(false);current.current=null}
 }
 const update=(idx,text)=>setRun(r=>({...r,pages:r.pages.map((x,i)=>idx===i?{...x,text}:x)}))
 return <>{welcome&&<Invitation dismiss={()=>invite(false)} review={()=>{invite(false);start({...cases[7],bundle:true})}} methods={()=>{invite(false);nav('guide')}}/>}<aside><div className="signature"><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAcEAAAJYCAYAAAAaOl3+AAAQAElEQVR4nOzdCbBtVXkn8O9qbOcocZ5wjhCVxjFqYTtExKGjdhsttSKmEzsxDt2xE7WchzhFTbrVUst5SpxQ25iKiqhAjKDBYCOTCsgoCoriBMbp9rc8F4MocM/l7L3XPt/vV/XVvjzeg/fuOW/9z7f2WmtfKoDRbG5unri5M/cIYOUuFQBQlBAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEASjr1wIY0yuydonlnRTAym0EABRlOhSAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZO3qy/Obm5rXzsluwU2dubGwcEwBLyLH37sEqfW9HIZjuk/XmYKfem/WQANimDMA2ZrwnWKWjdhqCAIxr72DVNt0TBKAsnSAAVW3oBAEoSycIMA8/DVbtp0IQYB5ODlbtUkIQYB6ODlZOCALMgxAcgIUxADOwsbFxQl4+G6zK57P+ZSN2YHNzc8+8POhC/vXls/bIaj/n2kFz2ladlfW1rI/lG/pdAbADOQbfOC83z7r11vU3s3YPY+4FHZZ1TtbpWcdlnZv1uVgcXdmusaMQ3K58oXbJy22zfhKLF6l9vdvW//e3sq4e6+WUrCOzDsg6tP1zfqO/FgAjyrH3OrEYc2+ZdYus28Vi/L18rJ+Ds47POjEWY3C7npxj76nb+cWDhuDFyRfqZnm5c9YzY/FpZo6+k/WirDflN/3MAOhYjrt3jcVM3r1iMWs3V6/LelmOu8fFJTBpCJ4nX5Tbx6JtnZuPZz0yX4SvBsDM5Nj7nLw8O+ajdXkvzXp3jrvfjBXoIgSbfDFemJenxny8PF+EPwuAmcpx96p5adOGV4r+/TBrzxx3j40V6mZ1aP7BnhbzWQL8YQEIzF2OY2fn5RUxD89ddQA23XSCzdZc9T9F/26dL8ZRATBzW91gWz3Z86KZtrhylxx3vxsr1tU+wfwDfjL6d4IABNbFVjf4qujbx4YIwKbHzfJfjL79KADWyyujb6fHQHoMwd7vC/4kANbLt6Nvgz1Bo8cQ7H2qUQgCjGuwEOzxAO1jom+bAcCYSoWg6VAAzq/UdGjrBHt+grKnOwOMa7Dmo7sQ3NjYaCFzQvRLJwgwrlLToU3P2xDcEwQYV7kQ7JlOEGBcg427QnB57gkCjEsn2BEhCDAuIdgR06EA4zId2hGdIMC4dIIdEYIA4xKCHRGCAOMSgh1xTxBgXO4JdkQnCDAunWBHhCDAuIRgR0yHAozLdGhHdIIA49IJdkQIAoxLCHZECAKMq9x0aM+PK/pxMKrNzc3X5OUxW//4/Vg8auvHW/WjJa9D/9wfxry0weXMrDM2NjbODqrq/cO9e4IdsTBmfI8539dXDAaRHzba5eSsr2QdnXVI1ocyHM8MmNZgId3dk+VnwEN1WWc3zLpL1n/PenPWGRmO+2XtHTCdwZoPIbg89wSp5veyPppB+O2st2bdPlg3G9G3wZoPIbg806FU9etZ+2YdlkH47qybBOui9xmucp1gz59KTIeO74igNw/N+lIG4VuybhzMXe8NkU6wI6ZDx3dw0KNLZz0q68sZhH+Xdf1grnof1wZbld9rCPbcbZkOHd9bs96d9YWgV4/IOjSD8EbBHJXtBG2RWJ4QHNnGxsbheXnYef+cA+2d8rJH1p5Zt8xqHch1sy4XTKm9Dp/M1+fO+ZqdFrA6TozpiBCcWA6wn87Lpy/44zn4XisvbbHGrWMRkPfP2jUYUwvCg/K12Ctfp68Fc1F2YYwQXJ6FMZ3KQfeMvLQ69Lwfy8H4lXl5fPTpK1t17jZ+7jWzdo95uGksOsK7CsLZ6H2LhE6wIzrBGclB+Ak5GLfw+J2Yximx2HTePjy101jafc1T8/f1lVhS/jlulpcHb9Udom/t99qC8C75Z/16wCUjBDtidej8/H7WUVlXi/GdmCHwnFiB/O8cn5e/arW1EvN2WdeLxf3QG8RiKniv6EcLwn/IulPQO2eHdsY+QVamTcllaDwuv3xXjO/SMYCthSe/tPgk/5xt/17rPK8Qffjt/D3dP3+//xj0rPfVoeXODvUUCVYqB+G2xeL4GN+on7Dzz/mevNw265jox/MDLplyIagTZAhTPOZo9L9jGYRfjMU9w7+PPuyZ3eDvBuycA7Q74p4g3csgPCfrQfnlc6OPD24vDHpW9p6g6dDlWR06X1O8ryZ9L28tynl0TO9W2Q0+KeiVs0M70/N0qE5wvqZ4X/XwXm4LZU6P6T3X+aLskIfqdkQIMivZDbZP0W+M6V0+63lBjzxKiW0TgszRm6KPge4aQY/KnhgjBJfnniCzk93gSXn5QMA8CcGO6ASZq6cHzJPp0I4IQWYpu8Fj8/K+gPnRCXbEdChz9syA+RGCHdEJMltb3eCJAfNiOrQjQpC584w/5sajlICVEYLMzWBbOITg8nSCzN0ZAfOiE+yIhTHMnRBkboRgR3SCzJ0QZG7KPVm+Z0KQuROCzE25TtCT5RnCFO+rHj80fSNgXsqFoCfLM4Qp3le2IcEl555gR0yHAozLPcGOCEGAcekEO2KLBMC4hGBHdIKwcx8OWJ4Q7IgQhJ05Juu1ActzT7AjpkOZu5vFNB67sbHh7w87oRPsiE6QubtPjO9DGYAHB+yMEOyIEGS2Njc3217Je8f4/mfQs97HNdOhHTGdw5zdJesqMa63ZBd4fNCz3g91GOyQEsemLU8Izpdj0yL2iXG1vy/PCrhkynWCjk1jCI5Ni7hfjOuN2QWeGnDJuCfYEfcEmaW8H3iNvNwuxvPDrOcHXHJCsCOmQ5mrsbvA1+kCWREh2BGdIHN13xjPfllPCViNwZqPXlcEWRjDEKZ4X3XxXs6p0GvGOIti2p/3GdkBPjTrnIDV0Al2RAiyjMlDMAPw+nk5KOuqMazvZ7Xw+1AwN13PcOV7ykN1O2J16HyVWx2aAbhrXj6ZtWsM65tZv5OD1f8L5qjnfYKDjrmmQ5enE5yvUvsEMwDbGaGfjuED8IisOwjAWeu5Exz0w2uvIdhzJ2hhzHyV6QQzAG+Sl3/Ouk4M6/UZfntmfTlghpwYszyd4HyV6AQzAHfLSzus+poxnDOy/luGn+cDroeep0N/EAPSCVLJ2neCGYC3iMU9wCED8HVZuwvAtdLzDNePY0DuCS5PJzhfa90JZgDuFYsAvHoM47BY3Pv7k6xvBYxj0BC0OnR57gnO19p1ghl8LfD2zXpU1h4xjP2zXpLB94lgXfU8HTpo4+Ge4PJ0gvO1Fp3g1hmgv5f1wBhuA/y5WX+b9dcZfl8MmE7JTrBnOkGWsaPuM4Oureq8+lZdY+t67ViE3h1jOCdmvSYWT3/4ZlBFz+Paj2JAQnB5QpBl7JGBdtA2ft5lYrGYpQXe2A+9/U7WB7PensH30aCinm9B6QQ7IwRZRgu0u0WfXp71IcFH9H0LSifYGfcEmbPjYrHF4Q0ZfmcH9K/kwpieCUHmqE13/lUG3yEB82I6tDMO0GZO/ncrD7flYtgiwba5J8ictBNk/mhzc/MreT0q64QMxDMD5kMn2BnToczJ/bbq5zIQv5eXk7LO2vqhk7MOzWpPgTg9Q/KUoBpbJNg2nSBzd6WsW13gx/Y974sMyXY5POtTsegej8062r7BtVb2lC7Hpi1PCM6Xg9m377Zb9XMZjt+IxfmhT81APCJYJ2W3SPR8M7RXQpCq2qk19836XAbiG7bOLWU99JwFg465QnB5QpDqWkf9R1nHZxA+McttFYZUcmFMt615TgOdE8zVFO+rb8diwcnFaR9I2+kyV96qdt/uctG39vv9m6wWhO280de6b8gAbJGAGTsig+HusUMZLrvEIhDPC8ebZD0yFtOSvbhB1guznp2/33fm9eX5Z95O8MN2DBqCpkOhY+3htW2je9YxWZ/JemdW2/LQnjLxpKzPRT8um/UHsbhn+OfBnJTdIiEEYYYyCL+W9bKstoJzt6znZn05+vGyDMI/DebCwpjOWMrOENbuyfJNe+ht1nPyy5tnPSIWe/t68GpBOBs9d4KDLozRCS7HaTF0K4Pwp226NL/cI+txWd+L6b0qg/ABQe90gp3pdXXopYM5m+J9Nfr/M4NwM+vV+eXuWQfGtFr3vV8G4V4BO1NyYUyv06H/FszZFO+ryd7LGYSn5eVeWc+IaWcx/kPWhzMIdw96ZWEM22I6lFnZmiJ9QX758JhW2+bxdxmEZlP61HMWDDqbIgSX47QYZimDcL+8PDWmdZtYbOuAZdgn2BEhyGxlEL44L++NaT03u8GbB2yfEOyIEGTuHhWLRyNNpd0ffGnA9gnBjrgnyKxtnX37iJjWA7Mb3CPoiX2CbItOkNnbOtfzzTGtZwU9sU+wM73uE9QJztsU76tePzg9Lab14OwGdwt60fNDde0T7EjPbxQu3loem7YT7ezRvLw6pvW4oBc9j20lp0N7fUEGfTEYnE7wF70lpvWH2Q1eIeiBfYKd0QkyBJ3g+WQ3eFhejonptAB8VMBFKzkd6p4gQ9AJ/rK3xbQeGfTA6tDO6AQZgk7wl70zpnX7nBK9TDA1q0PZFp0gayWnRE/Jct2H1wAADq5JREFUy2djOi0A7Rnkotgs3xH7BFlH74lpCcHp2SLBtghB1tH+Ma3LBlMru0Xi14JlCEHW0akxrV7XAFRiiwTb4p4gayfvC34rL+cE9MnCmI7oBFlXpwT0yT3BjghB1tVpAX0adNx1T3A5pkNZV1N2gvbfTq/sZnkhuBydIOvqGwF90gl2RAjC6lkdOr2yq0OF4HKEIMC4dIIdcU8QYFxCsCM6QYBxCcGOCEGAcQnBjghB1tXlYjrfD6bW89gmBDviniDr6oYxneODqZV9nqAQXI5OkHU1ZQgeF3DhhGBHhCDraqoQ/O7GxsbXAy6cEOyIEGTtbG5uXj4vu8Q0vhhw0UqGYK9nCQ56hh2Dm+J9NYcPTjeL6Rwc9KDn9+mgazF6DcFej1Fy0O+8TfG+msOTWu4U03lH0APHprEtpkNZR3ePaXw57wceHnDR3BPsiBBkHd09pvHGoBf2CbIt9gmyVjY3N2+dl+vGNN4W9MJ0KNuiE2Td3C+mcWBOhXqafT96Xu+gE+yIEGTd3D+m8eygJz2HYMnVob2+IKZD580WifPJqdBd87JXjO+j2QV+MujJHFYxD8IWieXoBOfNFolf9PiY5nvyFwHbZzq0I0KQtZBd4LXy8ocxvvdnF3hk0Bub5dkWIci6eHLW1WJ8zwzoiBBcjnuCzF52gdfLyxNifH+ZXeAxActxdmhHhOC8WRiz8NKsy8S42hTo84JeWRjTGWeHMoTyC2OyC3xEXh4e4/pB1kOyC3QAPTths3xH3BNktjIAd8vLm2J8T84A9MikvvU8tgnBjpgOZZYyAG+Sl49lXTbGdUAG4CsDds7q0I7oBJmdrQA8JOtaMa6jsx4czEHP9wQHvY1R9mboDglBZiUD8F55OSzGD8Djs+6ZXeB3gzkoe3ZoryHoyfIModTq0AzAF+TlgKzfiHGdHosAPDOYi14XIzbuCXbE6tB5u0qMb/TBJcPvv+blZVk3jvGdnXWPDMBTA1Zj0HHXdOhydIIzlcFwt7xcP8Y32gen/DPeOeug/PJ9MU0Afj0WHeCXgrlxbBrb8vVgrh4ba2or4J+etXdM56isfTIATw/myEN12ZavBLOzdVj0Q2MaV44V2zr27A6xWHnZnge4S0zrg1kPzwA8J5grnSDbIgTnacoO6TYZWsfm9d1xyVyx/bey9oxpDr6+MC/I8HtGwHBKnh3a60olIThPd4tptZNa1u1J6qdlPSYD8B8DhnVuDMgWiSW43zE/WxvF7xus0guzbiEAGcFR+T47PgbUawj22AmeFsxGht8Vs16SX7apyOsFq3Bg1u45KD3d/T9GcmwMzD3B7Tsx6F4GX/sAtW/Wi7OuHazCSVlPy+B7Z8C4vhwDMx26fU7B71wG4APz8i9ZbwkBuAptw/ujM/xuLADXXq/rMAY/dMHCmO2zAbhTGX5tm0BbeHKHYBXa1P/zMvheH1TR62lYJ8XAPFl++74QdCcDsE17PiVYhcOz3pDh95qgml47weNiYDrB7Rv8xWBHpt4oPncnZL0j621Dr8Kjaz2Oua0ZGvyeoE5wm3KA0An2yaHmyzkr6xNb9fl8Xx8S0OcDw8/I9+fg5zVbHbo9nwt6dXRwUT6f9dlYTHUekoOK9zK/yqWjP6McTiIEt+fwoFfvzXpF0PbtHZl1RCw+GByWgXdowHyN8jgu9wS3Rwh2Kgf6r0bfDwQFdqZ0CPZGCAKMa5RTuiyM2Z4jAoAxmQ7txKE55TboKeYAE+vxeYJHxghMh168gwJgvfV2hObJ2XwcFSMQghfvoABgTO+KkQjBi9Y2av5TADCm98VILIy5aG1z8Q8CgLF8Lcfdw2IkFsZctL8PAMY02lRoYzr0or0/ANZfT9vS3hsjEoIX7shsyU8KgPXXy+zbiTnufipG5J7ghfu/AcCY3hojc0/wwr0pABhLa35eHyMzHfqrHZQt+ckBwFgOznH39BiZEPzV3hAAdfRwC2r0LrDp8hE0m5ubx+Zlt5jG2flpZJcAKCLH3Kvk5eyYzilZNx3jSfIX1GsneO2YzmsDgDE9f4oAbLrrBPMTSQvmH8U02tMids0X4xsBUMTEnWB7MPauU4Vgj53gDWM6rxOAAKN64VQB2PTYCd41pjm0+odZN8oX46sBUEiOu1fOy3difKflmHuDmFCPneB1YxqvEoBAUVM9T/BJMTEhuPCtrOcEAGP5TDYeox6W/av0GILXifE9J1+MKaYCAHpw1Rjf46IDPYbgjWNcx2e9KgDqukeM62+z8fjX6IAQjPjjfDF+EgB13TPG8+2sP49OVA/BD2QAHhgAtd07xvMXOe6eGZ3oaovE5ubmlfLy3RjPDfPFOCUAispx9+Z5+VKM459zzL1rdKS3TnDPGM+zBCBA3D3G8wfRmd5CcI8Yx6kZgH8ZANwlxvGUHHdPiM5U7QQn36AJ0Im9YnifyAB8SXSot3uCn8/LrWNYn84X484BUFyOuVfLy9DnJZ+Vdcscd8+IDnXTCeaL0TZrDh2AzWMDgOY/xbDaw3of0msANj1Nh+4dw3t7vhifCwCaO8Wwnt/7NrSeQvBBMazDsh4fAJzndjGcj2QAPis697N7gjkV+et5ab/Zj+Zv+qMxsq3HeLTNk5eLYRyatU/+2cbcgwjQtRx725nJV47VOzrrt3PM/X507lL5TXhRLJ7s246x2T//+cUxvofFcAH4yax7C0CAf5djfVsgOEQAtoU295lDADbtGVK/m3WF8/3YU/Kbc2jWKE9zyP9P+z08I4ZxUCw6wO8FAOf38BjGfXPMPS1m4sIepNhulh6dATXGeXKPzNo1Vu8TWffLF+PcAODncmy/RV6eEKv3X3LM/WzMyEU9TXiXrI/kN+tPYyD5327h9/JYvQNCAAJcmFfGarWtEPvmmPuBmJlLXcy/bwtnXp1h9fqtxSsrs7UY54NZV4nV+mC+EO0e4L8FAL8gx952C2zVW9Iek2Pu22OGLi4Ez/PorGPzm3evWIGtUwoOyvqPsVr75wvxwABYAzlW3j5r31iR/G+1zfHvjNX6sxx3Xxcztd0QbK6XdUB+E/86a8fdW/7a9vDGdjzabWK1Ds96cACsj2tkvTXHzeOzHhmXQP76ffKyf9YVY3XaodhD3NIazTIheJ7/lXV2fkP3y3rAMr8wf/7/ycvHs64bq9VOJt9nLktyAZZ006y35Rh6QtbTsq693V+YP/fBWZ/KLz8Sq92K9se9Hoq9jI385hyV11vGzv0g6wtbdezW9YJPDb5sVtt/OMRTIr6edcd8MU4KgDWS4/N98vLhC/nXbQHg27IuuB3hxrE4h7nNtrUTYYbYC/iwHHPfHWtgFcemtU8We8a4D8Q9T+v89hGAwJq69EX8u71jnDOXz6+tuH/QFCeLDaW35wku48dZD3AgNrDGfhr9+GbWf84x99BYI3MNwbYn5RH5YnwiANbXTtZtDKHd5mpbz06NNdPLN3hZT8wXY78AYGgfy7rDOgZgM7cQbCucbjX3JbkA2zT1dOjf5Hi79zqfvzyX6dC2+ulJ+UK8KwDqmKpROSvr93PM/UisuTl0gm1rxS0EIMAoWvD9VoUAbHruBNtJ5O1A1mMDoKYxp0PPicWM26ujkB47wbYM9zGx2AAvAIHKxhqj276/W1QLwKa3EHxt1m/mC/HarM0AYEjtdK+23WyfOT0Id5V6mQ5tqz7/JF+EowOA8wzZDLSm46k57n4rCps6BNth2i/KF+HjAcAFbcTqtabjcTnuHhFMFoLvj0X4fTYAGMPJWU/Ocfc9wc+NGYJts+U7YrH58osBwBgOjMXU5/ty7P1x8AuGDsH2mKV25E7r/N6VL8C5AYVtbm4+MS+7xPLenH9/Tgyq2ekWibbZvT1B/hX5vjkuuFCrDsEWegdnfSbrkPzm7x/A+f2PrBvF8tqneSFYzzIr+L+b9YFYzLgdkOPvT4KL1ULwH2LxEMYrxM60h/J+KBbf9I8FAKtyUZ1ge7JDW9xyZNa/Zh2UY/APgqX8bOVRTtFcPi93jOVXIh2T3/QzA9iW/LvWurkbxfLumX/XDgxKyffLb+Rlj61/bOsq2naGs/O9cFawEj+bDt26V3dwANCNHJvbCVoHBYOZ6/MEAeASE4IAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoCwhCEBZQhCAsoQgAGUJQQDKEoIAlCUEAShLCAJQlhAEoKz/DwAA///aAAqDAAAABklEQVQDAALtvLQ5LXY3AAAAAElFTkSuQmCC" alt="JBJ"/><div>JBJ.AE<small>EVALUATION</small></div></div><button id="clear" onClick={()=>{cancel();reset();setQueue({ads:[],refs:[]});requireFields([]);setNotes('');setDemo(null);setRun(null);notify('');setOpts({lang:'eng+ara',force:false,deep:false});nav('setup')}}>+ New review</button>
 <nav>{Object.entries(labels).map(([id,label],i)=><React.Fragment key={id}>{i%2===0&&<small>{i?'Resources':'Workspace'}</small>}<button disabled={busy||checking} data-view={id} className={view===id?'active':''} onClick={()=>nav(id)}><Icon name={id}/>{label}{id==='results'&&<b id="tally">{issues.length}</b>}</button></React.Fragment>)}</nav>
 <div className="bottom"><Icon name="lock"/><div>Local processing<p>Files stay on this device</p></div></div></aside>
 <main><header><button id="menu" onClick={()=>document.body.classList.toggle('open')}>Menu</button><span className="pv">PropVerify</span><em>/</em><b>{labels[view]}</b><button className="langswitch" id="arabic" onClick={()=>{const ar=!arabic;setArabic(ar);language(ar)}}>{arabic?'English':'العربية'}</button><span id="runtime">{window.PVdata?'Offline workspace':'Browser processing'}</span><button disabled={busy||checking} id="trialbtn" onClick={()=>invite(true)}>{arabic?'التجربة':'Trial'}</button><form action="/logout" method="post"><button id="leave">{arabic?'خروج':'Sign out'}</button></form></header>
 {view==='setup'&&<div id="setup" className="view"><div className="heading"><div><h1>New review</h1><p>Use only fictional files for one unit. Do not upload client material.</p></div><div id="mode">{demo?demo.item.title+' / '+(demo.fixed?'Corrected':'Original'):'Manual upload'}</div></div>
 {busy&&<Status progress={progress} cancel={cancel}/>}
 {message&&<p className="warn" role="alert">{message}</p>}
 <fieldset className="workspace" disabled={busy}>
 <div className="inputs"><div className="group"><h2>Source files</h2><p>Choose files or drop them into the corresponding row.</p>
 {['ads','refs'].map(k=><Drop key={k} kind={k} files={queue[k]} add={entries=>{if(!busy)add(k,entries)}} remove={i=>change(k,queue[k].filter((_,j)=>i!==j))}/>)}
 <p className="sub">PDF, PNG, JPG, WebP up to 20 MB. Video ads up to 100 MB and 2 min (MP4, MOV, M4V or WebM with browser-supported codecs). Up to 12 files and 40 pages or frames.</p></div>
 <div className="group settings"><h2>Analysis settings</h2>
 {queue.ads.some(isVideo)&&<label className="row"><div>{rtl()?'فحص الفيديو':'Video sampling'}<p>Up to 24 evenly spaced frames per clip. Checks visible text only. Short claims may be missed.</p></div><select id="interval" value={opts.interval||2} onChange={e=>setting('interval',+e.target.value)}>{[1,2,4,8].map(v=><option key={v} value={v}>Every {v}s</option>)}</select></label>}
 {queue.ads.some(isVideo)&&<label className="row"><div>{rtl()?'أوقات إضافية':'Extra timestamps'}<p>Optional seconds for every clip, up to eight. The 24-frame limit includes these points.</p></div><input id="extra" maxLength="70" type="text" value={opts.extra||''} placeholder="1.25, 6, 9.5" onChange={e=>setting('extra',e.target.value)}/></label>}
 <label className="row">OCR mode<select id="speed" value={opts.deep?'deep':'fast'} onChange={e=>setting('deep',e.target.value==='deep')}><option value="fast">Fast · automatic</option><option value="deep">Detailed · two passes</option></select></label>
 <label className="row">Recognition language<select id="lang" value={opts.lang} onChange={e=>setting('lang',e.target.value)}><option value="eng">English</option><option value="eng+ara">English + Arabic</option></select></label>
 <label className="row"><div>Force OCR on PDFs<p>Use for text embedded inside artwork. Scans are detected automatically.</p></div><input id="force" type="checkbox" checked={opts.force} onChange={e=>setting('force',e.target.checked)}/></label>
 <label className="row"><div>Review checklist<p>Choose which details must appear in the ad.</p></div><select id="profile" value={JSON.stringify(required)} onChange={e=>requireFields(JSON.parse(e.target.value))}>{[['Optional',[]],['Resale',['Unit','AED amount','Bedrooms','Area']],['Off-plan',['Unit','AED amount','Handover','Payment plan']],['Identifiers',['Unit','Permit','Reference']]].map(([title,list])=><option key={title} value={JSON.stringify(list)}>{title}</option>)}<option value={JSON.stringify(required)} disabled>Custom</option></select></label>
 <details><summary>Required fields <span>{required.length||'Optional'}</span></summary><div id="required">{fields.map(k=><label key={k}><input type="checkbox" value={k} checked={required.includes(k)} onChange={e=>requireFields(e.target.checked?[...required,k]:required.filter(f=>f!==k))}/>{k}</label>)}</div></details></div>
 <div className="run"><span>{files.length?queue.ads.length+' ad'+(queue.ads.length===1?'':'s')+' · '+queue.refs.length+' record'+(queue.refs.length===1?'':'s'):'No files selected'}</span><button id="go" className="primary" onClick={()=>start()}>{busy?'Analyzing…':'Run analysis →'}</button></div></div>
 <div className="spot"><div className="spothead"><small>Sample review</small><div><button aria-label="Previous sample" onClick={()=>pick((cur+cases.length-1)%cases.length)}>←</button><button aria-label="Next sample" onClick={()=>pick((cur+1)%cases.length)}>→</button></div></div>
 <img id="cover" src={thumb(item.id)} alt="Fictional property"/><div className="spotbody"><div id="place">{item.location} / Dubai</div><h2>{item.title}</h2><p>{item.kind} · {item.ext.toUpperCase()} ad + PDF record</p><button id="startcase" onClick={()=>start(item)}>Review this sample →</button><button id="allcases" onClick={()=>nav('library')}>Browse all campaigns</button><p className="sub">Fictional listings with original and revised artwork</p></div></div></fieldset></div>}
 {view==='results'&&run&&<Results live={()=>start()} {...{run,reports,required,demo,update,notes,setNotes}} back={()=>nav('setup')} retry={()=>start(demo.item,!demo.fixed)}/>}
 {view==='library'&&<Gallery start={start} manual={()=>{if(demo){setDemo(null);setRun(null);setNotes('');setQueue({ads:[],refs:[]})}nav('setup')}}/>}
 {view==='guide'&&<div id="guide" className="view"><h1>Review guide</h1><Methods/>
 <div className="group"><h2>Campaign and video checks</h2><p>Use the same property, unit, offer and record version across all files in a review. For the worked example, select Check both assets in the campaign gallery. The shared table compares ad values across formats. A change can be legitimate if different terms apply.</p><p>For clips, the browser decodes evenly spaced frames. Add precise seconds under Extra timestamps for brief captions. Inspect full playback for movement, speech and missed text. The time shown is the requested seek position. All video reviews require a person to check the original.</p><p>Starting prices, deposit rates, payment schedules, rent periods and cheque counts are pattern based. A payment split below 100% may exclude a separate reservation. Always read the offer terms.</p></div><p className="arnote" dir="rtl" lang="ar">لمراجعة إعلان عربي، اختر «العربية والإنجليزية» عند رفع الصور. راجع السعر والمساحة ورقم الوحدة في كلتا النسختين. تُصدّر التقارير بصيغة PDF باللغة الإنجليزية، ويحفظ ملف JSON النص العربي الأصلي المستخرج.</p><div className="group browsercheck"><h2>Browser check</h2><p>Test image OCR and PDF text extraction on this device with the fictional Marina Solenne files. Your current review stays open.</p><button id="diagnostic" className="primary" onClick={checking?cancel:checkBrowser}>{checking?'Cancel check':'Run browser check'}</button>{health&&<p id="diagnosis" role="status" className={health.passed?'pass':'info'}>{health.label}</p>}</div><h2>How explanations work</h2><p>Tesseract recognizes image text. Each field is compared using explicit rules. Unique OCR phrases can be highlighted on the original page. Scores describe OCR tokens. A word below 75% prompts visual inspection even when the detected values match. PDF text and edited pages have no token scores. Use the trial box to evaluate a proposed phrase, then correct the original design and upload it again. Export PDF runs pdfLaTeX locally. The one-page brief prioritizes up to eight fields and three actions. Long entries are shortened. Non-Latin text may be represented by a placeholder. Keep JSON for full evidence.</p><h2>1. Use one property per review</h2><p>All records are pooled. Fast mode reads text PDFs directly and applies OCR to images and sparse pages. Force OCR if the PDF includes both artwork and embedded text. Detailed mode tests two layouts at higher resolution. Arabic extraction is limited.</p><h2>2. Inspect the source</h2><p>Check small print, amounts, identifiers, dates and investment claims against the original. Image text can be missed. Required fields flag omissions. Conflicts place ads on hold. A match covers recognized fields only. This tool does not authenticate permits, check QR codes or grant legal approval.</p><h2>3. Export before resetting</h2><p>Original extraction is reused for unchanged files and settings. Rerunning resets transcript edits. Exports may contain source text. New review clears the current session.</p></div>}
 </main></>
}
createRoot(document.getElementById('root')).render(<App/>)
