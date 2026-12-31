// Data transcribed from the manufacturer's numerical tables (not fitted from graphs).
const PED = 'https://www.pedrollo.com/wp-content/uploads/schede-tecniche/EN/F4_EN-datasheet_60Hz.pdf';
const DOE = 'https://www.regulations.doe.gov/certification-data/CCMS-4-Pumps_-_General_Pumps.html';
const catalog = [];
function group(size, page, flowLmin, rows) {
  for (const [suffix, motorKw, heads] of rows) {
    catalog.push({
      kind:'curve', manufacturer:'Pedrollo', model:'F4-'+size+suffix,
      family:'End-suction centrifugal', source:PED+'#page='+page,
      sourceDate:'2026-12-31', sourceNote:'60 Hz F4 datasheet, numerical performance table. Published H–Q points only; NPSH and efficiency plots require separate verification.',
      rpm:1750, hz:60, phase:3, voltages:[220,380], fluid:'clean-water',
      maxTempC:90, minTempC:0, maxAmbientC:40, minAmbientC:-10,
      maxGaugeBar:10, motorKw, casing:'Cast iron', impeller:/^(32\/160|32\/200|40\/160|40\/200|50\/125|50\/160)/.test(size)?'Brass':'Cast iron',
      curve:heads.map((h,i)=>({q:flowLmin[i]*0.06,h})),
    });
  }
}
group('32/160',3,[50,75,100,125,150,180,200,225],[
 ['B',.37,[7.5,7.3,6.9,6.5,6,5.1,4.5]],['A',.37,[9,8.8,8.4,8,7.5,6.6,6,5]]]);
group('32/200',3,[50,100,150,200,250],[
 ['B',.75,[12.5,12,11.2,10.3,9]],['A',1.1,[14,13.6,12.8,11.9,10.5]]]);
group('32/200',4,[50,70,90,110,130,150,160],[
 ['BH',.75,[11.3,11.1,10.8,10.5,10,9.2]],['AH',.75,[13.8,13.6,13.3,12.8,12.2,11.5,11]]]);
group('32/250',4,[50,75,100,125,150,175,220,250,270],[
 ['C',1.1,[18.4,18.1,17.8,17.5,17,16.4,15]],['B',1.5,[21.7,21.5,21.2,20.9,20.4,19.8,18.5,17.4]],['A',2.2,[23.8,23.6,23.4,23,22.6,22.1,20.8,19.6,18.7]]]);
group('40/160',5,[50,100,150,200,250,300,320,350],[
 ['B',.37,[7.5,7.4,7,6.4,5.4,4.1,3.5]],['A',.55,[9,8.9,8.7,8.1,7.1,5.8,5.3,4.5]]]);
group('40/200',5,[50,100,150,200,250,300,350],[
 ['B',.75,[11.5,11.4,11,10.4,9.5,8.5,7]],['A',1.1,[13.8,13.6,13.2,12.7,12,11.1,10]]]);
group('40/250',6,[50,100,150,200,250,300,350,400],[
 ['C',1.1,[15.5,15.2,15,14.5,13.6,12.9,11.5,10]],['B',1.5,[17.5,17.2,17,16.5,16,15,13.5,12]],['A',2.2,[22,21.9,21.5,21,20.2,19.2,18.2,17]]]);
group('50/125',7,[150,200,250,300,350,400,450,500,550,600],[
 ['B',.55,[5,5,4.9,4.7,4.5,4.2,3.8,3.3,2.7,2]],['A',.55,[6,5.9,5.8,5.6,5.4,5.1,4.7,4.2,3.7,3]]]);
group('50/160',7,[150,200,250,300,350,400,450,500,550,600,650,700],[
 ['B',.75,[8,7.8,7.7,7.5,7.2,6.9,6.5,5.9,5.3,4.6,3.8]],['A',1.1,[9.3,9.2,9.1,8.9,8.7,8.4,8,7.4,6.8,6.2,5.4,4.5]]]);
group('50/200',8,[200,300,400,500,600,700,800,850,900],[
 ['C',1.5,[11,11,10.8,10.3,9.8,9,8,7.5]],['B',2.2,[13,13,12.8,12.4,11.9,11.1,10.1,9.5]],['A',2.2,[15,15,14.9,14.6,14.1,13.5,12.5,12,11.2]],['AR',3,[17,17,16.9,16.7,16.2,15.5,14.5,14,13.2]]]);
