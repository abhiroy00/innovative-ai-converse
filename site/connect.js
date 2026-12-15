const button=document.querySelector('#connect'), info=document.querySelector('#status')
let active=false,code,phone,waba,setup,timer
async function post(path,data={}){
 const r=await fetch('/api/portal/link/'+path,{method:'POST',headers:{'X-Local':'1','Content-Type':'application/json'},body:JSON.stringify(data)})
 const body=await r.json()
 if(!r.ok)throw Error(body.error||'Connection unavailable.')
 return body
}
function fail(error){
 active=false
 clearTimeout(timer)
 info.textContent=error.message+' Return to the portal to try again.'
}
async function finish(){
 if(!active||!code||!phone||!waba)return
 active=false
 clearTimeout(timer)
 info.textContent='Verifying your number…'
 try{
  await post('finish',{nonce:setup.nonce,code,phone,waba})
  location.replace('/portal')
 }catch(e){fail(e)}
}
window.addEventListener('message',e=>{
 if(!active||!['https://www.facebook.com','https://web.facebook.com'].includes(e.origin))return
 let msg
 try{msg=typeof e.data==='string'?JSON.parse(e.data):e.data}catch{return}
 if(msg?.type!=='WA_EMBEDDED_SIGNUP')return
 if(['CANCEL','ERROR'].includes(msg.event))return fail(Error('Meta setup stopped.'))
 if(!['FINISH','FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING'].includes(msg.event))return
 phone=msg.data?.phone_number_id
 waba=msg.data?.waba_id
 finish()
})
post('start').then(config=>{
 setup=config
 const sdk=document.createElement('script')
 sdk.src='https://connect.facebook.net/en_US/sdk.js'
 sdk.onerror=()=>fail(Error('Could not load Meta.'))
 sdk.onload=()=>{
  FB.init({appId:setup.app,version:setup.version,autoLogAppEvents:false,xfbml:false,cookie:false})
  info.textContent='Choose your eligible WhatsApp Business app number. Auto-replies stay off until you turn them on.'
  button.disabled=false
 }
 document.head.append(sdk)
}).catch(fail)
button.onclick=()=>{
 button.disabled=true
 active=true
 info.textContent='Complete setup in the Meta window.'
 timer=setTimeout(()=>fail(Error('Setup timed out.')),540000)
 FB.login(result=>{
  code=result.authResponse?.code
  if(!code)return fail(Error('Authorization cancelled.'))
  finish()
 },{config_id:setup.config,response_type:'code',override_default_response_type:true,extras:{setup:{},featureType:'whatsapp_business_app_onboarding',sessionInfoVersion:'3'}})
}
