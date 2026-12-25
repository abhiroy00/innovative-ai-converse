import {randomBytes,createCipheriv,createDecipheriv,createHash} from 'node:crypto'
import {readdirSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {join} from 'node:path'
export function snapshot(dir){
 const files={}
 for(const file of readdirSync(dir).sort()){
  if(!file.endsWith('.json'))continue
  if(!/^[\w@.+-]+\.json$/.test(file))throw Error('Unsupported state file')
  files[file]=readFileSync(join(dir,file),'utf8')
  JSON.parse(files[file])
 }
 if(!JSON.parse(files['creds.json']).me)throw Error('Missing pairing')
 return gzipSync(JSON.stringify(files))
}
export function seal(data,slot,key){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
 cipher.setAAD(Buffer.from(slot))
 const body=Buffer.concat([cipher.update(data),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64')
}
export function restore(blob,slot,key,dir){
 const data=Buffer.from(blob,'base64'),cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12))
 cipher.setAAD(Buffer.from(slot))
 cipher.setAuthTag(data.subarray(12,28))
 const files=JSON.parse(gunzipSync(Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]),{maxOutputLength:16000000}))
 if(!JSON.parse(files['creds.json']).me)throw Error('Invalid pairing')
 mkdirSync(dir,{recursive:true,mode:0o700})
 for(const [name,value] of Object.entries(files)){
  if(!/^[\w@.+-]+\.json$/.test(name))throw Error('Invalid filename')
  JSON.parse(value)
  writeFileSync(join(dir,name),value,{mode:0o600,flag:'wx'})
 }
}
export async function startVault(call,slot,key,dir,seed=false){
 const owner=randomBytes(32).toString('hex')
 const rpc=(op,extra={})=>call('vault',{slot,owner,op,...extra})
 const claim=await rpc('claim')
 if(claim.busy)throw Error('Lease busy')
 let version=claim.version,last='',saving=Promise.resolve(),renewed=Date.now()
 const digest=data=>createHash('sha256').update(data).digest('hex')
 if(!seed){
  if(!claim.blob)throw Error('Seed required')
  restore(claim.blob,slot,key,dir)
  last=digest(snapshot(dir))
 }else if(version)throw Error('Cloud state already exists')
 const persist=()=>{
  saving=saving.then(async()=>{
   const bytes=snapshot(dir),next=digest(bytes)
   if(last===next)return
   const blob=seal(bytes,slot,key)
   let result
   for(let i=0;i<3;i++){
    try{result=await rpc('save',{version,blob});break}catch{await new Promise(r=>setTimeout(r,1000))}
   }
   if(result?.version!==version+1){
    const check=await rpc('claim')
    if(check.blob!==blob||check.version!==version+1)throw Error('Backup not confirmed')
   }
   version++;last=next
  })
  return saving
 }
 const timer=setInterval(async()=>{
  if(Date.now()-renewed>55000)process.exit(1)
  try{if((await rpc('renew')).ok)renewed=Date.now();else process.exit(1)}catch{}
 },15000)
 return {persist,close:async()=>{clearInterval(timer);await saving;await rpc('release')}}
}