group('50/250',8,[150,200,250,300,350,400,450,500,550,600,650,700],[
 ['D',1.1,[12.5,12.3,12,11.5,11.1,10.5,9.8,8.8,7.8,6.5,5]],['C',1.5,[14,13.9,13.6,13.2,12.8,12,11.2,10.2,9.2,8,6.6,5]],['B',2.2,[18,17.9,17.6,17.2,16.8,16.2,15.5,14.8,14,13,11.8,10.5]],['A',2.2,[20,19.9,19.7,19.5,19,18.5,18,17.2,16.2,15.3,14.2,13]],['AR',3,[23.5,23.4,23.2,23,22.6,22.1,21.6,21,20,19,18,17]]]);
group('65/125',9,[300,400,500,600,700,800,900,1000,1100,1200],[
 ['B',.75,[4.7,4.7,4.6,4.5,4.3,4.1,3.8,3.4,3]],['A',1.1,[5.7,5.7,5.6,5.5,5.4,5.2,5,4.7,4.4,4]]]);
group('65/160',9,[300,400,500,600,700,800,900,1000,1100,1200],[
 ['C',1.1,[8,8,7.9,7.7,7.5,7.2,6.7,6.2,5.5]],['B',1.5,[9.1,9.1,9,8.8,8.6,8.3,7.8,7.3,6.6,5.7]],['A',2.2,[10.1,10.1,10.1,9.9,9.7,9.4,9,8.5,7.8,7]]]);
group('80/160',11,[300,400,600,800,1000,1200,1400,1600,1800,2000],[
 ['D',1.5,[6.3,6.3,6.3,6.1,5.8,5.4,4.8,4.2,3.4,2.5]],['C',2.2,[7.5,7.5,7.4,7.3,6.9,6.5,6,5.4,4.6,3.8]],['B',2.2,[8.8,8.8,8.8,8.6,8.3,7.9,7.4,6.7,5.9,5]],['A',3,[10,10,10,9.8,9.5,9.1,8.6,8,7.2,6.2]]]);
group('80/200',11,[300,400,600,800,1000,1200,1400,1600,1800,1900],[
 ['B',4,[14,13.9,13.7,13.4,13,12.5,11.7,10.6,9]],['A',5.5,[15.5,15.5,15.4,15.2,14.8,14.5,13.7,12.8,11.5,10.5]]]);
group('80/250',12,[300,400,600,800,1000,1200,1400,1600,1800,1950],[
 ['B',5.5,[19.5,19.5,19.5,19.2,18.7,17.9,16.7,15.3,13.5]],['A',7.5,[22,22,22,21.9,21.6,21,20,18.5,16.5,15]]]);
