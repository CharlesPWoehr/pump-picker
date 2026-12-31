const test=require('node:test'),assert=require('node:assert/strict');
const E=require('./engine'),{catalog}=require('./catalog');
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t, a+' not close to '+b);
const base={mode:'direct',q:9,h:10.5,npsha:7,suctionTotalAbs:null,fluid:'clean-water',fluidName:'',temp:20,ambient:20,hz:60,phase:3,voltage:220,solids:0,rho:998,mu:1.002,atmosP:101.325,npshRatio:1.3,npshExtra:.6,excessPct:15,motorReserve:10,bepWindow:35,hours:6000,rate:.12,motorEfficiency:.85,years:10,requireMaterial:'',priority:'energy'};
const S=over=>E.system({...base,...over});
const pump=catalog.find(p=>p.model==='F4-40/200B');
const bep=catalog.find(p=>p.kind==='bep');
const emptyPipe={length:0,diameter:50,roughness:0,k:0};
test('every bundled manufacturer or DOE record passes validation',()=>{assert.equal(catalog.length,28182);assert.equal(catalog.filter(p=>p.kind==='curve').length,194);assert.equal(catalog.filter(p=>p.graphRead).length,8);catalog.forEach(E.validateCatalog)});
test('SI conversions',()=>{near(100*E.GPM_M3H,22.712470704);near(100*E.FT_M,30.48)});
test('head interpolation exact and between tabulated points',()=>{near(E.interp(pump.curve,9,'h'),11);near(E.interp(pump.curve,10.5,'h'),10.7)});
test('never extrapolates H-Q',()=>{assert.equal(E.interp(pump.curve,2,'h'),null);assert.equal(E.interp(pump.curve,22,'h'),null)});
test('missing efficiency stays unknown',()=>assert.equal(E.interp(pump.curve,10,'eff'),null));
test('laminar Darcy factor is 64/Re',()=>{let x=E.pipeLoss(.1,{length:11,diameter:40,roughness:0,k:0},998,10);near(x.f,64/x.re)});
test('minor loss from velocity head',()=>{let x=E.pipeLoss(3,{length:0,diameter:40,roughness:.045,k:4},998,1);near(x.head,4*x.v*x.v/(2*E.G))});
test('turbulent Swamee Jain formula',()=>{let x=E.pipeLoss(9,{length:21,diameter:40,roughness:.045,k:0},998,1);near(x.f,.25/Math.log10(.045/(3.7*40)+5.74/x.re**.9)**2)});
test('zero flow means zero friction',()=>assert.equal(E.pipeLoss(0,emptyPipe,998,1).head,0));
test('invalid pipe rejected',()=>assert.throws(()=>E.pipeLoss(9,{...emptyPipe,diameter:0},998,1)));
test('known head and hydraulic power',()=>{let s=S();near(s.H,10.5);near(s.hydraulicKw,998*E.G*9/3600*10.5/1000)});
const pipeInput={mode:'pipe',sourceP:101.325,destP:101.325,vaporP:2.339,z:6,suctionZ:.5,otherLoss:0,suction:emptyPipe,discharge:emptyPipe};
test('reservoir elevations and absolute pressure difference',()=>{let s=S({...pipeInput,destP:201.325});near(s.H,6+100000/(998*E.G));near(s.N,(101.325-2.339)*1000/(998*E.G)+.5)});
test('vapor pressure source boiling fails',()=>assert.throws(()=>S({...pipeInput,vaporP:110})));
test('negative direct head not permitted',()=>assert.throws(()=>S({h:-1})));
test('invalid water-like fluid rejected',()=>assert.throws(()=>S({mu:50})));
test('actual flow from system curve intersection in known synthetic test geometry',()=>{let s=S({...pipeInput,z:10});let p={curve:[{q:2,h:14},{q:10,h:6}]};let r=E.intersections(p,s);assert.equal(r.length,1);near(r[0].q,6);assert.equal(r[0].stable,true)});
test('default top conditional matches real published table',()=>{let r=E.rank(catalog,S());assert.equal(r.candidates[0].p.model,'F4-40/200B');assert.equal(r.candidates[0].status,'conditional');near(r.candidates[0].h,11)});
test('motor power uses actual head and measured shaft plot with density correction',()=>{let r=E.evaluate(pump,S());near(r.annual,.55/.85*6000*.12);near(r.hydraulic,998*E.G*9/3600*11/1000);near(r.eta,r.hydraulic/.55)});
test('wrong frequency and voltage rejected',()=>{let r=E.evaluate(pump,S({hz:50,voltage:460}));assert.equal(r.status,'reject');assert.ok(r.fail.some(x=>x.includes('Frequency')));assert.ok(r.fail.some(x=>x.includes('voltage')))});
test('out-of-temperature and material requirement rejected',()=>{let r=E.evaluate(pump,S({ambient:60,requireMaterial:'Stainless steel 316'}));assert.equal(r.status,'reject');assert.ok(r.fail.some(x=>x.includes('Ambient')));assert.ok(r.fail.some(x=>x.includes('material')))});
test('low head rejected',()=>assert.equal(E.evaluate(pump,S({h:14})).status,'reject'));
test('excess head threshold rejected',()=>assert.ok(E.evaluate(pump,S({h:5})).fail.some(x=>x.includes('Excess'))));
test('failed NPSH margin rejects with graph-reading allowance',()=>{let r=E.evaluate(pump,S({npsha:2}));assert.equal(r.status,'reject');assert.ok(r.fail.some(x=>x.includes('NPSH')));near(r.need,Math.max((1.9+.4)*1.3,1.9+.4+.6))});
test('unknown suction results conditional, not a pass',()=>{let r=E.evaluate(pump,S({npsha:null}));assert.equal(r.status,'conditional');assert.ok(r.unknown.some(x=>x.includes('NPSHa or')))});
test('nonpositive NPSHa fails',()=>assert.equal(E.evaluate(pump,S({npsha:0})).status,'reject'));
test('motor nameplate failure',()=>assert.ok(E.evaluate({...pump,motorKw:.15},S()).fail.some(x=>x.includes('motor')||x.includes('Motor'))));
test('solids and unsupported custom fluid fail clean-water catalog',()=>{assert.equal(E.evaluate(pump,S({solids:1})).status,'reject');assert.equal(E.evaluate(pump,S({fluid:'custom',fluidName:'Oil',mu:50})).status,'reject')});
test('BEP record never treated as curve match even at exact duty',()=>{let r=E.evaluate(bep,S({q:bep.bepQ,h:bep.bepH}));assert.equal(r.status,'lead');assert.equal(r.annual,undefined)});
test('suction priority never favors absent NPSH',()=>{let r=E.rank(catalog,S({priority:'suction'}));assert.ok(r.candidates[0].nMargin!==null)});
test('no suitable pump returns zero candidates',()=>assert.equal(E.rank(catalog,S({q:1e4,h:1e4})).candidates.length,0));
test('quoted CSV parser',()=>assert.deepEqual(E.parseCSV('a,b\r\n"x,y","wow""!"\r\n'),[['a','b'],['x,y','wow"!']]));
test('DOE header import converts US units and skips malformed records',()=>{let {pumps,skipped}=E.importDOE('Brand Name(s),Individual Model Number,BEP Flow GPM,BEP Head Ft,Pump Energy Index\r\nACME,M1,100,50,.75\r\nACME,M2,,10,.9');assert.equal(pumps.length,1);assert.equal(skipped,1);near(pumps[0].bepQ,100*E.GPM_M3H);near(pumps[0].bepH,50*E.FT_M);assert.equal(pumps[0].kind,'bep')});
test('DOE long real-format headings',()=>{let d=E.importDOE('Brand Name(s),Basic Model Number,Individual Model Number Covered by Basic Model (Bare Pump),Pump Total Head in Feet at Best Efficiency Point (BEP) and Nominal Speed as Determined in Accordance with the Test Procedure in Section 431.464,Volume per Unit Time (Flow Rate) in Gallons per Minute (gpm) at Best Efficiency Point (BEP) and Nominal Speed,A\nAllweiler,LV,40/4,136.482944,96.433365,0');assert.equal(d.pumps[0].model,'40/4')});
test('DOE unrelated CSV rejected',()=>assert.throws(()=>E.importDOE('name,stuff\nX,Y')));
test('invalid imported source rejects Javascript URL',()=>assert.throws(()=>E.validateCatalog({...pump,source:'javascript:alert(1)'})));
test('invalid curve rows and efficiency rejected',()=>{assert.throws(()=>E.validateCatalog({...pump,curve:[{q:10,h:20},{q:9,h:15}]}));assert.throws(()=>E.validateCatalog({...pump,curve:[{q:1,h:20,eff:1.5},{q:2,h:15}]}))});
test('merge deduplicates exact records',()=>assert.equal(E.mergeCatalog([pump],[pump]).length,1));
test('test fixture with full vendor fields can pass entered hydraulic checks, no final purchasing approval',()=>{const fixture={kind:'curve',manufacturer:'TEST FIXTURE',model:'NOT A REAL PUMP',source:'https://example.invalid',fluid:'clean-water',family:'test',hz:60,phase:3,voltages:[220],minTempC:0,maxTempC:100,minAmbientC:-10,maxAmbientC:50,wettedMaterials:'Steel, NBR',curve:[{q:0,h:12,npsh:1,shaftKw:.2},{q:9,h:10,npsh:2,shaftKw:.5},{q:20,h:8,npsh:3,shaftKw:.9}],referenceDensity:998,motorKw:2,peakShaftKw:1,porMinQ:7,porMaxQ:11,aorMinQ:3,aorMaxQ:18,maxGaugeBar:10,shutoffH:12,motorEfficiency:.85,bepQ:9};let r=E.evaluate(fixture,S({...pipeInput,z:10}));assert.equal(r.status,'checked');assert.ok(r.unknown.some(x=>x.includes('Confirm price')))});
const C=require('./cascade'),actual=require('./cascade-fixture.json');
const large=S({q:10000*E.GPM_M3H,h:28*E.FT_M,rho:1000,npsha:null});
const copts={lossFt:2,npshaFt:50,motorHp:125,rpm:null};
test('live adapter explicitly adds bowl losses and sends documented US units',()=>{const r=C.cascadeRequest(large,copts);assert.equal(r.flow,10000);assert.equal(r.head,30);assert.ok(r.url.includes('head_unit=ft'));assert.ok(r.url.includes('flow_unit=gpm'));});
test('Cascade validated recorded non-default API response returns genuine conditional bowl options',()=>{const r=C.parseCascadeResponse(actual,C.cascadeRequest(large,copts),large);assert.equal(r.searched,177);assert.equal(r.accepted[0].model_id,'16MF-CD4');assert.equal(r.accepted[0].status,'conditional');assert.equal(r.accepted[0].brake_horsepower_hp,92);assert.equal(r.bad.length,0)});
test('Cascade wrong echo is rejected, no homepage substitution',()=>{const req=C.cascadeRequest(large,copts);assert.throws(()=>C.parseCascadeResponse({...actual,request:{...actual.request,flow:11500,head:45}},req,large),/different duty/)});
test('Cascade insufficient bowl suction fails known candidates',()=>{const req=C.cascadeRequest(large,{...copts,npshaFt:10});const r=C.parseCascadeResponse(actual,req,large);assert.equal(r.accepted.length,0);assert.equal(r.rejected.length,2)});
test('Cascade rejects unsupported fluid/range and missing bowl losses',()=>{assert.throws(()=>C.cascadeRequest(S(),copts));assert.throws(()=>C.cascadeRequest(large,{...copts,lossFt:null}));assert.throws(()=>C.cascadeRequest({...large,fluid:'custom'},copts))});
test('Cascade malformed power is discarded',()=>{const r=C.parseCascadeResponse({...actual,results:[{...actual.results[0],brake_horsepower_hp:2}]},C.cascadeRequest(large,copts),large);assert.equal(r.bad.length,1)});
test('DOE full file retains real reported BEP efficiency independently from PEI',()=>{assert.equal(catalog.filter(p=>p.kind==='bep'&&p.bepEfficiency!=null).length,18793);assert.equal(new Set(catalog.filter(p=>p.kind==='bep').map(p=>p.manufacturer)).size,73)});
test('EBARA standard 2CDX does not pass beyond 60°C',()=>{const p=catalog.find(x=>x.manufacturer==='EBARA'&&x.model==='2CDX 120/206');assert.equal(p.maxTempC,60);const r=E.evaluate(p,S({q:9,h:35,temp:70}));assert.ok(r.fail.some(x=>x.includes('Liquid temperature')))});

