import {plans,detail} from './common.js'
import {allow} from './answer.js'
const clean=(v,n=100)=>typeof v==='string'&&v.length<=n?v.trim():''
const validPrice=n=>Number.isSafeInteger(n)&&n>=1&&n<=10000000
const stmt=(db,s,...a)=>db.prepare(s).bind(...a)
export async function agencyProfile(db,c){
 const row=await stmt(db,'SELECT g.name,g.initials,g.tone,m.price,m.plan FROM agency_clients m JOIN agencies g ON m.owner=g.owner WHERE m.client=? AND g.enabled=1',c.id).first()
 if(row){
  c.agencyBrand={name:row.name,initials:row.initials,tone:row.tone}
  if(!c.trial&&c.pay==='manual'&&c.plan===row.plan)c.monthly=row.price
 }
 c.reseller=!!(c.active&&await stmt(db,'SELECT 1 FROM agencies WHERE owner=? AND enabled=1',c.id).first())
}
export async function agency(db,user,d,json,bad){
 const admin=user==='admin',q=(s,...a)=>stmt(db,s,...a),all=async(...args)=>(await q(...args).all()).results
 const owner=admin?clean(d.owner):user
 const email=clean(d.email,180).toLowerCase(),id=clean(d.id),now=Date.now()
 if(admin&&d.action==='create'){
  const name=clean(d.name,40),initials=clean(d.initials,3).toUpperCase()
  if(!name||!(/^[A-Z0-9]{1,3}$/).test(initials)||!['blue','plum','jade'].includes(d.tone)||!Number.isInteger(d.rate)||d.rate<0||d.rate>10000)return bad('Check brand and commission.')
  const result=await q("INSERT INTO agencies SELECT id,?,?,?,?,1 FROM accounts WHERE email=? AND id!='admin' AND NOT EXISTS(SELECT 1 FROM agency_clients WHERE client=accounts.id) ON CONFLICT(owner) DO UPDATE SET name=excluded.name,initials=excluded.initials,tone=excluded.tone,rate=excluded.rate RETURNING owner",name,initials,d.tone,d.rate,email).first()
  return result?json(result):bad('Choose an existing independent client account.')
 }
 if(admin&&d.action==='index')return json({agencies:await all('SELECT g.*,a.email FROM agencies g JOIN accounts a ON a.id=g.owner ORDER BY g.name')})
 const g=await q('SELECT * FROM agencies WHERE owner=?',owner).first()
 if(!g)return bad('Agency access unavailable.',403)
 if(!admin){
  const account=await q('SELECT a.*,s.pay,s.paidUntil FROM accounts a LEFT JOIN subscriptions s ON s.client=a.id WHERE a.id=?',user).first()
  if(!g.enabled||!account||!detail(account).active)return bad('Agency access paused.',403)
 }
 if(d.action==='view'){
  const clients=await all("SELECT a.name,a.plan,m.client,m.price,m.plan agreed,a.enabled,a.renew,s.pay,s.paidUntil,t.ends FROM agency_clients m JOIN accounts a ON a.id=m.client LEFT JOIN subscriptions s ON s.client=a.id LEFT JOIN trial_requests t ON t.id=a.id WHERE m.owner=? ORDER BY a.name",owner)
  for(const c of clients){
   c.active=detail(c).active
   c.trial=!c.pay&&c.ends===c.renew&&c.plan==='Starter'
   c.monthly=c.trial?0:c.pay||c.plan!==c.agreed?plans[c.plan][0]:c.price
  }
  const summary=await q('SELECT coalesce(sum(r.paise),0) gross,coalesce(sum(k.commission),0) earned,coalesce(sum(CASE WHEN k.paid IS NULL THEN k.commission ELSE 0 END),0) due FROM agency_commissions k JOIN service_cash r USING(reference) WHERE k.owner=? AND r.voided IS NULL',owner).first()
  const entries=await all('SELECT r.at,r.paise,r.voided,k.rate,k.paid,k.commission'+(admin?',k.reference':'')+' FROM agency_commissions k JOIN service_cash r USING(reference) WHERE k.owner=? ORDER BY r.at DESC LIMIT 100',owner)
  return json({agency:g,clients,summary,entries,requests:await all('SELECT * FROM agency_requests WHERE owner=? ORDER BY created DESC',owner)})
 }
 if(d.action==='request'&&!admin){
  const company=clean(d.company)
  if(!company||!/^\w[\w.+-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||!Object.hasOwn(plans,d.plan)||!validPrice(d.price)||d.consent!==true)return bad('Check business, permission, plan and price.')
  if(!await allow(db,'agency:'+owner,30,3600000))return bad('Please try again later.',429)
  await q('INSERT INTO agency_requests VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner,email) DO UPDATE SET company=excluded.company,price=excluded.price,plan=excluded.plan,created=excluded.created,id=excluded.id',crypto.randomUUID(),owner,email,company,d.price,d.plan,now).run()
  return json({ok:true})
 }
 if(!admin)return bad('Admin approval required.',403)
 if(d.action==='toggle')await q('UPDATE agencies SET enabled=? WHERE owner=?',+(d.enabled===true),owner).run()
 else if(d.action==='remove')await q('DELETE FROM agency_clients WHERE owner=? AND client=?',owner,id).run()
 else if(d.action==='decline')await q('DELETE FROM agency_requests WHERE owner=? AND id=?',owner,id).run()
 else if(d.action==='settle'){
  const saved=await q('UPDATE agency_commissions SET paid=? WHERE owner=? AND reference=? AND paid IS NULL AND EXISTS(SELECT 1 FROM service_cash WHERE reference=? AND voided IS NULL) RETURNING reference',now,owner,id,id).first()
  if(!saved)return bad('Already settled or voided.',409)
 }else if(d.action==='assign'){
  const request=id?await q('SELECT * FROM agency_requests WHERE id=? AND owner=?',id,owner).first():null
  if(!g.enabled||d.verified!==true||(id&&!request))return bad('Verify the current request and agency first.')
  const price=request?request.price:d.price,plan=request?request.plan:d.plan
  if(!validPrice(price)||!Object.hasOwn(plans,plan))return bad('Check monthly price and plan.')
  const saved=await q("INSERT INTO agency_clients SELECT a.id,?,?,a.plan FROM accounts a WHERE a.email=? AND a.plan=? AND a.id!='admin' AND NOT EXISTS(SELECT 1 FROM agencies WHERE owner=a.id) AND NOT EXISTS(SELECT 1 FROM subscriptions WHERE client=a.id) ON CONFLICT(client) DO UPDATE SET price=excluded.price,plan=excluded.plan WHERE agency_clients.owner=excluded.owner RETURNING client",owner,price,request?request.email:email,plan).first()
  if(!saved)return bad('Check that the client exists, uses the selected manual plan and is not assigned elsewhere.',409)
  if(request)await q('DELETE FROM agency_requests WHERE id=? AND owner=?',id,owner).run()
 }else return bad('Unknown action.')
 return json({ok:true})
}
