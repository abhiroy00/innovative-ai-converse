import fs from 'node:fs'
fs.mkdirSync('dist',{recursive:true})
for(const name of ['index.html','style.css','app.js','lookup.js','search.js','knowledge.json','_headers','_redirects']){
 fs.copyFileSync('site/'+name,'dist/'+name)
}
fs.writeFileSync('dist/404.html','<a href="/">Return to Innovative AI</a>')
