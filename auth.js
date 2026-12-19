import {scryptSync,randomBytes,timingSafeEqual,createHmac} from 'node:crypto'
const password=process.env.JBJ_PASSWORD||''
const sessionKey=process.env.JBJ_SESSION_SECRET||''
const verifier='pv-fast-v1'
const salt='jbj-review'
const ttl=4*3600, cookie='__Host-pv_jbj'
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow','Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'}
function form(error=false){
 return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JBJ Global Real Estate | PropVerify</title><style>
*{box-sizing:border-box}body{font:16px/1.6 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif;color:#182925;background:#f4f2ec;margin:0;min-height:100svh;display:grid;place-items:center}main{width:min(90%,460px);padding:36px}header{font:bold 22px Arial;letter-spacing:-1px;border-bottom:1px solid #b5bdb6;padding-bottom:22px}h1{font:44px/1.08 Georgia;letter-spacing:-1.4px;margin:45px 0 12px}p{color:#51635f;margin:0 0 28px}input,button{font:inherit;padding:13px;width:100%;border:1px solid #b0bdb4;border-radius:5px;margin:6px 0 12px}button{background:#163c35;color:#fff;cursor:pointer}label{font-size:14px;font-weight:600}small{display:block;color:#54675f;margin-top:12px}strong{color:#8b3822;font-size:14px}</style></head><body><main><header>PropVerify</header><h1>Campaign review</h1><p>Private evaluation prepared for<br>JBJ Global Real Estate</p><form action="/enter" method="post"><label for="password">Access password</label><input id="password" name="password" type="password" maxlength="128" required autocomplete="current-password" autofocus>${error?'<strong role="alert">Incorrect password. Please try again.</strong>':''}<button>Open workspace</button></form><small>For invited reviewers. Use fictional material only.</small></main></body></html>`,{status:error?401:200,headers})
}
const sign=val=>createHmac('sha256',process.env.JBJ_SESSION_SECRET||sessionKey).update(password+'|'+val).digest('hex')
function equal(a,b){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
function redirect(value,age){return new Response(null,{status:303,headers:{...headers,Location:'/','Set-Cookie':cookie+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax'}})}
export async function gate(req){
 if(password.length<12||sessionKey.length<32)return new Response('Set JBJ_PASSWORD (12+ characters) and JBJ_SESSION_SECRET (32+ characters) in the server environment, then redeploy.',{status:503,headers})
 const url=new URL(req.url),now=Math.floor(Date.now()/1000)
 if(req.method==='POST'){
  if(req.headers.get('sec-fetch-site')==='cross-site'||(req.headers.get('origin')&&req.headers.get('origin')!==url.origin))return new Response('Forbidden',{status:403,headers})
  if(url.pathname==='/logout')return redirect('',0)
  if(url.pathname!=='/enter'||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')||Number(req.headers.get('content-length'))>1024)return new Response('Invalid form',{status:400,headers})
  const pwd=new URLSearchParams(await req.text()).get('password')||''
  if(!pwd||pwd.length>128||!equal(scryptSync(pwd,salt,32).toString('hex'),scryptSync(password,salt,32).toString('hex')))return form(true)
  const ticket=(now+ttl)+'.'+randomBytes(16).toString('hex')
  return redirect(ticket+'.'+sign(ticket),ttl)
 }
 if(!['GET','HEAD'].includes(req.method))return new Response('Method not allowed',{status:405,headers})
 const session=(req.headers.get('cookie')||'').split(/;\s*/).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1)||''
 const m=session.match(/^(\d{10})\.([a-f0-9]{32})\.([a-f0-9]{64})$/)
 if(m&&Number(m[1])>now&&equal(sign(m[1]+'.'+m[2]),m[3]))return null
 return url.pathname==='/'||url.pathname==='/index.html'||url.pathname==='/enter'?form():new Response('Sign in to access this file.',{status:401,headers})
}
