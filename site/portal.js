const el=id=>document.getElementById(id)
const presets=[
 'Friendly Hinglish mein reply karo. Customer ko “aap” bolo. Pehle unke sawaal ka seedha jawab do, phir zarurat ho toh ek chhota question poochho. 1–2 lines mein baat karo. Price ya booking guess mat karo. Example: “Haan ji, bilkul! Aapko kis service ki details chahiye?”',
 'Use warm, professional English. Answer directly in two short sentences. No emojis or sales pitch. Ask one helpful follow-up only if necessary. If something is uncertain, offer to connect the customer with the team.',
 'सरल हिन्दी में जवाब दें। ग्राहक को “आप” कहें। एक या दो वाक्य लिखें। एक बार में एक ही सवाल पूछें। अगर कीमत या समय मालूम न हो तो टीम से पुष्टि करने को कहें।'
]
let current,dirty=false,busy=false
async function call(path,body={}){
 const r=await fetch('/api/portal/'+path,{method:'POST',headers:{'X-Local':'1','Content-Type':'application/json'},body:JSON.stringify(body)})
 if(r.status===401&&path!=='login'&&path!=='me')location.reload()
 const d=await r.json()
 if(!r.ok)throw Error(d.error||'Please retry.')
 return d
}
function note(text,error=false){el('notice').textContent=text;el('notice').className=error?'error':''}
function controls(){
 const c=current,a=c.assistant
 dirty=el('persona').value.trim()!==a.persona
 el('counter').textContent=el('persona').value.length+' / 1400'+(dirty?' · Unsaved':'')
 el('save').disabled=busy||!dirty||!el('persona').value.trim()
 el('save').textContent=a.running?'Save live prompt':'Save prompt'
 el('state').textContent=a.running?'● Auto-replies on':'Auto-replies off'
 el('state').className='tag'+(a.running?'':' warn')
 el('toggle').textContent=a.requested?'Pause auto-replies':'Save & turn on'
 el('toggle').className=a.requested?'pause':''
 const why=!a.linked?'Link a WhatsApp Business number to activate replies.':!c.active?'Your plan is inactive. Contact the administrator.':c.used>=c.limit?'Monthly reply limit reached.':!el('persona').value.trim()?'Write a prompt to activate replies.':'Replies to new direct text messages only. Customers see an AI assistant label.'
 el('reason').textContent=why
 el('activationTitle').textContent=a.running?'Auto-replies are on':'Auto-replies are off'
 el('toggle').disabled=busy||(!a.requested&&(!a.linked||!c.active||c.used>=c.limit||!el('persona').value.trim()))
}
function show({client:c,events}){
 current=c
 const a=c.assistant
 el('company').textContent=c.name;el('gate').hidden=true;el('portal').hidden=false
 el('persona').value=a.persona
 el('connection').textContent=a.linked?'Connected · '+a.number:a.canLink?'Use your eligible WhatsApp Business app number.':'Your provider needs to enable Meta linking. You can save and test your style now.'
 el('link').hidden=a.linked||!a.canLink
 el('request').hidden=a.linked||a.canLink
 el('unlink').hidden=!a.linked||a.managed
 el('summary').textContent=c.plan+' · ₹'+c.monthly.toLocaleString('en-IN')+'/month · '+c.used+' / '+c.limit+' replies · '+(c.active?'Active':'Inactive')
 if(c.link&&c.pay==='created'){
  const a=document.createElement('a');a.href=c.link;a.textContent='Review Razorpay subscription ↗';a.target='_blank';a.rel='noopener noreferrer';el('summary').append(a)
 }
 el('events').replaceChildren()
 for(const e of events){
  const row=document.createElement('tr')
  for(const v of [new Date(e.at).toLocaleString('en-IN'),e.question,e.answer||'—',e.state]){
   const cell=document.createElement('td');cell.textContent=v;row.append(cell)
  }
  el('events').append(row)
 }
 if(!events.length)el('events').innerHTML='<tr><td colspan="4">No messages yet.</td></tr>'
 controls()
}
el('login').onsubmit=async e=>{
 e.preventDefault()
 try{show(await call('login',{email:el('email').value,password:el('password').value}));el('login').reset()}
 catch(err){el('authError').textContent=err.message}
}
el('exit').onclick=async()=>{await call('logout');location.reload()}
el('persona').oninput=()=>{controls();note('')}
for(const b of document.querySelectorAll('[data-preset]'))b.onclick=()=>{
 if(el('persona').value.trim()&&!confirm('Replace the text in the prompt box?'))return
 el('persona').value=presets[b.dataset.preset];controls();note('')
}
async function save(action){
 if(busy)return
 const draft=el('persona').value
 busy=true;controls();el('persona').disabled=true
 try{
  show(await call('assistant',{action,persona:draft}))
  if(action==='pause')el('persona').value=draft
  note(action==='start'?'Auto-replies enabled.':action==='pause'?'Auto-replies paused.':'Reply style saved.')
 }catch(e){note(e.message,true)}finally{busy=false;el('persona').disabled=false;controls()}
}
el('toggle').onclick=()=>save(current.assistant.requested?'pause':'start')
el('save').onclick=()=>save('save')
el('link').onclick=e=>{if(dirty&&!confirm('Leave without saving your prompt?'))e.preventDefault()}
el('unlink').onclick=async()=>{
 if(!confirm('Stop replies and remove this workspace’s access token? Revoke the integration in Meta separately.'))return
 try{show(await call('link/remove'));note('Disconnected.')}catch(e){note(e.message,true)}
}
el('try').onsubmit=async e=>{
 e.preventDefault()
 const text=el('sample').value.trim()
 if(!text)return
 el('question').textContent=text;el('test').disabled=true;el('kind').textContent='AI assistant';el('answer').textContent='Writing a reply…'
 try{
  const r=await call('preview',{text,persona:el('persona').value})
  el('kind').textContent=r.ai?'AI assistant · Prompt preview':'FAQ preview · Style not applied'
  el('answer').textContent=r.answer
 }catch(err){el('answer').textContent=err.message}finally{el('test').disabled=false}
}
call('me').then(show).catch(()=>{})
