import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {onRequest} from './functions/api/[[path]].js'
import {pass,faq,hash} from './cloud/common.js'
test('admin, cloud CRM and client access are isolated',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('./cloud/schema.sql','utf8'))
 const password=crypto.randomUUID()
 db.prepare("insert into accounts(id,email,name,hash,created) values('admin','owner','Owner',?,1)").run(await pass(password))
 const DB={prepare(q){const s=db.prepare(q);return {bind(...a){return {first:()=>s.get(...a),run:()=>s.run(...a),all:()=>({results:s.all(...a)})}}}},batch(stmts){return stmts.map(s=>s.run())}}
 const env={DB,QR_TEST_MODE:'yes'}
 const origin='https://example.test'
 const call=(path,d={},cookie='',from=origin)=>onRequest({request:new Request(origin+'/api/'+path,{method:'POST',body:JSON.stringify(d),headers:{cookie,origin:from,'X-Local':'1'}}),env})
 assert.equal((await call('desk')).status,401)
 assert.equal((await call('login',{password},'','https://wrong.test')).status,403)
 assert.equal((await call('login',{password:'incorrect'})).status,401)
 const auth=await call('login',{password})
 assert.equal(auth.status,200)
 const cookie=auth.headers.get('set-cookie').split(';')[0]
 assert.equal((await call('lead',{stage:'New',name:'Example',value:50},cookie)).status,200)
 assert.equal(Object.keys((await (await call('desk',{},cookie)).json()).records).length,1)
 const inquiry={name:'Shop',email:'shop@example.test',plan:'Growth',consent:true,value:1}
 assert.equal((await call('enquiry',{...inquiry,consent:false})).status,400)
 assert.equal((await call('enquiry',{...inquiry,plan:'Free'})).status,400)
 for(let i=0;i<2;i++)assert.equal((await call('enquiry',inquiry)).status,200)
 const requests=Object.values((await (await call('desk',{},cookie)).json()).records).filter(r=>r.email===inquiry.email)
 assert.equal(requests.length,1)
 assert.equal(requests[0].value,5999)
 assert.equal(requests[0].stage,'New')
 assert.equal(db.prepare("SELECT count(*) n FROM accounts").get().n,1)
 const fixture={enabled:true,email:'pilot@example.test',name:'Pilot',password:crypto.randomUUID(),plan:'Growth',until:'2099-01-01',faq:'hours | Open 9 to 5'}
 assert.equal((await call('clients/save',fixture,cookie)).status,200)
 const guest=await call('portal/login',fixture)
 const key=guest.headers.get('set-cookie').split(';')[0]
 assert.equal((await call('clients/list',{},key)).status,401)
 assert.equal((await call('portal/me',{},cookie)).status,401)
 assert.equal((await (await call('portal/preview',{text:'hours'},key)).json()).answer,'Open 9 to 5')
 const assistant=(action,persona)=>call('portal/assistant',{action,persona},key)
 assert.equal((await assistant('save','Friendly')).status,200)
 assert.equal((await assistant('start')).status,400)
 assert.equal((await call('portal/link/start',{},key)).status,503)
 Object.assign(env,{META_APP_SECRET:'mock',META_VERIFY_TOKEN:'mock',META_THREAD_KEY:'mock',META_GRAPH_VERSION:'v25.0',META_APP_ID:'123456',META_CONFIG_ID:'123456',META_TOKEN_KEY:crypto.randomUUID()})
 const {nonce}=await (await call('portal/link/start',{},key)).json()
 const payload={nonce,code:'mock',phone:'1234567',waba:'7654321'}
 const orig=globalThis.fetch
 try{
  globalThis.fetch=async url=>Response.json(url.includes('/oauth/')?{access_token:'mock-token'}:url.includes('/phone_numbers')?{data:[{id:payload.phone,platform_type:'CLOUD_API',is_on_biz_app:true}]}:{success:true})
  assert.equal((await call('portal/link/finish',payload,key)).status,200)
  assert.equal((await call('portal/link/finish',payload,key)).status,400)
  assert.ok(!db.prepare('SELECT secret FROM connections').get().secret.includes('mock-token'))
  const result=(await (await assistant('start')).json()).client.assistant
  assert.equal(result.persona,'Friendly')
  assert.equal(result.running,true)
  assert.equal((await (await assistant('pause')).json()).client.assistant.running,false)
  assert.equal((await (await call('portal/link/remove',{},key)).json()).client.assistant.linked,false)
 }finally{globalThis.fetch=orig}
 const runner=(action,data={},token='a'.repeat(64))=>onRequest({env,request:new Request(origin+'/api/runner',{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify({action,...data})})})
 db.prepare('INSERT INTO qr_host VALUES(1,?,0)').run(await hash('a'.repeat(64)))
 assert.equal((await runner('poll',{},'b'.repeat(64))).status,403)
 await runner('poll')
 const qr=async(action,k=key)=>(await call('portal/qr',{action},k)).json()
 db.prepare('UPDATE accounts SET phone=? WHERE email=?').run('123456789',fixture.email)
 assert.equal((await call('portal/qr',{action:'start'},key)).status,409)
 assert.equal((await (await call('portal/me',{},key)).json()).client.assistant.metaAssigned,true)
 db.prepare('UPDATE accounts SET phone=NULL WHERE email=?').run(fixture.email)
 delete env.QR_TEST_MODE
 assert.equal(db.prepare('SELECT count(*) n FROM qr_access').get().n,0)
 assert.equal((await runner('poll')).status,200)
 assert.equal((await (await call('portal/me',{},key)).json()).client.assistant.qrTest,true)
 const number='919876543210'
 assert.equal((await call('portal/qr',{action:'phone',number:'12'},key)).status,400)
 const pending=await (await call('portal/qr',{action:'phone',number},key)).json()
 assert.equal(pending.state,'phone')
 assert.ok(!JSON.stringify(pending).includes(number))
 const phoneSlot=(await (await runner('poll')).json()).slots[0]
 assert.equal(phoneSlot.number,number)
 await runner('state',{slot:phoneSlot.slot,state:'code',code:'ABCD1234'})
 assert.equal((await qr('status')).code,'ABCD1234')
 const separate=(await call('portal/login',fixture)).headers.get('set-cookie').split(';')[0]
 assert.equal((await qr('status',separate)).code,null)
 assert.equal((await call('portal/login',fixture)).status,409)
 assert.equal((await qr('start',separate)).state,'code')
 assert.equal((await qr('status')).code,'ABCD1234')
 await call('portal/logout',{},separate)
 assert.equal((await qr('start')).state,'starting')
 const switched=(await (await runner('poll')).json()).slots[0]
 assert.notEqual(switched.slot,phoneSlot.slot)
 assert.equal((await runner('state',{slot:phoneSlot.slot,state:'code',code:'ABCD1234'})).status,403)
 assert.equal((await (await call('portal/qr',{action:'phone',number},key)).json()).state,'phone')
 await qr('remove')
 assert.equal((await qr('start')).state,'starting')
 const {slot}=(await (await runner('poll')).json()).slots[0]
 const image='data:image/png;base64,AAAA'
 await runner('state',{slot,state:'scan',image})
 assert.equal((await qr('status')).image,image)
 assert.equal((await runner('state',{slot,state:'relink'})).status,200)
 assert.equal((await qr('start')).state,'starting')
 const retrySlot=(await (await runner('poll')).json()).slots[0].slot
 await runner('state',{slot:retrySlot,state:'connected',device:'b'.repeat(64)})
 assert.equal((await qr('status')).linked,true)
 await runner('state',{slot:retrySlot,state:'relink'})
 assert.equal((await qr('status')).relink,true)
 db.prepare("UPDATE qr_links SET slot=?,state='scan',device=NULL,expires=?,image=? WHERE slot=?").run(slot,Date.now()+90000,image,retrySlot)
 db.exec('DELETE FROM qr_access')
 assert.equal((await qr('status')).state,'blocked')
 env.QR_TEST_MODE='yes'
 const another={...fixture,email:'another@example.test'}
 await call('clients/save',another,cookie)
 const second=(await call('portal/login',another)).headers.get('set-cookie').split(';')[0]
 assert.equal((await qr('status',second)).state,'idle')
 const otherLogin=(await call('portal/login',fixture)).headers.get('set-cookie').split(';')[0]
 assert.ok(!(await qr('status',otherLogin)).image)
 await runner('state',{slot,state:'connected',device:'b'.repeat(64)})
 delete env.QR_TEST_MODE
 assert.equal((await (await runner('poll')).json()).slots.length,0)
 db.prepare('INSERT INTO qr_restore VALUES(?)').run(slot)
 assert.equal((await (await runner('poll')).json()).slots[0].slot,slot)
 assert.equal((await qr('status')).linked,true)
 assert.equal((await runner('reply',{slot})).status,403)
 // A separate relink window follows the six first-time pairing attempts.
 assert.equal(db.prepare("SELECT sum(n) n FROM counters WHERE k LIKE 'link:%'").get().n,6)
 db.exec("DELETE FROM counters WHERE k LIKE 'link:%'")
 await runner('state',{slot,state:'relink'})
 assert.equal((await qr('status')).relink,true)
 assert.equal((await (await runner('poll')).json()).slots.length,0)
 await qr('start')
 const fresh=(await (await runner('poll')).json()).slots[0]
 assert.ok(fresh.gen&&!fresh.device)
 await runner('state',{slot,state:'scan',image})
 assert.equal((await qr('status')).image,image)
 assert.ok(!(await (await runner('state',{slot,state:'connected',device:'a'.repeat(64)})).json()).accepted)
 await qr('remove')
 assert.equal((await qr('status')).relink,true)
 await qr('start')
 assert.notEqual((await (await runner('poll')).json()).slots[0].gen,fresh.gen)
 await runner('state',{slot,state:'connected',device:'b'.repeat(64)})
 env.QR_TEST_MODE='yes'
 assert.equal((await qr('status')).linked,true)
 assert.equal((await assistant('start')).status,200)
 db.exec('DROP TABLE client_notes')
 const knowledge=(data,k=key)=>call('portal/knowledge',data,k)
 assert.equal((await knowledge({action:'read'},cookie)).status,401)
 assert.equal((await knowledge({action:'save',body:'x'.repeat(12001),version:0})).status,400)
 assert.equal((await (await knowledge({action:'read'})).json()).version,0)
 const draft={action:'save',body:'delivery shipping | Free delivery in Jaipur.',version:0}
 assert.equal((await knowledge(draft)).status,200)
 assert.equal((await knowledge(draft)).status,409)
 assert.equal((await (await knowledge({action:'read'},second)).json()).body,'')
 assert.equal((await (await call('portal/preview',{text:'delivery',notes:'Delivery | Draft only'},key)).json()).answer,'Draft only')
 assert.equal((await (await call('portal/preview',{text:'delivery'},key)).json()).answer,'Free delivery in Jaipur.')
 const msg={slot,mid:'c'.repeat(64),thread:'d'.repeat(64),text:'hours'}
 assert.equal((await (await runner('reply',msg)).json()).reply,'Open 9 to 5')
 assert.ok(!(await (await runner('reply',msg)).json()).reply)
 await runner('receipt',{...msg,sent:true})
 assert.equal((await (await call('portal/me',{},second)).json()).events.length,0)
 assert.equal((await (await call('portal/me',{},key)).json()).client.used,1)
 const anotherMessage={...msg,mid:'e'.repeat(64),text:'shipping'}
 assert.equal((await (await runner('reply',anotherMessage)).json()).reply,'Free delivery in Jaipur.')
 assert.equal((await knowledge({action:'save',body:'',version:1})).status,200)
 const salesCall=(body,session=key)=>call('portal/sales',body,session)
 const board=async()=>await (await salesCall({action:'board'})).json()
 const act=async(action,extra={})=>{
  const {thread,revision}=(await board()).contacts[0]
  return salesCall({thread,revision,action,...extra})
 }
 const pendingQuote={...msg,mid:'1'.repeat(64),preflight:true,text:'Please send a quote'}
 await runner('reply',pendingQuote)
 assert.equal((await board()).contacts[0].reason,'Quote')
 const row=(await board()).contacts[0]
 assert.equal((await salesCall({action:'history',thread:row.thread},second)).status,400)
 assert.equal((await salesCall({action:'board'},cookie)).status,401)
 assert.equal((await act('claim')).status,200)
 assert.equal((await (await runner('authorize',pendingQuote)).json()).allowed,false)
 assert.equal((await salesCall({action:'resume',thread:row.thread,revision:row.revision})).status,400)
 assert.equal((await act('resume')).status,200)
 await act('memory',{memory:'Website budget 30k'})
 await act('memory',{memory:'Website budget 40k'})
 let system=''
 env.AI={run:async(model,input)=>{system=input.messages[0].content;return {response:'Hello'}}}
 const nextMsg={...pendingQuote,mid:'2'.repeat(64),text:'Timeline?'}
 await runner('reply',nextMsg)
 assert.match(system,/40k/);assert.doesNotMatch(system,/30k/)
 const groups=async(body={},k=key)=>(await call('portal/groups',body,k)).json()
 await groups({action:'sync'})
 const sync=(await (await runner('poll')).json()).slots[0].sync
 const gid='9'.repeat(64)
 await runner('groupList',{slot,sync,groups:[{gid,title:'Studio'}]})
 assert.equal((await groups()).groups[0].enabled,0)
 assert.equal((await groups({},second)).groups.length,0)
 const gm={slot,gid,mid:'8'.repeat(64),text:'hours',mentioned:true}
 const groupReply=async d=>(await runner('groupReply',d)).json()
 assert.ok(!(await groupReply(gm)).reply)
 await groups({action:'save',gid,enabled:true,confirm:true,guide:'Public guide',revision:0})
 assert.ok(!(await groupReply({...gm,mentioned:false})).reply)
 assert.ok((await groupReply(gm)).reply)
 assert.match(system,/Public guide/);assert.doesNotMatch(system,/40k|Open 9 to 5/)
 assert.ok(!(await groupReply({...gm,mid:'7'.repeat(64)})).reply)
 await groups({action:'save',gid,enabled:false,guide:'',revision:1})
 assert.equal((await (await runner('groupAuthorize',gm)).json()).allowed,false)
 await groups({action:'save',gid,enabled:true,confirm:true,guide:'',revision:2})
 db.prepare("UPDATE messages SET at=at-61000 WHERE thread=?").run('group_'+gid)
 const freshGroup={...gm,mid:'6'.repeat(64)}
 assert.ok((await groupReply(freshGroup)).reply)
 assert.equal((await (await runner('groupAuthorize',freshGroup)).json()).allowed,true)
 assert.equal((await (await runner('groupAuthorize',freshGroup)).json()).allowed,false)
 await runner('receipt',{...freshGroup,sent:true})
 await groupReply({...gm,text:'STOP',mid:'5'.repeat(64)})
 assert.equal((await groups()).groups[0].enabled,0)
 db.prepare('INSERT INTO group_defaults VALUES(?)').run(slot)
 const polled=(await (await runner('poll',{groupMentions:true})).json()).slots[0]
 assert.equal(polled.all,true)
 assert.deepEqual(polled.groups,[gid])
 assert.equal((await groups()).ready,true)
 const newGroup={...gm,gid:'1'.repeat(64),mid:'4'.repeat(64)}
 assert.ok(!(await groupReply({...newGroup,mentioned:false})).reply)
 assert.ok((await groupReply(newGroup)).reply)
 assert.equal((await groups()).groups.find(g=>g.gid===gid).enabled,0)
 assert.equal((await (await runner('authorize',nextMsg)).json()).allowed,true)
 assert.ok(!(await (await runner('authorize',nextMsg)).json()).allowed)
 await act('memory',{memory:''})
 assert.equal((await board()).contacts[0].memory,'')
 const topic=(await board()).gaps[0].topic
 assert.equal((await salesCall({action:'faq',topic,keywords:'quote',answer:'Quotes take two days.'})).status,200)
 assert.match((await (await knowledge({action:'read'})).json()).body,/Quotes/)
 assert.equal((await salesCall({action:'undo'})).status,200)
 assert.equal((await (await knowledge({action:'read'})).json()).body,'')
 await assistant('pause')
 assert.ok(!(await (await runner('reply',{...msg,mid:'e'.repeat(64)})).json()).reply)
 await qr('remove')
 assert.equal((await (await runner('poll')).json()).slots.length,0)
 assert.equal((await call('password',{current:password,password:crypto.randomUUID()},cookie)).status,200)
 assert.equal((await call('desk',{},cookie)).status,401)
 const url='https://innovativeais.com/contact.php'
 const ref=await hash(url)
 env.ASSETS={fetch:r=>new URL(r.url).pathname==='/facts/'+ref+'.json'?Response.json({url,title:'Contact',chunks:['Example']}):new Response(null,{status:404})}
 env.AI={run:async(model,input)=>({response:input.messages[0].content.includes('Example')?'Grounded':'bad'})}
 assert.equal((await (await call('ask',{url,part:0,message:'Address?'})).json()).reply,'Grounded')
 assert.equal((await (await call('ask',{url:'https://other.test/',part:0,message:'Address?'})).json()).reply,null)
 assert.equal(faq('booking appointment | Book\ncancel appointment | Cancel','appointment'),'Could you share more detail or ask for a team member?')
})
test('webhooks reject unsigned events, count one accepted message and reconcile subscription',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('./cloud/schema.sql','utf8'))
 const DB={prepare(q){const s=db.prepare(q);return {bind(...a){return {first:()=>s.get(...a),run:()=>s.run(...a),all:()=>({results:s.all(...a)})}}}}}
 const env={DB,META_APP_SECRET:'mock1',META_VERIFY_TOKEN:'mock2',META_THREAD_KEY:'mock3',META_ACCESS_TOKEN:'mock4',META_GRAPH_VERSION:'v25.0',RZ_KEY_ID:'rzp_test_mock',RZ_KEY_SECRET:'mock',RZ_WEBHOOK_SECRET:'mock5',RZ_PLAN_STARTER:'plan_test'}
 db.prepare("INSERT INTO accounts(id,email,name,hash,plan,phone,faq,enabled,renew,created) VALUES('tenant','test@example.invalid','Example','unused','Starter','1234567','hours | Open at ten',1,?,1)").run(Date.now()+86400000)
 db.prepare("INSERT INTO assistants(account,persona,running,updated) values('tenant','Friendly',1,1)").run()
 let sent=0
 const provider=globalThis.fetch
 t.after(()=>globalThis.fetch=provider)
 globalThis.fetch=async (url,init)=>{
  if(url.includes('graph.facebook.com')){
   sent++;assert.match(init.body,/Open at ten/);return Response.json({messages:[{id:'m1'}]})
  }
  if(url.includes('/plans/'))return Response.json({item:{amount:299900,currency:'INR'},period:'monthly',interval:1})
  return Response.json({id:'sub_test',plan_id:'plan_test',current_end:Math.floor(Date.now()/1000)+9000,paid_count:1,status:'active',short_url:'https://example.invalid/pay'})
 }
 const {createHmac}=await import('node:crypto')
 const post=(name,body,secret)=>{
  const data=JSON.stringify(body)
  const mac=createHmac('sha256',secret).update(data).digest('hex')
  return onRequest({env,request:new Request('https://example.test/api/hooks/'+name,{method:'POST',body:data,headers:{'x-hub-signature-256':'sha256='+mac,'x-razorpay-signature':mac}})})
 }
 const msg={id:'abc',from:'919999999999',timestamp:Math.floor(Date.now()/1000),type:'text',text:{body:'hours'}}
 const event={entry:[{changes:[{value:{metadata:{phone_number_id:'1234567'},messages:[msg,msg]}}]}]}
 assert.equal((await post('meta',event,'wrong')).status,403)
 assert.equal((await post('meta',event,'mock1')).status,200)
 assert.equal(sent,1);assert.equal(db.prepare('SELECT state FROM messages').get().state,'sent')
 db.prepare("UPDATE assistants SET running=0 WHERE account='tenant'").run()
 msg.id='stop-1';msg.text.body='please stop'
 await post('meta',event,'mock1')
 db.prepare("UPDATE assistants SET running=1 WHERE account='tenant'").run()
 msg.id='later-1';msg.text.body='hours'
 await post('meta',event,'mock1')
 assert.equal(sent,1)
 assert.equal(db.prepare('SELECT optout FROM sales_contacts').get().optout,1)
 const {checkout}=await import('./cloud/providers.js')
 assert.equal(await checkout(env,'tenant'),true)
 assert.equal(await checkout(env,'tenant'),false)
 assert.equal((await post('razorpay',{payload:{subscription:{entity:{id:'sub_test'}}}},'mock5')).status,200)
 assert.equal(db.prepare('SELECT pay FROM subscriptions').get().pay,'active')
})

