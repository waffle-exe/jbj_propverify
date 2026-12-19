import React,{useRef,useEffect} from 'react'
import {ui,rtl} from './local.js'
export function Invitation({dismiss,review,methods}){
 const dialog=useRef(null)
 useEffect(()=>{dialog.current.showModal()},[])
 const ar=rtl()
 return <dialog className="invite" ref={dialog} onCancel={dismiss} aria-labelledby="welcome">
 <div className="scene"><span>PropVerify</span><h2>Maris Pier</h2><span>{ar?'حملة تجريبية في دبي':'A fictional launch in Dubai Marina'}</span></div>
 <div className="pitch"><p className="recipient">{ar?'تجربة خاصة لشركة جي بي جي':'Private trial for JBJ Global Real Estate'}</p>
 <h2 id="welcome">{ar?'هل يتطابق العرض في الإعلان والفيديو؟':'Would a buyer see the same offer in print and on video?'}</h2>
 <p>{ar?'قارن الملصق والفيديو بسجل واحد. راجع مصدر كل اختلاف ثم أعد فحص النسخة المصححة.':'Check a poster and a 12-second reel against one listing. See the exact frame behind a discrepancy and recheck the designer’s revision.'}</p>
 <p><b>{ar?'التجربة المجانية':'Complimentary pilot'}</b><br/>{ar?'خمس إعلانات افتراضية لمقارنة وقت المراجعة ودقتها. لا تشارك ملفات العملاء.':'Compare review time and accuracy on five fictional ads. Please keep client files and proprietary artwork out of this demo.'}</p>
 <p><b>{ar?'تخصيص مقترح':'Proposed for a tailored edition'}</b><br/>{ar?'نموذج قراءة مخصص لقوالبكم ومراجعة الصياغة بالذكاء الاصطناعي. هذه الميزات غير نشطة هنا.':'AI-assisted wording checks and an OCR model tuned to your layouts could be evaluated separately. Neither is active in this trial.'}</p>
 <div className="invitebuttons"><button id="explore" onClick={dismiss}>{ar?'تصفح الحملات':'Explore gallery'}</button><button id="begin" className="primary" onClick={review}>{ar?'راجع الإعلان والفيديو':'Check both assets'}</button></div>
 <button id="methodLink" onClick={methods}>{ar?'طريقة التحليل':'How the review works'}</button></div></dialog>
}
export function Methods(){
 return <div className="group methodology"><h2>{rtl()?'طريقة الفحص':'How the review works'}</h2>
 <p><b>Read the source.</b> PDF.js extracts a document’s text layer. For scans and photographs, Tesseract.js runs neural text recognition in a browser worker using WebAssembly. The trial uses standard English and Arabic models. Detailed mode tries two page layouts.</p>
 <p><b>Check the campaign.</b> The browser decodes the reel and samples frames. Rules normalize Arabic and Western digits, price abbreviations and supported units. They compare the extracted values with the supplied record. A change from 3.25M to 3.52M produces a difference of AED 270,000.</p>
 <p><b>Show the evidence.</b> Each finding links a claim to a page or frame. OCR confidence estimates reading quality, not whether the claim is true. Inspect uncertain text before making a correction. Local pdfLaTeX creates a one-page brief. JSON retains the detailed evidence.</p>
 <p><b>What JBJ could pilot next.</b> With written approval and suitable non-confidential examples, we could test layout-specific OCR and AI-assisted checks for missing qualifications. Measure missed claims, false alarms and time to a documented decision against the same manual review. These extensions are proposed, not enabled here.</p></div>
}
