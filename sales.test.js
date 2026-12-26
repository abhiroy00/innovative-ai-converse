import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {sales,receive,intent} from './cloud/sales.js'
import {reconcileQuote} from './cloud/commerce.js'
function setup(t){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('cloud/schema.sql','utf8'))
 t.after(()=>db.close())
 const DB={prepare(q){const s=db.prepare(q);return {bind(...a){return {first:()=>s.get(...a),run:()=>s.run(...a),all:()=>({results:s.all(...a)})}}}},batch:stmts=>stmts.map(s=>s.run())}
 const env={DB}
 const call=async(action,d={},thread='a',id='shop')=>{
  const row=db.prepare('SELECT revision FROM sales_contacts WHERE account=? AND thread=?').get(id,thread)
  return sales(env,{id,active:true},{action,thread,...row,...d})
 }
 const incoming=(text,t='a')=>receive(DB,'shop',t,text,Date.now())
 return {db,env,call,incoming}
}
test('follow-ups cancel on inbound, claim, lost deal and opt out',async t=>{
 const {call,incoming}=setup(t)
 await incoming('Send quote')
 const follow=()=>call('follow',{consent:true,at:Date.now()+3600000})
 const contact=async()=>(await call('board')).contacts[0]
 await follow()
 assert.ok((await contact()).follow)
 await incoming('Budget changed')
 assert.equal((await contact()).follow,0)
 await follow();await call('claim')
 assert.equal((await contact()).follow,0)
 await call('resume');await follow();await call('stage',{stage:'Lost'})
 assert.equal((await contact()).follow,0)
 await incoming('STOP')
 await assert.rejects(call('resume'))
 await assert.rejects(follow())
})
test('slot collisions preserve both original bookings',async t=>{
 const {call,incoming}=setup(t)
 await incoming('call');await incoming('call','b')
 const at=Math.ceil(Date.now()/1800000)*1800000+3600000
 await call('book',{at})
 await call('book',{at:at+1800000},'b')
 await assert.rejects(call('book',{at},'b'))
 assert.equal((await call('board')).slots.length,2)
 await call('cancelSlot')
 await call('book',{at},'b')
 assert.equal((await call('board')).slots.length,1)
})
test('pricing, approval, tenant isolation and verified sandbox collections',async t=>{
 const {call,env,incoming,db}=setup(t)
 await incoming('quote')
 await call('catalog',{items:[{sku:'web',title:'Website',price:100000,stock:5,keywords:'web'}]})
 const d={sku:'web',price:100000,qty:2,scope:'Design only'}
 await assert.rejects(call('draft',{...d,price:20}))
 const {id}=await call('draft',d)
 await assert.rejects(call('draft',d))
 await assert.rejects(call('approve',{quote:id},'a','other'))
 await call('void',{quote:id})
 await assert.rejects(call('approve',{quote:id}))
 const quote=(await call('draft',d)).id
 await call('approve',{quote})
 const issued=await call('documents')
 assert.equal(issued.docs.length,1)
 assert.equal(issued.docs[0].kind,'proforma')
 await call('proforma',{quote})
 assert.equal((await call('documents')).docs[0].number,issued.docs[0].number)
 assert.equal((await call('documents',{},'a','other')).docs.length,0)
 await assert.rejects(call('payment',{quote}))
 env.SALES_TEST_MERCHANTS=JSON.stringify({shop:{key:'rzp_test_example',secret:'test'}})
 const orig=globalThis.fetch
 t.after(()=>globalThis.fetch=orig)
 let item={reference_id:quote,id:'plink_example',short_url:'https://rzp.io/test',amount:200000,amount_paid:50000,currency:'INR',status:'partially_paid'}
 globalThis.fetch=async()=>Response.json(item)
 await call('payment',{quote})
 await assert.rejects(call('payment',{quote}))
 await call('sync',{quote});await reconcileQuote(env,item.id)
 assert.equal((await call('documents')).docs.length,1)
 assert.equal((await call('board')).totals.collected,50000)
 item.currency='USD';await assert.rejects(call('sync',{quote}))
 item={...item,currency:'INR',status:'paid',amount_paid:200000}
 await call('sync',{quote})
 assert.equal((await call('board')).totals.open,0)
 assert.equal((await call('board')).totals.collected,200000)
 await reconcileQuote(env,item.id)
 const {docs}=await call('documents')
 assert.equal(docs.length,2)
 assert.equal(docs.find(x=>x.kind==='proforma').valid,false)
 assert.equal(docs.find(x=>x.kind==='test').valid,true)
 assert.equal(db.prepare('select count(*) n from sales_collections').get().n,2)
})
test('20 synthetic intent examples',()=>{
 const examples=[['quote','quotation please','Need proposal','estimate','कोटेशन'],['meeting','appointment','book a call','Schedule demo','मीटिंग'],['pay now','upi link','advance payment','payment karna hai','payment link'],['Ha','Nahi chahiye','Thanks','Open today?','Delivery time']]
 examples.forEach((items,i)=>items.forEach(s=>assert.equal(intent(s),['Quote','Meeting','Payment',''][i])))
})