import {compose} from './cloud/assistant.js'
test('short replies respect the previous question and omit role tags',async()=>{
 const c={id:'test',faq:'',previewNotes:''}
 const env={DB:{prepare:()=>({bind:()=>({first:()=>({n:1})})})},AI:{run:async()=>({response:'  [AI assistant] Delivery free hai.'})}}
 const reply=async(text,content)=>(await compose(env,c,'Friendly',text,false,[{role:'assistant',content}])).answer
 assert.equal(await reply('Ha','Issue hai ya services jaanni hain?'),'Ji, bataiye.')
 assert.equal(await reply('हाँ','AI assistant'),'जी, बताइए।')
 assert.equal(await reply('Ha','Delivery charges bataun?'),'Delivery free hai.')
})

test('15 concurrent client logins respect plan limits and revocation',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('./cloud/schema.sql','utf8'))
 const DB={prepare(q){const s=db.prepare(q);return {bind(...a){return {first:()=>s.get(...a),run:()=>s.run(...a),all:()=>({results:s.all(...a)})}}}},batch(xs){return xs.map(x=>x.run())}}
 const origin='https://example.test'
 let ip=0
 const call=(route,body={},cookie='')=>onRequest({env:{DB},request:new Request(origin+'/api/'+route,{method:'POST',headers:{origin,cookie,'X-Local':'1','CF-Connecting-IP':'192.0.2.'+(++ip)},body:JSON.stringify(body)})})
 const passphrase=crypto.randomUUID()
 const insert=db.prepare('INSERT INTO accounts(id,email,hash,name,plan,created) VALUES(?,?,?,?,?,1)')
 insert.run('admin','owner',await pass(passphrase),'Owner',null)
 const cookie=r=>r.headers.get('set-cookie').split(';')[0]
 const admin=cookie(await call('login',{password:passphrase}))
 for(const [plan,n] of [['Starter',1],['Growth',2],['Business',3]]){
  const email=plan.toLowerCase()+'@example.test'
  insert.run(plan,email,await pass(passphrase),plan,plan)
  const login=()=>call('portal/login',{email,password:passphrase})
  const results=await Promise.all(Array.from({length:15},login))
  const keys=results.filter(r=>r.ok).map(cookie)
  assert.equal(keys.length,n)
  assert.equal(results.filter(r=>r.status===409).length,15-n)
  const account=(await (await call('portal/me',{},keys[0])).json()).client
  assert.equal(account.sessions,n)
  assert.equal(account.sessionLimit,n)
  const list=(await (await call('portal/devices',{},keys[0])).json()).sessions
  assert.equal(list.length,n)
  assert.ok(list.every(x=>x.seen&&x.device&&!x.token))
  const revoke={action:'revoke',confirm:true,ref:list.find(x=>x.current).ref}
  assert.equal((await call('portal/devices',revoke,keys[0])).status,409)
  assert.equal((await call('clients/devices',{...revoke,id:plan},keys[0])).status,401)
  if(n>1){
   revoke.ref=list.find(x=>!x.current).ref
   assert.equal((await call('clients/devices',{...revoke,id:'Starter'},admin)).status,409)
   const adminMode=n===3
   assert.equal((await call(adminMode?'clients/devices':'portal/devices',{...revoke,id:plan},adminMode?admin:keys[0])).status,200)
   assert.equal((await call('portal/devices',revoke,keys[0])).status,409)
   const active=await Promise.all(keys.map(async k=>(await call('portal/me',{},k)).ok))
   assert.equal(active.filter(Boolean).length,n-1)
   assert.equal(active[0],true)
  }
  assert.equal((await call('clients/reset-sessions',{id:plan,confirm:true},keys[0])).status,401)
  await call('portal/logout-others',{},keys[0])
  for(const k of keys.slice(1))assert.equal((await call('portal/me',{},k)).status,401)
  assert.equal((await call('portal/me',{},keys[0])).status,200)
  assert.equal((await call('clients/reset-sessions',{id:plan,confirm:true},admin)).status,200)
  assert.equal((await call('portal/me',{},keys[0])).status,401)
  assert.ok((await login()).ok)
  if(plan==='Starter'){
   db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash('legacy'),plan,Date.now()+60000)
   assert.equal((await call('portal/me',{},'__Host-client=legacy')).status,401)
  }
 }
})
test('different follow-ups trigger a focused rewrite instead of repeating a pitch',async()=>{
 const c={id:'test',faq:'',previewNotes:''}
 const past='We build websites and apps. Which service do you need?'
 const history=[{role:'user',content:'website chahiye'},{role:'assistant',content:past}]
 let calls=0
 const env={DB:{prepare:()=>({bind:()=>({first:()=>({n:1})})})},AI:{run:async()=>({response:++calls===1?past.toUpperCase():'Restaurant ke liye online orders bhi lene hain?'})}}
 const r=await compose(env,c,'Friendly','Restaurant ke liye',false,history)
 assert.equal(calls,2)
 assert.match(r.answer,/online orders/)
 calls=0
 env.AI.run=async()=>{calls++;return {response:'How can I help you today?'}}
 const price=await compose(env,c,'Friendly','Website ka price kya hai?',false,history)
 assert.equal(calls,2)
 assert.match(price.answer,/rate/)
 assert.equal(price.ai,false)
 const facts=await compose({}, {...c,faq:'hours | 9 to 5'},'','hours again',false,[{role:'assistant',content:'9 to 5'}])
 assert.equal(facts.answer,'9 to 5')
})
test('short pricing questions follow the latest item and explicit switches win',async()=>{
 const c={id:'t',faq:'website price | Website ₹20,000\napp price | App ₹40,000',previewNotes:''}
 const history=[{role:'user',content:'website chahiye'},{role:'assistant',content:'Kitne pages?'}]
 const ask=async text=>(await compose({},c,'',text,false,history)).answer
 assert.equal(await ask('aur price?'),'Website ₹20,000')
 assert.equal(await ask('app price?'),'App ₹40,000')
 history.push({role:'user',content:'actually app chahiye'},{role:'assistant',content:'Android?'})
 assert.equal(await ask('aur cost?'),'App ₹40,000')
})
test('closing turns, repeated questions and unverified quotes',async()=>{
 const c={id:'t',faq:'website price | Website ₹20,000',previewNotes:''}
 let calls=0
 const env={DB:{prepare:()=>({bind:()=>({first:()=>({n:1})})})},AI:{run:async()=>({response:++calls===1?'Sure. Kitne pages chahiye?':'₹50,000 in 5 days'})}}
 const history=[{role:'assistant',content:'Bilkul. Kitne pages chahiye?'}]
 const ask=async text=>(await compose(env,c,'Friendly',text,false,history)).answer
 assert.equal(await ask('thank you'),'You’re welcome!')
 assert.equal(await ask('good night'),'Good night 🌙')
 assert.equal(calls,0)
 assert.equal(await ask('website price?'),'Website ₹20,000')
 assert.equal(calls,2)
})
import {ungrounded} from './cloud/turn.js'
test('price, currency and time units must match the supplied facts',()=>{
 const facts='₹20,000, delivery 5 days'
 assert.equal(ungrounded('INR 20000 in 5 din',facts),false)
 for(const text of ['$20000','₹5','5 hours','5% discount','₹20 lakh'])assert.equal(ungrounded(text,facts),true)
})
import {vault} from './cloud/vault.js'
import {snapshot,restore,startVault} from './runner/vault.js'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
test('encrypted runner state restores after restart and blocks competing owners',async t=>{
 const db=new DatabaseSync(':memory:')
 const root=mkdtempSync(join(tmpdir(),'ias-test-'))
 t.after(()=>{db.close();rmSync(root,{recursive:true,force:true})})
 db.exec(readFileSync('./cloud/schema.sql','utf8'))
 const DB={prepare(s){const p=db.prepare(s);return {bind(...a){return {first:()=>p.get(...a)}}}}}
 const slot='a'.repeat(64), key=crypto.getRandomValues(new Uint8Array(32))
 db.prepare("INSERT INTO qr_links(account,slot,device,expires) VALUES('a',?,'device',0)").run(slot)
 db.prepare('INSERT INTO qr_restore VALUES(?)').run(slot)
 const call=(_,d)=>vault({DB},d)
 writeFileSync(join(root,'creds.json'),JSON.stringify({me:'sample pairing'}))
 const first=await startVault(call,slot,key,root,true)
 try{
  await first.persist()
  await assert.rejects(startVault(call,slot,key,join(root,'copy')),/busy/)
  const {blob}=db.prepare('SELECT blob FROM runner_vault').get()
  assert.ok(!blob.includes('sample pairing'))
  assert.throws(()=>restore(blob,slot,Buffer.alloc(32),join(root,'wrong')))
 }finally{await first.close()}
 const original=snapshot(root)
 const next=await startVault(call,slot,key,join(root,'restored'))
 try{assert.deepEqual(snapshot(join(root,'restored')),original)}finally{await next.close()}
})
import {TOTP} from 'otpauth'
test('client login security, recovery and monitoring are account scoped',async t=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('cloud/schema.sql','utf8'))
 t.after(()=>db.close())
 const DB={prepare(s){const p=db.prepare(s);return {bind(...a){return {first:()=>p.get(...a),run:()=>p.run(...a),all:()=>({results:p.all(...a)})}}}},batch:x=>x.map(y=>y.run())}
 const env={DB,IAS_OTP_V1:'f'.repeat(64)}
 const origin='https://example.test',email='user@example.test',password=crypto.randomUUID()
 let i=0
 const call=(path,d={},cookie='')=>onRequest({env,request:new Request(origin+'/api/portal/'+path,{method:'POST',headers:{origin,cookie,'X-Local':'1','CF-Connecting-IP':'192.0.2.'+(++i)},body:JSON.stringify(d)})})
 const login=code=>call('login',{email,password,code})
 const session=res=>res.headers.get('set-cookie').split(';')[0]
 db.prepare("INSERT INTO accounts(id,email,name,hash,plan,enabled,renew,created) VALUES('unit',?,'Unit',?,'Growth',1,?,1)").run(email,await pass(password),Date.now()+86400000)
 const cookie=session(await login()),other=session(await login())
 const sec=(action,x={},key=cookie)=>call('security',{action,password,...x},key)
 assert.equal((await sec('begin',{password:'wrong'})).status,400)
 const setup=await (await sec('begin')).json()
 const otp=new TOTP({secret:setup.secret})
 const code=otp.generate()
 assert.equal((await sec('enable',{code,saved:true},other)).status,400)
 assert.equal((await sec('enable',{code,saved:true})).status,200)
 assert.equal((await call('me',{},other)).status,401)
 assert.equal((await login()).status,401)
 assert.equal((await login(code)).status,401)
 assert.equal((await login(otp.generate({timestamp:Date.now()+30000}))).status,200)
 await call('logout-others',{},cookie)
 assert.equal((await login(setup.backup)).status,200)
 assert.equal((await login(setup.backup)).status,409)
 await call('logout-others',{},cookie)
 assert.equal((await login(setup.backup)).status,401)
 const info=await (await sec('status')).json()
 assert.ok(info.enabled&&!info.recovery&&info.events.some(e=>e.kind==='Recovery code used'))
 assert.ok(!JSON.stringify(info).includes(setup.secret))
 assert.equal((await call('health')).status,401)
 db.exec("INSERT INTO qr_links(account,slot,state,device,expires) VALUES('unit','slot','relink','device',0); INSERT INTO qr_restore VALUES('slot'); INSERT INTO assistants(account,running,updated) VALUES('unit',1,1)")
 const health=async()=>await (await call('health',{},cookie)).json()
 assert.equal((await health()).title,'Host offline')
 db.prepare("INSERT INTO qr_host VALUES(1,'x',?)").run(Date.now())
 assert.equal((await health()).title,'Reconnect WhatsApp')
 db.exec("UPDATE qr_links SET state='connected'")
 assert.equal((await health()).title,'Awaiting a test')
 const add=db.prepare("INSERT INTO messages(id,account,thread,at,period,question,answer,state) VALUES(?,?, 'a',?,'x','q','a','sent')")
 add.run('1','other',Date.now())
 assert.equal((await health()).lastSent,null)
 add.run('2','unit',Date.now())
 db.exec("INSERT INTO receipts VALUES('r','2','failed',1)")
 assert.equal((await health()).failures,1)
 assert.equal((await health()).lastSent,null)
})

