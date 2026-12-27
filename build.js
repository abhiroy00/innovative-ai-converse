import fs from 'node:fs'
import {createHash} from 'node:crypto'
fs.mkdirSync('dist',{recursive:true})
for(const name of ['shop.html','catalogue.html','shop.js','shop.css','agency.html','agency.js','operations.html','support.html','recover.html','service.js','service.css','brand.js','start.html','start.js','start.css','sheet-sync.txt','team.html','team.js','quotation.html','quotation.css','quotation.js','sales.js','sales.html','sales.css','knowledge-editor.js','plans.js','plans.css','index.html','admin.html','admin.js','clients.js','portal.html','portal.js','portal.css','connect.js','logo.svg','dashboard.html','desk.js','desk.css','library.json','style.css','app.js','lookup.js','search.js','knowledge.json','_headers','_redirects']){
 fs.copyFileSync('site/'+name,'dist/'+name)
}
fs.writeFileSync('dist/404.html','<a href="/">Return to Innovative AI</a>')

fs.mkdirSync('dist/facts',{recursive:true})
for(const {title,url,chunks} of JSON.parse(fs.readFileSync('site/knowledge.json','utf8')).pages){
 const ref=createHash('sha256').update(url).digest('hex')
 fs.writeFileSync('dist/facts/'+ref+'.json',JSON.stringify({title,url,chunks}))
}
fs.writeFileSync('dist/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}))
import {plans,sessionLimits} from './cloud/common.js'
const cards=Object.entries(plans).map(([name,[price,limit]])=>
 `<article data-limit="${limit}" data-plan="${name}"><h3>${name}</h3><strong>₹${price.toLocaleString('en-IN')}</strong> / month
 <p>${limit.toLocaleString('en-IN')} replies per month</p><p>1 WhatsApp number · ${sessionLimits[name]} active browser session${sessionLimits[name]===1?"":"s"}</p>
 <a class="btn" href="#request">Request ${name} →</a></article>`)
fs.writeFileSync('dist/plans.html',fs.readFileSync('site/plans.html','utf8').replace('{{plans}}',cards.join('')))

for(const f of ['pdf.min.mjs','pdf.worker.min.mjs'])fs.copyFileSync('node_modules/pdfjs-dist/build/'+f,'dist/'+f)
fs.copyFileSync('node_modules/pdfjs-dist/LICENSE','dist/pdfjs-license.txt')
