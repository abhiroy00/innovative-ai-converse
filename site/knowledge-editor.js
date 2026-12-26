const knowledge=(()=>{
 const get=id=>document.getElementById(id)
 const box=get('kbBody'),file=get('kbFile'),feedback=get('kbFeedback'),save=get('kbSave')
 let original='',version=null,locked=false,started=false
 const dirty=()=>version!==null&&original!==box.value.trim()
 function update(){
  const disabled=locked||version===null
  get('importWebsite').disabled=box.disabled=file.disabled=get('kbTemplate').disabled=disabled
  get('kbClear').disabled=disabled||!box.value
  save.disabled=disabled||!dirty()
  save.textContent=dirty()&&!box.value.trim()?'Delete knowledge':'Save knowledge'
  get('kbCount').textContent=box.value.length.toLocaleString('en-IN')+' / 12,000'
  get('kbState').textContent=disabled?'Please wait…':dirty()?'Unsaved draft':original?'Saved':'Optional'
  controls()
 }
 async function init(){
  if(started)return
  started=true
  try{
   const result=await call('knowledge',{action:'read'})
   version=result.version
   box.value=original=result.body||''
   update()
  }catch{get('kbState').textContent='Unavailable';feedback.textContent='Could not load knowledge. Refresh before editing.'}
 }
 box.oninput=()=>{testedPrompt=null;feedback.textContent='';update()}
 get('kbClear').onclick=()=>{box.value='';box.oninput()}
 function append(text){
  const full=[box.value.trim(),text.trim()].filter(Boolean).join('\n\n')
  if(full.length>12000){feedback.textContent='Too much text. Paste a shorter section or clear your draft first.';return}
  box.value=full
  box.oninput()
  feedback.textContent='Draft updated. Review the text and test a question before saving.'
 }
 get('kbTemplate').onclick=()=>append('About us | \nServices | \nPrices | \nOpening hours | \nLocation | \nDelivery | \nReturns | \nContact | ')
 async function extract(f){
  if(f.size>5242880)throw Error('Choose a file under 5 MB.')
  if(/\.(txt|md)$/i.test(f.name))return new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
  if(/\.html?$/i.test(f.name)){
   const template=document.createElement('template')
   template.innerHTML=await f.text()
   template.content.querySelectorAll('script,style,link,form,iframe,template,noscript,svg,nav,footer,head,object,embed,[hidden],[aria-hidden="true"]').forEach(n=>n.remove())
   const items=template.content.querySelectorAll('h1,h2,h3,h4,p,li,dt,dd,tr,address')
   const lines=[...items].map(n=>n.textContent.replace(/\s+/g,' ').trim()).filter(Boolean)
   const draft=[...new Set(lines)].join('\n')
   if(draft.length>12000)throw Error('Page exceeds 12,000 characters. Paste only the relevant sections.')
   return draft
  }
  if(!/\.pdf$/i.test(f.name))throw Error('Choose a PDF, TXT, Markdown or saved HTML file.')
  const pdf=await import('/pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs'
  const task=pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,useWasm:false,disableFontFace:true})
  try{
   const doc=await task.promise
   if(doc.numPages>30)throw Error('Choose a PDF with at most 30 pages.')
   let text=''
   for(let n=1;n<=doc.numPages;n++){
    const page=await doc.getPage(n)
    const content=await page.getTextContent()
    text+=content.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('')+'\n'
    page.cleanup()
    if(text.length>12000)break
   }
   return text
  }finally{await task.destroy()}
 }
 async function read(f){
  if(!f||locked||version===null)return
  locked=true;update();feedback.textContent='Reading on this device…'
  try{
   const text=(await extract(f)).trim()
   if(!text||text.includes('\0'))throw Error('No readable text found. Paste the content or use a text-based PDF.')
   append(text)
  }catch(e){feedback.textContent=e.name==='Error'?e.message:'Could not read this file. Try a text-based PDF or UTF-8 text.'}
  finally{file.value='';locked=false;update()}
 }
 get('importWebsite').onclick=async()=>{
  const url=get('webURL').value.trim()
  if(!url||locked||!confirm('Import this public page into an unsaved draft? Confirm permission and review all text before saving.'))return
  locked=true;update();feedback.textContent='Reading public page…'
  try{
   const result=await call('website',{url,confirm:true})
   append(result.text)
   if(result.truncated)feedback.textContent+=' Only a partial page was returned.'
  }catch(e){feedback.textContent=e.message}
  finally{locked=false;update()}
 }
 file.onchange=()=>read(file.files[0])
 const zone=get('dropZone')
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')}
 zone.ondragleave=()=>zone.classList.remove('over')
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');read(e.dataTransfer.files[0])}
 save.onclick=async()=>{
  if(!dirty()||locked)return
  const body=box.value.trim()
  if(body.split('\n').some(line=>line.includes('|')&&!line.split('|').slice(1).join('|').trim())){feedback.textContent='Fill in or remove empty template lines before saving.';return}
  if((!body||current.assistant.requested)&&!confirm(body?'Use this updated information for new customer replies?':'Delete all saved business knowledge?'))return
  locked=true;update()
  try{
   const result=await call('knowledge',{action:'save',version,body})
   version=result.version
   box.value=original=body
   feedback.textContent=body?'Saved for new replies.':'Saved knowledge removed.'
  }catch(e){feedback.textContent=e.message}
  finally{locked=false;update()}
 }
 const warn=e=>{if(dirty()){e.preventDefault();e.returnValue=true}}
 window.addEventListener('beforeunload',warn)
 return {init,dirty,logout:()=>window.removeEventListener('beforeunload',warn),saved:()=>!!original&&!dirty(),draft:()=>version===null?undefined:box.value.trim()}
})()
