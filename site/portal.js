const el=id=>document.getElementById(id)
const presets=[
 'Friendly Hinglish mein reply karo. Customer ko “aap” bolo. Pehle unke sawaal ka seedha jawab do, phir zarurat ho toh ek chhota question poochho. 1–2 lines mein baat karo. Price ya booking guess mat karo. Example: “Haan ji, bilkul! Aapko kis service ki details chahiye?”',
 'Use warm, professional English. Answer directly in two short sentences. No emojis or sales pitch. Ask one helpful follow-up only if necessary. If something is uncertain, offer to connect the customer with the team.',
 'सरल हिन्दी में जवाब दें। ग्राहक को “आप” कहें। एक या दो वाक्य लिखें। एक बार में एक ही सवाल पूछें। अगर कीमत या समय मालूम न हो तो टीम से पुष्टि करने को कहें।'
]
const guides={
 'Web & software agency':'Ask what the customer wants users to do. Clarify platform and scope before quoting. Avoid promising launch dates.',
 'Jewellery shop':'Use published design codes and product photos. Confirm metal, purity, weight, size and availability only from approved details. Never estimate gold rates or making charges.',
 'Interior design':'Start with room type and locality. Ask for approximate area before discussing a site visit.',
 'Real estate':'Clarify rent or purchase, preferred locality and budget. Verify availability before offering a visit.',
 'Coaching centre':'Ask which course or exam and preferred batch. Use published fees only. Never promise results.',
 'Travel agency':'Ask for destination, dates and group size. Confirm current availability before discussing booking.',
 'Salon & beauty':'Ask for the service and preferred date. A requested time is not a confirmed appointment.',
 'Furniture store':'Clarify dimensions, material and delivery area. Check stock before offering dispatch.',
 'Solar installation':'Ask whether the property is residential or commercial and approximate usage. Avoid savings guarantees.',
 'Photography':'Clarify event date, location and duration. Check availability before discussing a package.',
 'Wholesale & retail':'Ask for product and quantity. Confirm order minimums, stock and shipping before quoting.'
}
for(const name of Object.keys(guides))el('industry').add(new Option(name,name))
el('industry').onchange=()=>{el('industryHint').textContent=guides[el('industry').value]||''}
let current,dirty=false,busy=false
async function call(path,body={}){
 const r=await fetch('/api/portal/'+path,{signal:path==='qr'?AbortSignal.timeout(12000):undefined,method:'POST',headers:{'X-Local':'1','Content-Type':'application/json'},body:JSON.stringify(body)})
 if(r.status===401&&path!=='login'&&path!=='me')location.reload()
 const d=await r.json()
 if(!r.ok)throw Error(d.error||'Please retry.')
 return d
}
function note(text,error=false){el('notice').textContent=text;el('notice').className=error?'error':''}
let testedPrompt=null
el('compose').onclick=()=>{
 const offer=el('offer').value.trim()
 if(!offer){el('draftError').textContent='Add at least one service first.';el('offer').focus();return}
 el('draftError').textContent=''
 if(el('persona').value.trim()&&!confirm('Replace the current draft?'))return
 const hours=el('hours').value.trim()
 el('persona').value=[
  'You are the WhatsApp assistant for '+current.name+'. Use '+el('voice').value+'. Keep answers short and ask one useful follow-up at a time.',
  'Services: '+offer,
  guides[el('industry').value]||'',
  hours?'Opening hours: '+hours:'',
  el('handoff').value.trim(),
  'Use only approved information. Never invent prices, availability or booking confirmations. If unsure, say the team needs to confirm.'
 ].filter(Boolean).join('\n')
 el('builder').open=false
 el('persona').focus()
 controls()
}
function controls(){
 const c=current,a=c.assistant
 const prompt=el('persona').value.trim()
 const steps=[a.linked,knowledge.saved(),!!prompt,!!prompt&&testedPrompt===prompt,a.running]
 const next=a.running?-1:steps.findIndex((done,i)=>!done&&i!==1)
 document.querySelectorAll('#journey a').forEach((link,i)=>{
  link.classList.toggle('complete',!!steps[i])
  if(i===next)link.setAttribute('aria-current','step')
  else link.removeAttribute('aria-current')
 })
 el('compose').disabled=busy
 dirty=el('persona').value.trim()!==a.persona
 el('counter').textContent=el('persona').value.length+' / 1400'+(dirty?' · Unsaved':'')
 el('save').disabled=busy||!dirty||!el('persona').value.trim()
 el('save').textContent=a.running?'Save live prompt':'Save prompt'
 el('state').textContent=a.running?'● Auto-replies on':'Auto-replies off'
 el('state').className='tag'+(a.running?'':' warn')
 el('toggle').textContent=a.requested?'Pause auto-replies':'Save & turn on'
 el('toggle').className=a.requested?'pause':''
 const why=!a.linked?'Link WhatsApp to activate replies.':!c.active?'Your plan is inactive. Contact the administrator.':c.used>=c.limit?'Monthly reply limit reached.':!el('persona').value.trim()?'Write a prompt to activate replies.':'Replies to new direct text messages only. The assistant identifies itself when asked.'
 el('reason').textContent=why
 el('activationTitle').textContent=a.running?'Auto-replies are on':'Auto-replies are off'
 el('toggle').disabled=busy||(!a.requested&&(!a.linked||!c.active||c.used>=c.limit||!el('persona').value.trim()))
}
function show({client:c,events}){
 seq++;current=c
 checkDelivery()
 if(!el('groupList').children.length)loadGroups()
 requestAnimationFrame(highlightSection)
 knowledge.init()
 el('planLine').textContent=c.plan+' · '+c.used.toLocaleString('en-IN')+' of '+c.limit.toLocaleString('en-IN')+' replies used'
 el('sessionCount').textContent=(c.sessions||1)+' of '+(c.sessionLimit||1)+' browser sessions in use'
 el('otherSessions').disabled=!(c.sessions>1)
 el('tier').textContent=c.trial?'Free trial':c.plan+' · ₹'+c.monthly.toLocaleString('en-IN')
 el('usage').textContent=c.used+' / '+c.limit.toLocaleString('en-IN')
 el('meter').max=c.limit
 el('meter').value=c.used
 el('welcomeTrial').hidden=!c.trial
 el('trialEnd').textContent=(c.renew>Date.now()?'Trial ends ':'Trial ended ')+new Date(c.renew).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST'
 el('referFriend').onclick=async()=>{
  try{
   const {code,activations}=await call('referral')
   const input=document.createElement('input')
   input.readOnly=true;input.value=location.origin+'/start?ref='+code
   input.setAttribute('aria-label','Your referral link')
   el('referralResult').replaceChildren('Activated referrals · '+activations,input)
   input.select()
  }catch{el('referralResult').textContent='Please try again.'}
 }
 const expiry=c.pay==='manual'?c.renew:c.paidUntil
 el('endDate').textContent=expiry?new Date(expiry-1).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium'}):'Pending'
 el('access').textContent=c.active?'Active':'Inactive · Contact support'
 const a=c.assistant
 el('agencyLink').hidden=!c.reseller
 if(c.agencyBrand){
  document.body.dataset.agency='yes'
  document.querySelector('.identity small').textContent=c.agencyBrand.name
  const mark=document.createElement('span')
  mark.className='mark';mark.textContent=c.agencyBrand.initials
  document.querySelector('.identity').firstElementChild.replaceWith(mark)
  document.body.classList.remove('tone-blue','tone-plum','tone-jade')
  document.body.classList.add('tone-'+c.agencyBrand.tone)
  document.title=c.agencyBrand.name+' · WhatsApp assistant'
 }
 el('company').textContent=c.name;el('gate').hidden=true;el('portal').hidden=false
 el('persona').value=a.persona||(a.qr.approved?presets[0]:'')
 renderQR(a.qr)
 el('summary').textContent=(c.trial?'Free trial · ':c.plan+' · ₹'+c.monthly.toLocaleString('en-IN')+'/month · ')+c.used+' / '+c.limit+' replies · '+(c.active?'Active':'Inactive')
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
 try{show(await call('login',{email:el('email').value,password:el('password').value,code:el('otpLogin').value}));el('login').reset()}
 catch(err){el('authError').textContent=err.message}
}
el('otherSessions').onclick=async()=>{
 if(!confirm('Sign out all other browsers? WhatsApp will stay linked.'))return
 try{
  await call('logout-others')
  el('otherSessions').disabled=true
  await deviceList()
 }catch(e){el('sessionCount').textContent=e.message}
}
el('exit').onclick=async()=>{if(knowledge.dirty()&&!confirm('Discard unsaved business knowledge and sign out?'))return;await call('logout');knowledge.logout();location.reload()}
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
  if(action==='pause'){el('persona').value=draft;controls()}
  note(action==='start'?'Auto-replies enabled.':action==='pause'?'Auto-replies paused.':'Reply style saved.')
 }catch(e){note(e.message,true)}finally{busy=false;el('persona').disabled=false;controls()}
}
el('toggle').onclick=()=>{
 if(!current.assistant.requested&&knowledge.dirty()){el('knowledgeCard').scrollIntoView();el('kbFeedback').textContent='Save your draft before activating replies.';return}
 save(current.assistant.requested?'pause':'start')
}
el('save').onclick=()=>save('save')
let qrTimer,seq=0
function renderQR(q){
 clearTimeout(qrTimer)
 const a=current.assistant
 const exists=q.state!=='idle'
 const meta=a.metaAssigned
 const other=a.linked&&!a.qr?.linked&&!exists
 a.qr=q
 a.linked=other||!!q.linked
 a.running=!!(a.linked&&a.requested&&current.active&&current.used<current.limit)
 const phone=['phone','code'].includes(q.state)
 const pairing=exists&&(phone||['starting','scan','failed'].includes(q.state))
 const failed=q.state==='failed'
 el('unlink').hidden=!other||a.managed
 el('privacy').hidden=!a.qrTest||!!meta
 el('connectMeta').hidden=!a.canLink||!current.active||a.linked||exists
 const canPair=a.qrTest&&!meta&&!other&&current.active&&q.online&&(!exists||(pairing&&!q.otherSession))
 el('scan').hidden=!canPair
 el('byPhone').hidden=!canPair
 el('scan').disabled=pairing&&!phone&&!failed
 el('byPhone').disabled=pairing&&phone&&!failed
 if(!canPair||phone)el('numberForm').hidden=true
 el('cancelQR').hidden=!exists
 el('cancelQR').textContent=pairing?'Cancel linking':'Disconnect'
 el('pairing').hidden=!pairing
 el('connectHeading').textContent=a.linked?'WhatsApp connected':pairing?'Link your device':'Link WhatsApp'
 const skip=document.querySelector('#linkCard .skip:last-child')
 skip.hidden=pairing
 skip.href=a.linked?(a.running?'#knowledgeCard':'#activate'):'#trial'
 skip.textContent=a.linked?(a.running?'Review business details →':'Next: review and turn on replies →'):'Try a reply without connecting →'
 el('connection').textContent=other?'Connected · '+a.number:meta?'Meta ID assigned. To use QR, ask your administrator to select WhatsApp Web under Connection method.':!current.active?'Ask your provider to activate your plan. You can test your prompt now.':!q.online?'WhatsApp host offline. Retrying automatically.':q.linked?(a.running?'Connected · Replies on':'Connected · Replies off. Review your reply style and select Save & turn on.'):q.relink?'Session expired. Link the same WhatsApp number again, then turn on auto-replies.':failed?'Linking failed. Cancel and try again.':phone?'Phone pairing':pairing?(q.image?'Waiting for scan…':'Preparing QR…'):exists?'Reconnecting…':'Scan a QR or get a code for your WhatsApp number.'
 if(!a.qrTest){
  el('connectHeading').textContent=a.linked?'WhatsApp Business connected':'WhatsApp Business'
  el('connection').textContent=q.state==='blocked'?'Unofficial connection disabled. Unlink the old device from your phone before connecting with Meta.':a.linked?'Connected through Meta.':!current.active?'Your plan is inactive. Try a practice reply below.':a.canLink?'Continue with Meta to link your business number. Replies stay off until you enable them.':'Meta setup is pending. You can edit your answers and test them here.'
  if(q.state==='blocked')el('cancelQR').textContent='Remove old connection'
 }
 el('pairTitle').textContent=failed?'Please retry':phone?'Enter this code on your phone':'Scan with your phone'
 el('pairSteps').textContent=failed?'Cancel linking, then choose QR or phone number again.':'WhatsApp → Linked devices → Link a device'+(phone?' → Link with phone number instead':'')
 el('pairDigits').hidden=!q.code
 el('pairDigits').textContent=q.code?q.code.slice(0,4)+'–'+q.code.slice(4):''
 const seconds=Math.max(0,Math.ceil((q.expires-Date.now())/1000))
 el('progress').textContent=failed?'':q.otherSession?'Started in another session. Cancel linking here to start again.':!q.online?'Host offline. Retrying…':q.image?'Scan now. The QR refreshes automatically.':q.code?'Enter the code in WhatsApp.':(phone?'Requesting code…':'Waiting for WhatsApp…')+(seconds&&seconds<95?' Taking longer than expected. Cancel linking to retry.':'')
 el('code').hidden=!q.image
 if(q.image)el('code').src=q.image
 else el('code').removeAttribute('src')
 controls()
 if(!other&&a.qrTest)qrTimer=setTimeout(()=>qrAction('status'),pairing?2400:16000)
}
async function qrAction(action,number){
 clearTimeout(qrTimer)
 const request=++seq
 if(action!=='status')el('getCode').disabled=el('byPhone').disabled=el('scan').disabled=true
 el('scanLabel').textContent=action==='start'?'Preparing QR…':'Show QR code'
 if(action!=='status')el('qrError').textContent=''
 try{
  const q=await call('qr',{action,number})
  if(action==='phone')el('pairNumber').value=''
  if(action!=='status')el('numberForm').hidden=true
  const expired=action==='status'&&q.state==='idle'&&current.assistant.qr?.expires
  if(expired)el('qrError').textContent='Linking expired or stopped. Request a fresh QR or phone code.'
  else if(q.image||q.code||q.linked)el('qrError').textContent=''
  if(request!==seq)return
  if(action==='remove'||action==='start'||action==='phone'||q.state==='idle'&&current.assistant.qr.state!=='idle')current.assistant.requested=false
  renderQR(q)
  if((action==='start'||action==='phone')&&!el('pairing').hidden)el('pairing').scrollIntoView({block:'nearest'})
  if(action!=='status')note(action==='remove'?'Replies stopped. Check Linked devices on your phone to confirm removal.':'')
 }catch(e){el('qrError').textContent=e.message;qrTimer=setTimeout(()=>qrAction('status'),6000)}
 finally{
  if(request===seq){
   const state=current.assistant.qr.state
   el('getCode').disabled=false
   el('byPhone').disabled=['phone','code'].includes(state)
   el('scan').disabled=['starting','scan'].includes(state)
   el('scanLabel').textContent='Show QR code'
  }
 }
}
el('byPhone').onclick=()=>{
 el('numberForm').hidden=!el('numberForm').hidden
 if(!el('numberForm').hidden)el('pairNumber').focus()
}
el('numberForm').onsubmit=e=>{
 e.preventDefault()
 const number=el('pairNumber').value.replace(/[\s()-]/g,'').replace(/^\+/,'')
 if(!/^[1-9]\d{7,14}$/.test(number)){el('qrError').textContent='Add the country code, for example +91 before an Indian mobile number.';return}
 if(confirm((el('pairing').hidden?'':'Replace the current pairing request? ')+'Request a code for your own WhatsApp number? Linking gives this unofficial service access to messages and may result in account restrictions.'))qrAction('phone',number)
}
el('scan').onclick=()=>{
 if(confirm((el('pairing').hidden?'':'Replace the current pairing request? ')+'Link a number you manage? This unofficial connection lets the provider host your session and access messages. Account restrictions are possible.'))qrAction('start')
}
el('cancelQR').onclick=()=>{if(confirm('Stop replies and remove this WhatsApp session?'))qrAction('remove')}
el('unlink').onclick=async()=>{
 if(!confirm('Stop replies and remove this workspace’s access token? Revoke the integration in Meta separately.'))return
 try{show(await call('link/remove'));note('Disconnected.')}catch(e){note(e.message,true)}
}
for(const example of document.querySelectorAll('#examples button'))example.onclick=()=>{
 el('sample').value=example.textContent
 el('sample').focus()
}
el('try').onsubmit=async e=>{
 e.preventDefault()
 const text=el('sample').value.trim()
 if(!text)return
 el('trialError').textContent=''
 el('question').textContent=text;el('test').disabled=true;el('kind').textContent='AI assistant';el('answer').textContent='Writing a reply…'
 try{
  const persona=el('persona').value
  const r=await call('preview',{text,persona,notes:knowledge.draft()})
  testedPrompt=r.ai?persona.trim():null
  controls()
  el('kind').textContent=r.ai?'AI assistant · Prompt preview':'Knowledge & FAQ preview · Style not applied'
  el('answer').textContent=r.answer
  if(r.catalogue)el('kind').textContent='Published catalogue'
  if(r.photo){
   const photo=document.createElement('img')
   photo.src='/api/product/'+r.photo;photo.width=160;photo.alt='Product photo'
   el('answer').prepend(photo,document.createElement('br'))
  }
 }catch(err){el('answer').textContent='No reply yet.';el('trialError').textContent=err.message}finally{el('test').disabled=false}
}
call('me').then(show).catch(()=>{})

