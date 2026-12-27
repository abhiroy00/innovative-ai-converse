import {signupReady,configured} from './assistant.js'

export function providerSetup(e){
 const missing=['META_APP_ID','META_CONFIG_ID','META_APP_SECRET','META_THREAD_KEY','META_VERIFY_TOKEN','META_GRAPH_VERSION','META_TOKEN_KEY'].filter(k=>!e[k])
 return {missing,signup:!!signupReady(e)}
}
export async function overview(e,account=null,ids=null){
 const scope=ids?JSON.stringify(ids):null
 const now=Date.now()
 const query=(s,...args)=>e.DB.prepare(s).bind(...args)
 const [host,config,activity]=await Promise.all([
  query('SELECT seen FROM qr_host WHERE id=1').first(),
  query(`SELECT a.id,a.phone IS NOT NULL AS assigned,b.running,coalesce(length(trim(b.persona)),0)>0 AS styled,q.state,q.expires,
   (r.slot IS NOT NULL OR EXISTS(SELECT 1 FROM qr_access z WHERE z.account=a.id)) AS restored,x.account IS NOT NULL AS embedded,x.phone=a.phone AS matched
   FROM accounts a LEFT JOIN assistants b ON b.account=a.id LEFT JOIN qr_links q ON q.account=a.id
   LEFT JOIN qr_restore r ON r.slot=q.slot LEFT JOIN connections x ON x.account=a.id
   WHERE a.id!='admin' AND (? IS NULL OR a.id=?) AND (? IS NULL OR a.id IN (SELECT value FROM json_each(?)))`,account,account,scope,scope).all(),
  query(`SELECT m.account,max(m.at) lastIn,max(CASE WHEN m.state='sent' AND coalesce(r.delivery,'')!='failed' THEN m.at END) lastSent,
    sum(CASE WHEN m.state IN ('failed','unknown') OR r.delivery='failed' THEN 1 ELSE 0 END) failures,
    sum(CASE WHEN m.state='pending' AND m.at<? THEN 1 ELSE 0 END) stalled,
    sum(CASE WHEN r.delivery IN ('delivered','read') THEN 1 ELSE 0 END) delivered
   FROM messages m LEFT JOIN receipts r ON r.mid=m.id WHERE m.at>=? AND (? IS NULL OR m.account=?) AND (? IS NULL OR m.account IN (SELECT value FROM json_each(?))) GROUP BY m.account`,now-180000,now-86400000,account,account,scope,scope).all()
 ])
 const map=new Map(config.results.map(x=>[x.id,x]))
 const events=new Map(activity.results.map(x=>[x.account,x]))
 return c=>{
  const x=map.get(c.id)||{},a=events.get(c.id)||{}
  const hostUp=!!host&&host.seen>now-35000
  const meta=!!x.assigned,qr=!!x.state&&!meta
  const linked=meta?(x.embedded?x.matched&&signupReady(e):configured(e)&&!!e.META_ACCESS_TOKEN):qr&&(x.restored||e.QR_TEST_MODE==='yes')&&hostUp&&x.state==='connected'
  const result={at:now,mode:meta?'Meta':qr?'WhatsApp Web':'Unlinked',host:qr?hostUp:null,linked:!!linked,requested:!!x.running,styled:!!x.styled,lastIn:a.lastIn||null,lastSent:a.lastSent||null,failures:a.failures||0,stalled:a.stalled||0,delivered:a.delivered||0}
  function status(title,action,section,alert=true){return {...result,title,action,section,alert}}
  if(!c.active)return status('Plan inactive','Check access dates and billing.','subscription')
  if(c.used>=c.limit)return status('Reply limit reached','Review monthly usage.','subscription')
  if(qr&&!x.restored&&e.QR_TEST_MODE!=='yes')return status('Link unavailable','Use the official Meta connection.','linkCard')
  if(qr&&!hostUp)return status('Host offline','Ask your provider to check the connector.','linkCard')
  if(qr&&(x.state==='relink'||x.expires&&x.expires<now))return status('Reconnect WhatsApp','Link the same number again. Then enable replies.','linkCard')
  if(!linked)return status(meta?'Meta setup incomplete':qr?'Connecting':'Link WhatsApp',meta?'Ask the administrator to check Meta credentials.':qr?'Check pairing status.':'Choose a connection method.','linkCard')
  if(!x.running)return status('Replies paused',x.styled?'Test a reply, then enable automation.':'Write and test your instructions.',x.styled?'activate':'styleCard',false)
  if(result.stalled||result.failures)return status('Check delivery','Review pending or failed replies from the last 24 hours.','events')
  if(!result.lastSent)return status('Awaiting a test','Send a personal text from another phone and verify the reply.','events',false)
  if(meta&&!result.delivered)return status('Awaiting confirmation','Check delivery receipts before going live.','events',false)
  return status('Replies enabled','Review recent messaging activity.','events',false)
 }
}
