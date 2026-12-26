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

// Suggestions for the owner only. No automatic outreach or price changes.
export function reviewLead(c,now=Date.now()){
 if(c.optout||c.paused||c.stage==='Won')return null
 const text=c.latest||''
 const age=Math.floor((now-c.last_in)/86400000)
 if(/\b(stop|unsubscribe|not interested|do not contact|no thanks|nahi chahiye|mat bhej\w*|cancel)\b|नहीं चाहिए/i.test(text))return null
 if(/\b(complaint|frustrated|angry|refund|disappointed|terrible|unhappy|fraud|scam|bekaar|bakwas|pareshaan|pareshan|still waiting|no response)\b|शिकायत|परेशान/i.test(text))
  return {kind:'Needs a person',priority:1,next:'Check the latest chat. Take over before resolving a complaint or discussing a refund.'}
 if(c.stage==='Lost')return {kind:'Closed · lost',priority:5,next:'Review the reason internally. Only reopen on a fresh enquiry from the buyer.'}
 if(/\b(expensive|costly|meh[ae]?ng[ai]|mah[ae]?ng[ai]|discount|budget (kam|low)|too much|price high|rate kam|sasta|out of budget)\b|महंगा|महँगा|बजट कम/i.test(text))
  return {kind:'Price objection',priority:2,next:'Check the approved rate card. Offer a smaller scope only if available. Do not promise an unapproved discount.'}
 if(/\b(think about|let me think|baad me|baad mein|later|soch ke|soch kar|not now)\b|बाद में/i.test(text))
  return {kind:'Needs time',priority:4,next:'Respect the pause. Set an internal reminder only if the buyer agreed to a date.'}
 if(!c.follow&&age>=2&&['Qualified','Proposal'].includes(c.stage))
  return {kind:'Quiet for '+age+' days',priority:3,next:'Check the last proposal and permission for follow-up. Outside the service window use only an approved template.'}
 return null
}
