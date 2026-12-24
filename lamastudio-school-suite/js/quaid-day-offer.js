/* Quaid Day 2026 offer. Use only server-issued registration timestamps in the approval inbox.
   Existing authenticated subscription API stores a finite Trial (not the indefinite Free type). */
(function(root){
'use strict';
const START=Date.parse('2026-12-24T19:00:00Z');
const END=Date.parse('2026-12-25T19:00:00Z');
const REF='QUAID-DAY-2026';
function timestamp(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value))return NaN;
  return Date.parse(value);
}
function active(now=Date.now()){return Number.isFinite(now)&&now>=START&&now<END;}
function eligible(application){return !!application&&active(timestamp(application.requestedAt));}
function dates(createdAt){
  const t=timestamp(createdAt);
  if(!Number.isFinite(t))throw Error('The server did not return a valid school activation timestamp.');
  const start=new Date(t+5*3600000).toISOString().slice(0,10);
  const anniversary=new Date(start+'T00:00:00Z');
  anniversary.setUTCFullYear(anniversary.getUTCFullYear()+1);
  const end=new Date(anniversary.getTime()-86400000).toISOString().slice(0,10);
  return {type:'Trial',start,end,price:'0',reference:REF,notes:'Quaid Day 2026 — one year free from school activation. Standard renewal applies after expiry.'};
}
function applied(sub){return !!sub&&sub.reference===REF;}
function confirmed(sub,expected){
  return applied(sub)&&sub.type==='Trial'&&String(sub.start||'').slice(0,10)===expected.start&&String(sub.end||'').slice(0,10)===expected.end&&['','0'].includes(String(sub.price??''));
}
function isInitialTrial(school){
  const s=school&&school.subscription;
  const a=Date.parse(s?.start||''), b=Date.parse(s?.end||'');
  return !!s&&s.type==='Trial'&&!s.reference&&!s.notes&&!s.paidAt&&(s.price==null||s.price==='')&&Number.isFinite(a)&&Number.isFinite(b)&&b>a&&b-a<=31*86400000;
}
async function grant(application,schoolId,readSchools,saveSubscription){
  if(!eligible(application)||!schoolId)throw Error('Application is not eligible for the 25 December offer.');
  const find=async()=>{const schools=await readSchools();const school=schools.find(s=>String(s.schoolId)===String(schoolId));if(!school||school.status!=='Active'||String(school.adminEmail||'').toLowerCase()!==String(application.adminEmail||'').toLowerCase())throw Error('Verify the active school and application email before granting the offer.');return school;};
  const school=await find(), expected=dates(school.createdAt);
  if(confirmed(school.subscription,expected))return {already:true,details:expected};
  if(applied(school.subscription)||!isInitialTrial(school))throw Error('Subscription was already changed or is not the standard trial. Review it manually; no overwrite was made.');
  const saved=await saveSubscription(schoolId,expected);
  if(confirmed(saved?.subscription,expected))return {already:false,details:expected};
  const reloaded=await find();
  if(!confirmed(reloaded.subscription,expected))throw Error('The free subscription could not be verified; review the school subscription before retrying.');
  return {already:false,details:expected};
}
function label(sub){return applied(sub)?'Quaid Day — 1 year free':(sub?.type||'Unclassified');}
function refreshPublic(){
  const show=active();
  document.querySelectorAll('[data-quaid-day-offer]').forEach(node=>{node.hidden=!show;});
  const plan=document.getElementById('plan');
  if(plan&&document.querySelector('[data-quaid-day-registration]')){
    const trial=plan.querySelector('option[value="Trial"]');
    if(show){if(trial)trial.textContent='Quaid Day — 1 year free';plan.value='Trial';plan.disabled=true;}
    else{if(trial)trial.textContent='Trial';plan.disabled=false;}
  }
}
const offer={START,END,REF,active,eligible,dates,applied,confirmed,isInitialTrial,grant,label};
if(typeof module==='object'&&module.exports)module.exports=offer;
else{root.LamaQuaidOffer=offer;if(typeof document!=='undefined'){
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',refreshPublic);else refreshPublic();
  setInterval(refreshPublic,30000);
  document.addEventListener('visibilitychange',refreshPublic);
}}
})(typeof globalThis==='object'?globalThis:this);
