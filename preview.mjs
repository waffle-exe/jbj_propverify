import {execFileSync} from 'node:child_process'
import http from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import {gate} from './auth.js'
const config=JSON.parse(fs.readFileSync('vercel.json','utf8'))
const mime={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',jpg:'image/jpeg',png:'image/png',pdf:'application/pdf',mp4:'video/mp4',wasm:'application/wasm'}
if(!fs.existsSync('.preview/cert.pem')){
 fs.mkdirSync('.preview',{recursive:true,mode:0o700})
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout','.preview/key.pem','-out','.preview/cert.pem','-days','14','-subj','/CN=localhost'],{stdio:'ignore'})
}
console.log('Local self-signed preview at https://127.0.0.1:4991')
http.createServer({key:fs.readFileSync('.preview/key.pem'),cert:fs.readFileSync('.preview/cert.pem')},async (req,res)=>{
 try{
 const url=new URL(req.url,'https://'+req.headers.host)
 for(const h of config.headers[0].headers)res.setHeader(h.key,h.value)
 const result=await gate(new Request(url,{headers:req.headers,method:req.method,...(req.method==='POST'?{body:req,duplex:'half'}:{})}))
 if(result){res.writeHead(result.status,Object.fromEntries(result.headers));return res.end(Buffer.from(await result.arrayBuffer()))}
 const file=path.resolve('dist','.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)))
 if(!file.startsWith(path.resolve('dist')+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 const size=fs.statSync(file).size
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
 const start=range?+range[1]:0,end=range&&range[2]?Math.min(size-1,+range[2]):size-1
 if(start>end){res.writeHead(416);return res.end()}
 if(range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
 res.writeHead(range?206:200,{'Content-Length':end-start+1,'Accept-Ranges':'bytes','Content-Type':mime[file.split('.').pop()]||'application/octet-stream'})
 if(req.method==='HEAD')return res.end()
 fs.createReadStream(file,{start,end}).pipe(res)
 }catch{res.writeHead(400);res.end()}
}).listen(4991,'127.0.0.1')
