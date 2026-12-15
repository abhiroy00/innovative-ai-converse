import test from 'node:test'
import assert from 'node:assert/strict'
import {createIndex} from './site/search.js'
import fs from 'node:fs'
const {pages,updated,failed}=JSON.parse(fs.readFileSync('site/knowledge.json','utf8'))
const {search,stats}=createIndex({pages,updated,failed})
test('public sources only',()=>{for(const p of pages)assert.equal(new URL(p.url).origin,'https://innovativeais.com')})
test('no private routes in public demo',()=>assert.doesNotMatch(fs.readFileSync('site/index.html','utf8'),/localhost|127\.0\.0\.1|password|id="settings"/))
test('website index has all categories',()=>{
 assert.equal(Object.keys(stats.categories).length,8)
 assert.ok(stats.pages>=350 && stats.chunks>5000)
})
for(const [q,url,prev] of [
 ['WhatsApp automation','whatsapp-chatbot/'],
 ['How do you use RAG with company documents?','rag-development/'],
 ['Invoice OCR','invoice-ocr/'],
 ['AI calling agent','voice-ai/'],
 ['Where is your office?','contact.php'],
 ['AI courses','ai-academy/'],
 ['आपका संपर्क नंबर','contact.php'],
 ['Iska price kya hai?', 'whatsapp-chatbot/','WhatsApp chatbot'],
 ['healthcare case study','case-studies/'],
 ['What services do you offer?', 'innovativeais.com/']
])test(q,()=>{
 const r=search(q,prev)
 assert.ok(r[0]?.url.includes(url),r[0]?.url||'no match')
 assert.ok(r.every(x=>x.url===r[0].url&&x.excerpt.length<=1150))
})
test('personal greetings do not get a marketing link',()=>{
 for(const q of ['hello bhai','good morning','kaise ho?','happy birthday','thank you'])assert.deepEqual(search(q),[])
})
test('sample dashboard is isolated from private services',()=>{
 const js=fs.readFileSync('site/desk.js','utf8')
 assert.equal(js.match(/fetch\(/g).length,1)
 assert.ok(js.includes("fetch('/library.json')"))
 assert.doesNotMatch(js,/localhost|127\.0\.0\.1|\/clients\/|\/portal\/|\.wa-private|DEMO_SHARED_SECRET/)
 const library=JSON.parse(fs.readFileSync('site/library.json','utf8'))
 assert.equal(library.items.length,pages.length)
 assert.equal(library.stats.chunks,stats.chunks)
})
test('common Hindi and Hinglish queries',()=>{
 for(const [q,topic] of [['बिल की फोटो से टैक्स निकालना है','invoice-ocr'],['Meri PDF se jawab dene wala bot chahiye','rag-development'],['आपका दफ्तर कहाँ है?','contact.php']])assert.ok(search(q)[0]?.url.includes(topic))
})
