import {shopReply} from './shop.js'
import {ownerReply,safeCommand} from './growth.js'
import {reserveQuote} from './quotation.js'
import {recordAd,intent,receive,gap,stillOpen} from './sales.js'
import {reconcileQuote} from './commerce.js'
import {configured,signupReady,bearer,compose} from './assistant.js'
﻿import {same,plans,mask,faq,hex} from './common.js'
const encode=s=>new TextEncoder().encode(s)
const planKey=k=>'RZ_PLAN_'+k.toUpperCase()
export function ready(env){
 const live=env.RZ_KEY_ID?.startsWith('rzp_live_')
 return {meta:!!(configured(env)&&(env.META_ACCESS_TOKEN||signupReady(env))),
 billing:!!(env.RZ_WEBHOOK_SECRET&&env.RZ_KEY_SECRET&&(env.RZ_KEY_ID?.startsWith('rzp_test_')||live&&env.ALLOW_LIVE_BILLING==='yes')),mode:live?'live':'test',plans:Object.keys(plans).filter(p=>env[planKey(p)]),ai:!!env.AI}
}
async function sign(secret,body){
 const key=await crypto.subtle.importKey('raw',encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 return hex(await crypto.subtle.sign('HMAC',key,body))
}
const statement=(env,q,...args)=>env.DB.prepare(q).bind(...args)
async function razor(env,route,data){
 const r=await fetch('https://api.razorpay.com/v1/'+route,{method:data?'POST':'GET',headers:{authorization:'Basic '+btoa(env.RZ_KEY_ID+':'+env.RZ_KEY_SECRET),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(7500)})
 if(!r.ok)throw Error('Provider unavailable')
 return r.json()
}
export async function checkout(env,id){
 const c=await statement(env,"SELECT plan FROM accounts WHERE id=? AND id!='admin'",id).first()
 if(!c||!ready(env).billing)return false
 const plan=env[planKey(c.plan)]
 if(!/^plan_\w+$/.test(plan))return false
 const remote=await razor(env,'plans/'+plan)
 if(remote.item?.amount!==plans[c.plan][0]*100||remote.item.currency!=='INR'||remote.period!=='monthly'||remote.interval!==1)return false
 const lock=await statement(env,"INSERT OR IGNORE INTO subscriptions(client,plan,pay,updated) SELECT id,?, 'creating',? FROM accounts WHERE id=? AND plan=? RETURNING client",plan,Date.now(),id,c.plan).first()
 if(!lock)return false
 const sub=await razor(env,'subscriptions',{plan_id:plan,total_count:12,quantity:1,customer_notify:0,notes:{workspace:id}})
 if(!/^sub_\w+$/.test(sub.id)||!/^https:\/\//.test(sub.short_url))return false
 await statement(env,"UPDATE subscriptions SET subscription=?,pay='created',link=?,updated=? WHERE client=?",sub.id,sub.short_url,Date.now(),id).run()
 return true
}
export async function verifySubscription(env,client){
 if(!ready(env).billing||typeof client!=='string'||!client||client==='admin')return false
 const row=await statement(env,'SELECT subscription FROM subscriptions WHERE client=?',client).first()
 return row?.subscription?!!(await reconcile(env,row.subscription)):false
}
async function reconcile(env,id){
 if(!ready(env).billing||!/^sub_\w+$/.test(id))return
 const c=await statement(env,'SELECT * FROM subscriptions WHERE subscription=?',id).first()
 if(!c)return
 const remote=await razor(env,'subscriptions/'+id)
 if(remote.id!==id||remote.plan_id!==c.plan)throw Error('Wrong plan')
 if(!['created','authenticated','active','pending','halted','paused','cancelled','completed','expired'].includes(remote.status)||!Number.isSafeInteger(remote.paid_count)||remote.paid_count<0)throw Error('Invalid subscription')
 if(remote.current_end!=null&&(!Number.isSafeInteger(remote.current_end*1000)||!Number.isInteger(remote.current_end)||remote.current_end<=0))throw Error('Invalid period')
 const end=remote.paid_count>0&&remote.current_end&&remote.status==='active'?remote.current_end*1000:c.paidUntil
 const saved=await statement(env,'UPDATE subscriptions SET pay=?,paidUntil=?,updated=? WHERE subscription=? AND updated=? RETURNING client',remote.status,end,Math.max(Date.now(),c.updated+1),id,c.updated).first()
 if(!saved)throw Error('Concurrent subscription update')
 return true
}
async function incoming(env,phone,m){
 if(!ready(env).meta||m.type!=='text'||!m.text?.body||!m.id||!/^\d{6,18}$/.test(m.from)||!/^\d+$/.test(phone))return
 const now=Date.now(),age=now-Number(m.timestamp)*1000
 if(!Number.isFinite(age)||age< -60000)return
 const signal=intent(m.text.body)
 if(signal==='Opted out'||signal==='Human requested'){
  const owner=await statement(env,"SELECT id FROM accounts WHERE phone=? AND id!='admin'",String(phone)).first()
  if(!owner)return
  const thread='wa_'+await sign(env.META_THREAD_KEY,encode(owner.id+'|'+m.from))
  const inserted=await statement(env,"INSERT OR IGNORE INTO messages VALUES(?,?,?,?,?,?,'','paused',0) RETURNING id",owner.id+':'+m.id,owner.id,thread,now,new Date(now+19800000).toISOString().slice(0,7),mask(safeCommand(m.text.body))).first()
  if(inserted||signal==='Opted out')await receive(env.DB,owner.id,thread,mask(safeCommand(m.text.body)),now)
  return
 }
 if(age>23.9*3600000)return
 const c=await statement(env,"SELECT a.id,a.name,a.plan,a.faq,b.persona,b.revision,x.secret FROM accounts a JOIN assistants b ON b.account=a.id AND b.running=1 LEFT JOIN connections x ON x.account=a.id WHERE a.enabled=1 AND a.phone=? AND a.id!='admin' AND (x.phone IS NULL OR x.phone=a.phone)",String(phone)).first()
 if(!c)return
 const access=await bearer(env,c)
 if(!access)return
 const thread='wa_'+await sign(env.META_THREAD_KEY,encode(c.id+'|'+m.from))
 const period=new Date(now+19800000).toISOString().slice(0,7)
 const mid=c.id+':'+m.id
 const reserved=await statement(env,`INSERT OR IGNORE INTO messages (id,account,thread,at,period,question,answer,state)
 SELECT ?,a.id,?,?,?,?,'','pending' FROM accounts a LEFT JOIN subscriptions s ON s.client=a.id
 WHERE a.id=? AND a.phone=? AND a.enabled=1 AND a.plan=? AND coalesce(s.paidUntil,a.renew)>?
 AND coalesce(s.pay,'manual') NOT IN ('paused','halted','cancelled','expired')
 AND NOT EXISTS(SELECT 1 FROM leads WHERE id=? AND json_extract(record,'$.paused')=1)
 AND (SELECT count(*) FROM messages WHERE account=a.id AND period=? AND state IN ('sent','pending'))<? RETURNING id`,
 mid,thread,now,period,mask(safeCommand(m.text.body)),c.id,String(phone),c.plan,now,thread,period,plans[c.plan][1]).first()
 if(!reserved)return
 let reply='',delivery,command
 let state='unknown'
 try{
  const contact=await receive(env.DB,c.id,thread,mask(safeCommand(m.text.body)),now)
  if(!contact.optout)await recordAd(env.DB,c.id,thread,m.referral).catch(()=>console.warn("Ad attribution unavailable"))
  if(contact.paused||contact.optout){state='paused';return}
  c.buyerContext=contact.memory
  const history=(await statement(env,"SELECT question,answer FROM messages WHERE account=? AND thread=? AND state='sent' AND at>? ORDER BY at DESC LIMIT 6",c.id,thread,now-86400000).all()).results.reverse().flatMap(row=>[{role:'user',content:row.question.slice(0,250)},{role:'assistant',content:row.answer.slice(0,250)}])
  delivery=await reserveQuote(env.DB,c.id,thread,m.text.body,Number(m.timestamp)*1000,mid)
  command=await ownerReply(env.DB,c.id,thread,m.text.body)
  const product=command||delivery?null:await shopReply(env.DB,c.id,m.text.body,history)
  reply=command||product?.reply|| (delivery?'Your quotation from '+c.name+' · View, respond or save as PDF. Keep this link private. https://innovative-ai-converse.pages.dev/quotation#'+delivery.token:(await compose(env,c,c.persona,m.text.body,false,history)).answer.slice(0,1500))
  const allowed=await statement(env,"SELECT a.id FROM accounts a JOIN assistants b ON b.account=a.id LEFT JOIN subscriptions s ON s.client=a.id WHERE a.id=? AND a.phone=? AND a.enabled=1 AND b.running=1 AND b.revision=? AND coalesce(s.paidUntil,a.renew)>? AND coalesce(s.pay,'manual') NOT IN ('paused','halted','cancelled','expired') AND NOT EXISTS(SELECT 1 FROM leads WHERE id=? AND json_extract(record,'$.paused')=1)",c.id,String(phone),c.revision,Date.now(),thread).first()
  if(!delivery)await gap(env.DB,c.id,mask(safeCommand(m.text.body)),reply)
  if(Date.now()-Number(m.timestamp)*1000>=86400000||!allowed||!await stillOpen(env.DB,c.id,thread,contact.revision)){state='paused';return}
  const r=await fetch('https://graph.facebook.com/'+env.META_GRAPH_VERSION+'/'+phone+'/messages',{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:m.from,...(product?.photo?{type:'image',image:{link:'https://innovative-ai-converse.pages.dev/api/product/'+product.photo,caption:reply}}:{type:'text',text:{body:reply}})}),signal:AbortSignal.timeout(7500)})
  if(!r.ok){state='failed';return}
  const result=await r.json()
  if(result.messages?.[0]?.id){
   state='sent'
   await statement(env,'INSERT OR IGNORE INTO receipts VALUES(?,?,?,?)',result.messages[0].id,mid,'accepted',Date.now()).run()
  }
 }finally{
  if(delivery){
   reply='Quotation '+delivery.id.slice(0,8)
   await statement(env,'UPDATE sales_delivery SET state=? WHERE mid=?',state==='sent'?'Submitted':state,mid).run()
  }
  await statement(env,'UPDATE messages SET state=?,answer=?,ms=? WHERE id=?',state,command?'[Owner command]':mask(reply),Date.now()-now,mid).run()}
}
export async function webhook({request,env}){
 const url=new URL(request.url),meta=url.pathname==='/api/hooks/meta'
 const secret=meta?env.META_APP_SECRET:env.RZ_WEBHOOK_SECRET
 const fail=status=>new Response(null,{status})
 if(!secret)return fail(503)
 if(meta&&request.method==='GET'){
  if(url.searchParams.get('hub.mode')!=='subscribe'||!same(url.searchParams.get('hub.verify_token'),env.META_VERIFY_TOKEN))return fail(403)
  return new Response(url.searchParams.get('hub.challenge'),{headers:{'content-type':'text/plain','cache-control':'no-store'}})
 }
 if(request.method!=='POST')return fail(405)
 if(!request.body||Number(request.headers.get('content-length'))>524288)return fail(413)
 const sig=meta?request.headers.get('x-hub-signature-256')?.match(/^sha256=([0-9a-f]{64})$/)?.[1]:request.headers.get('x-razorpay-signature')
 if(!sig)return fail(403)
 const bytes=await request.arrayBuffer()
 if(bytes.byteLength>524288)return fail(413)
 if(!same(sig,await sign(secret,bytes)))return fail(403)
 const data=JSON.parse(new TextDecoder().decode(bytes))
 if(meta){
  for(const entry of data.entry||[])for(const change of entry.changes||[]){
   const v=change.value
   for(const m of v.messages||[])await incoming(env,v.metadata?.phone_number_id,m)
   for(const s of v.statuses||[])if(['sent','delivered','read','failed'].includes(s.status)){
    await statement(env,'UPDATE receipts SET delivery=?,updated=? WHERE provider_id=? AND updated<=?',s.status,Number(s.timestamp)*1000,s.id,Number(s.timestamp)*1000+999).run()
   }
  }
 }else if(data.payload?.payment_link?.entity?.id)await reconcileQuote(env,data.payload.payment_link.entity.id)
 else if(data.payload?.subscription?.entity?.id)await reconcile(env,data.payload.subscription.entity.id)
 return new Response('OK')
}
