/* Only public read endpoints; owner preview character snapshot stays private. */
(() => {
 const origin='https://sunwoqdno.github.io/jjungteogi-updates';
 const rankSnapshot=origin+'/ranks.js';
 let rankInFlight=false,scheduleInFlight=false,rankChecked=-Infinity;
 const scheduleUI=()=>{
 const old=$('serverSelect').value, rs=$('rankServer').value;
 servers=[...new Set(SCHEDULE.matching.groups.flatMap(g=>[g.west,g.east]))].sort((a,b)=>a.localeCompare(b,'ko'));
 $('serverSelect').innerHTML=options(servers,'서버 선택');$('serverSelect').value=servers.includes(old)?old:'네자칸';
 $('rankServer').innerHTML=options(servers,'전체 서버');$('rankServer').value=servers.includes(rs)?rs:'전체 서버';
 const officialLink=document.querySelector('#schedule .abyss-match-panel .section-title a');
 const officialSource=SCHEDULE.matching.source;
 if(officialLink&&typeof officialSource==='string'&&/^https:\/\/aion2\.plaync\.com\/ko-kr\/board\/(?:cm_story|update|notice)\/view\?articleId=[a-f0-9]{24}$/.test(officialSource))officialLink.href=officialSource;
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
 const rankPeriods=['rp-today','rp-week','rp-month'];
 function renderRankStatus(){
  for(const [id,p] of [['homePodium','rp-week'],['rankPodium',period]]){
   const podiumNode=$(id);if(!podiumNode)continue;
   let status=$(id+'SnapshotStamp');
   if(!status){status=document.createElement('p');status.id=id+'SnapshotStamp';status.className='sub';podiumNode.after(status);}
   const t=Date.parse(RANKS.find(x=>x.p===p)?.data?.updated_at);
   status.textContent=Number.isFinite(t)?'집계 기준 '+new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(t):'집계 기준 미확인';
  }
 }
 function parseRankSnapshot(text){
  const match=/^\s*window\.RANKS\s*=\s*(\[[\s\S]*\])\s*;?\s*$/.exec(text);
  if(!match||text.length>100000)throw Error('rank snapshot format');
  const feed=JSON.parse(match[1]);
  if(feed.length!==3||new Set(feed.map(x=>x?.p)).size!==3||!rankPeriods.every(p=>feed.some(x=>x?.p===p)))throw Error('rank snapshot periods');
  return feed.map(({p,data})=>{
   if(!data||!Number.isFinite(Date.parse(data.updated_at))||!Array.isArray(data.rows)||data.rows.length>50)throw Error('rank snapshot shape');
   const seen=new Set();
   for(const x of data.rows){
    if(!x||!Number.isSafeInteger(x.rank)||x.rank<1||x.rank>50||seen.has(x.rank)||!Number.isSafeInteger(x.score)||x.score<0||
       typeof x.display_name!=='string'||typeof x.server!=='string')throw Error('rank snapshot row');
    seen.add(x.rank);
   }
   return {p,data:{...data,rows:[...data.rows].sort((a,b)=>a.rank-b.rank)}};
  });
 }
 async function pullRanks(){
  if(window.JJUNG_RANK_PAUSED===true||document.hidden||rankInFlight)return;
  const current=document.querySelector('.page:not(.hidden)')?.id||'home';
  if(!JjungLiveContract.rankTargets(current,period).length)return;
  if(Date.now()-rankChecked<300000)return;
  rankChecked=Date.now();rankInFlight=true;
  try{
   const raw=window.JjungPublicRankFeed?await window.JjungPublicRankFeed.fetchText():await fetch(rankSnapshot,{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error('rank snapshot fetch');return r.text();});
   const snapshot=parseRankSnapshot(raw);
   const previous=RANKS;
   const next=JjungLiveContract.individuallyMerge(previous,snapshot,rankPeriods);
   const changed=rankPeriods.some(p=>JSON.stringify(previous.find(v=>v.p===p)?.data?.rows)!==JSON.stringify(next.find(v=>v.p===p)?.data?.rows));
   window.RANKS=next;
   if(changed){podium($('homePodium'),rows('rp-week'));rank();window.dispatchEvent(new Event('jjung-data-refresh'));}
   renderRankStatus();
  }catch{renderRankStatus();}finally{rankInFlight=false;}
 }
 const serverInput=$('serverSelect');
 try{const saved=localStorage.getItem('jjung-server-pref');if(servers.includes(saved))serverInput.value=saved;}catch{}
 serverInput.addEventListener('change',()=>{try{if(servers.includes(serverInput.value))localStorage.setItem('jjung-server-pref',serverInput.value);else localStorage.removeItem('jjung-server-pref');}catch{}});
 scheduleUI();renderRankStatus();pullSchedule();pullRanks();setInterval(pullSchedule,300000);setInterval(pullRanks,300000);document.querySelectorAll('[data-period]').forEach(b=>b.addEventListener('click',()=>{renderRankStatus();void pullRanks();}));
 window.addEventListener('hashchange',pullRanks);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){void pullRanks();}});
})();
