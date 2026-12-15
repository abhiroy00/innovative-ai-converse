import {createIndex} from './search.js'
const index=fetch('/knowledge.json').then(r=>r.json()).then(createIndex)
index.then(({stats})=>postMessage({stats}))
onmessage=async({data:{key,message,previous}})=>{
 const {search}=await index
 const src=search(message,previous)[0]
 const hindi=/[\u0900-\u097f]|\b(kya|kaise|hai|chahiye|aapka|kitna|ke liye)\b/i.test(message)
 let reply=hindi?'Thoda aur detail batao. Aap WhatsApp automation, website, OCR ya AI chatbot ke baare mein pooch sakte hain.':'Which service would you like to explore? Try WhatsApp automation, website design, invoice OCR or RAG.'
 if(src){
  const facts=src.excerpt.split(' • ').filter(x=>x.length>=48)
  reply=(facts.slice(0,2).join(' ')||src.excerpt).slice(0,520)
  if(src.url.endsWith('/contact.php'))reply=hindi?'Delhi office Netaji Subhash Place mein hai. Sales ke liye +91 7464 099 059 ya info@innovativeais.com par contact karein.':'Our Delhi office is in Netaji Subhash Place, Delhi 110034. Contact sales at +91 7464 099 059 or info@innovativeais.com.'
  if(src.url.endsWith('/whatsapp-chatbot/')&&/clinic/i.test(message))reply=hindi?'Clinic ke liye WhatsApp chatbot appointment booking, reminders aur patient FAQs mein madad kar sakta hai. Aapko booking chahiye ya sirf reminders?':'A clinic can use a WhatsApp assistant for appointment bookings, reminders and patient FAQs. Do you need booking or reminders?'
 }
 postMessage({key,reply,sources:src?[src]:[]})
}
