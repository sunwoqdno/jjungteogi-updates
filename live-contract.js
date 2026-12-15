/* Read-only normalization and rollback guard for privately displayed feeds. */
((root)=>{
'use strict';
const PERIODS=['rp-today','rp-week','rp-month'], validString=(x,max)=>typeof x==='string'&&x.length>0&&x.length<=max;
const validServer=x=>validString(x,32)&&x===x.trim()&&/^[\p{L}\p{N} _-]+$/u.test(x);
const validTime=x=>typeof x==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(x);
const DAY=86400000;
const validDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const validTimestamp=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]\+09:00$/.test(x)&&validDay(x.slice(0,10));
function matchRange(matching){
 const start=matching?.effectiveFrom;
 if(!validTimestamp(start))return null;
 const from=Date.parse(start);
 if(matching.effectiveUntil===undefined||matching.effectiveUntil===null)return {from,until:from+7*DAY,limited:true};
 const end=matching.effectiveUntil;
 if(!validTimestamp(end))return null;
 const until=Date.parse(end);
 if(until<=from||until>from+90*DAY)return null;
 return {from,until,limited:false};
}
function safeSchedule(candidate,previous){
 if(!candidate||candidate.schemaVersion!==1||candidate.region!=='KR'||candidate.timezone!=='Asia/Seoul'||!validDay(candidate.verifiedAt))return null;
 const old=Date.parse(previous?.matching?.effectiveFrom), start=matchRange(candidate.matching)?.from, groups=candidate.matching?.groups;
 if(!Number.isFinite(start)||(Number.isFinite(old)&&start<old)||(validDay(previous?.verifiedAt)&&candidate.verifiedAt<previous.verifiedAt)||!Array.isArray(groups)||!groups.length||groups.length>100)return null;
 const servers=new Set(),groupIds=new Set();
 for(const g of groups){
  if(!g||!Number.isSafeInteger(g.group)||g.group<1||groupIds.has(g.group)||!validServer(g.west)||!validServer(g.east)||g.west===g.east||servers.has(g.west)||servers.has(g.east)||![1,2,3].includes(g.slot))return null;
  groupIds.add(g.group);servers.add(g.west);servers.add(g.east);
 }
 const events=candidate.events, ids=new Set();
 if(!Array.isArray(events)||!events.length||events.length>60)return null;
 for(const e of events){
  if(!e||!validString(e.id,32)||!/^[a-z0-9_-]+$/.test(e.id)||ids.has(e.id)||!validString(e.name,120)||!Array.isArray(e.days)||e.days.some(d=>!Number.isInteger(d)||d<0||d>6)||!e.days.length||e.days.length>7)return null;
  if(e.groupTimes!==undefined&&(!Array.isArray(e.groupTimes)||e.groupTimes.length!==3||!e.groupTimes.every(validTime)))return null;
  if(e.times!==undefined&&(!Array.isArray(e.times)||e.times.length>24||!e.times.every(validTime)))return null;
  if(!e.groupTimes&&!e.times)return null;
  ids.add(e.id);
 }
 if(!ids.has('artifact'))return null;
 const official=new Map((previous?.matching?.groups||[]).map(g=>[g.west+'\t'+g.east,g.officialGroup]));
 const preserveOfficial=start===old;
 return {...candidate,matching:{...candidate.matching,groups:groups.map(g=>({...g,...(preserveOfficial&&official.get(g.west+'\t'+g.east)?{officialGroup:official.get(g.west+'\t'+g.east)}:{})}))}};
}
function rankTargets(page,period){
 if(page==='intel')return [...PERIODS];
 if(page==='ranking')return [PERIODS.includes(period)?period:'rp-week'];
 return page==='home'||page===''?['rp-week']:[];
}
function individuallyMerge(previous,received,requested=PERIODS){
 return PERIODS.map(period=>{
  const prior=previous.find(x=>x.p===period);if(!requested.includes(period))return prior||null;const next=received.find(x=>x.p===period);
  const old=Date.parse(prior?.data?.updated_at), stamp=Date.parse(next?.data?.updated_at);
  if(!next||!Number.isFinite(stamp)||(Number.isFinite(old)&&stamp<old))return prior?{...prior,live:false}:null;
  return {...next,live:true};
 }).filter(Boolean);
}
const api={safeSchedule,individuallyMerge,matchRange,rankTargets};
if(typeof module==='object')module.exports=api;else root.JjungLiveContract=api;
})(typeof window!=='undefined'?window:null);
