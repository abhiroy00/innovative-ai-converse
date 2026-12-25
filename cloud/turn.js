// Derive short-lived hints from this thread only. Never write inferred facts to a buyer profile.
const clean=s=>s.toLowerCase().trim().replace(/[.!?,।…]+$/u,'').trim()
const commercial=/\b(price|pricing|cost|fees?|charges?|kitn[aei]|rate|delivery|shipping|timings?|hours|refund|warranty|duration|timeline|kab|discount|daam|paisa|karcha|kharcha)\b|कीमत|कितन|डिलीवरी|समय/i
const negative=/\b(no|nope|nahi|nhi|nahin|mat|instead|actually|galat)\b|नहीं|गलत/i

export function turn(text,history){
 const input=clean(text),last=history.at(-1)?.content||''
 const users=history.filter(x=>x.role==='user').slice(-3).reverse().map(x=>x.content)
 const hindi=/[\u0900-\u097f]/.test(input)
 const hi=hindi||/\b(yaar|bhai|hai|chahiye|nahi|nhi|batao|kitna|kya|haan|han|hn|ji|kro|ka|ki|ke|aur|aap|theek|shukriya)\b/i.test(input+' '+(users[0]||''))
 const yes=/^(ha+|haa+n|han|hn|ji|yes|yep|yeah|हाँ|हां)( ji)?$/.test(input)
 const no=/^(no|nope|nahi|nhi|nahin|नहीं)( ji)?$/.test(input)
 const complaint=/\b(same (answer|reply|ans)|baar baar|bar bar|repeat kar|pehle (hi )?bata|already (said|told|answered)|you keep repeating)\b|बार बार/.test(input)
 const questionStreak=history.filter(x=>x.role==='assistant').slice(-2).filter(x=>x.content.includes('?')).length===2
 const follow=commercial.test(input)&&input.split(/\s+/).length<=7&&!negative.test(input)&&!input.split(/\s+/).some(w=>!commercial.test(w)&&!['aur','and','what','about','the','is','its','how','much','ka','ki','ke','hai','hoga','hogi','batao','bhi','kya','iska','uska','please','kya','h','और','क्या','है','इसकी'].includes(w))
 let quick=''
 if(/^(thanks?( you)?|thank you|thanks a lot|thx|ty|shukriya|धन्यवाद)( bhai| ji| sir)?$/.test(input))
  quick=hindi?'खुशी हुई मदद करके 😊':hi?'Koi baat nahi 😊':'You’re welcome!'
 if(/^(good night|gn|bye|bye bye|goodbye|ok bye|चलो बाय)$/.test(input))
  quick=/night|^gn$/.test(input)?'Good night 🌙':hi?'Theek hai, phir milte hain 👋':'Take care 👋'
 if(/^(ok|okay|theek hai|thik hai|ठीक है|👍)$/.test(input)&&!last.includes('?'))quick='👍'
 if(quick&&clean(last)===clean(quick))quick=quick==='👍'?(hi?'Theek hai':'Okay'):'👍'
 const hints=[]
 if(complaint)hints.push('They are frustrated with repetition. Briefly acknowledge the missed point and address their last unresolved request. Do not ask them to repeat it.')
 if(yes||no)hints.push('This is a '+(yes?'yes':'no')+' to the immediately preceding message. Resolve that offer now. If it contained multiple choices, ask only which option. Never treat this as payment or booking approval.')
 if(negative.test(input)&&!no)hints.push('Check for a correction. Replace the old requirement with the new one in this reply. Do not pitch a rejected option.')
 if(questionStreak)hints.push('You already asked two questions. Provide a useful answer or summarize what is known, without another question unless essential.')
 if(follow)hints.push('This may be a follow-up. Use the latest relevant item from the conversation unless a new item is named. Never mix prices between items.')
 if(hindi)hints.push('Answer in Hindi using Devanagari.')
 return {quick,hints:hints.join(' '),users,follow,complaint,questionStreak,hi,hindi}
}
function quantities(value){
 const text=value.toLowerCase().replace(/(\d),(?=\d)/g,'$1')
 const found=[]
 const rx=/(₹|\brs\.?|\binr|\$)\s*(\d+(?:\.\d+)?)(?:\s*(k|lakh|crore)\b)?|(\d+(?:\.\d+)?)\s*(%|rupees?\b|inr\b|rs\b|days?\b|hours?\b|weeks?\b|din\b|hafte\b|घंटे|दिन|रुपये)/gu
 for(const [,currency,amount,scale,count,unit] of text.matchAll(rx)){
  const n=Number(amount||count)*({k:1000,lakh:100000,crore:10000000}[scale]||1)
  const kind=currency==='$'?'usd':unit==='%'?'percent':/^(day|din|दिन)/.test(unit)?'day':/^(hour|घंटे)/.test(unit)?'hour':/^(week|hafte)/.test(unit)?'week':'inr'
  found.push(kind+':'+n)
 }
 return found
}
export function ungrounded(answer,approved){
 const allowed=new Set(quantities(approved))
 return quantities(answer).some(q=>!allowed.has(q))
}
