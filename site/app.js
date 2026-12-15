const $=id=>document.getElementById(id)
const worker=new Worker('/lookup.js',{type:'module'})
const requests=new Map()
let seq=0
worker.onmessage=({data})=>{
 if(data.stats){
  const stats=data.stats
  $('pages').textContent=stats.pages
  $('chunks').textContent=stats.chunks.toLocaleString('en-US')
  $('date').textContent='Updated '+new Date(stats.updated).toLocaleDateString('en-GB')
  for(const [label,count] of Object.entries(stats.categories)){
   const row=document.createElement('div'),num=document.createElement('span')
   num.textContent=count;row.append(label.replaceAll('-',' '),num);$('categories').append(row)
  }
  $('health').textContent='Website assistant · Online'
  $('live').textContent='Knowledge base ready'
 }else{requests.get(data.key)?.(data);requests.delete(data.key)}
}
worker.onerror=()=>{$('health').textContent='Please reload the page';$('live').textContent='Offline'}
function lookup(message,previous){
 const key=++seq
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{requests.delete(key);reject(Error('timeout'))},22000)
  requests.set(key,r=>{clearTimeout(timer);resolve(r)})
  worker.postMessage({key,message,previous})
 })
}
let previous=''

let id
function bubble(text,own=false){
 const b=document.createElement('div')
 b.className='bubble'+(own?' mine':'');b.textContent=text
 $('thread').append(b);$('thread').scrollTop=$('thread').scrollHeight
 return b
}
function start(){
 previous='';id='demo_'+crypto.randomUUID()
 $('thread').replaceChildren()
 bubble('Hi! I’m the AI assistant for Innovative AI Solutions. What would you like to build?')
 $('source').textContent='Ask a business question to see the website page and passage used for the answer.'
 $('chips').hidden=false;$('go').disabled=false;$('message').value=''
}
$('reset').onclick=start
for(const [label,message] of [['WhatsApp AI','Clinic ke liye WhatsApp chatbot kya kar sakta hai?'],['RAG assistants','How can a RAG assistant use my company documents?'],['Invoice OCR','What can your invoice OCR extract?'],['Contact us','How can I contact your Delhi office?']]){
 const btn=document.createElement('button');btn.textContent=label
 btn.onclick=()=>{$('message').value=message;$('send').requestSubmit()}
 $('chips').append(btn)
}
$('send').onsubmit=async e=>{
 e.preventDefault()
 const message=$('message').value.trim(),session=id
 if(!message||$('go').disabled)return
 $('message').value='';$('go').disabled=true;$('chips').hidden=true
 bubble(message,true)
 const reply=bubble('Looking that up…')
 $('source').textContent='Searching the website index…'
 try{
  const data=await lookup(message,previous)
  if(session===id)previous=message
  if(id!==session)return
  const src=data.sources?.[0]
  if(src&&message.length<=750){
    reply.textContent='Reading the matching page…'
    try{
     const r=await fetch('/api/ask',{method:'POST',headers:{'X-Local':'1','Content-Type':'application/json'},body:JSON.stringify({message,url:src.url,part:src.part}),signal:AbortSignal.timeout(16000)})
     const ai=r.ok?await r.json():null
     if(session!==id)return
     if(ai?.reply){data.reply=ai.reply;$('health').textContent='Workers AI · Source grounded'}
     else $('health').textContent='Website search · AI fallback'
    }catch{if(session!==id)return;$('health').textContent='Website search · AI fallback'}
  }
  reply.textContent=data.fallback?(src?'From the website (AI unavailable)\n'+src.excerpt:'The AI is unavailable right now. Please retry shortly.'):data.reply
  $('source').textContent='No website passage matched this message.'
  if(src){
    const link=document.createElement('a'),text=document.createElement('p')
    link.href=src.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=src.title+' ↗'
    text.textContent=src.excerpt
    $('source').replaceChildren(link,text)
    const inline=link.cloneNode(true);inline.textContent='View website source ↗';reply.append(inline)
  }
 }catch{if(id===session){reply.textContent='Could not reach the assistant. Please try again.';$('source').textContent='Source unavailable.'}}
 finally{if(id===session){$('go').disabled=false;$('thread').scrollTop=$('thread').scrollHeight;$('message').focus()}}
}
start()