const setupLinks=[...document.querySelectorAll('#journey a')]
function highlightSection(){
 if(el('portal').hidden)return
 const sections=setupLinks.map(link=>document.querySelector(link.hash))
 const index=sections.findLastIndex(section=>section.getBoundingClientRect().top<=125)
 const end=window.scrollY+innerHeight>=document.documentElement.scrollHeight-3
 const paired=sections[2].offsetTop===sections[3].offsetTop
 const target=sections.findIndex(section=>'#'+section.id===location.hash&&section.getBoundingClientRect().top>=70&&section.getBoundingClientRect().top<innerHeight*.7)
 const active=target>=0?target:end?4:paired&&index===3&&location.hash!=='#trial'&&!sections[3].contains(document.activeElement)?2:Math.max(0,index)
 setupLinks.forEach((link,i)=>link.classList.toggle('current',i===active))
}
for(const type of ['scroll','hashchange','resize','focusin'])window.addEventListener(type,highlightSection,{passive:true})
async function loadGroups(body={}){
 const status=el('groupStatus'),list=el('groupList'),button=el('loadGroups')
 if(button.disabled)return
 button.disabled=true
 list.inert=true
 status.textContent='Checking groups…'
 try{
  let r=await call('groups',body)
  for(let i=0;r.pending&&i<15;i++){
   status.textContent='Loading group names from your phone…'
   await new Promise(resolve=>setTimeout(resolve,2000))
   r=await call('groups')
  }
  el('groupMode').textContent=(r.all?'Default ON · All groups except those turned off':'Selected groups')+' · @mentions only'
  const count=r.groups.filter(x=>x.enabled).length
  status.textContent=!r.connected?'Connect your paired WhatsApp number to load groups.':!r.ready?'Group replies pending a WhatsApp runner update.':count+' enabled in saved list · '+(r.updated?'Last loaded '+new Date(r.updated).toLocaleString():'No groups loaded yet.')
  if(body.action==='sync'&&(!r.updated||Date.now()-r.updated>35000))status.textContent='Could not refresh groups. Check your connection and retry.'
  list.replaceChildren()
  for(const g of r.groups){
   const row=document.createElement('details'),title=document.createElement('summary'),guide=document.createElement('textarea'),toggle=document.createElement('button')
   title.textContent=(g.enabled?'ON · ':'OFF · ')+g.title+' · '+g.gid.slice(-5)
   guide.value=g.guide
   guide.placeholder='Public instructions and facts for this group only'
   guide.maxLength=600
   guide.setAttribute('aria-label','Public instructions for '+g.title)
   toggle.type='button'
   toggle.textContent=g.enabled?'Turn off':'Enable mentions'
   toggle.onclick=()=>{
    if(!g.enabled&&!confirm('Enable AI replies in '+g.title+'? Confirm members agree and these instructions are public.'))return
    loadGroups({action:'save',gid:g.gid,revision:g.revision,guide:guide.value,enabled:!g.enabled,confirm:true})
   }
   row.append(title,guide,toggle)
   if(g.enabled){
    const save=document.createElement('button')
    save.type='button'
    save.textContent='Save instructions'
    save.onclick=()=>loadGroups({action:'save',gid:g.gid,revision:g.revision,guide:guide.value,enabled:true,confirm:true})
    row.append(save)
   }
   list.append(row)
  }
 }catch(e){status.textContent=e.message}
 finally{button.disabled=false;list.inert=false}
}
el('loadGroups').onclick=()=>loadGroups({action:'sync'})
async function deviceList(body={}){
 const list=el('deviceList')
 const refresh=el('refreshDevices')
 if(refresh.disabled)return
 refresh.disabled=true
 list.inert=true
 try{
  const {sessions}=await call('devices',body)
  el('otherSessions').disabled=sessions.length<2
  el('sessionCount').textContent=sessions.length+' of '+current.sessionLimit+' browser sessions in use'
  list.replaceChildren()
  for(const session of sessions){
   const row=document.createElement('div'),text=document.createElement('div'),title=document.createElement('strong'),time=document.createElement('small')
   row.className='row'
   title.textContent=session.device+(session.current?' · This browser':'')
   time.textContent='Signed in '+new Date(session.started).toLocaleString()+' · Last active '+(session.seen?new Date(session.seen).toLocaleString():'Unknown')+' · Expires '+new Date(session.expires).toLocaleTimeString()
   text.append(title,time);row.append(text)
   if(!session.current){
    const button=document.createElement('button')
    button.type='button';button.className='light';button.textContent='Sign out'
    button.onclick=()=>{if(confirm('Sign out '+session.device+'? WhatsApp will stay linked.'))deviceList({action:'revoke',ref:session.ref,confirm:true})}
    row.append(button)
   }
   list.append(row)
  }
 }catch(err){list.textContent=err.message}
 finally{list.inert=false;refresh.disabled=false}
}
el('refreshDevices').onclick=()=>deviceList()
el('subscription').addEventListener('toggle',()=>{if(el('subscription').open)deviceList()})
let deliveryBusy=false
async function checkDelivery(){
 if(!current||deliveryBusy)return
 deliveryBusy=true
 const panel=el('deliveryPanel'),button=el('healthRefresh'),link=el('nextAction')
 button.disabled=true
 try{
  const h=await call('health')
  panel.hidden=false
  panel.classList.toggle('attention',h.alert)
  el('deliveryTitle').textContent=h.title
  link.href='#'+h.section
  link.textContent=h.action+' →'
  link.onclick=()=>{if(h.section==='subscription')el('subscription').open=true}
  const alert=el('loginAlert')
  alert.hidden=!h.other
  if(h.other){
   const manage=document.createElement('button')
   manage.type='button';manage.className='light';manage.textContent='Review browsers'
   manage.onclick=()=>{el('subscription').open=true;el('devices').scrollIntoView({block:'center'})}
   alert.replaceChildren('Another session is active · '+(h.other.device||'Browser')+' · Signed in '+new Date(h.other.until-28800000).toLocaleString()+' ',manage)
  }
  const date=v=>v?new Date(v).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}):'None'
  const values=[['Channel',h.mode],['Last incoming',date(h.lastIn)],['Last submitted',date(h.lastSent)],['Failed / unknown',h.failures],['Pending > 3 min',h.stalled]]
  if(h.mode==='Meta')values.push(['Delivered / read',h.delivered])
  el('healthValues').replaceChildren(...values.map(([label,value])=>{
   const box=document.createElement('div'),small=document.createElement('small'),n=document.createElement('strong')
   small.textContent=label;n.textContent=value;box.append(small,n);return box
  }))
  el('healthTime').textContent='Last 24 hours · Checked '+date(h.at)+' · Submission does not confirm receipt.'
 }catch{
  panel.hidden=false
  el('deliveryTitle').textContent='Status unavailable'
  el('healthValues').replaceChildren()
  link.textContent=''
  el('healthTime').textContent='Refresh to retry.'
 }finally{deliveryBusy=false;button.disabled=false}
}
el('healthRefresh').onclick=checkDelivery
setInterval(()=>{if(!document.hidden&&current)checkDelivery()},60000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&current)checkDelivery()})
let securityAction='',securityEpoch=0
const clearSetup=()=>{
 el('securityForm').reset()
 el('setupSecret').textContent=el('backupCode').textContent=el('securityError').textContent=''
 el('setupKeys').hidden=el('securityForm').hidden=true
}
async function showSecurity(){
 const epoch=++securityEpoch
 clearSetup()
 if(!el('securityCard').open)return
 try{
  const r=await call('security',{action:'status'})
  if(epoch!==securityEpoch)return
  el('securityStatus').textContent=r.enabled?'Two-step login is on.'+(r.recovery?'':' Recovery code used. Set up again for a fresh one.'):r.available?'Protect your account with an authenticator app.':'Two-step setup is unavailable.'
  securityAction=r.enabled?'disable':'begin'
  el('securityForm').hidden=!r.available
  el('securityToken').hidden=!r.enabled
  el('updateSecurity').textContent=r.enabled?'Disable two-step login':'Set up two-step login'
  const rows=r.events.map(x=>{
   const p=document.createElement('p')
   p.textContent=x.kind+' · '+x.device+' · '+new Date(x.at).toLocaleString()
   return p
  })
  el('securityEvents').replaceChildren(...rows)
  if(!rows.length)el('securityEvents').textContent='No recorded activity yet.'
 }catch(e){el('securityError').textContent=e.message}
}
el('securityCard').ontoggle=showSecurity
el('securityForm').onsubmit=async e=>{
 e.preventDefault()
 const epoch=securityEpoch
 const button=el('updateSecurity')
 if(securityAction==='enable'&&!el('savedBackup').checked){el('securityError').textContent='Save the recovery code first.';return}
 if(securityAction==='disable'&&!confirm('Disable two-step login and sign out all other browsers?'))return
 button.disabled=true
 try{
  const r=await call('security',{action:securityAction,password:el('currentPassword').value,code:el('securityCode').value,saved:el('savedBackup').checked})
  if(epoch!==securityEpoch)return
  el('securityError').textContent=''
  if(securityAction==='begin'){
   securityAction='enable'
   el('setupSecret').textContent=r.secret
   el('backupCode').textContent=r.backup
   el('securityToken').hidden=el('setupKeys').hidden=false
   button.textContent='Verify & enable'
  }else{await showSecurity();await deviceList()}
 }catch(err){el('securityError').textContent=err.message}
 finally{button.disabled=false}
}
