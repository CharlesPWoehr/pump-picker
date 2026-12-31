import fs from 'node:fs';const read=x=>fs.readFileSync(x,'utf8');
let html=read('template.html');for(const [tag,file] of [['STYLE','style.css'],['DOE','doe-data.js'],['CATALOG','catalog.js'],['ENGINE','engine.js'],['CASCADE','cascade.js'],['APP','app.js']])html=html.replace('/*'+tag+'*/',()=>read(file));fs.writeFileSync('index.html',html);console.log('Built standalone index.html');
