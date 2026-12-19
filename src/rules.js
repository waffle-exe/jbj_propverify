import {trace,explain} from './trace.js'
const digits=s=>s.replace(/\s*[\ue088‑–‐]\s*/g,'-').replace(/٪/g,'%').replace(/[\ufb50-\ufdff\ufe70-\ufeff]/g,c=>c.normalize("NFKC")).replace(/([٠-٩۰-۹])،(?=[٠-٩۰-۹]{3})/g,"$1,").replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069\u0640\u064b-\u065f]/g,'').replace(/[۰-۹]/g,x=>String(x.charCodeAt(0)-1776)).replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace(/٬/g,',').replace(/٫/g,'.')
const numeric=s=>parseFloat(s.replaceAll(',','')), money=x=>'AED '+x.toLocaleString('en-US',{maximumFractionDigits:2})
const id=m=>m[1].trim().toUpperCase(),count=m=>String(Number(m[1]))
const amount=m=>money(numeric(m[1])*(/^(?:m|مليون)/i.test(m[2]||'')?1e6:/^(?:k|ألف|الف)/i.test(m[2]||'')?1000:1))
const area=m=>numeric(m[1])+' '+(/m|متر/i.test(m[2])?'m²':'ft²')
const split=m=>m[1]+'/'+m[2]+(m[3]?'/'+m[3]:'')
const pct=m=>Number(m[1])+'%'
const fields=[
 ['Down payment',/(\d{1,3}(?:\.\d+)?)\s*%\s*(?:down[ -]?payment|on booking|on reservation|دفعة أولى|مقدم)/ig,pct],
 ['Down payment',/(?:down[ -]?payment|booking deposit|دفعة أولى|الدفعة الأولى)\s*[:=-]?\s*(\d{1,3}(?:\.\d+)?)\s*%/ig,pct],
 ['Monthly rate',/(\d{1,3}(?:\.\d+)?)\s*%\s*(?:per month|monthly|p\.m\.|شهريا|كل شهر)/ig,pct],
 ['Security deposit',/(\d{1,3}(?:\.\d+)?)\s*%\s*(?:security deposit|تأمين)/ig,pct],
 ['Security deposit',/(?:security deposit|مبلغ التأمين)\s*[:=-]?\s*(\d{1,3}(?:\.\d+)?)\s*%/ig,pct],
 ['Rent cheques',/(\d{1,2})\s*(?:cheques?|checks?\b|شيكات|دفعات)/ig,count],
 ['Rent period',/(?:\bAED\s*[\d,.]+\s*(?:k|m)?|[\d,.]+\s*درهم)\s*(?:per\s*|\/\s*)?(year(?:ly)?|annum|annual(?:ly)?|month(?:ly)?|week(?:ly)?|سنويا|شهريا|أسبوعيا)/ig,m=>/month|شهر/i.test(m[1])?'Monthly':/week|أسبوع/i.test(m[1])?'Weekly':'Annual'],
 ['Parking',/(\d{1,2})\s*(?:reserved |covered )?parking (?:bays?|spaces?|spots?)/ig,count],
 ['Furnishing',/\b(unfurnished|partly furnished|partially furnished|fully furnished|furnished)\b/ig,m=>/^un/i.test(m[1])?'Unfurnished':/^part/i.test(m[1])?'Partial':'Furnished'],
 ['Service charge',/(?:service charges?|رسوم الخدمات)\s*[:=-]?\s*(?:AED\s*)?([\d,.]+)\s*(?:AED|درهم)?\s*(?:per|\/)\s*(?:sq\.?\s*ft|ft²|قدم مربع)/ig,m=>money(numeric(m[1]))+' / ft²'],

 ['AED amount',/(\d[\d,]*(?:\.\d+)?)\s*(مليون|ألف|الف)?\s*(?:د\s*\.\s*إ|درهم)/g,amount],
 ['Bedrooms',/غرف النوم\s*[:=-]?\s*(\d{1,2})/g,count],
 ['Bedrooms',/استوديو|ستوديو/g,()=> '0'],
 ['Bathrooms',/الحمامات\s*[:=-]?\s*(\d{1,2})/g,count],
 ['Handover',/التسليم\s*[:=-]?\s*(?:في\s*)?الربع\s*(الأول|الاول|الثاني|الثالث|الرابع)\s*(?:من عام|لعام|عام)?\s*(20\d\d)/g,m=>'Q'+({'الأول':1,'الاول':1,'الثاني':2,'الثالث':3,'الرابع':4}[m[1]])+' '+m[2]],
 ['Bedrooms',/غرف(?:تا|تين|تان)\s*نوم/g,()=> '2'],
 ['Bedrooms',/غرفة\s*نوم/g,()=> '1'],
 ['Bedrooms',/(\d{1,2})\s*غرف\s*نوم/g,count],
 ['Bathrooms',/حمام(?:ان|ين)/g,()=> '2'],
 ['Bathrooms',/(\d{1,2})\s*حمامات/g,count],
 ['Area',/(\d[\d,]*(?:\.\d+)?)\s*(قدم\s*مربع|متر\s*مربع)/g,area],
 ['Reference',/(?:الرقم المرجعي|مرجع الإعلان)\s*[:#-]?\s*([a-z0-9-]*\d[a-z0-9-]*)/ig,id],
 ['AED amount',/(?:\bAED|\bDHS?|درهم|د\.إ)\s*[:.]?\s*([\d][\d,]*(?:\.\d+)?)\s*(million|m|k)?\b/ig,amount],
 ['AED amount',/(\d[\d,]*(?:\.\d+)?)\s*(million|m|k)?\s*(?:AED\b|DHS?\b|درهم)/ig,amount],
 ['Price without currency',/\b(?:asking price|price|rent)\s*[:=-]?\s*(\d[\d,]*(?:\.\d+)?)\s*(million|m|k)?\b(?!\s*(?:AED\b|DHS?\b|درهم))/ig,m=>amount(m).slice(4)],
 ['Currency claim',/(?:USD|EUR|GBP|INR|[$€£₹])\s*[\d,.]+|[\d,.]+\s*(?:USD|EUR|GBP|INR)\b/ig,m=>m[0]],
 ['Unit',/(?:\bunit(?=\b|\d)|\bflat\b|\bapartment\s*(?:no\.?|#)|وحدة)\s*(?:رقم|number|no\.?|id)?\s*[:#-]?\s*((?=[\w-]*\d)[a-z0-9][a-z0-9/-]*)/ig,id],
 ['Project',/^(?:project|building|tower|property name|المشروع)\s*[:=-]\s*([^|;]{2,75})/ig,id],
 ['Bedrooms',/\b(\d{1,2})\s*[- ]?(?:bedrooms?|beds?|br|bhk|bdr)\b/ig,count],
 ['Bedrooms',/\b(?:bedrooms?|beds?|br)\s*[:=-]\s*(\d{1,2})\b/ig,count],
 ['Bedrooms',/\b(one|two|three|four|five|six)[- ]bedrooms?\b/ig,m=>String(['one','two','three','four','five','six'].indexOf(m[1].toLowerCase())+1)],
 ['Bedrooms',/\bstudio\b/ig,()=> '0'],
 ['Bathrooms',/\b(\d{1,2}(?:\.5)?)\s*(?:bathrooms?|baths?|ba)\b/ig,count],
 ['Bathrooms',/\b(?:bathrooms?|baths?)\s*[:=-]\s*(\d+(?:\.5)?)/ig,count],
 ['Area',/(\d[\d,]*(?:\.\d+)?)\s*(sq\.?\s*(?:ft|feet|m)\.?|square\s*(?:feet|meters?|metres?)|ft²|m²|قدم مربع|متر مربع)/ig,area],
 ['Permit',/(?:\bpermit|trakheesi|trakh[e]+si|تصريح)\s*(?:number|no\.?|id|ref)?\s*[:#-]?\s*((?=[\w-]*\d)[a-z0-9][\w/-]{2,})/ig,id],
 ['Reference',/\b(?:listing\s+|property\s+)?ref(?:erence)?\b\s*(?:number|no\.?|id)?\s*[:#-]?\s*((?=[\w-]*\d)[a-z0-9][\w/-]{2,})/ig,id],
 ['Reference',/\b(DEMO-\d+)\b/ig,id],
 ['Handover',/(?:estimated\s+|expected\s+|anticipated\s+)?(?:hand\s*over|completion|delivery|التسليم)(?:\s+date)?\s*[:-]?\s*(?:in\s+|by\s+)?(Q[1-4]\s*[-/]?\s*20\d\d|20\d\d\s*Q[1-4]|20\d\d)/ig,m=>m[1].toUpperCase().replace(/[\s/-]/g,'').replace(/^(20\d\d)(Q\d)$/,'$2$1').replace(/^Q(\d)/,'Q$1 ')],
 ['Date wording',/(?:handover|completion|delivery)(?:\s+date)?\s*[:-]?\s*(?:by\s+|in\s+)?(?:[a-z]{3,9}\s+20\d\d|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/ig,m=>m[0]],
 ['Payment plan',/\b(\d{1,3})\s*%?\s*\/\s*(\d{1,3})\s*%?(?:\s*\/\s*(\d{1,3})\s*%?)?(?![\d/])/g,split],
 ['Investment claim',/\b(?:guaranteed|roi|yield|rental return|capital appreciation)\b|عائد مضمون/ig,m=>m.input.slice(0,160)]
]
function parse(pages){
 const out=new Map()
 for(const p of pages)for(const raw of p.text.split(/\n/)){
 const line=digits(raw.trim().replace(/\s+/g,' '));if(!line)continue
 for(const [key,re,fn] of fields)for(const m of line.matchAll(re)){
 if((key==='Bedrooms'||key==='Bathrooms')&&/^[a-z]/i.test(m[0])&&/\d\s*$/.test(line.slice(0,m.index)))continue
 if(key==='AED amount'&&/(?:service charges?|رسوم الخدمات)\s*[:=-]?\s*$/i.test(line.slice(0,m.index)))continue
 if(key==='Area'&&/(?:service charges?|رسوم الخدمات)/i.test(line)&&/per|\//i.test(line.slice(0,m.index)))continue
 if(['Down payment','Security deposit'].includes(key)&&!/^\d/.test(m[0])&&/\d\s*%\s*$/.test(line.slice(0,m.index)))continue
 if(key==='Payment plan'&&Number(m[1])+Number(m[2])+Number(m[3]||0)!==100&&!/payment plan|خطة الدفع/i.test(line))continue
 if(key==='AED amount'&&(/^\d/.test(m[0])&&/درهم/.test(m[0])&&/AED\s*$/i.test(line.slice(0,m.index))||/^درهم/.test(m[0])&&/\d\s*$/.test(line.slice(0,m.index))&&!/AED\s*[\d,.]+\s*$/i.test(line.slice(0,m.index))))continue
 if(!out.has(key))out.set(key,[])
 const hits=out.get(key),v=fn(m),loc=p.name+(p.stamp?' · '+p.stamp:' · p.'+p.n)+(p.text!==p.raw?' (edited)':'')
 const lang=/[\u0621-\u064a]/.test(m[0])?'ar':/[a-z]/i.test(m[0])?'en':null
 if(!hits.some(h=>h.lang===lang&&h.v===v&&h.loc===loc&&h.original===raw.trim().slice(0,180)))hits.push({lang,v,loc,stamp:p.stamp,from:key==='AED amount'&&/(?:from|starting at|تبدأ من|ابتداء من)\s*[:=-]?\s*$/i.test(line.slice(0,m.index)),...trace(p,m[0]),original:raw.trim().slice(0,180),line:line.slice(Math.max(0,m.index-60),m.index+m[0].length+80),qualified:/estimated|expected|anticipated/i.test(m[0])})
 }}
 return out
}
const values=a=>[...new Set(a.map(h=>h.v))]
export function compare(ads,refs){
 const r=parse(refs)
 return [...new Set(ads.map(p=>p.name))].map(name=>{
 const pages=ads.filter(p=>p.name===name),a=parse(pages),rows=[],warnings=[]
 if(pages[0]?.stamp)warnings.push('Video sampled at '+pages.length+' points. Check audio, transitions and unsampled footage manually.')
 for(const p of [...pages,...refs]){
 const loc=p.name+(p.stamp?' '+p.stamp:' p.'+p.n)
 if(!p.text.trim()) warnings.push(loc+' has no readable text. Supply a clearer page or correct the transcript.')
 else if(p.conf!=null&&p.conf<80)warnings.push(loc+' has low OCR confidence ('+p.conf+'%). Inspect the source.')
 if(p.retries?.length)warnings.push(loc+' price digits were rescanned. Check the original artwork before relying on this amount.')
 if(/[\u0621-\u064a]/.test(digits(p.text)))warnings.push(loc+' contains Arabic. Verify wording manually.')
 if(p.text!==p.raw)warnings.push(loc+' uses edited text. Verify the edit against the source.')
 }
 for(const [key,ad] of a){
 const ref=r.get(key)||[],av=values(ad),rv=values(ref)
 let state='Match',action='Values agree. Check the source wording.'
 if(['Price without currency','Currency claim','Date wording'].includes(key)){state='Review';action=key==='Date wording'?'Check the date and any qualifications manually.':'Verify the currency and amount against the source before comparing.'}
 else if(key==='Investment claim'){state='Evidence';action='Confirm the claim, time period and guarantee terms with the owner or remove the wording.'}
 else if(!rv.length){state='Unverified';action='Request a supporting record or remove this detail.'}
 else if(rv.length>1||av.length>1){state='Review';action='Multiple values found. Confirm the unit, applicable version and context before changing the ad.'}
 else if(av[0]!==rv[0]){
 state='Conflict';action='Confirm the source, then update the ad to '+rv[0]+'.'
 if(key==='AED amount'){const d=numeric(av[0].slice(4))-numeric(rv[0].slice(4));action=money(Math.abs(d))+(d<0?' below':' above')+' the reference. Confirm both amounts describe the same charge.'}
 if(key==='Area'&&av[0].split(' ')[1]!==rv[0].split(' ')[1]){state='Review';action='Units differ. Convert and confirm the same type of area.'}
 }else if(key==='Handover'&&ref.some(x=>x.qualified)&&ad.some(x=>!x.qualified)){state='Review';action='Restore the estimated or expected handover qualifier.'}
 else if(key==='Payment plan'||key==='Permit'){action=key==='Permit'?'Identifier agrees. Verify validity independently.':'Confirm installment milestones and timing.'}
 const en=values(ad.filter(h=>h.lang==='en')),ar=values(ad.filter(h=>h.lang==='ar'))
 let bilingual=null
 if(en.length&&ar.length&&['AED amount','Area','Bedrooms','Bathrooms','Unit','Permit','Reference','Handover','Down payment','Security deposit','Monthly rate','Rent cheques','Rent period'].includes(key)){
  const multi=en.length>1||ar.length>1
  const units=key==='Area'&&new Set([...av,...rv].map(v=>v.split(' ')[1])).size>1
  const result=multi||units?'Check':en[0]===ar[0]?'Agree':'Differ'
  bilingual={en,ar,result}
  if(result==='Differ'){
   state=rv.length===1?'Conflict':'Review'
   const bad=rv.length===1?(en[0]===rv[0]?'Arabic':ar[0]===rv[0]?'English':'both versions'):''
   action='English: '+en[0]+'. Arabic: '+ar[0]+'. '+(bad?'Check '+bad+' against '+rv[0]+'.':'Resolve the language difference against one confirmed record.')
  }
 }
 let rule=''
 if(key==='AED amount'&&state==='Match'&&ref.some(x=>x.from)&&ad.some(x=>!x.from)){
  state='Review';rule='Starting price';action='The record gives a starting price. Restore the qualifier or confirm a fixed price for this unit.'
 }
 if(key==='Payment plan'&&av.some(v=>v.split('/').map(Number).reduce((s,n)=>s+n,0)!==100)){
  state='Review';rule='Payment allocation';action='The displayed stages do not total 100%. Check whether a booking payment or another stage is listed separately.'
 }
 if(['Down payment','Security deposit','Monthly rate'].includes(key)&&av.some(v=>parseFloat(v)>100)){
  state='Review';rule='Percentage range';action='Percentage exceeds 100%. Inspect the digits and the payment terms.'
 }
 if(key==='AED amount'&&rv.length===1&&av.length>1&&ad.every(h=>h.stamp)&&ad.some(h=>h.v===rv[0])&&ad.some(h=>h.v!==rv[0])){
  state='Review';rule='Changing video price';action='The price changes across frames. Confirm the same offer applies at each timestamp.'
 }
 const item={key,ad,ref,state,action,bilingual,rule}
 if(key==='Investment claim'){
  for(const p of refs){
   const quote=p.text.match(/No investment performance figures are approved for publication\.?/i)?.[0]
   if(quote){item.guidance={quote,loc:p.name+' / p.'+p.n};item.action='Remove the investment claim. The listing instructions exclude performance figures.';break}
  }
 }
 rows.push({...item,why:explain(item)})
 }
 if((r.get('Unit')||[]).length&&values(r.get('Unit')).length>1)warnings.unshift('Multiple unit identifiers in the records. Separate them before relying on any match.')
 if(!rows.some(x=>!['Project','Unit','Reference','Permit'].includes(x.key)))warnings.push('No supported commercial or descriptive details confirmed. Check for missed copy.')
 if(!rows.length)warnings.push('No supported ad fields detected. Inspect the text manually.')
 if(!r.size)warnings.push('No supported reference fields detected. Supply a more detailed record.')
 if(!['Unit','Project','Reference','Permit'].some(k=>rows.some(x=>x.key===k&&x.state==='Match')))warnings.push('No shared property identifier confirmed. Verify that the documents concern the same unit.')
 if(r.has('AED amount')&&!a.has('AED amount'))warnings.push('The reference has a price but no AED amount was read from this ad. Check for missed digits.')
 if([...pages,...refs].some(p=>/AED\s*\d[\d,]*\s*[,;]\s+\d|AED\s*\d+\s+[a-z]\s*,/i.test(p.text)))warnings.push('Possible broken price formatting. Inspect the digits in the source image.')
 let status=rows.some(x=>x.state==='Conflict')?'Hold':warnings.length||rows.some(x=>x.state!=='Match')?'Review':'Fields match'
 return {name,status,mixed:pages.some(p=>/[a-z]{2}/i.test(p.text))&&pages.some(p=>/[\u0621-\u064a]/.test(digits(p.text))),warnings,rows,omitted:[...r.keys()].filter(k=>!a.has(k))}
 })
}
