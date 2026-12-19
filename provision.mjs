import {scryptSync,randomBytes} from 'node:crypto'
import fs from 'node:fs'
const password=fs.readFileSync(0,'utf8').trim()
if(!password||password.length>128)throw Error('Supply a password on standard input')
const salt=randomBytes(24).toString('hex')
const verifier=scryptSync(password,salt,32).toString('hex')
const sessionKey=randomBytes(32).toString('hex')
fs.writeFileSync('private-config.js','export const salt="'+salt+'", verifier="'+verifier+'", sessionKey="'+sessionKey+'"\n',{mode:0o600})
