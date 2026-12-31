/* Presentation helpers: describe existing rank results without altering the ranking engine. */
const pFinite = x => typeof x==='number' && Number.isFinite(x);
function rankReason(candidates,index,priority){
 const r=candidates[index];if(!r)return '';
 if(index!==0)return 'Ranked #'+(index+1)+' of '+candidates.length+' eligible curve configurations; selected for comparison, not the highest-ranked option.';
 const tier=r.status==='checked'?'candidates passing the entered checks':'conditional candidates';
 let peers=candidates.filter(x=>x.status===r.status);
 const lead='Ranked #1 of '+candidates.length+' eligible curve configuration'+(candidates.length===1?'':'s')+'. ';
 if(peers.length===1)return lead+(candidates.length===1?'Only eligible curve configuration.':'Only candidate in the highest available assessment tier.');
 const criteria=priority==='head'?[['excess',1,'least excess head'],['annual',1,'lowest modeled electricity cost']]:priority==='suction'?[['nMargin',-1,'largest known NPSH margin'],['annual',1,'lowest modeled electricity cost'],['excess',1,'least excess head']]:priority==='ownership'?[['lifecycle',1,'lowest documented ownership estimate'],['annual',1,'lowest modeled electricity cost'],['excess',1,'least excess head']]:[['annual',1,'lowest modeled electricity cost'],['excess',1,'least excess head'],['distance',1,'closest reported BEP flow']];
 let ties=peers,reason='',fallback=false;
 for(let i=0;i<criteria.length;i++){
  const [key,dir,label]=criteria[i],value=x=>pFinite(x[key])?dir*x[key]:Infinity;
  const top=value(r);
  if(!pFinite(top)){if(i===0)fallback=true;continue}
  // Mirror the engine's exact sort: finite numbers precede unknowns; ties advance.
  if(ties.some(x=>value(x)<top))break;
  const remaining=ties.filter(x=>value(x)===top);
  if(remaining.length<ties.length){reason=label+(remaining.length>1?' (ties possible)':'');break}
  ties=remaining;
 }
 const missing=fallback?'Preferred metric unavailable; ':'';
 return lead+missing+(reason?reason[0].toUpperCase()+reason.slice(1)+' among '+tier+'.':'Available ranking metrics are tied or incomplete within its assessment tier.');
}
function predictedOperatingPoint(result,s){
 if(s.mode!=='pipe'||!Array.isArray(result.roots)||result.roots.length!==1||!result.roots[0].stable)return null;
 const q=result.roots[0].q,h=s.head(q);
 return pFinite(q)&&q>=0&&pFinite(h)?{q,h}:null;
}
function bepProximity(p,q){
 if(p.kind!=='curve'||!pFinite(p.bepQ)||p.bepQ<=0||!pFinite(q)||q<0||!p.source||!Array.isArray(p.curve)||!p.curve.length||p.bepQ<p.curve[0].q||p.bepQ>p.curve.at(-1).q)return null;
 return {flow:p.bepQ,percent:100*q/p.bepQ};
}
function conciseOperatingNotes(notes){
 return notes.map(n=>n.startsWith('A control valve or vendor-approved')?'Flow control or a vendor-approved speed/trim change is needed to hold design flow. Energy estimate uses pump head.':n.startsWith('Estimated unthrottled operating point:')?n+' See performance graph.':n.startsWith('Screening uses added 0.4 m')?'Plot-reading allowances: +0.4 m NPSH and +8% shaft power; not guaranteed bounds.':n);
}
// Published manufacturer series images, linked from official product pages.
// These are not photographs of a verified exact motor/impeller configuration.
function pumpSeriesImage(p){
 if(!p||p.kind!=='curve'||typeof p.model!=='string')return null;
 const manufacturer=String(p.manufacturer).trim().toLowerCase();
 if(manufacturer==='pedrollo'&&/^F4-\d+\/\d+[A-Z]*$/i.test(p.model)){
  return {series:'Pedrollo F4',image:'https://www.pedrollo.com/wp-content/uploads/products/F4-600x600.webp',source:'https://www.pedrollo.com/en/product/surface/standardized-centrifugal/en-733-standardised-centrifugal-pumps/f4/'};
 }
 if(manufacturer==='ebara'&&/^2CDXM?\s+\d+\/\d+[A-Z]*$/i.test(p.model)){
  return {series:'EBARA 2CDX(L)',image:'https://www.ebara.com/content/dam/ebara/local-sites/eusa/common/producto/spanish/2CDXL.png',source:'https://www.ebara.com/eusa/uy-es/productos/2cdxl/'};
 }
 if(manufacturer==='ebara'&&/^CDXM?\s+\d+\/\d+[A-Z]*$/i.test(p.model)){
  return {series:'EBARA CDX(L)',image:'https://www.ebara.com/content/dam/ebara/local-sites/ebco/common/product-detail/spanish/CDXL.jpg',source:'https://www.ebara.com/ebco/co-es/productos/bomba-centrifuga-cdx/'};
 }
 return null;
}
if(typeof module!=='undefined')module.exports={rankReason,predictedOperatingPoint,bepProximity,conciseOperatingNotes,pumpSeriesImage};
