import {TOTP,Secret} from 'otpauth'
import {pass,hash,same,random} from './common.js'
import {device} from './devices.js'
import {allow} from './answer.js'
const enc=new TextEncoder()
const q=(e,s,...a)=>e.DB.prepare(s).bind(...a)
const pack=b=>btoa(String.fromCharCode(...new Uint8Array(b)))
const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
const available=e=>/^[a-f0-9]{64}$/.test(e.IAS_OTP_V1?.trim()||'')
async function key(e){
 if(!available(e))throw Error('Factor key unavailable')
 return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',enc.encode(e.IAS_OTP_V1.trim())),'AES-GCM',false,['encrypt','decrypt'])
}
async function seal(e,id,secret){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(id)},await key(e),enc.encode(secret))
 return pack(iv)+'.'+pack(cipher)
}
async function step(e,id,value,code){
 if(!/^\d{6}$/.test(code))return -1
 const [iv,data]=value.split('.')
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(iv),additionalData:enc.encode(id)},await key(e),unpack(data))
 const totp=new TOTP({secret:new TextDecoder().decode(raw)})
 const timestamp=Date.now()
 const offset=totp.validate({token:code,window:1,timestamp})
 return offset===null?-1:Math.floor(timestamp/30000)+offset
}
export async function record(e,id,request,kind){
 const now=Date.now()
 await e.DB.batch([q(e,'DELETE FROM access_events WHERE account=? AND at<?',id,now-30*86400000),q(e,'INSERT INTO access_events VALUES(?,?,?,?)',id,now,device(request.headers.get('user-agent')||''),kind)])
}
export async function factor(e,id,input){
 const row=await q(e,'SELECT * FROM login_factors WHERE account=?',id).first()
 if(!row)return {ok:true,version:''}
 const code=typeof input==='string'?input.trim().toLowerCase():''
 if(!code||!await allow(e.DB,'otp:'+id,8,300000))return {ok:false}
 if(row.backup&&/^[a-f0-9]{24}$/.test(code)&&same(await hash(code),row.backup)){
  const used=await q(e,'UPDATE login_factors SET backup=NULL WHERE account=? AND secret=? AND backup=? RETURNING account',id,row.secret,row.backup).first()
  return {ok:!!used,version:row.secret,recovery:true}
 }
 const counter=await step(e,id,row.secret,code)
 if(counter<0)return {ok:false}
 return {ok:!!await q(e,'UPDATE login_factors SET last_step=? WHERE account=? AND secret=? AND last_step<? RETURNING account',counter,id,row.secret,counter).first(),version:row.secret}
}
export async function security(e,id,sid,d,request){
 const db=e.DB,now=Date.now()
 const existing=await q(e,'SELECT backup IS NOT NULL AS recovery FROM login_factors WHERE account=?',id).first()
 if(d.action==='status'){
  const events=(await q(e,'SELECT at,device,kind FROM access_events WHERE account=? AND at>? ORDER BY at DESC LIMIT 8',id,now-30*86400000).all()).results
  return {enabled:!!existing,recovery:!!existing?.recovery,available:available(e),events}
 }
 if(!available(e)||!await allow(db,'security:'+id,10,300000))return null
 const account=await q(e,'SELECT hash FROM accounts WHERE id=?',id).first()
 if(typeof d.password!=='string'||d.password.length>200||!same(account.hash,await pass(d.password,account.hash.split(':')[0])))return null
 if(d.action==='begin'&&!existing){
  const secret=new Secret({size:20}).base32,backup=random().slice(0,24)
  await q(e,'INSERT OR REPLACE INTO factor_pending VALUES(?,?,?,?,?)',id,sid,await seal(e,id,secret),await hash(backup),now+600000).run()
  return {secret,backup}
 }
 if(d.action==='enable'&&!existing){
  const p=await q(e,'SELECT * FROM factor_pending WHERE account=? AND sid=? AND expires>?',id,sid,now).first()
  if(!p||typeof d.code!=='string'||!d.saved)return null
  const n=await step(e,id,p.secret,d.code.trim())
  if(n<0)return null
  const result=await q(e,'INSERT OR IGNORE INTO login_factors SELECT account,secret,backup,? FROM factor_pending WHERE account=? AND sid=? AND secret=? AND expires>? RETURNING account',n,id,sid,p.secret,Date.now()).first()
  if(!result)return null
 }else if(d.action==='disable'&&existing){
  const auth=await factor(e,id,d.code)
  if(!auth.ok)return null
  await q(e,'DELETE FROM login_factors WHERE account=? AND secret=?',id,auth.version).run()
 }else return null
 await db.batch([q(e,'DELETE FROM factor_pending WHERE account=?',id),q(e,'DELETE FROM sessions WHERE account=? AND token<>?',id,sid)])
 await record(e,id,request,d.action==='enable'?'Two-step login enabled':'Two-step login disabled')
 return {ok:true}
}
