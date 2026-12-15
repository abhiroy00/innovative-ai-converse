import fs from 'node:fs'
const kb=JSON.parse(fs.readFileSync('site/knowledge.json','utf8'))
const categories={}
for(const p of kb.pages)categories[p.category]=(categories[p.category]||0)+1
const stats={categories,pages:kb.pages.length,chunks:kb.pages.reduce((n,p)=>n+p.chunks.length,0),updated:kb.updated,failed:kb.failed.length}
fs.writeFileSync('site/library.json',JSON.stringify({stats,items:kb.pages.map(({url,title,category})=>({url,title,category}))}))
