import {shop,publicShop,photo,shopReply} from '../../cloud/shop.js'
import {sheetData} from '../../cloud/growth.js'
import {website} from '../../cloud/website.js'
import {agency,agencyProfile} from '../../cloud/agency.js'
import {brand,recovery,service,maintenance} from '../../cloud/service.js'
import {signup,review,referral} from '../../cloud/trials.js'
import {manageTeam,memberAPI} from '../../cloud/team.js'
import {security,factor,record} from '../../cloud/security.js'
import {overview,providerSetup} from '../../cloud/health.js'
import {devices,activity} from '../../cloud/devices.js'
import {settings as groupSettings} from '../../cloud/groups.js'
import {publicQuote} from '../../cloud/quotation.js'
import {sales} from '../../cloud/sales.js'
import {notes,saveNotes} from '../../cloud/notes.js'
import {relay,link as qrLink,status as qrStatus} from '../../cloud/qr.js'
import {begin,connect,disconnect,profile,writeProfile,compose} from '../../cloud/assistant.js'
import {ready,webhook,checkout,verifySubscription} from '../../cloud/providers.js'
import {hash,random,pass,same,plans,sessionLimits,detail,faq} from '../../cloud/common.js'
import {ask,allow} from '../../cloud/answer.js'
const json=(v,status=200,headers={})=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}})
const bad=(error,status=400)=>json({error},status)
const valid=s=>typeof s==='string'&&s.length>=12&&s.length<=200
const month=()=>new Date(Date.now()+19800000).toISOString().slice(0,7)
const cookie=(name,v,age)=>({'Set-Cookie':name+'='+v+'; HttpOnly; Secure; Path=/; SameSite=Strict; Max-Age='+age})
export async function onRequest(ctx){
 const {request,env}=ctx,url=new URL(request.url),route=url.pathname.slice(5)
 if(route==='connect'&&request.method==='GET')return new Response(
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Link WhatsApp Business</title><link rel="stylesheet" href="/desk.css"><section id="gate"><div class="card"><h1>Link WhatsApp Business</h1><p id="status" role="status">Checking your account…</p><button id="connect" disabled>Continue with Meta</button><p><a href="/portal">Back to assistant</a></p></div></section><script src="/connect.js"></script>',
  {headers:{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store','Referrer-Policy':'strict-origin','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; script-src 'self' https://connect.facebook.net; connect-src 'self' https://*.facebook.com https://*.facebook.net; frame-src https://*.facebook.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.facebook.com https://*.fbcdn.net"}})
 if(route==='health')return json({db:!!env.DB,ai:!!env.AI})
 if(!env.DB)return bad('Service unavailable',503)
 if(['hooks/meta','hooks/razorpay'].includes(route)){
  try{return await webhook(ctx)}catch{return bad('Webhook unavailable',503)}
 }
 if(route.startsWith('product/')&&request.method==='GET'){
  const token=(request.headers.get('Cookie')||'').split('; ').find(x=>x.startsWith('__Host-client='))?.slice(14)
  const owner=token?await env.DB.prepare('SELECT account FROM sessions WHERE token=? AND expires>?').bind(await hash(token),Date.now()).first():null
  const bytes=await photo(env.DB,route.slice(8),owner?.account||null)
  return bytes?new Response(bytes,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private,no-store','Content-Security-Policy':"default-src 'none'"}}):bad('Unavailable',404)
 }
 if(route==='sheets'&&request.method==='GET'){
  const token=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  const result=token&&await sheetData(env.DB,token)
  return result?json(result):bad('Unavailable',403)
 }
 if(route==='runner'&&request.method==='POST'){
  try{
   const token=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
   if(!token||Number(request.headers.get('Content-Length'))>1450000)return bad('Forbidden',403)
   const body=await request.text()
   if(body.length>1450000)return bad('Too large',413)
   const payload=JSON.parse(body)
   const result=await relay(env,token,payload)
   if(result&&payload.action==='poll'&&ctx.waitUntil)ctx.waitUntil(maintenance(env).catch(()=>{}))
   return result?json(result):bad('Forbidden',403)
  }catch{return bad('Runner unavailable',503)}
 }
 if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||request.headers.get('X-Local')!=='1')return bad('Forbidden',403)
 if(!request.body||Number(request.headers.get('Content-Length'))>(route==='portal/sales'?1450000:route==='portal/shop'?960000:50000))return bad('Invalid payload')
 try{
  const raw=await request.text()
  if(raw.length>(route==='portal/sales'?1450000:route==='portal/shop'?950000:40000))return bad('Request too large',413)
  const d=JSON.parse(raw),db=env.DB
  if(route==='catalogue'){
   const result=await publicShop(db,d.token)
   return result?json(result):bad('Catalogue unavailable.',404)
  }
  if(route==='quotation'){
   const quote=await publicQuote(db,d)
   return quote?json(quote):bad('Unavailable',404)
  }
  const sql=(q,...args)=>db.prepare(q).bind(...args)
  const rows=async(q,...args)=>(await sql(q,...args).all()).results
  const ip=(await hash(request.headers.get('CF-Connecting-IP')||'local')).slice(0,24)
  if(route==='brand')return json(await brand(db))
  if(route==='recovery')return await recovery(db,d,ip,json,bad)
  if(route==='signup')return await signup(db,d,ip,json,bad)
  if(route==='team')return await memberAPI(db,d,request,ip,json,bad,cookie)
  if(route==='ask'){
   try{return json({reply:await ask(ctx,d,ip)})}catch{return json({reply:null})}
  }
  if(route==='enquiry'){
   if(!await allow(db,'enquiry:'+ip,5,3600000))return bad('Too many requests. Please try again later.',429)
   const name=String(d.name||'').trim(),email=String(d.email||'').trim().toLowerCase()
   if(d.consent!==true||!name||name.length>90||/^[=+@-]|[<>\r\n]/.test(name)||email.length>180||!/^\w[\w.+-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||typeof d.plan!=='string'||!Object.hasOwn(plans,d.plan))return bad('Check your business name, email, plan and consent.')
   const stamp=Date.now(),day=new Date(stamp+19800000).toISOString().slice(0,10)
   const digest=await hash(email+'|'+day+'|'+d.plan)
   const id='lead_'+[digest.slice(0,8),digest.slice(8,12),digest.slice(12,16),digest.slice(16,20),digest.slice(20,32)].join('-')
   const record={name,email,plan:d.plan,phone:'',stage:'New',next:day,updated:new Date(stamp).toISOString(),value:plans[d.plan][0],notes:'Website enquiry · '+d.plan+' · '+email+' · Contact requested. Verify ownership before activation.'}
   await sql('INSERT OR IGNORE INTO leads VALUES(?,?,?)',id,JSON.stringify(record),stamp).run()
   return json({received:true})
  }
  const guest=route.startsWith('portal/'),key=guest?'__Host-client':'__Host-owner'
  const token=(request.headers.get('Cookie')||'').split('; ').find(x=>x.startsWith(key+'='))?.split('=')[1]
  const sid=token?await hash(token):''
  const auth=sid?await sql("SELECT s.account FROM sessions s JOIN accounts a ON a.id=s.account WHERE s.token=? AND s.expires>? AND (s.account='admin' OR (SELECT count(*) FROM sessions n WHERE n.account=s.account AND (n.expires>s.expires OR (n.expires=s.expires AND n.token>s.token))) < CASE a.plan WHEN 'Growth' THEN ? WHEN 'Business' THEN ? ELSE ? END)",sid,Date.now(),sessionLimits.Growth,sessionLimits.Business,sessionLimits.Starter).first():null
  const id=auth?.account
  const logged=!!id&&(guest?id!=='admin':id==='admin')
  if(route==='auth')return json({logged,setup:false})
  if(route==='logout'||route==='portal/logout'){
   if(logged)await sql('DELETE FROM sessions WHERE token=?',sid).run()
   return json({},200,cookie(key,'',0))
  }
  const withUsage="SELECT a.*,s.pay,s.paidUntil,s.link, (SELECT count(*) FROM messages WHERE account=a.id AND period=? AND state IN ('sent','pending')) AS used FROM accounts a LEFT JOIN subscriptions s ON s.client=a.id "
  const portal=async account=>{
   const c=await sql(withUsage+'WHERE a.id=? AND a.id!=?',month(),account,'admin').first()
   if(!c)return null
   const visible=detail(c)
   visible.trial=!!await sql('SELECT 1 FROM trial_requests WHERE id=? AND ends=? AND started IS NOT NULL',account,c.renew).first()&&!c.pay&&c.plan==='Starter'
   await agencyProfile(db,visible)
   visible.sessions=(await sql('SELECT count(*) n FROM sessions WHERE account=? AND expires>?',account,Date.now()).first()).n
   visible.assistant=await profile(env,visible,sid)
   delete visible.faq;delete visible.phone
   return {client:visible,events:await rows('SELECT at,state,question,answer FROM messages WHERE account=? ORDER BY at DESC LIMIT 50',account)}
  }
  if(route==='login'||route==='portal/login'){
   if(!await allow(db,'login:'+ip,8,60000))return bad('Too many attempts. Wait one minute.',429)
   const c=guest?await sql("SELECT id,hash FROM accounts WHERE email=? AND id!='admin'",String(d.email||'').trim().toLowerCase()).first():await sql('SELECT id,hash FROM accounts WHERE id=?','admin').first()
   const test=await pass(String(d.password||'').slice(0,200),c?.hash.split(':')[0]||random())
   if(!c||!same(c.hash,test)||!valid(d.password))return bad('Check your sign-in details.',401)
   const t=random(),age=28800
   const now=Date.now()
   await db.batch([sql('DELETE FROM sessions WHERE expires<=?',now),sql('DELETE FROM counters WHERE expiry<?',now)])
   if(guest){
    if(logged&&id===c.id)return json(await portal(c.id))
    const capacity=await sql('SELECT plan,(SELECT count(*) FROM sessions WHERE account=? AND expires>?) AS used FROM accounts WHERE id=?',c.id,now,c.id).first()
    if(capacity.used>=(sessionLimits[capacity.plan]||1))return bad('Login limit reached. Sign out on another browser or ask your admin to reset sessions. Sessions expire after 8 hours.',409)
    const check=await factor(env,c.id,d.code)
    if(!check.ok)return bad('Enter a fresh authenticator code or your unused recovery code. After repeated attempts, wait five minutes.',401)
    // One conditional write keeps concurrent login requests within the plan.
    const inserted=await sql("INSERT INTO sessions(token,account,expires) SELECT ?,id,? FROM accounts WHERE id=? AND hash=? AND coalesce((SELECT secret FROM login_factors WHERE account=accounts.id),'')=? AND (SELECT count(*) FROM sessions WHERE account=? AND expires>?) < CASE plan WHEN 'Growth' THEN ? WHEN 'Business' THEN ? ELSE ? END RETURNING account",await hash(t),now+age*1000,c.id,c.hash,check.version,c.id,now,sessionLimits.Growth,sessionLimits.Business,sessionLimits.Starter).first()
    if(!inserted)return bad('Login limit reached. Sign out on another browser or ask your admin to reset sessions. Sessions expire after 8 hours.',409)
    await record(env,c.id,request,check.recovery?'Recovery code used':'Signed in').catch(()=>{})
    await activity(db,await hash(t),request).catch(()=>{})
    if(logged)await sql('DELETE FROM sessions WHERE account=? AND token=?',id,sid).run()
   }else await sql('INSERT INTO sessions VALUES(?,?,?)',await hash(t),c.id,now+age*1000).run()
   return json(guest?await portal(c.id):{logged:true},200,cookie(key,t,age))
  }
  if(!logged)return bad('Please sign in.',401)
  if(route==='portal/agency'||route==='agency')return await agency(db,id,d,json,bad)
  if(route==='portal/service'||route==='service')return await service(env,id,d,json,bad)
  if(guest)await activity(db,sid,request).catch(()=>{})
  if(route==='portal/devices'||route==='clients/devices'){
   const account=guest?id:d.id
   if(typeof account!=='string'||!account||account==='admin')return bad('Select a client.')
   const result=await devices(db,account,sid,d)
   return result?json(result):bad('Session unavailable. Refresh the list.',409)
  }
  if(guest){
   if(route==='portal/logout-others'){
    await sql('DELETE FROM sessions WHERE account=? AND token<>?',id,sid).run()
    return json({ok:true})
   }
   if(route==='portal/referral')return json(await referral(db,id))
   if(route==='portal/me')return json(await portal(id))
   const c=await sql(withUsage+'WHERE a.id=?',month(),id).first()
   if(!c)return bad('Please sign in.',401)
   const client=detail(c)
   if(route==='portal/shop')return await shop(db,client,d,json,bad)
   if(route==='portal/website'){
    try{return json(await website(env,client,d))}catch(err){if(err.public)return bad(err.message);throw err}
   }
   if(route==='portal/team'){
    const result=await manageTeam(db,client,d)
    return result?json(result):bad('Check available seats, active plan and member details.')
   }
   if(route==='portal/security'){
    const r=await security(env,id,sid,d,request)
    return r?json(r):bad('Check your password and current code. Setup expires after ten minutes.')
   }
   if(route==='portal/health'){
    const h=(await overview(env,id))(client)
    const other=await sql('SELECT s.expires AS until,a.device FROM sessions s LEFT JOIN session_activity a ON a.token=s.token WHERE s.account=? AND s.token<>? AND s.expires>? ORDER BY s.expires DESC LIMIT 1',id,sid,Date.now()).first()
    return json({...h,other:other||null})
   }
   if(route==='portal/groups'){
    const result=await groupSettings(env,client,d)
    return result?json(result):bad('Refresh the group list and check your settings.')
   }
   if(route==='portal/sales'){
    try{return json(await sales(env,client,d))}catch(err){if(err.public)return bad(err.message);throw err}
   }
   const a=await profile(env,client,sid)
   if(route==='portal/qr'){
    if(!['start','phone','status','remove'].includes(d.action))return bad('Invalid request')
    const starting=['start','phone'].includes(d.action)
    if(starting&&!a.qrTest)return bad('Use the official WhatsApp Business connection.',403)
    if(d.action==='phone'){
     if(typeof d.number!=='string'||!/^[1-9]\d{7,14}$/.test(d.number))return bad('Enter the full WhatsApp number with country code.')
     if(!await allow(db,'pair:'+await hash(d.number),3,600000))return bad('Wait ten minutes before requesting another code.')
    }
    if(starting&&client.phone)return bad('Meta ID assigned. Ask the administrator to select WhatsApp Web in the client settings before using QR.',409)
    if(starting&&!await allow(db,'link:'+id,6,60000))return bad('Wait one minute and retry.',429)
    const result=await qrLink(env,client,sid,d.action,d.number)
    return result?json(result):bad('Check plan access and WhatsApp host status.')
   }
   if(route==='portal/link/start'){
    if(!client.active)return bad('An active plan is required.',403)
    if(a.linked||a.qr.state!=='idle')return bad('Already connected.')
    const config=await begin(env,id,sid)
    return config?json(config):bad('WhatsApp Business connection needs administrator setup.',503)
   }
   if(route==='portal/link/finish'){
    if(a.qr.state!=='idle'||!await connect(env,id,sid,d))return bad('Could not verify the business number. Restart linking.')
    return json(await portal(id))
   }
   if(route==='portal/link/remove'){
    await disconnect(env,id)
    return json(await portal(id))
   }
   if(route==='portal/knowledge'){
    if(d.action==='read')return json(await notes(db,id))
    if(d.action!=='save'||typeof d.body!=='string'||d.body.length>12000||!Number.isSafeInteger(d.version)||d.version<0)return bad('Check your text and keep it under 12,000 characters.')
    const result=await saveNotes(db,id,d.body.trim(),d.version)
    return result?json(result):bad('Saved details changed in another tab. Copy your edits and reload first.',409)
   }
   const prompt=String(d.persona??a.persona).trim()
   if(prompt.length>1400)return bad('Use at most 1,400 characters.')
   if(route==='portal/preview'){
    const text=String(d.text||'').trim().slice(0,750)
    if(!text)return bad('Enter a sample message.')
    if(typeof d.notes==='string'){
     if(d.notes.length>12000)return bad('Shorten the knowledge draft first.')
     c.previewNotes=d.notes
    }
    const product=await shopReply(db,id,text)
     if(product)return json({answer:product.reply,photo:product.photo,catalogue:true})
     return json(await compose(env,c,prompt,text,true))
   }
   if(route==='portal/assistant'){
    if(d.action==='pause')await writeProfile(env,id,a.persona,false)
    else{
     if(!['save','start'].includes(d.action)||!prompt)return bad('Describe your reply style first.')
     if(d.action==='start'&&(!client.active||!a.linked||client.used>=client.limit))return bad('An active plan, linked number and available replies are required.')
     await writeProfile(env,id,prompt,d.action==='start'||a.running)
    }
    return json(await portal(id))
   }
   return bad('Unknown action',404)
  }
  if(route==='password'){
   if(!valid(d.password))return bad('Use 12–200 characters.')
   const c=await sql('SELECT hash FROM accounts WHERE id=?',id).first()
   if(!same(c.hash,await pass(String(d.current||'').slice(0,200),c.hash.split(':')[0])))return bad('Current password is incorrect.')
   await db.batch([sql('UPDATE accounts SET hash=? WHERE id=?',await pass(d.password),id),sql('DELETE FROM sessions WHERE account=?',id)])
   return json({},200,cookie(key,'',0))
  }
  if(route==='status')return json({ai:!!env.AI,meta:ready(env).meta})
  if(route==='desk'){
   const records=Object.fromEntries((await rows('SELECT id,record FROM leads ORDER BY updated DESC LIMIT ?',1000)).map(x=>[x.id,JSON.parse(x.record)]))
   const msgs=await rows('SELECT thread,at,question,answer,state,ms FROM messages ORDER BY at DESC LIMIT ?',1000)
   const inbox=new Map()
   for(const m of msgs){
    if(!inbox.has(m.thread))inbox.set(m.thread,{id:m.thread,last:m.at,history:[]})
    const h=inbox.get(m.thread).history
    if(h.length<20)h.unshift({role:'user',content:m.question},{role:'assistant',content:m.answer||'['+m.state+']'})
   }
   return json({records,inbox:[...inbox.values()],calls:msgs.map(m=>({at:new Date(m.at).toISOString(),ms:m.ms,ok:m.state==='sent'}))})
  }
  if(route==='lead'){
   const k=d.id||'lead_'+crypto.randomUUID()
   if(!/^(lead_[0-9a-f-]{36}|wa_[a-f0-9]{64})$/.test(k))return bad('Invalid lead')
   const prev=await sql('SELECT record FROM leads WHERE id=?',k).first()
   const v={...JSON.parse(prev?.record||'{}'),updated:new Date().toISOString()}
   if(typeof d.paused==='boolean')v.paused=d.paused
   if(d.stage){
    if(!['New','Qualified','Proposal','Won','Lost'].includes(d.stage)||!String(d.name||'').trim()||!Number.isFinite(+d.value)||+d.value<0||+d.value>1e10)return bad('Check lead details')
    for(const [a,len] of Object.entries({name:100,phone:32,notes:1500,next:10,stage:20}))v[a]=String(d[a]||'').trim().slice(0,len)
    v.value=Number(d.value)
   }
   await sql('INSERT OR REPLACE INTO leads VALUES(?,?,?)',k,JSON.stringify(v),Date.now()).run()
   return json({id:k,entry:v})
  }
  if(route==='clients/reset-sessions'){
   if(typeof d.id!=='string'||!d.id||d.id==='admin'||d.confirm!==true)return bad('Select a client first.')
   await sql('DELETE FROM sessions WHERE account=?',d.id).run()
   return json({ok:true})
  }
  if(route==='clients/trial'&&id==='admin')return await review(db,d,json,bad)
  if(route==='clients/list'){
   const pending=await rows('SELECT t.id,t.name,t.email,t.expires,a.name AS source FROM trial_requests t LEFT JOIN accounts a ON a.id=t.referrer WHERE t.started IS NULL ORDER BY t.requested LIMIT 100')
   const term=typeof d.search==='string'?d.search.trim().slice(0,180):''
   const filter="a.id!='admin' AND (?='' OR instr(lower(a.name||' '||a.email),lower(?))>0)"
   const total=(await sql('SELECT count(*) AS n FROM accounts a WHERE '+filter,term,term).first()).n
   const size=100,page=Math.min(Math.max(0,Math.ceil(total/size)-1),Number.isSafeInteger(d.page)?Math.max(0,d.page):0)
   const clients=(await rows("SELECT a.*,s.pay,s.paidUntil,s.link,t.ends,g.enabled agency_on,m.price,m.plan agreed,q.state,b.running,(SELECT count(*) FROM sessions WHERE account=a.id AND expires>?) AS browsers,(SELECT count(*) FROM messages WHERE account=a.id AND period=? AND state IN ('sent','pending')) AS used FROM accounts a LEFT JOIN subscriptions s ON s.client=a.id LEFT JOIN trial_requests t ON t.id=a.id AND t.started IS NOT NULL LEFT JOIN agency_clients m ON m.client=a.id LEFT JOIN agencies g ON g.owner=m.owner LEFT JOIN qr_links q ON q.account=a.id LEFT JOIN assistants b ON b.account=a.id WHERE "+filter+" ORDER BY a.created DESC,a.id LIMIT ? OFFSET ?",Date.now(),month(),term,term,size,page*size)).map(x=>({...detail(x),agency:!!x.agency_on,...(x.agency_on&&!x.pay&&x.plan===x.agreed?{monthly:x.price}:{}),trial:!x.pay&&x.plan==='Starter'&&x.ends===x.renew,sessions:x.browsers,state:x.state,running:x.running}))
   const monitor=await overview(env,null,clients.map(c=>c.id))
   const online=(await qrStatus(env,'admin',sid)).online
   for(const c of clients){
    c.health=monitor(c)
    if(c.state)c.qr=!online?'Offline':c.state==='connected'?(c.running?'Enabled':'Linked'):c.state
   }
   return json({clients,pending,page,size,total,ready:{...ready(env),...providerSetup(env),online}})
  }
  if(route==='clients/verify'){
   if(id!=='admin'||typeof d.id!=='string'||!d.id||d.id.length>100)return bad('Select a client.')
   if(!await allow(db,'verify-sub:'+d.id,3,60000))return bad('Wait one minute before checking again.',429)
   return await verifySubscription(env,d.id)?json({verified:true}):bad('Check provider configuration and subscription ID.')
  }
  if(route==='clients/checkout'){
   if(await sql('SELECT 1 FROM agency_clients WHERE client=?',d.id).first())return bad('Agency clients require manual billing.')
   return await checkout(env,d.id)?json({created:true}):bad('Check plan, provider keys and subscription status before retrying.')
  }
  if(route==='clients/save'){
   const old=d.id?await sql("SELECT * FROM accounts WHERE id=? AND id!='admin'",d.id).first():null
   if(d.id&&!old)return bad('Invalid account.')
   if(old&&old.plan!==d.plan&&await sql('SELECT client FROM subscriptions WHERE client=?',old.id).first())return bad('A subscription already exists.')
   const k=old?.id||crypto.randomUUID(),email=String(d.email||'').trim().toLowerCase(),name=String(d.name||'').trim().slice(0,100),phone=String(d.phone||'').trim()||null
   const sameDate=old?.renew&&new Date(old.renew+19800000).toISOString().slice(0,10)===d.until
   const renew=sameDate?old.renew:Date.parse(d.until+'T23:59:59+05:30'),kb=String(d.faq||'').trim()
   if(!Object.hasOwn(plans,d.plan)||!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>200||!renew||phone&&!/^\d{5,30}$/.test(phone))return bad('Check company, plan, email and date.')
   if(kb.length>20000||kb.split('\n').some(x=>x.trim()&&!/^[^|]+\|.+/.test(x)))return bad('Use keywords | reply on each line.')
   if((!old||d.password)&&!valid(d.password))return bad('Use a password of 12–200 characters.')
   if(await sql('SELECT id FROM accounts WHERE (email=? OR phone=?) AND id<>?',email,phone,k).first())return bad('Email or number ID already in use.')
   if(old&&phone&&await sql('SELECT account FROM qr_links WHERE account=?',k).first())return bad('Disconnect QR first.')
   if(old&&old.phone!==phone&&await sql('SELECT account FROM connections WHERE account=?',k).first())return bad('Disconnect this number in the client portal first.')
   const digest=d.password?await pass(d.password):old.hash
   const mutations=[sql('INSERT INTO accounts(id,email,name,hash,plan,phone,faq,enabled,renew,created) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name,hash=excluded.hash,plan=excluded.plan,phone=excluded.phone,faq=excluded.faq,enabled=excluded.enabled,renew=excluded.renew',k,email,name,digest,d.plan,phone,kb,d.enabled===true?1:0,renew,old?.created||Date.now())]
   if(old&&(!d.enabled||old.phone!==phone))mutations.push(sql('UPDATE assistants SET running=0,revision=revision+1 WHERE account=?',k))
   if(old&&(d.password||email!==old.email||old.plan!==d.plan))mutations.push(sql('DELETE FROM sessions WHERE account=?',k))
   await db.batch(mutations)
   return json({id:k})
  }
  return bad('Unknown action',404)
 }catch{return bad('Could not complete the request.',503)}
}
