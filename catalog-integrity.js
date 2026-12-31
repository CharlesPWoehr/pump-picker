/* Catalog provenance and purchasing data. No raw price can establish a budget match. */
const CI=(()=>{
 const text=x=>typeof x==='string'&&!!x.trim();
 const norm=x=>String(x??'').trim().toLowerCase().replace(/\s+/g,' ');
 const number=x=>typeof x==='number'&&Number.isFinite(x);
 const url=x=>{try{return ['http:','https:'].includes(new URL(x).protocol)}catch{return false}};
 const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 const check=(value,msg)=>{if(!value)throw Error(msg)};
 const methods=['numerical-table','manufacturer-digital','graph-digitized','certification','user-supplied'];
 const access=['permission-granted','open-license','public-factual-data','local-only','unknown'];
 function provenance(p){
  if(p.provenance==null)return;
  const v=p.provenance;
  check(v&&url(v.url)&&date(v.retrieved)&&methods.includes(v.method)&&text(v.location)&&access.includes(v.reuse),'Invalid source provenance (URL, date, method, location, reuse required).');
  if(v.method==='graph-digitized')check(p.graphRead===true,'Graph-derived values must be flagged approximate.');
 }
 function offer(p,o){
  check(o&&text(o.seller)&&url(o.url)&&date(o.retrieved)&&text(o.partNumber)&&text(o.manufacturer)&&norm(o.manufacturer)===norm(p.manufacturer)&&text(p.partNumber)&&norm(o.partNumber)===norm(p.partNumber),'Offer needs an exact matching manufacturer part number, seller, URL and retrieval date.');
  check(['published','estimate','quote'].includes(o.kind),'Offer must distinguish published, estimate and quote.');
  check(o.kind==='quote'?o.amount==null:number(o.amount)&&o.amount>=0&&typeof o.currency==='string'&&/^[A-Z]{3}$/.test(o.currency),'Invalid amount or currency; a quote has no amount.');
  check(['new','used','refurbished','unknown'].includes(o.condition)&&['in-stock','backorder','out-of-stock','unknown','discontinued'].includes(o.availability),'Explicit condition and availability required (unknown allowed).');
  check(['complete-pump','bare-pump','pump-and-motor','other','unknown'].includes(o.scope)&&text(o.includedEquipment)&&text(o.matchEvidence)&&['verified','unverified'].includes(o.configurationMatch)&&access.includes(o.reuse),'Offer needs scope, included equipment, configuration evidence, match status and reuse status.');
  return o;
 }
 function offers(p){if(p.offers==null)return [];check(Array.isArray(p.offers),'Offers must be an array.');return p.offers.map(o=>offer(p,o))}
 function offerKey(o){return [norm(o.seller),o.url,norm(o.partNumber),o.condition,o.scope,o.currency].join('|')}
 function mergeOffers(...lists){const m=new Map();for(const list of lists)for(const o of list||[]){const k=offerKey(o),old=m.get(k);if(!old||o.retrieved>=old.retrieved)m.set(k,o)}return [...m.values()]}
 function bestOffer(p){
  const valid=offers(p).filter(o=>o.kind==='published'&&o.configurationMatch==='verified'&&o.currency==='USD'&&o.condition==='new'&&['complete-pump','pump-and-motor'].includes(o.scope)&&o.availability!=='out-of-stock'&&o.availability!=='discontinued'&&o.amount>0);
  return valid.sort((a,b)=>a.amount-b.amount||b.retrieved.localeCompare(a.retrieved))[0]||null;
 }
 function curveKey(p){
  // Do not include the document URL: the same physical variant can appear in several catalogs.
  // Preserve all known variant distinctions, including trim and electrical configuration.
  return ['curve',norm(p.manufacturer),norm(p.partNumber||p.model),p.rpm??'',p.hz??'',p.phase??'',(p.voltages||[]).slice().sort((a,b)=>a-b).join(','),p.impellerMm??'',p.stages??'',p.motorKw??'',norm(p.configuration),norm(p.region),norm(p.fluid),norm(p.fluidName),norm(p.casing),norm(p.impeller),norm(p.wettedMaterials)].join('|');
 }
 function mergeCurve(old,p){
  const oldOffer=offers(old),newOffer=offers(p);
  // Never mix individual curve points from separate, possibly incompatible source editions.
  // Prefer the more complete hydraulic record; preserve alternate references.
  const score=x=>x.curve.reduce((n,v)=>n+1+Number(number(v.npsh))+Number(number(v.shaftKw))+Number(number(v.eff)),0);
  const chosen=score(p)>score(old)?p:old;
  const conflict=old.curve.some(a=>p.curve.some(b=>Math.abs(a.q-b.q)<1e-8&&['h','npsh','shaftKw','eff'].some(k=>number(a[k])&&number(b[k])&&Math.abs(a[k]-b[k])>1e-6)));
  return {...chosen,dataConflict:!!(old.dataConflict||p.dataConflict||conflict),offers:mergeOffers(oldOffer,newOffer),additionalSources:[...new Set([old.source,p.source,...(old.additionalSources||[]),...(p.additionalSources||[])])].filter(x=>x!==chosen.source)};
 }
 return {provenance,offers,offer,mergeOffers,bestOffer,curveKey,mergeCurve,methods,access,date,url};
})();
if(typeof module!=='undefined')module.exports=CI;
