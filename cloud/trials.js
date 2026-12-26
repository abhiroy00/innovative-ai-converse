import {hash,random,pass} from './common.js'
import {allow} from './answer.js'
const day=86400000
export async function signup(db,d,ip,json,bad){
 const now=Date.now()
 if(!await allow(db,'trial:'+ip,10,3600000))return bad('Please try again in one hour.',429)
 const email=String(d.email||'').trim().toLowerCase()
 if(!/^\w[\w.+-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||email.length>180||d.consent!==true)return bad('Check email and consent.')
 if(d.action==='claim'){
  if(!/^[a-f0-9]{64}$/.test(d.token)||typeof d.password!=='string'||d.password.length<12||d.password.length>200)return bad('Check the invitation and password.')
  const digest=await hash(d.token)
  const password=await pass(d.password)
  const at=Date.now()
  const row=await db.prepare("INSERT OR IGNORE INTO accounts(id,email,name,hash,plan,enabled,renew,created) SELECT id,email,name,?,'Starter',1,?,? FROM trial_requests WHERE token=? AND email=? AND expires>? AND started IS NULL RETURNING id").bind(password,at+7*day,at,digest,email,at).first()
  return row?json({activated:true}):bad('Check the invited email or request a new link. Existing clients can sign in.',409)
 }
 const name=String(d.name||'').trim()
 if(d.action!=='request'||!name||name.length>90||/^[=+@-]|[<>\r\n]/.test(name))return bad('Check your business name.')
 await db.prepare('DELETE FROM trial_requests WHERE started IS NULL AND requested<? AND coalesce(expires,0)<?').bind(now-30*day,now).run()
 await db.prepare('INSERT OR IGNORE INTO trial_requests(id,email,name,requested,referrer) SELECT ?,?,?,?,(SELECT account FROM referral_links WHERE code=?) WHERE NOT EXISTS(SELECT 1 FROM accounts WHERE email=?)').bind(crypto.randomUUID(),email,name,now,String(d.ref||'').slice(0,64),email).run()
 return json({received:true})
}
export async function review(db,d,json,bad){
 if(typeof d.id!=='string')return bad('Select a request.')
 if(d.action==='decline'){
  await db.prepare('DELETE FROM trial_requests WHERE id=? AND started IS NULL').bind(d.id).run()
  return json({removed:true})
 }
 if(d.action!=='invite'||d.verified!==true)return bad('Verify the business email first.')
 const token=random()
 const result=await db.prepare('UPDATE trial_requests SET token=?,expires=? WHERE id=? AND started IS NULL AND NOT EXISTS(SELECT 1 FROM accounts WHERE accounts.email=trial_requests.email) RETURNING id').bind(await hash(token),Date.now()+day,d.id).first()
 return result?json({token}):bad('Already registered or unavailable.',409)
}
export async function referral(db,id){
 await db.prepare('INSERT OR IGNORE INTO referral_links(account,code) VALUES(?,?)').bind(id,random().slice(0,24)).run()
 return db.prepare('SELECT code,(SELECT count(*) FROM trial_requests WHERE referrer=? AND started IS NOT NULL) AS activations FROM referral_links WHERE account=?').bind(id,id).first()
}
