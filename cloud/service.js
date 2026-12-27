import {hash,pass,random,plans,detail} from './common.js'
import {allow} from './answer.js'
import {verifySubscription,ready} from './providers.js'
const day=86400000
const q=(db,s,...args)=>db.prepare(s).bind(...args)
const rows=async(...args)=>(await q(...args).all()).results
const text=(s,n)=>typeof s==='string'&&s.trim().length<=n?s.trim():''
export const brand=async db=>await q(db,'SELECT name,initials,tone FROM service_brand WHERE id=1').first()||{name:'Innovative AI',initials:'IA',tone:'jade'}
const mailReady=e=>!!(e.SERVICE_MAIL==='on'&&e.RESEND_API_KEY&&e.SERVICE_FROM&&/^https:\/\/[a-z0-9.-]+$/.test(e.SERVICE_ORIGIN))
export async function recovery(db,d,ip,json,bad){
 if(!await allow(db,'recover:'+ip,8,3600000))return bad('Try again later.',429)
 const now=Date.now()
 if(d.action==='request'){
  const email=text(d.email,180).toLowerCase()
  if(!email.includes('@'))return bad('Enter a business email.')
  await q(db,"INSERT INTO recovery_requests(account,requested) SELECT id,? FROM accounts WHERE email=? AND id!='admin' ON CONFLICT(account) DO UPDATE SET requested=excluded.requested,digest=NULL,expires=NULL WHERE requested<? AND coalesce(expires,0)<?",now,email,now-900000,now).run()
  return json({ok:true})
 }
 if(d.action!=='reset'||typeof d.token!=='string'||!/^[a-f0-9]{64}$/.test(d.token)||typeof d.password!=='string'||d.password.length<12||d.password.length>200)return bad('Check your link and password.')
 const result=await q(db,"UPDATE accounts SET hash=? WHERE id!='admin' AND id=(SELECT account FROM recovery_requests WHERE digest=? AND expires>?) RETURNING id",await pass(d.password),await hash(d.token),Date.now()).first()
 return result?json({ok:true}):bad('Link invalid or expired. Request another link.',409)
}
async function issue(db,account,automatic=false){
 const token=random(),now=Date.now()
 const r=await q(db,"UPDATE recovery_requests SET digest=?,expires=? WHERE account=? AND account!='admin' AND requested>? "+(automatic?' AND digest IS NULL':'')+" RETURNING account,(SELECT email FROM accounts WHERE id=recovery_requests.account) AS email",await hash(token),now+900000,account,now-day).first()
 return r?{token,email:r.email}:null
}
export async function service(env,user,d,json,bad){
 const db=env.DB,admin=user==='admin',now=Date.now(),id=text(d.id,64),body=text(d.body,2000)
 const run=(s,...a)=>q(db,s,...a)
 if(d.action==='list'){
  const cases=await rows(db,"SELECT c.*,a.name FROM service_cases c JOIN accounts a ON a.id=c.account WHERE ?=1 OR c.account=? ORDER BY c.state='Closed' ASC,c.updated DESC LIMIT 100",+admin,user)
  const result={cases,brand:await brand(db)}
  if(!admin)return json(result)
  const accounts=await rows(db,"SELECT a.id,a.name,a.email,a.plan,a.enabled,a.renew,s.pay,s.paidUntil,t.ends,m.price,m.plan agreed,g.enabled agency_on FROM accounts a LEFT JOIN agency_clients m ON m.client=a.id LEFT JOIN agencies g ON g.owner=m.owner LEFT JOIN subscriptions s ON s.client=a.id LEFT JOIN trial_requests t ON t.id=a.id WHERE a.id!='admin' ORDER BY a.name")
  const active=accounts.filter(c=>plans[c.plan]&&detail(c).active)
  const trial=c=>!c.pay&&c.plan==='Starter'&&c.ends===c.renew
  const totals=await run('SELECT coalesce(sum(paise),0) total,coalesce(sum(CASE WHEN at>=? THEN paise ELSE 0 END),0) recent FROM service_cash WHERE voided IS NULL',now-30*day).first()
  return json({...result,accounts,totals,monthly:active.filter(c=>!trial(c)).reduce((n,c)=>n+(c.agency_on&&!c.pay&&c.agreed===c.plan?c.price:plans[c.plan][0]),0),trials:active.filter(trial).length,
   expiring:active.filter(c=>(c.pay?c.paidUntil:c.renew)<=now+3*day).map(c=>({name:c.name,end:c.pay?c.paidUntil:c.renew,trial:trial(c)})),
   receipts:await rows(db,'SELECT r.*,a.name FROM service_cash r JOIN accounts a ON a.id=r.account ORDER BY r.at DESC LIMIT 30'),
   requests:await rows(db,'SELECT r.account,r.requested,r.expires,a.email FROM recovery_requests r JOIN accounts a ON a.id=r.account WHERE requested>? ORDER BY requested DESC LIMIT 100',now-day),
   mail:mailReady(env),billing:ready(env).billing,mode:ready(env).mode,activity:await rows(db,'SELECT kind,state,at FROM service_mail ORDER BY at DESC LIMIT 10')})
 }
 if(d.action==='new'&&!admin){
  const subject=text(d.subject,100)
  if(!subject||!body)return bad('Enter a subject and message.')
  if(!await allow(db,'support:'+user,10,3600000))return bad('Ticket limit reached. Try again later.',429)
  const key=crypto.randomUUID()
  await db.batch([run("INSERT INTO service_cases VALUES(?,?,?,'Open',?)",key,user,subject,now),run('INSERT INTO service_posts(case_id,staff,body,at) VALUES(?,0,?,?)',key,body,now)])
  return json({id:key})
 }
 if(['thread','reply','close','reopen'].includes(d.action)){
  const item=await run('SELECT * FROM service_cases WHERE id=? AND (account=? OR ?=1)',id,user,+admin).first()
  if(!item)return bad('Ticket unavailable.',404)
  if(d.action==='thread')return json({item,posts:await rows(db,'SELECT staff,body,at FROM service_posts WHERE case_id=? ORDER BY id DESC LIMIT 100',id)})
  if(d.action==='reply'){
   if(item.state==='Closed'||!body)return bad('Reopen the ticket and enter a message.')
   if(!await allow(db,'post:'+user,60,60000))return bad('Try again shortly.',429)
   await db.batch([run('INSERT INTO service_posts(case_id,staff,body,at) VALUES(?,?,?,?)',id,+admin,body,now),run('UPDATE service_cases SET state=?,updated=? WHERE id=?',admin?'Answered':'Open',now,id)])
  }else await run('UPDATE service_cases SET state=?,updated=? WHERE id=?',d.action==='close'?'Closed':'Open',now,id).run()
  return json({ok:true})
 }
 if(!admin)return bad('Forbidden',403)
 if(d.action==='brand'){
  const name=text(d.name,40),initials=text(d.initials,3).toUpperCase()
  if(!name||!(/^[A-Z0-9]{1,3}$/).test(initials)||!['jade','blue','plum'].includes(d.tone))return bad('Enter a name and 1–3 letters or digits.')
  await run('INSERT OR REPLACE INTO service_brand VALUES(1,?,?,?)',name,initials,d.tone).run()
 }else if(d.action==='issue'&&d.verified===true){
  const result=await issue(db,id)
  return result?json(result):bad('Request expired.')
 }else if(d.action==='dismiss'){
  await run('DELETE FROM recovery_requests WHERE account=?',id).run()
 }else if(d.action==='record'){
  const ref=text(d.reference,60).toUpperCase()
  if(!/^[A-Z0-9_-]{4,60}$/.test(ref)||!Number.isSafeInteger(d.paise)||d.paise<1||d.paise>1e10)return bad('Check the payment reference and amount.')
  const entry=await run("INSERT OR IGNORE INTO service_cash(reference,account,paise,at) SELECT ?,id,?,? FROM accounts WHERE id=? AND id!='admin' RETURNING reference",ref,d.paise,now,id).first()
  if(!entry)return bad('Duplicate reference or invalid client.',409)
 }else if(d.action==='void'){
  await run('UPDATE service_cash SET voided=? WHERE reference=? AND voided IS NULL',now,id).run()
 }else return bad('Unknown action.')
 return json({ok:true})
}