test('pump type filter groups actual source family variants without inventing types',()=>{
 assert.equal(E.pumpType(pump),'End-suction centrifugal');
 assert.equal(E.pumpType({family:'End suction close-coupled'}),'End-suction centrifugal');
 assert.equal(E.pumpType({family:'Radially split, multi-stage, vertical, in-line casing diffuser'}),'Vertical multistage');
 assert.equal(E.pumpType({family:'Submersible turbine'}),'Submersible turbine');
 assert.equal(E.pumpType({}),'Unspecified type');
 const r=E.filterCatalog(catalog,{brand:'pedrollo',type:'End-suction centrifugal'});
 assert.equal(r.eligible.length,111);assert.ok(r.eligible.every(p=>p.manufacturer==='Pedrollo'));
});
test('strict purchase budget excludes unknown and over-budget records',()=>{
 const rows=[fixturePrice('A',300),fixturePrice('A',1200),{manufacturer:'A',family:'In-line',price:1},fixturePrice('B',100)];
 const r=E.filterCatalog(rows,{brand:'A',type:'In-line centrifugal',budget:1000});
 assert.equal(r.eligible.length,1);assert.equal(E.purchasePrice(r.eligible[0]),300);assert.equal(r.unknown,1);assert.equal(r.over,1);
 const u=E.filterCatalog(rows,{brand:'A',budget:1000,includeUnknown:true});
 assert.equal(u.eligible.length,2);assert.ok(u.eligible.some(p=>!E.knownPrice(p)));assert.ok(u.eligible.every(p=>!E.knownPrice(p)||E.purchasePrice(p)<=1000));
});
test('bundled records contain no documented purchase prices and no prices are inferred',()=>{
 const all=E.filterCatalog(catalog);assert.equal(all.eligible.length,28182);assert.equal(all.priced,0);
 assert.equal(E.filterCatalog(catalog,{budget:5000}).eligible.length,0);
 assert.equal(E.filterCatalog(catalog,{budget:5000,includeUnknown:true}).eligible.length,28182);
 assert.throws(()=>E.filterCatalog(catalog,{budget:-1}));
 assert.throws(()=>E.validateCatalog({...pump,price:-2}));
});
test('Cascade filter respects brand, family and missing prices',()=>{
 assert.ok(E.cascadeFilterAllowed({brand:'Cascade Pump',type:E.CASCADE_TYPE}));
 assert.ok(!E.cascadeFilterAllowed({brand:'Pedrollo'}));
 assert.ok(!E.cascadeFilterAllowed({type:'End-suction centrifugal'}));
 assert.ok(!E.cascadeFilterAllowed({budget:5000}));
 assert.ok(E.cascadeFilterAllowed({budget:5000,includeUnknown:true}));
});

