const enc=new TextEncoder()
export const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
export const hash=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))
export const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
export async function pass(pw,salt=random()){
 const key=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveBits'])
 return salt+':'+hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256))
}
export function same(a,b){
 if(!a||!b||a.length!==b.length)return false
 let d=0
 for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i)
 return d===0
}
export const sessionLimits={Starter:1,Growth:2,Business:3}
export const plans={Starter:[2999,500],Growth:[5999,1500],Business:[11999,3500]}
export function detail(c){
 const {id,email,name,plan,phone,faq,enabled,renew,created,used}=c
 return {sessionLimit:sessionLimits[plan]||1,id,email,name,plan,phone,faq,enabled:!!enabled,renew,created,used:used||0,active:!!enabled&&(c.pay?c.paidUntil:renew)>Date.now()&&!['paused','halted','cancelled','expired'].includes(c.pay),limit:plans[plan][1],monthly:plans[plan][0],pay:c.pay||'manual',paidUntil:c.paidUntil,link:c.link}
}
export function mask(text){
 return text.replace(/[\w.+-]+@[\w.-]+\.[a-z]+/gi,'[email]').replace(/\b(?:otp|pin|password|passcode|cvv)\s*[:=]?\s*\S+/gi,'[secret]').replace(/\+?\d[\d ().-]{6,}\d/g,'[number]').slice(0,750)
}
export function faq(kb,text){
 const words=t=>new Set(t.toLowerCase().match(/[\p{L}\p{M}\d]+/gu)||[])
 const query=words(text)
 let best=0,reply='',tie=false
 for(const line of kb.split('\n')){
  const p=line.indexOf('|');if(p<1)continue
  const n=[...words(line.slice(0,p))].filter(w=>query.has(w)).length
  if(n>best){best=n;reply=line.slice(p+1).trim();tie=false}
  else if(n===best)tie=true
 }
 return best&&!tie?reply:'Could you share more detail or ask for a team member?'
}
