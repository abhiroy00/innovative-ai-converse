// Local preview only. No production keys, services or customer data.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,existsSync} from 'node:fs'
import {onRequest} from './functions/api/[[path]].js'
import {hash} from './cloud/common.js'
import {receive,gap,sales} from './cloud/sales.js'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('cloud/schema.sql','utf8'))
const DB={prepare(q){const s=db.prepare(q);return {bind(...a){return {first:()=>s.get(...a),run:()=>s.run(...a),all:()=>({results:s.all(...a)})}}}},batch(xs){db.exec('BEGIN');try{const res=xs.map(x=>x.run());db.exec('COMMIT');return res}catch(e){db.exec('ROLLBACK');throw e}}}
const now=Date.now(),env={DB,LOCAL_PREVIEW:true},client={id:'sandbox',name:'Studio preview',active:true}
db.prepare("INSERT INTO accounts(id,email,name,hash,created,plan,enabled,renew) VALUES('sandbox','demo@example.test','Studio preview','unused',?,'Growth',1,?)").run(now,now+86400000)
const cookie=crypto.randomUUID()
db.prepare("INSERT INTO sessions VALUES(?,'sandbox',?)").run(await hash(cookie),now+86400000)
const sample=['Restaurant website ka quote bhej do. Budget 40k hai.', 'Demo tomorrow afternoon?', 'How much does delivery cost?', 'Can I speak to a human?', 'Payment link please', 'EMI available hai?', 'Please stop messaging me.']
for(const [i,text] of sample.entries()){
 const thread='qr_'+await hash('example'+i),at=now-i*1500000
 await receive(DB,client.id,thread,text,at)
 db.prepare('INSERT INTO messages VALUES(?,?,?,?,?,?,?,?,?)').run('msg'+i,client.id,thread,at,'preview',text,'','paused',0)
 if(i===5)await gap(DB,client.id,text,'I do not know')
}
await sales(env,client,{action:'catalog',items:[{sku:'WEB',title:'Website design',price:2000000,stock:5,keywords:'website design ecommerce restaurant'}]})
const port=Number(process.env.PORT||3077),origin='http://127.0.0.1:'+port
createServer(async(req,res)=>{
 try{
  if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(403).end();return}
  const path=new URL(req.url,origin).pathname
  if(path.startsWith('/api/')){
   if(path.startsWith('/api/product/')){
    const result=await onRequest({env,request:new Request(origin+path,{headers:{cookie:'__Host-client='+cookie}})})
    res.writeHead(result.status,Object.fromEntries(result.headers)).end(Buffer.from(await result.arrayBuffer()));return
   }
   if(!['/api/portal/shop','/api/catalogue','/api/team','/api/portal/team','/api/portal/security','/api/portal/health','/api/portal/devices','/api/portal/groups','/api/quotation','/api/portal/me','/api/portal/knowledge','/api/portal/sales','/api/portal/preview','/api/portal/qr'].includes(path)){res.writeHead(403).end('{"error":"Preview only"}');return}
   let body=''
   for await(const chunk of req){body+=chunk;if(body.length>1450000)throw Error()}
   const result=await onRequest({env,request:new Request(origin+path,{method:'POST',headers:{'user-agent':req.headers['user-agent']||'',origin:req.headers.origin||'',cookie:path==='/api/team'?(req.headers.cookie||''):'__Host-client='+cookie,'X-Local':req.headers['x-local']||''},body})})
   res.writeHead(result.status,Object.fromEntries(result.headers)).end(await result.text());return
  }
  const name=path==='/'?'sales.html':path.slice(1)+(path.includes('.')?'':'.html')
  if(!/^[\w.-]+\.(css|html|m?js|svg)$/.test(name)||!existsSync('dist/'+name)){res.writeHead(404).end();return}
  const mime={css:'text/css',js:'text/javascript',mjs:'text/javascript',html:'text/html',svg:'image/svg+xml'}
  res.writeHead(200,{'Content-Type':mime[name.split('.').pop()]+'; charset=utf-8','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; img-src 'self' data:"}).end(readFileSync('dist/'+name))
 }catch{res.writeHead(500).end('{"error":"Preview unavailable"}')}
}).listen(port,'127.0.0.1',()=>console.log(origin+'/sales'))
