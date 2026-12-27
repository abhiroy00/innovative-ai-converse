const admin=new URLSearchParams(location.search).has('admin')
const $=id=>document.getElementById(id),root=$('content')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2})
const row=(title,hint,buttons='')=>'<div class="row line"><div><b>'+esc(title)+'</b><small>'+esc(hint)+'</small></div><div class="actions">'+buttons+'</div></div>'
const btn=(a,id,label)=>'<button data-act="'+a+'" data-id="'+esc(id)+'">'+label+'</button>'
const stat=(name,v)=>'<div class="stat"><small>'+name+'</small><strong>'+esc(v)+'</strong></div>'
const email='<label>Registered business email<input name="email" type="email" maxlength="180" required></label>'
const terms='<div class="grid"><label>Plan<select name="plan"><option>Starter</option><option>Growth</option><option>Business</option></select></label><label>Monthly price · INR<input name="price" required type="number" min="1" max="10000000"></label></div>'
let owner='',busy=false
document.querySelector('nav a').href=admin?'/admin#clients':'/portal'
async function api(action,fields={}){
 const r=await fetch(admin?'/api/agency':'/api/portal/agency',{method:'POST',headers:{'Content-Type':'application/json','X-Local':'1'},body:JSON.stringify({owner,action,...fields})})
 const data=await r.json()
 if(!r.ok){
  if([401,403].includes(r.status))root.innerHTML='<section><a href="'+(admin?'/admin':'/portal')+'">Sign in with an authorized account →</a></section>'
  throw Error(data.error||'Refresh and try again.')
 }
 return data
}
function editor(agencies){
 const a=agencies.find(x=>x.owner===owner)
 return '<section><label>Agency workspace<select id="pick"><option value="">Create an agency</option>'+agencies.map(x=>'<option value="'+esc(x.owner)+'" '+(x===a?'selected':'')+'>'+esc(x.name+' · '+x.email)+'</option>').join('')+'</select></label>'+
 '<details '+(!a?'open':'')+'><summary>Brand and commission</summary><p>Use a dedicated client login for the agency owner. Commission applies to future receipts.</p><form data-act="create">'+(a?'<input type="hidden" name="email" value="'+esc(a.email)+'">':email)+
 '<div class="grid"><label>Agency name<input required maxlength="40" name="name" value="'+esc(a?.name)+'"></label><label>Initials<input required maxlength="3" name="initials" value="'+esc(a?.initials)+'"></label><label>Theme<select name="tone">'+['jade','blue','plum'].map(t=>'<option '+(a?.tone===t?'selected':'')+'>'+t+'</option>').join('')+'</select></label><label>Commission %<input type="number" min="0" max="100" step=".01" required name="percent" value="'+(a?a.rate/100:'')+'"></label></div><button class="primary">Save agency</button></form></details>'+
 (a?btn('toggle',a.enabled?'0':'1',a.enabled?'Pause agency':'Resume agency'):'')+'</section>'
}
function render({agency:g,summary:s,entries,clients,requests}){
 const monthly=clients.reduce((n,c)=>n+(c.active?c.monthly:0),0)
 const wizard=admin?'<form data-act="assign"><p>Assign an existing manual plan or update its agreed rate. <a href="/admin#clients">Create client first ↗</a></p>'+email+terms+'<button class="primary">Review assignment</button></form>':
 '<form data-act="request"><p>1. Enter the business details</p><label>Company<input name="company" required maxlength="100"></label>'+email+'<p>2. Choose the agreed package</p>'+terms+'<p>3. Confirm permission and send to the administrator for approval.</p><label><input name="consent" type="checkbox" required> I have permission to share these details.</label><button class="primary">Review request</button></form>'
 return '<h2>'+esc(g.name)+' · '+g.rate/100+'% commission</h2><div class="grid">'+stat('Active plan value / month',money(monthly))+stat('Payments recorded',money(s.gross/100))+stat('Commission earned',money(s.earned/100))+stat('Outstanding',money(s.due/100))+(admin?stat('After commission',money((s.gross-s.earned)/100)):'')+'</div>'+
 '<section><h2>Clients · '+clients.length+'</h2>'+(clients.map(c=>row(c.name,c.plan+' · '+(c.active?'Active':'Inactive')+' · '+(c.trial?'Trial':money(c.monthly)+'/month'),admin?btn('remove',c.client,'Unassign'):'')).join('')||'<p>No assigned clients.</p>')+'</section>'+
 '<section><h2>Client onboarding</h2>'+(g.enabled?wizard:'Agency paused')+'</section>'+
 '<section><h2>Pending review</h2>'+(requests.map(x=>row(x.company,x.email+' · '+x.plan+' · '+money(x.price),admin?btn('assign',x.id,'Approve assignment')+btn('decline',x.id,'Decline'):'')).join('')||'<p>No pending requests.</p>')+'</section>'+
 '<section><h2>Commission register</h2><p>Latest 100 entries. Totals exclude voided payments. Settlement records are manual. No funds move here.</p>'+entries.map(x=>row(money(x.commission/100)+' · '+(x.voided?'Voided':x.paid?'Settled':'Due'),new Date(x.at).toLocaleDateString('en-IN')+' · '+x.rate/100+'% of '+money(x.paise/100)+' '+(x.reference||''),admin&&!x.voided&&!x.paid?btn('settle',x.reference,'Record settlement'):'')).join('')+'</section>'
}
async function load(){
 const head=admin?editor((await api('index')).agencies):''
 const data=!admin||owner?await api('view'):null
 root.innerHTML=head+(data?render(data):'')
 if(admin)$('pick').onchange=e=>{owner=e.target.value;run(load)}
 if(data){
  const g=data.agency
  document.querySelector('[data-brand]').textContent=g.name
  document.querySelector('.mark').textContent=g.initials
  document.body.className='tone-'+g.tone
 }
}
async function run(fn){
 if(busy)return
 busy=true;root.inert=true;$('message').textContent=''
 try{await fn()}catch(err){$('message').textContent=err.message}
 finally{busy=false;root.inert=false}
}
function save(action,d){
 if(action==='assign')d.verified=true
 if(action==='toggle')d.enabled=d.id==='1'
 const question={settle:'Have you already paid this commission externally?',assign:'Verified the business, agency permission, plan and price? This shares client name and plan status with the agency.',request:'Send '+d.company+' for approval at '+money(d.price)+' per month?',remove:'End this assignment? Previous commission records will remain.',toggle:'Change agency access and branding?',create:'Confirm agency access and commission terms?',decline:'Delete this request?'}
 if(!confirm(question[action]))return
 run(async()=>{
  const r=await api(action,d)
  if(r.owner)owner=r.owner
  await load()
  $('message').textContent='Saved.'
 })
}
root.onsubmit=e=>{
 e.preventDefault()
 const d=Object.fromEntries(new FormData(e.target))
 if(d.price)d.price=Number(d.price)
 if(d.consent)d.consent=true
 if(d.percent)d.rate=Math.round(Number(d.percent)*100)
 save(e.target.dataset.act,d)
}
root.onclick=e=>{const b=e.target.closest('button[data-act]');if(b)save(b.dataset.act,{id:b.dataset.id})}
$('refresh').onclick=()=>run(load)
run(load)
