/* Confirmed patches and explicitly labeled CM previews; scheduled dates do not imply applied status. */
(() => {
'use strict';
const notes=Object.freeze({
 '검성':['격노 폭발: 타박상 유지 10초 → 20초.','4번 특화가 자신의 피해 증폭 대신 타박상 대상의 PvE/PvP 피해 내성을 각각 10%/5% 낮추도록 변경. 수호성 도발의 위축과는 중첩되지 않음.'],
 '권성':['연환권·회전각·파쇄의 PvE 피해 10% 증가.','지면 강타 흡혈 5% → 7%. 거대한 분노의 비전투 분노 회복 간격 2초 → 3초.'],
 '궁성':['기습 차기 2·5번 특화: 보호막 대신 각각 1초·2초 은신.','지원 사격에 30초 동안 생명력 30% 보호막 추가. 표적 화살 시 파열 화살 즉시 활성화.'],
 '마도성':['화기 상태에서 지옥의 화염 사용 시 화기 해제. 화기 사운드 변경.','빙결 폭발의 PvP 피해 15% 증가.'],
 '수호성':['심판의 연속 타격 이펙트 시간 조정.'],
 '살성':['문양 폭발 이펙트를 캐릭터에 적용하며 문양 소리 크기 감소.']
});
const confirmedDate='2026-12-09',confirmedArticle='6b181c7e2882fec9dc91af86';
const jobNames=['검성','수호성','살성','권성','궁성','마도성','정령성','치유성','호법성'];
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const saneItems=a=>Array.isArray(a)&&a.length>0&&a.length<=30&&a.every(x=>typeof x==='string'&&x.trim()&&x.length<=500);
const record=(x,items)=>validDate(x?.date)&&['update','cm_story'].includes(x?.board)&&typeof x?.article==='string'&&/^[a-f0-9]{24}$/.test(x.article)&&saneItems(items)?{date:x.date,board:x.board,article:x.article,items}:null;
function sectionsFor(job,raw,today){
 const candidate=raw?.schema===1&&jobNames.includes(job)?raw.jobs?.[job]:null;
 const baseItems=candidate?.balanceSummary??candidate?.summary?.filter?.(x=>typeof x==='string'&&!/^\[(?:연출|밸런스) 변경 예정\]/.test(x));
 const base=record(candidate,baseItems);
 const local=notes[job]&&{date:confirmedDate,board:'update',article:confirmedArticle,items:notes[job],label:job==='수호성'||job==='살성'?'연출 변경':'정식 업데이트'};
 const staged=[['presentation','연출 변경'],['correction','오류 수정'],['preview','밸런스 변경']].flatMap(([key,label])=>{
   const raw=candidate?.[key],entry=record(raw,raw?.summary);
   if(!entry||entry.date<(local?.date||base?.date||'')||!((raw.status==='confirmed'||raw.status==='applied')&&entry.date<=today||raw.status==='planned'))return [];
   return [{...entry,label:label+(raw.status==='planned'?' 예정':''),planned:raw.status==='planned'}];
 });
 const list=[...staged];
 if(local&&(!base||base.date!==local.date)&&!staged.some(x=>x.date===local.date&&!x.planned&&x.label==='연출 변경'))list.push(local);
 const common=record(raw?.currentCommon,raw?.currentCommon?.summary);
 if(common&&common.date<=today)list.push({...common,label:'전 직업 공통'});
 if(base)list.push({...base,label:'마지막 밸런스'});
 return list.sort((a,b)=>b.date.localeCompare(a.date));
}
if(typeof module==='object')module.exports={...notes}; // Keep the existing Node preview fixture API.
if(typeof module==='object')Object.defineProperty(module.exports,'sectionsFor',{value:sectionsFor});
if(typeof document==='undefined')return;
const views=[['jobNotice','jobs','patchFeedStatus'],['homePatchNotice','homePatchJobs','homePatchFeedStatus']].map(ids=>ids.map(id=>document.getElementById(id))).filter(els=>els.every(Boolean));
if(!views.length)return;
let current='수호성',feed=null,busy=false,checkedAt=0;
const short=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8,10));
const koreaToday=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
for(const [region] of views)region.setAttribute('aria-live','polite');
function renderView(region){
 const sections=sectionsFor(current,feed,koreaToday());
 if(region.id==='jobNotice'){
  const upcoming=record(feed?.gamePreview,feed?.gamePreview?.summary);
  if(upcoming&&feed.gamePreview.status==='planned')sections.unshift({...upcoming,label:'전체 업데이트 예정',planned:true});
  else if(upcoming&&['confirmed','applied'].includes(feed.gamePreview.status)&&upcoming.date<=koreaToday())sections.unshift({...upcoming,label:'전체 업데이트 확정',planned:false});
 }
 const heading=document.createElement('strong');heading.textContent=current;
 const nodes=[heading];
 for(const p of sections){
  const group=document.createElement('section');group.className='patch-note-group';
  const title=document.createElement('h3');title.textContent='['+p.label+' '+short(p.date)+']';
  const items=document.createElement('ol');
  for(const note of p.items){const li=document.createElement('li');li.textContent=note;items.append(li);}
  const link=document.createElement('a');link.href='https://aion2.plaync.com/ko-kr/board/'+p.board+'/view?articleId='+p.article;
  link.target='_blank';link.rel='noopener noreferrer';link.textContent='공식 공지 ↗';
  group.append(title,items,link);nodes.push(group);
 }
 if(!sections.length){const p=document.createElement('p');p.textContent='확인된 패치 정보가 없습니다.';nodes.push(p);}
 region.replaceChildren(...nodes);
}
function render(){
 for(const [region,list] of views){
  for(const button of list.querySelectorAll('[data-job]')){
   const active=button.dataset.job===current;
   button.setAttribute('aria-pressed',String(active));
   button.classList.toggle('active',active);
  }
  renderView(region);
 }
}
const setStatus=text=>views.forEach(([, ,status])=>{status.textContent=text;});
async function pull(){
 if(busy||document.hidden||Date.now()-checkedAt<120000)return;
 busy=true;checkedAt=Date.now();
 try{
  const r=await fetch('https://sunwoqdno.github.io/jjungteogi-updates/class-patches-kr.json',{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('feed');
  const d=await r.json();
  if(d?.schema!==1||!jobNames.every(j=>record(d.jobs?.[j],d.jobs?.[j]?.summary)))throw Error('schema');
  if(feed&&jobNames.some(j=>d.jobs[j].date<feed.jobs[j].date))throw Error('rollback');
  feed=d;setStatus('운영 패치 정보 연동 · 항목별 기준일 표시');render();
 }catch{setStatus(feed?'최근 확인한 패치 정보 유지':'저장된 패치 정보 표시 · 갱신 미확인');}
 finally{busy=false;}
}
for(const [,list] of views)list.addEventListener('click',event=>{
 const button=event.target.closest('[data-job]');
 if(!button||!list.contains(button)||!jobNames.includes(button.dataset.job))return;
 current=button.dataset.job;render();void pull();
});
const showingPatch=()=>['home','patch'].some(id=>document.getElementById(id)&&!document.getElementById(id).classList.contains('hidden'));
render();void pull();
window.addEventListener('hashchange',()=>{if(showingPatch())void pull();});
setInterval(()=>{if(showingPatch())void pull();},300000);
})();