test('checkbox selections use OR within a group and AND across groups',()=>{
 const rows=[{manufacturer:'A',family:'In-line'},{manufacturer:'B',family:'In-line'},{manufacturer:'B',family:'End suction close-coupled'},{manufacturer:'C',family:'Submersible turbine'},{manufacturer:'C',family:'In-line'}];
 const r=E.filterCatalog(rows,{brands:['A','B'],types:['In-line centrifugal','End-suction centrifugal']});
 assert.equal(r.eligible.length,3);assert.ok(r.eligible.every(p=>p.manufacturer!=='C'));
 assert.equal(E.filterCatalog(rows,{brands:[],types:[]}).eligible.length,5);
 assert.equal(E.filterCatalog(rows,{brands:['B','C'],types:['Submersible turbine']}).eligible.length,1);
 assert.ok(E.cascadeFilterAllowed({brands:['Pedrollo','Cascade Pump'],types:['In-line centrifugal',E.CASCADE_TYPE]}));
 assert.ok(!E.cascadeFilterAllowed({brands:['Pedrollo','Cascade Pump'],types:['In-line centrifugal']}));
});

const P=require('./presentation');
test('ranking reason describes the unchanged actual primary ranking',()=>{
 const ranked=E.rank(catalog,S({})).candidates;
 assert.match(P.rankReason(ranked,0,'energy'),/lowest modeled electricity cost/i);
 assert.match(P.rankReason(ranked,1,'energy'),/Ranked #2.*not the highest/);
 const synthetic=[{status:'conditional',excess:2,annual:200},{status:'conditional',excess:4,annual:100}];
 assert.match(P.rankReason(synthetic,0,'head'),/least excess head/i);
 const unknown=[{status:'conditional',excess:2,annual:null},{status:'conditional',excess:4,annual:null}];
 assert.match(P.rankReason(unknown,0,'energy'),/preferred metric unavailable.*least excess head/i);
});
test('prediction requires a unique stable intersection and never uses design target as operating point',()=>{
 assert.equal(P.predictedOperatingPoint({roots:[{q:12,stable:true}]},{mode:'direct',head:()=>10}),null);
 assert.equal(P.predictedOperatingPoint({roots:[{q:11,stable:false}]},{mode:'pipe',head:()=>10}),null);
 assert.equal(P.predictedOperatingPoint({roots:[{q:10,stable:true},{q:12,stable:false}]},{mode:'pipe',head:()=>10}),null);
 assert.deepEqual(P.predictedOperatingPoint({roots:[{q:11,stable:true}]},{mode:'pipe',q:9,head:q=>2+q}),{q:11,h:13});
});
test('BEP proximity uses explicit manufacturer-sourced curve data only',()=>{
 assert.equal(P.bepProximity(pump,9),null);
 assert.equal(P.bepProximity(bep,9),null);
 const documented={...pump,bepQ:10};
 assert.deepEqual(P.bepProximity(documented,9),{flow:10,percent:90});
 assert.equal(P.bepProximity({...documented,bepQ:1000},9),null);
});

test('manufacturer images only match documented curve product series, not arbitrary models',()=>{
 assert.equal(P.pumpSeriesImage(pump).series,'Pedrollo F4');
 assert.equal(P.pumpSeriesImage({kind:'curve',manufacturer:'EBARA',model:'CDXM 70/076'}).series,'EBARA CDX(L)');
 assert.equal(P.pumpSeriesImage({kind:'curve',manufacturer:'EBARA',model:'2CDX 200/406R'}).series,'EBARA 2CDX(L)');
 assert.equal(P.pumpSeriesImage({...pump,kind:'bep'}),null);
 assert.equal(P.pumpSeriesImage({...pump,model:'F4-INOX'}),null);
 assert.equal(P.pumpSeriesImage({kind:'curve',manufacturer:'Other',model:'F4-40/200B'}),null);
 assert.equal(P.pumpSeriesImage({kind:'curve',manufacturer:'Cascade Pump',model:'20MF-CD4'}),null);
});

function fixturePrice(manufacturer,amount,more={}){
 const partNumber='TEST PART';return {manufacturer,partNumber,family:'In-line',offers:[{manufacturer,partNumber,seller:'TEST SELLER',url:'https://example.invalid/offer',retrieved:'2026-12-31',kind:'published',amount,currency:'USD',condition:'new',availability:'in-stock',scope:'pump-and-motor',includedEquipment:'Test motor and pump',configurationMatch:'verified',matchEvidence:'TEST FIXTURE ONLY',reuse:'local-only',...more}]};
}
test('unconfirmed prices cannot pass a USD budget',()=>{
 for(const x of [{configurationMatch:'unverified'},{kind:'estimate'},{currency:'COP'},{condition:'unknown'},{availability:'out-of-stock'},{scope:'bare-pump'}])assert.equal(E.purchasePrice(fixturePrice('A',500,x)),null);
 assert.equal(E.purchasePrice({price:1}),null);
 assert.throws(()=>E.purchasePrice(fixturePrice('A',500,{partNumber:'WRONG'})));
});
test('multiple exact offers use lowest eligible published new complete USD offer',()=>{
 const p=fixturePrice('A',500);p.offers.push({...p.offers[0],seller:'SECOND',amount:400});p.offers.push({...p.offers[0],seller:'THIRD',amount:10,condition:'used'});
 assert.equal(E.purchasePrice(p),400);
});
test('same configuration from different document URLs deduplicates while phase and trims stay distinct',()=>{
 const more={...pump,source:'https://example.invalid/other'};
 assert.equal(E.mergeCatalog([pump],[more]).length,1);
 assert.equal(E.mergeCatalog([pump],[{...more,phase:1},{...more,impellerMm:123}]).length,3);
});
test('updated seller price supersedes prior observation; other seller remains',()=>{
 const CI=require('./catalog-integrity'),p=fixturePrice('A',500),x=p.offers[0],r=CI.mergeOffers([x],[{...x,amount:600,retrieved:'2027-01-01'},{...x,seller:'SECOND',amount:450}]);
 assert.equal(r.length,2);assert.equal(r.find(v=>v.seller===x.seller).amount,600);
});
test('generated curves have explicit provenance and no inferred missing efficiency or NPSH',()=>{
 const {EXTRA_CURVES,UNMATCHED_OFFERS}=require('./generated-data');
 assert.equal(EXTRA_CURVES.length,123);assert.equal(UNMATCHED_OFFERS.length,33);
 for(const p of EXTRA_CURVES){assert.equal(p.provenance.method,'numerical-table');assert.ok(p.curve.every(q=>q.eff==null&&q.shaftKw==null&&q.npsh==null));}
 const f=EXTRA_CURVES.find(p=>p.model==='F 32/200C');assert.equal(f.motorKw,4);near(E.interp(f.curve,6,'h'),44);near(E.interp(f.curve,27,'h'),31.5);assert.equal(f.shutoffH,46);
 const c=EXTRA_CURVES.find(p=>p.model==='4CR 80');near(E.interp(c.curve,3,'h'),28.5);near(E.interp(c.curve,3.6,'h'),22.5);
 assert.ok(UNMATCHED_OFFERS.every(o=>o.configurationMatch==='unverified'));
 assert.equal(E.mergeCatalog(catalog,[]).length,catalog.length);
});
test('submersible configuration cannot imply surface installation compatibility',()=>{
 const p=catalog.find(p=>p.model==='6SR 70G/75');let r=E.evaluate(p,S({q:12,h:105,voltage:380}));assert.ok(r.unknown.some(x=>x.includes('Submersible installation')));assert.notEqual(r.status,'checked');
});
test('invalid provenance and graph extraction without approximate flag rejected',()=>{
 const p={...pump,graphRead:false,provenance:{method:'graph-digitized',url:pump.source,retrieved:'2026-12-31',location:'test',reuse:'local-only'}};
 assert.throws(()=>E.validateCatalog(p));assert.throws(()=>E.validateCatalog({...p,graphRead:true,provenance:{...p.provenance,retrieved:'2026-02-30'}}));
});
