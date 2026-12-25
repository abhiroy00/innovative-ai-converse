// Sales priority is an explainable queue order, never a probability.
export function insights(contact,history=[]){
 const closed=contact.optout||contact.paused||['Won','Lost'].includes(contact.stage)
 const lines=[contact.latest,...history.map(r=>r.question),contact.memory].filter(Boolean)
 const pick=regex=>lines.map(s=>s.match(regex)?.[0]).find(Boolean)||''
 const budget=pick(/(?:\bbudget\s*(?:(?:is|hai|of|around|upto|up to|ka)\s*)?[:=–-]?\s*(?:₹|rs\.?|inr)?\s*|₹\s*|\b(?:rs\.?|inr)\s*)\d[\d,.]{0,8}\s*(?:k|lakh?s?|lac|crore|hazaar|thousand)?(?![\d\w])/i).trim()
 const project=pick(/\b(?:e[- ]?commerce(?: website)?|online store|mobile app|android app|ios app|website|web design|chatbot|software|crm|automation|interior design|logo design|seo|restaurant site)\b|वेबसाइट/i)
 const deadline=pick(/\b(?:tomorrow|today|aaj|next week|next month|this week|(?:in |within )?\d{1,3}\s*(?:days?|weeks?|months?|din|hafte))\b|आज/i)
 const facts={project,budget,deadline}
 const signals=[]
 const add=(reason,points)=>signals.push({reason,points})
 if(!closed){
  const points={Payment:60,Quote:45,Meeting:40}[contact.reason]
  if(points)add(contact.reason,points)
  if(project)add('Project',15)
  if(budget)add('Budget',20)
  if(deadline)add('Timing',10)
  if(['Qualified','Proposal'].includes(contact.stage))add('Reviewed',10)
 }
 const score=Math.min(100,signals.reduce((n,s)=>n+s.points,0))
 const next=contact.optout?'Do not contact this buyer.':contact.paused?'Handle this chat personally in WhatsApp.':closed?'Deal closed. No follow-up suggested.':
 contact.reason==='Payment'?'Check the accepted quote and outstanding balance first.':
 contact.reason==='Meeting'?'Confirm a convenient time and reserve a slot.':
 !project?'Ask what the buyer needs before suggesting a service.':
 contact.reason==='Quote'?'Confirm scope and prepare a quote using your approved rates.':
 !budget?'Ask whether the buyer has a budget range in mind.':
 !deadline?'Check when the buyer needs the work completed.':'Review the scope and agree on a next step.'
 return {score,signals,next,facts,closed:!!closed}
}
