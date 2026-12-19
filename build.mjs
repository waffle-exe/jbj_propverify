import {build,context} from 'esbuild'
import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
const read=f=>fs.readFileSync(f,'utf8'), write=(f,text)=>fs.writeFileSync(f,text)
fs.mkdirSync('dist',{recursive:true});fs.copyFileSync('marina.jpg','dist/marina.jpg')
const options={jsxFactory:'ui',bundle:true,format:'iife',target:['safari16','chrome110'],minify:true,define:{'process.env.NODE_ENV':'"production"'},logOverride:{'empty-import-meta':'silent'},legalComments:'inline'}
const poly="if(!Promise.withResolvers){Promise.withResolvers=function(){let resolve,reject;const promise=new this((r,j)=>{resolve=r;reject=j});return {promise,resolve,reject}}};"
const app=(await build({...options,entryPoints:['src/main.jsx'],write:false})).outputFiles[0].text
const pdf=(await build({...options,entryPoints:['vendor/pdf.worker.min.js'],globalName:'pdfjsWorker',write:false})).outputFiles[0].text
fs.mkdirSync('dist',{recursive:true})
for(const name of ['cases','vendor'])fs.cpSync(name,'dist/'+name,{recursive:true})
fs.copyFileSync('style.css','dist/style.css')
const shell=(style,js)=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>JBJ Global Real Estate · PropVerify evaluation</title>'+style+'</head><body><div id="root">Loading PropVerify…</div>'+js+'</body></html>'
const deps=['vendor/tesseract.min.js']
write('dist/main.js',poly+app)
write('dist/index.html',shell('<link rel="stylesheet" href="style.css">',[...deps,'main.js'].map(f=>'<script src="'+f+'"></script>').join('')))