test('subscription review rejects wrong plans and never extends a pending or unpaid period',async t=>{
 const {verifySubscription}=await import('./cloud/providers.js')
 const db=new DatabaseSync(':memory:')
 const original=globalThis.fetch
 t.after(()=>{db.close();globalThis.fetch=original})
 db.exec(readFileSync('./cloud/schema.sql','utf8'))
 db.exec("INSERT INTO subscriptions(client,subscription,plan,pay,paidUntil,updated) VALUES('a','sub_demo','plan_a','active',100,1)")
 const env={DB:{prepare(q){return {bind(...a){return {first:()=>db.prepare(q).get(...a)}}}}},RZ_KEY_ID:'rzp_test_demo',RZ_KEY_SECRET:'mock',RZ_WEBHOOK_SECRET:'mock'}
 const remote={id:'sub_demo',plan_id:'plan_b',status:'active',paid_count:1,current_end:1000}
 globalThis.fetch=async (url,init)=>{
  assert.equal(init.method,'GET')
  assert.equal(url,'https://api.razorpay.com/v1/subscriptions/sub_demo')
  return Response.json(remote)
 }
 const until=()=>db.prepare("SELECT paidUntil FROM subscriptions WHERE client='a'").get().paidUntil
 assert.equal(await verifySubscription(env,'other'),false)
 await assert.rejects(verifySubscription(env,'a'),/Wrong plan/)
 remote.plan_id='plan_a'
 remote.status='pending'
 assert.equal(await verifySubscription(env,'a'),true)
 assert.equal(until(),100)
 remote.status='active';remote.paid_count=0
 await verifySubscription(env,'a')
 assert.equal(until(),100)
 remote.paid_count=1
 await verifySubscription(env,'a')
 assert.equal(until(),1000000)
 remote.current_end='invalid'
 await assert.rejects(verifySubscription(env,'a'),/Invalid period/)
 assert.equal(until(),1000000)
})

