import assert from 'node:assert/strict'
import {compare} from './src/rules.js'
const page=text=>({name:'ad',raw:text,text,n:1,conf:null})
const run=(ad,ref)=>compare([page(ad)],[page(ref)])[0]
const ad='Unit 2308\nAED 5,850,000\n2,740 sq ft'
assert.equal(run(ad,ad).status,'Fields match')
assert.equal(run(ad.replace('850','805'),ad).status,'Hold')
assert.equal(run(ad,ad+'\nAED 5,805,000').status,'Review')
assert.equal(run(ad+'\nGuaranteed 6.5% annual yield',ad).rows.at(-1).state,'Evidence')
assert.equal(run(ad+'\nHandover Q3 2029',ad+'\nEstimated handover Q3 2029').status,'Review')
assert.equal(run('',ad).status,'Review')
assert.equal(run(ad.replace('2308','2309'),ad).status,'Hold')
assert.equal(run(ad.replace('2,740','2,704'),ad).status,'Hold')
console.log('Eight comparison tests passed.')
import {tex} from './src/latex.js'
import {tokens,trace} from './src/trace.js'
assert.equal(run('Unit 25 - 4 bedrooms - 5 bathrooms','Unit 25 / 4 bedrooms / 5 bathrooms').status,'Fields match')
assert.equal(run('Unit 25 / 4 bedrooms','Unit 25 / 4 bedrooms / AED 300,000').status,'Review')
assert.match(run('Unit 25 / AED 280,000','Unit 25 / AED 300,000').rows.find(x=>x.key==="AED amount").why.delta,/-20,000/)
assert.equal(run('Unit 25 / 30 sq m','Unit 25 / 323 sq ft').rows[1].why.rule,'Unit check')
assert.equal(run('Unit 25 / 2 bedrooms','Unit 25 / 3 bedrooms').rows[1].why.impact,'Triggers a hold')
const t=tokens('1\t1\t0\t0\t0\t0\t0\t0\t100\t100\t-1\t\n5\t1\t1\t1\t1\t1\t0\t0\t50\t50\t94\tAED')
assert.equal(trace({...page('AED'),tokens:t},'AED').words[0].score,94)
assert.equal(trace({...page('AED'),tokens:[...t,...t]},'AED').words,undefined)
assert.equal(trace({...page('AED'),text:'edited',tokens:t},'AED').words,undefined)
const out=tex({reports:[run(ad,ad)],pages:[],notes:'\\input{file} %_$&',created:'2026-12-19',required:[]})
assert(!out.includes('\\input{file}'))
console.log('Nine additional evidence and export tests passed.')
assert(!/[\x00-\x08\x0b-\x1f]/.test(out))
assert(out.includes('pdfmapline'))

const arabicCopy='الوحدة ١٤٠٨\n٢٬٤٨٥٬٠٠٠ درهم\nغرفتا نوم\n١٬٢٤٠ قدم مربع'
const englishRecord='Unit 1408\nAED 2,845,000\n2 bedrooms\n1,240 sq ft'
const arabicTest=run(arabicCopy,englishRecord)
assert.equal(arabicTest.status,'Hold')
assert.equal(arabicTest.rows.filter(x=>x.state==='Match').length,3)
assert.equal(run(arabicCopy.replace('٤٨٥','٨٤٥'),englishRecord).status,'Review')

const mixedRecord='Unit 1408\nAED 2,845,000\n2 bedrooms\n1,240 sq ft'
const dual=run('Unit 1408 | الوحدة ١٤٠٨\nAED 2,845,000 | ٢٬٤٨٥٬٠٠٠ درهم\n2 bedrooms | غرفتا نوم\n1,240 sq ft | ١٬٢٤٠ قدم مربع',mixedRecord)
assert.equal(dual.status,'Hold')
assert.equal(dual.rows.filter(r=>r.bilingual?.result==='Agree').length,3)
assert.equal(dual.rows.find(r=>r.bilingual?.result==='Differ').why.delta,'Arabic minus English = -360,000 AED.')
assert.equal(run('AED 2.845m درهم 2,485,000',mixedRecord).rows[0].state,'Conflict')
assert.equal(run('AED 2.845m | ۲٫۸۴۵ مليون درهم',mixedRecord).rows[0].bilingual.result,'Agree')
assert.equal(run('AED 2.845m | ۲٫۸۴۵ مليون درهم | AED 15,000',mixedRecord).rows[0].state,'Review')
assert.equal(run('Handover Q2 2029 | التسليم الربع الثالث ٢٠٢٩','Handover Q2 2029').rows[0].state,'Conflict')
assert.equal(run('Unit D-104 | الوحدة D-105','Unit D-104').status,'Hold')
assert.equal(run('100 sqft | ١٠٠ متر مربع','100 sq ft').rows[0].state,'Review')
console.log('Mixed-language checks passed.')

import {times} from './src/video.js'
assert.deepEqual(times(12,2),[1,3,5,7,9,11])
assert.deepEqual(times(6,2,'1, 2.5, 3'),[1,2.5,3,5])
assert.equal(times(120,1,'1, 4').length,24)
assert.throws(()=>times(10,2,'12'))
assert.throws(()=>times(10,2,'1.5, foo'))
const find=(a,b,k)=>run(a,b).rows.find(x=>x.key===k)
assert.equal(find('10% down payment 1% per month','15% down payment','Down payment').state,'Conflict')
assert.equal(find('دفعة أولى ١٥٪','15% down payment','Down payment').state,'Match')
assert.equal(find('From AED 3.25M','From AED 3,250,000','AED amount').state,'Match')
assert.equal(find('AED 3.25M','From AED 3,250,000','AED amount').rule,'Starting price')
assert.equal(find('4 cheques','2 cheques','Rent cheques').state,'Conflict')
assert.equal(find('AED 120,000 per year','AED 120,000 per month','Rent period').state,'Conflict')
assert.equal(find('5% security deposit','10% security deposit','Security deposit').state,'Conflict')
assert.equal(find('10/50/40 payment plan','10/50/40 payment plan','Payment plan').state,'Match')
assert.equal(find('20/70 payment plan','20/70 payment plan','Payment plan').rule,'Payment allocation')
assert.equal(find('Service charge AED 12 / sq ft','Service charge AED 13 / sq ft','Service charge').state,'Conflict')
assert.equal(find('2 parking bays','1 parking space','Parking').state,'Conflict')
assert.equal(find('Unfurnished','Fully furnished','Furnishing').state,'Conflict')
const frames=[{...page('AED 100,000'),stamp:'00:01.00'},{...page('AED 120,000'),stamp:'00:04.00',n:2}]
assert.equal(compare(frames,[page('AED 120,000')])[0].rows[0].rule,'Changing video price')
console.log('Video, payment and rental checks passed.')
