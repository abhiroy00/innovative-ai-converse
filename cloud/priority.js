import {insights} from './insights.js'
import {compose} from './assistant.js'
import {mask} from './common.js'
import {intent,sql,rows,requireSales} from './sales.js'
const day=86400000,half=1800000,ist=19800000
export function options(slots,now){
 const used=new Set(slots.map(s=>s.start)),free=[]
 const base=Math.floor((now+ist)/day)*day-ist
 for(let i=0;i<14&&free.length<6;i++){
  const start=base+i*day
  if(new Date(start+ist).getUTCDay()===0)continue
  for(const hour of [10,15]){
   for(let step=0;step<6;step++){
    const at=start+(hour*2+step)*half
    if(at>=now+3600000&&!used.has(at)){free.push(at);break}
   }
  }
 }
 return free
}
export async function handoffs(db,id){
 return sql(db,"SELECT count(*) AS waiting,max(last_in) AS latest FROM sales_contacts WHERE account=? AND paused=1 AND optout=0 AND reason='Human requested'",id).first()
}
function suggestion(c,f){
 const hi=/\b(hai|kya|kitna|kaise|mujhe|chahiye|karna|bhai|aap|batao|bataiye|kitne|kab)\b/i.test(c.latest)
 const project=f.project||''
 if(c.reason==='Meeting')return hi?'Aapko demo ke liye kaunsa din aur time suit karega?':'What day and time would suit you for a quick call?'
 if(c.reason==='Payment')return hi?'Aap kis quotation ke liye payment karna chahte hain?':'Which quotation are you looking to pay for?'
 if(!project)return hi?'Aap kis kaam ke liye help chahte hain?':'What would you like help with?'
 if(!f.budget)return hi?project+' ke liye aapka approximate budget kya hai?':'Do you have a budget range in mind for the '+project+'?'
 if(!f.deadline)return hi?project+' kab tak ready chahiye?':'When would you like the '+project+' ready?'
 return hi?project+' mein sabse important feature aapke liye kya hai?':'Which feature matters most for the '+project+'?'
}
export async function priorities(db,id,now){
 const q=(s,...a)=>sql(db,s,id,...a)
 const [buyers,messages,slots,stages]=await Promise.all([
  rows(q("SELECT thread,latest,stage,reason,last_in,follow,memory,revision,paused FROM sales_contacts WHERE account=? AND optout=0 AND ((paused=1 AND reason='Human requested') OR (paused=0 AND stage NOT IN ('Won','Lost'))) AND thread<>coalesce((SELECT owner FROM sales_tools WHERE account=?),'') ORDER BY paused DESC,updated DESC LIMIT 300",id)),
  rows(q('SELECT thread,question FROM messages WHERE account=? AND at>? ORDER BY at DESC LIMIT 1500',now-30*day)),
  rows(q('SELECT thread,start FROM sales_slots WHERE account=? AND start>?',now)),
  rows(q("SELECT stage,count(*) n FROM sales_contacts WHERE account=? AND thread<>coalesce((SELECT owner FROM sales_tools WHERE account=?),'') GROUP BY stage",id))
 ])
 const history=new Map()
 for(const m of messages){
  if(!history.has(m.thread))history.set(m.thread,[])
  const a=history.get(m.thread)
  if(a.length<15)a.push(m)
 }
 const ranked=buyers.map(c=>{
  if(c.paused)return {...c,score:0}
  const info=insights(c,history.get(c.thread))
  const due=!!c.follow&&c.follow<=now
  const facts=[info.facts.project,info.facts.budget].filter(Boolean)
  const memory=[c.memory,...facts.filter(s=>!c.memory.toLowerCase().includes(s.toLowerCase()))].filter(Boolean).join(' · ')
  return {...c,...info,due,proposed:memory,draft:/no thanks|not interested|nahi chahiye|cancel|media needs manual review/i.test(c.latest)?'':suggestion(c,info.facts),appointment:slots.find(s=>s.thread===c.thread)?.start}
 }).sort((a,b)=>b.paused-a.paused||Number(!!b.due)-Number(!!a.due)||b.score-a.score||b.last_in-a.last_in)
 return {ranked,stages:Object.fromEntries(stages.map(s=>[s.stage,s.n])),slots:options(slots,now)}
}
export async function voiceDraft(env,c,d){
 const text=typeof d.text==='string'?mask(d.text.trim()):''
 requireSales(c.active&&d.confirm===true&&text&&text.length<=750,'Check the transcript first (1–750 characters).')
 requireSales(!['Opted out','Human requested'].includes(intent(text))&&!/\/owner\b/i.test(text),'Handle this message personally. Do not send an automated reply.')
 const record=await sql(env.DB,'SELECT a.faq,b.persona FROM accounts a LEFT JOIN assistants b ON b.account=a.id WHERE a.id=?',c.id).first()
 requireSales(record,'Workspace unavailable.')
 let buyerContext=''
 if(d.thread){
  const buyer=await sql(env.DB,"SELECT memory FROM sales_contacts WHERE account=? AND thread=? AND revision=? AND paused=0 AND optout=0 AND latest LIKE 'Voice draft: %'",c.id,d.thread,d.revision).first()
  requireSales(buyer,'Chat changed. Refresh and review it again.')
  buyerContext=buyer.memory
 }
 const result=await compose(env,{id:c.id,name:c.name,faq:record.faq||'',buyerContext},record.persona||'Reply briefly in the customer’s language.',text,true)
 return {draft:result.answer,ai:!!result.ai}
}
