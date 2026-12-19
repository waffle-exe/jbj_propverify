import {gate} from './auth.js'
import assert from 'node:assert/strict'
const host='https://trial.example'
const call=(path,opts)=>gate(new Request(host+path,opts))
const post=(password,origin=host)=>call('/enter',{method:'POST',body:new URLSearchParams({password}),headers:{origin}})
for(const path of ['/main.js','/style.css','/vendor/pdf.min.js','/marina.jpg','/cases/08/Ad.mp4','/cases/07/Reference.pdf'])assert.equal((await call(path)).status,401)
assert.equal((await post('incorrect')).status,401)
assert.equal((await post('no','https://other.example')).status,403)
const pwd=process.env.PV_TEST_PASSWORD
if(pwd){
 const response=await post(pwd)
 assert.equal(response.status,303)
 const cookie=response.headers.get('set-cookie').split(';')[0]
 for(const p of ['/','/cases/08/Ad.mp4','/main.js'])assert.equal(await call(p,{headers:{cookie}}),null)
 const out=await call('/logout',{method:'POST',headers:{origin:host,cookie}})
 assert.match(out.headers.get('set-cookie'),/Max-Age=0/)
}
console.log('Access checks passed.')
