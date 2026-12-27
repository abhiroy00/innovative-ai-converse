async function clientManager({api,esc,money,tag,draft}){
 const target=document.getElementById('panel')
 const $=id=>document.getElementById(id)
 target.innerHTML='<div class="card">Loading workspaces…</div>'
 try{
 let search=draft?.email||''
 let {clients,ready,pending=[],page=0,total=clients.length,size=100}=await api('clients/list',{search})
 if(location.hash!=='#clients')return
 const attention=c=>c.active&&c.health?.alert
 const active=clients.filter(c=>c.active)
 const count=clients.reduce((n,c)=>n+c.used,0)
 const metric=(k,v)=>'<div class="card metric"><small>'+k+'</small><strong>'+esc(v)+'</strong></div>'
 const provider=(name,ok,desc)=>'<div class="line"><div><strong>'+name+'</strong><small>'+desc+'</small></div>'+tag(ok?'Keys set':'Not configured',!ok)+'</div>'
 target.innerHTML='<section class="card"><form id="directory"><label>Search all clients<input id="directoryTerm" type="search" maxlength="180" placeholder="Company or email" value="'+esc(search)+'"></label><div class="actions"><button>Search</button><button type="button" class="light" id="clearDirectory">Clear</button><button type="button" class="light" id="prevClients">Previous</button><button type="button" class="light" id="nextClients">Next</button></div><small id="directoryInfo" role="status"></small></form></section><div class="tiles">'+metric('Client accounts',clients.length)+metric('Access enabled',active.length)+metric('Monthly plan value',money(active.filter(c=>!c.trial).reduce((s,c)=>s+c.monthly,0)))+metric('Replies this month',count)+'</div>'+
 '<section class="card"><div class="row"><h2 id="requestCount">Trial requests</h2><a href="/agency?admin">Manage agencies ↗</a><a href="/operations">Support, revenue &amp; recovery ↗</a></div><p>Confirm the email with the business before sharing a one-time invitation. Starter trials last 7 days.</p><div id="requests"></div><dialog class="card" id="inviteDialog"><h2>Private invitation</h2><p id="recipient"></p><input readonly id="inviteUrl" aria-label="One-time activation URL"><p>Share privately. Valid for 24 hours. A new link invalidates the previous one.</p><button id="copyInvite">Copy link</button> <button class="light" id="closeInvite">Close</button></dialog></section>'+
 '<section class="card"><div class="row"><h2>Workspace alerts</h2><button id="checkHealth" class="light">Refresh status</button></div>'+ '<small id="checked" role="status"></small><div id="notices"></div></section>'+
 '<section class="card"><div class="row"><h2>Client workspaces</h2><div class="actions"><a href="/portal" target="_blank" rel="noopener">Client login ↗</a><button id="createClient">+ New client</button></div></div><p>Each account has its own login, FAQ, message history and monthly allowance. Plan value excludes setup fees and does not track cash received.</p><div id="segments" class="actions"></div><input id="findClient" placeholder="Filter this page" aria-label="Search clients"><div id="accounts" class="scroll"></div></section>'+
 '<div class="pair integration"><section class="card"><h2>Integration settings</h2>'+
 '<div class="line"><strong>WhatsApp Web connector</strong>'+tag(ready.online?'Online':'Offline',!ready.online)+'</div>'+
 provider('WhatsApp Cloud API',ready.meta,'Check incoming messages and delivery receipts after setup')+
 provider('Meta client onboarding',ready.signup,ready.missing?.length?'Missing settings · '+esc(ready.missing.join(', ')):ready.signup?'Embedded signup configured':'Check ID, graph version and token key format')+
 '<small>Webhook callback</small><code>'+esc(location.origin)+'/api/hooks/meta</code>'+
 provider('Razorpay · '+ready.mode,ready.billing,'Plan IDs: '+(ready.plans.join(', ')||'none'))+
 '<small>Razorpay subscription webhook</small><code>'+esc(location.origin)+'/api/hooks/razorpay</code>'+
 provider('Website AI',ready.ai,'Customer portals preview approved FAQ answers')+
 '<small>These checks confirm local configuration only. Live connectivity and webhooks need verification.</small></section>'+
 '<section class="card dark"><h2>Onboarding checklist</h2><p>1. Create the account and add approved FAQ replies.</p><p>2. Leave Meta phone ID blank. Set the access date, confirm billing and enable access.</p><p>3. Share the portal login privately. The client chooses QR or phone code, reviews their prompt and turns replies on.</p><a href="/portal" target="_blank" rel="noopener">Preview client sign-in ↗</a></section></div>'+
 '<dialog id="clientDialog"><form id="clientForm"><div class="row"><h2 id="clientHeading">New client</h2><button type="button" id="dismiss" class="light">Close</button></div>'+
 '<label>Company name<input name="name" maxlength="100" required></label><label>Client login email<input type="email" name="email" autocomplete="off" required></label>'+
 '<label id="clientPass">Client password<input name="password" type="password" minlength="12" maxlength="200" autocomplete="new-password"><small id="pwHelp">Use at least 12 characters. Share privately.</small></label>'+
 '<div class="pair"><label>Plan<select name="plan"><option>Starter</option><option>Growth</option><option>Business</option></select></label><label>Manual access through<input name="until" type="date" required></label></div>'+
 '<label>Connection method<select id="channel"><option value="qr">WhatsApp Web · QR or pairing code</option><option value="meta">Meta Cloud API</option></select><small id="channelHelp"></small></label><label id="metaField">Meta phone number ID<input name="phone" inputmode="numeric" pattern="[0-9]{5,30}" placeholder="ID from Meta Business Manager"></label>'+
 '<label>Approved FAQ replies<textarea name="faq" maxlength="20000" rows="5" placeholder="hours timing | We open at 10 AM.&#10;address location | Our store is in Delhi."></textarea><small>Enter keywords, a vertical bar and the approved answer on each line. Use only this client’s content.</small></label>'+
 '<label class="toggle"><input name="enabled" type="checkbox"> Enable automated replies within the access period</label><div id="clientError" role="alert"></div><button id="saveClient">Save client</button></form></dialog>'
 const refresh=$('checkHealth')
 const due=c=>c.active&&(c.pay==='manual'?c.renew:c.paidUntil)<=Date.now()+604800000
 const full=c=>c.sessions>=c.sessionLimit
 const billing=c=>!['manual','active','completed'].includes(c.pay)
 const invite=$('inviteDialog')
 $('closeInvite').onclick=()=>invite.close()
 invite.onclose=()=>{$('inviteUrl').value='';update()}
 $('copyInvite').onclick=async()=>{
  $('inviteUrl').select()
  try{await navigator.clipboard.writeText($('inviteUrl').value);$('copyInvite').textContent='Copied'}catch{$('copyInvite').textContent='Select and copy manually'}
 }
 $('requests').onclick=async e=>{
  const row=pending.find(x=>x.id===e.target.dataset.request)
  if(!row)return
  const action=e.target.dataset.action
  if(!confirm(action==='invite'?'Verified '+row.email+'? Create a new link and invalidate any previous one?':'Remove request and invalidate any invitation for '+row.email+'?'))return
  e.target.disabled=true
  try{
   const result=await api('clients/trial',{id:row.id,action,verified:true})
   if(!invite.isConnected)return
   if(result.token){
    $('recipient').textContent=row.email
    $('inviteUrl').value=location.origin+'/start#invite='+result.token
    $('copyInvite').textContent='Copy link'
    invite.showModal()
   }else await update()
  }catch(err){alert(err.message)}
  finally{e.target.disabled=false}
 }
 function notices(){
  $('requestCount').textContent='Trial requests · '+pending.length
  $('requests').innerHTML=pending.map(x=>'<div class="line"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.email)+(x.source?' · Referred by '+esc(x.source):'')+'</small></div><div class="actions"><button data-request="'+esc(x.id)+'" data-action="invite">'+(x.expires>Date.now()?'Replace link':'Create link')+'</button><button class="light" data-request="'+esc(x.id)+'" data-action="decline">Decline</button></div></div>').join('')||'<small>No pending requests</small>'
  $('checked').textContent='Checked '+new Date().toLocaleTimeString()+' · Refreshes every minute while visible'
  $('notices').innerHTML=clients.map(c=>{
   const issues=[]
   if(attention(c))issues.push([c.health.title,c.health.action].filter(Boolean).join(' — '))
   if(due(c))issues.push('Access ends '+new Date(c.pay==='manual'?c.renew:c.paidUntil).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'}))
   if(full(c))issues.push('All '+c.sessionLimit+' browser slots in use')
   if(billing(c))issues.push('Subscription '+c.pay)
   return issues.length?'<div class="line"><div><strong>'+esc(c.name)+'</strong><small>'+esc(issues.join(' · '))+'</small></div><button class="light" data-view="'+esc(c.id)+'">Review</button></div>':''
  }).join('')||'<p>No active alerts.</p>'
 }
 $('notices').onclick=e=>{
  const c=clients.find(x=>x.id===e.target.dataset.view)
  if(c){segment='All clients';$('findClient').value=c.email;draw();$('findClient').focus()}
 }
 async function update(nextPage=page,term=search){
  if(!Number.isInteger(nextPage))nextPage=page
  if(!refresh.isConnected||refresh.disabled||document.hidden||document.querySelector('dialog[open]'))return
  refresh.disabled=true
  try{
   const next=await api('clients/list',{page:nextPage,search:term})
   if(!refresh.isConnected||document.querySelector('dialog[open]'))return
   if(page!==nextPage||term!==search){segment='All clients';$('findClient').value=''}
   page=next.page||0;total=next.total??next.clients.length;search=term
   clients=next.clients;ready=next.ready;pending=next.pending||[]
   notices();draw()
   const enabled=clients.filter(c=>c.active)
   const values=[clients.length,enabled.length,money(enabled.filter(c=>!c.trial).reduce((n,c)=>n+c.monthly,0)),clients.reduce((n,c)=>n+c.used,0)]
   target.querySelectorAll('.tiles .metric strong').forEach((v,i)=>v.textContent=values[i])
  }catch{if(refresh.isConnected)$('checked').textContent='Refresh failed. Showing previous results.'}
  finally{refresh.disabled=false}
 }
 refresh.onclick=update
 const timer=setInterval(()=>refresh.isConnected?update():clearInterval(timer),60000)
 notices()
 const segments={
  'Free trials':c=>c.trial,
  'Attention':attention,
  'Browser slots full':full,
  'Billing review':billing,
  'All clients':()=>true,
  'Needs linking':c=>c.active&&!c.phone&&!['Linked','Enabled'].includes(c.qr),
  'Due in 7 days':due,
  'Usage ≥ 80%':c=>c.active&&c.used>=c.limit*.8,
  'Inactive':c=>!c.active
 }
 let segment='All clients'
 $('segments').onclick=e=>{
  if(!e.target.dataset.segment)return
  segment=e.target.dataset.segment
  draw()
 }
 $('directory').onsubmit=e=>{e.preventDefault();update(0,$('directoryTerm').value.trim())}
 $('clearDirectory').onclick=()=>{$('directoryTerm').value='';update(0,'')}
 $('prevClients').onclick=()=>update(page-1)
 $('nextClients').onclick=()=>update(page+1)
 function draw(){
  $('prevClients').disabled=page===0
  $('nextClients').disabled=(page+1)*size>=total
  $('directoryInfo').textContent=(total?page*size+1:0)+'–'+(page*size+clients.length)+' of '+total+' matches · Metrics, alerts and filters below cover this page.'
  $('segments').innerHTML=Object.entries(segments).map(([label,match])=>'<button class="light" aria-pressed="'+(segment===label)+'" data-segment="'+label+'">'+label+' · '+clients.filter(match).length+'</button>').join('')
  const q=$('findClient').value.toLowerCase()
  const list=clients.filter(segments[segment]).filter(c=>(c.name+' '+c.email).toLowerCase().includes(q))
  $('accounts').innerHTML=list.length?'<table><thead><tr><th>Company</th><th>Plan</th><th>Usage</th><th>Access</th><th>Billing</th><th>Portal access</th><th>Manage</th></tr></thead><tbody>'+list.map(c=>{
   const end=c.pay==='manual'?c.renew:c.paidUntil
   const checkout=!c.agency&&ready.billing&&ready.plans.includes(c.plan)&&c.pay==='manual'
   const status=c.health?.title||(!c.enabled?'Paused':!c.active?'Inactive':c.used>=c.limit?'Limit reached':c.qr||(!c.phone||!ready.meta?'Setup needed':'Enabled'))
   return '<tr><td>'+esc(c.name)+'<small>'+esc(c.email)+'</small></td><td>'+esc(c.plan)+'<small>'+money(c.monthly)+'/mo</small></td><td>'+c.used+' / '+c.limit+'<progress max="'+c.limit+'" value="'+c.used+'"></progress></td><td>'+tag(status,c.health?.alert??(status!=='Enabled'))+'<small>'+(end?new Date(end).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'}):'Pending')+'</small></td><td>'+esc(c.trial?'Free trial':c.pay)+(ready.billing&&!['manual','creating'].includes(c.pay)?'<br><button class="link" data-verify="'+esc(c.id)+'">Verify status</button>':'')+(checkout?'<br><button class="link" data-pay="'+c.id+'">Create subscription</button>':c.link&&c.pay==='created'?'<br><a href="'+esc(c.link)+'" target="_blank" rel="noopener">Checkout ↗</a>':'')+'</td><td>'+c.sessions+' / '+c.sessionLimit+' sessions'+(c.sessions?'<br><button class="link" data-devices="'+c.id+'">Browsers</button> · <button class="link" data-reset="'+c.id+'">Sign out all</button>':'')+'</td><td><button class="light" data-client="'+c.id+'">Manage</button></td></tr>'
  }).join('')+'</tbody></table>':'<div class="empty">'+(clients.length?'No matching accounts.':'No client accounts yet. Create a draft to get started.')+'</div>'
 }
 const f=$('clientForm')
 let id,originalPhone
 function channel(){
  const meta=$('channel').value==='meta'
  $('metaField').hidden=!meta
  f.elements.phone.disabled=!meta
  f.elements.phone.required=meta
  $('channelHelp').textContent=meta?'Use the ID issued by Meta. Never enter a mobile number here.':'Active clients can link one number by QR or phone code. WhatsApp Web is unofficial and may lead to restrictions.'
 }
 $('channel').onchange=channel
 function edit(c={}){
  f.reset();id=c.id
  originalPhone=c.phone
  $('channel').value=c.phone?'meta':'qr'
  channel()
  $('clientHeading').textContent=id?'Manage client':'New client'
  $('clientError').textContent=''
  for(const k of ['name','email','phone','faq','plan'])if(c[k])f.elements[k].value=c[k]
  f.elements.enabled.checked=!!c.enabled
  f.elements.until.value=new Date((c.renew||Date.now()+29*86400000)+19800000).toISOString().slice(0,10)
  f.elements.until.title=c.trial?'Changing the access date converts this trial to manual access. No payment is collected.':''
  f.elements.plan.title='Changing the plan signs out all client browsers.'
  f.elements.plan.disabled=!!id&&c.pay!=='manual'
  f.elements.until.readOnly=f.elements.plan.disabled
  f.elements.password.required=!id
  $('pwHelp').textContent=id?'Leave blank to keep the current password.':'Use at least 12 characters. Share privately.'
  if(c===draft){
   f.elements.enabled.checked=false
   $('pwHelp').textContent='Website enquiry. Verify email and billing before enabling access. Use a unique password.'
  }
  $('clientDialog').showModal()
 }
 $('findClient').oninput=draw
 $('createClient').onclick=()=>edit()
 $('dismiss').onclick=()=>$('clientDialog').close()
 $('accounts').onclick=async e=>{
  const d=e.target.dataset
  if(d.verify){
   e.target.disabled=true
   try{
    await api('clients/verify',{id:d.verify})
    await update()
    if(refresh.isConnected&&$('checked').textContent.startsWith('Checked'))$('checked').textContent='Subscription verified · '+$('checked').textContent
   }catch(err){alert(err.message)}
   finally{e.target.disabled=false}
   return
  }
  if(d.devices){
   const client=clients.find(c=>c.id===d.devices)
   const panel=document.createElement('dialog')
   panel.className='card'
   const title=document.createElement('h2')
   title.textContent=client.name+' · Active browsers'
   const close=document.createElement('button')
   close.textContent='Close'
   close.onclick=()=>panel.close()
   panel.append(title,close)
   panel.onclose=()=>panel.remove()
   target.append(panel)
   panel.showModal()
   try{
    const result=await api('clients/devices',{id:client.id})
    for(const x of result.sessions){
     const line=document.createElement('p'),off=document.createElement('button')
     line.textContent=x.device+' · Signed in '+new Date(x.started).toLocaleString()+' · Last active '+(x.seen?new Date(x.seen).toLocaleString():'Unknown')+' '
     off.textContent='Sign out'
     off.onclick=async()=>{
      if(!confirm('Sign out this browser for '+client.name+'? WhatsApp stays linked.'))return
      try{
       await api('clients/devices',{id:client.id,action:'revoke',ref:x.ref,confirm:true})
       panel.close()
       await clientManager({api,esc,money,tag})
      }catch(err){alert(err.message)}
     }
     line.append(off);panel.append(line)
    }
    if(!result.sessions.length)panel.append('No active browsers.')
   }catch(err){panel.close();alert(err.message)}
   return
  }
  if(d.reset&&confirm('Sign this client out of every browser? Their WhatsApp link and automation stay unchanged. Change their password too if it was shared.')){
   try{await api('clients/reset-sessions',{id:d.reset,confirm:true});await clientManager({api,esc,money,tag})}
   catch(err){alert(err.message)}
   return
  }
  if(d.client)edit(clients.find(c=>c.id===d.client))
  if(d.pay){
   const c=clients.find(c=>c.id===d.pay)
   if(!confirm('Create a '+ready.mode+' Razorpay subscription for '+c.name+' at '+money(c.monthly)+' per month for 12 months? Manual access ends until payment. Setup fees are separate.'))return
   e.target.disabled=true
   try{await api('clients/checkout',{id:c.id});await clientManager({api,esc,money,tag})}catch(err){alert(err.message);e.target.disabled=false}
  }
 }
 f.onsubmit=async e=>{
  e.preventDefault()
  if(originalPhone&&$('channel').value==='qr'&&!confirm('Remove the Meta ID and pause automated replies for this client?'))return
  $('saveClient').disabled=true
  try{
   await api('clients/save',{...Object.fromEntries(new FormData(f)),id,plan:f.elements.plan.value,enabled:f.elements.enabled.checked})
   $('clientDialog').close();await clientManager({api,esc,money,tag})
  }catch(err){$('clientError').textContent=err.message}
  finally{if($('saveClient'))$('saveClient').disabled=false}
 }
 draw()
 if(draft){
  const existing=clients.find(c=>c.email===draft.email)
  if(existing){
   $('findClient').value=draft.email
   draw()
  }else edit(draft)
 }
 }catch(e){if(location.hash==='#clients')target.textContent=e.message}
}
