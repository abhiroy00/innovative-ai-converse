import fs from 'node:fs'
import {createHash} from 'node:crypto'
fs.mkdirSync('dist',{recursive:true})
for(const name of ['index.html','admin.html','admin.js','clients.js','portal.html','portal.js','portal.css','connect.js','logo.svg','dashboard.html','desk.js','desk.css','library.json','style.css','app.js','lookup.js','search.js','knowledge.json','_headers','_redirects']){
 fs.copyFileSync('site/'+name,'dist/'+name)
}
fs.writeFileSync('dist/404.html','<a href="/">Return to Innovative AI</a>')

fs.mkdirSync('dist/facts',{recursive:true})
for(const {title,url,chunks} of JSON.parse(fs.readFileSync('site/knowledge.json','utf8')).pages){
 const ref=createHash('sha256').update(url).digest('hex')
 fs.writeFileSync('dist/facts/'+ref+'.json',JSON.stringify({title,url,chunks}))
}
fs.writeFileSync('dist/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}))
