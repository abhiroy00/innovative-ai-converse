import {shopReply} from './shop.js'
import {ownerReply,safeCommand} from './growth.js'
import {vault} from './vault.js'
import {groupPoll,groupAction} from './groups.js'
import {inbound} from './media.js'
import {receive,gap,stillOpen} from './sales.js'
import {hash,same,random,mask,plans} from './common.js'
import {compose} from './assistant.js'
const sql=(e,q,...a)=>e.DB.prepare(q).bind(...a)
const live="a.enabled=1 AND a.phone IS NULL AND coalesce(s.paidUntil,a.renew)>? AND coalesce(s.pay,'manual') NOT IN ('paused','halted','cancelled','expired')"
const join=' FROM qr_links q JOIN accounts a ON a.id=q.account LEFT JOIN subscriptions s ON s.client=a.id '
export async function status(e,id,sid){
 const host=await sql(e,'SELECT seen FROM qr_host WHERE id=1').first()
 const freshHost=host?.seen>Date.now()-35000
 const approved=!!await sql(e,"SELECT 1 FROM accounts a LEFT JOIN subscriptions s ON s.client=a.id WHERE a.id=? AND a.id!='admin' AND "+live+" AND NOT EXISTS(SELECT 1 FROM connections WHERE account=a.id) AND (NOT EXISTS(SELECT 1 FROM qr_links WHERE account=a.id) OR EXISTS(SELECT 1 FROM qr_access WHERE account=a.id))",id,Date.now()).first()
 let online=(approved||e.QR_TEST_MODE==='yes')&&freshHost
 const r=await sql(e,'SELECT * FROM qr_links WHERE account=?',id).first()
 if(id==='admin'&&freshHost)return {online:true,state:'idle'}
 if(!r)return {online,approved,state:'idle'}
 const restored=!!(r.device&&(approved||await sql(e,'SELECT 1 FROM qr_restore WHERE slot=?',r.slot).first()))
 if(e.QR_TEST_MODE!=='yes'){
  if(!restored&&!approved)return {online:false,state:'blocked',linked:false}
  online=freshHost
 }
 if(r.state==='relink'||r.expires&&r.expires<Date.now())return {online,approved,restored,state:'idle',relink:restored}
 const own=r.sid===sid&&!!sid
 const fresh=online&&own&&r.updated>Date.now()-25000
 return {online,approved,restored,state:r.state,linked:online&&r.state==='connected',otherSession:!!r.expires&&!own,
  expires:r.expires,image:fresh&&r.state==='scan'?r.image:null,
  code:online&&own&&r.state==='code'?r.image:null}
}
export async function link(e,c,sid,action,number){
 const now=Date.now()
 const previous=await status(e,c.id,sid)
 if(previous.restored&&action==='remove'&&previous.expires){
  await sql(e,"UPDATE qr_links SET state='relink',expires=0,image=NULL,sid=NULL WHERE account=? AND expires>0",c.id).run()
  return status(e,c.id,sid)
 }
 if(action==='remove'){
  await e.DB.batch([sql(e,'DELETE FROM qr_links WHERE account=?',c.id),sql(e,'UPDATE assistants SET running=0,revision=revision+1 WHERE account=?',c.id)])
 }else if(action==='start'||action==='phone'){
  if(!c.active||c.phone||!previous.online||previous.state==='blocked')return false
  if(previous.restored){
   if(!previous.relink&&(!previous.expires||previous.otherSession||!sid))return false
   const until=now+120000
   await e.DB.batch([
    sql(e,"UPDATE qr_links SET state=?,sid=?,image=?,expires=?,updated=? WHERE account=? AND (state='relink' OR (expires>0 AND (expires<? OR sid=?)))",action==='phone'?'phone':'starting',sid,action==='phone'?number:null,until,now,c.id,now,sid),
    sql(e,'INSERT OR REPLACE INTO qr_generation SELECT slot,? FROM qr_links WHERE account=? AND sid=? AND expires=?',random(),c.id,sid,until),
    sql(e,'UPDATE assistants SET running=0,revision=revision+1 WHERE account=?',c.id)
   ])
   return status(e,c.id,sid)
  }
  const create=sql(e,"INSERT INTO qr_links VALUES(?,?,?,?,?,?,?,NULL) ON CONFLICT(account) DO UPDATE SET slot=excluded.slot,sid=excluded.sid,state=excluded.state,image=excluded.image,updated=excluded.updated,expires=excluded.expires,device=NULL WHERE (qr_links.expires>0 AND (qr_links.expires<? OR (qr_links.sid=excluded.sid AND qr_links.device IS NULL))) OR (qr_links.device IS NULL AND qr_links.state='relink') RETURNING slot",c.id,random(),sid,action==='phone'?'phone':'starting',action==='phone'?number:null,now,now+120000,now)
  await e.DB.batch([
   create,
   sql(e,"INSERT OR IGNORE INTO qr_access SELECT account FROM qr_links WHERE account=? AND sid=? AND expires=? AND device IS NULL",c.id,sid,now+120000),
   sql(e,"UPDATE assistants SET running=0,revision=revision+1 WHERE account=? AND EXISTS(SELECT 1 FROM qr_links WHERE account=? AND sid=? AND expires=?)",c.id,c.id,sid,now+120000)
  ])
 }
 return status(e,c.id,sid)
}
export async function relay(e,token,d){
 const host=await sql(e,'SELECT digest,seen FROM qr_host WHERE id=1').first()
 if(!host||!same(host.digest,await hash(token)))return null
 const now=Date.now()
 if(d.action==='vault')return vault(e,d)
 if(e.QR_TEST_MODE!=='yes'&&d.action!=='receipt'){
  const permitted="(EXISTS(SELECT 1 FROM qr_access x WHERE x.account=q.account) OR (q.device IS NOT NULL AND EXISTS(SELECT 1 FROM qr_restore r WHERE r.slot=q.slot)))"
  if(d.action==='poll'){
   const rows=await sql(e,"SELECT 0 AS media,q.slot,CASE WHEN q.expires=0 THEN q.device END AS device,q.state,q.account,b.running,q.expires,CASE WHEN q.state='phone' THEN q.image END AS number,(SELECT gen FROM qr_generation WHERE slot=q.slot) AS gen"+join+"LEFT JOIN assistants b ON b.account=q.account WHERE "+permitted+" AND "+live,now).all()
   // Keep the authenticated host visible before the first client links.
   if(host.seen<now-35000)await sql(e,"UPDATE qr_links SET state='reconnecting' WHERE state='connected' AND (slot IN (SELECT slot FROM qr_restore) OR account IN (SELECT account FROM qr_access))").run()
   await sql(e,'UPDATE qr_host SET seen=? WHERE id=1',now).run()
   return groupPoll(e,rows.results.filter(r=>r.state!=='relink'&&(!r.expires||r.expires>now)),d.groupMentions===true)
  }
  if(typeof d.slot!=='string'||!await sql(e,'SELECT 1 FROM qr_links q WHERE q.slot=? AND '+permitted,d.slot).first()||d.action==='media'||d.action==='reply'&&d.preflight!==true)return null
 }
 if(d.action==='poll'){
  if(Math.floor(now/60000)!==Math.floor(host.seen/60000))await sql(e,'DELETE FROM sales_grants WHERE expires<?',now).run()
  if(host.seen<now-35000)await sql(e,"UPDATE qr_links SET state='reconnecting' WHERE state='connected'").run()
  await sql(e,'UPDATE qr_host SET seen=? WHERE id=1',now).run()
  await sql(e,'DELETE FROM qr_links WHERE expires>0 AND expires<?',now).run()
  await sql(e,'DELETE FROM qr_links WHERE slot IN (SELECT q.slot'+join+'WHERE NOT ('+live+'))',now).run()
  if(Math.floor(now/60000)!==Math.floor(host.seen/60000))await sql(e,"UPDATE messages SET state='unknown' WHERE thread LIKE 'qr_%' AND state='pending' AND at<?",now-180000).run()
  const rows=await sql(e,"SELECT (SELECT enabled FROM sales_media WHERE account=q.account) as media,q.slot,q.device,q.state,q.account,b.running,CASE WHEN q.state='phone' THEN q.image END AS number"+join+'LEFT JOIN assistants b ON b.account=a.id WHERE '+live,now).all()
  return groupPoll(e,rows.results,d.groupMentions===true)
 }
 const slot=d.slot
 if(!/^[a-f0-9]{64}$/.test(slot))return {}
 if(['groupList','groupReply','groupAuthorize'].includes(d.action))return groupAction(e,d,now,join,live)
 if(d.action==='media')return inbound(e,slot,d)
 if(d.action==='lost'){
  await e.DB.batch([sql(e,'UPDATE assistants SET running=0,revision=revision+1 WHERE account=(SELECT account FROM qr_links WHERE slot=?)',slot),sql(e,'DELETE FROM qr_links WHERE slot=?',slot)])
  return {}
 }
 if(d.action==='state'){
  if(d.state==='relink'){
   await e.DB.batch([sql(e,"UPDATE qr_links SET state='relink',expires=0,image=NULL,sid=NULL,updated=? WHERE slot=?",now,slot),sql(e,"UPDATE assistants SET running=0,revision=revision+1 WHERE account=(SELECT account FROM qr_links WHERE slot=?)",slot)])
   return {}
  }
  if(d.state==='restart'){
   await sql(e,"UPDATE qr_links SET state='starting',image=NULL WHERE slot=? AND expires>0",slot).run()
  }else if(d.state==='code'&&typeof d.code==='string'&&/^[A-Z0-9]{8}$/.test(d.code)){
   await sql(e,"UPDATE qr_links SET state='code',image=?,updated=? WHERE slot=? AND state='phone' AND expires>?",d.code,now,slot,now).run()
  }else if(d.state==='failed'){
   await sql(e,"UPDATE qr_links SET state='failed',image=NULL WHERE slot=? AND expires>0",slot).run()
  }else if(d.state==='scan'&&/^data:image\/png;base64,[\w+/=]+$/.test(d.image)){
   await sql(e,"UPDATE qr_links SET state='scan',image=?,updated=? WHERE slot=? AND state IN ('starting','scan','reconnecting') AND expires>?",d.image,now,slot,now).run()
  }else if(d.state==='connected'&&/^[a-f0-9]{64}$/.test(d.device)){
   const ok=await sql(e,"UPDATE OR IGNORE qr_links SET state='connected',device=?,expires=0,sid=NULL,image=NULL,updated=? WHERE slot=? AND state!='relink' AND (expires=0 OR expires>?) AND (device IS NULL OR device=?) RETURNING account",d.device,now,slot,now,d.device).first()
   return {accepted:!!ok}
  }else if(d.state==='reconnecting')await sql(e,"UPDATE qr_links SET state=CASE WHEN expires>0 THEN 'failed' ELSE 'reconnecting' END,image=NULL WHERE slot=?",slot).run()
  return {}
 }
 if(!/^[a-f0-9]{64}$/.test(d.mid))return {}
 const mid=slot+':'+d.mid
 if(d.action==='authorize'){
  const grant=await sql(e,'DELETE FROM sales_grants WHERE message=? AND expires>? RETURNING revision',mid,now).first()
  if(!grant)return {}
  const ok=await sql(e,"SELECT 1"+join+"JOIN assistants b ON b.account=a.id JOIN messages m ON m.account=a.id JOIN sales_contacts x ON x.account=a.id AND x.thread=m.thread WHERE q.slot=? AND q.state='connected' AND b.running=1 AND m.id=? AND m.state='pending' AND x.revision=? AND x.paused=0 AND x.optout=0 AND NOT EXISTS(SELECT 1 FROM leads WHERE id=m.thread AND json_extract(record,'$.paused')=1) AND "+live,slot,mid,grant.revision,now).first()
  if(!ok)await sql(e,"UPDATE messages SET state='paused' WHERE id=? AND state='pending'",mid).run()
  return {allowed:!!ok}
 }
 if(d.action==='receipt'){
  await sql(e,"UPDATE messages SET state=? WHERE id=? AND state='pending'",d.sent===true?'sent':'failed',mid).run()
  return {}
 }
 if(d.action!=='reply'||!d.text?.trim()||!/^[a-f0-9]{64}$/.test(d.thread))return {}
 const thread='qr_'+d.thread
 const eligible=()=>sql(e,"SELECT a.*,b.persona,b.revision"+join+"JOIN assistants b ON b.account=q.account WHERE q.slot=? AND q.state='connected' AND b.running=1 AND "+live+" AND NOT EXISTS(SELECT 1 FROM leads WHERE id=? AND json_extract(record,'$.paused')=1)",slot,Date.now(),thread).first()
 const c=await eligible()
 if(!c)return {}
 const period=new Date(now+19800000).toISOString().slice(0,7)
 const question=mask(safeCommand(d.text))
 const reserved=await sql(e,"INSERT OR IGNORE INTO messages SELECT ?,?,?,?,?,?,'','pending',0 WHERE (SELECT count(*) FROM messages WHERE account=? AND period=? AND state IN ('sent','pending'))<? RETURNING id",mid,c.id,thread,now,period,question,c.id,period,plans[c.plan][1]).first()
 if(!reserved)return {}
 const contact=await receive(e.DB,c.id,thread,question,now)
  if(contact.paused||contact.optout){await sql(e,"UPDATE messages SET state='paused' WHERE id=?",mid).run();return {}}
  c.buyerContext=contact.memory
 const history=(await sql(e,"SELECT question,answer FROM messages WHERE account=? AND thread=? AND state='sent' AND at>? ORDER BY at DESC LIMIT 6",c.id,thread,now-86400000).all()).results.reverse().flatMap(r=>[{role:'user',content:r.question.slice(0,250)},{role:'assistant',content:r.answer.slice(0,250)}])
 const command=await ownerReply(e.DB,c.id,thread,d.text)
 const product=command?null:await shopReply(e.DB,c.id,d.text,history)
 const answer=command??product?.reply??(await compose(e,c,c.persona,question,false,history)).answer
 await gap(e.DB,c.id,question,answer)
 const allowed=(await eligible())?.revision===c.revision&&await stillOpen(e.DB,c.id,thread,contact.revision)
 if(allowed&&d.preflight)await sql(e,"INSERT OR REPLACE INTO sales_grants VALUES(?,?,?)",mid,contact.revision,Date.now()+30000).run()
 await sql(e,'UPDATE messages SET answer=?,ms=?,state=? WHERE id=?',command?'[Owner command]':mask(answer),Date.now()-now,allowed?'pending':'paused',mid).run()
 return allowed?{reply:answer,...(product?.photo?{photo:product.photo}:{})}:{}
}
