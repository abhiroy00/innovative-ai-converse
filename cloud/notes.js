const schema="CREATE TABLE IF NOT EXISTS client_notes(account TEXT PRIMARY KEY,body TEXT NOT NULL,version INTEGER NOT NULL)"
export async function notes(db,id){
 const get=()=>db.prepare('SELECT body,version FROM client_notes WHERE account=?').bind(id).first()
 try{return await get()||{body:'',version:0}}
 catch(err){
  if(!/no such table.*client_notes/i.test(String(err)))throw err
  await db.prepare(schema).bind().run()
  return await get()||{body:'',version:0}
 }
}
export async function saveNotes(db,id,body,version){
 await db.prepare(schema).bind().run()
 const q=version===0?
  'INSERT OR IGNORE INTO client_notes(account,body,version) VALUES(?,?,1) RETURNING version':
  'UPDATE client_notes SET body=?,version=version+1 WHERE account=? AND version=? RETURNING version'
 const result=await db.prepare(q).bind(...(version===0?[id,body]:[body,id,version])).first()
 if(result)await db.prepare('UPDATE assistants SET revision=revision+1 WHERE account=?').bind(id).run()
 return result
}
const stop=new Set('what where when how is are in the of and for my your can do i you tell me please a to hai kya ka ki ke kab ko par se hain batao mujhe aap apka aapka aur bhi है क्या का की के हैं और'.split(' '))
const aliases=['hours timing timings open opening close closing time samay khulte समय','price prices cost fees fee rate rates charges pricing kitna daam कीमत','address location pata kahan kaha पता','services service offer offerings','delivery shipping deliver','refund refunds']
const words=s=>new Set((s.toLowerCase().match(/[\p{L}\p{M}\d]+/gu)||[]).filter(w=>!stop.has(w)).map(w=>aliases.find(g=>g.split(' ').includes(w))||w))
export function retrieve(body,text,previous=[]){
 const query=words(text)
 const chunks=body.split(/\n+/).flatMap(line=>line.match(/.{1,480}(?:\s|$)|.{1,480}/gu)||[])
 const matches=chunks.map(line=>{
  const tokens=words(line.split('|')[0])
  const score=[...query].filter(w=>tokens.has(w)).length
  return {line,score}
 }).filter(x=>x.score).sort((a,b)=>b.score-a.score)
 // Prior turns may break a tie, but never outweigh a more specific current query.
 if(matches.length>1&&matches[0].score===matches[1].score){
  for(const message of previous){
   const terms=[...words(message)].filter(w=>!query.has(w))
   const related=matches.filter(x=>x.score===matches[0].score&&terms.some(w=>words(x.line.split('|')[0]).has(w)))
   if(related.length===1){
    return {context:related[0].line,direct:related[0].line.replace(/^[^|]+\|/,'').trim()}
   }
   if(related.length)break
  }
 }
 const best=matches[0]
 return {context:matches.slice(0,3).map(x=>x.line).join('\n'),direct:best&&best.score!==matches[1]?.score?best.line.replace(/^[^|]+\|/,'').trim():''}
}
