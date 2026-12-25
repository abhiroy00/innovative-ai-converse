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
 await assert.rejects(call('payment',{quote}))
 env.SALES_TEST_MERCHANTS=JSON.stringify({shop:{key:'rzp_test_example',secret:'test'}})
 const orig=globalThis.fetch
 t.after(()=>globalThis.fetch=orig)
 let item={reference_id:quote,id:'plink_example',short_url:'https://rzp.io/test',amount:200000,amount_paid:50000,currency:'INR',status:'partially_paid'}
 globalThis.fetch=async()=>Response.json(item)
 await call('payment',{quote})
 await assert.rejects(call('payment',{quote}))
 await call('sync',{quote});await reconcileQuote(env,item.id)
 assert.equal((await call('board')).totals.collected,50000)
 item.currency='USD';await assert.rejects(call('sync',{quote}))
 item={...item,currency:'INR',status:'paid',amount_paid:200000}
 await call('sync',{quote})
 assert.equal((await call('board')).totals.open,0)
 assert.equal((await call('board')).totals.collected,200000)
 assert.equal(db.prepare('select count(*) n from sales_collections').get().n,2)
})
test('20 synthetic intent examples',()=>{
 const examples=[['quote','quotation please','Need proposal','estimate','कोटेशन'],['meeting','appointment','book a call','Schedule demo','मीटिंग'],['pay now','upi link','advance payment','payment karna hai','payment link'],['Ha','Nahi chahiye','Thanks','Open today?','Delivery time']]
 examples.forEach((items,i)=>items.forEach(s=>assert.equal(intent(s),['Quote','Meeting','Payment',''][i])))
})
