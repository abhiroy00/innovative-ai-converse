const form=document.querySelector('form'),button=form.querySelector('button'),get=id=>document.getElementById(id)
window.addEventListener('hashchange',()=>location.reload())
const token=new URLSearchParams(location.hash.slice(1)).get('invite')
const ref=new URLSearchParams(location.search).get('ref')||''
if(token){
 document.body.className='claim'
 get('step').textContent='02 / ACTIVATE STARTER'
 get('heading').textContent='Set your password'
 get('hint').textContent='Enter the email that received your invitation. Your free trial lasts 7 days. No automatic renewal.'
 get('company').hidden=true;form.elements.name.disabled=true
 get('secret').hidden=false;form.elements.password.disabled=false;form.elements.password.required=true
 button.textContent='Activate free trial →'
}
form.onsubmit=async event=>{
 event.preventDefault()
 button.disabled=true
 const status=get('status')
 status.textContent='Please wait…'
 try{
  const response=await fetch('/api/signup',{method:'POST',headers:{'Content-Type':'application/json','X-Local':'1'},body:JSON.stringify({...Object.fromEntries(new FormData(form)),consent:true,action:token?'claim':'request',token,ref})})
  const result=await response.json()
  if(!response.ok)throw Error(result.error||'Please try again.')
  form.reset()
  history.replaceState(null,'','/start')
  const title=get('heading'),link=document.createElement('a')
  title.textContent=token?'Your trial is active':'Request received'
  status.textContent=token?'Sign in with your email and new password to add knowledge and test your first reply.':'New requests are reviewed before activation. Already registered? Use client login.'
  link.href='/portal';link.textContent='Continue to client login →'
  form.replaceChildren(title,status,link)
 }catch(err){status.textContent=err.message;button.disabled=false}
}
button.disabled=false
