import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const bundles = [
  {
    "files": [
      "asset-01.bin",
      "asset-02.bin",
      "asset-03.bin",
      "asset-04.bin",
      "asset-05.bin",
      "asset-06.bin",
      "asset-07.bin",
      "asset-08.bin",
      "asset-09.bin",
      "asset-10.bin",
      "asset-11.bin",
      "asset-12.bin",
      "asset-13.bin",
      "asset-14.bin",
      "asset-15.bin",
      "asset-16.bin",
      "asset-17.bin"
    ],
    "sha256": "58e40099f09ceb52f3d76eff332d4d44989ac358dc90982ccad4e8f63ab8479b"
  },
  {
    "files": [
      "asset-18.bin",
      "asset-19.bin",
      "asset-20.bin",
      "asset-21.bin",
      "asset-22.bin",
      "asset-23.bin",
      "asset-24.bin",
      "asset-25.bin",
      "asset-26.bin",
      "asset-27.bin",
      "asset-28.bin",
      "asset-29.bin",
      "asset-30.bin",
      "asset-31.bin",
      "asset-32.bin",
      "asset-33.bin",
      "asset-34.bin"
    ],
    "sha256": "69902c6bafce2346fc0bce33a824f6eec7cec4ec34e48a11ff617d3cbb4d5110"
  },
  {
    "files": [
      "asset-35.bin",
      "asset-36.bin",
      "asset-37.bin",
      "asset-38.bin",
      "asset-39.bin",
      "asset-40.bin",
      "asset-41.bin",
      "asset-42.bin",
      "asset-43.bin",
      "asset-44.bin",
      "asset-45.bin",
      "asset-46.bin",
      "asset-47.bin",
      "asset-48.bin"
    ],
    "sha256": "8938b2220a9ef0e5a57e6191e2aa6288801c6535a39ac8dc3e8c9c3939c11a28"
  }
]
const missing = bundles.flatMap(b=>b.files).filter(f=>!fs.existsSync(f))
if(missing.length) throw Error('Upload missing files to repository root: '+missing.join(', '))
fs.mkdirSync('dist',{recursive:true})
for (const {files,sha256} of bundles){
 const input=Buffer.concat(files.map(f=>fs.readFileSync(f)))
 if(createHash('sha256').update(input).digest('hex')!==sha256) throw Error('Damaged bundle starting with '+files[0])
 execFileSync('tar',['-xzf','-','-C','dist'],{input})
}
console.log('Verified and restored all three bundles.')
