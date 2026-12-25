const $=id=>document.getElementById(id)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const money=v=>'₹'+(v/100).toLocaleString('en-IN',{maximumFractionDigits:2})
const date=v=>v?new Date(v).toLocaleString('en-IN',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'—'
const label=t=>'Buyer '+t.slice(-6).toUpperCase()
const card=(title,body)=>'<section class="card"><h2>'+esc(title)+'</h2>'+body+'</section>'
const button=(action,text,id='',primary=false)=>'<button type="button" class="'+(primary?'':'light')+'" data-action="'+action+'" data-key="'+esc(id)+'">'+esc(text)+'</button>'
const tag=(t,hot=false)=>'<span class="pill '+(hot?'alert':'')+'">'+esc(t)+'</span>'
const actions=body=>'<div class="tools">'+body+'</div>'
const empty=t=>'<p class="hint">'+esc(t)+'</p>'
const metric=(title,v)=>'<button data-filter="'+({'High intent':'hot','Due now':'due','FAQ gaps':'review'})[title]+'"><small>'+esc(title)+' ↗</small><strong>'+esc(v)+'</strong></button>'
const openChat=t=>button('open',label(t)+' ↗',t)
let data,selected='',filter='',statusFilter='',busy=false,seq=0
const contact=()=>data.contacts.find(c=>c.thread===selected)
const hot=c=>!c.optout&&!c.paused&&['Meeting','Quote','Payment'].includes(c.reason)&&!['Lost','Won'].includes(c.stage)
const due=c=>c.follow>0&&c.follow<=Date.now()
function feedback(msg='',bad=false){
 $('feedback').className=bad?'error':''
 $('feedback').textContent=msg
 if(msg)$('feedback').scrollIntoView({block:'nearest'})
}
async function api(action,d={}){
 const r=await fetch('/api/portal/sales',{method:'POST',headers:{'X-Local':'1','Content-Type':'application/json'},body:JSON.stringify({action,...d}),signal:AbortSignal.timeout(35000)})
 if(r.status===401){location.replace('/portal');throw Error('Sign in to continue.')}
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'Unable to update.')
 return result
}
function list(){
 const records=data.contacts.filter(c=>(label(c.thread)+' '+c.latest+' '+c.memory+' '+c.reason).toLowerCase().includes(filter.toLowerCase())&&(!statusFilter||({hot:hot(c),paused:c.paused&&!c.optout,stopped:c.optout,waiting:c.paused&&!c.optout&&c.reason==='Human requested',due:due(c),priority:true})[statusFilter]))
 if(statusFilter==='priority')records.sort((a,b)=>b.priority-a.priority)
 $('list').innerHTML=records.map(c=>'<button type="button" class="thread '+(c.thread===selected?'selected':'')+'" data-action="open" data-key="'+esc(c.thread)+'"><strong>'+label(c.thread)+'</strong>'+tag(c.stage)+(c.priority?tag(c.priority+'/100'): '')+(c.reason?tag(c.reason,true):'')+(c.paused?tag('Paused'): '')+'<span class="excerpt">'+esc(c.latest)+'</span><small>'+date(c.last_in)+'</small></button>').join('')||empty('No matching chats.')
}
async function inbox(){
 const c=contact()
 const left=card('Buyer inbox','<input id="find" aria-label="Search conversations" placeholder="Search messages or notes" value="'+esc(filter)+'"><select id="filter" aria-label="Filter conversations"><option value="">All conversations</option><option value="priority">Highest priority first</option><option value="hot">High intent</option><option value="paused">Paused</option><option value="stopped">Opted out</option><option value="waiting">Human requested</option><option value="due">Due today or earlier</option></select><div id="list"></div>')
 const right=c?card(label(selected),tag(c.stage)+(c.reason?tag(c.reason,true):'')+tag(c.optout?'Opted out':c.paused?'Manual handling':'No chat pause')+
 '<p class="bubble">'+esc(c.latest)+'</p>'+(c.optout?'<p class="warning">This buyer opted out. Do not contact them. Automatic replies are blocked.</p>':c.paused?'<p class="warning">AI replies are paused. A team member can respond in WhatsApp.</p>':'')+actions((c.optout?'':button(c.paused?'resume':'claim',c.paused?'Resume AI':'Take over chat','',true))+
 '<select id="stage" aria-label="Sales stage">'+['New','Qualified','Proposal','Won','Lost'].map(v=>'<option '+(v===c.stage?'selected':'')+'>'+v+'</option>').join('')+'</select>'+button('stage','Update stage'))+
 empty('Take over pauses automated replies for this buyer. Respond manually in WhatsApp. Updating the stage clears the lead alert.')+
 '<details><summary>Recent messages and activity</summary><div id="history">Loading…</div></details>')+
 '<div id="insights"></div>'+card('Buyer memory','<p>Save only confirmed details, such as project scope, language and budget. These notes may inform future replies.</p><textarea id="memory" rows="3" maxlength="500" placeholder="e.g. Hindi, restaurant website, budget 40k">'+esc(c.memory)+'</textarea>'+actions(button('memory','Save notes','',true)+button('suggest','Use latest message')+button('forget','Delete notes')+'<small>Updated '+date(c.memory_at)+'</small>'))+
 card('Next action',actions('<a href="#tasks">Follow-up →</a><a href="#quotes">Create quote →</a><a href="#calendar">Book a slot →</a>')):
 card('Buyer details',empty(data.contacts.length?'Choose a buyer in the inbox. Clear filters to see all conversations.':'New conversations appear after linking and activating your assistant. You can set up the catalogue now.'))
 $('view').innerHTML='<div class="cols"><div>'+left+'</div><div id="detail">'+right+'</div></div>'
 list()
 $('filter').value=statusFilter
 $('filter').onchange=e=>{statusFilter=e.target.value;list()}
 $('find').oninput=e=>{filter=e.target.value;list()}
 if(!c)return
 const node=$('history'),panel=$('insights')
 const r=await api('history',{thread:selected})
 const insight=r.insights
 const suggested=Object.entries(insight.facts).filter(([,v])=>v).map(([key,v])=>key+': '+v).join(' · ')
 panel.innerHTML=card('Suggested next step', '<p>'+esc(insight.next)+'</p>'+(insight.closed?'':actions(tag('Priority '+insight.score+'/100')+insight.signals.map(v=>tag(v.reason+' +'+v.points)).join(''))+empty('Priority uses recent messages and notes. Inbox scores use only the latest message and notes. Neither predicts a sale.')+(suggested?'<p>'+esc(suggested)+'</p>'+button('facts','Review in notes')+empty('Check dates and amounts with the buyer before saving.') : '')))
 panel.dataset.draft=suggested
 node.innerHTML=r.messages.map(m=>'<div class="record"><small>'+date(m.at)+' · '+esc(m.state)+'</small>'+esc(m.question)+'<br><strong>'+esc(m.answer||'No automated reply')+'</strong></div>').join('')+r.events.map(v=>'<p>'+date(v.at)+' · '+esc(v.kind)+' '+esc(v.detail)+'</p>').join('')
}
function buyer(){
 return '<label>Buyer<select id="buyer">'+data.contacts.map(c=>'<option value="'+esc(c.thread)+'" '+(selected===c.thread?'selected':'')+'>'+label(c.thread)+' — '+esc(c.latest.slice(0,42))+'</option>').join('')+'</select></label>'
}
const dateInput='<label>Local date and time<input type="datetime-local" id="when" step="60"></label>'
function tasks(){
 const reminders=data.contacts.filter(c=>c.follow).sort((a,b)=>a.follow-b.follow)
 const c=contact()
 return card('Schedule an internal reminder',c?buyer()+dateInput+'<label><input type="checkbox" id="consent">This buyer agreed to a follow-up.</label>'+actions(button('follow','Set reminder','',true)+button('cancelFollow','Remove reminder'))+empty('No automatic send. A reply, opt-out, takeover or closed deal cancels the reminder.'):empty('Choose a conversation first.'))+
 card('Follow-up queue',reminders.map(v=>'<div class="record">'+openChat(v.thread)+tag(date(v.follow),due(v))+esc(v.latest)+'<p>Suggested draft: '+esc(v.stage==='Proposal'?'Did you have any questions about the quotation?':v.reason==='Meeting'?'Would you like to choose a time for a call?':'Would you like to continue discussing your enquiry?')+'</p></div>').join('')||empty('No reminders scheduled.'))
}
function calendar(){
 return card('Reserve a 30-minute slot',contact()?buyer()+dateInput+empty('Choose :00 or :30 in your local time zone. One slot per buyer on this internal calendar. A new slot replaces their previous booking.')+actions(button('book','Reserve / reschedule','',true)+button('cancelSlot','Cancel booking')):empty('Choose a buyer first.'))+card('Booking register',data.slots.map(s=>'<div class="record">'+date(s.start)+' '+openChat(s.thread)+button('ics','Download calendar file',s.thread)+'</div>').join('')||empty('No bookings yet.'))
}
function quotes(){
 const c=contact()
 const form=data.catalog.length?'<label>Approved rate<select id="sku">'+data.catalog.map((r,i)=>'<option value="'+i+'">'+esc(r.title)+' · '+money(r.price)+' · '+r.stock+' available</option>').join('')+'</select></label><label>Quantity<input id="qty" type="number" min="1" value="1"></label><label>Scope and exclusions<textarea id="scope" maxlength="500" rows="3"></textarea></label>'+actions(button('draft','Create draft','',true)): '<a href="#media">Add catalogue rates first →</a>'
 const list=data.quotes.filter(q=>q.thread===selected)
 return card('New quotation',c?buyer()+form:empty('Select a buyer from the inbox.'))+card('Quote history',empty('For active Meta chats, approve and queue a quote. It sends once when the buyer replies “send quote” or “quotation bhejo”. Submitted means accepted by Meta, not confirmed delivery. Amounts are in INR. Print an approved quote to save a PDF. Test links never collect real payments.')+list.map(q=>{
  const expired=q.expires<=Date.now(),btn=(a,l)=>button(a,l,q.id)
  return '<div class="record">'+tag(q.status)+(q.delivery&&q.status!=='Void'?tag(q.delivery):'')+(q.decision?tag(q.decision):'')+(expired?tag('Expired',true):'')+' '+esc(q.id.slice(0,8))+' · Valid until '+date(q.expires)+'<p>'+esc(q.description)+'</p><strong>'+money(q.amount)+' · Test balance '+money(q.amount-q.paid)+'</strong>'+actions(
  (q.status==='Draft'&&!expired?btn('approve','Approve quote'):'')+
  (['Draft','Approved'].includes(q.status)?btn('void','Void / revise'):'')+
  (!['Draft','Void'].includes(q.status)?btn('print','Print / PDF'):'')+
  (q.status==='Approved'&&!expired&&!c.paused&&!c.optout&&!q.decision&&(!q.delivery||q.delivery==='Private link')?btn('shareQuote',q.delivery?'Replace private link':'Create private link'):'')+
  (q.status==='Approved'&&!expired&&!q.delivery&&c.thread.startsWith('wa_')&&!c.paused&&!c.optout?btn('queueQuote','Queue for WhatsApp'):'')+
  (q.delivery==='Queued'&&q.status==='Approved'?btn('unqueue','Cancel queue'):'')+
  (q.status==='Approved'&&!expired&&!['Queued','Sending'].includes(q.delivery)&&q.decision!=='Declined'?btn('payment','Create sandbox link'):'')+
  (q.remote?btn('sync','Verify payment'):'')+
  (q.url&&q.status!=='Paid'&&!expired?'<a target="_blank" rel="noopener noreferrer" href="'+esc(q.url)+'">Test checkout ↗</a>':''))+'</div>'
 }).join(''))
}
function review(){
 return card('Questions to review',empty('Similar unanswered messages are grouped by normalised text. Review each draft before publishing. Approved answers update the client knowledge base immediately.')+
 (data.backup?button('undo','Undo last FAQ update'):'')+data.gaps.map((g,i)=>'<div class="record">'+tag(g.hits+' requests')+esc(g.example)+'<label>Keywords<input id="keys'+i+'" maxlength="120" value="'+esc(g.topic)+'"></label><label>Approved answer<textarea rows="2" id="answer'+i+'" maxlength="600"></textarea></label>'+actions(button('faq','Review and publish',i,true))+'</div>').join('')+(!data.gaps.length?empty('No unresolved questions recorded.'):''))
}
const itemList=items=>items.map(v=>'<div class="record">'+esc(v.sku)+' · '+esc(v.title)+' · '+money(v.price)+' · '+v.stock+' available</div>').join('')
function media(){
 return '<div class="cols">'+card('Add or update an item','<label>SKU<input id="code" placeholder="WEB01"></label><label>Product or service<input id="title"></label><label>Rate in INR<input type="number" min="0.01" step="0.01" id="price"></label><label>Stock or service capacity<input id="stock" type="number" min="0"></label><label>Search tags<input id="tags" placeholder="blue leather sofa"></label>'+actions(button('catalog','Save rate','',true))+empty('Reuse a SKU to update it. Set stock to zero to hide an item from matches.'))+
 card('Voice notes & product photos',empty('Review only. AI receives the file for processing. QR transcripts and product tags are stored for review. No media reply is sent. Confirm permission before enabling or uploading.')+
 '<label><input id="permission" type="checkbox">I have permission to process this media.</label>'+
 (data.qrTest?actions(button('enableMedia',data.media?'Disable incoming QR media':'Enable incoming QR media')):'')+
 '<input type="file" id="upload" aria-label="Photo or audio" accept="image/jpeg,audio/ogg,audio/wav,audio/webm,audio/mp4">'+empty('JPEG, OGG, WAV, WebM or M4A up to 1 MB. Vision requires an enabled model.')+
 actions(button('media','Analyse file','',true))+'<label>Catalogue search<input id="query"></label>'+actions(button('search','Find similar items'))+'<div id="analysis" role="status"></div>')+'</div>'+card('Rate card',itemList(data.catalog)||empty('No items yet.'))
}
function report(){
 const s=data.summary,t=data.totals
 return card('Last 24 hours','<h3>'+s.chats+' conversations · '+(s.sent||0)+' replies sent · '+(s.errors||0)+' failed or unknown</h3>'+empty('Counts reflect recorded messaging events. Open a buyer to inspect recent activity.')+actions(button('recent','Review inbox')))+
 card('Action list',data.contacts.filter(c=>hot(c)||due(c)||c.paused).map(c=>'<div class="record">'+openChat(c.thread)+(c.reason?tag(c.reason):'')+(due(c)?tag('Follow-up due',true):'')+(c.paused?tag('Paused'): '')+'</div>').join('')||empty('No open alerts.'))+
 card('All-time sales register','<h3>'+t.quotes+' quotes · '+money(t.open)+' outstanding · '+money(t.collected)+' sandbox collections</h3>'+empty('Sandbox collections are test data. See recorded ad referrals below.')+actions(button('export','Download daily report')))
}
function download(name,content,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function printQuote(id){
 const q=data.quotes.find(v=>v.id===id)
 $('print').innerHTML='<h1>'+esc(data.business)+'</h1><h2>Quotation '+esc(q.id.slice(0,8))+'</h2><p>Prepared for '+label(q.thread)+'<br>Issued '+date(q.at)+' · Valid until '+date(q.expires)+'</p><hr><p>'+esc(q.description)+'</p><h2>Total '+money(q.amount)+'</h2><hr><p>Reference '+esc(q.id)+'</p>'
 $('print').className='ready'
 window.print()
}
window.onafterprint=()=>{$('print').className=''}
async function render(){
 if(!data)return
 const tab=location.hash.slice(1)||'inbox'
 document.querySelectorAll('#tabs a').forEach(a=>a.classList.toggle('active',a.hash==='#'+tab))
 $('mobileTabs').value='#'+tab
 if(tab==='sources'||tab==='report'){
  const s=await api('sources')
  if(location.hash==='#'+tab)$('view').innerHTML=tab==='sources'?leadView(s):report()+sourceReport(s)
  return
 }
 if(tab==='safety'){
  $('view').innerHTML=empty('Checking workspace settings…')
  const safety=await api('safety')
  if(location.hash==='#safety')$('view').innerHTML=safetyCenter(safety)
  return
 }
 const pages={tasks,quotes,calendar,media,review,report}
 if(!Object.hasOwn(pages,tab))return inbox()
 $('view').innerHTML=pages[tab]()
 if($('buyer'))$('buyer').onchange=e=>{selected=e.target.value;render()}
}
async function refresh(){
 const n=++seq,result=await api('board')
 if(n!==seq)return
 data=result
 $('changes').hidden=true
 if(!contact())selected=data.contacts[0]?.thread||''
 $('mode').hidden=false
 $('mode').textContent=data.preview?'Practice workspace · Sample buyers only · No messages or payments leave this demo.':'Internal workspace · Follow-ups are reminders only. Customers can request a person or opt out.'
 $('workspace').textContent=data.business
 $('summary').textContent=(data.active?'Plan active':'Plan inactive')+' · Latest '+data.contacts.length+' chats · Updated '+date(Date.now())
 $('metrics').innerHTML=metric('High intent',data.contacts.filter(hot).length)+metric('Due now',data.contacts.filter(due).length)+metric('FAQ gaps',data.gaps.length)
 await render()
}
async function handle(a,key){
 const c=contact()
 if(a==='sampleCSV')return download('enquiries.csv','Enquiry ID,Product\nIM001,Website design\n','text/csv')
 if(a==='importLeads'){
  const file=$('leadFile').files[0]
  if(!file||file.size>500000)throw Error('Choose a CSV under 500 KB.')
  const items=parseLeads(await file.text())
  const r=await api(a,{items})
  await render()
  return feedback(r.added+' added · '+(items.length-r.added)+' duplicates skipped')
 }
 if(a==='reviewLead'||a==='reopenLead'){
  await api('reviewLead',{ref:key,done:a==='reviewLead'})
  return render()
 }
 if(a==='helpHistory'){
  const r=await api('history',{thread:key})
  const message=r.messages[0]
  feedback(message?label(key)+' · '+date(message.at)+' · '+message.question:'No recorded messages for this buyer.')
  return
 }
 if(a==='pauseAll'){
  if(!confirm('Pause automatic replies for this entire workspace? Staff can continue manually.'))return
  await api('pauseAll',{confirm:true})
  await refresh()
  feedback('Automatic replies paused. Messages already sent cannot be recalled.')
  return
 }
 if(a==='safetyFilter'){
  filter='';statusFilter=key
  selected=data.contacts.find(x=>key==='stopped'?x.optout:x.paused&&!x.optout)?.thread||''
  location.hash='inbox'
  return
 }
 if(a==='open'||a==='recent'){
  filter='';statusFilter=''
  selected=key||selected
  if(!contact()&&key){selected=data.contacts[0]?.thread||'';throw Error('This chat is outside the latest 300 conversations.')}
  if(location.hash!=='#inbox')location.hash='inbox'
  else {await inbox();if(innerWidth<751)$('detail')?.scrollIntoView({block:'start'})}
  return
 }
 if(a==='facts'){
  const proposed=[$('memory').value.trim(),$('insights').dataset.draft].filter(Boolean).join('\n')
  if(proposed.length>500)throw Error('Shorten the current notes before adding details.')
  $('memory').value=proposed;$('memory').focus();return
 }
 if(a==='suggest'){
  $('memory').value=[$('memory').value.trim(),c.latest].filter(Boolean).join('\n').slice(0,500)
  $('memory').focus()
  feedback('Review the text. Remove unconfirmed or private details before saving.')
  return
 }
 if(a==='print')return printQuote(key)
 if(a==='export')return download('sales-report.txt',data.business+'\n'+new Date().toISOString()+'\n'+$('view').innerText,'text/plain')
 if(a==='ics'){
  const start=data.slots.find(s=>s.thread===key).start
  const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
  return download('appointment.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Innovative AI//Bookings//EN','BEGIN:VEVENT','UID:'+key+'@innovativeais.com','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(start),'DTEND:'+stamp(start+1800000),'SUMMARY:Meeting with '+label(key),'END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar')
 }
 const d={thread:selected,revision:c?.revision}
 if(a==='shareQuote'){
  if(!confirm('Create a private link for '+label(selected)+'? This replaces any previous manual link. Anyone with it can view and respond once. Only share with the intended buyer.'))return
  const r=await api(a,{...d,quote:key,confirm:true})
  prompt('Copy this link and verify the recipient before sharing. No message was sent.',location.origin+'/quotation#'+r.token)
  await refresh()
  return
 }
 if(a==='queueQuote'||a==='unqueue'){
  if(a==='queueQuote'&&!confirm('Send this private quotation link once when '+label(selected)+' requests it on WhatsApp? Anyone with the link can respond.'))return
  await api(a,{...d,quote:key,confirm:true})
  await refresh()
  return feedback(a==='queueQuote'?'Queued for the next explicit quote request.':'Queue cancelled.')
 }
 if(['forget','claim','resume','void','approve','payment','undo','cancelSlot','faq'].includes(a)&&!confirm('Confirm this change for '+(a==='faq'||a==='undo'?data.business:label(selected))+'?'))return
 if(a==='resume'&&c.optout)return
 if(a==='forget'){a='memory';d.memory=''}
 else if(a==='memory')d.memory=$('memory').value
 if(a==='stage')d.stage=$('stage').value
 if(a==='follow'||a==='book'){d.at=Date.parse($('when').value);d.consent=$('consent')?.checked}
 if(a==='draft'){
  const item=data.catalog[Number($('sku').value)]
  Object.assign(d,{price:item.price,qty:Number($('qty').value),sku:item.sku,scope:$('scope').value})
 }
 if(['approve','void','payment','sync'].includes(a))d.quote=key
 if(a==='faq')Object.assign(d,{topic:data.gaps[key].topic,answer:$('answer'+key).value,keywords:$('keys'+key).value})
 if(a==='catalog')d.items=[{sku:$('code').value.trim(),title:$('title').value,price:Math.round(Number($('price').value)*100),stock:Number($('stock').value),keywords:$('tags').value}]
 if(a==='enableMedia')Object.assign(d,{enabled:!data.media,consent:$('permission').checked})
 if(a==='media'||a==='search'){
  if(a==='media'){
   const f=$('upload').files[0]
   if(!f||f.size>1048576||!$('permission').checked)throw Error('Check permission and choose a file up to 1 MB.')
   const reader=new FileReader()
   d.data=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(f)})
   d.kind=f.type.startsWith('audio')?'audio':'image';d.consent=true
  }else d.text=$('query').value
  const r=await api(a,d)
  if(!$('analysis'))return
  $('analysis').innerHTML='<p>'+esc(r.text||'')+'</p>'+ (d.kind==='audio'?empty('Review the transcript and confirm quantities before quoting.'):itemList(r.items)||empty('No available match. Request additional details.'))
  return
 }
 await api(a,d)
 await refresh()
 feedback('Saved. No customer message was sent.')
}
async function run(fn){
 if(busy)return
 busy=true;feedback()
 $('view').inert=true;$('tabs').inert=true;$('mobileTabs').disabled=true
 try{await fn()}catch(e){feedback(e.message||'Please retry.',true)}
 finally{busy=false;$('view').inert=false;$('tabs').inert=false;$('mobileTabs').disabled=false}
}
$('metrics').onclick=e=>{
 const key=e.target.closest('button')?.dataset.filter
 if(!key||busy)return
 if(key==='review'){location.hash='review';return}
 statusFilter=key;filter=''
 selected=data.contacts.find(key==='hot'?hot:due)?.thread||''
 if(location.hash==='#inbox')run(inbox)
 else location.hash='inbox'
}
$('view').onclick=e=>{
 const b=e.target.closest('[data-action]')
 if(b)run(()=>handle(b.dataset.action,b.dataset.key))
}
$('refresh').onclick=$('changes').onclick=()=>run(refresh)
setInterval(async()=>{
 if(!data||document.hidden||busy)return
 try{
  const pulse=await api('pulse')
  const last=Math.max(0,...data.contacts.map(c=>c.last_in))
  if(pulse.last>last||Number(pulse.due)!==data.contacts.filter(due).length||data.contacts.some(c=>c.follow&&c.follow<=Date.now()&&c.follow>Date.now()-31000))$('changes').hidden=false
 }catch{}
},30000)
for(const link of document.querySelectorAll('#tabs a'))$('mobileTabs').add(new Option(link.textContent,link.hash))
$('mobileTabs').onchange=e=>{location.hash=e.target.value}
window.onhashchange=()=>{feedback();render().catch(e=>feedback(e.message,true))}
run(refresh)
function safetyCenter(s){
 const c=s.counts
 const connections={
  setup:['Meta setup pending','Ask the administrator to configure WhatsApp Business. You can test drafts before connecting.'],
  ready:['Ready to connect','Open Assistant settings and choose Connect with Meta.'],
  blocked:['Old Web session blocked','Log out the old device in WhatsApp under Linked devices. Remove the old connection in Assistant settings.'],
  unofficial:['Unofficial test connection','Keep customer traffic off this connection. Switch to the official business setup before launch.'],
  meta:['Meta connection configured','Verify delivery with an authorised test buyer. This checks saved settings only.']
 }
 const [title,detail]=connections[s.mode]
 const line=(label,value,warn=false)=>'<div class="safetyLine"><span>'+esc(label)+'</span>'+tag(value,warn)+'</div>'
 const mode=s.auto?'On':s.requested?'Enabled but unavailable':'Off'
 const alerts=s.queue.map(x=>'<div class="safetyLine">'+(data.contacts.some(c=>c.thread===x.thread)?openChat(x.thread):button('helpHistory',label(x.thread)+' · View request',x.thread))+'<small>'+date(x.last_in)+'</small></div>').join('')
 return '<section id="safetyCenter"><div class="safetyHead"><div><small>ACCOUNT SAFETY</small><h2>'+esc(title)+'</h2><p>'+esc(detail)+'</p></div><a class="btn" href="/portal">Assistant settings ↗</a></div>'+
 '<div class="cols">'+card('Messaging controls',
 line('Automatic replies',mode,s.requested&&!s.auto)+
 line('Unofficial linking',s.qrTest?'Test mode':'Blocked',s.qrTest)+
 line('Media review on QR',s.media?'Enabled':'Off',s.media)+
 line('Automatic follow-ups','Off')+
 line('Delivery issues · 24h',s.issues,!!s.issues)+
 (s.requested?actions(button('pauseAll','Pause all auto-replies')):'')+
 empty('Checked '+date(s.checked)+'. Refresh to check again. This is not a WhatsApp account rating.'))+
 '<div>'+card('Customers asking for help',tag(c.waiting+' waiting',c.waiting>0)+
 (alerts?'<p>AI is paused for these buyers. Reply in WhatsApp, then resume only after resolving the request.</p>'+alerts:empty('No pending human requests.'))+
 (c.waiting>20?empty('Showing the oldest 20 requests.'):'')+
 actions(button('safetyFilter','Paused chats · '+c.manual,'paused')+button('safetyFilter','Opted out · '+c.stopped,'stopped'))+(c.total>data.contacts.length?empty('Counts cover the whole workspace. Inbox filters show only the latest 300 chats.'):''))+
 card('Before contacting a buyer',line('Internal reminders',c.reminders)+
 '<p>Respect opt-outs. Never message someone who asked you to stop. Confirm permission before following up.</p><p>Outside the 24-hour customer service window, WhatsApp Business Platform requires an approved template.</p><a href="https://business.whatsapp.com/policy" target="_blank" rel="noopener noreferrer">WhatsApp messaging policy ↗</a>')+
 '</div></div></section>'
}

