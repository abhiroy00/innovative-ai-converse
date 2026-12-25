const el=id=>document.getElementById(id),token=location.hash.slice(1)
async function load(decision){
 el('accept').disabled=el('decline').disabled=true
 try{
  const r=await fetch('/api/quotation',{method:'POST',headers:{'Content-Type':'application/json','X-Local':'1'},body:JSON.stringify({token,decision})})
  if(!r.ok)throw Error()
  const q=await r.json()
  el('name').textContent=q.name
  el('ref').textContent='Reference '+q.id.slice(0,8)
  el('scope').textContent=q.description
  el('amount').textContent=(q.amount/100).toLocaleString('en-IN',{style:'currency',currency:'INR'})
  el('expiry').textContent='Valid until '+new Date(q.expires).toLocaleString()
  el('status').textContent=q.decision?'Response recorded · '+q.decision:q.status==='Approved'?'Anyone with this private link can respond once. No payment will be taken.':'Closed for responses'
  el('accept').hidden=el('decline').hidden=!!q.decision||q.status!=='Approved'
  el('accept').disabled=el('decline').disabled=false
  el('details').hidden=false
 }catch{el('details').hidden=true;el('name').textContent='Quotation unavailable. Refresh or request a new link.'}
}
el('pdf').onclick=()=>window.print()
for(const [id,value] of [['accept','Accepted'],['decline','Declined']])el(id).onclick=()=>{if(confirm('Record your response as '+value+'? You can respond only once.'))load(value)}
window.onhashchange=()=>location.reload()
load()