test('trial approval, expiring invitation, single claim and referral attribution',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('./cloud/schema.sql','utf8'))
 const DB={prepare(q){const s=db.prepare(q);return {bind(...a){return {first:()=>s.get(...a),run:()=>s.run(...a),all:()=>({results:s.all(...a)})}}}},batch(stmts){return stmts.map(s=>s.run())}}
 const env={DB,QR_TEST_MODE:'yes'}
 const origin='https://example.test'
 const call=async(path,d={},cookie='')=>onRequest({request:new Request(origin+'/api/'+path,{method:'POST',body:JSON.stringify(d),headers:{cookie,origin,'X-Local':'1'}}),env})
 for(const id of ['admin','source']){
  db.prepare("INSERT INTO accounts(id,email,name,hash,plan,created) VALUES(?,?,?,'unused','Starter',1)").run(id,id,id)
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash(id),id,Date.now()+90000)
 }
 const owner='__Host-owner=admin',client='__Host-client=source'
 const {code}=await (await call('portal/referral',{},client)).json()
 assert.equal(code.length,24)
 const email='trial@example.org',request={email,action:'request',name:'Sample',consent:true,ref:code}
 for(let i=0;i<2;i++)assert.equal((await call('signup',request)).status,200)
 const {pending}=await (await call('clients/list',{},owner)).json()
 assert.equal(pending.length,1)
 assert.equal(pending[0].source,'source')
 const invite={action:'invite',verified:true,id:pending[0].id}
 assert.equal((await call('clients/trial',invite,client)).status,401)
 const make=async()=> (await (await call('clients/trial',invite,owner)).json()).token
 const claim={action:'claim',email,consent:true,password:crypto.randomUUID(),token:await make()}
 db.exec('UPDATE trial_requests SET expires=1')
 assert.equal((await call('signup',claim)).status,409)
 claim.token=await make()
 assert.equal((await call('signup',{...claim,email:'other@example.org'})).status,409)
 assert.equal((await call('signup',claim)).status,200)
 assert.equal((await call('signup',claim)).status,409)
 const c=db.prepare('SELECT * FROM accounts WHERE email=?').get(email)
 assert.equal(c.renew-c.created,7*86400000)
 assert.equal(c.plan,'Starter')
 assert.equal(db.prepare('SELECT token FROM trial_requests').get().token,null)
 assert.equal((await (await call('portal/referral',{},client)).json()).activations,1)
 const login=await call('portal/login',{email,password:claim.password})
 assert.equal(login.status,200)
 const profile=await (await call('portal/me',{},login.headers.get('set-cookie').split(';')[0])).json()
 assert.equal(profile.client.trial,true)
 assert.equal(profile.client.active,true)
})

