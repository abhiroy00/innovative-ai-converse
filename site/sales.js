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
function leadReview(){
 const queue=data.contacts.filter(c=>c.review).sort((a,b)=>a.review.priority-b.review.priority||b.last_in-a.last_in)
 return card('Sales review · '+queue.length,empty('Suggestions from the latest message and deal stage. Check each chat before acting. Nothing is sent automatically.')+
 (queue.map(c=>'<div class="record">'+tag(c.review.kind,c.review.priority===1)+openChat(c.thread)+'<small>'+date(c.last_in)+'</small><p>'+esc(c.latest)+'</p>'+empty(c.review.next)+'</div>').join('')||empty('No flagged conversations in the current inbox.')))
}
function tasks(){
 const reminders=data.contacts.filter(c=>c.follow).sort((a,b)=>a.follow-b.follow)
 const c=contact()
 return card('Schedule an internal reminder',c?buyer()+dateInput+'<label><input type="checkbox" id="consent">This buyer agreed to a follow-up.</label>'+actions(button('follow','Set reminder','',true)+button('cancelFollow','Remove reminder'))+empty('No automatic send. A reply, opt-out, takeover or closed deal cancels the reminder.'):empty('Choose a conversation first.'))+
 card('Follow-up queue',reminders.map(v=>'<div class="record">'+openChat(v.thread)+tag(date(v.follow),due(v))+esc(v.latest)+'<p>Suggested draft: '+esc(v.stage==='Proposal'?'Did you have any questions about the quotation?':v.reason==='Meeting'?'Would you like to choose a time for a call?':'Would you like to continue discussing your enquiry?')+'</p></div>').join('')||empty('No reminders scheduled.'))+leadReview()
}
function calendar(){
 return card('Reserve a 30-minute slot',contact()?buyer()+dateInput+empty('Choose :00 or :30 in your local time zone. One slot per buyer on this internal calendar. A new slot replaces their previous booking.')+actions(button('book','Reserve / reschedule','',true)+button('cancelSlot','Cancel booking')):empty('Choose a buyer first.'))+card('Booking register',data.slots.map(s=>'<div class="record">'+date(s.start)+' '+openChat(s.thread)+button('ics','Download calendar file',s.thread)+button('googleCalendar','Add to Google Calendar',s.thread)+'</div>').join('')||empty('No bookings yet.'))
}
function quotes(){
 const c=contact()
 const form=data.catalog.length?'<label>Approved rate<select id="sku">'+data.catalog.map((r,i)=>'<option value="'+i+'">'+esc(r.title)+' · '+money(r.price)+' · '+r.stock+' available</option>').join('')+'</select></label><label>Quantity<input id="qty" type="number" min="1" value="1"></label><label>Discount %<input id="quoteDiscount" type="number" min="0" max="90" step="1" value="0"></label><a href="#growth">Manage discount limit</a><label>Scope and exclusions<textarea id="scope" maxlength="500" rows="3"></textarea></label>'+actions(button('negotiate','Suggest a reply')+button('draft','Create draft','',true))+'<div id="negotiation" role="status"></div>': '<a href="#media">Add catalogue rates first →</a>'
 const list=data.quotes.filter(q=>q.thread===selected)
 return card('New quotation',c?buyer()+form:empty('Select a buyer from the inbox.'))+card('Quote history',empty('For active Meta chats, approve and queue a quote. It sends once when the buyer replies “send quote” or “quotation bhejo”. Submitted means accepted by Meta, not confirmed delivery. Amounts are in INR. Print an approved quote to save a PDF. Test links never collect real payments.')+list.map(q=>{
  const expired=q.status!=='Paid'&&q.expires<=Date.now(),btn=(a,l)=>button(a,l,q.id)
  return '<div class="record">'+tag(q.status)+(q.delivery&&q.status!=='Void'?tag(q.delivery):'')+(q.decision?tag(q.decision):'')+(expired?tag('Expired',true):'')+' '+esc(q.id.slice(0,8))+' · Valid until '+date(q.expires)+'<p>'+esc(q.description)+'</p><strong>'+money(q.amount)+' · Test balance '+money(q.amount-q.paid)+'</strong>'+actions(
  (q.status==='Draft'&&!expired?btn('approve','Approve quote'):'')+
  (q.status==='Approved'&&!expired&&q.decision!=='Declined'?btn('proforma','Pro forma / PDF'):'')+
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
 const incoming=voiceBuyer;voiceBuyer=null
 return '<div class="cols">'+card('Add or update an item','<label>SKU<input id="code" placeholder="WEB01"></label><label>Product or service<input id="title"></label><label>Rate in INR<input type="number" min="0.01" step="0.01" id="price"></label><label>Stock or service capacity<input id="stock" type="number" min="0"></label><label>Search tags<input id="tags" placeholder="blue leather sofa"></label>'+actions(button('catalog','Save rate','',true))+empty('Reuse a SKU to update it. Set stock to zero to hide an item from matches.'))+
 card('Voice notes & product photos',empty('Review only. AI receives the file for processing. QR transcripts and product tags are stored for review. No media reply is sent. Confirm permission before enabling or uploading.')+
 '<label><input id="permission" type="checkbox">I have permission to process this media.</label>'+
 (data.qrTest?actions(button('enableMedia',data.media?'Disable incoming QR media':'Enable incoming QR media')):'')+
 '<input type="file" id="upload" aria-label="Photo or audio" accept="image/jpeg,audio/ogg,audio/wav,audio/webm,audio/mp4">'+empty('JPEG, OGG, WAV, WebM or M4A up to 1 MB. Vision requires an enabled model.')+
 actions(button('media','Analyse file','',true))+'<label>Catalogue search<input id="query"></label>'+actions(button('search','Find similar items'))+'<div id="analysis" role="status">'+(incoming?voiceEditor(incoming.latest.slice(13),incoming):'')+'</div>')+'</div>'+card('Rate card',itemList(data.catalog)||empty('No items yet.'))
}
function report(){
 const s=data.summary,t=data.totals
 return card('Ask about your workspace','<label>Quick question<input id="ownerQuestion" maxlength="120" placeholder="Hot leads kitne hain?"></label>'+actions(button('askOwner','Check records','',true)+button('csvExport','Export leads CSV'))+'<div id="ownerAnswer" role="status"></div>'+empty('Uses the latest 300 chats and quotes. CSV includes buyer labels, stage and activity. Private chat text is excluded.'))+card('Last 24 hours','<h3>'+s.chats+' conversations · '+(s.sent||0)+' replies sent · '+(s.errors||0)+' failed or unknown</h3>'+empty('Counts reflect recorded messaging events. Open a buyer to inspect recent activity.')+actions(button('recent','Review inbox')))+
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
 if(tab==='priority')return priorityDesk()
 if(tab==='growth'){
  const result=await api('growth',{days:reportDays})
  if(location.hash==='#growth')$('view').innerHTML=growthView(result)
  return
 }
 if(tab==='documents'){
  const {docs}=await api('documents')
  if(location.hash==='#documents'){
   $('view').innerHTML=registerView(docs)
   $('docFilter').oninput=()=>filterDocs(docs)
   $('docKind').onchange=()=>filterDocs(docs)
  }
  return
 }
 if(tab==='team'){
  const team=await teamAPI('list')
  if(location.hash==='#team')$('view').innerHTML=teamView(team)
  return
 }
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
 handoffAlert(data.handoffs)
 balanceBanner(data.balances)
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
 if(a.startsWith('smart'))return smartAction(a,key)
 if(a==='period'){reportDays=Number(key);return render()}
 if(['growthSettings','ownerCode','ownerOff','sheetKey','sheetOff','reviewBalance'].includes(a))return changeGrowth(a,key)
 if(a==='negotiate'){
  const item=data.catalog[Number($('sku').value)]
  const r=await api(a,{thread:selected,sku:item.sku,qty:Number($('qty').value),discount:Number($('quoteDiscount').value)})
  if($('negotiation'))$('negotiation').innerHTML=tag(r.ai?'AI-assisted draft':'Suggested draft')+'<p>'+esc(r.text)+'</p>'+empty('Review before sharing. Nothing has been sent. Changing the offer requires a fresh preview.')
  return
 }
 if(a==='proforma'){
  await api(a,{thread:selected,revision:c.revision,quote:key})
  location.hash='documents'
  return
 }
 if(a==='documentPDF'){
  const {docs}=await api('documents')
  const doc=docs.find(x=>x.number===key)
  if(!doc?.valid)throw Error('Document unavailable. Refresh the register.')
  return printDocument(doc)
 }
 if(a==='askOwner'){
  $('ownerAnswer').textContent=ownerAnswer($('ownerQuestion').value)
  return
 }
 if(a==='csvExport'){
  const rows=[['Buyer','Stage','Priority','Last incoming UTC','Reminder UTC','Opted out','Paused'],...data.contacts.map(x=>[label(x.thread),x.stage,x.priority,new Date(x.last_in).toISOString(),x.follow?new Date(x.follow).toISOString():'',x.optout?'Yes':'No',x.paused?'Yes':'No'])]
  return download('lead-review.csv',rows.map(row=>row.map(value=>'"'+String(value).replace(/^[=+@-]/,s=>"'"+s).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv')
 }
 if(a==='inviteMember'){
  const r=await teamAPI('invite',{name:$('teamName').value.trim(),role:$('teamRole').value})
  prompt('Copy this one-use invitation and share privately. Expires in 24 hours.',location.origin+'/team#'+r.member+'.'+r.token)
  return render()
 }
 if(a==='removeMember'){
  if(!confirm('Remove this seat and revoke its access immediately?'))return
  await teamAPI('remove',{member:key,confirm:true})
  return render()
 }
 if(a==='assignMember'){
  await teamAPI('assign',{member:$('assignee').value,thread:$('assignmentChat').value})
  await render();return feedback('Assignment saved.')
 }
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
 if(a==='ics'||a==='googleCalendar'){
  const start=data.slots.find(s=>s.thread===key).start
  const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
  if(a==='googleCalendar'){
   const params=new URLSearchParams({action:'TEMPLATE',text:'Buyer meeting',dates:stamp(start)+'/'+stamp(start+1800000)})
   window.open('https://calendar.google.com/calendar/render?'+params,'_blank','noopener,noreferrer')
   return
  }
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
  Object.assign(d,{discount:Number($('quoteDiscount').value),price:item.price,qty:Number($('qty').value),sku:item.sku,scope:$('scope').value})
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
  $('analysis').innerHTML='<p>'+esc(r.text||'')+'</p>'+ (d.kind==='audio'?voiceEditor(r.text):itemList(r.items)||empty('No available match. Request additional details.'))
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
 if(!data||(document.hidden&&!notifyHandoffs)||busy)return
 try{
  const pulse=await api('pulse')
  handoffAlert(pulse.handoffs)
  balanceBanner(pulse.balances)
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
async function teamAPI(action,fields={}){
 const r=await fetch('/api/portal/team',{method:'POST',headers:{'X-Local':'1','Content-Type':'application/json'},body:JSON.stringify({action,...fields})})
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'Could not load team.')
 return result
}
function teamView({members,limit,assigned}){
 const joined=members.filter(x=>x.joined)
 const who=t=>joined.find(x=>x.id===assigned.find(a=>a.thread===t)?.member)?.name||'Unassigned'
 return card('Team access · '+members.length+' / '+limit,empty('One active browser per teammate. Managers see the latest 100 chats. Agents see up to 100 assigned chats. Both can pause or resume automation. Billing, exports, quotes and settings stay with the owner.')+
 (members.length<limit?'<label>Member name<input id="teamName" maxlength="50"></label><label>Access<select id="teamRole"><option>Agent</option><option>Manager</option></select></label>'+actions(button('inviteMember','Create private invite','',true)):empty(limit?'Remove an unused seat to invite someone else.':'Team access is available on Growth and Business.'))+
 members.map(x=>'<div class="record"><strong>'+esc(x.name)+'</strong> '+tag(x.role)+tag(x.joined?(x.expires>Date.now()?'Signed in':'Joined'):x.deadline>Date.now()?'Invite pending':'Expired')+'<p>Member ID · '+esc(x.id)+'</p>'+button('removeMember','Remove',x.id)+'</div>').join('')+
 '<p><a href="/team" target="_blank" rel="noopener">Open team sign-in ↗</a></p>')+
 card('Assign a conversation',joined.length&&data.contacts.length?'<label>Buyer<select id="assignmentChat">'+data.contacts.map(c=>'<option value="'+esc(c.thread)+'">'+esc(label(c.thread)+' · '+who(c.thread))+'</option>').join('')+'</select></label><label>Assign to<select id="assignee"><option value="">Unassigned</option>'+joined.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</select></label>'+actions(button('assignMember','Save assignment','',true)):empty('A joined member and a conversation are needed.'))
}
function ownerAnswer(text){
 const list=data.contacts
 const summary=(items,title)=>items.length+' '+title+(items.length?' · '+items.slice(0,6).map(v=>label(v.thread)).join(', '):'')
 if(/payment|collect|revenue|paisa|पैसे/i.test(text))return 'Sandbox only · '+money(data.totals.collected)+' collected · '+money(data.totals.open)+' open.'
 if(/quote|quotation|proposal|कोटेशन/i.test(text))return data.quotes.length+' quotations · '+data.quotes.filter(q=>q.decision==='Accepted'&&q.status!=='Void').length+' accepted · '+data.quotes.filter(q=>q.decision==='Declined').length+' declined.'
 if(/angry|complaint|refund|शिकायत/i.test(text))return summary(list.filter(c=>c.review?.priority===1),'complaints to check')
 if(/hot|interested|गर्म/i.test(text))return summary(list.filter(hot),'high-intent leads')
 if(/due|follow|remind/i.test(text))return summary(list.filter(due),'reminders due')
 if(/handoff|human|staff|person/i.test(text))return summary(list.filter(c=>c.paused&&!c.optout),'paused chats')
 if(/lost|closed|won/i.test(text))return list.filter(c=>c.stage==='Won').length+' won · '+list.filter(c=>c.stage==='Lost').length+' lost.'
 if(/lead|chat|enquir|aaj|today|आज/i.test(text)){
  const today=new Date().toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})
  return summary(list.filter(c=>new Date(c.last_in).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})===today),'buyers active today (India time)')
 }
 return 'Try hot leads, today’s chats, complaints, payments, quotations, reminders, paused staff chats or won deals.'
}
function documentTitle(d){
 return d.kind==='test'?'Test invoice':'Pro forma invoice'
}
function docList(docs){
 return docs.map(d=>'<div class="record">'+tag(documentTitle(d))+' '+tag(d.decision==='Declined'?'Declined':d.valid?d.status:d.status==='Paid'?'Replaced by test invoice':d.status==='Void'?'Void':'Expired',!d.valid)+
 '<h3>'+esc(d.number)+' · '+money(d.amount)+'</h3><small>'+esc(label(d.thread))+' · '+date(d.issued)+' · Quote '+esc(d.quote.slice(0,8))+'</small><p>'+esc(d.description)+'</p>'+
 (d.valid?actions(button('documentPDF','Print / Save PDF',d.number,true)):'')+'</div>').join('')||empty('No documents here yet. Approve a quotation to create a pro forma invoice.')
}
function registerView(docs){
 return card('Invoices · latest 300',empty('Pro forma invoices show the proposed amount. Full verified sandbox payments generate test invoices. No tax invoices or real payment receipts are issued.')+
 '<div class="tools"><label>Search<input id="docFilter" type="search" placeholder="Buyer, reference or item"></label><label>Document<select id="docKind"><option value="">All documents</option><option value="proforma">Pro forma</option><option value="test">Test invoices</option></select></label><a href="#quotes">Open quotes ↗</a></div><div id="docRows">'+docList(docs)+'</div>')
}
function filterDocs(docs){
 const term=$('docFilter').value.toLowerCase().trim(),kind=$('docKind').value
 $('docRows').innerHTML=docList(docs.filter(d=>(!kind||d.kind===kind)&&[label(d.thread),d.number,d.quote,d.description].join(' ').toLowerCase().includes(term)))
}
function printDocument(d){
 const fmt=t=>new Date(t).toLocaleDateString('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'})
 const test=d.kind==='test'
 $('print').innerHTML='<div class="invoice"><strong>'+(test?'SANDBOX · NO MONEY COLLECTED':'PRO FORMA · FOR REVIEW ONLY')+'</strong><h1>'+esc(d.seller)+'</h1><h2>'+documentTitle(d)+'</h2><p>'+esc(d.number)+' · Issued '+fmt(d.issued)+'</p><hr><p>Prepared for '+esc(label(d.thread))+'<br>Quotation '+esc(d.quote)+(test?'':'<br>Valid until '+fmt(d.expires))+'</p><h3>Items and scope</h3><p>'+esc(d.description)+'</p><hr><h2>Total · INR '+money(d.amount)+'</h2>'+
 (test?'<p>Simulated payment verified · Test balance ₹0</p>':'<p>This proposal does not confirm a payment or booking.</p>')+'<p>For reference only. No tax invoice or payment receipt is issued.</p></div>'
 $('print').className='ready'
 window.print()
}
function balanceBanner(n){
 const b=$('balanceBanner')
 b.hidden=!n
 b.textContent=n+' payment review'+(n===1?'':'s')+' due · Open reminders'
 b.onclick=()=>{if(location.hash==='#growth')run(render);else location.hash='growth'}
}
let reportDays=30
function growthView(g){
 balanceBanner(g.due.length)
 const s=g.stats
 const ratio=s.issued?Math.round(100*s.accepted/s.issued)+'%':'—'
 const peak=Math.max(1,...s.trend.map(x=>x.total))
 const change=s.currentTotal-s.previousTotal
 const tile=(name,value)=>'<div><small>'+esc(name)+'</small><strong>'+esc(value)+'</strong></div>'
 const summary=card('Revenue · sandbox',actions([7,30,90].map(n=>button('period',n+' days',n,s.days===n)).join(''))+
 '<div class="growthStats">'+tile('Test collections',money(s.currentTotal))+tile('Change vs prior period',(change>0?'+':'')+money(change))+tile('Quotes issued',s.issued)+tile('Proposed value',money(s.proposed))+tile('Accepted value',money(s.acceptedValue))+tile('Acceptance',ratio)+tile('Active buyers',s.conversations)+tile('High intent',s.hot)+tile('Won / lost',s.won+' / '+s.lost)+'</div>'+
 empty('Rolling '+s.days+' days. Quote metrics use the creation date. Buyer counts use latest activity. Collections use payment dates and exclude earlier instalments.')+
 s.trend.map(x=>'<div class="record"><small>'+esc(x.date)+' · '+money(x.total)+'</small><progress aria-label="Daily simulated collections" value="'+x.total+'" max="'+peak+'"></progress></div>').join('')+(!s.trend.length?empty('No sandbox collections in this period.'):''))
 const settings=card('Offer rules','<label>Maximum discount (%)<input type="number" id="discountLimit" min="0" max="90" step="1" value="'+g.discount+'"></label>'+empty('Applies to new drafts. Use zero to disable discounts. Existing offers keep their original amount.')+
 '<label><input id="balanceAlerts" type="checkbox" '+(g.reminders?'checked':'')+'> Automatically flag payment reviews</label>'+actions(button('growthSettings','Save rules','',true)))
 const review=card('Payment reminders · '+g.due.length,empty(g.reminders?'Internal only. Accepted or pending balances appear within 48 hours of quote expiry. No customer message is sent.':'Enable internal payment reminders in Offer rules.')+
 g.due.map(x=>'<div class="record">'+openChat(x.thread)+tag('Expires '+date(x.expires),true)+'<p>Review balance · '+money(x.balance)+'</p>'+actions(button('reviewBalance','Snooze 6h',x.id+'|'+x.paid))+'</div>').join('')+
 (g.reminders&&!g.due.length?empty('Nothing due for review.'):''))
 const owner=card('WhatsApp owner assistant',tag(g.owner?'Linked · '+g.owner:g.pending?'Waiting for confirmation':'Off')+
 empty('Use a second private WhatsApp number. Send the one-time command to your linked business number within 10 minutes. Auto-replies must be on. The first person to use the code gets summary access. Keep it private.')+
 '<p>/owner today · /owner week · /owner month · /owner due</p>'+empty('Direct chats only. Uses plan replies. Summaries contain counts and sandbox totals, without customer names.')+
 actions(button('ownerCode',g.owner?'Replace owner chat':'Get pairing command')+(g.owner||g.pending?button('ownerOff','Revoke access'):'')))
 const sheets=card('Google Sheets',tag(g.sheet?'Access enabled':'Off')+empty(g.synced?'Last data request · '+date(g.synced):'One-way sync of up to 1,000 active, non-opted-out buyer records. Includes buyer labels, stage and dates. No private chat text.')+
 '<ol><li>Create a private Google Sheet.</li><li>Open Extensions → Apps Script. Paste the <a href="/sheet-sync.txt" target="_blank" rel="noopener">sync script</a>.</li><li>Run connectSalesDesk, authorize Google access and paste the private key when prompted.</li></ol>'+
 empty('Refreshes the dedicated Sales Desk leads tab every 15 minutes. Keep the sheet and script private. Revoking access does not erase previous copies.')+
 actions(button('sheetKey',g.sheet?'Replace key':'Create sync key')+(g.sheet?button('sheetOff','Revoke access'):'')))
 return summary+'<div class="cols"><div>'+settings+review+'</div><div>'+owner+sheets+'</div></div>'
}
async function changeGrowth(a,key){
 const d={confirm:true}
 if(a==='growthSettings'){
  d.discount=Number($('discountLimit').value)
  d.reminders=$('balanceAlerts').checked
  if(!confirm('Allow up to '+d.discount+'% off on new drafts and turn internal payment reminders '+(d.reminders?'on':'off')+'?'))return
 }else if(a==='reviewBalance'){
  const [quote,paid]=key.split('|')
  Object.assign(d,{quote,paid:Number(paid),hours:6})
 }else if(!confirm(a==='ownerCode'?'Generate a one-use command and revoke any previous owner chat?':a==='sheetKey'?'Create a private read key? The previous key will stop working.':'Revoke access now?'))return
 const r=await api(a,d)
 if(r.token)prompt('Copy this private key now. Only paste it in your own Google Sheet setup.',r.token)
 if(r.code)prompt('Send this private command from your second number. Expires in 10 minutes.','/owner pair '+r.code)
 await render()
 feedback('Updated. No customer message was sent.')
}

let notifyHandoffs=false,lastHandoff=0
let prioritiesView,voiceBuyer=null,priorityPage=0,priorityMode='all'
const indianSlot=v=>new Date(v).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+' IST'
function handoffAlert(info){
 const banner=$('handoffAlert')
 banner.hidden=!info?.waiting
 if(info?.waiting&&notifyHandoffs&&info.latest>lastHandoff&&Notification.permission==='granted'){
  try{
   const alert=new Notification('Sales desk',{body:'A customer requested a person. Open the priority desk.',tag:'sales-handoff'})
   alert.onclick=()=>{window.focus();banner.click();alert.close()}
  }catch{notifyHandoffs=false}
 }
 lastHandoff=Math.max(lastHandoff,info?.latest||0)
 if(info?.waiting){
  banner.textContent=info.waiting+' waiting for a person · Review now →'
  banner.onclick=()=>{priorityMode='human';priorityPage=0;if(location.hash==='#priority')run(priorityDesk);else location.hash='priority'}
 }
}
function voiceEditor(text,incoming){
 return '<label>Check the transcript<textarea id="voiceText" data-thread="'+esc(incoming?.thread||'')+'" data-revision="'+esc(incoming?.revision||'')+'" maxlength="750">'+esc(text)+'</textarea></label>'+empty('Correct names, amounts and dates before drafting. No reply will be sent.')+actions(button('smartVoice','Draft a reply','',true))+'<div id="voiceOutput"></div>'
}
async function priorityDesk(){
 const result=await api('priority')
 if(location.hash!=='#priority')return
 prioritiesView=result
 drawPriority()
}
function drawPriority(){
 const {ranked,stages,slots}=prioritiesView
 const won=stages.Won||0,closed=won+(stages.Lost||0),total=Object.values(stages).reduce((n,x)=>n+x,0)
 const list=ranked.filter(c=>priorityMode==='all'||(priorityMode==='human'?c.paused:priorityMode==='due'?c.due:c.reason==='Meeting'))
 priorityPage=Math.min(priorityPage,Math.max(0,Math.ceil(list.length/10)-1))
 const cards=list.slice(priorityPage*10,priorityPage*10+10).map(c=>{
  const i=ranked.indexOf(c)
  const title=label(c.thread)+' · '+(c.paused?'Human requested':c.score+'/100')
  const intro=tag(c.stage)+(c.due?tag('Reminder due',true):'')+'<p>'+esc(c.latest)+'</p>'+empty(date(c.last_in))
  if(c.paused)return card(title,intro+empty('Automated replies are paused. Take over and reply privately in WhatsApp.')+actions(button('smartClaim','Take over',i,true)+openChat(c.thread)))
  const voice=c.latest.startsWith('Voice draft: ')?actions(button('smartTranscript','Review voice reply',i,true)):''
  const reasons=c.signals.map(s=>tag(s.reason+' +'+s.points)).join('')
  const available=c.appointment?empty('Booked · '+indianSlot(c.appointment)):'<details><summary>Find a meeting time</summary>'+empty('Suggested 30-minute slots, Monday to Saturday. Only internal bookings are checked.')+'<select id="smartSlot'+i+'" aria-label="Available time">'+slots.map(v=>'<option value="'+v+'">'+indianSlot(v)+'</option>').join('')+'</select>'+actions(button('smartBook','Reserve confirmed slot',i))+'</details>'
  return card(title,intro+voice+reasons+'<p><strong>'+esc(c.next)+'</strong></p>'+
   (c.draft?'<details><summary>Suggested follow-up</summary><p>'+esc(c.draft)+'</p>'+empty('Review context and permission before contacting this buyer.')+actions(button('smartCopy','Copy draft',i))+'</details>':empty('Review this conversation manually before taking action.'))+
   '<details><summary>Buyer memory · review before saving</summary>'+empty('Check historical details with the buyer. Remove outdated or sensitive facts. Saved notes may inform future replies.')+'<textarea aria-label="Buyer memory" maxlength="500" id="smartMemory'+i+'">'+esc(c.proposed)+'</textarea>'+actions(button('smartSave','Save reviewed memory',i))+'</details>'+available+actions(openChat(c.thread)))
 }).join('')
 const stats=[['All buyers',total],['Won',won],['Closed win rate',closed?(100*won/closed).toFixed(1)+'%':'—'],['Buyer to win',total?(100*won/total).toFixed(1)+'%':'—']]
 $('view').innerHTML='<div class="smartDesk">'+card('Sales conversion', '<div class="smartStats">'+stats.map(([name,v])=>'<div><small>'+name+'</small><strong>'+v+'</strong></div>').join('')+'</div>'+empty('All-time current stages. Closed win rate uses won and lost deals. Buyer to win uses all buyers.')+
 Object.entries(stages).map(([k,n])=>'<div class="smartRow"><span>'+esc(k)+'</span><progress max="'+total+'" value="'+n+'"></progress><b>'+n+'</b></div>').join(''))+
 card('Next conversations',('Notification' in window?actions(button('smartNotify',notifyHandoffs?'Disable browser alerts':'Enable browser alerts'))+empty('For new human requests while this tab stays open. Background tabs may be delayed.'):'')+empty('Human requests first, then due reminders and high scores. Scores reflect sales signals, not purchase probability. Up to 300 open chats and 1,500 messages from the last 30 days.')+actions([['all','All'],['human','Human requests'],['due','Due now'],['meeting','Meetings']].map(([key,title])=>button('smartFilter',title,key,key===priorityMode)).join(''))+empty(list.length+' matching chats'))+
 (cards||card('All caught up',empty('No conversations match this filter.')))+actions((priorityPage?button('smartPage','Previous','-1'):'')+((priorityPage+1)*10<list.length?button('smartPage','Next','1'):''))+'</div>'
}
async function smartAction(a,key){
 if(a==='smartNotify'){
  if(notifyHandoffs)notifyHandoffs=false
  else if(await Notification.requestPermission()==='granted')notifyHandoffs=true
  else throw Error('Browser notifications unavailable. The in-app banner stays active.')
  drawPriority();return
 }
 if(a==='smartVoice'){
  const text=$('voiceText').value
  const result=await api('voiceDraft',{text,confirm:true,thread:$('voiceText').dataset.thread,revision:Number($('voiceText').dataset.revision)})
  if($('voiceOutput')&&$('voiceText').value===text)$('voiceOutput').innerHTML=tag(result.ai?'AI draft':'Suggested reply')+'<p>'+esc(result.draft)+'</p>'+actions(button('smartVoiceCopy','Copy reply'))
  return
 }
 if(a==='smartVoiceCopy'){await navigator.clipboard.writeText($('voiceOutput').querySelector('p').textContent);feedback('Draft copied.');return}
 if(a==='smartFilter'){priorityMode=key;priorityPage=0;drawPriority();return}
 if(a==='smartPage'){priorityPage+=Number(key);drawPriority();$('view').scrollIntoView();return}
 const c=prioritiesView.ranked[key]
 const d={thread:c.thread,revision:c.revision}
 if(a==='smartTranscript'){voiceBuyer=c;location.hash='media';return}
 if(a==='smartCopy'){await navigator.clipboard.writeText(c.draft);feedback('Draft copied.');return}
 if(a==='smartClaim')await api('claim',d)
 if(a==='smartSave')await api('memory',{...d,memory:$('smartMemory'+key).value})
 if(a==='smartBook'){
  const at=Number($('smartSlot'+key).value)
  if(!confirm('Has the buyer confirmed '+indianSlot(at)+'? Reserve this internal slot?'))return
  await api('book',{...d,at})
 }
 await refresh()
 feedback(a==='smartClaim'?'Taken over. AI stays paused.':'Saved. No customer message was sent.')
}
$('view').addEventListener('input',e=>{if(e.target.id==='voiceText')$('voiceOutput').replaceChildren()})
