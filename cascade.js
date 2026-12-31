/* Read-only documented Cascade manufacturer API adapter. No curve reconstruction.
   https://cascadepump.app/llms.txt — source checked 2026-12-31.
   The data returned are bowl results, not complete assembled pump performance. */
// The browser loads engine.js first. CommonJS uses the same engine helpers.
const cascadeUtil=typeof module!=='undefined'?require('./engine.js'):null;
const cAssert=cascadeUtil?((ok,msg)=>{if(!ok)throw Error(msg)}):assert;
const cFinite=cascadeUtil?Number.isFinite:finite;
const cPositive=x=>cFinite(x)&&x>0;
const cGPM=cascadeUtil?cascadeUtil.GPM_M3H:GPM_M3H;
const cFT=cascadeUtil?cascadeUtil.FT_M:FT_M;
const cG=cascadeUtil?cascadeUtil.G:G;
const CASCADE_BASE='https://cascadepump.app/api/public/select';
function cascadeRequest(s,opts){
 cAssert(s.fluid==='clean-water'&&s.solids===0,'Cascade live screening currently supports clean water without solids only.');
 cAssert(cFinite(opts.lossFt)&&opts.lossFt>=0,'Enter the estimated column/head/elbow loss in feet (zero only if genuinely negligible).');
 cAssert(opts.npshaFt===null||cFinite(opts.npshaFt)&&opts.npshaFt>=0,'Bowl NPSHa must be nonnegative or unknown.');
 cAssert(opts.motorHp===null||cPositive(opts.motorHp),'Motor shaft rating must be cPositive or unknown.');
 const flow=Number((s.q/cGPM).toFixed(3)),head=Number((s.H/cFT+opts.lossFt).toFixed(3)),sg=Number((s.rho/1000).toFixed(4));
 cAssert(flow>=1500&&flow<=130000&&head>=3&&head<=110,'Requested bowl duty is outside Cascade’s advertised 1,500–130,000 US gpm and 3–110 ft screening range.');
 const params=new URLSearchParams({flow:String(flow),head:String(head),flow_unit:'gpm',head_unit:'ft',sg:String(sg),limit:'25'});
 if(cPositive(opts.rpm))params.set('rpm',String(opts.rpm));
 return {url:CASCADE_BASE+'?'+params,flow,head,sg,opts};
}
function parseCascadeResponse(payload,request,s){
 cAssert(payload&&payload.request&&payload.computed&&Array.isArray(payload.results),'Unexpected Cascade response; no selection displayed.');
 const r=payload.request,c=payload.computed;
 const close=(a,b,t=.002)=>cFinite(a)&&Math.abs(a-b)<=t;
 cAssert(close(r.flow,request.flow)&&close(r.head,request.head)&&close(r.sg,request.sg,.00011)&&r.flow_unit==='gpm'&&r.head_unit==='ft'&&close(c.flow_gpm,request.flow,.01)&&close(c.head_ft_water,request.head,.01),'Cascade returned different duty/units than requested; discarded response.');
 cAssert(payload.results.length<=25,'Unexpected response size.');
 const accepted=[],rejected=[],bad=[];
 for(const [index,v] of payload.results.entries()){
  if(!v||typeof v.model_id!=='string'||v.manufacturer!=='Cascade Pump'||!close(v.design_flow_gpm,request.flow,.02)||![v.head_ft_water,v.brake_horsepower_hp,v.efficiency_percent,v.speed_rpm,v.stages,v.impeller_diameter_in,v.bep_flow_gpm].every(cPositive)||v.efficiency_percent>100||!cFinite(v.npshr_ft_water)||v.npshr_ft_water<0||!['exact','near-miss','trimmed'].includes(v.match)||!cFinite(v.percent_of_bep)){bad.push(index+1);continue}
  if(cPositive(request.opts.rpm)&&v.speed_rpm!==request.opts.rpm){bad.push(index+1);continue}
  const fail=[],unknown=['Bowl-only manufacturer result: column, discharge elbow, shaft/bearing losses, and actual assembled efficiency require vendor confirmation.','Full H–Q, efficiency, NPSHr, POR/AOR, shutoff, minimum flow and maximum shaft load curves were not returned with this API result.','Materials/seals, pressure and temperature limits, supply/motor/drive compatibility, installation/submergence, and quotation/availability must be confirmed.'];
  const headError=(v.head_ft_water/request.head-1)*100;
  // Use 0.01 ft allowance only for stated response precision, not to accept a near miss.
  if(v.head_ft_water+0.01<request.head)fail.push('Returned bowl head is below the requested bowl head.');
  if(headError>s.excessPct)fail.push('Head excess exceeds the selected allowance.');
  const nMin=Math.max(v.npshr_ft_water*s.npshRatio,v.npshr_ft_water+s.npshExtra/cFT);
  const nMargin=request.opts.npshaFt===null?null:request.opts.npshaFt-v.npshr_ft_water;
  if(nMargin===null)unknown.push('NPSHa at the bowl is not supplied; cavitation margin cannot be assessed.');
  else if(request.opts.npshaFt<nMin)fail.push('NPSHa at bowl fails the entered minimum margin.');
  const shaftKw=v.brake_horsepower_hp*.745699872,hydraulicKw=s.rho*cG*(request.flow*cGPM/3600)*(v.head_ft_water*cFT)/1000;
  const implied=hydraulicKw/shaftKw;
  if(implied>1.03||Math.abs(implied-v.efficiency_percent/100)>.05){bad.push(index+1);continue}
  if(request.opts.motorHp===null)unknown.push('No motor shaft nameplate entered.');
  else if(v.brake_horsepower_hp*(1+s.motorReserve/100)>request.opts.motorHp)fail.push('Bowl brake horsepower plus reserve alone exceeds the entered motor rating.');
  else unknown.push('Bowl shaft load fits entered nameplate with reserve, but assembled peak load still needs vendor verification.');
  if(v.match==='near-miss')unknown.push('Manufacturer marked this a near-miss; contact factory for confirmation.');
  if(v.note)unknown.push(String(v.note).slice(0,500));
  const annual=shaftKw/s.motorEfficiency*s.hours*s.rate,record={...v,rank:index+1,headError,nMin,nMargin,shaftKw,annual,fail,unknown,status:fail.length?'reject':'conditional'};
  (fail.length?rejected:accepted).push(record);
 }
 accepted.sort((a,b)=>s.priority==='suction'?(b.nMargin??-Infinity)-(a.nMargin??-Infinity)||a.annual-b.annual:s.priority==='head'?Math.abs(a.headError)-Math.abs(b.headError)||a.annual-b.annual:a.annual-b.annual||Math.abs(a.headError)-Math.abs(b.headError));
 return {accepted,rejected,bad,searched:cFinite(c.catalog_models_searched)?c.catalog_models_searched:null,resultCount:payload.results.length};
}
if(typeof module!=='undefined')module.exports={cascadeRequest,parseCascadeResponse};
