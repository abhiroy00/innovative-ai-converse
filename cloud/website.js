import {allow} from './answer.js'
function check(ok,message){
 if(!ok)throw Object.assign(Error(message),{public:true})
}
export function publicPage(raw){
 check(typeof raw==='string'&&raw.length<=1024,'Enter a public HTTPS page.')
 let url
 try{url=new URL(raw)}catch{check(false,'Enter a valid HTTPS address.')}
 check(url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&!url.search&&!url.hash&&/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$/.test(url.hostname)&&!/\.(local|internal|localhost|test|invalid|arpa|onion|lan|home|corp|example)$/.test(url.hostname),'Use a public HTTPS URL without a port, login, query or fragment.')
 return url
}
function globalIP(s){
 const [a,b,c]=s.split('.').map(Number)
 return /^\d+\.\d+\.\d+\.\d+$/.test(s)&&a>0&&a<224&&![10,127].includes(a)&&!(a===100&&b>=64&&b<=127)&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&!(a===192&&[0,88,168].includes(b))&&!(a===198&&[18,19,51].includes(b))&&!(a===203&&b===0&&c===113)
}
export async function website(env,client,d){
 const url=publicPage(d.url)
 check(client.active&&d.confirm===true,'Confirm permission to import this website.')
 check(await allow(env.DB,'website:'+client.id,5,60000),'Wait a minute before importing more pages.')
 const signal=AbortSignal.timeout(11000)
 try{
  const dns=await fetch('https://cloudflare-dns.com/dns-query?name='+url.hostname+'&type=A',{headers:{accept:'application/dns-json'},signal,redirect:'error'})
  const addresses=(await dns.json()).Answer?.filter(r=>r.type===1)||[]
  check(addresses.length&&addresses.every(r=>globalIP(r.data)),'Could not verify a public website address.')
  const res=await fetch(url.href,{signal,redirect:'manual',headers:{accept:'text/html'}})
  check(res.status===200&&/^text\/html\b/i.test(res.headers.get('content-type')||''),'Open the page first and paste the final public HTML address. Redirects are skipped.')
  check(res.body&&Number(res.headers.get('content-length'))<=1200000,'Choose a page under 1.2 MB.')
  let size=0
  const chunks=[],reader=res.body.getReader()
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   size+=value.length
   if(size>1200000){await reader.cancel();throw Error('Too large')}
   chunks.push(value)
  }
  const stream=new Blob(chunks,{type:'text/html'})
  const lines=new Set()
  let skip=0,line='',depth=0
  const parser=new HTMLRewriter()
  const ignore={element(e){skip++;e.onEndTag(()=>skip--)}}
  for(const tag of ['script','style','noscript','form','footer','nav','iframe','template','svg'])parser.on(tag,ignore)
  const block={element(e){
   if(skip)return
   depth++
   e.onEndTag(()=>{
    if(--depth===0){
     const v=line.replace(/\s+/g,' ').trim()
     if(v.length>2&&v.length<=800&&lines.size<500)lines.add(v.replaceAll('|','–'))
     line=''
    }
   })
  }}
  for(const tag of ['h1','h2','h3','p','li','tr','dt','dd','address'])parser.on(tag,block)
  parser.onDocument({text(t){if(!skip&&depth&&line.length<1000)line+=t.text}})
  await parser.transform(new Response(stream)).arrayBuffer()
  const text=[...lines].join('\n')
  check(text.length>0,'No readable text. Import a saved HTML file or paste the text.')
  return {text:text.slice(0,12000),truncated:text.length>12000||lines.size===500}
 }catch(e){if(e.public)throw e;check(false,'Could not import the page. Try a smaller saved HTML file.')}
}
