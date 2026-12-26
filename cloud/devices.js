import {hash} from './common.js'
export function device(ua){
 const os=/iPhone|iPod/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Macintosh/.test(ua)?'Mac':/Linux/.test(ua)?'Linux':'Unknown device'
 const browser=/Edg(?:A|iOS)?\//.test(ua)?'Edge':/Firefox|FxiOS/.test(ua)?'Firefox':/OPR\//.test(ua)?'Opera':/Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'Browser'
 return browser+' · '+os
}
export async function activity(db,sid,request){
 await db.prepare('INSERT INTO session_activity(token,device,seen) SELECT token,?,? FROM sessions WHERE token=? ON CONFLICT(token) DO UPDATE SET seen=excluded.seen WHERE session_activity.seen<excluded.seen-60000').bind(device(request.headers.get('User-Agent')||''),Date.now(),sid).run()
}
export async function devices(db,account,sid,d){
 const now=Date.now()
 const rows=(await db.prepare("SELECT s.token,s.expires,a.seen,a.device FROM sessions s LEFT JOIN session_activity a ON s.token=a.token WHERE s.account=? AND s.expires>? ORDER BY s.expires DESC").bind(account,now).all()).results
 const list=await Promise.all(rows.map(async r=>({ref:await hash('device/'+account+'/'+r.token),current:r.token===sid,device:r.device||'Existing browser',seen:r.seen,expires:r.expires,started:r.expires-28800000})))
 if(d.action==='revoke'){
  const i=list.findIndex(x=>x.ref===d.ref&&!x.current)
  if(i<0||d.confirm!==true)return null
  if(!await db.prepare('DELETE FROM sessions WHERE account=? AND token=? AND token<>? RETURNING account').bind(account,rows[i].token,sid).first())return null
  list.splice(i,1)
 }
 return {sessions:list}
}
