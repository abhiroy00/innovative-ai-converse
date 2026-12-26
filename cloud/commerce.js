import {priceFor} from './growth.js'
import {issue} from './documents.js'
import {random,hash} from './common.js'
import {sql,requireSales as check,event} from './sales.js'
const day=86400000
function merchant(env,id){
 const cfg=JSON.parse(env.SALES_TEST_MERCHANTS||'{}')[id]
 check(cfg?.key?.startsWith('rzp_test_')&&cfg.secret,'No Razorpay test merchant configured for this workspace.')
 return cfg
}
async function provider(cfg,path,body){
 const r=await fetch('https://api.razorpay.com/v1/payment_links'+path,{method:body?'POST':'GET',headers:{Authorization:'Basic '+btoa(cfg.key+':'+cfg.secret),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8000),redirect:'error'})
 check(r.ok,'Sandbox request failed. Check the merchant console before retrying.')
 return r.json()
}
export async function reconcileQuote(env,remote){
 if(!/^plink_\w+$/.test(remote))return false
 const db=env.DB
 const quote=await sql(db,'SELECT * FROM sales_quotes WHERE remote=?',remote).first()
 if(!quote)return false
 const item=await provider(merchant(env,quote.account),'/'+remote)
 const value=item.amount_paid
 check(item.id===remote&&item.reference_id===quote.id&&item.currency==='INR'&&item.amount===quote.amount&&Number.isSafeInteger(value)&&value>=quote.paid&&value<=quote.amount,'Payment details do not match.')
 if(!value||value===quote.paid)return false
 const full=value===quote.amount
 check(item.status===(full?'paid':'partially_paid'))
 const args=[quote.account,quote.id,value]
 await db.batch([
  sql(db,'INSERT OR IGNORE INTO sales_collections VALUES(?,?,?,?)',...args,Date.now()),
  sql(db,"UPDATE sales_quotes SET paid=?,status=? WHERE account=? AND id=? AND paid<?",value,full?'Paid':'Partial',...args),
  ...(full?[issue(db,quote.account,quote.id,'test',Date.now()),sql(db,"UPDATE sales_contacts SET follow=0,revision=revision+1 WHERE account=? AND thread=? AND follow>0 AND EXISTS (SELECT 1 FROM sales_quotes WHERE id=? AND paid=? AND status='Paid')",quote.account,quote.thread,quote.id,value)]:[])
 ])
 return true
}
export async function commerce(env,c,contact,d){
 const db=env.DB,id=c.id,t=contact.thread,now=Date.now()
 const q=(s,...a)=>sql(db,s,id,t,...a)
 check(c.active,'Active plan required.')
 if(d.action==='book'){
  check(Number.isSafeInteger(d.at)&&d.at>now&&d.at<now+day*365&&d.at%1800000===0,'Choose a future half-hour slot.')
  const slot=await q('INSERT OR IGNORE INTO sales_slots VALUES(?,?,?) ON CONFLICT(account,thread) DO UPDATE SET start=excluded.start RETURNING start',d.at).first()
  check(slot,'This slot has already been booked.')
  await event(db,id,t,'Booked',new Date(d.at).toISOString()).run()
  return {ok:true}
 }
 if(d.action==='cancelSlot'){
  await q('DELETE FROM sales_slots WHERE account=? AND thread=?').run()
  await event(db,id,t,'Booking cancelled').run()
  return {ok:true}
 }
 if(d.action==='draft'){
  const item=await sql(db,'SELECT * FROM sales_catalog WHERE account=? AND sku=?',id,d.sku).first()
  check(item&&Number.isInteger(d.qty)&&d.qty>0&&d.qty<=Math.min(1000,item.stock)&&d.price===item.price,'Check the current rate and availability.')
  check(typeof d.scope==='string'&&d.scope.length<=500)
  const discount=d.discount??0
  const cap=discount?(await sql(db,'SELECT discount FROM sales_tools WHERE account=?',id).first())?.discount||0:0
  const amount=priceFor(item.price*d.qty,discount,cap)
  const description=item.title+' × '+d.qty+' @ INR '+(item.price/100).toFixed(2)+(discount?' · '+discount+'% discount':'')+'\n'+d.scope.trim()
  const result=await q("INSERT OR IGNORE INTO sales_quotes(account,thread,id,at,expires,description,amount,status) VALUES(?,?,?,?,?,?,?,'Draft') RETURNING id",crypto.randomUUID(),now,now+7*day,description,amount).first()
  check(result,'Close or void the current quote before creating a revision.')
  return result
 }
 const row=await q('SELECT * FROM sales_quotes WHERE account=? AND thread=? AND id=?',d.quote).first()
 check(row,'Quote unavailable.')
 if(d.action==='shareQuote'){
  check(d.confirm===true&&!contact.optout&&!contact.paused&&!['Won','Lost'].includes(contact.stage))
  const token=random()
  check(await sql(db,"INSERT INTO sales_delivery(quote,queued,digest,state) SELECT id,?,?,'Private link' FROM sales_quotes WHERE account=? AND thread=? AND id=? AND status='Approved' AND expires>? ON CONFLICT(quote) DO UPDATE SET digest=excluded.digest WHERE sales_delivery.state='Private link' AND sales_delivery.decision IS NULL RETURNING quote",now,await hash(token),id,t,row.id,now).first(),'Refresh to check the quote status.')
  return {token}
 }
 if(d.action==='proforma'){
  check(row.status==='Approved'&&row.expires>now)
  await issue(db,id,row.id,'proforma',now).run()
  check(await sql(db,"SELECT number FROM sales_documents WHERE account=? AND quote=? AND kind='proforma'",id,row.id).first(),'This quote is no longer eligible.')
  return {ok:true}
 }
 if(d.action==='queueQuote'){
  check(d.confirm===true&&t.startsWith('wa_')&&!contact.paused&&!contact.optout&&!['Won','Lost'].includes(contact.stage),'An active Meta chat and confirmation are required.')
  check(await sql(db,"INSERT OR IGNORE INTO sales_delivery(quote,queued) SELECT id,? FROM sales_quotes WHERE account=? AND thread=? AND id=? AND status='Approved' AND expires>? RETURNING quote",now,id,t,row.id,now).first(),'Approve the quote first or refresh its status.')
  return {ok:true}
 }
 if(d.action==='unqueue'){
  check(await q("DELETE FROM sales_delivery WHERE quote IN (SELECT id FROM sales_quotes WHERE account=? AND thread=? AND id=?) AND state='Queued' RETURNING quote",row.id).first())
  return {ok:true}
 }
 if(['approve','void'].includes(d.action)){
  check(d.action==='void'||row.status==='Draft'&&row.expires>now)
  const next=d.action==='approve'?'Approved':'Void'
  const update=sql(db,"UPDATE sales_quotes SET status=? WHERE account=? AND thread=? AND id=? AND (status='Draft' OR (status='Approved' AND ?='Void')) AND NOT EXISTS(SELECT 1 FROM sales_delivery WHERE quote=sales_quotes.id AND state='Sending')",next,id,t,row.id,next)
  const [changed]=await db.batch(next==='Approved'?[update,issue(db,id,row.id,'proforma',now)]:[update])
  check(changed.meta?.changes??changed.changes)
  await event(db,id,t,next,row.id).run()
  return {ok:true}
 }
 if(d.action==='payment'){
  const cfg=merchant(env,id)
  check(!contact.optout&&row.expires>now+1200000&&row.status==='Approved')
  check(await q("UPDATE sales_quotes SET status='Creating' WHERE account=? AND thread=? AND id=? AND status='Approved' AND NOT EXISTS(SELECT 1 FROM sales_delivery WHERE quote=sales_quotes.id AND (state IN ('Queued','Sending') OR decision='Declined')) RETURNING id",row.id).first())
  const result=await provider(cfg,'',{amount:row.amount,currency:'INR',reference_id:row.id,description:'Quote '+row.id,accept_partial:true,expire_by:Math.floor(row.expires/1000),notify:{sms:false,email:false}})
  check(/^plink_\w+$/.test(result.id)&&/^https:\/\/rzp\.io\//.test(result.short_url)&&result.reference_id===row.id)
  await sql(db,"UPDATE sales_quotes SET remote=?,url=?,status='Awaiting' WHERE account=? AND id=?",result.id,result.short_url,id,row.id).run()
  return {ok:true}
 }
 if(d.action==='sync'&&row.remote){
  await reconcileQuote(env,row.remote)
  return {ok:true}
 }
 check(false)
}
