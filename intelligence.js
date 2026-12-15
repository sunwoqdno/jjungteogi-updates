/* Private intelligence UI. No new collection, identifiers, or diagnostic writes. */
(() => {
'use strict';
const KST=9*3600000, DAY=86400000, MIN_COHORT=3;
const {matchRange}=typeof module==='object'?require('./live-contract.js'):window.JjungLiveContract;
const JOBS=new Set(['검성','수호성','살성','궁성','마도성','정령성','치유성','호법성','권성']);
const periodLabels={'rp-today':'오늘','rp-week':'이번 주','rp-month':'이번 달'};
const n=v=>Number.isSafeInteger(v)&&v>=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fmt=v=>n(v)?v.toLocaleString('ko-KR'):'미확인';
const asDate=v=>typeof v==='string'?Date.parse(v):NaN;
const printTime=v=>Number.isFinite(v)?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(v):'미확인';
function matchFor(schedule,server,now){
 const range=matchRange(schedule?.matching);
 if(!range||now<range.from||now>=range.until)return null;
 return schedule?.matching?.groups?.find(g=>g.west===server||g.east===server)||null;
}
function nextSchedule(schedule,match,now){
 const range=matchRange(schedule?.matching);if(!match||!range)return [];
 const {from:start,until:end}=range;
 const currentKstDay=Math.floor((now+KST)/DAY)*DAY;
 const output=[];
 for(const e of schedule?.events||[]){
  if(!['artifact','nahma'].includes(e.id)||e.confidence!=='patch'||!Array.isArray(e.days))continue;
  const tm=e.groupTimes?.[match.slot-1];
  if(typeof tm!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(tm))continue;
  const [h,m]=tm.split(':').map(Number);let next=null;
  for(let i=0;i<7;i++){
   const day=currentKstDay+i*DAY,t=day-KST+(60*h+m)*60000;
   if(t<now||t<start||t>=end||!e.days.includes(new Date(day).getUTCDay()))continue;
   next=t;break;
  }
  if(next!==null)output.push({id:e.id,name:e.name,at:next});
 }
 return output.sort((a,b)=>a.at-b.at);
}
function rankingRows(ranking){
 const r=ranking?.data?.rows;
 if(!Array.isArray(r))return [];
 const seen=new Set();
 return r.filter(x=>{
  if(!n(x?.rank)||x.rank<1||x.rank>50||seen.has(x.rank)||!n(x.score))return false;
  seen.add(x.rank);return true;
 }).slice(0,50);
}
function nextArtifactHome(schedule,server,now){
 return nextSchedule(schedule,matchFor(schedule,server,now),now).find(e=>e.id==='artifact')||null;
}
// Recurring event hours do not expire when the list of matched servers changes.
function nextArtifactGroups(schedule,now){
 if(!Number.isSafeInteger(now))return [];
 const item=schedule?.events?.find(e=>e.id==='artifact'&&e.confidence==='patch');
 if(!item||!Array.isArray(item.days)||!Array.isArray(item.groupTimes))return [];
 const day0=Math.floor((now+KST)/DAY)*DAY;
 return ['A','B','C'].flatMap((group,slot)=>{
  const time=item.groupTimes[slot];
  if(typeof time!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time))return [];
  const [hour,minute]=time.split(':').map(Number);
  for(let i=0;i<=7;i++){
   const day=day0+i*DAY, at=day-KST+(60*hour+minute)*60000;
   if(at<now||!item.days.includes(new Date(day).getUTCDay()))continue;
   return [{group,time,at}];
  }
  return [];
 });
}
function assignedGroupServers(schedule,now){
 const range=matchRange(schedule?.matching);
 const names={A:[],B:[],C:[]};
 if(!range||now<range.from||now>=range.until)return names;
 for(const g of schedule.matching.groups||[]){
  const out=names['ABC'[g.slot-1]];
  if(!out)continue;
  for(const n of [g.west,g.east])if(typeof n==='string'&&n&&!out.includes(n))out.push(n);
 }
 return names;
}
function countdownText(totalMs){
 let s=Math.max(0,Math.ceil(totalMs/1000));
 const parts=[Math.floor(s/3600),Math.floor(s/60)%60,s%60];
 return parts.map(v=>String(v).padStart(2,'0')).join(':');
}
function artifactCycleExpiry(schedule,server,activeMatch,observedAt){
 const group=matchFor(schedule,server,observedAt);
 const expected=[activeMatch?.left,activeMatch?.right];
 if(!group||![group.west,group.east].every(name=>expected.includes(name)))return null;
 const next=nextArtifactHome(schedule,server,observedAt+1);
 return next&&next.at<activeMatch.endsAtMs?next.at:null;
}
function artifactPreparationAt(schedule,server,activeMatch,now){
 const group=matchFor(schedule,server,now);
 const expected=[activeMatch?.left,activeMatch?.right];
 if(!group||![group.west,group.east].every(name=>expected.includes(name)))return null;
 const event=nextArtifactHome(schedule,server,now-119999);
 return event&&event.at>=activeMatch.startsAtMs&&event.at<activeMatch.endsAtMs&&event.at<=now+300000?event.at:null;
}
function rankBuckets(ranking,server){
 const rows=rankingRows(ranking).filter(r=>r.server===server);
 if(rows.length<MIN_COHORT)return null;
 const sum=k=>{
  if(!rows.every(r=>n(r[k])))return null;
  const count=rows.reduce((s,r)=>s+r[k],0);return n(count)?count:null;
 };
 return {count:rows.length,rp:sum('score'),kills:sum('kills'),assists:sum('assists')};
}
function classBreakdown(ranking){
 const counts=new Map();
 for(const row of rankingRows(ranking)){
  if(!JOBS.has(row.job))continue;
  counts.set(row.job,(counts.get(row.job)||0)+1);
 }
 return [...counts].filter(([,n])=>n>=MIN_COHORT).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ko')).map(([job,count])=>({job,count}));
}
function sourceText(ranking){
 const updated=asDate(ranking?.data?.updated_at);
 return '쭝터기 RP 랭킹 상위 50위 표본 · '+(Number.isFinite(updated)?printTime(updated)+' 데이터':'데이터 시각 미확인')+' · 한국시간 · '+(ranking?.live?'운영 서버':'저장본');
}
function periodEvidence(ranks,server){
 return Object.entries(periodLabels).map(([period,label])=>{
  const ranking=(Array.isArray(ranks)?ranks:[]).find(x=>x.p===period);
  return {label,periodKey:ranking?.data?.period_key||null,updatedAt:asDate(ranking?.data?.updated_at),stats:rankBuckets(ranking,server)};
 });
}
function boardData(schedule,ranks,server,period,now){
 const match=matchFor(schedule,server,now);
 const ranking=(Array.isArray(ranks)?ranks:[]).find(r=>r.p===period);
 const sides=match?[match.west,match.east].map(s=>({server:s,stats:rankBuckets(ranking,s)})):[];
 return {match,sides,events:nextSchedule(schedule,match,now),source:sourceText(ranking),periodKey:ranking?.data?.period_key||null,mix:classBreakdown(ranking),evidence:periodEvidence(ranks,server)};
}
if(typeof module==='object')module.exports={boardData,matchFor,nextSchedule,rankBuckets,sourceText,classBreakdown,periodEvidence,nextArtifactHome,nextArtifactGroups,assignedGroupServers,countdownText,artifactCycleExpiry,artifactPreparationAt};
if(typeof document==='undefined')return;
window.JjungArtifactCycleExpiry=artifactCycleExpiry;
window.JjungArtifactPreparationAt=artifactPreparationAt;
const root=document.getElementById('intel');
const form=root?.querySelector('form'), selection=form?.elements.server, periods=form?.elements.period, cards=root?.querySelector('#publicIntelCards');
let lastSchedule,lastRanks,renderedKey;
function options(){
 const servers=[...new Set((window.SCHEDULE?.matching?.groups||[]).flatMap(g=>[g.west,g.east]))].sort((a,b)=>a.localeCompare(b,'ko'));
 const old=selection.value||document.getElementById('serverSelect')?.value||'네자칸';
 selection.replaceChildren(...servers.map(s=>new Option(s,s)));
 if(servers.includes(old))selection.value=old;
}
const report=(i,title,state,body,note)=>'<article class="panel intel-card" data-state="'+state+'"><div class="intel-tag"><span>0'+i+'</span><span>'+({confirmed:'일정 확인',sample:'랭킹 표본',unknown:'미확인'}[state])+'</span></div><h3>'+title+'</h3>'+body+'<p class="intel-source">'+esc(note)+'</p></article>';
const pending=t=>'<p class="intel-empty">'+esc(t)+'</p>';
const table=sides=>'<div class="intel-table" role="region" aria-label="서버별 랭킹 표본" tabindex="0"><table><thead><tr><th>서버</th><th>획득 RP</th><th>처치</th><th>어시</th><th>표본</th></tr></thead><tbody>'+sides.map(({server,stats})=>'<tr><th scope="row">'+esc(server)+'</th>'+(stats?'<td>'+fmt(stats.rp)+'</td><td>'+fmt(stats.kills)+'</td><td>'+fmt(stats.assists)+'</td><td>'+fmt(stats.count)+'</td>':'<td colspan="4">표본 3명 미만 또는 미확인</td>')+'</tr>').join('')+'</tbody></table></div>';
function update(){
 if(!root||!selection||!periods||!cards)return;
 if(lastSchedule!==window.SCHEDULE||!selection.options.length)options();
 lastSchedule=window.SCHEDULE;lastRanks=window.RANKS;
 const data=boardData(lastSchedule,lastRanks,selection.value,periods.value,Date.now());
 const key=JSON.stringify(data);if(renderedKey===key)return;renderedKey=key;
 const {match,sides,events,source,periodKey,mix,evidence}=data;
 const announcement=document.getElementById('intelAnnouncement');
 if(announcement)announcement.textContent=selection.value+' · '+periodLabels[periods.value]+' 보기';
 const observed=events.length?'<ul class="intel-events">'+events.map(e=>'<li><span>'+esc(e.name)+'</span><strong>'+esc(printTime(e.at))+'</strong></li>').join('')+'</ul>':pending('현재 적용 기간 안에 확인된 예정 일정이 없습니다.');
 const verified=lastSchedule?.verifiedAt?'매칭표 확인일 '+lastSchedule.verifiedAt+' · 한국시간':'매칭표 확인일 미확인';
 const hasSamples=sides.some(x=>x.stats);
 const periodRows='<ul class="intel-events">'+evidence.map(x=>'<li><span>'+x.label+' <small class="sub">'+esc(x.periodKey||'기준 미확인')+'</small></span><strong>'+esc(x.stats?fmt(x.stats.rp)+' RP · '+fmt(x.stats.count)+'명':'표본 미확인')+'</strong></li>').join('')+'</ul>';
 const classRows=mix.length?'<ul class="intel-events intel-classes">'+mix.map(x=>'<li><span>'+esc(x.job)+'</span><strong>'+fmt(x.count)+'명</strong></li>').join('')+'</ul>':pending('표시 기준을 충족하는 직업 표본이 없습니다.');
 cards.innerHTML=[
  report(1,'실시간 전황판',match?'confirmed':'unknown',match?'<p class="intel-lead">'+esc(match.west)+' × '+esc(match.east)+'</p>'+pending('아티팩트 점령, 최근 1시간 교전은 아직 확인되지 않았습니다.'):pending('현재 적용 기간의 매칭이 확인되지 않았습니다.'),verified),
  report(2,'서버 대항전 리포트',hasSamples?'sample':'unknown',sides.length?table(sides):pending('현재 매칭 데이터 없음'),source+(periodKey?' · 기준 '+periodKey:'')+' / 매칭 기간 전체 전적이나 승패가 아닙니다.'),
  report(3,'PvP 메타 분석',mix.length?'sample':'unknown',classRows,source+' / 상위권 직업 분포만 표시합니다. 세팅·상성·승률은 미확인입니다.'),
  report(4,'전투 황금시간',events.length?'confirmed':'unknown',observed,'공식 예정 시간입니다. 시간대별 교전 추이·추천은 미확인입니다.'),
  report(5,'어비스 실시간 알림','unknown',pending('회랑 개방, 아티팩트 점령, 보스 출현·처치의 실시간 확인 데이터가 없습니다.')+'<button type="button" data-page="schedule" data-intel-server>일정·캘린더 알림 보기</button>','캘린더 알림은 예정 시간 기준이며 실시간 신호와 다릅니다.'),
  report(6,'내 캐릭터 리포트','unknown',pending('성장 이력과 동직업 비교 데이터가 아직 없습니다.')+'<button type="button" data-page="character">내 캐릭터 보기</button>','본인 상세 데이터는 인증된 캐릭터에만 제공합니다.'),
  report(7,'시즌 돌아보기',evidence.some(x=>x.stats)?'sample':'unknown',periodRows,'시즌 이력은 미연동입니다. 기간이 겹치는 랭킹 표본이므로 합쳐서 비교하지 않습니다.'),
  report(8,'서버 전력 지표',hasSamples?'sample':'unknown',sides.length?'<ul class="intel-events">'+sides.map(x=>'<li><span>'+esc(x.server)+'</span><strong>'+esc(x.stats?'상위 랭킹 '+fmt(x.stats.count)+'명':'표본 미확인')+'</strong></li>').join('')+'</ul>':pending('현재 매칭 데이터 없음'),source+' / 실제 서버 인구·전력과 다릅니다.')
 ].join('');
}
root?.addEventListener('click',event=>{
 const b=event.target.closest('[data-intel-server]'),target=document.getElementById('serverSelect');
 if(!b||!target||![...target.options].some(o=>o.value===selection.value))return;
 target.value=selection.value;target.dispatchEvent(new Event('change'));
});
form?.addEventListener('submit',e=>{e.preventDefault();update();});
form?.addEventListener('change',update);
let artifactCardsKey='';
function renderHomeArtifact(){
 const out=document.getElementById('nextArtifact');
 if(!out||document.getElementById('home')?.classList.contains('hidden'))return;
 const now=Date.now(), groups=nextArtifactGroups(window.SCHEDULE,now);
 const server=document.getElementById('serverSelect')?.value;
 const range=matchRange(window.SCHEDULE?.matching);
 const match=matchFor(window.SCHEDULE,server,now);
 const assigned=assignedGroupServers(window.SCHEDULE,now);
 const sourceKey=JSON.stringify([groups,server,match?.slot,range?.until,assigned]);
 if(sourceKey!==artifactCardsKey){
  artifactCardsKey=sourceKey;
  out.innerHTML=groups.length?groups.map((e,i)=>{
   const own=match?.slot==='ABC'.indexOf(e.group)+1&&range&&e.at<range.until;
   const listed=assigned[e.group].map(n=>'<span>'+esc(n)+'</span>').join('');
   return '<li'+(own?' class="artifact-my-group"':'')+'><strong>'+e.group+'그룹</strong><span class="artifact-group-servers">'+listed+'</span><span class="artifact-when">'+esc(printTime(e.at))+'</span><time datetime="'+new Date(e.at).toISOString()+'"></time></li>';
  }).join(''):'<li>확인된 점령전 일정이 없습니다.</li>';
 }
 out.querySelectorAll('time').forEach((el,i)=>{
  const next=countdownText(groups[i].at-now);if(el.textContent!==next)el.textContent=next;
 });
}
document.getElementById('serverSelect')?.addEventListener('change',renderHomeArtifact);
window.addEventListener('hashchange',()=>{if(['#intel','#combat'].includes(location.hash))update();if(['','#home','#home-login'].includes(location.hash))renderHomeArtifact();});
window.addEventListener('jjung-data-refresh',()=>{renderHomeArtifact();if(root&&!root.classList.contains('hidden')&&!cards.contains(document.activeElement))update();});
update();renderHomeArtifact();
setInterval(renderHomeArtifact,1000);
setInterval(()=>{renderHomeArtifact();if(root&&!root.classList.contains('hidden')&&!cards.contains(document.activeElement))update();},60000);
})();
