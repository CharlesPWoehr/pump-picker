/* PumpPicker engineering core. SI internally: m3/h, m, kPa absolute, Pa·s (converted from cP), kg/m3, kW. */
const integrity=typeof module!=='undefined'?require('./catalog-integrity.js'):CI;
const G=9.80665, GPM_M3H=0.22712470704, FT_M=0.3048;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const positive=x=>finite(x)&&x>0;
const num=x=>typeof x==='number'?x:(typeof x==='string'&&x.trim()!==''?Number(x):NaN);
function assert(ok,msg){if(!ok)throw Error(msg)}
function pipeLoss(q,pipe,rho,mu) {
 const {length,diameter,roughness,k}=pipe;
 assert([length,diameter,roughness,k].every(finite)&&length>=0&&diameter>0&&roughness>=0&&k>=0,'Invalid pipe dimensions or loss coefficients.');
 const d=diameter/1000,e=roughness/1000,v=q/3600/(Math.PI*d*d/4),re=rho*v*d/(mu/1000);
 if(q===0)return {head:0,re:0,v:0,f:0};
 // Darcy friction: laminar 64/Re, turbulent Swamee–Jain; transition interpolated and flagged.
 const turbulent=.25/Math.log10(e/(3.7*d)+5.74/re**.9)**2;
 const f=re<=2300?64/re:re>=4000?turbulent:(1-(re-2300)/1700)*64/re+((re-2300)/1700)*turbulent;
 return {head:(f*length/d+k)*v*v/(2*G),re,v,f,transition:re>2300&&re<4000};
}
function system(input){
 const s={...input};
 assert(positive(s.q)&&positive(s.rho)&&positive(s.mu)&&finite(s.temp)&&finite(s.ambient),'Enter positive flow, liquid density and viscosity, and finite temperatures.');
 assert(s.hours>=0&&s.hours<=8760&&finite(s.rate)&&s.rate>=0&&s.motorEfficiency>0&&s.motorEfficiency<=1,'Check annual hours, electricity rate and assumed motor efficiency.');
 assert(finite(s.npshRatio)&&s.npshRatio>=1&&finite(s.npshExtra)&&s.npshExtra>=0,'NPSH ratio must be at least 1; extra margin cannot be negative.');
 assert(finite(s.excessPct)&&s.excessPct>=0&&s.excessPct<=100&&s.motorReserve>=0&&s.motorReserve<=100,'Head tolerance and motor reserve must be 0–100%.');
 assert(s.fluid==='clean-water'||s.fluid==='custom','Choose a supported fluid classification.');
 if(s.fluid==='clean-water')assert(s.temp>=0&&s.temp<=90&&s.rho>=950&&s.rho<=1020&&s.mu>=.25&&s.mu<=2.1,'Clean-water screening limited to 0–90 °C and water-like density/viscosity. Check properties.');
 assert([s.hz,s.phase,s.voltage].every(positive),'Enter electrical supply.');
 const head=q=>{
  if(s.mode==='direct')return s.h; 
  return s.z+(s.destP-s.sourceP)*1000/(s.rho*G)+pipeLoss(q,s.suction,s.rho,s.mu).head+pipeLoss(q,s.discharge,s.rho,s.mu).head+s.otherLoss*(q/s.q)**2;
 };
 const npsha=q=>s.mode==='direct'?s.npsha:(s.sourceP-s.vaporP)*1000/(s.rho*G)+s.suctionZ-pipeLoss(q,s.suction,s.rho,s.mu).head;
 if(s.mode==='direct'){
  assert(positive(s.h),'Required head must be positive.');
  assert(s.npsha===null||finite(s.npsha),'NPSHa must be a number or blank.');
  assert(s.suctionTotalAbs===null||positive(s.suctionTotalAbs),'Suction total pressure must be positive or blank.');
 }else{
  assert(s.mode==='pipe'&&[s.sourceP,s.destP,s.vaporP,s.z,s.suctionZ,s.otherLoss].every(finite)&&s.sourceP>0&&s.destP>0&&s.vaporP>=0&&s.otherLoss>=0,'Tank pressures must be positive absolute pressures; enter elevations, vapor pressure and other losses.');
  assert(s.sourceP>s.vaporP,'Source pressure is at or below vapor pressure; single-liquid model is not valid.');
 }
 const H=head(s.q),N=npsha(s.q);
 assert(positive(H),'Total required head is not positive. Gravity flow or a different system model may be needed.');
 return {...s,H,N,head,npsha,suctionTotal:q=>s.mode==='direct'?s.suctionTotalAbs:s.sourceP+(s.suctionZ-pipeLoss(q,s.suction,s.rho,s.mu).head)*s.rho*G/1000,
  hydraulicKw:s.rho*G*(s.q/3600)*H/1000,
  pipeResults:s.mode==='pipe'?[pipeLoss(s.q,s.suction,s.rho,s.mu),pipeLoss(s.q,s.discharge,s.rho,s.mu)]:null};
}
function interp(points,q,key){
 if(!Array.isArray(points)||points.length<2||!finite(q)||q<points[0].q||q>points.at(-1).q)return null;
 for(let i=0;i<points.length;i++){
  if(q===points[i].q)return finite(points[i][key])?points[i][key]:null;
  if(q<points[i].q&&i>0){
   const a=points[i-1],b=points[i];
   if(!finite(a[key])||!finite(b[key]))return null;
   return a[key]+(b[key]-a[key])*(q-a.q)/(b.q-a.q);
  }
 }return null;
}
function intersections(p,s){
 if(s.mode!=='pipe')return [];
 const pts=p.curve,roots=[];
 // Subdivide each curve interval; only stable downward crossings, with multiple crossings flagged.
 const diff=q=>interp(pts,q,'h')-s.head(q);
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1].q,b=pts[i].q;
  for(let j=0;j<16;j++){
   let l=a+(b-a)*j/16,r=a+(b-a)*(j+1)/16,fl=diff(l),fr=diff(r);
   if(Math.abs(fl)<1e-9&&(!roots.length||Math.abs(roots.at(-1).q-l)>1e-5))roots.push({q:l,stable:fr<=0});
   if(fl*fr<0){
    const stable=fl>0;for(let k=0;k<45;k++){let m=(l+r)/2,f=diff(m);if(f*fl>0)l=m;else r=m}
    const q=(l+r)/2;if(!roots.length||Math.abs(roots.at(-1).q-q)>1e-5)roots.push({q,stable});
   }
  }
 }
 const end=pts.at(-1).q;if(Math.abs(diff(end))<1e-9&&(!roots.length||Math.abs(roots.at(-1).q-end)>1e-5))roots.push({q:end,stable:diff(end-1e-6)>=0});
 return roots;
}
function validSource(u){try{return ['https:','http:'].includes(new URL(u).protocol)}catch{return false}}
function validateCatalog(p){
 assert(p&&typeof p==='object'&&typeof p.manufacturer==='string'&&p.manufacturer.trim()&&typeof p.model==='string'&&p.model.trim()&&validSource(p.source),'Every catalog record needs manufacturer, model and HTTP(S) source link.');
 assert(p.kind==='bep'||p.kind==='curve','Record kind must be bep or curve.');
 if(p.price!=null)assert(finite(p.price)&&p.price>=0,'Legacy price must be a nonnegative numeric USD amount; it is not confirmed.');
 integrity.provenance(p);integrity.offers(p);
 if(p.impellerMm!=null)assert(positive(p.impellerMm),'Invalid impeller diameter in mm.');
 if(p.stages!=null)assert(Number.isInteger(p.stages)&&p.stages>0,'Invalid stage count.');
 if(p.kind==='bep'){assert(positive(p.bepQ)&&positive(p.bepH),'BEP flow/head must be positive.');return p}
 assert(Array.isArray(p.curve)&&p.curve.length>=2,'Curve requires at least two points.');
 assert(p.curve.every((v,i)=>finite(v.q)&&v.q>=0&&finite(v.h)&&v.h>=0&&(!i||v.q>p.curve[i-1].q)&&
  (v.npsh==null||finite(v.npsh)&&v.npsh>=0)&&(v.shaftKw==null||positive(v.shaftKw))&&(v.eff==null||finite(v.eff)&&v.eff>0&&v.eff<=1)),'Curve rows must be increasing flow, nonnegative head/NPSH, positive shaft kW and fractional efficiency ≤1.');
 for(const key of ['motorKw','maxGaugeBar','bepQ','rpm','hz','referenceDensity','referenceViscosity','maxViscosityCP','motorEfficiency'])if(p[key]!=null)assert(positive(p[key]),'Invalid '+key);
 if(p.motorEfficiency!=null)assert(p.motorEfficiency<=1,'Motor efficiency must be based on fractional value ≤1.');
 for(const key of ['minTempC','maxTempC','minAmbientC','maxAmbientC','aorMinQ','aorMaxQ','porMinQ','porMaxQ','shutoffH','npshAllowanceM','powerAllowanceFraction','peakShaftKw','maxSolidsMm'])if(p[key]!=null)assert(finite(p[key]),'Invalid '+key);
 for(const key of ['aorMinQ','aorMaxQ','porMinQ','porMaxQ','shutoffH','npshAllowanceM','powerAllowanceFraction','peakShaftKw','maxSolidsMm'])if(p[key]!=null)assert(p[key]>=0,'Negative '+key);
 for(const [a,b] of [['minTempC','maxTempC'],['minAmbientC','maxAmbientC'],['aorMinQ','aorMaxQ'],['porMinQ','porMaxQ']])if(p[a]!=null&&p[b]!=null)assert(p[a]<=p[b],'Inverted '+a+' and '+b);
 if(p.phase!=null)assert([1,3].includes(p.phase),'Phase must be 1 or 3.');
 if(p.voltages!=null)assert(Array.isArray(p.voltages)&&p.voltages.length&&p.voltages.every(positive),'Invalid voltage list.');
 return p;
}
function evaluate(p,s){
 const fail=[],unknown=[],pass=[],notes=[];
 const require=(ok,yes,no,missing)=>ok===null?unknown.push(missing):ok?pass.push(yes):fail.push(no);
 if(p.kind==='bep'){
  const dq=(p.bepQ/s.q-1)*100,dh=(p.bepH/s.H-1)*100;
  let distance=Math.hypot(Math.log(p.bepQ/s.q),Math.log(p.bepH/s.H));
  if(s.fluid!=='clean-water')return {p,status:'reject',fail:['DOE water rating cannot establish performance for this liquid.'],unknown:[],pass:[],score:Infinity};
  if(Math.abs(dq)>s.bepWindow||Math.abs(dh)>s.bepWindow)return {p,status:'reject',fail:['Published BEP outside the selected proximity window (not proof of hydraulic infeasibility).'],unknown:[],pass:[],score:distance};
  return {p,status:'lead',score:distance,dq,dh,fail,pass,notes,unknown:['Only a certified best-efficiency point; no duty-point H–Q curve, NPSH, efficiency, power or allowable flow range.','Materials, temperature, pressure rating, electrical supply, actual availability and cost not established.']};
 }
 if(p.dataConflict)fail.push('Conflicting values in source records for the same configuration; reconcile source editions before use.');
 const h=interp(p.curve,s.q,'h'),excess=h==null?null:(h/s.H-1)*100;
 if(h==null)fail.push('Requested flow is outside tabulated pump curve; no extrapolation.');
 else if(h<s.H-1e-8)fail.push('Insufficient head at required flow.');
 else if(excess>s.excessPct+1e-8)fail.push('Excess head exceeds selected throttling allowance.');
 else {pass.push('Published head meets required duty within allowance.'); if(excess>1)notes.push('A control valve or vendor-approved speed/trim change is needed to hold the target flow. Energy estimate uses actual pump head, not required head.')}
 const clean=p.fluid==='clean-water'&&s.fluid==='clean-water';
 const sameCustom=p.fluid==='custom'&&s.fluid==='custom'&&p.fluidName&&p.fluidName.toLowerCase()===s.fluidName.trim().toLowerCase();
 require(p.fluid?(clean||sameCustom):null,'Catalog fluid classification matches.','Fluid not covered by this performance dataset.','Fluid compatibility and curve test medium unknown.');
 if(sameCustom)require(finite(p.referenceViscosity)?Math.abs(s.mu-p.referenceViscosity)/p.referenceViscosity<=.05:null,'Viscosity matches imported curve within 5%.','Viscosity differs from supplied curve; no correction is applied.','Viscosity-specific curve not verified.');
 if(finite(p.maxViscosityCP))require(s.mu<=p.maxViscosityCP,'Within stated viscosity limit.','Viscosity exceeds stated limit.','');
 if(s.solids>0)require(finite(p.maxSolidsMm)?s.solids<=p.maxSolidsMm:clean?false:null,'Solids size within stated limit.','Specified solids not supported.','Solids handling capability unknown.');
 else if(clean)pass.push('Clear liquid without solids specified.');
 if(s.requireMaterial)require(p.wettedMaterials? p.wettedMaterials.split(/[,;]/).every(x=>x.trim().toLowerCase()===s.requireMaterial.toLowerCase()):p.casing&&p.impeller?(p.casing.toLowerCase()===s.requireMaterial.toLowerCase()&&p.impeller.toLowerCase()===s.requireMaterial.toLowerCase()?null:false):null,'All declared wetted materials meet requirement.','Known wetted materials do not meet the required material.','All wetted materials, seals and elastomers must be verified.');
 else if(!p.wettedMaterials) unknown.push('Verify all wetted materials, seals and elastomers against the actual liquid chemistry.');
 else pass.push('Wetted materials listed; verify compatibility and seal suitability with vendor.');
 function range(v,min,max,name){require(finite(min)&&finite(max)?v>=min&&v<=max:null,name+' within published limits.',name+' outside published limits.',name+' limits incomplete.')}
 range(s.temp,p.minTempC,p.maxTempC,'Liquid temperature');range(s.ambient,p.minAmbientC,p.maxAmbientC,'Ambient temperature');
 require(finite(p.hz)?s.hz===p.hz:null,'Frequency matches.','Frequency mismatch; no affinity scaling assumed.','Frequency not recorded.');
 require(finite(p.phase)?s.phase===p.phase:null,'Phase matches.','Phase mismatch.','Phase not recorded.');
 require(Array.isArray(p.voltages)?p.voltages.some(v=>Math.abs(v-s.voltage)<=.05*v):null,'Supply voltage within 5% of listed nominal.','Supply voltage does not match listed nominal.','Voltage not recorded.');
 require(finite(p.aorMinQ)&&finite(p.aorMaxQ)?s.q>=p.aorMinQ&&s.q<=p.aorMaxQ:null,'Duty inside manufacturer allowable operating region.','Duty outside manufacturer allowable operating region.','Manufacturer allowable operating range (AOR) not supplied.');
 if(finite(p.porMinQ)&&finite(p.porMaxQ)){if(s.q<p.porMinQ||s.q>p.porMaxQ)notes.push('Outside manufacturer preferred operating region; verify reliability.');else pass.push('Duty inside manufacturer preferred operating region.')}
 else unknown.push('Preferred operating region (POR) and minimum stable flow not established.');
 const n=interp(p.curve,s.q,'npsh'),uN=p.graphRead?Math.max(.4,p.npshAllowanceM||0):p.npshAllowanceM||0;
 const nDesign=n==null?null:n+uN,need=nDesign==null?null:Math.max(s.npshRatio*nDesign,nDesign+s.npshExtra);
 require(finite(s.N)&&need!=null?s.N>=need:null,'NPSHa exceeds selected NPSH margin.','Available NPSH is below the selected margin.','NPSHa or pump NPSHr not provided; cavitation risk unresolved.');
 if(finite(s.N)&&s.N<=0)fail.push('Nonpositive NPSHa; single-phase suction cannot be assumed.');
 let shaft=interp(p.curve,s.q,'shaftKw'),eta=interp(p.curve,s.q,'eff');
 const hydraulic=h==null?null:s.rho*G*s.q/3600*h/1000;
 if(shaft!=null&&finite(p.referenceDensity))shaft*=s.rho/p.referenceDensity;
 else if(shaft!=null){shaft=null;unknown.push('Reference density for shaft power unavailable.')}
 if(shaft==null&&eta!=null&&hydraulic!=null)shaft=hydraulic/eta;
 if(shaft!=null&&hydraulic!=null){if(shaft<hydraulic*(1-1e-6)){fail.push('Inconsistent source power: shaft power below hydraulic power.');shaft=null;eta=null}else eta=hydraulic/shaft}
 const shaftDesign=shaft==null?null:shaft*(1+(p.graphRead?Math.max(.08,p.powerAllowanceFraction||0):p.powerAllowanceFraction||0));
 if(finite(p.motorKw)&&hydraulic!=null&&hydraulic>p.motorKw)fail.push('Even hydraulic power alone exceeds motor nameplate rating.');
 require(shaftDesign!=null&&finite(p.motorKw)?shaftDesign*(1+s.motorReserve/100)<=p.motorKw:null,'Shaft power with selected reserve fits motor.','Calculated shaft load plus reserve exceeds nameplate rating.','Shaft load or motor nameplate rating incomplete.');
 let rangePower=finite(p.peakShaftKw)&&finite(p.referenceDensity)?p.peakShaftKw*s.rho/p.referenceDensity:null;
 require(rangePower!=null&&finite(p.motorKw)?rangePower*(1+s.motorReserve/100)<=p.motorKw:null,'Published peak shaft load with reserve fits motor.','Motor reserve insufficient at maximum published shaft load.','Maximum motor load across permitted operating range not verified.');
 const suction=s.suctionTotal(s.q),dischargeGauge=finite(suction)&&h!=null?(suction+s.rho*G*h/1000-s.atmosP)/100:null;
 if(finite(p.maxGaugeBar)&&finite(dischargeGauge)&&dischargeGauge>p.maxGaugeBar)fail.push('Calculated duty discharge total gauge pressure exceeds casing rating.');
 const shutoffSuction=s.mode==='pipe'?s.suctionTotal(0):null;
 require(finite(p.maxGaugeBar)&&finite(p.shutoffH)&&finite(shutoffSuction)?(shutoffSuction+s.rho*G*p.shutoffH/1000-s.atmosP)/100<=p.maxGaugeBar:null,'Static shutoff pressure estimate within casing rating.','Static shutoff pressure exceeds casing rating.','Maximum casing pressure at shutoff/upset and transient pressures unverified.');
 const roots=h==null?[]:intersections(p,s);
 if(s.mode==='pipe'){
  if(roots.length===1&&roots[0].stable){notes.push('Estimated unthrottled operating point: '+roots[0].q.toFixed(2)+' m³/h.');if(roots[0].q<s.q*.99)fail.push('Unthrottled intersection below required flow.')}
  else unknown.push('No unique stable unthrottled intersection in the published curve; evaluate controls and operating range.');
 }else unknown.push('System curve and unthrottled operating point not established from a single duty point.');
 if(p.installation==='submersible'){unknown.push('Submersible installation: verify minimum immersion, well or tank fit, motor cooling flow, maximum depth and permitted orientation.');notes.push('Submersible pump only; surface suction installation is not supported by this configuration.')}
 if(p.graphRead){unknown.push('NPSH and shaft power are approximate graph readings; confirm manufacturer digital curves.');notes.push('Screening uses added 0.4 m and 8% allowances for graph-reading uncertainty; these are not certified bounds.')}
 const mEff=positive(p.motorEfficiency)?p.motorEfficiency:s.motorEfficiency;
 if(!positive(p.motorEfficiency))unknown.push('Motor efficiency is an entered assumption; drive and other losses not included.');
 const electricKw=shaft==null?null:shaft/mEff,annual=electricKw==null?null:electricKw*s.hours*s.rate;
 const lifecycle=annual!=null&&knownPrice(p)&&finite(p.annualMaintenance)&&finite(s.years)?purchasePrice(p)+(annual+p.annualMaintenance)*s.years:null;
 if(lifecycle==null)unknown.push('Purchase, installation and maintenance costs unavailable (energy cost is not total ownership cost).');
 unknown.push('Confirm price, lead time, installation, minimum flow/start-up, transients, vibration, noise, site codes, certifications and vendor guarantee before purchase.');
 const hydraulicChecksIncomplete=unknown.some(x=>!x.startsWith('Purchase, installation')&&!x.startsWith('Confirm price,')&&!x.startsWith('Motor efficiency is'));
 const status=fail.length?'reject':hydraulicChecksIncomplete?'conditional':'checked';
 const distance=positive(p.bepQ)?Math.abs(s.q/p.bepQ-1):null;
 return {p,status,fail,unknown,pass,notes,h,excess,n,need,nMargin:finite(s.N)&&n!=null?s.N-n:null,shaft,shaftDesign,eta,hydraulic,electricKw,annual,lifecycle,roots,distance,dischargeGauge};
}
// Catalog filters are independent of hydraulic suitability. Missing prices are never zero.
const CASCADE_TYPE='Vertical turbine / mixed-flow (Cascade)';
const CASCADE_BRAND='Cascade Pump';
function pumpType(p){
 const family=typeof p.family==='string'?p.family.trim():'';
 const types={
  'end-suction centrifugal':'End-suction centrifugal',
  'stainless end-suction centrifugal':'End-suction centrifugal',
  'end suction frame mounted/own bearings':'End-suction centrifugal',
  'end suction close-coupled':'End-suction centrifugal',
  'in-line':'In-line centrifugal',
  'submersible turbine':'Submersible turbine',
  'radially split, multi-stage, vertical, in-line casing diffuser':'Vertical multistage',
  'stainless two-impeller centrifugal':'Two-impeller centrifugal'
 };
 return types[family.toLowerCase()]||family||'Unspecified type';
}
function purchaseOffer(p){return integrity.bestOffer(p)}
function purchasePrice(p){return purchaseOffer(p)?.amount??null}
function knownPrice(p){return purchasePrice(p)!=null}
function filterCatalog(catalog,f={}){
 const budget=f.budget??null;
 assert(budget===null||finite(budget)&&budget>=0,'Enter a nonnegative purchase budget or leave it blank.');
 const {types,brands}=filterSets(f);
 const scope=catalog.filter(p=>(!types.size||types.has(pumpType(p)))&&(!brands.size||brands.has(p.manufacturer.trim().toLowerCase())));
 let eligible=[],unknown=0,over=0,priced=0;
 for(const p of scope){
  if(knownPrice(p)){priced++;if(budget!==null&&purchasePrice(p)>budget){over++;continue}}
  else{unknown++;if(budget!==null&&!f.includeUnknown)continue}
  eligible.push(p);
 }
 return {eligible,scopeCount:scope.length,unknown,over,priced,total:catalog.length,budget};
}
function filterSets(f){
 const vals=(many,one)=>(Array.isArray(many)?many:one?[one]:[]).filter(x=>typeof x==='string'&&x.trim());
 return {types:new Set(vals(f.types,f.type)),brands:new Set(vals(f.brands,f.brand).map(x=>x.trim().toLowerCase()))};
}
function cascadeFilterAllowed(f={}){
 const {types,brands}=filterSets(f);
 return (!types.size||types.has(CASCADE_TYPE))&&(!brands.size||brands.has(CASCADE_BRAND.toLowerCase()))&&(f.budget==null||f.includeUnknown);
}
function rank(catalog,s){
 const all=catalog.map(p=>evaluate(p,s));
 const compare=(a,b)=>{
  const tier={checked:0,conditional:1,lead:2,reject:3};if(tier[a.status]!==tier[b.status])return tier[a.status]-tier[b.status];
  if(a.status==='lead')return a.score-b.score;
  // Never let absent energy or suction data outrank candidates with known metrics by default.
  const val=x=>finite(x)?x:Infinity;
  if(s.priority==='head')return val(a.excess)-val(b.excess)||val(a.annual)-val(b.annual);
  if(s.priority==='suction')return (finite(b.nMargin)?b.nMargin:-Infinity)-(finite(a.nMargin)?a.nMargin:-Infinity)||val(a.annual)-val(b.annual)||val(a.excess)-val(b.excess);
  if(s.priority==='ownership')return val(a.lifecycle)-val(b.lifecycle)||val(a.annual)-val(b.annual)||val(a.excess)-val(b.excess);
  return val(a.annual)-val(b.annual)||val(a.excess)-val(b.excess)||val(a.distance)-val(b.distance);
 };
 return {all,candidates:all.filter(r=>r.status==='checked'||r.status==='conditional').sort(compare),leads:all.filter(r=>r.status==='lead').sort(compare),rejected:all.filter(r=>r.status==='reject')};
}
// CSV parser supports quoted commas, CRLF, embedded newlines and escaped quotes.
function parseCSV(t){
 t=t.replace(/^\uFEFF/,'');let rows=[],row=[],v='',quoted=false;
 for(let i=0;i<t.length;i++){const c=t[i];if(quoted){if(c==='"'){if(t[i+1]==='"'){v+='"';i++}else quoted=false}else v+=c}else if(c==='"'&&!v)quoted=true;else if(c===','){row.push(v);v=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(v);if(row.some(x=>x.trim()))rows.push(row);row=[];v=''}else v+=c}
 assert(!quoted,'CSV has an unclosed quoted field.');row.push(v);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
function importDOE(t){
 const rows=parseCSV(t);assert(rows.length>1,'Empty CSV.');
 const headers=rows.shift().map(h=>h.toLowerCase().replace(/[^a-z0-9]/g,''));
 const find=(...terms)=>headers.findIndex(h=>terms.some(t=>h.includes(t)));
 const cols={brand:find('brandnames','brandname','manufacturer'),individual:find('individualmodelnumbercoveredbybasicmodel','individualmodelnumberbarepump','individualmodel'),basic:find('basicmodelnumber','basicmodel'),head:find('pumptotalheadinfeetatbestefficiencypoint','bepheadft','headft','totalheadinfeet'),flow:find('volumeperunittimeflowrateingallonsperminutegpmatbestefficiencypoint','bepflowgpm','flowgpm','flowrateingallonsperminute'),pei:find('pumpenergyindex','pei'),rpm:find('nominalspeedofrotation','rpm'),mode:find('operatingmode'),family:find('equipmentfamily'),config:find('pumpconfiguration'),driver:find('individualmodelnumberdriver'),controls:find('individualmodelnumbercontrols'),alternate:find('alternatesingleindividualmodelnumber'),diam:find('fullimpellerdiameterininches'),bepEfficiency:find('pumpefficiencyatbestefficiencypoint'),stages:find('numberofstagestested')};
 assert(cols.brand>=0&&(cols.individual>=0||cols.basic>=0)&&cols.head>=0&&cols.flow>=0,'DOE CSV must contain brand/model and BEP head in feet/flow in US gpm. Export the General Pumps table or use the provided template.');
 const val=(r,k)=>cols[k]<0?'':(r[cols[k]]||'').trim(),pumps=[];let skipped=0;
 for(const r of rows){
  const brand=val(r,'brand'),model=val(r,'individual')||val(r,'basic'),q=num(val(r,'flow').replace(/,/g,'')),h=num(val(r,'head').replace(/,/g,''));
  if(!brand||brand==='/'||!model||!positive(q)||!positive(h)){skipped++;continue}
  const pe=num(val(r,'pei')),rpm=num(val(r,'rpm')),eff=num(val(r,'bepEfficiency')),diam=num(val(r,'diam')),stages=num(val(r,'stages'));
  pumps.push({kind:'bep',manufacturer:brand,model,basicModel:val(r,'basic'),family:val(r,'family'),bepQ:q*GPM_M3H,bepH:h*FT_M,bepQGpm:q,bepHFt:h,pei:positive(pe)?pe:null,bepEfficiency:positive(eff)&&eff<=100?eff/100:null,impellerMm:positive(diam)?diam*25.4:null,stages:positive(stages)?stages:null,driver:val(r,'driver'),controls:val(r,'controls'),alternate:val(r,'alternate'),rpm:positive(rpm)?rpm:null,mode:val(r,'mode'),configuration:val(r,'config'),source:'https://www.regulations.doe.gov/certification-data/CCMS-4-Pumps_-_General_Pumps.html',sourceNote:'User-imported DOE CSV; verify report date and source; BEP data only.'});
 }
 assert(pumps.length,'No valid records found.');return {pumps,skipped};
}
function importCurves(t){
 const data=JSON.parse(t),r=Array.isArray(data)?data:data.pumps;assert(Array.isArray(r)&&r.length>0,'JSON must be a pump array or {pumps:[...]}');
 return {pumps:r.map(x=>validateCatalog({...x,...(x.kind==='curve'&&!x.sourceNote?{sourceNote:'User-provided curve; verify units, values and source.'}:{})})),skipped:0};
}
function recordKey(p){if(p.kind==='curve')return integrity.curveKey(p);return [p.kind,p.manufacturer,p.model,p.rpm,p.mode,p.configuration,p.bepQ,p.bepH,p.impellerMm,p.basicModel,p.driver,p.controls,p.alternate,p.stages,p.pei,p.kind==='curve'?p.source:''].join('|')}
function mergeCatalog(base,added){const map=new Map(base.map(p=>[recordKey(p),p]));for(const p of added){const k=recordKey(p),old=map.get(k);map.set(k,old&&p.kind==='curve'?integrity.mergeCurve(old,p):p);}return [...map.values()]}
if(typeof module!=='undefined')module.exports={G,GPM_M3H,FT_M,pipeLoss,system,interp,intersections,validateCatalog,evaluate,rank,parseCSV,importDOE,importCurves,mergeCatalog,pumpType,knownPrice,purchasePrice,purchaseOffer,filterCatalog,cascadeFilterAllowed,CASCADE_TYPE,CASCADE_BRAND};
