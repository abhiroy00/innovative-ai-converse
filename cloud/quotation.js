import {hash,random} from './common.js'
export async function reserveQuote(db,account,thread,text,at,mid){
 if(!/^(?:please\s+)?(?:(?:send|share)(?: me)?(?: the| my)? (?:quote|quotation)|(?:quote|quotation)(?: please| bhej do| bhejo| send karo| share karo| भेजो))[.!? ]*$/i.test(text.trim()))return
 const token=random()
 const row=await db.prepare("UPDATE sales_delivery SET digest=?,mid=?,state='Sending' WHERE state='Queued' AND queued<=? AND quote IN (SELECT q.id FROM sales_quotes q JOIN sales_contacts c ON c.account=q.account AND c.thread=q.thread WHERE q.account=? AND q.thread=? AND q.status='Approved' AND q.expires>? AND c.optout=0 AND c.paused=0 AND c.stage NOT IN ('Lost','Won')) RETURNING quote").bind(await hash(token),mid,at+999,account,thread,Date.now()).first()
 if(row)return {id:row.quote,token}
}
export async function publicQuote(db,d){
 if(typeof d.token!=='string'||!/^[a-f0-9]{64}$/.test(d.token))return null
 const digest=await hash(d.token)
 const valid="SELECT q.id FROM sales_quotes q JOIN accounts a ON a.id=q.account WHERE a.enabled=1 AND q.expires>? AND q.status IN ('Approved','Awaiting','Partial','Paid','Creating')"
 if(d.decision!==undefined){
  if(!['Accepted','Declined'].includes(d.decision))return null
  await db.prepare("UPDATE sales_delivery SET decision=?,decided=? WHERE digest=? AND decision IS NULL AND quote IN ("+valid+" AND q.status='Approved')").bind(d.decision,Date.now(),digest,Date.now()).run()
 }
 return db.prepare("SELECT q.id,q.description,q.amount,q.expires,q.status,a.name,d.decision FROM sales_delivery d JOIN sales_quotes q ON q.id=d.quote JOIN accounts a ON a.id=q.account WHERE d.digest=? AND q.id IN ("+valid+")").bind(digest,Date.now()).first()
}
