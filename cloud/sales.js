import {priorities,handoffs,voiceDraft} from './priority.js'
import {growth,negotiate,dueBalances} from './growth.js'
import {register} from './documents.js'
import {insights,reviewLead} from './insights.js'
import {profile} from './assistant.js'
import {analyse,matches} from './media.js'
import {commerce} from './commerce.js'
import {mask} from './common.js'
import {notes,saveNotes} from './notes.js'
export const sql=(db,q,...params)=>db.prepare(q).bind(...params)
export const rows=async stmt=>(await stmt.all()).results
export function requireSales(condition,msg='Check the details and try again.'){
 if(!condition)throw Object.assign(Error(msg),{public:true})
}
export function intent(text){
 if(/\b(stop|unsubscribe|opt[ -]?out|don['’]?t (message|contact|send)|do not (message|contact|send)|no more messages|message[s]? mat|mat bhej\w*|band kar\w*)\b|बंद कर|मत भेज/i.test(text))return 'Opted out'
 if(/\b(human|real person|talk to (someone|an? agent|agent)|agent se|owner se|insaan se|manager se|staff se)\b|इंसान से|मैनेजर से/i.test(text))return 'Human requested'
 if(/\b(no thanks|not interested|nahi chahiye|cancel)\b/i.test(text))return ''
 if(/\b(payment link|advance payment|pay now|payment karna|upi link)\b/i.test(text))return 'Payment'
 if(/\b(quotation|quote|proposal|estimate|costing)\b|कोटेशन/i.test(text))return 'Quote'
 if(/\b(meeting|appointment|demo|schedule|book a call|call karo)\b|मीटिंग/i.test(text))return 'Meeting'
 return ''
}
export async function receive(db,id,thread,text,now){
 const reason=intent(text),stop=+(reason==='Opted out'),manual=+(stop||reason==='Human requested')
 return sql(db,"INSERT INTO sales_contacts(account,thread,updated,last_in,latest,reason,paused,optout) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(account,thread) DO UPDATE SET last_in=excluded.last_in,updated=excluded.updated,latest=excluded.latest,follow=0,reason=CASE WHEN optout OR excluded.optout THEN 'Opted out' WHEN paused AND reason='Human requested' THEN reason WHEN excluded.reason='' THEN reason ELSE excluded.reason END,paused=max(paused,excluded.paused),optout=max(optout,excluded.optout),consent=CASE WHEN excluded.optout THEN 0 ELSE consent END,revision=revision+1 RETURNING *",id,thread,now,now,mask(text),reason,manual,stop).first()
}
export async function stillOpen(db,id,thread,rev){
 return !!await sql(db,'SELECT 1 FROM sales_contacts WHERE account=? AND thread=? AND revision=? AND paused=0 AND optout=0',id,thread,rev).first()
}
export async function gap(db,id,text,answer){
 if(!/don’t have a confirmed|exact (rate|time) .*confirm nahi|sure nahi hoon|not sure about that|needs confirmation|team se confirm karna padega|could you share more detail|i (don't|do not) (have|know)|team (will|needs to) confirm|pata nahi|jaankari nahi/i.test(answer))return
 const topic=mask(text).toLowerCase().replace(/[^\p{L}\p{M}\d ]/gu,' ').replace(/\s+/g,' ').trim().slice(0,100)
 if(topic)await sql(db,'INSERT INTO sales_gaps VALUES(?,?,?,1,?) ON CONFLICT(account,topic) DO UPDATE SET hits=hits+1,updated=excluded.updated',id,topic,mask(text),Date.now()).run()
}
export const event=(db,id,thread,kind,detail='')=>sql(db,'INSERT INTO sales_events VALUES(?,?,?,?,?)',id,thread,kind,Date.now(),detail)
export async function sales(env,c,d){
 const db=env.DB,id=c.id,t=d.thread,now=Date.now()
 const q=(s,...a)=>sql(db,s,id,...a)
 if(['sources','reviewLead','importLeads'].includes(d.action))return sources(db,q,d,now)
 if(['growth','growthSettings','reviewBalance','sheetKey','sheetOff','ownerCode','ownerOff'].includes(d.action))return growth(env,c,d)
 if(d.action==='negotiate')return negotiate(env,c,d)
 if(d.action==='priority')return priorities(db,id,now)
 if(d.action==='voiceDraft')return voiceDraft(env,c,d)
 if(d.action==='documents')return register(db,id)
 if(d.action==='pauseAll'){
  requireSales(d.confirm===true,'Confirm the pause first.')
  await db.batch([q("UPDATE assistants SET running=0,revision=revision+1,updated=unixepoch()*1000 WHERE account=?"),event(db,id,'','Paused workspace')])
  return {ok:true}
 }
 if(d.action==='safety'){
  const [a,counts,failures,queue,media]=await Promise.all([
   profile(env,c,null),
   q("SELECT count(*) AS total,count(CASE WHEN optout=1 THEN 1 END) AS stopped,count(CASE WHEN paused=1 AND optout=0 THEN 1 END) AS manual,count(CASE WHEN paused=1 AND optout=0 AND reason='Human requested' THEN 1 END) AS waiting,count(CASE WHEN follow>0 THEN 1 END) AS reminders FROM sales_contacts WHERE account=?").first(),
   q("SELECT count(*) AS issues FROM messages WHERE account=? AND at>? AND state IN ('failed','unknown')",now-86400000).first(),
   rows(q("SELECT thread,last_in FROM sales_contacts WHERE account=? AND optout=0 AND paused=1 AND reason='Human requested' ORDER BY last_in LIMIT 20")),
   q('SELECT enabled FROM sales_media WHERE account=?').first()
  ])
  const mode=a.qr.state==='blocked'?'blocked':a.qr.state!=='idle'?'unofficial':a.linked?'meta':a.canLink?'ready':'setup'
  return {mode,auto:a.running,requested:a.requested,qrTest:a.qrTest,media:a.qrTest&&!!media?.enabled,counts,queue,issues:failures.issues,checked:now,quotaReached:c.used>=c.limit}
 }
 if(d.action==='media'){
  requireSales(c.active&&d.consent===true)
  return analyse(env,id,d)
 }
 if(d.action==='enableMedia'){
  requireSales(env.QR_TEST_MODE==='yes'||!d.enabled,'Incoming QR media is disabled.')
  requireSales(typeof d.enabled==='boolean'&&(!d.enabled||c.active&&d.consent===true&&env.AI))
  await q('INSERT OR REPLACE INTO sales_media VALUES(?,?)',+d.enabled).run()
  return {ok:true}
 }
 if(d.action==='search'){
  requireSales(typeof d.text==='string'&&d.text.length<=250)
  return {items:matches(await rows(q('SELECT * FROM sales_catalog WHERE account=? AND stock>0 LIMIT 500')),d.text)}
 }
 if(d.action==='pulse'){
  const state=await sql(db,"SELECT count(*) AS chats,max(last_in) AS last,sum(CASE WHEN follow>0 AND follow<=? THEN 1 ELSE 0 END) AS due FROM sales_contacts WHERE account=?",now,id).first()
  return {...state,handoffs:await handoffs(db,id),balances:(await dueBalances(db,id,now)).length}
 }
 if(d.action==='board'){
  const since=now-86400000
  const [contacts,gaps,quotes,slots,catalog,summary,backup,totals,media]=await Promise.all([
   rows(q('SELECT * FROM sales_contacts WHERE account=? ORDER BY updated DESC LIMIT 300')),
   rows(q('SELECT * FROM sales_gaps WHERE account=? ORDER BY hits DESC LIMIT 50')),
   rows(q('SELECT q.*,d.state AS delivery,d.decision FROM sales_quotes q LEFT JOIN sales_delivery d ON d.quote=q.id WHERE q.account=? ORDER BY q.at DESC LIMIT 300')),
   rows(q('SELECT * FROM sales_slots WHERE account=? ORDER BY start')),
   rows(q('SELECT * FROM sales_catalog WHERE account=? ORDER BY title LIMIT 500')),
   q("SELECT count(distinct thread) as chats,sum(state='sent') as sent,sum(state in ('unknown','failed')) as errors FROM messages WHERE account=? AND at>=?",since).first(),
   q('SELECT version FROM sales_backups WHERE account=?').first(),
   sql(db,"SELECT count(*) as quotes,coalesce(sum(paid),0) AS collected,coalesce(sum(CASE WHEN status IN ('Approved','Partial','Awaiting') AND expires>? THEN amount-paid ELSE 0 END),0) AS open FROM sales_quotes WHERE account=?",now,id).first(),q('SELECT enabled FROM sales_media WHERE account=?').first()
  ])
  for(const c of contacts){c.priority=insights(c).score;c.review=reviewLead(c,now)}
  return {handoffs:await handoffs(db,id),balances:(await dueBalances(db,id,now)).length,qrTest:env.QR_TEST_MODE==='yes',preview:env.LOCAL_PREVIEW===true,media:!!media?.enabled,contacts,gaps,quotes,slots,catalog,summary,totals,backup:!!backup,business:c.name,active:c.active}
 }
 if(d.action==='faq'||d.action==='undo'){
  const original=await notes(db,id)
  let body
  if(d.action==='faq'){
   requireSales(await q('SELECT 1 FROM sales_gaps WHERE account=? AND topic=?',d.topic).first())
   requireSales([d.keywords,d.answer].every(s=>typeof s==='string'&&s.trim()&&!/[|\r\n]/.test(s))&&d.answer.length<=600&&d.keywords.length<=120)
   const prefix=d.keywords.trim().toLowerCase()
   requireSales(![original.body,c.faq||''].some(doc=>doc.split('\n').some(line=>line.split('|')[0].trim().toLowerCase()===prefix)),'This topic already exists. Update its existing answer instead.')
   body=(original.body+'\n'+d.keywords.trim()+' | '+d.answer.trim()).trim()
  }else{
   const old=await q('SELECT body FROM sales_backups WHERE account=? AND version=?',original.version).first()
   requireSales(old,'Knowledge has changed. Review the latest version first.')
   body=old.body
  }
  requireSales(body.length<=12000,'Knowledge is full.')
  const result=await saveNotes(db,id,body,original.version)
  requireSales(result,'Another edit was saved. Refresh first.')
  if(d.action==='faq'){
   await q('INSERT OR REPLACE INTO sales_backups VALUES(?,?,?)',original.body,result.version).run()
   await q('DELETE FROM sales_gaps WHERE account=? AND topic=?',d.topic).run()
  }else await q('DELETE FROM sales_backups WHERE account=?').run()
  return {ok:true}
 }
 if(d.action==='catalog'){
  requireSales(Array.isArray(d.items)&&d.items.length>0&&d.items.length<=100)
  const statements=d.items.map(x=>{
   requireSales(typeof x?.sku==='string'&&/^[a-z0-9_-]{1,32}$/i.test(x.sku)&&typeof x.title==='string'&&x.title.trim()&&x.title.length<=100&&typeof x.keywords==='string'&&x.keywords.length<=200&&Number.isSafeInteger(x.price)&&x.price>0&&x.price<=1e9&&Number.isSafeInteger(x.stock)&&x.stock>=0)
   return q('INSERT OR REPLACE INTO sales_catalog VALUES(?,?,?,?,?,?)',x.sku,x.title.trim(),x.price,x.stock,x.keywords)
  })
  await db.batch(statements)
  return {ok:true}
 }
 requireSales(typeof t==='string')
 const contact=await q('SELECT * FROM sales_contacts WHERE account=? AND thread=?',t).first()
 requireSales(contact,'Conversation unavailable.')
 if(d.action==='history'){
  const messages=await rows(q('SELECT question,answer,at,state FROM messages WHERE account=? AND thread=? ORDER BY at DESC LIMIT 20',t))
  const events=await rows(q('SELECT kind,at,detail FROM sales_events WHERE account=? AND thread=? ORDER BY at DESC LIMIT 12',t))
  return {messages,events,insights:insights(contact,messages.filter(m=>m.at>now-30*86400000))}
 }
 requireSales(contact.revision===d.revision,'The conversation changed. Refresh before updating.')
 const fields={}
 switch(d.action){
 case 'memory':
  requireSales(typeof d.memory==='string'&&d.memory.length<=500)
  fields.memory=mask(d.memory.trim());fields.memory_at=now
  break
 case 'claim':if(contact.reason==='Human requested')fields.reason='';fields.paused=1;fields.follow=0;fields.consent=0;break
 case 'resume':requireSales(!contact.optout,'Customer opted out.');fields.paused=0;if(contact.reason==='Human requested')fields.reason='';break
 case 'stage':
  requireSales(['New','Qualified','Proposal','Won','Lost'].includes(d.stage))
  fields.stage=d.stage;if(!contact.optout&&contact.reason!=='Human requested')fields.reason=''
  if(['Won','Lost'].includes(d.stage))fields.follow=0
  break
 case 'follow':
  requireSales(!contact.optout&&!contact.paused&&!['Won','Lost'].includes(contact.stage)&&d.consent===true&&Number.isSafeInteger(d.at)&&d.at>now&&d.at<=now+90*86400000,'Check consent, ownership and time.')
  fields.follow=d.at;fields.consent=1;break
 case 'cancelFollow':fields.follow=0;fields.consent=0;break
 default:return commerce(env,c,contact,d)
 }
 const updated=await sql(db,'UPDATE sales_contacts SET '+Object.keys(fields).map(k=>k+'=?').join(',')+',revision=revision+1,updated=? WHERE account=? AND thread=? AND revision=? RETURNING revision',...Object.values(fields),now,id,t,d.revision).first()
 requireSales(updated,'Conversation changed. Refresh first.')
 await event(db,id,t,d.action,d.action==='stage'?d.stage:'').run()
 return {ok:true}
}

export async function recordAd(db,id,thread,ref){
 if(ref?.source_type==='ad'&&typeof ref.source_id==='string'&&/^\d{1,40}$/.test(ref.source_id))
  await sql(db,'INSERT OR IGNORE INTO sales_ads VALUES(?,?,?)',id,thread,ref.source_id).run()
}
async function sources(db,q,d,now){
 if(d.action==='importLeads'){
  requireSales(Array.isArray(d.items)&&d.items.length>0&&d.items.length<=50,'Choose 1 to 50 enquiries.')
  const statements=d.items.map(x=>{
   requireSales(typeof x?.ref==='string'&&/^[\w-]{1,50}$/.test(x.ref)&&typeof x.product==='string'&&x.product.trim()&&x.product.length<=120,'Check enquiry IDs and product names.')
   return q('INSERT OR IGNORE INTO sales_imports VALUES(?,?,?,?,0)',x.ref,mask(x.product.trim()),now)
  })
  const results=await db.batch(statements)
  return {added:results.reduce((n,r)=>n+(r.meta?.changes??r.changes),0)}
 }
 if(d.action==='reviewLead'){
  requireSales(typeof d.ref==='string'&&typeof d.done==='boolean')
  await q('UPDATE sales_imports SET done=1-done WHERE account=? AND ref=? AND done=?',d.ref,+!d.done).run()
  return {ok:true}
 }
 const end=Math.floor((now+19800000)/86400000)*86400000-19800000
 const [daily,leads,ads,payments]=await Promise.all([
  rows(q("SELECT CAST((at+19800000)/86400000 AS INTEGER)*86400000-19800000 AS day,count(distinct thread) chats,sum(state='sent') sent,sum(state IN ('unknown','failed')) issues FROM messages WHERE account=? AND at>=? AND at<? GROUP BY 1 ORDER BY 1 DESC",end-7*86400000,end)),
  rows(q('SELECT * FROM sales_imports WHERE account=? ORDER BY done,at DESC,ref LIMIT 100')),
  rows(q('SELECT a.ad,count(distinct a.thread) buyers,count(b.id) quotes,coalesce(sum(b.paid),0) collected FROM sales_ads a LEFT JOIN sales_quotes b ON b.account=a.account AND b.thread=a.thread WHERE a.account=? GROUP BY a.ad ORDER BY buyers DESC LIMIT 100')),
  rows(q("SELECT b.thread,b.expires,b.amount-b.paid balance FROM sales_quotes b JOIN sales_contacts c ON c.account=b.account AND c.thread=b.thread WHERE b.account=? AND b.status IN ('Approved','Awaiting','Partial') AND b.amount>b.paid AND b.expires<=? AND c.optout=0 AND c.paused=0 AND c.stage NOT IN ('Won','Lost') ORDER BY b.expires LIMIT 100",now+86400000))
 ])
 return {leads,ads,payments,daily}
}
