const raw=String.raw
function clean(s,n=95){
 let v=String(s??'').replace(/²/g,'2').replace(/[–—−]/g,'-').replace(/[·•]/g,'/').replace(/[’‘]/g,"'").replace(/[“”]/g,'"').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim()
 if(/[^\x20-\x7e]/.test(v))v=v.replace(/[^\x20-\x7e]+/g,'[see original]')
 return (v.length>n?v.slice(0,n-3)+'...':v).replace(/[\\{}$%#&_~^<>|]/g,c=>'\\char'+c.charCodeAt(0)+'{}')
}
const cell=(s,w,style='body',limit=24)=>'\\hbox to '+w+'pt{\\'+style+' '+clean(s,limit)+'\\hfil}'
export function tex({reports,pages,notes='',required=[],created}){
 const rank={Conflict:0,Evidence:1,Missing:2,Unverified:3,Review:4,Match:5}
 const rows=reports.flatMap((r,i)=>r.rows.map(x=>({...x,i}))).sort((a,b)=>rank[a.state]-rank[b.state])
 const flags=rows.filter(x=>x.state!=='Match'),conflicts=flags.filter(x=>x.state==='Conflict'),warnings=reports.flatMap(r=>r.warnings)
 const decision=conflicts.length?'Hold for correction':flags.length||warnings.length?'Manual review':'Recognized fields agree'
 const sources=pages.filter(p=>p.kind==='refs'),ad=pages.find(p=>p.kind==='ads')
 const project=sources[0]?.text.match(/project\s*:\s*([^\n|]+)/i)?.[1].trim()
 const id=rows.find(x=>x.key==='Unit')?.ref[0]?.v
 const header=reports.length>1?reports.length+' advertisements':reports[0]?.name
 const out=[raw`% PropVerify. Compile with pdfLaTeX.
\documentclass{article}
\pdfpagewidth=595bp\pdfpageheight=842bp
\pdfmapline{=ptmr8r Times-Roman "TeXBase1Encoding ReEncodeFont" <8r.enc <utmr8a.pfb}
\pdfmapline{=ptmb8r Times-Bold "TeXBase1Encoding ReEncodeFont" <8r.enc <utmb8a.pfb}
\pdfmapline{=ptmri8r Times-Italic "TeXBase1Encoding ReEncodeFont" <8r.enc <utmri8a.pfb}
\font\body=ptmr8r at 11.5pt
\font\lead=ptmb8r at 11.5pt
\font\sm=ptmr8r at 10.3pt
\font\capfont=ptmb8r at 9.6pt
\font\brand=ptmb8r at 17pt
\font\titlefont=ptmr8r at 30pt
\font\ital=ptmri8r at 14pt
\font\heading=ptmb8r at 13pt
\def\ink{\pdfliteral{0.07 0.11 0.15 rg}}
\def\gray{\pdfliteral{0.29 0.33 0.37 rg}}
\def\red{\pdfliteral{0.60 0.19 0.08 rg}}
\def\green{\pdfliteral{0.01 0.32 0.27 rg}}
\def\ruleline{\vskip 5pt\hrule height .4pt\vskip 8pt}
\def\sectionline#1{\vskip 19pt\hbox{\heading #1}\ruleline}
\def\para#1{\begingroup\raggedright\body\baselineskip=15pt #1\par\endgroup}
\pagestyle{empty}
\begin{document}
\setbox0=\vbox{\hsize=500pt\parindent=0pt\body\ink
\hbox to 500pt{\brand PropVerify\hfil\capfont PREPARED FOR JBJ GLOBAL REAL ESTATE}
\vskip 7pt\hrule height 1.1pt\vskip 21pt
\hbox{\titlefont Campaign review}
\vskip 8pt`]
 const add=s=>out.push(s)
 const line=(left,right='',face='body')=>add('\\hbox to 500pt{\\'+face+' '+clean(left,60)+'\\hfil\\sm '+clean(right,36)+'}')
 const para=s=>add('\\para{'+clean(s,170)+'}')
 const sec=s=>add('\\sectionline{'+s+'}')
 line(project?project+'   /   '+header:header,created.slice(0,16).replace('T',' ')+' UTC','lead')
 add('\\vskip 13pt\\hbox to 500pt{'+(decision.startsWith('Recognized')?'\\green':'\\red')+'\\ital '+decision+'\\hfil\\ink\\body '+rows.length+' checks   /   '+conflicts.length+(conflicts.length===1?' conflict':' conflicts')+'   /   '+(flags.length-conflicts.length)+' for review   /   '+(rows.length-flags.length)+((rows.length-flags.length)===1?' match}':' matches}'))
 sec('01  /  Evidence')
 if(reports.length>1)para('A number before a field identifies the ad in upload order. Open JSON for the complete file register.')
 add('\\hbox{'+['FIELD','ADVERTISEMENT','RECORD','FINDING'].map((v,i)=>cell(v,[108,166,134,92][i],'capfont')).join('')+'}\\vskip 8pt')
 const val=arr=>arr.length?[...new Set(arr.map(a=>a.v))].join(' / '):'Not detected'
 for(const x of rows.slice(0,8)){
  const key=(reports.length>1?(x.i+1)+'. ':'')+x.key
  add('\\hbox{'+cell(key,108,'sm',21)+cell(val(x.ad),166,'sm',32)+cell(x.guidance?'See instructions':val(x.ref),134,'sm',24)+(x.state==='Match'?'\\green':'\\red')+cell(x.state,92,'capfont')+'\\ink}\\vskip 8pt')
 }
 if(rows.length>8)para('Showing the first eight fields by priority. See the complete JSON export for all remaining checks.')
 if(!rows.length)para('No comparable fields were extracted. Check the original files manually.')
 sec('02  /  Reviewer action')
 if(!flags.length)para('Verify the final artwork against the authorized record. A match covers only the recognized values.')
 for(const x of flags.slice(0,3)){
  const a=x.bilingual?.result==='Differ'?x.action:x.guidance?'The record excludes investment performance figures. Remove the claim and check the revised artwork.':x.key==='Permit'&&x.state==='Conflict'?'Check '+val(x.ad)+' against '+val(x.ref)+' on the supplied record. Confirm validity separately before release.':x.action
  add('\\para{{\\lead '+clean((reports.length>1?'Ad '+(x.i+1)+' / ':'')+x.key,30)+'.} '+clean((x.ad[0]?.stamp?'At '+[...new Set(x.ad.map(h=>h.stamp))].slice(0,3).join(', ')+'. ':'')+a,130)+'}\\vskip 4pt')
 }
 if(flags.length>3)para('Additional findings require review in the workspace before release.')
 if(warnings.length)para(warnings.every(w=>w.includes('contains Arabic'))?'Arabic text detected. Confirm both versions manually before release.':warnings.length+' warning(s). '+warnings[0])
 sec('03  /  Review trail')
 const source=p=>p?clean(p.name,43)+' / '+clean(p.method,18)+(p.conf==null?'':' '+p.conf+'\\char37{}')+(p.stamp?' / '+p.stamp:' / p. '+p.n):'None'
 if(reports.length>1){
  for(const [i,r] of reports.slice(0,3).entries()){
   const media=pages.filter(p=>p.kind==='ads'&&p.name===r.name)
   para('Ad '+(i+1)+'   /   '+r.name.slice(0,45)+'   /   '+media.length+(media[0]?.stamp?(media.length===1?' video frame':' video frames'):(media.length===1?' page':' pages'))+'   /   '+r.status)
  }
  if(reports.length>3)para('See JSON for the remaining sources.')
  add('\\para{Record: '+source(sources[0])+'}')
 }else{
  add('\\para{Ad: '+source(ad)+'}\\para{Record: '+source(sources[0])+'}')
 }
 if(sources.length>1||pages.length>2)para('Review all '+pages.length+' pages or frames in the workspace.')
 if(id&&reports.length===1)para('Record unit '+id+(required.length?'   /   Required fields: '+required.join(', '):''))
 const omitted=[...new Set(reports.flatMap(r=>r.omitted))]
 if(omitted.length&&reports.length===1)para('Record fields absent from extracted advertising text: '+omitted.join(', ')+'.')
 if(notes.trim()){add('\\vskip 7pt');para('Reviewer note: '+cleanNote(notes))}
 add(raw`\vskip 19pt\gray\sm\baselineskip=11pt\raggedright
Comparison against supplied records only. OCR may misread text. This review does not authenticate a permit or constitute publication approval. See the full evidence in the workspace or JSON export.\par
\ink}
\setbox1=\vbox{\hsize=500pt\body
\hbox to 500pt{Reviewed by \hrulefill\quad Decision \hrulefill\quad Date \hrulefill}
\vskip 19pt\hrule\vskip 8pt
\hbox to 500pt{\capfont JBJ.AE\quad / \quad EVALUATION COPY\hfil\sm PropVerify \quad 1 / 1}}
\pdfxform 0
\edef\reportid{\the\pdflastxform}
\setbox2=\hbox{\pdfrefxform\reportid}
\ifdim\ht2>677pt
 \dimen0=\ht2 \divide\dimen0 by 1000
 \dimen2=674pt \divide\dimen2 by \dimen0
 \edef\ratio{0.\number\dimen2}
 \setbox2=\hbox{\pdfsave\pdfsetmatrix{1 0 0 \ratio}\rlap{\pdfrefxform\reportid}\pdfrestore}
 \ht2=674pt
\fi
\hoffset=-1in\voffset=-1in
\shipout\vbox to 842bp{\offinterlineskip\vskip 43pt
\hbox{\hskip 48pt\vbox to 752pt{\box2\vfil\box1}}\vfil}
\end{document}`)
 return out.join('\n')
}
function cleanNote(s){return s.length>147?s.slice(0,128)+'... (see JSON)':s}
