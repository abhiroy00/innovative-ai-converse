import {random,hash,pass,same,sessionLimits} from './common.js'
import {allow} from './answer.js'
const sql=(db,s,...a)=>db.prepare(s).bind(...a)
const rows=async stmt=>(await stmt.all()).results
const seats=plan=>Math.max(0,(sessionLimits[plan]||1)-1)
export async function manageTeam(db,c,d){
 const id=c.id,limit=seats(c.plan),now=Date.now()
 const q=(s,...a)=>sql(db,s,id,...a)
 if(d.action==='list'){
  const members=await rows(q('SELECT id,name,role,login IS NOT NULL AS joined,deadline,expires FROM team_members WHERE account=? ORDER BY created,id'))
  return {members,limit,assigned:await rows(q('SELECT thread,member FROM team_assignments WHERE account=?'))}
 }
 if(d.action==='remove'&&typeof d.member==='string'&&d.confirm===true){
  await db.batch([q('DELETE FROM team_members WHERE account=? AND id=?',d.member),q('DELETE FROM team_assignments WHERE account=? AND member=?',d.member)])
  return {ok:true}
 }
 if(!c.active||!limit)return null
 if(d.action==='invite'){
  if(!['Agent','Manager'].includes(d.role)||typeof d.name!=='string'||!d.name.trim()||d.name.length>50)return null
  const member=crypto.randomUUID(),token=random()
  const added=await sql(db,'INSERT INTO team_members(id,account,name,role,invite,deadline,created) SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM team_members WHERE account=?)<? RETURNING id',member,id,d.name.trim(),d.role,await hash(token),now+86400000,now,id,limit).first()
  return added?{member,token}:null
 }
 if(d.action==='assign'&&typeof d.thread==='string'&&typeof d.member==='string'){
  if(!d.member){await q('DELETE FROM team_assignments WHERE account=? AND thread=?',d.thread).run();return {ok:true}}
  return q("INSERT OR REPLACE INTO team_assignments SELECT account,thread,?3 FROM sales_contacts WHERE account=?1 AND thread=?2 AND EXISTS(SELECT 1 FROM team_members WHERE id=?3 AND account=?1 AND login IS NOT NULL) RETURNING member",d.thread,d.member).first()
 }
 return null
}
export async function memberAPI(db,d,request,ip,json,bad,cookie){
 const key='__Host-team',now=Date.now(),age=28800
 const sid=await hash((request.headers.get('Cookie')||'').split('; ').find(v=>v.startsWith(key+'='))?.split('=')[1]||'')
 if(d.action==='logout'){
  await sql(db,'UPDATE team_members SET token=NULL,expires=0 WHERE token=?',sid).run()
  return json({},200,cookie(key,'',0))
 }
 if(d.action==='join'||d.action==='login'){
  if(!await allow(db,'team:'+ip,8,60000))return bad('Wait one minute and retry.',429)
  if(typeof d.member!=='string'||typeof d.password!=='string'||d.password.length<12||d.password.length>200)return bad('Check your member ID and password (12–200 characters).')
  const token=random(),digest=await hash(token)
  let ok
  if(d.action==='join'&&typeof d.invite==='string'&&d.invite.length===64){
   ok=await sql(db,'UPDATE team_members SET login=?,invite=NULL,token=?,expires=? WHERE id=? AND invite=? AND deadline>? AND login IS NULL RETURNING id',await pass(d.password),digest,now+age*1000,d.member,await hash(d.invite),now).first()
  }else if(d.action==='login'){
   const r=await sql(db,'SELECT login FROM team_members WHERE id=?',d.member).first()
   const candidate=await pass(d.password,r?.login?.split(':')[0]||random())
   if(same(candidate,r?.login))ok=await sql(db,'UPDATE team_members SET token=?,expires=? WHERE id=? AND login=? RETURNING id',digest,now+age*1000,d.member,r.login).first()
  }
  return ok?json({ok:true},200,cookie(key,token,age)):bad('Check login details or request a fresh invitation.',401)
 }
 const m=await sql(db,`SELECT t.id,t.account,t.name,t.role,a.name AS business,a.plan,
  (SELECT count(*) FROM team_members WHERE account=t.account) AS used
  FROM team_members t JOIN accounts a ON a.id=t.account LEFT JOIN subscriptions s ON s.client=a.id
  WHERE t.token=? AND t.expires>? AND a.enabled=1 AND coalesce(s.paidUntil,a.renew)>? AND coalesce(s.pay,'manual') NOT IN ('paused','halted','cancelled','expired')`,sid,now,now).first()
 if(!m||m.used>seats(m.plan))return bad('Sign in with an active team seat.',401)
 const scope="account=? AND (?='Manager' OR thread IN (SELECT thread FROM team_assignments WHERE account=? AND member=?))"
 const args=[m.account,m.role,m.account,m.id]
 if(d.action==='inbox'){
  const chats=await rows(sql(db,'SELECT thread,latest,last_in,stage,paused,optout,revision FROM sales_contacts WHERE '+scope+' ORDER BY last_in DESC LIMIT 100',...args))
  return json({name:m.name,business:m.business,role:m.role,chats})
 }
 if(typeof d.thread!=='string'||!Number.isInteger(d.revision))return bad('Select a conversation.')
 if(d.action==='claim'||d.action==='resume'){
  const take=d.action==='claim'
  const changed=await sql(db,"UPDATE sales_contacts SET paused=?,follow=0,consent=0,revision=revision+1,updated=?,reason=CASE WHEN ?=0 AND reason='Human requested' THEN '' ELSE reason END WHERE "+scope+" AND thread=? AND revision=? AND optout=0 AND EXISTS(SELECT 1 FROM team_members WHERE token=? AND expires>?) RETURNING thread",+take,now,+take,...args,d.thread,d.revision,sid,now).first()
  if(!changed)return bad('Conversation changed or unavailable.',409)
  await sql(db,'INSERT INTO sales_events VALUES(?,?,?,?,?)',m.account,d.thread,take?'Team takeover':'Team resumed',now,m.name).run()
  return json({ok:true})
 }
 return bad('Action unavailable.',403)
}
