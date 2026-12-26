const $=id=>document.getElementById(id),content=$('content'),popup=$('popup'),admin=document.body.classList.contains('operations'),recover=document.body.classList.contains('recover')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const date=n=>new Date(n).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST'
const money=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2})
const btn=(action,id,label)=>'<button type="button" data-action="'+action+'" data-id="'+esc(id)+'">'+label+'</button>'
const line=(label,hint='',actions='')=>'<div class="row line"><div><strong>'+esc(label)+'</strong><small>'+esc(hint)+'</small></div><div class="actions">'+actions+'</div></div>'
const stat=(label,v)=>'<div class="stat"><small>'+label+'</small><strong>'+esc(v)+'</strong></div>'
const area='<label>Message<textarea name="body" maxlength="2000" required placeholder="Describe what happened. Leave out passwords, QR codes and customer data."></textarea></label>'
const submit=label=>'<button class="primary">'+label+'</button>'
const note=text=>{($('dialogNote')||$('message')).textContent=text}
let working=false
async function api(action,more={}){
 const r=await fetch('/api/'+(recover?'recovery':admin?'service':'portal/service'),{method:'POST',headers:{'Content-Type':'application/json','X-Local':'1'},body:JSON.stringify({action,...more})})
 if(r.status===401){content.innerHTML='<section>Please <a href="/'+(admin?'admin':'portal')+'">sign in</a> to continue.</section>';throw Error('Session expired.')}
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'Try again later.')
 return data
}
function operations(d){
 return '<div class="tabs"><a href="#inbox">Inbox</a><a href="#access">Recovery</a><a href="#cash">Receipts</a><a href="#identity">Branding</a></div>'+
 '<div class="grid">'+stat('Payments · last 30 days',money(d.totals.recent/100))+stat('All recorded payments',money(d.totals.total/100))+stat('Monthly plan value',money(d.monthly))+stat('Active trials',d.trials)+'</div>'+
 '<section><h2>Renewals & reminders</h2><p>Monthly value excludes trials. Payment totals include only receipts you record here.</p>'+
 line('Razorpay',d.billing?d.mode+' · Webhooks and scheduled status checks enabled':'Not configured · Verify manual renewals before extending access')+
 line('Service email',d.mail?'Enabled · Welcome, trial reminders and password resets':'Off · Share recovery links privately after verification')+
 '<h3>Access ending within 72 hours</h3>'+(d.expiring.map(x=>line(x.name,(x.trial?'Trial · ':'Plan · ')+date(x.end))).join('')||'<small>Nothing due.</small>')+
 (d.activity.length?'<details><summary>Recent emails</summary>'+d.activity.map(x=>line(x.kind,x.state+' · '+date(x.at))).join('')+'</details>':'')+'</section>'+
 '<section id="access"><h2>Recovery requests</h2><p>Verify ownership independently. Send the link only to the registered address. Issuing another link invalidates the previous one.</p>'+
 (d.requests.map(x=>line(x.email,date(x.requested)+(x.expires>Date.now()?' · Link issued':''),btn('issue',x.account,'Issue link')+btn('dismiss',x.account,'Dismiss'))).join('')||'<small>No requests in the last 24 hours.</small>')+'</section>'
}
function settings(d){
 return '<section id="cash"><h2>Payment register</h2><p>Record payments after checking your bank or provider. This does not charge anyone or extend access.</p><form data-form="record"><div class="grid"><label>Client<select name="id" required><option value="">Select a client</option>'+d.accounts.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name+' · '+c.email)+'</option>').join('')+'</select></label><label>Amount in INR<input type="number" name="amount" min="0.01" max="100000000" step="0.01" required></label><label>Payment reference<input name="reference" minlength="4" maxlength="60" required></label></div>'+submit('Record payment')+'</form><h3>Latest receipts</h3>'+
 d.receipts.map(r=>line(r.name+' · '+money(r.paise/100),r.reference+' · '+date(r.at)+(r.voided?' · Voided':''),r.voided?'':btn('void',r.reference,'Void'))).join('')+'</section>'+
 '<section id="identity"><h2>Portal branding</h2><p>Applies to the client portal, recovery, support and operations pages for all clients.</p><form data-form="brand"><div class="grid"><label>Brand name<input name="name" required maxlength="40" value="'+esc(d.brand.name)+'"></label><label>Monogram<input name="initials" required maxlength="3" value="'+esc(d.brand.initials)+'"></label><label>Accent<select name="tone">'+['jade','blue','plum'].map(x=>'<option '+(x===d.brand.tone?'selected':'')+'>'+x+'</option>').join('')+'</select></label></div>'+submit('Save branding')+'</form></section>'
}
async function load(){
 const d=await api('list')
 content.innerHTML=(admin?operations(d):'<section><h2>New ticket</h2><p>Replies appear here. Refresh to see updates.</p><form data-form="new"><label>Subject<input name="subject" maxlength="100" required></label>'+area+submit('Submit ticket')+'</form></section>')+
 '<section id="inbox"><h2>Support tickets</h2>'+(d.cases.map(c=>line(c.subject,(admin?c.name+' · ':'')+c.state+' · '+date(c.updated),btn('thread',c.id,'View ticket'))).join('')||'<p>No tickets yet.</p>')+'</section>'+(admin?settings(d):'')
}
function dialog(html){
 popup.innerHTML='<div class="row"><strong>Details</strong>'+btn('exit','','Done')+'</div><p id="dialogNote" role="status"></p>'+html
 if(!popup.open)popup.showModal()
}
popup.onclose=()=>popup.replaceChildren()
async function thread(id){
 const {item,posts}=await api('thread',{id})
 dialog('<h2>'+esc(item.subject)+'</h2>'+posts.reverse().map(p=>'<div class="bubble '+(p.staff?'staff':'')+'"><small>'+(p.staff?'Support':'Client')+' · '+date(p.at)+'</small>'+esc(p.body)+'</div>').join('')+
 (item.state==='Closed'?btn('reopen',id,'Reopen ticket'):'<form data-form="reply"><input type="hidden" name="id" value="'+esc(id)+'">'+area+submit('Reply')+' '+btn('close',id,'Resolve ticket')+'</form>'))
 popup.scrollTop=popup.scrollHeight
}
const token=new URLSearchParams(location.hash.slice(1)).get('token')
async function run(fn){
 if(working)return
 working=true;note('')
 try{await fn()}catch(e){note(e.message)}finally{working=false}
}
document.addEventListener('submit',e=>{
 e.preventDefault()
 const form=e.target,action=form.dataset.form,data=Object.fromEntries(new FormData(form))
 run(async()=>{
  if(action==='record'){
   if(!confirm('Record this verified receipt?'))return
   data.paise=Math.round(Number(data.amount)*100)
  }
  if(action==='reset')data.token=token
  await api(action,data)
  if(recover){
   history.replaceState(null,'','/recover')
   content.innerHTML='<section><p>'+(token?'Password updated. All previous sessions were signed out. Two-step verification remains enabled if configured.':'If the account exists, the request is registered. Check your email or contact your administrator for a private link. Each link lasts 15 minutes.')+'</p><a href="/portal">Return to sign in →</a></section>'
   return
  }
  if(action==='brand'){location.reload();return}
  await load()
  if(action==='reply')await thread(data.id)
  note(action==='new'?'Ticket submitted.':'Saved.')
 })
})
document.addEventListener('click',e=>{
 const {action,id}=e.target.dataset
 if(action==='exit'){popup.close();return}
 if(!action)return
 run(async()=>{
  if(action==='thread')return thread(id)
  if(action==='issue'){
   if(!confirm('Have you verified the client’s identity independently?'))return
   const r=await api(action,{id,verified:true})
   dialog('<h2>Private reset link</h2><p>Only for '+esc(r.email)+' · Expires in 15 minutes.</p><input id="link" aria-label="Private link" readonly>')
   $('link').value=location.origin+'/recover#token='+r.token
   $('link').select()
  }else{
   if(['void','dismiss'].includes(action)&&!confirm(action==='void'?'Exclude this payment from totals? No refund is issued.':'Invalidate the link and remove the request?'))return
   await api(action,{id})
   popup.close()
  }
  await load()
 })
})
if(recover){
 window.addEventListener('hashchange',()=>location.reload())
 content.innerHTML='<section><form method="post" data-form="'+(token?'reset':'request')+'">'+(token?'<label>New password · 12 or more characters<input type="password" name="password" autocomplete="new-password" minlength="12" maxlength="200" required></label>'+submit('Update password'):'<p>For client accounts only. Your administrator may need to verify your identity.</p><label>Registered email<input name="email" type="email" autocomplete="email" maxlength="180" required></label>'+submit('Request reset link'))+'</form></section>'
}else{
 $('refresh').onclick=()=>run(load)
 run(load)
}
