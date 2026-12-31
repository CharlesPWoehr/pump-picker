const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,d=2)=>finite(v)?Number(v.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d}):'Not known';
const money=v=>finite(v)?v.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}):'Not known';
const pct=v=>finite(v)?fmt(v,1)+'%':'Not known';
let loaded=catalog.slice(), selected=0, last=null, mode='direct',dirty=false,qUnit='metric',hUnit='metric',cascadeNonce=0,hasBudgetOffers=false;
function href(url,label='Source ↗'){return validSource(url)?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':esc(label)}
function val(id){return num($(id).value)}
function opt(id){return $(id).value.trim()?val(id):null}
function pipe(prefix){return {length:val(prefix+'Length'),diameter:val(prefix+'Diameter'),roughness:val(prefix+'Roughness'),k:val(prefix+'K')}}
function gather(){
 const s={mode,q:val('q')*(qUnit==='us'?GPM_M3H:1),h:val('h')*(hUnit==='us'?FT_M:1),npsha:opt('npsha')===null?null:val('npsha')*(hUnit==='us'?FT_M:1),suctionTotalAbs:opt('suctionAbs'),suction:pipe('s'),discharge:pipe('d'),fluid:$('fluid').value,fluidName:$('fluidName').value,requireMaterial:$('requireMaterial').value,priority:$('priority').value,motorEfficiency:val('motorEfficiency')/100};
 for(const id of ['temp','ambient','hz','phase','voltage','solids','rho','mu','atmosP','npshRatio','npshExtra','excessPct','motorReserve','bepWindow','hours','rate','years','z','suctionZ','sourceP','destP','vaporP','otherLoss'])s[id]=val(id);
 for(const id of ['solids','atmosP','bepWindow','years'])assert(finite(s[id]),'Enter valid '+id+'.');
 assert(s.solids>=0&&s.atmosP>0&&s.bepWindow>=0&&s.bepWindow<=100&&s.years>0,'Check solids, atmospheric pressure, BEP window and cost horizon.');
 assert(s.fluid!=='custom'||s.fluidName.trim(),'Enter the exact liquid designation matching the imported vendor curve.');
 return system(s);
}
function setMode(m){mode=m;$('suction-advanced').hidden=m!=='direct';$('direct-fields').hidden=m!=='direct';$('pipe-fields').hidden=m!=='pipe';document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode))})}
function setExample(which){
 qUnit=hUnit='metric';$('qUnit').value='metric';$('hUnit').value='metric';$('npshUnit').textContent='m';
 cascadeNonce++;$('cascade-results').innerHTML='';$('cascade-run').disabled=false;dirty=false;$('error').hidden=true;
 const d={q:9,h:10.5,npsha:7,suctionAbs:'',fluid:'clean-water',fluidName:'',temp:20,ambient:20,hz:60,phase:3,voltage:220,solids:0,rho:998,mu:1.002,atmosP:101.325,npshRatio:1.3,npshExtra:.6,excessPct:15,motorReserve:10,bepWindow:35,hours:6000,rate:.12,motorEfficiency:85,years:10,requireMaterial:'',priority:'energy',z:5,suctionZ:.5,sourceP:101.325,destP:101.325,vaporP:2.339,otherLoss:0,sLength:3,sDiameter:50,sRoughness:.045,sK:2,dLength:21,dDiameter:40,dRoughness:.045,dK:5};
 if(which==='high'){d.q=11.7;d.h=50;d.npsha=8;d.voltage=460;}
 if(which==='tanks'){d.q=9;d.z=6;d.dLength=28;d.dDiameter=40;d.dK=8;}
 if(which==='cascade'){d.q=10000*GPM_M3H;d.h=28*FT_M;d.npsha='';d.voltage=460;d.hours=4000;}
 if(which==='custom'){d.q='';d.h='';d.npsha='';}
 Object.entries(d).forEach(([k,v])=>$(k).value=v);
 $('advanced-settings').open=false;fluidHint();setMode(which==='tanks'?'pipe':'direct');
 $('cascadeLoss').value=which==='cascade'?'2':'';$('cascadeNpsha').value=which==='cascade'?'50':'';$('cascadeMotor').value=which==='cascade'?'125':'';$('cascadeSpeed').value='';$('cascade-panel').open=which==='cascade';
 if(which==='custom'){last=null;render();return}run();
}
function changeUnits(id,old,neu,ratio){if(old===neu)return;let x=opt(id);if(x!==null&&finite(x))$(id).value=String(Number((old==='us'?x*ratio:x/ratio).toPrecision(9)))}
const filterChoices=id=>[...$(id).querySelectorAll('input[data-filter-choice]')];
const checkedValues=id=>filterChoices(id).filter(el=>el.checked).map(el=>el.value);
function effectiveSelection(id){
 const choices=filterChoices(id),selected=checkedValues(id);
 return selected.length===choices.length?[]:selected;
}
function syncSelectAll(id){
 const all=$(id+'-all'),choices=filterChoices(id),count=choices.filter(el=>el.checked).length;
 if(all){all.checked=choices.length>0&&count===choices.length;all.indeterminate=count>0&&count<choices.length;}
 return count===choices.length&&choices.length>0?'All selected':count?count+' selected':'Any';
}
function readFilters(){
 return {types:effectiveSelection('filter-type'),brands:effectiveSelection('filter-brand'),budget:hasBudgetOffers?opt('filter-budget'):null,includeUnknown:hasBudgetOffers&&$('filter-unknown').checked};
}
function filterBrandList(){
 const q=$('filter-brand-search').value.trim().toLowerCase();
 let visible=0;
 $('filter-brand').querySelectorAll('label:not(.select-all)').forEach(label=>{label.hidden=!label.textContent.toLowerCase().includes(q);if(!label.hidden)visible++});
 $('brand-none').hidden=visible>0;
}
function refreshFilterOptions(){
 hasBudgetOffers=loaded.some(knownPrice);
 for(const id of ['budget-field','unknown-wrap','filter-price-hint'])$(id).hidden=!hasBudgetOffers;
 $('filter-budget').disabled=!hasBudgetOffers;$('filter-unknown').disabled=!hasBudgetOffers;
 if(!hasBudgetOffers){$('filter-budget').value='';$('filter-unknown').checked=false;}
 for(const [id,values] of [
  ['filter-type',[...new Set([...loaded.map(p=>pumpType(p)),CASCADE_TYPE])]],
  ['filter-brand',[...new Set([...loaded.map(p=>p.manufacturer.trim()),CASCADE_BRAND])]]
 ]){
  const el=$(id),previous=new Set(checkedValues(id)),wasAll=filterChoices(id).length>0&&previous.size===filterChoices(id).length;
  el.innerHTML='<label class="check-option select-all"><input type="checkbox" id="'+id+'-all" data-select-all="'+id+'"><span>Select All</span></label>'+values.sort((a,b)=>a.localeCompare(b)).map((v,i)=>'<label class="check-option"><input type="checkbox" data-filter-choice id="'+id+'-'+i+'" value="'+esc(v)+'" '+(wasAll||previous.has(v)?'checked':'')+'><span>'+esc(v)+'</span></label>').join('');
 }
 filterBrandList();refreshFilterPreview();
}
function refreshFilterPreview(){
 try{
  const f=readFilters(),m=filterCatalog(loaded,f),live=cascadeFilterAllowed(f);
  $('type-selected').textContent=syncSelectAll('filter-type');
  $('brand-selected').textContent=syncSelectAll('filter-brand');
  $('filter-count').classList.toggle('warn',!m.eligible.length);
  $('filter-count').innerHTML='<strong>'+m.eligible.length.toLocaleString()+' matching records</strong>'+(f.budget!=null?'<span>'+m.over.toLocaleString()+' over budget · '+m.unknown.toLocaleString()+' unpriced '+(f.includeUnknown?'included':'excluded')+'</span>':'');
  $('filter-price-hint').textContent=m.priced===0?'No verified prices match the selected types and brands.':'Published exact-part offers; verify current availability.';
  if((f.brands.includes(CASCADE_BRAND)||f.types.includes(CASCADE_TYPE))&&live)$('cascade-panel').open=true;
 }catch(e){$('filter-count').classList.add('warn');$('filter-count').textContent=e.message}
}
function filterDescription(f,m){
 if(!f.types.length&&!f.brands.length&&f.budget==null)return '';
 const group=(values,any)=>values.length?values.length>3?values.length+' selected':values.join(', '):any;
 return '<div class="filter-summary"><strong>Filters:</strong> '+[group(f.types,'All types'),group(f.brands,'All brands'),...(hasBudgetOffers?[f.budget==null?'No budget limit':'Budget ≤ '+money(f.budget)+(f.includeUnknown?' (unpriced allowed)':' (known prices only)')]:[])].map(esc).join(' · ')+'<br>'+m.eligible.length.toLocaleString()+' of '+m.total.toLocaleString()+' local records searched.</div>';
}
function updateCatalog(){
 const c=loaded.filter(p=>p.kind==='curve').length,b=loaded.length-c,g=loaded.filter(p=>p.graphRead).length;
 $('top-count').textContent=loaded.length.toLocaleString();
 $('source-count').textContent=loaded.length.toLocaleString()+' records';
 $('source-detail').textContent=c+' detailed curves · '+b.toLocaleString()+' BEP records';
 $('catalog-summary').innerHTML='<div class="metrics">'+metric('Catalog records',loaded.length.toLocaleString())+metric('H–Q curves',c)+metric('BEP-only',b.toLocaleString())+'</div><p><strong>Built-in catalog:</strong> 42 configurations from the '+href(PED,'Pedrollo F4 60 Hz manufacturer datasheet')+' (8 include approximate NPSH/shaft-power plot readings); 29 configurations from the '+href(EBARA,'EBARA CDX/2CDX 60 Hz catalog')+' (regional catalog; verify local availability). '+extraData.EXTRA_CURVES.length+' additional configurations from reviewed numerical tables (source linked per record). '+extraData.UNMATCHED_OFFERS.length+' separate distributor observations are held pending exact hydraulic matches. 27,988 named records from the '+href(DOE,'DOE General Pumps database')+', downloaded December 31, 2026, spanning 73 brand labels. The export had 27,991 rows; 3 unnamed-brand rows were excluded. 18,793 rows report optional BEP pump efficiency; it is not extrapolated to the requested duty. Models are catalog-listed, not verified in stock.</p><p><strong>Other vendor tools:</strong> '+href('https://www.flowserve.com/support/tools/online-tools/affinity-pump-selection-tool/','Flowserve Affinity')+' · '+href('https://www.sulzer.com/en/shared/services/sulzer-select-online-pump-configuration-tool','Sulzer Select')+' · '+href('https://cascadepump.app/','Cascade bowl selector')+'. Cascade is integrated via its documented public read-only API (bowl duty only); Flowserve and Sulzer are reference links. Obtain vendor-specific digital curves for a complete comparison.</p>';
 if(extraData.UNMATCHED_OFFERS.length)$('catalog-summary').innerHTML+='<details class="check-details"><summary>Unmatched distributor prices ('+extraData.UNMATCHED_OFFERS.length+')</summary><p class="help">Seller-listed prices and quote-only estimates; exact hydraulic configuration not established. Not used for recommendations, budgets or ownership cost.</p><div class="table-scroll"><table><thead><tr><th>Manufacturer part number</th><th>Seller / price</th><th>Observed date</th><th>Status</th></tr></thead><tbody>'+extraData.UNMATCHED_OFFERS.map(o=>'<tr><td>'+esc(o.manufacturer+' '+o.partNumber)+'</td><td>'+href(o.url,o.seller)+'<br>'+esc(o.kind==='quote'?'Request quote':o.currency+' '+o.amount.toLocaleString())+'<br>'+esc(o.kind==='estimate'?'Quote-only list reference':o.kind)+'</td><td>'+esc(o.retrieved)+'</td><td>'+esc(o.condition)+' condition · '+esc(o.availability)+' availability<br>'+esc(o.includedEquipment)+'<br>'+esc(o.matchEvidence)+'</td></tr>').join('')+'</tbody></table></div></details>';
 refreshFilterOptions();renderCatalog();
}
function renderCatalog(){
 const q=$('catalog-filter').value.trim().toLowerCase(),records=loaded.filter(p=>[p.manufacturer,p.model,p.family].join(' ').toLowerCase().includes(q));
 $('catalog-list').innerHTML='<table><thead><tr><th>Manufacturer / model</th><th>Data type</th><th>Flow data, m³/h</th><th>Reference</th></tr></thead><tbody>'+records.slice(0,100).map(p=>'<tr><td><b>'+esc(p.manufacturer)+' '+esc(p.model)+'</b><br>'+esc(p.family||'')+'</td><td>'+ (p.kind==='bep'?'BEP only':p.graphRead?'H–Q + plot readings':'H–Q curve')+'</td><td>'+(p.kind==='bep'?fmt(p.bepQ):fmt(p.curve[0].q)+'–'+fmt(p.curve.at(-1).q))+'</td><td>'+href(p.source)+'</td></tr>').join('')+'</tbody></table>';
}
function metric(label,value,small=''){return '<div class="metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong>'+(small?'<small>'+esc(small)+'</small>':'')+'</div>'}
function tag(status){return status==='checked'?'<span class="badge good">Entered checks passed</span>':status==='conditional'?'<span class="badge">Conditional match</span>':status==='lead'?'<span class="badge">BEP lead</span>':'<span class="badge reject">Screened out</span>'}
function list(items,cls){return items.length?'<ul class="checks '+(cls||'')+'">'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':''}
function chart(result,s){
 const p=result.p,pts=p.curve,limitQ=Math.max(s.q,...pts.map(v=>v.q))*1.08,op=predictedOperatingPoint(result,s);
 const qs=[...Array.from({length:101},(_,i)=>limitQ*i/100),s.q,...(op?[op.q]:[])].sort((a,b)=>a-b);
 const sys=s.mode==='pipe'?qs.map(q=>({q,h:s.head(q)})):[];
 const minH=Math.min(0,...sys.map(v=>v.h)),limitH=Math.max(s.H,...pts.map(v=>v.h),...sys.map(v=>v.h))*1.12;
 const x=q=>58+q/limitQ*510,y=h=>218-(h-minH)/(limitH-minH)*193;
 const poly=(points,color,dash='')=>'<polyline points="'+points.map(v=>x(v.q).toFixed(2)+','+y(v.h).toFixed(2)).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.6" '+dash+'/>';
 const circle=(q,h,r,stroke,fill,w=2)=>'<circle cx="'+x(q)+'" cy="'+y(h)+'" r="'+r+'" stroke="'+stroke+'" fill="'+fill+'" stroke-width="'+w+'"/>';
 const diamond=(q,h,r,fill)=>'<path d="M'+x(q)+' '+(y(h)-r)+' L'+(x(q)+r)+' '+y(h)+' L'+x(q)+' '+(y(h)+r)+' L'+(x(q)-r)+' '+y(h)+' Z" fill="'+fill+'" stroke="white" stroke-width="1.2"/>';
 let svg='<svg viewBox="0 0 590 257" role="img" aria-label="Pump performance graph: published pump curve, '+(sys.length?'calculated system curve, ':'')+'target duty'+(op?' and predicted operating point':'')+'"><title>Pump performance at design and unthrottled conditions</title>';
 for(let i=0;i<=5;i++){let h=minH+(limitH-minH)*i/5;svg+='<path d="M58 '+y(h)+' H568" stroke="#dfe5e7"/><text x="49" y="'+(y(h)+4)+'" text-anchor="end" fill="#52616b" font-size="11">'+fmt(h,1)+'</text>';let q=limitQ*i/5;svg+='<path d="M'+x(q)+' 25 V218" stroke="#dfe5e7"/><text x="'+x(q)+'" y="234" text-anchor="middle" fill="#52616b" font-size="11">'+fmt(q,1)+'</text>';}
 svg+='<text x="10" y="15" font-size="12" font-weight="600" fill="#52616b">Head (m)</text><text x="305" y="253" text-anchor="middle" font-size="12" fill="#52616b">Flow (m³/h)</text>';
 if(sys.length)svg+=poly(sys,'#a47727','stroke-dasharray="6 5"');
 svg+=poly(pts,'#254a62');for(const v of pts)svg+=circle(v.q,v.h,2.4,'#254a62','#254a62',0);
 // A single required duty is not a system curve and is never an operating-point prediction.
 svg+='<path d="M'+x(s.q)+' 218 V'+y(s.H)+' H58" stroke="#89959a" stroke-dasharray="3 4" fill="none"/>';
 if(result.h!=null)svg+=circle(s.q,result.h,4.5,'white','#254a62',1);
 if(op)svg+=diamond(op.q,op.h,6.5,'#ad641d');
 svg+=circle(s.q,s.H,8,'#283c47','none',2.1);
 svg+='</svg>';
 const legend='<div class="chart-legend"><span><i></i> Published pump H–Q</span>'+(sys.length?'<span><i class="system-key"></i> Calculated system curve</span>':'')+'<span><i class="target-key"></i> Target duty</span><span><i class="design-key"></i> Pump head at design flow</span>'+(op?'<span><i class="operating-key"></i> Predicted operating point</span>':'')+'</div>';
 const info='<div class="chart-caption"><div><b>Target duty:</b> '+fmt(s.q)+' m³/h at '+fmt(s.H)+' m</div><div><b>Pump head at design flow:</b> '+(result.h==null?'Unknown':fmt(result.h)+' m')+'</div><div><b>Predicted unthrottled operating point:</b> '+(op?fmt(op.q)+' m³/h at '+fmt(op.h)+' m (pump/system intersection; not a measured operating point)':sys.length?'No unique stable intersection within the published curve.':'Unavailable from a single duty point; enter piping data to calculate a system curve.')+'</div></div>';
 return '<div class="chart">'+svg+legend+info+'</div>';
}
function pumpImage(p){
 const photo=pumpSeriesImage(p);
 if(!photo)return '';
 return '<figure class="candidate-photo"><a href="'+esc(photo.source)+'" target="_blank" rel="noopener noreferrer"><img src="'+esc(photo.image)+'" alt="'+esc(photo.series)+' manufacturer series image; exact configuration may differ" title="Manufacturer series image — exact configuration may differ" width="150" height="100" decoding="async" onerror="this.hidden=true;this.parentElement.querySelector(\'span\').hidden=false"><span class="image-fallback" hidden>View manufacturer image ↗</span></a></figure>';
}
function candidate(r,s,index,f,candidates){
 const p=r.p,primary=index===0?(r.status==='checked'?'TOP RANKED CANDIDATE':'LEADING CONDITIONAL CANDIDATE'):'ALTERNATIVE CONFIGURATION',bep=bepProximity(p,s.q);
 const approx=p.graphRead?'≈ ':'',unknown='Not documented';
 const price=knownPrice(p)?money(purchasePrice(p)):'Request quote',flow=fmt(s.q)+' m³/h';
 let markup='<article class="candidate"><div class="candidate-top"><div><div class="kicker">'+primary+'</div><div class="candidate-title">'+esc(p.manufacturer)+' '+esc(p.model)+'</div><div class="candidate-sub">'+esc(p.family||'Centrifugal pump')+(p.region?' · '+esc(p.region):'')+' · '+esc(p.rpm?fmt(p.rpm,0)+' rpm':'Speed not stated')+'</div></div>'+pumpImage(p)+tag(r.status)+'</div><div class="candidate-body"><div class="metrics spec-grid">'+metric('Design flow',flow,fmt(s.q/GPM_M3H,1)+' US gpm')+metric('Head at duty',r.h==null?unknown:fmt(r.h,2)+' m',r.excess==null?'':pct(r.excess)+' excess')+metric('Pump efficiency',r.eta==null?unknown:approx+pct(r.eta*100))+metric('Shaft power',r.shaft==null?unknown:approx+fmt(r.shaft,3)+' kW')+metric('NPSH required',r.n==null?unknown:approx+fmt(r.n,2)+' m')+metric('Motor rating',finite(p.motorKw)?fmt(p.motorKw,2)+' kW':unknown)+metric('Annual electricity',r.annual==null?unknown:'≈ '+money(r.annual))+metric('Purchase price',price,knownPrice(p)?purchaseOffer(p).seller+' · '+purchaseOffer(p).retrieved:f.budget!=null?'Budget unverified':'')+'</div>';
 const related=extraData.UNMATCHED_OFFERS.filter(o=>o.manufacturer.toLowerCase()===p.manufacturer.toLowerCase()&&o.partNumber.toLowerCase()===p.model.toLowerCase());
 if(related.length)markup+='<details class="check-details"><summary>Potential seller listings ('+related.length+')</summary><p class="help">Unverified exact order code or winding; not used as purchase price or budget evidence.</p>'+related.map(o=>'<p>'+href(o.url,o.seller)+' · '+esc(o.currency+' '+o.amount.toLocaleString())+' · '+esc(o.kind==='estimate'?'Quote-only list reference':'Published listing')+'<br>'+esc(o.includedEquipment)+' · '+esc(o.retrieved)+'</p>').join('')+'</details>';
 if((p.offers||[]).length||p.price!=null)markup+='<details class="check-details"><summary>Purchase offers and pricing evidence ('+(p.offers||[]).length+')</summary>'+((p.offers||[]).map(o=>'<p>'+href(o.url,o.seller)+' · '+esc(o.kind==='quote'?'Request quote':o.currency+' '+o.amount.toLocaleString())+' · '+esc(o.kind)+' · '+esc(o.condition)+' · '+esc(o.availability)+' · '+esc(o.retrieved)+'<br>'+esc(o.partNumber)+' · '+esc(o.includedEquipment)+' · '+esc(o.configurationMatch==='verified'?'Exact configuration documented':'Configuration unverified')+'</p>').join(''))+(p.price!=null?'<p>Legacy imported price is unverified and excluded from budget filtering.</p>':'')+'<p class="help">Prices are snapshots, not purchase guarantees; shipping, tax and installation excluded unless explicitly documented.</p></details>';
 if(bep)markup+='<p class="bep-line"><b>BEP proximity:</b> '+pct(bep.percent)+' of published BEP flow ('+fmt(bep.flow)+' m³/h); at design flow.</p>';
 markup+='<section class="selection-assessment"><h3>Selection assessment</h3><p class="rank-reason">'+esc(rankReason(candidates,index,s.priority))+'</p><ul class="assessment-list">';
 if(r.pass.includes('Published head meets required duty within allowance.'))markup+='<li class="assessment-pass"><span aria-hidden="true">✓</span> Meets required head at target flow</li>';
 if(r.pass.includes('NPSHa exceeds selected NPSH margin.'))markup+='<li class="assessment-pass"><span aria-hidden="true">✓</span> Passes preliminary NPSH screening (minimum '+fmt(r.need)+' m)</li>';
 if(r.pass.includes('Shaft power with selected reserve fits motor.'))markup+='<li class="assessment-pass"><span aria-hidden="true">✓</span> Shaft load fits motor with entered reserve</li>';
 markup+='</ul><details class="verification-details"><summary class="assessment-warning"><span aria-hidden="true">⚠</span> '+r.unknown.length+' additional checks require verification</summary>'+list(r.unknown)+'</details>';
 if(r.status==='conditional')markup+='<p class="scope-note">Conditional match, not a confirmed recommendation.</p>';
 if(f.budget!=null&&!knownPrice(p))markup+='<p class="assessment-warning">⚠ Purchase price unknown; budget compliance unverified.</p>';
 if(s.priority==='ownership'&&r.lifecycle==null)markup+='<p class="assessment-warning">⚠ Total ownership cost unavailable.</p>';
 if(finite(r.lifecycle))markup+='<p class="scope-note">Estimated ownership over '+esc(s.years)+' years: '+money(r.lifecycle)+' (undiscounted; excludes installation and financing).</p>';
 if(r.notes.length)markup+='<div class="operating-notes"><strong>Operating considerations</strong>'+list(conciseOperatingNotes(r.notes))+'</div>';
 markup+='</section><details class="check-details"><summary>Performance graph and data details</summary>'+chart(r,s)+'<p class="help">'+esc(p.sourceNote||'Imported manufacturer data; verify source and applicability.')+'</p></details><details class="check-details"><summary>Passed checks ('+r.pass.length+')</summary>'+list(r.pass,'pass')+'</details><div class="source-line">'+href(p.source,'Manufacturer datasheet / performance data ↗')+' · '+esc(p.sourceDate||'Date not supplied')+'</div></div></article>';
 return markup;
}
function alt(r,i,f){
 const p=r.p;let trade='Head surplus '+pct(r.excess);
 if(r.nMargin!=null)trade+=' · NPSH margin '+fmt(r.nMargin,1)+' m';
 if(f.budget!=null||knownPrice(p))trade+=' · Purchase '+(knownPrice(p)?money(purchasePrice(p)):'price unknown');
 const cost=finite(r.annual)?(p.graphRead?'≈ ':'')+money(r.annual)+' / yr':'Energy cost unknown';
 return '<button class="option" data-pick="'+i+'"><div class="option-name"><strong>'+esc(p.manufacturer)+' '+esc(p.model)+'</strong><span>'+esc(r.status==='checked'?'Entered checks passed':'Conditional')+'</span></div><span>'+esc(trade)+'</span><span class="option-cost">'+esc(cost)+'</span><span>View details →</span></button>'
}
function render(){
 if(!last){$('results').innerHTML='<div class="empty"><div class="target-symbol">◎</div><h3>Ready to compare pumps</h3><p>Enter your duty and run the selector.</p></div>';$('export').disabled=true;return}
 const {s,r,f,m}=last,top=r.candidates[selected],checked=r.candidates.filter(x=>x.status==='checked').length;
 let html='<div class="duty-summary">'+(!top?'<span>Design flow <strong>'+fmt(s.q)+' m³/h</strong> ('+fmt(s.q/GPM_M3H,1)+' gpm)</span>':'')+'<span>Target head <strong>'+fmt(s.H)+' m</strong> ('+fmt(s.H/FT_M,1)+' ft)</span><span>NPSH available <strong>'+(finite(s.N)?fmt(s.N)+' m':'Unknown')+'</strong></span></div>';
 html+=filterDescription(f,m);
 if(dirty)html+='<div class="callout amber"><strong>Inputs changed.</strong> Select Find pumps to refresh these results.</div>';
 if(!m.eligible.length&&f.budget!=null&&m.unknown&&!f.includeUnknown)html+='<div class="callout amber"><strong>No documented price within these filters.</strong> '+m.unknown.toLocaleString()+' records have unknown purchase prices. Select “Include unpriced pumps” to review those options, but verify quotes before making a budget decision.</div>';
 if(!m.eligible.length&&!(f.budget!=null&&m.unknown&&!f.includeUnknown))html+='<div class="callout amber"><strong>No local catalog entries match your filters.</strong> Adjust the type, brand or budget, or use the available live manufacturer lookup.</div>';
 if(!checked&&!top&&m.eligible.length)html+='<div class="callout amber"><strong>No fully documented hydraulic match.</strong> No pump is recommended from best-efficiency-point records alone. Change the duty or import more applicable manufacturer curves.</div>';
 if(top){html+=candidate(top,s,selected,f,r.candidates);if(r.candidates.length>1){
 const indexes=[...r.candidates.keys()].filter(i=>i!==selected);
 html+='<details class="alternatives"><summary>Other potential options ('+indexes.length+')</summary><p class="help">Compare tradeoffs; select a model to see its summary.</p><div class="compare-grid">'+indexes.slice(0,6).map(i=>alt(r.candidates[i],i,f)).join('')+'</div>';
 if(indexes.length>6)html+='<details class="end-details"><summary>View remaining '+(indexes.length-6)+' configurations</summary><div class="table-scroll"><table><thead><tr><th>Configuration</th><th>Head</th><th>Energy / yr</th><th></th></tr></thead><tbody>'+indexes.slice(6).map(i=>{const a=r.candidates[i];return '<tr><td>'+esc(a.p.manufacturer)+' '+esc(a.p.model)+'</td><td>'+fmt(a.h)+' m</td><td>'+money(a.annual)+'</td><td><button class="text-button" data-pick="'+i+'">View</button></td></tr>'}).join('')+'</tbody></table></div></details>';
 html+='</details>';
 }}
 html+='<div class="result-meta"><b>'+r.candidates.length+' curve candidates · '+r.leads.length+' BEP leads</b><span>'+r.all.length.toLocaleString()+' records searched</span></div>';
 if(s.pipeResults){html+='<details class="end-details"><summary>Hydraulic calculations</summary>'+s.pipeResults.map((x,i)=>'<p class="help">'+(i?'Discharge':'Suction')+': '+fmt(x.head,2)+' m friction/fitting loss, velocity '+fmt(x.v,2)+' m/s, Re '+fmt(x.re,0)+', Darcy f '+fmt(x.f,4)+(x.transition?' (transition flow: friction factor uncertain)':'')+'.</p>').join('')+'<p class="help">Static elevation: '+fmt(s.z)+' m · pressure difference: '+fmt((s.destP-s.sourceP)*1000/(s.rho*G))+' m · minimum required hydraulic power: '+fmt(s.hydraulicKw,3)+' kW.</p></details>'}
 if(r.leads.length){html+='<details class="end-details"><summary>Best-efficiency-point catalog leads ('+r.leads.length+')</summary><p class="lead-sub">These records are ranked by closeness of the published BEP to the requested flow and head only. PEI is not pump efficiency. Optional reported BEP efficiency is shown as a separate field, and neither value is used for duty-point electricity estimation.</p><div class="table-scroll"><table><thead><tr><th>Model</th><th>BEP flow / head</th><th>Deviation</th><th>Reported BEP η / PEI</th><th>Source</th></tr></thead><tbody>'+r.leads.slice(0,100).map(x=>'<tr><td><b>'+esc(x.p.manufacturer)+' '+esc(x.p.model)+'</b><br>'+esc(x.p.rpm||'')+' rpm · '+esc(x.p.configuration||'Configuration not specified')+'<br>'+esc(x.p.mode||'')+'</td><td>'+fmt(x.p.bepQ)+' m³/h<br>'+fmt(x.p.bepH)+' m</td><td>Q '+pct(x.dq)+'<br>H '+pct(x.dh)+'</td><td>'+(finite(x.p.bepEfficiency)?pct(x.p.bepEfficiency*100):'Not reported')+'<br>PEI '+fmt(x.p.pei)+'</td><td>'+href(x.p.source)+'</td></tr>').join('')+'</tbody></table></div><p class="help">Missing: complete H–Q, duty-point motor/efficiency/NPSHr, operating bounds, materials, temperatures, pressures and availability. Obtain vendor curves before considering these models. '+(f.budget!=null?'Unpriced BEP leads are not confirmed within the purchase budget.':'')+'</p></details>';}
 if(r.rejected.length){html+='<details class="end-details"><summary>Screened-out records ('+r.rejected.length+')</summary><p class="help">A screening exclusion does not mean a pump can never work. It means the entered conditions fail one or more checks, fall outside supplied curve points, or the BEP is not close enough for this initial search. Showing first 100.</p><div class="table-scroll"><table><thead><tr><th>Model</th><th>Reason</th></tr></thead><tbody>'+r.rejected.slice(0,100).map(x=>'<tr><td>'+esc(x.p.manufacturer)+' '+esc(x.p.model)+'</td><td>'+esc(x.fail.join(' '))+'</td></tr>').join('')+'</tbody></table></div></details>'}
 html+='<p class="scope-note">Verify availability, materials, installation, surge and plant safety before purchase. <button class="text-button" id="result-catalog">View sources or add data</button>.</p>';
 $('results').innerHTML=html;$('export').disabled=false;
 $('results').querySelectorAll('[data-pick]').forEach(b=>b.addEventListener('click',()=>{selected=Number(b.dataset.pick);render();$('results-heading').scrollIntoView({behavior:'smooth',block:'start'})}));$('result-catalog').onclick=()=>{$('catalog-dialog').showModal()};
}
function run(){
 cascadeNonce++;$('cascade-results').innerHTML='';$('cascade-run').disabled=false;
 $('error').hidden=true;try{const s=gather(),f=readFilters(),m=filterCatalog(loaded,f);last={s,f,m,r:rank(m.eligible,s)};dirty=false;selected=0;render()}
 catch(e){$('error').textContent=e.message;$('error').hidden=false;if(last){dirty=true;render()}}
}
function download(filename,t,type='text/plain'){
 const blob=new Blob([t],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),500);
}
function csvcell(v){let s=String(v??'');if(/^[=+@\-]/.test(s)&&!/^[-+]?[0-9]+(?:\.[0-9]+)?$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function exportResults(){
 if(!last)return;const {s,r,f}=last;
 const header=['Manufacturer','Model','Status','Duty Q m3/h','Required head m','Pump head at duty m','Excess %','NPSHa m','NPSHr m','Shaft kW','Electric kW','Annual electricity USD','Purchase price USD','Purchase budget USD','Budget status','BEP Q m3/h','BEP head m','Reported BEP efficiency %','PEI','Driver','Controls','Checks passed','Unverified','Screened out reasons','Source','Source note'];
 const rows=[header,...[...r.candidates,...r.leads,...r.rejected].map(x=>[x.p.manufacturer,x.p.model,x.status,s.q,s.H,x.h,x.excess,s.N,x.n,x.shaft,x.electricKw,x.annual,knownPrice(x.p)?purchasePrice(x.p):null,f.budget,f.budget==null?'No budget':knownPrice(x.p)?'Within entered budget':'Unverified price',x.p.bepQ,x.p.bepH,finite(x.p.bepEfficiency)?x.p.bepEfficiency*100:null,x.p.pei,x.p.driver,x.p.controls,(x.pass||[]).join('; '),(x.unknown||[]).join('; '),(x.fail||[]).join('; '),x.p.source,x.p.sourceNote])];
 download('pumppicker-screening.csv',rows.map(row=>row.map(csvcell).join(',')).join('\r\n'),'text/csv');
}
async function importFile(file,type){
 if(!file)return;try{assert(file.size<=50*1024*1024,'File exceeds the 50 MB local import limit.');const data=type==='csv'?importDOE(await file.text()):importCurves(await file.text());loaded=mergeCatalog(loaded,data.pumps);updateCatalog();$('import-message').textContent='Imported '+data.pumps.length.toLocaleString()+' valid records; '+data.skipped+' skipped. '+loaded.length.toLocaleString()+' total loaded after deduplication.';run();}
 catch(e){$('import-message').textContent='Import failed: '+e.message}
}
$('system-form').addEventListener('submit',e=>{e.preventDefault();run();if($('error').hidden)$('results-heading').scrollIntoView({behavior:'smooth',block:'start'})});
$('system-form').addEventListener('input',e=>{if(e.target.id==='example'||e.target.id==='filter-brand-search')return;if(e.target.dataset.selectAll)filterChoices(e.target.dataset.selectAll).forEach(el=>el.checked=e.target.checked);if(e.target.id.startsWith('filter-'))refreshFilterPreview();cascadeNonce++;$('cascade-results').innerHTML='';$('cascade-run').disabled=false;if(last&&!dirty){dirty=true;render()}});
$('filter-brand-search').addEventListener('input',filterBrandList);
$('reset-filters').addEventListener('click',()=>{for(const id of ['filter-brand','filter-type'])$(id).querySelectorAll('input').forEach(el=>el.checked=false);$('filter-brand-search').value='';$('filter-budget').value='';$('filter-unknown').checked=false;filterBrandList();refreshFilterPreview();run()});
$('example').addEventListener('change',()=>setExample($('example').value));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{setMode(b.dataset.mode);cascadeNonce++;$('cascade-results').innerHTML='';$('cascade-run').disabled=false;if(last){dirty=true;render()}}));
function fluidHint(){
 const needsProps=$('fluid').value==='custom'||val('temp')!==20;
 $('fluid-name-wrap').hidden=$('fluid').value!=='custom';
 $('fluid-hint').textContent=needsProps?'Different liquid or temperature: update density, viscosity and vapor pressure for piping. Properties are not estimated automatically.':'Water at 20°C assumed. Other properties in Advanced settings.';
 $('fluid-hint').classList.toggle('fluid-warning',needsProps);
 if(needsProps)$('advanced-settings').open=true;
}
$('fluid').addEventListener('change',fluidHint);$('temp').addEventListener('change',fluidHint);
$('qUnit').addEventListener('change',()=>{const nu=$('qUnit').value;changeUnits('q',qUnit,nu,GPM_M3H);qUnit=nu});
$('hUnit').addEventListener('change',()=>{const nu=$('hUnit').value;changeUnits('h',hUnit,nu,FT_M);changeUnits('npsha',hUnit,nu,FT_M);hUnit=nu;$('npshUnit').textContent=nu==='us'?'ft':'m'});
$('catalog-open').onclick=()=>{$('catalog-dialog').showModal()};$('guide-open').onclick=()=>{$('guide').showModal()};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('catalog-filter').addEventListener('input',renderCatalog);$('export').onclick=exportResults;
$('csvImport').addEventListener('change',e=>{importFile(e.target.files[0],'csv');e.target.value=''});
$('jsonImport').addEventListener('change',e=>{importFile(e.target.files[0],'json');e.target.value=''});
$('reset-catalog').onclick=()=>{loaded=catalog.slice();updateCatalog();$('import-message').textContent='Restored built-in source snapshot.';run()};
$('download-csv').onclick=()=>download('doe-template.csv','Brand Name(s),Individual Model Number,Basic Model Number,BEP Flow GPM,BEP Head Ft,Pump Energy Index,Nominal Speed of Rotation,Operating Mode,Equipment Family,Pump Configuration\r\n','text/csv');
$('download-schema').onclick=()=>download('curve-template.json',JSON.stringify({pumps:[],instructions:'Populate pumps with manufacturer-sourced records, in SI. The schema below is an empty field guide, not a pump. See README for optional and required fields.',fieldGuide:{kind:'curve',manufacturer:'',model:'',source:'https://',sourceDate:'',family:'',fluid:'clean-water or custom',fluidName:'',rpm:null,hz:null,phase:null,voltages:[],referenceDensity:null,referenceViscosity:null,minTempC:null,maxTempC:null,minAmbientC:null,maxAmbientC:null,motorKw:null,motorEfficiency:null,maxGaugeBar:null,shutoffH:null,aorMinQ:null,aorMaxQ:null,porMinQ:null,porMaxQ:null,bepQ:null,peakShaftKw:null,partNumber:'',provenance:{url:'https://',retrieved:'',method:'numerical-table',location:'',reuse:'unknown'},offers:[],price:null,annualMaintenance:null,casing:'',impeller:'',wettedMaterials:'',curve:[{q:null,h:null,npsh:null,shaftKw:null,eff:null}]}},null,2),'application/json');
function cascadeRender(result,req,s,f){
 const lead=result.accepted[0];let html='<div class="callout"><strong>Live manufacturer response</strong>'+esc(result.searched??'Unknown')+' Cascade models searched · '+result.resultCount+' ranked results returned · '+result.accepted.length+' pass the available bowl-duty checks. Requested '+fmt(req.flow,1)+' US gpm / '+fmt(req.head,2)+' ft bowl head. '+href(req.url,'API source ↗')+'</div>';
 if(f.budget!=null)html+='<div class="callout amber"><strong>Purchase budget unverified.</strong> Cascade does not publish prices through this API. Results are shown only because unpriced pumps are allowed.</div>';
 if(result.bad.length)html+='<div class="callout amber">Discarded '+result.bad.length+' incomplete or inconsistent API rows. No manufactured substitute data.</div>';
 if(!lead)html+='<div class="callout amber"><strong>No eligible bowl result.</strong> The API returned no configuration passing available duty checks, or the request is outside its catalog coverage.</div>';
 if(lead){
 const motor=req.opts.motorHp==null?'Not entered':fmt(req.opts.motorHp,1)+' hp';
 const rankMetric=s.priority==='suction'&&lead.nMargin!=null?'largest known bowl NPSH margin':s.priority==='head'?'closest returned bowl head':'lowest modeled bowl electricity cost';
 const bowlReason='Ranked #1 of '+result.accepted.length+' eligible bowl results'+(result.accepted.length>1?' by '+rankMetric+' (ties may use the secondary ranking metric).':'.');
 html+='<article class="candidate cascade-lead"><div class="candidate-top"><div><div class="kicker">LEADING BOWL CANDIDATE</div><div class="candidate-title">Cascade '+esc(lead.model_id)+'</div><div class="candidate-sub">'+esc(lead.speed_rpm)+' rpm · '+esc(lead.stages)+' stage(s)</div></div><span class="badge">Bowl only · conditional</span></div><div class="candidate-body"><div class="metrics spec-grid">'+metric('Design flow',fmt(req.flow,1)+' US gpm')+metric('Bowl head at duty',fmt(lead.head_ft_water,2)+' ft',lead.match)+metric('Bowl efficiency',pct(lead.efficiency_percent))+metric('Bowl shaft power',fmt(lead.brake_horsepower_hp,1)+' hp')+metric('NPSH required',fmt(lead.npshr_ft_water,1)+' ft')+metric('Motor rating (entered)',motor)+metric('Annual bowl electricity','≈ '+money(lead.annual))+metric('Purchase price','Request quote',f.budget!=null?'Budget unverified':'')+'</div>';
 html+='<p class="bep-line"><b>BEP proximity:</b> '+pct(req.flow/lead.bep_flow_gpm*100)+' of vendor-reported BEP flow at this design duty.</p><section class="selection-assessment"><h3>Selection assessment</h3><p class="rank-reason">'+esc(bowlReason)+'</p><ul class="assessment-list"><li class="assessment-pass">✓ Meets requested bowl-head allowance</li>'+(lead.nMargin!=null?'<li class="assessment-pass">✓ Passes entered bowl NPSH margin</li>':'')+(req.opts.motorHp!=null?'<li class="assessment-pass">✓ Bowl shaft load fits entered motor reserve</li>':'')+'</ul><details class="verification-details"><summary class="assessment-warning">⚠ '+lead.unknown.length+' checks require verification</summary>'+list(lead.unknown)+'</details><p class="scope-note">Bowl-only estimate; excludes column/shaft/bearing and drive losses. Full pump sizing and actual costs unverified.</p></section><details class="check-details"><summary>Performance graph and data details</summary><p class="help">The API supplies a single selected bowl duty, not a complete H–Q curve. System/operating-point intersection cannot be predicted from this response. '+href(req.url+'&format=xlsx&rank='+lead.rank,'Download manufacturer performance data ↗')+'.</p></details><p class="source-line">'+href(req.url+'&format=xlsx&rank='+lead.rank,'Manufacturer performance data ↗')+'</p></div></article>';
 if(result.accepted.length>1)html+='<details class="alternatives"><summary>Other Cascade options ('+(result.accepted.length-1)+')</summary>';
 if(result.accepted.length>1)html+='<div class="table-scroll" style="max-height:420px"><table><thead><tr><th>Model / speed</th><th>Bowl head</th><th>Bowl η / BHP</th><th>NPSHr / margin</th><th>BEP flow %</th><th>Source</th></tr></thead><tbody>'+result.accepted.slice(1).map(v=>'<tr><td><b>'+esc(v.model_id)+'</b>'+'<br>'+esc(v.speed_rpm)+' rpm · '+esc(v.stages)+' stage(s) · '+fmt(v.impeller_diameter_in,2)+' in</td><td>'+fmt(v.head_ft_water,2)+' ft<br>'+esc(v.match)+'</td><td>'+pct(v.efficiency_percent)+'<br>'+fmt(v.brake_horsepower_hp,1)+' hp</td><td>'+fmt(v.npshr_ft_water,1)+' ft<br>'+(v.nMargin==null?'NPSHa unknown':fmt(v.nMargin,1)+' ft margin')+'</td><td>'+pct(v.percent_of_bep)+'</td><td>'+href(req.url+'&format=xlsx&rank='+v.rank,'Vendor XLSX ↗')+'</td></tr>').join('')+'</tbody></table></div></details>';
 }
 if(result.rejected.length)html+='<details class="end-details"><summary>Excluded API candidates ('+result.rejected.length+')</summary>'+list(result.rejected.map(v=>v.model_id+': '+v.fail.join(' ')),'fail')+'</details>';
 $('cascade-results').innerHTML=html;
}
async function cascadeRun(){
 let s,req,f,nonce=++cascadeNonce;
 try{s=gather();f=readFilters();filterCatalog([],f);assert(cascadeFilterAllowed(f),'Cascade is excluded by the selected brand, pump type or known-price budget filter. Adjust the filters to allow this live manufacturer.');req=cascadeRequest(s,{lossFt:opt('cascadeLoss'),npshaFt:opt('cascadeNpsha'),motorHp:opt('cascadeMotor'),rpm:opt('cascadeSpeed')});}
 catch(e){$('cascade-results').innerHTML='<div class="callout red">'+esc(e.message)+'</div>';return}
 $('cascade-run').disabled=true;$('cascade-results').innerHTML='<p class="help">Searching the documented manufacturer API…</p>';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
 try{
  const response=await fetch(req.url,{method:'GET',credentials:'omit',signal:controller.signal});
  if(!response.ok)throw Error('Manufacturer returned HTTP '+response.status+'.');
  const payload=await response.json(),result=parseCascadeResponse(payload,req,s);
  if(nonce!==cascadeNonce)return;cascadeRender(result,req,s,f);
 }catch(e){if(nonce!==cascadeNonce)return;$('cascade-results').innerHTML='<div class="callout amber"><strong>Live manufacturer lookup unavailable.</strong>'+esc(e.message)+' No cached example or invented result has been substituted. Try the '+href('https://cascadepump.app/','manufacturer selector')+' directly.</div>'}
 finally{clearTimeout(timer);if(nonce===cascadeNonce)$('cascade-run').disabled=false}
}
$('cascade-run').addEventListener('click',cascadeRun);
for(const id of ['cascadeLoss','cascadeNpsha','cascadeMotor','cascadeSpeed'])$(id).addEventListener('input',()=>{cascadeNonce++;$('cascade-results').innerHTML='';$('cascade-run').disabled=false});
updateCatalog();setExample('water');
