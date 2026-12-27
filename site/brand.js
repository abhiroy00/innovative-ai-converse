(async()=>{
 try{
  const r=await fetch('/api/brand',{method:'POST',headers:{'X-Local':'1','Content-Type':'application/json'},body:'{}'})
  if(!r.ok)return
  const b=await r.json()
  if(document.body.dataset.agency)return
  document.body.classList.add('tone-'+b.tone)
  document.title=document.title.replace('Innovative AI',b.name)
  document.querySelectorAll('[data-brand],.identity small,#gate .mark + small').forEach(x=>x.textContent=b.name)
  document.querySelectorAll('.mark,[data-initials]').forEach(x=>x.textContent=b.initials)
  const icon=document.querySelector('.identity img')
  if(icon){const v=document.createElement('span');v.className='mark';v.textContent=b.initials;icon.replaceWith(v)}
 }catch{}
})()