function sourceReport({ads,payments,daily=[]}){
 return card('Daily history · India time',daily.map(r=>'<div class="record">'+new Date(r.day).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})+' · '+r.chats+' chats · '+r.sent+' sent · '+r.issues+' delivery issues</div>').join('')||empty('No messages in the last seven completed days.'))+
 card('Payment review · next 24 hours & expired',payments.map(p=>'<div class="record">'+esc(label(p.thread))+' · '+money(p.balance)+' '+tag(p.expires<=Date.now()?'Expired':'Expires soon',true)+' '+date(p.expires)+'</div>').join('')||empty('No balances need review.'))+
 card('Meta ads · first recorded ad per buyer',ads.map(a=>'<div class="record">Ad '+esc(a.ad)+' · '+a.buyers+' buyers · '+a.quotes+' quotes · '+money(a.collected)+' sandbox collections</div>').join('')||empty('No ad referrals recorded on active Meta chats.'))+
 empty('Up to 100 entries per list. Ad totals include all quotes for attributed buyers. No messages are sent.')
}
function leadView(s){
 return '<div class="cols"><div>'+card('IndiaMART enquiries',empty('Import up to 50 rows. Only the enquiry ID and product are saved. Review in IndiaMART. Import does not grant permission to message.')+
 '<label>CSV file<input id="leadFile" type="file" accept=".csv"></label>'+actions(button('sampleCSV','Sample CSV')+button('importLeads','Import enquiries','',true)))+
 card('Review queue · first 100',s.leads.map(l=>'<div class="record"><strong>'+esc(l.product)+'</strong> · '+esc(l.ref)+' '+tag(l.done?'Reviewed':'New')+actions(button(l.done?'reopenLead':'reviewLead',l.done?'Reopen':'Mark reviewed',l.ref))+'</div>').join('')||empty('Import your first enquiry above.'))+'</div><div>'+sourceReport(s)+'</div></div>'
}
function parseLeads(text){
 const rows=[]
 let fields=[],value='',quoted=false
 for(let i=0;i<=text.length;i++){
  const ch=text[i]??'\n'
  if(ch==='"'){
   if(quoted&&text[i+1]==='"'){value+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&(ch===','||ch==='\n')){
   fields.push(value.trim());value=''
   if(ch==='\n'){if(fields.some(Boolean))rows.push(fields);fields=[]}
  }else value+=ch
 }
 if(quoted||rows.length<2)throw Error('Check the CSV format against the sample.')
 const headers=rows.shift().map(h=>h.toLowerCase().replace(/[^a-z]/g,''))
 const id=headers.findIndex(h=>['queryid','enquiryid','uniquerefid','uniquequeryid'].includes(h))
 const product=headers.findIndex(h=>['product','productname','queryproductname','subject'].includes(h))
 if(id<0||product<0)throw Error('Use Enquiry ID and Product headers.')
 return rows.map(r=>({ref:r[id],product:r[product]}))
}
