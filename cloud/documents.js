// Document metadata is frozen at issuance. Payment evidence stays in the collection ledger.
export function issue(db,account,quote,kind,now){
 const test=kind==='test'
 if(!test&&kind!=='proforma')throw Error('Unknown document type')
 const condition=test?
  "q.status='Paid' AND q.amount=q.paid AND EXISTS(SELECT 1 FROM sales_collections WHERE account=q.account AND quote=q.id AND total=q.amount)":
  "q.status='Approved' AND q.expires>? AND NOT EXISTS(SELECT 1 FROM sales_delivery WHERE quote=q.id AND decision='Declined')"
 const number=(test?'TEST-':'PF-')+crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase()
 return db.prepare(`INSERT INTO sales_documents(account,quote,kind,number,issued,seller,description,amount)
 SELECT q.account,q.id,?,?,?,coalesce(a.name,'Workspace'),q.description,q.amount FROM sales_quotes q
 LEFT JOIN accounts a ON a.id=q.account WHERE q.account=? AND q.id=? AND ${condition}
 ON CONFLICT(account,quote,kind) DO NOTHING`).bind(kind,number,now,account,quote,...(test?[]:[now]))
}
export async function register(db,account){
 const now=Date.now()
 const docs=await db.prepare(`SELECT d.number,d.issued,d.kind,d.seller,d.description,d.amount,d.quote,q.thread,q.expires,q.status,q.paid,x.decision
 FROM sales_documents d JOIN sales_quotes q ON q.account=d.account AND q.id=d.quote
 LEFT JOIN sales_delivery x ON x.quote=d.quote WHERE d.account=? ORDER BY d.issued DESC LIMIT 300`).bind(account).all()
 return {docs:docs.results.map(d=>({...d,valid:d.kind==='test'?d.status==='Paid'&&d.amount===d.paid:
 d.status!=='Void'&&d.status!=='Paid'&&d.expires>now&&d.decision!=='Declined'}))}
}
