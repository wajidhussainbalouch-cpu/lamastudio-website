/* Shared display policy for practice e-sheets. Authorization remains in the existing school API. */
(function(root){
'use strict';
function classKey(value){
 const v=String(value??'').trim().toLowerCase().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)>1775?c.charCodeAt(0)-1776:c.charCodeAt(0)-1632)).replace(/[\s._-]+/g,'');
 const aliases={'ix':'9','x':'10','xi':'11','xii':'12','firstyear':'11','1styear':'11','secondyear':'12','2ndyear':'12','hssc1':'11','hssc2':'12','ssc1':'9','ssc2':'10','matricpart1':'9','matricpart2':'10','interpart1':'11','interpart2':'12','نہم':'9','دہم':'10','گیارہویں':'11','بارہویں':'12'};
 const clean=v.replace(/^(?:class|grade|std|جماعت)/,'').replace(/^(\d+)(?:st|nd|rd|th)$/,'$1');
 return aliases[clean]||clean;
}
function eligible(school,options,students){
 school=school||{};
 const norm=v=>String(v||'').toLowerCase().replace(/[^a-z]/g,'');
 const levels=['high','highschool','highersecondary','highersecondaryschool','secondary','secondaryschool','college','academy'];
 if([school.level,school.institutionType,school.type,school.privateSub].some(v=>levels.includes(norm(v))))return true;
 let configured=[];try{const p=JSON.parse(school.offeredClassesJson||'[]');if(Array.isArray(p))configured=p}catch(_){}
 const all=[...configured,...(Array.isArray(options)?options:[]),...(Array.isArray(students)?students.map(s=>s.class):[])];
 if(all.some(v=>['9','10','11','12'].includes(classKey(typeof v==='object'&&v?v.class||v.name||v.className:v))))return true;
 // Legacy academy registrations do not always expose institutionType in the profile API.
 return /\b(?:academy|college)\b/i.test(String(school.name||''))||/اکیڈمی|کالج/.test(String(school.name||''));
}
root.LamaESheet={classKey,eligible};
})(globalThis);
