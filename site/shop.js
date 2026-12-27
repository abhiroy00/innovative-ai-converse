const $=id=>document.getElementById(id),isPublic=document.body.classList.contains('public')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const price=x=>x.price?'₹'+x.price.toLocaleString('en-IN'):'Price on request'
let angles=[],history=[],items=[],shop,category='',editing=false,removePhoto=false,jpeg='',generation=0
const img=id=>'<img loading="lazy" src="/api/product/'+esc(id)+'" alt="Product photo">'
async function request(action,fields={}){
 const r=await fetch(isPublic?'/api/catalogue':'/api/portal/shop',{method:'POST',headers:{'Content-Type':'application/json','X-Local':'1'},body:JSON.stringify({action,...fields})})
 if(r.status===401){location.replace('/portal');throw Error('Sign in first.')}
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'Please retry.')
 return data
}
function render(){
 const cats=['',...new Set(items.map(x=>x.category))]
 if(!cats.includes(category))category=''
 $('filters').innerHTML=items.length?cats.map((c,i)=>'<button data-i="'+i+'" class="'+(c===category?'primary':'')+'">'+esc(c||'All')+'</button>').join(''):''
 $('filters').onclick=e=>{if(e.target.dataset.i!==undefined){category=cats[e.target.dataset.i];render()}}
 $('cards').innerHTML=items.map((x,i)=>category&&category!==x.category?'':'<article data-index="'+i+'">'+(x.photo?img(x.photo):'<div class="placeholder">No photo</div>')+'<div class="info"><small>'+esc(x.category)+' · '+esc(x.sku)+'</small><h3>'+esc(x.title)+'</h3><b>'+price(x)+'</b>'+(!x.available?'Hidden':'')+'</div><div class="actions"><button>'+(isPublic?'View details':'Edit')+'</button>'+(!isPublic?'<button data-delete="1">Delete</button>':'')+'</div></article>').join('')||'<p>No listings yet.</p>'
}
async function load(){
 const data=await request('list',{token:location.hash.slice(1)})
 items=data.items;shop=data.shop
 $('message').textContent=''
 $('brand').textContent=data.name
 if(!isPublic){
  $('count').textContent='Your products · '+items.length
  $('live').textContent=shop?.published?'Published':'Private draft'
  if(!$('faq').dataset.dirty)$('faq').value=shop?.faq||''
  $('publish').disabled=!shop?.published&&!items.some(x=>x.available)
  $('publish').textContent=shop?.published?'Unpublish':'Publish catalogue'
  $('open').hidden=$('copy').hidden=!shop?.published
  $('open').href='/catalogue#'+(shop?.token||'')
 }
 render()
}
async function run(fn){
 try{await fn()}catch(e){$( $('editor').open&&!isPublic?'problem':'message').textContent=e.message}
}
$('close').onclick=()=>$('editor').close()
$('cards').onclick=e=>run(async()=>{
 const x=items[e.target.closest('article')?.dataset.index]
 if(!x)return
 if(isPublic){
  $('design').innerHTML=[x.photo,x.second,x.third].filter(Boolean).map(img).join('')+'<h2>'+esc(x.title)+'</h2><strong>'+price(x)+'</strong><p>'+esc(x.details)+'</p><button id="copySku">Copy code · '+esc(x.sku)+'</button>'
  $('copySku').onclick=async()=>{try{await navigator.clipboard.writeText(x.sku);$('copySku').textContent='Copied'}catch{$('copySku').textContent=x.sku}}
  $('editor').showModal()
 }else if(e.target.dataset.delete){
  if(confirm('Delete '+x.sku+' and its photo?')){await request('remove',{sku:x.sku});await load()}
 }else edit(x)
})
function edit(x){
 const f=$('listing')
 angles=[];$('angles').innerHTML=[x?.second,x?.third].filter(Boolean).map(img).join('');generation++;f.reset();editing=!!x;removePhoto=false;jpeg=''
 $('save').disabled=false;$('problem').textContent=''
 $('heading').textContent=x?'Edit '+x.sku:'Add product'
 f.elements.sku.readOnly=editing
 if(x){
  for(const key of ['sku','title','category','price','details'])f.elements[key].value=x[key]??''
  f.elements.available.checked=!!x.available
 }
 $('image').hidden=$('removePhoto').hidden=!x?.photo
 if(x?.photo)$('image').src='/api/product/'+x.photo
 $('editor').showModal();$('editor').scrollTop=0
}
async function compress(file){
 if(file.size>10485760||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Use JPEG, PNG or WebP up to 10 MB.')
 const bitmap=await createImageBitmap(file)
 try{
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  for(const limit of [1152,900,720,540]){
   const scale=Math.min(1,limit/Math.max(bitmap.width,bitmap.height))
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale))
   ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
   const data=canvas.toDataURL('image/jpeg',.84).split(',')[1]
   if(data.length<=300000)return data
  }
  throw Error('Choose a smaller photo.')
 }finally{bitmap.close()}
}
if(!isPublic){
 $('add').onclick=()=>edit()
 $('file').onchange=()=>run(async()=>{
  const files=Array.from($('file').files)
  if(!files.length)return
  if(files.length>3){$('file').value='';throw Error('Choose at most three photos.')}
  const seq=++generation
  $('save').disabled=true;$('problem').textContent='Preparing photo…'
  const photos=[]
  try{for(const f of files)photos.push(await compress(f))}catch(e){
   if(seq===generation){$('save').disabled=false;$('file').value=''}
   throw e
  }
  if(seq!==generation)return
  jpeg=photos[0];angles=photos.slice(1);$('angles').innerHTML=angles.map(a=>'<img alt="Additional photo" src="data:image/jpeg;base64,'+a+'">').join('');removePhoto=false;$('image').src='data:image/jpeg;base64,'+jpeg
  $('image').hidden=$('removePhoto').hidden=false;$('save').disabled=false;$('problem').textContent=''
 })
 $('removePhoto').onclick=()=>{
  generation++;angles=[];$('angles').replaceChildren();jpeg='';removePhoto=true;$('image').hidden=$('removePhoto').hidden=true;$('file').value='';$('save').disabled=false;$('problem').textContent=''
 }
 $('listing').onsubmit=e=>{
  e.preventDefault()
  const d=Object.fromEntries(new FormData(e.target))
  run(async()=>{
   $('save').disabled=true
   try{
    await request('save',{...d,available:!!d.available,price:d.price?Number(d.price):null,edit:editing,jpeg,removePhoto,angles:jpeg?angles:undefined})
    $('editor').close();category='';await load();$('message').textContent='Product saved.'
   }finally{$('save').disabled=false}
  })
 }
 $('faq').oninput=()=>{$('faq').dataset.dirty='1'}
 $('questions').onsubmit=e=>{
  e.preventDefault()
  run(async()=>{await request('faq',{faq:$('faq').value});delete $('faq').dataset.dirty;await load();$('message').textContent='Answers saved.'})
 }
 $('publish').onclick=()=>run(async()=>{
  if($('faq').dataset.dirty)throw Error('Save your answers first.')
  if(!confirm(shop?.published?'Disable this public link?':'Share these available products, prices and photos with anyone who has the link?'))return
  await request('publish',{enabled:!shop?.published});await load()
 })
 $('copy').onclick=()=>run(async()=>{await navigator.clipboard.writeText($('open').href);$('message').textContent='Link copied.'})
 $('resetChat').onclick=()=>{history=[];$('sample').replaceChildren();$('query').value=''}
 document.querySelectorAll('[data-ask]').forEach(b=>b.onclick=()=>{$('query').value=b.dataset.ask;$('test').requestSubmit()})
 $('test').onsubmit=e=>{
  e.preventDefault()
  run(async()=>{
   const text=$('query').value.trim()
   const r=await request('preview',{text,history})
   history=[...history,{role:'user',content:text},{role:'assistant',content:r.reply}].slice(-12)
   $('sample').insertAdjacentHTML('beforeend','<div class="buyer">'+esc(text)+'</div>'+(r.photo?img(r.photo):'')+'<p>'+esc(r.reply)+'</p>')
   $('sample').scrollTop=$('sample').scrollHeight
  })
 }
}else window.onhashchange=()=>location.reload()
run(load)