test('media requires opt-in, only reviews media once and excludes unavailable products',async t=>{
 const {call,env,db}=setup(t)
 const {inbound}=await import('./cloud/media.js')
 let n=0
 env.AI={run:async(name)=>{n++;return name.includes('whisper')?{text:'15 blue chairs'}:{response:'blue chair'}}}
 const audio={kind:'audio',data:Buffer.from('OggS'+'x'.repeat(24)).toString('base64'),thread:'f'.repeat(64),mid:'c'.repeat(64)}
 await assert.rejects(call('media',audio))
 const audioResult=await call('media',{...audio,consent:true})
 assert.equal(audioResult.check,true)
 const image={kind:'image',consent:true,data:Buffer.from([255,216,255,...new Array(24).fill(0)]).toString('base64')}
 await assert.rejects(call('media',image))
 env.SALES_VISION_ENABLED='yes'
 const item={title:'Blue chair',price:100,keywords:'blue chair',stock:1,sku:'chair'}
 await call('catalog',{items:[item,{...item,sku:'sold',stock:0}]})
 await call('catalog',{items:[{...item,sku:'private'}]},'a','other')
 assert.deepEqual((await call('media',image)).items.map(r=>r.sku),['chair'])
 db.prepare("INSERT INTO accounts(id,name,email,hash,enabled,renew,created) VALUES('shop','Test','shop@example.test','unused',1,?,1)").run(Date.now()+86400000)
 db.exec("INSERT INTO assistants(account,running,updated) VALUES('shop',1,1);INSERT INTO qr_links(account,slot,state) VALUES('shop','session','connected')")
 await inbound(env,'session',audio)
 assert.equal(n,2)
 await assert.rejects(call('enableMedia',{enabled:true,consent:true}))
 env.QR_TEST_MODE='yes'
 await call('enableMedia',{enabled:true,consent:true})
 await inbound(env,'session',audio)
 await inbound(env,'session',audio)
 assert.equal(n,3)
 const row=(await call('board')).contacts[0]
 assert.match(row.latest,/Voice draft/)
 assert.equal(db.prepare('SELECT count(*) n FROM messages').get().n,0)
})

test('opt-out and human requests in English, Hindi and Hinglish',()=>{
 for(const s of ['STOP','opt-out','mat bhejna','message band karo','मैसेज मत भेजो'])assert.equal(intent(s),'Opted out')
 for(const s of ['human','staff se baat karni hai','इंसान से बात करनी है'])assert.equal(intent(s),'Human requested')
})
test('safety counts and emergency pause stay within the signed-in workspace',async t=>{
 const {db,call,incoming,env}=setup(t)
 db.exec("INSERT INTO assistants(account,running,updated) VALUES('shop',1,1),('other',1,1)")
 await incoming('human please')
 await incoming('quote')
 await incoming('stop','b')
 await receive(env.DB,'other','a','stop',Date.now())
 const first=await call('safety')
 assert.equal(first.mode,'setup')
 assert.equal(first.counts.waiting,1)
 assert.equal(first.counts.stopped,1)
 assert.deepEqual(first.queue.map(x=>x.thread),['a'])
 await call('stage',{stage:'Qualified'})
 assert.equal((await call('safety')).counts.waiting,1)
 await call('resume')
 assert.equal((await call('safety')).counts.waiting,0)
 await assert.rejects(call('pauseAll'))
 await call('pauseAll',{confirm:true})
 assert.equal((await call('safety')).requested,false)
 assert.equal(db.prepare("SELECT running FROM assistants WHERE account='other'").get().running,1)
})

