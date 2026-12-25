const normalize=s=>s.toLowerCase().replace(/[^\p{L}\p{M}\d]+/gu,' ').trim()
const generic=/^(?:(?:hi|hello|hey|sure|ji|haan|namaste)[,! .]*)?(?:how (?:can|may) (?:i|we) (?:help|assist) you(?: today)?|could you share (?:some )?more details?(?: or ask for a team member)?|aapki kya madad kar sakta hoon|ji bataiye|aap bataiye)[?.! ]*$/i
export function review(text,history){
 const past=history.filter(m=>m.role==='assistant').map(m=>normalize(m.content)).filter(Boolean)
 const input=normalize(text)
 const repeatRequested=/\b(again|repeat|dobara|dubara|phir se|fir se)\b/.test(input)
 const similar=s=>{
  const a=new Set(s.split(' '))
  return past.some(p=>{
   if(p===s)return true
   const b=new Set(p.split(' '))
   if(Math.min(a.size,b.size)<7||s.match(/\d+/g)?.join()!==p.match(/\d+/g)?.join())return false
   return [...a].filter(w=>b.has(w)).length/Math.max(a.size,b.size)>=0.88
  })
 }
 const hi=/[\u0900-\u097f]|\b(hai|haan|ha|kya|kaise|kitna|kitne|mujhe|batao|btao|karna|bhai|yaar|aap|nahi|chahiye|karo|kro|ka|ki|ke|ji|kab|bhi|kuch|thik|theek)\b/i.test(text+' '+history.filter(m=>m.role==='user').at(-1)?.content)
 const greeting=/^(hi|hello|hey|namaste|hii+|good morning|good evening)$/.test(input)
 const reject=s=>!s||(!repeatRequested&&similar(normalize(s)))||(!greeting&&generic.test(normalize(s)))
 function fallback(fact){
  if(fact&&!generic.test(normalize(fact))){
   if(repeatRequested||!similar(normalize(fact)))return fact
   const lastUser=history.filter(m=>m.role==='user').at(-1)?.content||''
   if(input===normalize(lastUser))return fact
  }
  const options=[]
  const add=(en,h)=>options.push(hi?h:en)
  if(greeting)add('Hi!','Haan ji 👋')
  if(/^(ok|okay|thank you|thanks|theek hai|thik hai|done|achha|accha)$/.test(input))add('👍','👍')
  if(/\b(price|cost|pricing|rate|kitna|charges|budget|quote)\b/.test(input))add('I don’t have a confirmed price for that yet.','Iska exact rate abhi confirm nahi hai.')
  if(/\b(when|time|kab|delivery|deadline)\b/.test(input))add('I don’t have a confirmed time yet.','Abhi exact time confirm nahi hai.')
  if(/\b(error|issue|problem|nahi chal|not working)\b/.test(input))add('At which step does it stop working?','Kis step pe dikkat aa rahi hai?')
  if(/\b(website|site)\b/.test(input))add('What should visitors be able to do on the site?','Website par visitors kya kar paayenge?')
  if(/\b(app|application)\b/.test(input))add('What’s the main task people should be able to do in the app?','App mein users ka main kaam kya hoga?')
  add('I’m not sure about that. Type HUMAN to ask the team.','Is baare mein sure nahi hoon. Team se baat karne ke liye HUMAN likh sakte hain.')
  add('That needs confirmation from the team.','Ye team se confirm karna padega.')
  return options.find(s=>!similar(normalize(s)))||options[0]
 }
 return {reject,fallback,past}
}
