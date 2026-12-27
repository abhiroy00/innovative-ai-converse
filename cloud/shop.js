import {random,faq} from './common.js'
const q=(db,s,...a)=>db.prepare(s).bind(...a)
const clean=(s,n)=>typeof s==='string'&&s.length<=n?s.trim():''
const active="s.published=1 AND a.enabled=1 AND coalesce(b.paidUntil,a.renew)>? AND coalesce(b.pay,'manual') NOT IN ('paused','halted','cancelled','expired')"
const source=' FROM shops s JOIN accounts a ON a.id=s.account LEFT JOIN subscriptions b ON b.client=s.account '
const items=async(db,id)=>(await q(db,'SELECT sku,title,category,price,details,available,photo FROM shop_items WHERE account=? ORDER BY updated DESC,sku LIMIT 200',id).all()).results
export async function publicShop(db,token){
 if(!/^[a-f0-9]{64}$/.test(token))return null
 const s=await q(db,'SELECT a.name,a.id'+source+'WHERE s.token=? AND '+active,token,Date.now()).first()
 if(!s)return null
 return {name:s.name,items:(await items(db,s.id)).filter(i=>i.available)}
}
export async function photo(db,id,account=null){
 if(!/^[a-f0-9]{64}$/.test(id))return null
 const r=await q(db,'SELECT p.jpeg'+source+'JOIN shop_items i ON i.account=s.account JOIN shop_photos p ON p.id=i.photo WHERE i.photo=? AND (s.account=? OR (i.available=1 AND '+active+'))',id,account,Date.now()).first()
 return r?new Uint8Array(r.jpeg):null
}
export async function shop(db,c,d,json,bad){
 const id=c.id,sku=clean(d.sku,32).toUpperCase()
 const get=()=>q(db,'SELECT token,published,faq FROM shops WHERE account=?',id).first()
 const current=await get()
 if(d.action==='list')return json({shop:current,items:await items(db,id),name:c.name})
 if(d.action==='publish'&&d.enabled===false){
  await q(db,'UPDATE shops SET published=0,token=? WHERE account=?',random(),id).run()
  return json({ok:true})
 }
 if(!c.active)return bad('An active plan is required.')
 if(d.action==='preview'){
  const result=await shopReply(db,id,clean(d.text,750),[],true)
  return json(result||{reply:'No catalogue match. The regular assistant handles this question.'})
 }
 if(d.action==='publish'){
  if(d.enabled!==true||!current||!(await items(db,id)).some(x=>x.available))return bad('Add an available item first.')
  await q(db,'UPDATE shops SET published=1 WHERE account=?',id).run()
 }else if(d.action==='faq'){
  const body=clean(d.faq,6000)
  if(typeof d.faq!=='string'||d.faq.length>6000||body.split('\n').some(x=>x.trim()&&!/^[^|]+\|.+/.test(x)))return bad('Use one keywords | answer pair per line.')
  await q(db,'INSERT INTO shops(account,token,faq) VALUES(?,?,?) ON CONFLICT(account) DO UPDATE SET faq=excluded.faq',id,random(),body).run()
 }else if(d.action==='remove'){
  await q(db,'DELETE FROM shop_items WHERE account=? AND sku=?',id,sku).run()
 }else if(d.action==='save'){
  const title=clean(d.title,80),category=clean(d.category,40),details=clean(d.details,400)
  if(!/^[A-Z0-9_-]{2,32}$/.test(sku)||!title||!category||typeof d.details!=='string'||d.details.length>400||typeof d.available!=='boolean'||(d.price!==null&&(!Number.isSafeInteger(d.price)||d.price<=0||d.price>1e8)))return bad('Check the design code, title, category and INR price.')
  const previous=await q(db,'SELECT photo FROM shop_items WHERE account=? AND sku=?',id,sku).first()
  if(previous&&!d.edit)return bad('Code already in use. Edit the existing listing.')
  if(!previous&&(await items(db,id)).length>=200)return bad('Catalogue limit reached (200 listings).')
  const ops=[q(db,'INSERT OR IGNORE INTO shops(account,token) VALUES(?,?)',id,random())]
  let image=d.removePhoto?null:previous?.photo||null
  if(d.jpeg){
   if(typeof d.jpeg!=='string'||d.jpeg.length>300000||!/^[A-Za-z0-9+/]+={0,2}$/.test(d.jpeg))return bad('Choose a smaller photo.')
   const bytes=Uint8Array.from(atob(d.jpeg),x=>x.charCodeAt(0))
   if(bytes.length<100||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)return bad('Invalid JPEG.')
   image=random()
   ops.push(q(db,'INSERT INTO shop_photos VALUES(?,?)',image,bytes))
  }
  ops.push(q(db,'INSERT INTO shop_items VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(account,sku) DO UPDATE SET title=excluded.title,category=excluded.category,price=excluded.price,details=excluded.details,available=excluded.available,photo=excluded.photo,updated=excluded.updated',id,sku,title,category,d.price,details,+d.available,image,Date.now()))
  await db.batch(ops)
 }else return bad('Unknown catalogue action.')
 return json({ok:true})
}
const words=s=>s.toLowerCase().replace(/ear rings?/g,'earring').replace(/jhumk[ae]/g,'earring').replace(/haar\b/g,'necklace').replace(/anguthi/g,'ring').replace(/chudi/g,'bangle').replace(/\b(ring|chain|earring|necklace|bangle|bracelet)s\b/g,'$1').match(/[\p{L}\p{M}0-9]+/gu)||[]
const amount=p=>p?'₹'+p.toLocaleString('en-IN'):'Price on request'
export async function shopReply(db,id,text,history=[],preview=false){
 const s=await q(db,'SELECT * FROM shops WHERE account=?',id).first()
 if(!s||(!preview&&!s.published))return null
 const t=text.toLowerCase(),tokens=words(t)
 if(/\b(no thanks|not interested|nahi chahiye|mat bhej|unsubscribe|stop|cancel)\b/i.test(t))return null
 const catalogue=/\b(catalog(?:ue)?|catlog|catalouge|cotulog|collection|designs|products|variety|options)\b|कैटलॉग/.test(t)
 const image=/\b(image|photo|pic|picture)s?\b|फोटो/.test(t)
 const all=(await items(db,id)).filter(x=>x.available)
 const code=all.find(x=>t.split(/[^a-z0-9_-]+/).includes(x.sku.toLowerCase()))
 const previous=history.filter(h=>h.role==='assistant').reverse().find(h=>h.content.includes('Design #'))
 const last=all.find(x=>previous?.content.includes('Design #'+x.sku+' ·'))
 const generic=new Set(words('the this for with and hai ka ki ke ye is aap please bhej dikhao send mujhe chahiye price gold silver diamond'))
 const terms=tokens.filter(w=>w.length>1&&!generic.has(w))
 const types=['ring','necklace','earring','bangle','chain','pendant','bracelet','mangalsutra','anklet','payal']
 const type=tokens.find(w=>types.includes(w))
 const metal=tokens.find(w=>['gold','silver','diamond','platinum'].includes(w))
 const matches=all.map(x=>{
  const name=words(x.category+' '+x.title),facts=words(x.category+' '+x.title+' '+x.details)
  if(type&&!name.includes(type)||metal&&!facts.includes(metal))return {x,n:0}
  return {x,n:terms.filter(w=>name.includes(w)).length+(metal?1:0)}
 }).filter(r=>r.n).sort((a,b)=>b.n-a.n).map(r=>r.x)
 const follow=/\b(ye|iska|iski|uska|kitne|kitna|price|rate|cost|weight|purity|details|size|more|next|aur|dusra|second|budget)\b|कीमत/.test(t)
 const budget=t.replaceAll(',','').match(/(?:under|below|upto|budget|tak|₹|rs\.?)\s*(\d+)\s*(k|lakh)?|(\d+)\s*(k|lakh)?\s*(?:ke andar|tak|se kam)/)
 const max=budget?Number(budget[1]||budget[3])*({k:1000,lakh:100000}[budget[2]||budget[4]]||1):0
 const query=faq(s.faq,text)
 if(!code&&!image&&!catalogue&&!query.startsWith('Could you share'))return {reply:query.slice(0,850)}
 if(!all.length)return null
 const next=/\b(next|aur dikhao|dusra|more|second)\b/.test(t)
 const category=matches.length||catalogue?null:last&&(follow||image||budget||next)?last.category:null
 const pool=(code?[code]:matches.length?matches:category?all.filter(x=>x.category===category):all).filter(x=>!max||x.price&&x.price<=max)
 const link='https://innovative-ai-converse.pages.dev/catalogue#'+s.token
 const hi=/\b(hai|dikhao|ye|iska|kitna|bhej|bhai|chahiye|batao|tak|kya|aur|do|aap|ka|ki|ke|kitne|dijiye)\b|[\u0900-\u097f]/.test(t)
 if(!code&&!matches.length&&(type||metal&&(image||catalogue)))return {reply:(hi?'Iska matching design abhi listed nahi hai. Ye available collection hai: ':'No matching design is listed right now. Here is the available collection: ')+link}
 if(!code&&!matches.length&&!catalogue&&!image&&!budget&&!(last&&(follow||next)))return null
 if(!pool.length)return {reply:hi?'Is budget mein confirmed price wala design nahi mila. Aap aur options dekhna chahenge? '+link:'No listed price matches that budget. Would you like to see other options? '+link}
 const categories=[...new Set(all.map(x=>x.category))].slice(0,4).join(', ')
 if(!code&&!matches.length&&!category&&!max&&image&&!catalogue&&categories.includes(','))return {reply:(hi?'Kis design ki photo chahiye? ':'Which design would you like to see? ')+categories+'\n'+link}
 if(!code&&!matches.length&&!category&&!max&&!image)return {reply:(hi?'Ji, ye raha hamara catalogue 😊\n':'Here’s our catalogue 😊\n')+link+'\n'+categories+(hi?' mein se kya dekhna chahenge?':' — which would you like to see?')}
 const chosen=code||(next&&last?pool[pool.indexOf(last)+1]:(!matches.length&&!budget&&last&&pool.includes(last)?last:null)||pool[0])
 if(!chosen)return {reply:(hi?'Is category ke saare designs dikha diye. Baaki collection yahan hai: ':'That’s the last design in this category. Browse the collection here: ')+link}
 if(last===chosen&&!image&&!next&&!code&&!matches.length&&/price|kitne|kitna|cost|rate|कीमत/.test(t))return {reply:chosen.price?(hi?'Iska listed price '+amount(chosen.price)+' hai.':'The listed price is '+amount(chosen.price)+'.'):(hi?'Iska current price shop se confirm karna hoga.':'The shop needs to confirm the current price.')}
 const caption=chosen.title+' · '+amount(chosen.price)+'\nDesign #'+chosen.sku+' · '+chosen.category+(chosen.details?'\n'+chosen.details:'')
 const photoId=chosen.photo&&(image||code||matches.length||next||max)?chosen.photo:null
 const suffix=image&&!chosen.photo?(hi?'Iski photo abhi available nahi hai.':'A photo is not available yet.'):pool.length>1&&!next?(hi?'Aur designs dikhaun?':'Would you like another design?'):''
 return {reply:caption+'\n'+suffix+'\n'+link,photo:photoId||null}
}
