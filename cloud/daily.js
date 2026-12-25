const day=86400000,offset=19800000
export async function snapshot(db,now){
 const end=Math.floor((now+offset)/day)*day-offset
 await db.batch([
  db.prepare(`INSERT OR REPLACE INTO sales_daily(account,day,chats,sent,issues)
   SELECT account,CAST((at+19800000)/86400000 AS INTEGER)*86400000-19800000,
   count(distinct thread),sum(state='sent'),sum(state in ('unknown','failed'))
   FROM messages WHERE at>=? AND at<? GROUP BY account,2`).bind(end-7*day,end),
  db.prepare('DELETE FROM sales_daily WHERE day<?').bind(end-31*day)
 ])
}
export default {async scheduled(event,env){await snapshot(env.DB,event.scheduledTime)}}
