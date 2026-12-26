const el=id=>document.getElementById(id)
let [member,invite]=location.hash.slice(1).split('.')
if(invite){
 history.replaceState(null,'','/team')
 el('member').value=member
 el('member').readOnly=true
 el('heading').textContent='Join the team · Save your member ID and set a password'
 el('password').autocomplete='new-password'
 el('submit').textContent='Join team'
}
async function api(action,fields={}){
 const r=await fetch('/api/team',{method:'POST',headers:{'Content-Type':'application/json','X-Local':'1'},body:JSON.stringify({action,...fields})})
 const result=await r.json()
 if(!r.ok){
  if(r.status===401){el('work').hidden=true;el('auth').hidden=false;el('chats').replaceChildren()}
  throw Error(result.error||'Please retry.')
 }
 return result
}
async function run(fn){
 el('notice').textContent=''
 try{await fn()}catch(e){el('notice').textContent=e.message}
}
async function inbox(){
 const r=await api('inbox')
 el('auth').hidden=true;el('work').hidden=false
 el('role').textContent=r.business+' · '+r.name+' · '+r.role
 el('chats').replaceChildren()
 for(const c of r.chats){
  const row=document.createElement('section'),name=document.createElement('strong'),text=document.createElement('p')
  row.className='card'
  name.textContent='Buyer '+c.thread.slice(-6)+' · '+c.stage+' · '+new Date(c.last_in).toLocaleString()
  text.textContent=c.optout?'Opted out':c.latest
  row.append(name,text)
  if(!c.optout){
   const b=document.createElement('button')
   b.textContent=c.paused?'Resume AI':'Take over'
   b.onclick=()=>run(async()=>{
    if(!confirm(b.textContent+' for this buyer?'))return
    await api(c.paused?'resume':'claim',{thread:c.thread,revision:c.revision})
    await inbox()
   })
   row.append(b)
  }
  el('chats').append(row)
 }
 if(!r.chats.length)el('chats').textContent='No conversations available yet.'
}
el('access').onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
  await api(invite?'join':'login',{member:el('member').value.trim(),password:el('password').value,invite})
  el('password').value='';invite=''
  el('member').readOnly=false
  el('heading').textContent='Member sign-in';el('submit').textContent='Sign in'
  await inbox()
 })
}
el('refresh').onclick=()=>run(inbox)
el('exit').onclick=()=>run(async()=>{await api('logout');location.replace('/team')})
if(!invite)inbox().catch(()=>{})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