import {maintenance} from './cloud/service.js'
async function serviceFixture(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('./cloud/schema.sql','utf8'))
 const DB={prepare(q){const s=db.prepare(q);return {bind(...a){return {first:()=>s.get(...a),run:()=>s.run(...a),all:()=>({results:s.all(...a)})}}}},batch(stmts){return stmts.map(s=>s.run())}}
 const env={DB},origin='https://example.test'
 for(const id of ['admin','a','b']){
  db.prepare("INSERT INTO accounts(id,email,name,hash,plan,enabled,renew,created) VALUES(?,?,?,'unused','Starter',1,?,?)").run(id,id+'@example.org',id,Date.now()+7*86400000,Date.now())
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await hash(id),id,Date.now()+90000)
 }
 const call=async(id,action,data={},endpoint=id==='admin'?'service':'portal/service')=>onRequest({request:new Request(origin+'/api/'+endpoint,{method:'POST',body:JSON.stringify({action,...data}),headers:{cookie:(id==='admin'?'__Host-owner=':'__Host-client=')+id,origin,'X-Local':'1'}}),env})
 return {db,env,call}
}
test('ticket ownership, responses, closure and client permissions',async t=>{
 const {call}=await serviceFixture(t)
 const {id}=await (await call('a','new',{subject:'Setup',body:'Hello'})).json()
 assert.ok(id)
 assert.equal((await call('b','thread',{id})).status,404)
 assert.equal((await call('b','reply',{id,body:'Hi'})).status,404)
 assert.equal((await call('b','brand',{name:'Hello'})).status,403)
 assert.equal((await call('admin','reply',{id,body:'Welcome'})).status,200)
 const ticket=await (await call('a','thread',{id})).json()
 assert.equal(ticket.posts.length,2)
 assert.equal(ticket.item.state,'Answered')
 await call('a','close',{id})
 assert.equal((await call('admin','reply',{id,body:'No'})).status,400)
 assert.equal((await call('a','reopen',{id})).status,200)
 const data=await (await call('b','list')).json()
 assert.deepEqual(data.cases,[])
 assert.equal(data.accounts,undefined)
})
test('recovery links expire, are single use, revoke sessions and preserve authenticator',async t=>{
 const {call,db}=await serviceFixture(t)
 const request=email=>call('','request',{email},'recovery')
 for(const email of ['admin@example.org','absent@example.org','a@example.org'])assert.equal((await request(email)).status,200)
 assert.equal(db.prepare('SELECT count(*) n FROM recovery_requests').get().n,1)
 db.exec("INSERT INTO login_factors VALUES('a','factor',NULL,0)")
 const issue=async()=> (await (await call('admin','issue',{id:'a',verified:true})).json()).token
 const reset=token=>call('','reset',{token,password:'new-long-password'},'recovery')
 const first=await issue()
 assert.equal(first.length,64)
 db.exec('UPDATE recovery_requests SET expires=1')
 assert.equal((await reset(first)).status,409)
 const token=await issue()
 assert.equal((await reset(token)).status,200)
 assert.equal((await reset(token)).status,409)
 assert.equal((await call('a','list')).status,401)
 assert.equal((await call('b','list')).status,200)
 assert.equal(db.prepare('SELECT secret FROM login_factors').get().secret,'factor')
})
test('cash entries deduplicate, void and exclude trial plan value',async t=>{
 const {db,call}=await serviceFixture(t)
 db.exec("INSERT INTO trial_requests(id,email,name,requested,started,ends) SELECT id,email,name,created,created,renew FROM accounts WHERE id='a'")
 const payment={id:'b',reference:'Ref123',paise:299900}
 assert.equal((await call('admin','record',payment)).status,200)
 assert.equal((await call('admin','record',payment)).status,409)
 const summary=async()=> (await (await call('admin','list')).json())
 const s=await summary()
 assert.equal(s.monthly,2999)
 assert.equal(s.totals.recent,299900)
 await call('admin','void',{id:'REF123'})
 assert.equal((await summary()).totals.total,0)
 assert.equal((await call('admin','brand',{name:'Agency',initials:'AG',tone:'blue'})).status,200)
 assert.equal((await summary()).brand.name,'Agency')
})
test('service mail is opt-in and sends each trial milestone once with a mocked provider',async t=>{
 const {db,env,call}=await serviceFixture(t)
 db.exec("INSERT INTO trial_requests(id,email,name,requested,started,ends) SELECT id,email,name,created,created,renew FROM accounts WHERE id='a'")
 const original=globalThis.fetch
 t.after(()=>globalThis.fetch=original)
 const sent=[]
 globalThis.fetch=async(url,opts)=>{sent.push(JSON.parse(opts.body));return Response.json({id:'mock'})}
 await maintenance(env)
 assert.equal(sent.length,0)
 Object.assign(env,{SERVICE_MAIL:'on',SERVICE_FROM:'demo@example.org',RESEND_API_KEY:'mock',SERVICE_ORIGIN:'https://example.org'})
 const tick=async()=>{db.exec('DELETE FROM service_clock');await maintenance(env)}
 await tick();await tick()
 assert.equal(sent.length,1)
 assert.match(sent[0].subject,/Welcome/)
 await call('','request',{email:'b@example.org'},'recovery')
 for(const hours of [48,12]){
  const end=Date.now()+hours*3600000
  db.exec("UPDATE trial_requests SET ends="+end+";UPDATE accounts SET renew="+end+" WHERE id='a'")
  await tick();await tick()
 }
 assert.equal(sent.length,4)
 assert.match(sent[1].text,/recover#token=/)
 assert.match(sent[2].subject,/Trial reminder/)
 assert.match(sent[3].subject,/Final day/)
})

test('10,000 eligible workspaces can start pairing without manual grants and keep separate sessions',async t=>{
 const {db,env,call}=await serviceFixture(t)
 const {status,link,relay}=await import('./cloud/qr.js')
 const host='d'.repeat(64)
 db.prepare('INSERT INTO qr_host VALUES(1,?,?)').run(await hash(host),Date.now())
 db.exec("WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<10000) INSERT INTO accounts(id,email,name,hash,plan,enabled,renew,created) SELECT 'unit'||i,'demo'||i||'@example.org','Business '||i,'unused',CASE i%3 WHEN 0 THEN 'Starter' WHEN 1 THEN 'Growth' ELSE 'Business' END,1,unixepoch()*1000+86400000,i FROM n")
 const directory=async d=> (await (await call('admin','list',d,'clients/list')).json())
 const last=await directory({page:100})
 assert.equal(last.total,10002)
 assert.equal(last.clients.length,2)
 assert.equal((await directory({search:'demo1@example.org'})).clients[0].id,'unit1')
 const now=Date.now()
 for(let i=1;i<=10000;i++){
  const q=await status(env,'unit'+i,'sid')
  assert.ok(q.approved&&q.online)
 }
 assert.equal(db.prepare('SELECT count(*) AS n FROM qr_access').get().n,0)
 await link(env,{id:'unit1',active:true},'first','start')
 await link(env,{id:'unit10000',active:true},'last','phone','919999999999')
 const {slots}=await relay(env,host,{action:'poll',groupMentions:true})
 assert.equal(slots.length,2)
 const first=slots.find(r=>r.account==='unit1'),lastSlot=slots.find(r=>r.account==='unit10000')
 assert.notEqual(first.slot,lastSlot.slot)
 await relay(env,host,{action:'state',slot:lastSlot.slot,state:'code',code:'TEST1234'})
 assert.equal((await status(env,'unit10000','last')).code,'TEST1234')
 assert.equal((await status(env,'unit1','first')).code,null)
 db.prepare("UPDATE accounts SET renew=? WHERE id='unit5'").run(now-1)
 db.exec("UPDATE accounts SET enabled=0 WHERE id='unit6'; UPDATE accounts SET phone='123456789' WHERE id='unit7'")
 for(const id of ['unit5','unit6','unit7','admin'])assert.ok(!(await status(env,id,'sid')).approved)
})

test('agency approval isolates clients and captures each receipt at its original rate',async t=>{
 const {db,call}=await serviceFixture(t)
 const admin=(action,d={})=>call('admin',action,{owner:'a',...d},'agency')
 const agent=(action,d={})=>call('a',action,d,'portal/agency')
 const config={email:'a@example.org',name:'Agency',initials:'AG',tone:'blue',rate:1250}
 assert.equal((await agent('view')).status,403)
 assert.equal((await admin('create',config)).status,200)
 const request={company:'Buyer',plan:'Starter',price:3999,email:'b@example.org',consent:true}
 assert.equal((await agent('request',request)).status,200)
 const pending=await (await agent('view',{owner:'b'})).json()
 assert.equal(pending.clients.length,0)
 const id=pending.requests[0].id
 assert.equal((await agent('assign',{id,verified:true})).status,403)
 assert.equal((await admin('assign',{id,verified:true})).status,200)
 const profile=await (await call('b','me',{},'portal/me')).json()
 assert.equal(profile.client.monthly,3999)
 assert.equal((await (await call('admin','list',{},'clients/list')).json()).clients.find(c=>c.id==='b').monthly,3999)
 assert.equal((await (await call('admin','list')).json()).monthly,6998)
 assert.equal(profile.client.agencyBrand.name,'Agency')
 assert.equal((await call('b','view',{owner:'a'},'portal/agency')).status,403)
 const receipt={reference:'TEST-13',id:'b',paise:10000}
 assert.equal((await call('admin','record',receipt)).status,200)
 await admin('create',{...config,rate:3000})
 const result=await (await agent('view')).json()
 assert.equal(result.summary.due,1250)
 assert.equal(result.entries[0].reference,undefined)
 assert.equal(result.clients[0].email,undefined)
 assert.equal(result.clients[0].hash,undefined)
 assert.equal((await admin('settle',{id:receipt.reference})).status,200)
 assert.equal((await admin('settle',{id:receipt.reference})).status,409)
 await call('admin','void',{id:receipt.reference})
 assert.equal((await (await agent('view')).json()).summary.earned,0)
 await admin('toggle',{enabled:false})
 assert.equal((await agent('view')).status,403)
 assert.equal(db.prepare('SELECT count(*) n FROM agency_commissions').get().n,1)
})

test('catalogue photos are private until publication, tenant scoped and removed on unpublish',async t=>{
 const {db,env,call}=await serviceFixture(t)
 const shop=(action,data={},id='a')=>call(id,action,data,'portal/shop')
 const {shopReply}=await import('./cloud/shop.js')
 const raw=Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(160),Buffer.from([255,217])])
 const item={title:'Lotus gold ring',category:'Rings',sku:'G101',price:15000,details:'22K · 2 grams',available:true,jpeg:raw.toString('base64')}
 assert.equal((await shop('save',item)).status,200)
 const data=await (await shop('list')).json(),pid=data.items[0].photo
 const get=(cookie='')=>onRequest({env,request:new Request('https://example.test/api/product/'+pid,{headers:{cookie}})})
 assert.equal((await get()).status,404)
 assert.equal((await get('__Host-client=b')).status,404)
 assert.equal((await get('__Host-client=a')).status,200)
 assert.equal(await shopReply(env.DB,'a','Ring ki photo bhejo'),null)
 assert.equal((await shop('publish',{enabled:true})).status,200)
 assert.deepEqual(Buffer.from(await (await get()).arrayBuffer()),raw)
 assert.equal(await shopReply(env.DB,'b','Ring ki photo bhejo'),null)
 const result=await shopReply(env.DB,'a','Ring ki photo bhej do')
 assert.equal(result.photo,pid)
 assert.match(result.reply,/15,000/)
 assert.match(result.reply,/22K/)
 const h=[{role:'assistant',content:result.reply}]
 assert.match((await shopReply(env.DB,'a','ye kitne ka hai?',h)).reply,/15,000/)
 assert.equal((await shopReply(env.DB,'a','iska photo',h)).photo,pid)
 assert.ok(!(await shopReply(env.DB,'a','necklace photo')).photo)
 assert.match((await shopReply(env.DB,'a','bhai apna cotulog bhej do')).reply,/catalogue#/)
 assert.ok(!(await shopReply(env.DB,'a','ring 10k tak')).photo)
 await shop('faq',{faq:'timing hours | Open 10 to 6'})
 assert.equal((await shopReply(env.DB,'a','hours')).reply,'Open 10 to 6')
 await shop('save',{...item,sku:'G102',title:'New ring',price:19000})
 const second=await shopReply(env.DB,'a','G102 photo')
 assert.equal((await shopReply(env.DB,'a','aur dikhao',[{role:'assistant',content:second.reply}])).photo,pid)
 const host='e'.repeat(64),slot='f'.repeat(64)
 db.prepare('INSERT INTO qr_host VALUES(1,?,?)').run(await hash(host),Date.now())
 db.prepare("INSERT INTO qr_links(account,slot,state,device,expires) VALUES('a',?,'connected','device',0)").run(slot)
 db.exec("INSERT INTO qr_access VALUES('a'); INSERT INTO assistants(account,persona,running,updated) VALUES('a','Hello',1,1)")
 const {relay}=await import('./cloud/qr.js')
 const reply=await relay(env,host,{action:'reply',slot,mid:'a'.repeat(64),thread:'b'.repeat(64),preflight:true,text:'G101 ki photo'})
 assert.equal(reply.photo,pid)
 assert.equal((await shop('publish',{enabled:false})).status,200)
 assert.equal((await get()).status,404)
 assert.equal((await call('','list',{token:data.shop.token},'catalogue')).status,404)
 await shop('remove',{sku:item.sku})
 assert.equal(db.prepare('SELECT count(*) n FROM shop_photos WHERE id=?').get(pid).n,0)
})

