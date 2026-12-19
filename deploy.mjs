import fs from 'node:fs'
fs.mkdirSync('dist',{recursive:true})
for (const name of ['vendor','cases','style.css','marina.jpg']) fs.cpSync(name,'dist/'+name,{recursive:true})
for (const file of ['index.html','main.js']) fs.copyFileSync('prebuilt/'+file,'dist/'+file)
