const el=id=>document.getElementById(id)
async function call(path,body={}){
 const r=await fetch('/api/portal/'+path,{method:'POST',headers:{'X-Local':'1'},body:JSON.stringify(body)})
 const d=await r.json()
 if(!r.ok)throw Error(d.error)
 return d
}
function show({client:c,events}){
 el('company').textContent=c.name
 el('gate').hidden=true;el('portal').hidden=false
 const summary=el('summary')
 summary.innerHTML='<div class="tiles"></div><div class="card portal-plan"><div class="row"><h2>Subscription</h2><span class="tag"></span></div><p></p></div>'
 const end=c.pay==='manual'?c.renew:c.paidUntil
 for(const [title,value] of [['Monthly plan',c.plan],['Monthly fee','₹'+c.monthly.toLocaleString('en-IN')],['Used this month',c.used+' / '+c.limit],['Remaining',Math.max(0,c.limit-c.used)]]){
  const box=document.createElement('div');box.className='card metric'
  const label=document.createElement('small'),amount=document.createElement('strong')
  label.textContent=title;amount.textContent=value;box.append(label,amount);summary.firstChild.append(box)
 }
 summary.querySelector('span').textContent=c.active?'Access enabled':'Access inactive'
 summary.querySelector('p').textContent='Billing: '+c.pay+' · '+(end?'Access through '+new Date(end).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'}):'Awaiting payment')+'. Usage resets on the first of each month (IST).'
 if(c.link&&c.pay==='created'){
  const a=document.createElement('a');a.href=c.link;a.textContent='Review Razorpay subscription ↗';a.target='_blank';a.rel='noopener noreferrer';summary.lastChild.append(a)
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
}
el('login').onsubmit=async e=>{
 e.preventDefault()
 try{show(await call('login',{email:el('email').value,password:el('password').value}));el('login').reset()}
 catch(err){el('authError').textContent=err.message}
}
el('exit').onclick=async()=>{await call('logout');location.reload()}
el('reload').onclick=()=>location.reload()
call('me').then(show).catch(()=>{})

el('try').onsubmit=async e=>{
 e.preventDefault()
 try{el('answer').textContent=(await call('preview',{text:el('sample').value})).answer}
 catch(err){el('answer').textContent=err.message}
}