test('same design angles, price and budget-aware next design stay separate',async t=>{
 const {env,call}=await serviceFixture(t)
 const {shopReply,photo}=await import('./cloud/shop.js')
 const jpeg=n=>Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(150,n),Buffer.from([255,217])]).toString('base64')
 const save=async(sku,price)=>assert.equal((await call('a','save',{sku,title:'Gold ring '+sku,category:'Rings',details:'22K · 3 grams',price,available:true,jpeg:jpeg(1),angles:[jpeg(2),jpeg(3)]},'portal/shop')).status,200)
 await save('A1',18000);await save('A2',30000);await save('A3',17000)
 assert.equal((await call('a','publish',{enabled:true},'portal/shop')).status,200)
 const chat=[]
 async function send(text){
  const r=await shopReply(env.DB,'a',text,chat)
  chat.push({role:'user',content:text},{role:'assistant',content:r.reply})
  return r
 }
 const first=await send('Gold ring 20k tak dikhao')
 assert.equal((await photo(env.DB,first.photo))[5],1)
 assert.match((await send('iska weight?')).reply,/3 grams/)
 const second=await send('isi ki aur photo')
 assert.equal((await photo(env.DB,second.photo))[5],2)
 assert.match(second.reply,/Photo 2 of 3/)
 const third=await send('another angle photo')
 assert.equal((await photo(env.DB,third.photo))[5],3)
 assert.ok(!(await send('more photos')).photo)
 const next=await send('dusra design dikhao')
 assert.notEqual(next.photo,first.photo)
 assert.ok(next.photo)
 assert.doesNotMatch(next.reply,/30,000/)
 await call('a','publish',{enabled:false},'portal/shop')
 assert.equal(await photo(env.DB,third.photo),null)
})
