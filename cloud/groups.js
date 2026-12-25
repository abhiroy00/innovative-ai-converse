import {compose} from './assistant.js'
import {plans,mask} from './common.js'
import {intent} from './sales.js'
const valid=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
const stmt=(e,s,...a)=>e.DB.prepare(s).bind(...a)
export async function settings(e,c,d){
 const link=await stmt(e,'SELECT slot,state FROM qr_links WHERE account=? AND device IS NOT NULL',c.id).first()
 if(!link)return {groups:[],connected:false}
 const {slot}=link,now=Date.now(),connected=link.state==='connected'&&c.active
 const q=(s,...a)=>stmt(e,s,slot,...a)
 if(d.action==='sync'&&connected){
  await q('INSERT INTO group_sync(slot,requested) VALUES(?,?) ON CONFLICT(slot) DO UPDATE SET requested=excluded.requested WHERE max(updated,requested)<?',now,now-30000).run()
 }else if(d.action==='save'){
  if(!valid(d.gid)||typeof d.enabled!=='boolean'||typeof d.guide!=='string'||d.guide.length>600||!Number.isInteger(d.revision)||d.enabled&&(!connected||d.confirm!==true))return null
  if(!await q('UPDATE group_rules SET enabled=?2,guide=?3,revision=revision+1 WHERE slot=?1 AND gid=?4 AND revision=?5 RETURNING gid',+d.enabled,d.guide.trim(),d.gid,d.revision).first())return null
 }
 const sync=await q('SELECT * FROM group_sync WHERE slot=?').first()
 return {groups:(await q('SELECT gid,title,enabled,guide,revision FROM group_rules WHERE slot=? ORDER BY enabled DESC,title').all()).results,connected,pending:!!sync?.requested&&sync.requested>now-30000,updated:sync?.updated}
}
export async function groupPoll(e,rows){
 for(const row of rows){
  const x=await stmt(e,'SELECT requested FROM group_sync WHERE slot=?',row.slot).first()
  if(x?.requested>Date.now()-30000)row.sync=x.requested
  row.groups=(await stmt(e,'SELECT gid FROM group_rules WHERE slot=? AND enabled=1',row.slot).all()).results.map(x=>x.gid)
 }
 return {slots:rows}
}
export async function groupAction(e,d,now,join,live){
 const {slot,gid}=d
 const q=(s,...a)=>stmt(e,s,...a)
 if(d.action==='groupList'){
  if(!Number.isSafeInteger(d.sync)||!Array.isArray(d.groups)||d.groups.length>500||!d.groups.every(g=>valid(g.gid)&&typeof g.title==='string'&&g.title.length<=120))return {}
  const check='EXISTS(SELECT 1 FROM group_sync WHERE slot=? AND requested=?)'
  const payload=JSON.stringify(d.groups)
  await e.DB.batch([
   q("DELETE FROM group_rules WHERE slot=? AND gid NOT IN (SELECT json_extract(value,'$.gid') FROM json_each(?)) AND "+check,slot,payload,slot,d.sync),
   q("INSERT INTO group_rules(slot,gid,title) SELECT ?,json_extract(value,'$.gid'),json_extract(value,'$.title') FROM json_each(?) WHERE "+check+" ON CONFLICT(slot,gid) DO UPDATE SET title=excluded.title",slot,payload,slot,d.sync),
   q('UPDATE group_sync SET requested=0,updated=? WHERE slot=? AND requested=?',now,slot,d.sync)
  ])
  return {ok:true}
 }
 if(!valid(gid)||!valid(d.mid))return {}
 const mid=slot+':'+d.mid,thread='group_'+gid
 const enabled="SELECT a.id,a.name,a.plan,g.guide,g.revision"+join+"JOIN assistants b ON b.account=a.id JOIN group_rules g ON g.slot=q.slot WHERE q.slot=? AND g.gid=? AND g.enabled=1 AND q.state='connected' AND b.running=1 AND "+live
 if(d.action==='groupAuthorize'){
  const grant=await q('DELETE FROM group_grants WHERE mid=? AND slot=? AND gid=? AND expires>? RETURNING revision',mid,slot,gid,now).first()
  const ok=grant&&await q(enabled+' AND g.revision=? AND EXISTS(SELECT 1 FROM messages WHERE id=? AND account=a.id AND thread=? AND state=\'pending\')',slot,gid,now,grant.revision,mid,thread).first()
  if(grant&&!ok)await q("UPDATE messages SET state='paused' WHERE id=? AND state='pending'",mid).run()
  return {allowed:!!ok}
 }
 if(d.action!=='groupReply'||d.mentioned!==true||typeof d.text!=='string'||!d.text.trim()||d.text.length>1000)return {}
 const c=await q(enabled,slot,gid,now).first()
 if(!c)return {}
 if(['Opted out','Human requested'].includes(intent(d.text))){
  await q('UPDATE group_rules SET enabled=0,revision=revision+1 WHERE slot=? AND gid=?',slot,gid).run()
  return {}
 }
 const period=new Date(now+19800000).toISOString().slice(0,7)
 const reserve=await q("INSERT OR IGNORE INTO messages SELECT ?,?,?,?,?,?,'','pending',0 WHERE (SELECT count(*) FROM messages WHERE account=? AND period=? AND state IN ('sent','pending'))<? AND (SELECT count(*) FROM messages WHERE account=? AND thread=? AND at>?)<20 AND NOT EXISTS(SELECT 1 FROM messages WHERE account=? AND thread=? AND at>?) RETURNING id",mid,c.id,thread,now,period,'Group mention',c.id,period,plans[c.plan][1],c.id,thread,now-86400000,c.id,thread,now-60000).first()
 if(!reserve)return {}
 try{
  const {answer}=await compose(e,{id:c.id,name:c.name,faq:'',previewNotes:''},'Reply briefly in a public group. Direct private matters to personal chat. Public information: '+c.guide,mask(d.text))
  if(!answer)throw Error()
  await e.DB.batch([q('DELETE FROM group_grants WHERE expires<?',now),q('INSERT INTO group_grants VALUES(?,?,?,?,?)',mid,slot,gid,c.revision,Date.now()+20000)])
  return {reply:answer.slice(0,700)}
 }catch{await q("UPDATE messages SET state='failed' WHERE id=?",mid).run();return {}}
}
