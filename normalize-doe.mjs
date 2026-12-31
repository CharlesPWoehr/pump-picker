import fs from 'node:fs';import engine from './engine.js';
const filename=process.argv[2];if(!filename){console.error('Usage: node normalize-doe.mjs General_Pumps.csv');process.exit(1)}
const {pumps,skipped}=engine.importDOE(fs.readFileSync(filename,'utf8'));
const fields=['manufacturer','model','basicModel','family','rpm','mode','configuration','bepQGpm','bepHFt','pei','bepEfficiency','impellerMm','stages','driver','controls','alternate'];
const records=pumps.map(p=>fields.map(k=>p[k]??null));
const content='// U.S. DOE CCMS General Pumps. Fields: '+fields.join(', ')+'\n// Public export supplied by project owner, downloaded 2026-12-31. No performance curves inferred.\nconst DOE_RECORDS = '+JSON.stringify(records).replace(/</g,'\\u003c')+';\nif(typeof module!=="undefined") module.exports={DOE_RECORDS};\n';
fs.writeFileSync('doe-data.js',content);
console.log(JSON.stringify({valid:pumps.length,skipped,brandLabels:new Set(pumps.map(p=>p.manufacturer)).size,reportedBEPEfficiency:pumps.filter(p=>p.bepEfficiency!=null).length,exactDistinct:new Set(records.map(r=>JSON.stringify(r))).size,bytes:Buffer.byteLength(content)},null,2));
