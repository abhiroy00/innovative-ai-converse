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
 const env={DB}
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
 const fixture={email:'pilot@example.test',name:'Pilot',password:crypto.randomUUID(),plan:'Growth',until:'2099-01-01',faq:'hours | Open 9 to 5'}
 assert.equal((await call('clients/save',fixture,cookie)).status,200)
 const guest=await call('portal/login',fixture)
 const key=guest.headers.get('set-cookie').split(';')[0]
 assert.equal((await call('clients/list',{},key)).status,401)
 assert.equal((await call('portal/me',{},cookie)).status,401)
 assert.equal((await (await call('portal/preview',{text:'hours'},key)).json()).answer,'Open 9 to 5')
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
