/* A same-origin cache for already-public RP snapshots. No identifiers or credentials. */
(() => {
 'use strict';
 const PATH='/jjungteogi-updates/ranks.js', NAME='jjung-static-rp-v2';
 const TTL=300000, MAX=100000, PAUSE=30000;
 const periods=new Set(['rp-today','rp-week','rp-month']);
 const allowed=['assists','display_name','job','kills','rank','score','server'].join(',');
 const clean=(v,n)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n&&!/[\u0000-\u001F\u007F]/u.test(v);
 let memory=null, pending=null;
 function safe(raw) {
  if(typeof raw!=='string'||raw.length>MAX)throw Error('rank snapshot size');
  const m=raw.match(/^\s*window\.RANKS\s*=\s*([\s\S]+?);\s*$/);
  if(!m)throw Error('rank snapshot format');
  const v=JSON.parse(m[1]);
  if(!Array.isArray(v)||v.length!==3||new Set(v.map(a=>a?.p)).size!==3)throw Error('rank snapshot periods');
  return v.map(x=>{
   const d=x?.data,t=Date.parse(d?.updated_at);
   if(!periods.has(x?.p)||!clean(d?.period_key,40)||!Number.isFinite(t)||t>Date.now()+60000||!Array.isArray(d?.rows)||d.rows.length>50)throw Error('rank snapshot');
   const ids=new Set();
   for(const e of d.rows){
    if(!e||typeof e!=='object'||Object.keys(e).sort().join()!==allowed
      ||!Number.isInteger(e.rank)||e.rank<1||e.rank>50||ids.has(e.rank)
      ||!Number.isSafeInteger(e.score)||e.score<=0
      ||!Number.isSafeInteger(e.kills)||e.kills<0||!Number.isSafeInteger(e.assists)||e.assists<0
      ||!clean(e.display_name,80)||!clean(e.server,40)||!(e.job===null||e.job===''||clean(e.job,24)))throw Error('rank row');
    ids.add(e.rank);
   }
   return {p:x.p,data:{period_key:d.period_key,updated_at:d.updated_at,rows:d.rows}};
  });
 }
 function warm() {
  const now=Date.now();
  const fresh=s=>s&&Number.isSafeInteger(s.at)&&s.at<=now&&now-s.at<TTL;
  if(fresh(memory))return memory.text;
  try{
   const raw=localStorage.getItem(NAME);
   if(!raw||raw.length>MAX+1000)return null;
   const v=JSON.parse(raw);
   if(fresh(v)){safe(v.text);memory=v;return v.text;}
  }catch{}
  return null;
 }
 async function fill(){
  const cached=warm();if(cached!==null)return cached;
  if(document.hidden)throw Error('rank page hidden');
  try{
   const last=Number(localStorage.getItem(NAME+'-attempt'));
   if(last&&last<=Date.now()&&Date.now()-last<PAUSE)throw Error('rank refresh cooling down');
  }catch(e){if(e.message==='rank refresh cooling down')throw e;}
  try{localStorage.setItem(NAME+'-attempt',String(Date.now()));}catch{}
  const url=new URL(PATH,location.origin);
  const r=await fetch(url,{credentials:'omit',cache:'no-cache',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
  if(!r.ok||Number(r.headers.get('content-length')||0)>MAX)throw Error('rank snapshot unavailable');
  const text='window.RANKS='+JSON.stringify(safe(await r.text()))+';';
  memory={at:Date.now(),text};
  try{localStorage.setItem(NAME,JSON.stringify(memory));}catch{}
  return text;
 }
 function fetchText() {
  const hit=warm();if(hit!==null)return Promise.resolve(hit);
  if(pending)return pending;
  let callbackEntered=false;
  const run=()=>{
   if(!navigator.locks?.request)return fill();
   return navigator.locks.request(NAME, {signal:AbortSignal.timeout(12000)},()=>{
    callbackEntered=true;
    return fill();
   }).catch(e=>{if(callbackEntered||e?.name==='AbortError'||e?.name==='TimeoutError')throw e;return fill();});
  };
  pending=Promise.resolve().then(run).finally(()=>{pending=null;});
  return pending;
 }
 window.JjungPublicRankFeed=Object.freeze({fetchText});
})();
