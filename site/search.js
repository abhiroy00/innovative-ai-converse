export function createIndex({pages,updated,failed}){
const stop=new Set('a an and the for is your do you me our how could can what are that this with about my i have need want please tell us hai kya ki ka ke ko se hain bhi mera meri mujhe aap aapke kaise mein do in on to of for by from or innovative solutions company india business delhi'.split(' '))
const words=s=>[...new Set((s.toLowerCase().match(/[a-z0-9]+/g)||[]).filter(t=>t.length>1&&!stop.has(t)).map(t=>t.replace(/ies$/,'y').replace(/([^s])s$/,'$1')))]
const df=new Map(),docs=[]
for(const p of pages){
 const title=new Set(words(p.title+' '+p.url.split('/').filter(Boolean).at(-1)))
 p.chunks.forEach((chunk,n)=>{
   const terms=new Set(words(chunk))
   for(const t of terms)df.set(t,(df.get(t)||0)+1)
   docs.push({p,title,chunk,n,terms})
 })
}
const stats={updated,pages:pages.length,failed:failed.length,chunks:docs.length,categories:Object.fromEntries([...new Set(pages.map(x=>x.category))].map(k=>[k,pages.filter(x=>x.category===k).length]))}
function search(raw,previous=''){
 let q=raw.toLowerCase().replace(/दफ्तर|दफ़्तर/g,'office').replace(/बिल की फोटो|bill ki photo/g,'invoice ocr').replace(/मोबाइल ऐप/g,'mobile app development').replace(/नौकरी|naukri/g,'careers').replace(/फाइल से जवाब|pdf se jawab/g,'rag development').replace(/फोन पर कॉल|phone pe customer ki call/g,'voice ai').replace(/व्हाट्सएप|व्हाट्सऐप|whats app|watsapp|whatsap\b/g,'whatsapp').replace(/चैटबॉट|chat bot/g,'chatbot').replace(/वेबसाइट/g,'website').replace(/कीमत|कितना|kitn[ai]|charges?|pricing|kharcha|daam|budget/g,' price cost ').replace(/सेवाएं|सेवाएँ|सेवा/g,' services ').replace(/संपर्क|फोन|नंबर/g,' contact ').replace(/कोर्स|training/g,' course ').replace(/ईमेल/g,'email').replace(/अपॉइंटमेंट/g,'appointment').replace(/अस्पताल/g,'hospital')
 if(previous&&(/\b(its|it|that|this|iska|uska|isme|iski|unki|uski|yeh)\b/.test(q)||words(q).every(t=>['price','cost','time','long','much','duration','demo','example'].includes(t))&&words(q).length))q+=' '+previous.toLowerCase()
 const contact=/\b(contact|address|office|email|phone number|mobile number|call you|location|number do)\b/.test(q)&&!/(email automation|contact center)/.test(q)
 const about=/about (your|innovative)|who are you|kaun ho|your company/.test(q)
 const general=/services|what do you do|kya karte|kya kar sakte|innovativeais/.test(q)
 if(!contact&&!about&&!general&&!/\bai\b|website|whatsapp|service|\bapps?\b|software|seo|\brag\b|crm|ocr|automation|cloud|design|chatbot|develop|project|company|marketing|case stud|portfolio|agent|mcp|voice|academy|course|career|job|consult|integrat|data|industry|industries|api|certificate|certification|price|cost|security|privacy|hospital|clinic|banking|ecommerce|python|langchain|invoice|chatgpt|llm|saas|devops|document|internship|mobile|business|innovative|solutions|team|web |site |hosting|digital|calling/.test(q.replace(/\b(hai|bhai|main|hain|aaj|chahiye|mai)\b/g,'')))return []
 const special=contact?'/contact.php':about?'/others/about.php':!/case stud|example|portfolio/.test(q)&&/whatsapp/.test(q)&&!/academy|how .*works|uk |usa /.test(q)?'/services/ai-automation/whatsapp-chatbot/':/ai courses?|ai academy/.test(q)?'/ai-academy/':general&&words(q).length<4?'/':''
 const terms=words(q).filter(t=>df.has(t)&&!['much','help','more','give','some','work','good','make','get','there','any','would','like','know','name','please','today','day','tomorrow','hello','hey','hi','thanks','thank','morning','yes','no','sir','great','nice','awesome','ok','okay','fine','doing'].includes(t))
 if(!special&&!terms.length)return []
 const cases=/case stud|example|portfolio|past project/.test(q)
 const academy=/academy|course|internship/.test(q)
 const scores=[];const weights=new Map(terms.map(t=>[t,1+Math.log((docs.length+1)/(1+df.get(t)))]))
 for(const d of docs){
   let score=0,hits=0
   for(const t of terms){
    const title=d.title.has(t),body=d.terms.has(t)
    if(!title&&!body)continue
    hits++
    const w=weights.get(t)
    score+=w*((body?1:0)+(title?1.65:0))
   }
   const priority=special&&d.p.url==='https://innovativeais.com'+special
   if(!priority&&(!hits||hits<Math.min(2,Math.ceil(terms.length*.45))))continue
   if(priority)score+=100+(d.n===0?40:0)
   if(d.p.category==='services')score*=1.32
   if(d.p.category==='case-studies')score*=cases?1.8:.72
   if(d.p.category==='ai-academy')score*=academy?2:.62
   if(['international','locations','blog'].includes(d.p.category))score*=.65
   if(d.n===0)score*=1.17
   if(/price|cost/.test(q)&&/₹|pricing|costs? |INR/.test(d.chunk))score*=1.35
   scores.push({d,score})
 }
 scores.sort((a,b)=>b.score-a.score)
 if(!scores.length||(!special&&scores[0].score<4))return []
 const top=scores[0].d.p
 return scores.filter(x=>x.d.p===top).slice(0,3).map(({d})=>({part:d.n,title:d.p.title,url:d.p.url,excerpt:d.chunk.slice(0,1150)}))
}

return {search,stats}
}