export async function maintenance(env){
 const db=env.DB,now=Date.now(),mail=mailReady(env),billing=ready(env).billing
 if(!mail&&!billing)return
 const lock=await q(db,'INSERT INTO service_clock VALUES(1,?) ON CONFLICT(id) DO UPDATE SET at=excluded.at WHERE at<? RETURNING at',now,now-60000).first()
 if(!lock)return
 if(billing){
  const subscriptions=await rows(db,"SELECT client FROM subscriptions WHERE subscription IS NOT NULL AND pay NOT IN ('expired','completed','cancelled') AND updated<? ORDER BY updated LIMIT 10",now-6*3600000)
  for(const s of subscriptions)if(await allow(db,'recheck:'+s.client,1,3600000)){await verifySubscription(env,s.client).catch(()=>{});break}
 }
 if(!mail)return
 const origin=env.SERVICE_ORIGIN
 const processed=new Set((await rows(db,'SELECT id FROM service_mail WHERE at>?',now-8*day)).map(x=>x.id))
 const jobs=await rows(db,"SELECT a.id,a.email,t.started,t.ends FROM accounts a JOIN trial_requests t ON t.id=a.id LEFT JOIN subscriptions s ON s.client=a.id WHERE a.enabled=1 AND a.renew=t.ends AND a.plan='Starter' AND s.client IS NULL AND t.ends>?",now)
 const queue=[]
 for(const r of jobs){
  const left=r.ends-now
  const kind=left<=day?'Final day':left<=3*day?'Trial reminder':now-r.started<day?'Welcome':null
  if(kind&&!processed.has(r.id+':'+kind))queue.push({account:r.id,id:r.id+':'+kind,kind,email:r.email,body:(kind==='Welcome'?'Your Starter trial is active. Add business knowledge and test a sample reply before connecting WhatsApp. ':'')+'Your trial ends '+new Date(r.ends).toISOString()+'. No automatic renewal. '+origin+'/portal'})
 }
 const reset=await q(db,'SELECT account,requested FROM recovery_requests WHERE digest IS NULL AND requested>? ORDER BY requested LIMIT 1',now-900000).first()
 if(reset){
  const issued=await issue(db,reset.account,true)
  if(issued)queue.unshift({account:reset.account,id:reset.account+':'+reset.requested,kind:'Password reset',email:issued.email,body:'Use this private link within 15 minutes. Ignore this email if you did not request it. '+origin+'/recover#token='+issued.token})
 }
 const label=(await brand(db)).name
 let sent=0
 for(const job of queue){
  if(sent>=4)break
  const claimed=await q(db,"INSERT OR IGNORE INTO service_mail VALUES(?,?,?,?,'Pending') RETURNING id",job.id,job.account,job.kind,now).first()
  if(!claimed)continue
  sent++
  let state='Failed'
  try{
   const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':await hash(job.id)},body:JSON.stringify({from:env.SERVICE_FROM,to:[job.email],subject:label+' · '+job.kind,text:job.body}),signal:AbortSignal.timeout(6000)})
   if(response.ok)state='Accepted'
  }catch{}
  await q(db,'UPDATE service_mail SET state=? WHERE id=?',state,job.id).run()
 }
}
