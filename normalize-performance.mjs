/* Normalize a reviewed manufacturer table to PumpPicker SI schema.
   Usage: node normalize-performance.mjs metadata.json table.csv output.json
   CSV headers: configuration,q,h,npsh,shaft,eff (blank optional cells remain unknown).
   Metadata: {units:{q:"gpm",h:"ft",npsh:"ft",shaft:"hp",eff:"percent"}, configurations:{...}}.
   Each configuration holds source-backed identity, provenance and optional specs in SI.
   This does not download sources or license data. */
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),E=require('./engine');
const [metaFile,table,out]=process.argv.slice(2);
if(!out)throw Error('Usage: node normalize-performance.mjs metadata.json table.csv output.json');
const meta=JSON.parse(fs.readFileSync(metaFile,'utf8'));
const factors={q:{'m3/h':1,'l/min':.06,gpm:E.GPM_M3H},h:{m:1,ft:E.FT_M},npsh:{m:1,ft:E.FT_M},shaft:{kW:1,hp:.745699872},eff:{fraction:1,percent:.01}};
for(const [k,opts] of Object.entries(factors))if(!(meta.units?.[k] in opts))throw Error('Explicit supported '+k+' unit required.');
const rows=E.parseCSV(fs.readFileSync(table,'utf8')),header=rows.shift();
const needed=['configuration','q','h','npsh','shaft','eff'];
if(header.length!==needed.length||needed.some(k=>!header.includes(k)))throw Error('Use exact CSV headers: '+needed.join(','));
const groups=new Map();
function value(raw,key,required=false){
 if(raw==null||!raw.trim()){if(required)throw Error('Missing '+key);return null;}
 if(!/^[-+]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?$/.test(raw.trim()))throw Error('Invalid numeric '+key+': '+raw);
 const v=Number(raw)*factors[key][meta.units[key]];
 if(!Number.isFinite(v))throw Error('Non-finite '+key);return v;
}
for(const row of rows){
 if(row.length!==header.length)throw Error('CSV width differs from header.');
 const r=Object.fromEntries(header.map((h,i)=>[h,row[i]])),id=r.configuration.trim(),p=meta.configurations?.[id];
 if(!p)throw Error('No reviewed exact configuration metadata for '+id);
 if(!groups.has(id))groups.set(id,{...p,kind:'curve',curve:[]});
 const v={q:value(r.q,'q',true),h:value(r.h,'h',true)};
 for(const [k,outK] of [['npsh','npsh'],['shaft','shaftKw'],['eff','eff']]){const n=value(r[k],k);if(n!=null)v[outK]=n;}
 groups.get(id).curve.push(v);
}
const pumps=[...groups.values()].map(p=>E.validateCatalog({...p,curve:p.curve.sort((a,b)=>a.q-b.q)}));
if(!pumps.length)throw Error('No data rows.');
fs.writeFileSync(out,JSON.stringify({pumps},null,2)+'\n');console.log('Validated '+pumps.length+' configurations.');
