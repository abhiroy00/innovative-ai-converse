const $=id=>document.getElementById(id)
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const money=v=>'₹'+Number(v).toLocaleString('en-IN',{maximumFractionDigits:2})
const day=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})
const stamp=t=>t?new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'—'
const now=()=>day(Date.now())
const pages={overview:'Overview',inbox:'Inbox',leads:'Leads',analytics:'Analytics',knowledge:'Knowledge base',quotes:'Plans & quotes',clients:'Clients & billing'}
const paths={clients:'M3 21V4h11v17M14 10h7v11M7 8h3M7 12h3M7 16h3M1 21h22',overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',inbox:'M3 4h18v14H9l-6 4zM7 9h10M7 13h6',leads:'M4 21v-2a6 6 0 0 1 12 0v2M10 3a4 4 0 1 1 0 8 4 4 0 1 1 0-8M19 7v6M16 10h6',analytics:'M3 3v18h18M8 17v-4M13 17V6M18 17v-8',knowledge:'M4 3h16v18H4zM4 17h16M9 7h7M9 11h5',quotes:'M5 3h14v18H5zM9 7h6M9 11h6M9 15h3',settings:'M3 6h5m4 0h9M3 18h10m4 0h4M8 4h4v4H8zM13 16h4v4h-4z'}
const icon=k=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+paths[k]+'"/></svg>'
const stages=['New','Qualified','Proposal','Won','Lost']
let data={records:{},calls:[],inbox:[]},health={},stats={},online={},setup=false,selected='',editId='',signed=false,plan=1,libraryRev=0
const page=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'overview'
const rows=()=>Object.entries(data.records).filter(([,v])=>v.stage).map(([id,v])=>({id,...v})).sort((a,b)=>b.updated.localeCompare(a.updated))
const leadName=id=>data.records[id]?.name||'Chat '+id.slice(3,9).toUpperCase()
const calls=()=>data.calls.filter(x=>Date.now()-Date.parse(x.at)<7*86400000)
const pending=r=>!['Won','Lost'].includes(r.stage)
const due=()=>rows().filter(r=>pending(r)&&r.next&&r.next<=now()).sort((a,b)=>a.next.localeCompare(b.next))
const sum=a=>a.reduce((t,r)=>t+r.value,0)
const metric=(label,n,hint,k)=>'<div class="card metric"><div class="row">'+label+icon(k)+'</div><strong>'+esc(n)+'</strong><small>'+esc(hint)+'</small></div>'
const tag=(s,w=false)=>'<span class="tag '+(w?'warn':'')+'">'+esc(s)+'</span>'
const empty=s=>'<div class="empty">'+s+'</div>'
const line=(a,b)=>'<div class="line"><div>'+esc(a)+'</div><span>'+esc(b)+'</span></div>'

﻿const sample={records:{},calls:[],inbox:[]}
const sampleNames=['Demo Salon','Demo Interiors','Demo Academy','Demo Studio','Demo Travels']
const timeAgo=n=>new Date(Date.now()-n*60000).toISOString()
const chats=[
 ['Can you take bookings for two branches?','We can scope a booking flow for multiple locations. Which calendar do you use?'],
 ['Mujhe project enquiries organize karni hain.','Aapko leads website aur WhatsApp dono se milti hain?'],
 ['Can you build an FAQ assistant for course fees?','Yes. Approved fee details can be indexed by course and batch.'],
 ['Can we talk to someone?','I can pass your enquiry to the team.'],
 ['Need automation for travel enquiries.','Which destinations do your customers ask about most?']
]
for(let i=0;i<5;i++){
 const id='sample'+i
 sample.records[id]={name:sampleNames[i],phone:'Demo '+(i+1),stage:stages[i],value:[2999,5999,19999,11999,2999][i],next:day(Date.now()+(i-1)*86400000),notes:'Sample enquiry',updated:timeAgo(15+i*72)}
 sample.inbox.push({id,last:timeAgo(15+i*72),history:chats[i].map((content,j)=>({content,role:j?'assistant':'user'}))})
}
;[9,16,11,19,26,23,31].forEach((n,i)=>{
 const date=new Date(Date.now()-i*86400000)
 for(let j=0;j<n;j++)sample.calls.push({at:date.toISOString(),ms:1600+j*130,ok:j!==8})
})
const catalog=fetch('/library.json').then(r=>r.json())
async function api(route,body={}){
 if(route==='desk')return sample
 if(route==='overview')return {stats:(await catalog).stats,health:{n8n:'up'},status:'Demo only',on:false}
 if(route==='lead'){
  const id=body.id||crypto.randomUUID()
  sample.records[id]={...sample.records[id],...body,updated:new Date().toISOString()}
  if(body.value!==undefined)sample.records[id].value=Number(body.value)
  return {}
 }
 if(route==='library'){
  const items=(await catalog).items.filter(p=>body.query.toLowerCase().split(/\s+/).every(q=>(p.title+' '+p.url+' '+p.category).toLowerCase().includes(q)))
  return {items,count:items.length}
 }
 throw Error('This action is not available in the demo.')
}
$('logout').onclick=()=>location.reload()
function clientManager(){
 $('panel').innerHTML='<section class="card"><h2>Example subscription usage</h2><p>Sample data only. No accounts or charges are created.</p>'+plans.map(([name,setup,monthly,limit],i)=>line(sampleNames[i]+' · '+name,money(monthly)+'/month · '+[120,946,2700][i]+' / '+limit+' replies')).join('')+'<a href="#quotes">Prepare a quote →</a></section>'
}

async function open(){
 signed=true;$('app').hidden=false
 $('date').textContent=new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
 await refresh()
}
async function refresh(automatic=false){
 if(!signed)return
 try{
  const [next,service]=await Promise.all([api('desk'),api('overview').catch(()=>({}))])
  data=next;online=service;health=service.health||{};stats=service.stats||{}
  const active=online.status==='Connected'&&online.on
  $('live').className='tag'+(active?'':' warn')
  $('live').textContent=active?'● WhatsApp · '+(online.everyone?'Everyone':'Selected'):online.status==='Connected'?'Replies paused':online.status||'Checking services'
  $('sync').textContent='Updated '+new Date().toLocaleTimeString('en-IN')+' · Sample workspace'
  $('alert').textContent=health.n8n==='up'?'':'AI workflow offline. Verify Docker and n8n.'
  if(!automatic||['overview','analytics','settings'].includes(page()))render()
  else if(page()==='inbox'&&!$('filter')?.value&&!$('edit').open)render()
 }catch(e){$('alert').textContent=e.message}
}
$('refresh').onclick=()=>refresh()
setInterval(()=>refresh(true),20000)
window.onhashchange=()=>{if(signed)render()}
function conversation(s){
 const name=leadName(s.id)
 return '<button class="item '+(selected===s.id?'chosen':'')+'" data-chat="'+s.id+'"><span class="avatar">'+esc(name.slice(0,2).toUpperCase())+'</span><div><strong>'+esc(name)+'</strong><small>'+esc(s.history.at(-1)?.content||'No sample message')+'</small></div><small>'+stamp(s.last)+'</small></button>'
}
function chart(){
 const days=Array.from({length:7},(_,i)=>new Date(Date.now()-(6-i)*86400000))
 const totals=days.map(d=>data.calls.filter(x=>day(x.at)===day(d)).length)
 const max=Math.max(...totals,1)
 return '<div class="card"><div class="row"><h2>AI requests</h2>'+tag('Last 7 days')+'</div><div class="chart">'+days.map((d,i)=>'<div class="bar"><b>'+totals[i]+'</b><svg viewBox="0 0 44 118" width="100%" height="118" preserveAspectRatio="none"><rect x="5" y="'+(118-Math.max(2,115*totals[i]/max))+'" width="34" rx="4" height="'+Math.max(2,115*totals[i]/max)+'" fill="'+(i===6?'#59d9aa':'#188773')+'"/></svg><small>'+d.toLocaleDateString('en-IN',{weekday:'short',timeZone:'Asia/Kolkata'})+'</small></div>').join('')+'</div></div>'
}
function pipeline(){
 return '<div class="card"><div class="row"><h2>Sales pipeline</h2><a href="#leads">View leads →</a></div>'+stages.map(s=>{const r=rows().filter(x=>x.stage===s);return line(s+' · '+r.length,money(sum(r)))}).join('')+'</div>'
}
function overview(){
 const total=calls(),leads=rows().filter(pending),ok=total.filter(x=>x.ok).length
 return '<div class="tiles">'+metric('Conversations',data.inbox.length,'Stored Sample chats','inbox')+metric('AI requests',total.length,ok+' successful · rolling 7 days','analytics')+metric('Open pipeline',money(sum(leads)),leads.length+' active leads','quotes')+metric('Follow-ups due',due().length,'Today and overdue','leads')+'</div><div class="split">'+chart()+pipeline()+'</div><div class="split"><div class="card"><div class="row"><h2>Recent conversations</h2><a href="#inbox">Open inbox →</a></div>'+(data.inbox.slice(0,5).map(conversation).join('')||empty('New Sample chats will appear here.'))+'</div><div class="card dark"><h2>Website knowledge</h2><h3>innovativeais.com</h3><p>'+esc(stats.pages||0)+' pages · '+esc(stats.chunks||0)+' indexed passages</p><a href="#knowledge">Explore sources →</a><br><br><h2>Client presentation</h2><p>Show the assistant without displaying your inbox or sending WhatsApp messages.</p><a href="/" target="_blank" rel="noopener">Launch demo ↗</a></div></div>'
}
function analytics(){
 const c=calls(),times=c.map(x=>x.ms).filter(Number.isFinite).sort((a,b)=>a-b)
 return '<div class="tiles">'+metric('AI success',c.length?Math.round(100*c.filter(x=>x.ok).length/c.length)+'%':'—','Rolling 7 days','analytics')+metric('Median response',times.length?(times[Math.floor(times.length/2)]/1000).toFixed(1)+'s':'—','AI calls · rolling 7 days','analytics')+metric('Won deals',rows().filter(x=>x.stage==='Won').length,'All time','leads')+metric('Won value',money(sum(rows().filter(x=>x.stage==='Won'))),'Deal value, not collections','quotes')+'</div><div class="split">'+chart()+pipeline()+'</div><div class="card"><h2>How to read this report</h2><p>AI counts cover completed workflow logs for WhatsApp only. Demo prompts, local replies and requests that never reached the workflow are excluded. A successful AI response does not confirm delivery. The chart uses calendar days in India.</p></div>'
}
function inbox(){
 const c=data.inbox.find(s=>s.id===selected)||data.inbox[0]
 if(!c)return empty('No WhatsApp conversations yet.')
 selected=c.id
 const record=data.records[c.id]||{}
 return '<div class="card inbox"><div class="left"><h2>Sample chats</h2><input id="filter" placeholder="Search chats" aria-label="Search chats"><div id="items">'+data.inbox.map(conversation).join('')+'</div></div><div class="right"><div class="row"><h2>'+esc(leadName(c.id))+'</h2>'+tag(record.paused?'Manual handling':online.on?'AI enabled':'Global pause',record.paused||!online.on)+'</div><p>Last activity '+stamp(c.last)+' · Recent masked workflow history</p><div class="messages">'+c.history.map(m=>'<div class="bubble '+(m.role==='assistant'?'assistant':'')+'"><small>'+(m.role==='assistant'?'AI response':'Incoming')+'</small>'+esc(m.content)+'</div>').join('')+'</div><div class="row"><button data-edit="'+c.id+'">'+(record.stage?'Edit lead':'Save as lead')+'</button><button class="light" data-pause="'+c.id+'">'+(record.paused?'Resume AI':'Pause AI for this chat')+'</button></div><p>This demo simulates pause and resume without sending WhatsApp messages.</p></div></div>'
}
function leadTable(){
 const q=$('filter').value.toLowerCase(),stage=$('stage').value
 const list=rows().filter(r=>(!stage||(stage==='Due'?due().some(d=>d.id===r.id):r.stage===stage))&&[r.name,r.phone,r.notes].join(' ').toLowerCase().includes(q))
 $('result').innerHTML=list.length?'<table><thead><tr><th>Contact</th><th>Stage</th><th>Value</th><th>Follow-up</th><th></th></tr></thead><tbody>'+list.map(r=>'<tr><td>'+esc(r.name)+'<small>'+esc(r.phone)+'</small></td><td>'+tag(r.stage,r.stage==='Lost')+'</td><td>'+money(r.value)+'</td><td>'+(r.next&&pending(r)&&r.next<=now()?tag(r.next,true):esc(r.next||'—'))+'</td><td><button class="light" data-edit="'+r.id+'">Edit</button></td></tr>').join('')+'</tbody></table>':empty('No matching leads. Add one or save a conversation from the inbox.')
}
function leads(){
 return '<div class="card"><div class="row"><h2>Sales pipeline · '+rows().length+'</h2><button class="light" id="export">Export all CSV</button></div><div class="filters"><input id="filter" placeholder="Search leads or notes" aria-label="Search leads"><select id="stage" aria-label="Stage"><option value="">All stages</option><option value="Due">Follow-ups due</option>'+stages.map(v=>'<option>'+v+'</option>').join('')+'</select></div><div id="result" class="scroll"></div></div>'
}
function edit(id=''){
 editId=id
 const f=$('lead');f.reset()
 const record=data.records[id]||{}
 for(const k of ['name','phone','stage','notes','next','value'])if(record[k]!=null)f.elements[k].value=record[k]
 $('editTitle').textContent=record.stage?'Edit lead':'Add lead';$('leadError').textContent=''
 $('edit').showModal()
}
$('new').onclick=()=>edit()
$('cancel').onclick=()=>$('edit').close()
$('lead').onsubmit=async e=>{
 e.preventDefault()
 try{await api('lead',{id:editId,...Object.fromEntries(new FormData(e.target))});$('edit').close();await refresh()}catch(err){$('leadError').textContent=err.message}
}
function csv(){
 const fields=['name','phone','stage','value','next','notes']
 const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"'
 const blob=new Blob(['\ufeff'+[fields.join(','),...rows().map(r=>fields.map(k=>cell(r[k])).join(','))].join('\r\n')],{type:'text/csv;charset=utf-8'})
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='leads-'+now()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function knowledge(){
 return '<div class="split"><div class="card"><h2>Source library</h2><input id="filter" placeholder="Find a title, page or category" aria-label="Search website"><p id="matches"></p><div id="items" class="catalog"></div></div><div><div class="card dark"><h2>innovativeais.com</h2>'+line('Pages',stats.pages||0)+line('Text passages',stats.chunks||0)+line('Indexed',stamp(stats.updated))+line('Failed',stats.failed??'—')+'<p>Search covers titles and URLs. Try the assistant to test answers from page content.</p><a href="/">Test assistant →</a></div><br><div class="card"><h2>Coverage</h2>'+Object.entries(stats.categories||{}).map(([k,v])=>line(k,v)).join('')+'</div></div></div>'
}
async function library(){
 const rev=++libraryRev
 try{
 const result=await api('library',{query:$('filter').value})
 if(rev!==libraryRev||page()!=='knowledge')return
 $('matches').textContent=result.count+' pages found'
 $('items').innerHTML=result.items.map(r=>'<a class="line" href="'+esc(r.url)+'" target="_blank" rel="noopener"><div>'+esc(r.title)+'<small>'+esc(r.category)+'</small></div>↗</a>').join('')
 }catch(e){$('alert').textContent=e.message}
}
const plans=[
 ['Starter',9999,2999,500,'One website, one WhatsApp number, FAQ setup and email support.'],
 ['Growth',19999,5999,1500,'Website RAG, lead pipeline, monthly content refresh and a monthly performance review.'],
 ['Business',39999,11999,3500,'Growth plus two content refreshes per month, priority support and one custom workflow after scoping.']
]
function quotes(){
 return '<div class="three">'+plans.map(([name,setup,monthly,qty,desc],i)=>'<div class="card '+(i===plan?'plan':'')+'"><h2>'+name+'</h2><strong class="price">'+money(monthly)+'<small>per month</small></strong>'+line('Setup',money(setup))+line('AI replies / month',qty)+'<p>'+desc+'</p><button data-plan="'+i+'">'+(i===plan?'Selected':'Use plan')+'</button></div>').join('')+'</div><div class="card"><h2>Prepare a proposal</h2><p>Indicative pricing in INR. Verify vendor terms and costs before offering a contract. Reply limits apply to provisioned Cloud API accounts. The personal bridge and demo are separate.</p><div class="pair"><label>Client name<input id="customer" maxlength="100" placeholder="Company or contact"></label><label>One-time setup (₹)<input id="setupFee" type="number" min="0" value="'+plans[plan][1]+'"></label><label>Monthly fee (₹)<input id="fee" type="number" min="0" value="'+plans[plan][2]+'"></label><label>Internal monthly cost (₹)<input id="cost" type="number" min="0" placeholder="AI, infrastructure and support"></label></div><p id="margin"></p></div><div id="quote" class="card"></div>'
}
function calculate(){
 const [name,,,qty,desc]=plans[plan]
 const monthly=Math.max(0,+$('fee').value),setup=Math.max(0,+$('setupFee').value)
 $('margin').textContent=$('cost').value?'Estimated monthly contribution before overhead and tax: '+money(monthly-Math.max(0,+$('cost').value)):'Internal costs will not appear on the printed quote.'
 $('quote').innerHTML='<div class="row"><h2>Innovative AI Solutions</h2><button id="print">Print / Save PDF</button></div><p>Service proposal · '+now()+'</p><h2 class="quoteName">'+esc($('customer').value||'Client')+' · '+name+'</h2><p>'+esc(desc)+'</p>'+line('Included AI replies per month',qty)+line('One-time setup',money(setup))+line('Monthly service',money(monthly))+'<br><strong>First month including setup · '+money(monthly+setup)+'</strong><p>WhatsApp platform and provider fees, applicable taxes, and extra usage are separate. Additional work requires a revised quote. Production activation depends on approved WhatsApp Business onboarding, integration testing and agreed data handling. This proposal is an estimate.</p><small>info@innovativeais.com · innovativeais.com</small>'
 $('print').onclick=()=>window.print()
}
function render(){
 const k=page()
 $('title').textContent=pages[k]
 $('nav').innerHTML=Object.entries(pages).map(([key,label])=>'<a href="#'+key+'" class="'+(key===k?'active':'')+'">'+icon(key)+label+'</a>').join('')
 if(k==='clients'){clientManager({api,esc,money,tag,now,stamp});return}
 $('panel').innerHTML=({overview,inbox,leads,analytics,knowledge,quotes})[k]()
 if(k==='leads'){$('filter').oninput=$('stage').onchange=leadTable;leadTable();$('export').onclick=csv}
 if(k==='inbox'&&$('filter')){
  $('filter').oninput=()=>{$('items').innerHTML=data.inbox.filter(c=>(leadName(c.id)+' '+c.history.map(m=>m.content).join(' ')).toLowerCase().includes($('filter').value.toLowerCase())).map(conversation).join('')}
  const thread=document.querySelector('.messages');thread.scrollTop=thread.scrollHeight
 }
 if(k==='knowledge'){$('filter').oninput=library;library()}
 if(k==='quotes'){for(const k of ['customer','setupFee','fee','cost'])$(k).oninput=calculate;calculate()}
}
$('panel').onclick=async e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 if(d.chat){selected=d.chat;if(page()==='inbox')render();else location.hash='inbox'}
 if(d.edit)edit(d.edit)
 if(d.pause){
  b.disabled=true
  try{await api('lead',{id:d.pause,paused:!data.records[d.pause]?.paused});await refresh()}catch(e){$('alert').textContent=e.message;b.disabled=false}
 }
 if(d.plan!=null){
  const name=$('customer').value;plan=+d.plan;render();$('customer').value=name;calculate()
 }
}
open().catch(e=>{$('authError').textContent=e.message})
