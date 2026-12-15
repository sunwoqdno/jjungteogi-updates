/* Only public read endpoints; owner preview character snapshot stays private. */
(() => {
 const origin='https://sunwoqdno.github.io/jjungteogi-updates';
 const endpoint='https://tqhrhrkkucdnrvotmdea.supabase.co/functions/v1/jjung-rank-beta';
 let rankInFlight=false,rankPending=false,scheduleInFlight=false;const rankChecked=new Map();
 const scheduleUI=()=>{
 const old=$('serverSelect').value, rs=$('rankServer').value;
 servers=[...new Set(SCHEDULE.matching.groups.flatMap(g=>[g.west,g.east]))].sort((a,b)=>a.localeCompare(b,'ko'));
 $('serverSelect').innerHTML=options(servers,'서버 선택');$('serverSelect').value=servers.includes(old)?old:'네자칸';
 $('rankServer').innerHTML=options(servers,'전체 서버');$('rankServer').value=servers.includes(rs)?rs:'전체 서버';
 schedule(); window.JjungRenderAbyssMatchBoard?.();
 };
 async function pullSchedule(){
  if(document.hidden||scheduleInFlight)return;scheduleInFlight=true;
  try{const r=await fetch(origin+'/data/schedule.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();
   const x=JjungLiveContract.safeSchedule(await r.json(),SCHEDULE);if(!x)throw Error();
   window.SCHEDULE=x;scheduleUI();
   window.dispatchEvent(new Event('jjung-data-refresh'));
  }catch{scheduleUI();}finally{scheduleInFlight=false;}
 }
 async function pullRanks(){
  if(document.hidden)return;
  const current=document.querySelector('.page:not(.hidden)')?.id||'home',now=Date.now();
  const targets=JjungLiveContract.rankTargets(current,period).filter(p=>now-(rankChecked.get(p)||0)>=55000);
  if(!targets.length)return;
  if(rankInFlight){rankPending=true;return;}rankInFlight=true;
  for(const p of targets)rankChecked.set(p,now);
  try{
   const results=await Promise.allSettled(targets.map(async p=>{
    const r=await fetch(endpoint+'?period='+p,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();
    const d=await r.json();if(!Array.isArray(d.rows))throw Error();
    d.rows=d.rows.filter(x=>Number.isSafeInteger(x.rank)&&x.rank>=1&&x.rank<=50&&Number.isSafeInteger(x.score)&&x.score>=0&&typeof x.display_name==='string'&&typeof x.server==='string').sort((a,b)=>a.rank-b.rank).slice(0,50);
    return {p,data:d};
   }));
   window.RANKS=JjungLiveContract.individuallyMerge(RANKS,results.filter(x=>x.status==='fulfilled').map(x=>x.value),targets);
   podium($('homePodium'),rows('rp-week'));rank();window.dispatchEvent(new Event('jjung-data-refresh'));
  }finally{rankInFlight=false;if(rankPending){rankPending=false;void pullRanks();}}
 }
 const serverInput=$('serverSelect');
 try{const saved=localStorage.getItem('jjung-server-pref');if(servers.includes(saved))serverInput.value=saved;}catch{}
 serverInput.addEventListener('change',()=>{try{if(servers.includes(serverInput.value))localStorage.setItem('jjung-server-pref',serverInput.value);else localStorage.removeItem('jjung-server-pref');}catch{}});
 scheduleUI();pullSchedule();pullRanks();setInterval(pullSchedule,300000);setInterval(pullRanks,60000);document.querySelectorAll('[data-period]').forEach(b=>b.addEventListener('click',()=>{void pullRanks();}));
 window.addEventListener('hashchange',pullRanks);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){void pullRanks();}});
})();
