import fs from 'node:fs'
fs.mkdirSync('dist',{recursive:true})
for(const name of ['index.html','logo.svg','dashboard.html','desk.js','desk.css','library.json','style.css','app.js','lookup.js','search.js','knowledge.json','_headers','_redirects']){
 fs.copyFileSync('site/'+name,'dist/'+name)
}
fs.writeFileSync('dist/404.html','<a href="/">Return to Innovative AI</a>')