// Exact public DOE export supplied by project owner (normalized record fields, no inferred curves).
const DOE_SNAPSHOT = typeof module!=='undefined' ? require('./doe-data.js').DOE_RECORDS : DOE_RECORDS;
for(const r of DOE_SNAPSHOT){
 const [manufacturer,model,basicModel,family,rpm,mode,configuration,bepQGpm,bepHFt,pei,bepEfficiency,impellerMm,stages,driver,controls,alternate]=r;
 catalog.push({kind:'bep',manufacturer,model,basicModel,family,rpm,mode,configuration,bepQGpm,bepHFt,bepQ:bepQGpm*.22712470704,bepH:bepHFt*.3048,pei,bepEfficiency,impellerMm,stages,driver,controls,alternate,source:DOE,sourceDate:'2026-12-31',sourceNote:'DOE certification export downloaded December 31, 2026. Published BEP data only. No stock or duty-point performance guarantee.'});
}
if(typeof module!=='undefined') module.exports={catalog,PED,DOE};
// Approximate readings from the manufacturer NPSH and P2 plots, pages 3 and 5.
// Head values above remain exact transcriptions. Readings rounded to plot precision;
// not certified measurements. Uncertainties below are conservative screening allowances,
// not guaranteed error bounds. POR/AOR, actual BEP and shutoff not inferred.
function graph(model, npsh, kw) {
 const p=catalog.find(x=>x.manufacturer==='Pedrollo'&&x.model==='F4-'+model);
 p.curve.forEach((v,i)=>{v.npsh=npsh[i];v.shaftKw=kw[i]});
 p.graphRead=true; p.npshAllowanceM=.4; p.powerAllowanceFraction=.08; p.referenceDensity=998;
 p.sourceNote='Tabulated H–Q; approximate NPSH and shaft power read from the same datasheet plot. Values are estimates, not manufacturer-certified digital curves. Verify against original plots.';
}
graph('32/160B',[1.4,1.4,1.5,1.7,2.1,2.9,3.8],[.19,.215,.24,.256,.272,.285,.29]);
graph('32/160A',[1.4,1.4,1.5,1.7,2.1,2.9,3.8,5.45],[.235,.267,.29,.316,.335,.35,.36,.36]);
graph('32/200B',[1.7,2,2.5,3.3,4.3],[.41,.497,.577,.644,.705]);
graph('32/200A',[1.7,2,2.5,3.3,4.3],[.46,.58,.678,.745,.799]);
graph('40/160B',[1.7,1.7,1.9,2.4,3.4,4.8,5.5],[.22,.27,.311,.345,.37,.39,.395]);
graph('40/160A',[1.7,1.7,1.9,2.4,3.4,4.8,5.5,7],[.28,.34,.388,.43,.46,.485,.493,.5]);
graph('40/200B',[1.5,1.6,1.9,2.3,2.8,3.5,4.1],[.41,.49,.55,.61,.65,.70,.73]);
graph('40/200A',[1.5,1.6,1.9,2.3,2.8,3.5,4.1],[.49,.60,.70,.78,.86,.92,.96]);
// EBARA 60 Hz catalog tables, currently linked by its regional product page.
// Region-specific voltage/model offering; purchasing availability needs confirmation.
const EBARA='https://www.ebara.com/content/dam/ebara/local-sites/ebco/common/product-detail/spanish/pdf/catalogo-comercial-2CDXL.pdf';
function ebaraGroup(series,page,flows,rows){
 for(const [model,kw,single,hs] of rows){
  for(const phase of single?[3,1]:[3]){
   const name=series+(phase===1?'M':'')+' '+model;
   let voltages=phase===3?[220,380,460]:(series==='CDX'&&kw<=.75?[110,115,220,230]:[220,230]);
   catalog.push({kind:'curve',manufacturer:'EBARA',model:name,family:series==='CDX'?'Stainless end-suction centrifugal':'Stainless two-impeller centrifugal',
    source:EBARA+'#page='+page,sourceDate:'2026-12-31',sourceNote:'Numerical 60 Hz table from EBARA regional CDX/2CDX catalogue. Region-specific older publication; confirm current local model and voltage. No NPSH or efficiency values inferred.',
    region:'Regional catalogue (Colombia); confirm local distribution',hz:60,rpm:3450,phase,voltages,motorKw:kw,fluid:'clean-water',
    casing:'Stainless steel 304',impeller:'Stainless steel 304',minTempC:0,maxTempC:series==='2CDX'||model.startsWith('70/')?60:90,maxGaugeBar:8,
    curve:hs.flatMap((h,i)=>h==null?[]:[{q:flows[i]*.06,h}])});
  }
 }
}
ebaraGroup('CDX',5,[20,50,80,90,120,140,160,180,220,250],[
 ['70/076',.55,true,[22.2,20,17.5,16.5]],['70/106',.75,true,[31,28.6,26]],['70/156',1.1,true,[43.5,40.2,36.3]],
 ['120/106',.75,true,[null,21.8,20.2,19.7,18.1,16.8,15.5,14]],['120/156',1.1,true,[null,29.8,28.3,27.7,26.2,25,23.5]],
 ['120/206',1.5,true,[null,43.2,41,40.4,38.2,36.8,35.5]],['200/156',1.1,true,[null,null,20.8,20.4,19.4,18.6,17.8,17,15.2,13.5]],
 ['200/206',1.5,true,[null,null,30,29.5,28.6,27.9,27.2,26.3,24.6,23]],['200/306',2.2,false,[null,null,35.5,35.1,34,33.3,32.5,31.6,29.8,28.3]]]);
ebaraGroup('2CDX',10,[20,40,60,90,100,120,140,160,190,240,250],[
 ['70/106',.75,true,[41,38.1,34.6,28.5]],['70/206',1.5,true,[58.5,55.5,51.5,44,40.5]],['70/306',2.2,true,[63.5,60.5,56.5,49,45.5]],
 ['120/206',1.5,false,[null,50.5,48.5,45,44,41.5,38.6,35.6,30]],['120/306',2.2,false,[null,60,58,54.5,53.5,51,48.5,45.5,41]],
 ['120/406',3,false,[null,73,70,66,64.5,62,59,56,51]],['200/406',3,false,[null,null,60,58,57,55.5,54,52.5,50,45,43.5]],
 ['200/406R',3,false,[null,null,53.5,51.5,51,49.5,47.5,46,43,37.9,36.5]],['200/506',4,false,[null,null,74,72,71,69.5,68,66,63.5,58.5,57.5]]]);
// Additional validated numerical tables and separately tracked unmatched price observations.
const extraData=typeof module!=='undefined'?require('./generated-data.js'):{EXTRA_CURVES,UNMATCHED_OFFERS};
catalog.push(...extraData.EXTRA_CURVES);
