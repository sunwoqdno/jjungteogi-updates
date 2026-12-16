/* One row per verified server pairing. Never reuse observations from a different pairing or cycle. */
((root)=>{
'use strict';
const {matchRange}=typeof module==='object'?require('./live-contract.js'):root.JjungLiveContract;
const layerIds=[[1002,1001,1003],[2003,2001,2002]];
const names={1002:'유황',1001:'뿌리',1003:'군도',2003:'고목',2001:'중앙',2002:'늪지'};
const factions={elyos:'천족',asmodian:'마족',none:'미점령',siege:'점령전'};
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function pairMatch(a,b,from,m){return m?.startsAtMs===from&&((m.left===a&&m.right===b)||(m.left===b&&m.right===a));}
function readStored(raw){
 try{if(!raw||raw.length>4096)return null;
  const d=JSON.parse(raw), x=JSON.parse(d.scope);
  if(!Array.isArray(x)||x.length!==6||!Array.isArray(d.rows))return null;
  return {match:{startsAtMs:x[2],endsAtMs:x[3],left:x[4],right:x[5]},rows:d.rows.slice(0,6)};
 }catch{return null;}
}
function matchBoard(schedule,now,{stored,lastReceived,cycleExpiry,preparation,reports,sharedOnly=false,includeTestObservation=false}={}){
 const range=matchRange(schedule?.matching);
 if(!range||!Array.isArray(schedule.matching.groups))return {rows:[],active:false};
 const active=now>=range.from&&now<range.until;
 const times=schedule.events?.find(x=>x.id==='artifact')?.groupTimes;
 const reportMap=new Map();
 for(const r of Array.isArray(reports?.rows)&&reports.matchStart===range.from?reports.rows.slice(0,600):[]){
  if(!['elyos','asmodian'].includes(r?.faction)||!Object.hasOwn(names,r.id)||
     !Number.isSafeInteger(r.at)||r.at<range.from||r.at>now+5000||
     !Number.isSafeInteger(r.expires)||r.expires<=now)continue;
  const key=JSON.stringify([r.left,r.right,r.id]);
  if(!reportMap.has(key)||reportMap.get(key).at<r.at)reportMap.set(key,r);
 }
 const verified=new Map();
 for(const r of Array.isArray(reports?.authorityRows)&&reports.matchStart===range.from?reports.authorityRows.slice(0,600):[]){
  if(!Object.hasOwn(names,r?.id)||!['none','elyos','asmodian'].includes(r.faction)||!Number.isSafeInteger(r.at)||r.at<range.from||r.at>now+2000||!Number.isSafeInteger(r.expires)||r.expires<=now)continue;
  const key=JSON.stringify([r.left,r.right]);if(!verified.has(key))verified.set(key,[]);
  verified.get(key).push(r);
 }
 const rows=schedule.matching.groups.slice().sort((a,b)=>a.slot-b.slot||a.group-b.group).map(g=>{
  const saved=new Map(), testSaved=new Map(), scope={startsAtMs:range.from,endsAtMs:range.until,left:g.west,right:g.east};
  if(active){
   const fallback=lastReceived?.(g.west,now)||lastReceived?.(g.east,now);
   const pending=preparation?.(schedule,g.west,scope,now)??null;
   const shared={match:scope,rows:(verified.get(JSON.stringify([g.west,g.east]))||[]).slice(0,6).map(r=>({artifactId:r.id,ownerFaction:r.faction,observedAtMs:r.at}))};
   const inputs=(sharedOnly?[shared]:[fallback,stored,shared]).map(src=>({src,target:saved}));
   if(sharedOnly&&includeTestObservation&&fallback)inputs.push({src:fallback,target:testSaved});
   for(const {src,target} of inputs){
    if(!pairMatch(g.west,g.east,range.from,src?.match)||!Array.isArray(src?.rows))continue;
    if(!Number.isFinite(src.match.endsAtMs)||now>=src.match.endsAtMs)continue;
    for(const x of src.rows.slice(0,6)){
     if(!Object.hasOwn(names,x?.artifactId)||!['elyos','asmodian','none'].includes(x.ownerFaction)||!Number.isSafeInteger(x.observedAtMs)||
        x.observedAtMs<range.from||x.observedAtMs>=Math.min(src.match.endsAtMs,range.until)||x.observedAtMs>now+5000||
        now>=(cycleExpiry?.(schedule,g.west,scope,x.observedAtMs)??range.until)||
        (pending!==null&&x.observedAtMs<pending)||target.get(x.artifactId)?.observedAtMs>=x.observedAtMs)continue;
     target.set(x.artifactId,x);
    }
   }
   if(pending!==null)for(const id of Object.keys(names).map(Number))if(!saved.has(id))saved.set(id,{ownerFaction:'siege'});
  }
  return {group:'ABC'[g.slot-1],left:g.west,right:g.east,time:times?.[g.slot-1]||'미확인',layers:layerIds.map(ids=>ids.map(id=>{
   const faction=saved.get(id)?.ownerFaction;
   const r=active&&!faction?reportMap.get(JSON.stringify([g.west,g.east,id])):null;
   const verifiedTest=active&&!faction&&!r?testSaved.get(id):null;
   return {id,name:names[id],faction:faction||r?.faction||verifiedTest?.ownerFaction||null,...(r?{reported:true}:{}),...(verifiedTest?{testReceived:true}:{})};
  }))};
 });
 return {rows,active,matchStart:range.from};
}
const display=(layer,idx,active)=>{
 const button=active&&layer.some(x=>!x.faction||x.reported||x.testReceived)?'<button type="button" class="artifact-report-trigger" data-artifact-layer="'+idx+'" aria-label="'+(idx?'중층':'하층')+' 아티팩트 제보">제보</button>':'';
 const chips=layer.some(x=>x.faction)?'<ul class="match-artifact-chips">'+layer.map(x=>{
  const f=x.faction;
  if(!f)return '<li><span>'+e(x.name)+'</span><span class="artifact-empty-mark" aria-label="아직 정보 없음">—</span></li>';
  const mark=f==='none'?'':'<span class="game-artifact game-artifact-'+f+'" aria-hidden="true"></span>';
  return '<li><span>'+e(x.name)+'</span><span class="artifact-owner-chip '+f+'">'+mark+factions[f]+(x.reported?'<span class="artifact-report-badge">제보</span>':'')+'</span></li>';
 }).join('')+'</ul>':'';
 return chips+button||'<span class="sub" aria-label="정보 없음">—</span>';
};
function tableMarkup(data,label,pairLine){
 if(!data?.rows?.length)return '';
 return '<table class="abyss-match-table" aria-labelledby="'+e(label)+'"><thead><tr><th scope="col">그룹</th><th scope="col">매칭 서버</th><th scope="col">하층</th><th scope="col">중층</th><th scope="col">점령전 시간</th></tr></thead><tbody>'+
  data.rows.map((r,i)=>'<tr data-match-row="'+i+'" data-group="'+e(r.group)+'"><td><span class="match-group-pill">'+e(r.group)+'그룹</span></td><th scope="row">'+pairLine(r.left,r.right)+'</th><td>'+display(r.layers[0],0,data.active)+'</td><td>'+display(r.layers[1],1,data.active)+'</td><td class="match-board-time">'+e(r.time)+'</td></tr>').join('')+'</tbody></table>';
}
function homeOverview(data,pairLine){
 if(!data?.rows?.length)return '<p class="sub home-artifact-placeholder">확인된 서버 매칭표가 없습니다.</p>';
 const table=tableMarkup(data,'homeArtifactTitle',pairLine);
 if(!data.active)return '<p class="sub home-artifact-placeholder">마지막으로 확인된 서버 매칭표입니다. 현재 점령 정보는 확인되지 않았습니다.</p>'+table;
 return table;
}
if(typeof module==='object'){module.exports={matchBoard,readStored,homeOverview,tableMarkup};return;}
const tbody=root.document.getElementById('matches'), note=root.document.getElementById('matchBoardNote');
if(!tbody||!note)return;
const doc=root.document, dialog=doc.createElement('dialog'),homeList=doc.getElementById('homeArtifactList');
dialog.className='artifact-report-dialog';dialog.setAttribute('aria-labelledby','artifactReportTitle');
dialog.innerHTML='<form class="artifact-report-form"><header><div><p class="eyebrow">아티팩트 현황</p><h2 id="artifactReportTitle"></h2></div><button type="button" class="artifact-report-close" aria-label="닫기">×</button></header><p class="artifact-report-pair"></p><p class="artifact-report-help">확인한 지점만 선택하세요. 앱 수신 정보가 우선 표시됩니다.</p><div class="artifact-report-fields"></div><p class="artifact-report-status" role="status" aria-live="polite"></p><footer><button type="submit" class="artifact-report-submit">제보 저장</button></footer></form>';
doc.body.append(dialog);
const form=dialog.querySelector('form'), fields=dialog.querySelector('.artifact-report-fields');
const status=dialog.querySelector('.artifact-report-status'), submit=dialog.querySelector('[type="submit"]');
dialog.querySelector('.artifact-report-close').addEventListener('click',()=>{if(!submit.disabled)dialog.close();});
dialog.addEventListener('cancel',ev=>{if(submit.disabled)ev.preventDefault();});
let last='', current=null, reports=null, loading=false, selection=null,homeInView=false,checkedMatch=0,checkedAt=0;
function render(){
 let stored=null;try{stored=readStored(root.localStorage.getItem('jjung-known-artifact-owners-v1'));}catch{}
 const data=matchBoard(root.SCHEDULE,Date.now(),{stored,reports,lastReceived:root.JjungArtifactLastReceived,cycleExpiry:root.JjungArtifactCycleExpiry,preparation:root.JjungArtifactPreparationAt,sharedOnly:true,includeTestObservation:true});
 current=data;
 const key=JSON.stringify(data);
 if(last===key)return;last=key;
 if(homeList){
  const {scrollTop,scrollLeft}=homeList;
  homeList.innerHTML=homeOverview(data,root.matchPairLine);
  homeList.scrollTop=scrollTop;homeList.scrollLeft=scrollLeft;
 }
 note.hidden=data.active;note.textContent=data.rows.length?'마지막 확인 매칭표입니다. 새 매칭이 확인되면 갱신됩니다.':'확인된 서버 매칭표가 없습니다.';
 tbody.innerHTML=tableMarkup(data,'abyssMatchTitle',root.matchPairLine);
}
async function refreshReports(){
 render();
 const inSchedule=root.location.hash==='#schedule';
 const inHome=homeInView&&!doc.getElementById('home')?.classList.contains('hidden');
 if(!current?.active||loading||(!inSchedule&&!inHome)||doc.hidden)return;
 const from=current.matchStart, now=Date.now();
 if(checkedMatch===from&&now-checkedAt<85000)return;
 checkedMatch=from;checkedAt=now;loading=true;
 try{
  const r=await root.fetch('https://jjung-abyss-responsive.dakick.chatgpt.site/api/artifact-reports?match='+from,{cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error();
  const next=await r.json();
  if(next?.matchStart===current?.matchStart&&Array.isArray(next.rows)){reports=next;render();}
 }catch{}finally{loading=false;}
}
let reportOrigin=null;
const openReport=event=>{
 const button=event.target.closest('[data-artifact-layer]');
 if(!button||!current?.active)return;
 const i=Number(button.closest('tr').dataset.matchRow),layer=Number(button.dataset.artifactLayer),row=current.rows[i];
 if(!row?.layers[layer])return;
 reportOrigin=event.currentTarget;
 selection={matchStart:current.matchStart,left:row.left,right:row.right,layer};
 dialog.querySelector('h2').textContent=(layer?'중층':'하층')+' 아티팩트 제보';
 dialog.querySelector('.artifact-report-pair').textContent=row.left+' · '+row.right;
 fields.innerHTML=row.layers[layer].map(x=>'<label><span>'+e(x.name)+'</span>'+(x.faction&&!x.reported?
  '<span class="artifact-report-fixed">'+e(factions[x.faction])+' <small>'+(x.faction==='siege'?'':'앱 수신')+'</small></span>':
  '<select name="'+x.id+'" data-initial="'+e(x.faction||'')+'"><option value="">선택 안 함</option><option value="elyos"'+(x.faction==='elyos'?' selected':'')+'>천족</option><option value="asmodian"'+(x.faction==='asmodian'?' selected':'')+'>마족</option></select>')+'</label>').join('');
 status.textContent='';dialog.showModal();
};
tbody.addEventListener('click',openReport);
homeList?.addEventListener('click',openReport);
form.addEventListener('submit',async ev=>{
 ev.preventDefault();if(!selection||submit.disabled)return;
 const positions=[...fields.querySelectorAll('select')].filter(x=>x.value&&x.value!==x.dataset.initial).map(x=>({id:Number(x.name),faction:x.value}));
 if(!positions.length){status.textContent='제보할 지점에서 천족 또는 마족을 선택하세요.';return;}
 submit.disabled=true;status.textContent='제보를 저장하고 있습니다.';
 try{
  const r=await root.fetch('https://jjung-abyss-responsive.dakick.chatgpt.site/api/artifact-reports',{method:'POST',headers:{'Content-Type':'application/json','X-Jjung-Artifact-Report':'1'},
   body:JSON.stringify({...selection,positions}),signal:AbortSignal.timeout(9000)});
  if(!r.ok){status.textContent=r.status===409?'점령전 중이거나 매칭이 변경되어 저장할 수 없습니다.':'제보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.';return;}
  const result=await r.json();
  if(!Array.isArray(result?.rows)||result.matchStart!==selection.matchStart)throw Error();
  const key=r=>JSON.stringify([r.left,r.right,r.id]), replaced=new Set(result.rows.map(key));
  reports={matchStart:result.matchStart,authorityRows:reports?.matchStart===result.matchStart?reports.authorityRows:[],rows:[...(reports?.matchStart===result.matchStart?reports.rows.filter(x=>!replaced.has(key(x))):[]),...result.rows]};
  render();dialog.close();
  reportOrigin?.querySelector('[data-match-row="'+current.rows.findIndex(x=>x.left===selection.left&&x.right===selection.right)+'"] [data-artifact-layer="'+selection.layer+'"]')?.focus();
  checkedAt=0;void refreshReports();
 }catch{status.textContent='제보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.';}finally{submit.disabled=false;}
});
root.JjungRenderAbyssMatchBoard=render;render();
root.addEventListener('jjung-data-refresh',()=>{render();if(reports?.matchStart!==current?.matchStart)void refreshReports();});
root.addEventListener('storage',e=>{if(e.key==='jjung-known-artifact-owners-v1')render();});
root.addEventListener('hashchange',()=>{void refreshReports();});
doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void refreshReports();});
if(homeList&&typeof root.IntersectionObserver==='function'){
 new root.IntersectionObserver(entries=>{
  homeInView=!!entries[0]?.isIntersecting;
  if(homeInView)void refreshReports();
 },{rootMargin:'140px 0px'}).observe(homeList);
}else homeInView=!!homeList;
root.setInterval(()=>{if((root.location.hash==='#schedule'||homeInView)&&!doc.hidden)render();},30000);
root.setInterval(refreshReports,90000);
void refreshReports();
})(typeof window==='undefined'?null:window);