import {insights} from './cloud/insights.js'
test('CRM suggestions prefer latest facts, explain scores and suppress stopped leads',()=>{
 const lead={stage:'New',latest:'Website ka quote chahiye, budget 40k hai, within 15 days',reason:'Quote'}
 const result=insights(lead,[{question:'Budget 30k'}])
 assert.equal(result.score,90)
 assert.deepEqual(result.facts,{project:'Website',budget:'budget 40k',deadline:'within 15 days'})
 assert.equal(insights({...lead,optout:1}).score,0)
 assert.equal(insights({...lead,paused:1}).score,0)
 assert.equal(insights({...lead,stage:'Lost'}).score,0)
 assert.equal(insights({...lead,reason:'Payment',stage:'Qualified'}).score,100)
 assert.equal(insights({...lead,latest:'Phone [number]'}).facts.budget,'')
})
import {recordAd} from './cloud/sales.js'
test('imports deduplicate by workspace and review never creates a chat',async t=>{
 const {call,db}=setup(t)
 const items=[{ref:'IM1',product:'Website'}]
 assert.equal((await call('importLeads',{items})).added,1)
 assert.equal((await call('importLeads',{items})).added,0)
 await assert.rejects(call('importLeads',{items:[...items,{}]}))
 await call('reviewLead',{ref:'IM1',done:true})
 assert.equal((await call('sources')).leads[0].done,1)
 assert.equal((await call('sources',{},'a','other')).leads.length,0)
 assert.equal(db.prepare('select count(*) n from sales_contacts').get().n,0)
})
test('first ad retained, balances suppressed on stop, workspace scoped',async t=>{
 const {call,db,env,incoming}=setup(t)
 await incoming('quote')
 for(const source_id of ['bad','123','456'])await recordAd(env.DB,'shop','a',{source_type:'ad',source_id})
 db.exec("INSERT INTO sales_quotes(account,thread,id,expires,amount,status,paid) VALUES('shop','a','x',1,500,'Partial',100),('other','a','y',1,600,'Partial',400)")
 const r=await call('sources')
 assert.equal(r.ads[0].ad,'123')
 assert.equal(r.ads[0].collected,100)
 assert.equal(r.payments[0].balance,400)
 await incoming('stop')
 assert.equal((await call('sources')).payments.length,0)
})
import {snapshot} from './cloud/daily.js'
test('daily job excludes current IST day and is repeatable',async t=>{
 const {env,db,call}=setup(t)
 const end=Math.floor((Date.now()+19800000)/86400000)*86400000-19800000
 for(const at of [end-1,end])db.prepare("INSERT INTO messages(id,account,thread,at,period,question,answer,state) VALUES(?,'shop','a',?,'p','','','sent')").run(String(at),at)
 for(let i=0;i<2;i++)await snapshot(env.DB,end)
 assert.equal(db.prepare('SELECT count(*) n FROM sales_daily').get().n,1)
 const {daily}=await call('sources')
 assert.equal(daily.length,1)
 assert.equal(daily[0].sent,1)
 assert.equal((await call('sources',{},'a','other')).daily.length,0)
})
import {reserveQuote,publicQuote} from './cloud/quotation.js'
test('WhatsApp quote is scoped, one-use, revocable and expires',async t=>{
 const {env,db,call,incoming}=setup(t)
 db.exec("INSERT INTO accounts(id,email,name,hash,enabled,created) VALUES('shop','s@example.org','Test','x',1,0)")
 await incoming('quote','wa_a')
 await call('catalog',{items:[{sku:'web',title:'Website',price:100000,stock:5,keywords:'web'}]})
 const {id:quote}=await call('draft',{sku:'web',price:100000,qty:2,scope:'Design'},'wa_a')
 const queue=()=>call('queueQuote',{confirm:true,quote},'wa_a')
 await assert.rejects(queue())
 await call('approve',{quote},'wa_a')
 await queue()
 await call('unqueue',{quote},'wa_a')
 await queue()
 await assert.rejects(queue())
 const take=(thread,text)=>reserveQuote(env.DB,'shop',thread,text,Date.now(),'msg')
 assert.ok(!await take('wa_b','send quote'))
 assert.ok(!await take('wa_a','do not send quote'))
 const {token}=await take('wa_a','Quotation bhejo')
 assert.ok(!await take('wa_a','send quote'))
 assert.equal((await publicQuote(env.DB,{token})).amount,200000)
 assert.equal((await publicQuote(env.DB,{token,decision:'Accepted'})).decision,'Accepted')
 assert.equal((await publicQuote(env.DB,{token,decision:'Declined'})).decision,'Accepted')
 db.exec('UPDATE sales_quotes SET expires=1')
 assert.ok(!await publicQuote(env.DB,{token}))
})
test('manual private quotation links rotate and void immediately',async t=>{
 const {env,db,call,incoming}=setup(t)
 db.exec("INSERT INTO accounts(id,email,name,hash,enabled,created) VALUES('shop','s@example.org','Test','x',1,0)")
 await incoming('quote')
 await call('catalog',{items:[{sku:'web',title:'Website',price:100000,stock:5,keywords:'web'}]})
 const {id:quote}=await call('draft',{sku:'web',price:100000,qty:2,scope:'Design'})
 await call('approve',{quote})
 const first=await call('shareQuote',{confirm:true,quote})
 const next=await call('shareQuote',{confirm:true,quote})
 assert.ok(!await publicQuote(env.DB,first))
 assert.equal((await publicQuote(env.DB,next)).name,'Test')
 await call('void',{quote})
 assert.ok(!await publicQuote(env.DB,next))
})
import {manageTeam,memberAPI} from './cloud/team.js'
import {reviewLead} from './cloud/insights.js'
test('team access is scoped to assignments and revoked immediately',async t=>{
 const {db,env,incoming}=setup(t)
 const business={id:'shop',active:true,plan:'Business'}
 db.prepare("INSERT INTO accounts(id,email,name,hash,enabled,created,plan,renew) VALUES('shop','s@example.org','Test','x',1,0,'Business',?)").run(Date.now()+86400000)
 await incoming('hello','a');await incoming('quote','b')
 const invite=role=>manageTeam(env.DB,business,{action:'invite',role,name:'Staff'})
 const first=await invite('Agent'),second=await invite('Manager')
 assert.equal(await invite('Agent'),null)
 const password=crypto.randomUUID()
 const api=async(d,sid='')=>memberAPI(env.DB,d,{headers:new Headers({cookie:'__Host-team='+sid})},'test',(data,status,headers)=>({...data,...headers}),(error,status)=>({error,status}),(_,token)=>({token}))
 const join=x=>api({action:'join',member:x.member,invite:x.token,password})
 const a=(await join(first)).token,b=(await join(second)).token
 assert.equal((await join(first)).status,401)
 assert.equal((await api({action:'inbox'},a)).chats.length,0)
 assert.equal((await api({action:'inbox'},b)).chats.length,2)
 const assign={action:'assign',thread:'a',member:first.member}
 assert.ok(!await manageTeam(env.DB,{...business,id:'other'},assign))
 assert.ok(await manageTeam(env.DB,business,assign))
 const list=await api({action:'inbox'},a)
 assert.equal(list.chats.length,1)
 const claim={action:'claim',thread:'b',revision:1}
 assert.equal((await api(claim,a)).status,409)
 assert.ok((await api({...claim,thread:'a'},a)).ok)
 await incoming('stop','a')
 assert.equal((await api({action:'resume',thread:'a',revision:3},a)).status,409)
 await manageTeam(env.DB,business,{action:'remove',member:first.member,confirm:true})
 assert.equal((await api({action:'inbox'},a)).status,401)
 assert.equal((await api({action:'inbox'},b)).chats.length,2)
})
test('sales review respects opt-outs and paused chats',()=>{
 const c={latest:'too expensive, discount milega?',last_in:Date.now()}
 assert.equal(reviewLead(c).kind,'Price objection')
 assert.equal(reviewLead({...c,optout:1}),null)
 assert.equal(reviewLead({...c,paused:1}),null)
 assert.equal(reviewLead({...c,latest:'refund nahi mila'}).priority,1)
 assert.equal(reviewLead({...c,latest:'later'}).kind,'Needs time')
 assert.equal(reviewLead({...c,latest:'ok',stage:'Proposal',last_in:Date.now()-3*86400000}).priority,3)
})
import {ownerReply,safeCommand,sheetData,metrics} from './cloud/growth.js'
import {publicPage} from './cloud/website.js'
test('discount limit and draft amount agree, including rounding',async t=>{
 const {call,incoming}=setup(t)
 await incoming('price high hai')
 await call('catalog',{items:[{sku:'a',title:'Basic',price:9999,stock:2,keywords:'website'}]})
 const d={sku:'a',qty:1,discount:10,price:9999,scope:'First month'}
 await assert.rejects(call('draft',d))
 await call('growthSettings',{discount:10,reminders:true,confirm:true})
 await assert.rejects(call('negotiate',{...d,discount:11}))
 const r=await call('negotiate',d)
 assert.equal(r.amount,9000)
 await call('draft',d)
 assert.equal((await call('board')).quotes[0].amount,r.amount)
})
test('owner command is private, single use and revoked immediately',async t=>{
 const {env,call}=setup(t)
 const {code}=await call('ownerCode',{confirm:true})
 const input='/owner pair '+code
 assert.ok(!safeCommand(input).includes(code))
 const send=(thread,s)=>ownerReply(env.DB,'shop',thread,s)
 assert.match(await send('a',input),/linked/)
 assert.match(await send('b',input),/unavailable/)
 assert.match(await send('a','/owner today'),/active chats/)
 assert.match(await ownerReply(env.DB,'other','a','/owner due'),/unavailable/)
 await call('ownerOff',{confirm:true})
 assert.match(await send('a','/owner month'),/unavailable/)
})
test('report uses only new payment amounts and reminders obey pause, snooze and opt-out',async t=>{
 const {env,db,call,incoming}=setup(t)
 const now=Date.now(),day=86400000
 await incoming('quote')
 await call('growthSettings',{discount:0,reminders:true,confirm:true})
 db.prepare("INSERT INTO sales_quotes(account,id,thread,amount,paid,status,at,expires) VALUES('shop','abc','a',10000,7000,'Partial',?,?)").run(now-day,now+day)
 const insert=db.prepare("INSERT INTO sales_collections VALUES('shop','abc',?,?)")
 insert.run(5000,now-9*day);insert.run(7000,now-1000)
 const r=await metrics(env.DB,'shop',7,now)
 assert.equal(r.currentTotal,2000)
 assert.equal(r.previousTotal,5000)
 assert.equal(r.trend[0].total,2000)
 assert.equal((await call('growth')).due[0].balance,3000)
 await call('reviewBalance',{quote:'abc',hours:6,paid:7000,confirm:true})
 assert.equal((await call('growth')).due.length,0)
 db.exec('UPDATE sales_quotes SET paid=8000')
 assert.equal((await call('growth')).due.length,1)
 await call('claim')
 assert.equal((await call('growth')).due.length,0)
 await call('resume');await incoming('STOP')
 assert.equal((await call('growth')).due.length,0)
})
test('sheet sync excludes private text, other workspaces, opt outs and revoked keys',async t=>{
 const {env,db,call,incoming}=setup(t)
 db.prepare("INSERT INTO accounts(id,email,name,hash,enabled,created,renew) VALUES('shop','x@test','Test','x',1,0,?)").run(Date.now()+86400000)
 await incoming('private text');await incoming('stop','b')
 await receive(env.DB,'other','x','private',Date.now())
 const {token}=await call('sheetKey',{confirm:true})
 const result=await sheetData(env.DB,token)
 assert.equal(result.rows.length,2)
 assert.ok(!JSON.stringify(result).includes('private'))
 await call('sheetOff',{confirm:true})
 assert.equal(await sheetData(env.DB,token),null)
})
test('website import accepts only public https URLs without sensitive query strings',()=>{
 for(const u of ['file:///tmp/x','https://localhost/','https://127.0.0.1/','https://192.168.0.1/','https://abc.test/','https://example.com/?key=value','https://user:pass@example.com'])assert.throws(()=>publicPage(u))
 assert.equal(publicPage('https://example.com/services').pathname,'/services')
})
