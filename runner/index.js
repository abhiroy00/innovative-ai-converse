import {downloadMediaMessage,makeWASocket,useMultiFileAuthState,DisconnectReason,Browsers} from '@whiskeysockets/baileys'
import {createHmac} from 'node:crypto'
import {startVault} from './vault.js'
import {readFileSync,mkdtempSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import net from 'node:net'
import pino from 'pino'
import QR from 'qrcode'
import {mask} from '../cloud/common.js'
const remote=process.env.IAS_REMOTE==='1'
const dir=remote?mkdtempSync('/tmp/ias-'):resolve(process.env.QR_HOME||'./.qr-private')
const key=remote?process.env.IAS_HOST_KEY:readFileSync(join(dir,'host.key'),'utf8').trim()
if(!/^[0-9a-f]{64}$/.test(key))throw Error('Missing host configuration')
const digest=s=>createHmac('sha256',key).update(s).digest('hex')
const logger=pino({level:'silent'})
const sessions=new Map(),pending=new Map()
async function lost(slot){
 if(process.env.PRESERVE_PAIRING==='yes'){
  console.warn('Pairing needs review. Saved link retained.')
  await call('state',{slot,state:'relink'})
  return
 }
 await call('lost',{slot})
}
const path=slot=>{if(!/^[a-f0-9]{64}$/.test(slot))throw Error();const target=resolve(dir,slot);if(dirname(target)!==dir)throw Error();return target}
async function call(action,body={}){
 const r=await fetch('https://innovative-ai-converse.pages.dev/api/runner',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({action,...body}),signal:AbortSignal.timeout(['media','reply','groupReply'].includes(action)?35000:9000)})
 if(!r.ok)throw Error('Cloud unavailable')
 return r.json()
}
let vault
if(remote){
 const slot=process.env.IAS_SLOT
 if(!/^[0-9a-f]{64}$/.test(slot)||!/^[0-9a-f]{64}$/.test(process.env.IAS_VAULT_KEY))throw Error('Missing vault settings')
 vault=await startVault(call,slot,Buffer.from(process.env.IAS_VAULT_KEY,'hex'),path(slot))
 process.once('SIGTERM',async()=>{
  const items=[...sessions.values()]
  sessions.clear()
  for(const x of items)x.sock?.end()
  await vault.close()
  process.exit(0)
 })
}
const acceptsGroup=(item,gid)=>item.all?!item.groups.has(gid):item.groups.has(gid)
async function open(row){
 const {slot}=row
 const item={gen:row.gen,all:!!row.all,groups:new Set(row.groups||[]),media:row.media,running:row.running,device:row.device}
 sessions.set(slot,item)
 const alive=()=>sessions.get(slot)===item
 const auth=await useMultiFileAuthState(path(row.gen||slot))
 const {state}=auth
 const durable=fn=>async(...args)=>{
  const result=await fn(...args)
  if(vault)await vault.persist().catch(()=>{console.error('Persistence failed');process.exit(1)})
  return result
 }
 const saveCreds=durable(auth.saveCreds)
 if(vault)for(const method of ['set','clear'])if(state.keys[method])state.keys[method]=durable(state.keys[method].bind(state.keys))
 if(row.device&&!state.creds.me){await lost(slot);return}
 const sock=item.sock=makeWASocket({auth:state,logger,browser:Browsers.ubuntu('Chrome'),markOnlineOnConnect:false,syncFullHistory:false,shouldSyncHistoryMessage:()=>false,shouldIgnoreJid:id=>(id.endsWith('@g.us')&&!acceptsGroup(item,digest(slot+'|group|'+id)))||id.endsWith('@broadcast')||id.endsWith('@newsletter')})
 const since=Math.floor(Date.now()/1000)
 sock.ev.on('creds.update',()=>{if(alive())saveCreds().catch(()=>sock.end())})
 sock.ev.on('connection.update',u=>{
  if(!alive())return
  if(u.qr){
   if(item.device){lost(slot).catch(()=>{});return}
   if(row.number){
    if(item.requesting)return
    item.requesting=true
    sock.requestPairingCode(row.number).then(code=>{
     if(alive()&&!item.connected){item.code=code;publish(slot,item)}
    }).catch(()=>{if(alive())call('state',{slot,state:'failed'}).catch(()=>{})})
    return
   }
   item.raw=u.qr
   item.image=null
   QR.toDataURL(u.qr,{scale:5,margin:4}).then(image=>{if(alive()&&item.raw===u.qr){item.image=image;item.last=0;publish(slot,item)}}).catch(()=>{})
  }
  if(u.connection==='open'){
   item.code=item.image=item.raw=null
   item.device=digest(sock.user.id.split(':')[0].split('@')[0])
   item.connected=true
   publish(slot,item)
  }
  if(u.connection==='close'){
   sessions.delete(slot)
   const reason=u.lastDisconnect?.error?.output?.statusCode
   console.info('Disconnect status',Number(reason))
   if([DisconnectReason.loggedOut,DisconnectReason.badSession,DisconnectReason.connectionReplaced].includes(reason))lost(slot).catch(()=>{})
   else if(reason!==DisconnectReason.restartRequired||item.device)call('state',{slot,state:'reconnecting'}).catch(()=>{})
   else if(!item.device)call('state',{slot,state:'restart'}).catch(()=>{})
  }
 })
 sock.ev.on('messages.upsert',({type,messages})=>{
  if(type!=='notify'||!alive()||!item.running||!item.accepted)return
  for(const m of messages){
   const jid=m.key.remoteJid,body=m.message?.conversation||m.message?.extendedTextMessage?.text
   if(jid?.endsWith('@g.us')){
    const gid=digest(slot+'|group|'+jid)
    if(!acceptsGroup(item,gid)||m.key.fromMe||!m.key.id||!body||!m.key.participant||!(Number(m.messageTimestamp)>=since)||Date.now()/1000-Number(m.messageTimestamp)>120)continue
    const mentions=m.message?.extendedTextMessage?.contextInfo?.mentionedJid||[]
    const normalize=id=>id?.replace(/:\d+@/,'@')
    const own=[sock.user.id,sock.user.lid,state.creds.me?.lid].filter(Boolean).map(normalize)
    if(!mentions.some(id=>own.includes(normalize(id)))||own.includes(normalize(m.key.participant)))continue
    const text=body.replace(/@\d+/g,'').trim()
    if(!text||text.length>1000)continue
    const mid=digest(gid+'|'+m.key.participant+'|'+m.key.id)
    ;(async()=>{
     const {reply}=await call('groupReply',{slot,gid,mid,text:mask(text),mentioned:true})
     if(!reply||!(await call('groupAuthorize',{slot,gid,mid})).allowed)return
     let sent=false
     try{
      if(alive()&&item.running&&acceptsGroup(item,gid)){
       await sock.sendMessage(jid,{text:reply,linkPreview:null},{quoted:m})
       sent=true
      }
     }finally{await call('receipt',{slot,mid,sent})}
    })().catch(()=>{})
    continue
   }
   const media=item.media&&(m.message?.audioMessage||m.message?.imageMessage)
   if(m.key.fromMe||!m.key.id||!/^\d+@(s\.whatsapp\.net|lid)$/.test(jid)||(!body?.trim()&&!media)||!(Number(m.messageTimestamp)>=since)||Date.now()/1000-Number(m.messageTimestamp)>120)continue
   const thread=digest(slot+'|'+jid),mid=digest(thread+'|'+m.key.id)
   const task=(pending.get(thread)||Promise.resolve()).then(async()=>{
    if(!alive()||!item.running)return
    if(media){
     if(!item.media||!(Number(media.fileLength)>0&&Number(media.fileLength)<=1048576))return
     const stream=await downloadMediaMessage(m,'stream',{})
     const parts=[];let size=0
     for await(const part of stream){
      size+=part.length
      if(size>1048576)return
      parts.push(part)
     }
     await call('media',{slot,thread,mid,kind:m.message.audioMessage?'audio':'image',data:Buffer.concat(parts).toString('base64')})
     return
    }
    const {reply,photo}=await call('reply',{slot,thread,mid,text:mask(body),preflight:true})
    if(!reply)return
    let image
    if(typeof photo==='string'&&/^[a-f0-9]{64}$/.test(photo)){
     try{
      const r=await fetch('https://innovative-ai-converse.pages.dev/api/product/'+photo,{redirect:'error',signal:AbortSignal.timeout(6000)})
      if(r.ok&&r.headers.get('content-type')==='image/jpeg'){
       const bytes=Buffer.from(await r.arrayBuffer())
       if(bytes.length<=225000&&bytes[0]===255&&bytes[1]===216)image=bytes
      }
     }catch{}
    }
    if(!(await call('authorize',{slot,mid})).allowed)return
    let sent=false
    try{if(alive()&&item.running){await sock.sendMessage(jid,image?{image,caption:reply}:{text:reply,linkPreview:null});sent=true}}
    finally{await call('receipt',{slot,mid,sent})}
   }).catch(()=>{}).finally(()=>{if(pending.get(thread)===task)pending.delete(thread)})
   pending.set(thread,task)
  }
 })
}
async function publish(slot,item){
 if(item.publishing)return
 item.publishing=true
 try{
  if(item.connected){
   const {accepted}=await call('state',{slot,state:'connected',device:item.device})
   item.accepted=accepted
   if(accepted)console.info('WhatsApp connected and acknowledged')
   if(!accepted){item.sock.end();await lost(slot)}
  }else if(item.code){
   await call('state',{slot,state:'code',code:item.code})
   item.last=Date.now()
  }else if(item.image){
   await call('state',{slot,state:'scan',image:item.image})
   item.last=Date.now()
  }
 }catch{console.warn('Pairing status upload failed')}finally{item.publishing=false}
}
async function poll(){
 let delay=4500
 try{
  const response=await call('poll',{groupMentions:true})
  const slots=response.slots.filter(row=>!remote||row.slot===process.env.IAS_SLOT)
  const wanted=new Set(slots.map(r=>r.slot))
  for(const [slot,item] of sessions)if(!wanted.has(slot)){
   sessions.delete(slot)
   try{if(!remote&&item.connected)await Promise.race([item.sock.logout(),new Promise(r=>setTimeout(r,2500))])}catch{}
   item.sock?.end()
  }
  // Keep saved credentials intact across temporary host or subscription interruptions.
  for(const row of slots){
   const item=sessions.get(row.slot)
   if(!row.device)delay=2300
   if(item&&item.gen!==row.gen){
    sessions.delete(row.slot)
    item.sock?.end()
    continue
   }
   if(!item){
    if(['failed','code'].includes(row.state))continue
    try{await open(row)}catch{sessions.delete(row.slot);console.warn('Pairing socket could not open')}
   }
   else{
    item.all=!!row.all
    item.groups=new Set(row.groups||[])
    if(row.sync&&item.accepted&&row.sync!==item.sync){
     item.sync=row.sync
     item.sock.groupFetchAllParticipating().then(result=>{
      const groups=Object.values(result).filter(g=>g.id?.endsWith('@g.us')&&!g.isCommunity&&!g.isCommunityAnnounce&&!g.announce).slice(0,500).map(g=>({gid:digest(row.slot+'|group|'+g.id),title:String(g.subject||'Group').slice(0,120)}))
      return call('groupList',{slot:row.slot,sync:row.sync,groups})
     }).catch(()=>{})
    }
    item.media=row.media
    item.running=row.running
    if(item.connected&&(!item.accepted||row.state!=='connected')||item.code&&row.state==='phone'||item.image&&Date.now()-item.last>10000)publish(row.slot,item)
   }
  }
 }catch{console.warn('QR host will retry')}
 setTimeout(poll,delay)
}
net.createServer(s=>s.end()).once('error',()=>process.exit(1)).listen(13013,'127.0.0.1',poll)
