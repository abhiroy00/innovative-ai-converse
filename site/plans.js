const form=document.querySelector('#enquire')
const cards=[...document.querySelectorAll('article[data-plan]')]
const volume=document.querySelector('#volume')
const feedback=document.querySelector('#feedback')
const plan=form.elements.plan
for(const card of cards){
 const name=card.dataset.plan
 plan.add(new Option(name+' · '+card.querySelector('strong').textContent+' / month',name))
 card.querySelector('a').onclick=()=>{plan.value=name;feedback.textContent=''}
}
function recommend(){
 const choice=volume.value&&volume.validity.valid&&cards.find(c=>Number(c.dataset.limit)>=volume.valueAsNumber)
 cards.forEach(c=>c.classList.toggle('recommended',c===choice))
 document.querySelector('#match').textContent=choice?'Best fit: '+choice.dataset.plan:!volume.value||!volume.validity.valid?'Enter a whole number above zero.':'Above the Business limit. Contact us to discuss capacity.'
 if(choice)plan.value=choice.dataset.plan
}
volume.oninput=recommend
recommend()
form.onsubmit=async e=>{
 e.preventDefault()
 const button=form.querySelector('button')
 button.disabled=true
 feedback.textContent='Sending…'
 try{
  const response=await fetch('/api/enquiry',{method:'POST',headers:{'Content-Type':'application/json','X-Local':'1'},body:JSON.stringify({...Object.fromEntries(new FormData(form)),consent:form.elements.consent.checked})})
  const result=await response.json()
  if(!response.ok||!result.received){feedback.textContent=result.error||'Please retry.';return}
  feedback.textContent='Request received. Our team will follow up by email.'
  form.reset()
  recommend()
 }catch{feedback.textContent='Could not confirm your request. Please retry or use our contact link below.'}
 finally{button.disabled=false}
}
