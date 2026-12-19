// TSV coordinates are relative to the exact raster sent to Tesseract.
export function tokens(tsv){
 const lines=(tsv||'').trim().split('\n').map(r=>r.split('\t'))
 const page=lines.find(r=>r[0]==='1')
 if(!page||!+page[8]||!+page[9])return []
 return lines.filter(r=>r[0]==='5'&&r[11]?.trim()&&+r[10]>=0).slice(0,8000).map(r=>({
  t:r[11],score:Math.round(+r[10]),x:r[6]/page[8],y:r[7]/page[9],w:r[8]/page[8],h:r[9]/page[9]
 }))
}
export function trace(p,phrase){
 const info={method:p.method,page:p.n,file:p.name,confidence:p.conf,edited:p.raw!==p.text,phrase}
 if(!p.tokens?.length||info.edited)return info
 const clean=s=>s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g,'')
 const target=clean(phrase)
 if(!target)return info
 const hits=[]
 for(let i=0;i<p.tokens.length;i++){
  let s=''
  if(!target.startsWith(clean(p.tokens[i].t))||!clean(p.tokens[i].t))continue
  for(let j=i;j<Math.min(i+12,p.tokens.length);j++){
   s+=clean(p.tokens[j].t)
   if(s===target){hits.push(p.tokens.slice(i,j+1));break}
   if(!target.startsWith(s))break
  }
 }
 if(hits.length===1)info.words=hits[0]
 return info
}
export function explain(x){
 const {key,state,ad,ref}=x
 if(x.rule)return {rule:x.rule,reason:x.action,impact:'Requires review',delta:''}
 if(x.bilingual?.result==='Differ'){
  const {en,ar}=x.bilingual
  const delta=key==='AED amount'?'Arabic minus English = '+(Number(ar[0].slice(4).replaceAll(',',''))-Number(en[0].slice(4).replaceAll(',',''))).toLocaleString('en-US')+' AED.':''
  return {rule:'Cross-language comparison',reason:x.action,delta,impact:state==='Conflict'?'Triggers a hold':'Requires review'}
 }
 const a=ad[0]?.v,b=ref[0]?.v
 const [rule,reason]=state==='Missing'?['Required field','The checklist requires this field. No supported pattern was found in the ad.']:
 state==='Evidence'?['Investment wording','The text includes a return or guarantee claim. Matching a number alone cannot establish its terms.']:
 state==='Unverified'?['Source coverage','The ad makes a claim without a corresponding extracted source value.']:
 state==='Conflict'?['Exact comparison',a+' differs from '+b+' after normalization.']:
 state==='Match'?['Exact comparison','Both sides resolve to '+a+'. This check only covers the extracted value.']:
 x.action.startsWith('Multiple')?['Ambiguous values','There is more than one candidate on at least one side. No value was selected automatically.']:
 key==='Handover'?['Qualification','The quarter agrees but the ad dropped the uncertainty in the source.']:
 key==='Area'?['Unit check','The units differ. Confirm both measurements use the same area definition.']:
 ['Manual check','The wording does not support a reliable direct comparison.']
 let delta=''
 if(state==='Conflict'&&['Area','AED amount','Bedrooms','Bathrooms'].includes(key)){
  const num=v=>parseFloat(v.replace('AED ','').replaceAll(',','')),d=num(a)-num(b)
  delta='Ad minus record = '+(d>0?'+':'')+d.toLocaleString('en-US',{maximumFractionDigits:3})+(key==='Area'?' '+b.split(' ')[1]:key==='AED amount'?' AED':'')+(num(b)?' ('+(100*d/num(b)).toFixed(2)+'% of the record).':'.')
 }
 if(key==='Area'&&rule==='Unit check'){
  const ft=v=>parseFloat(v)*(v.includes('m²')?10.7639104167:1)
  delta='Converted to square feet, the ad gives '+ft(a).toFixed(2)+' and the record gives '+ft(b).toFixed(2)+'.'
 }
 const impact=state==='Conflict'?'Triggers a hold':state==='Match'?'No flag':'Requires review'
 return {rule,reason,delta,impact}
}
