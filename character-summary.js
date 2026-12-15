/* Personal overview: consumes only the verified app snapshot, without extra network calls. */
((root)=>{
'use strict';
const int=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const countKeys=['kills','assists','deaths'];
function counts(raw){
 const values=Object.fromEntries(countKeys.map(k=>[k,int(raw?.[k])]));
 return Object.values(values).every(v=>v!==null)?values:null;
}
function characterOverview(state){
 const a=state?.activity;
 const provided=a?.characterSummary;
 const local=provided?.version===1?provided:null;
 const today=counts(local?.today), all=counts(local?.total);
 const d=local?.duels7d;
 const wins=int(d?.wins),losses=int(d?.losses);
 const fixed=wins!==null&&losses!==null&&Number.isSafeInteger(wins+losses)?{wins,losses}:null;
 const rate=fixed&&fixed.wins+fixed.losses>0?Math.round(1000*fixed.wins/(fixed.wins+fixed.losses))/10:null;
 const summary={today,total:all,current:counts(a),duels:fixed,rate,hasCumulative:!!all};
 const seen=new Set(), owner=state?.owner;
 const recent=(Array.isArray(state?.recent)?state.recent:[]).slice(0,10).filter(row=>{
  if(typeof row?.name!=='string'||!/^[가-힣A-Za-z0-9]{1,30}$/u.test(row.name)||!/^[12]\d{3}$/.test(row.server))return false;
  const key=row.server+'/'+row.name;
  if(key===owner?.server+'/'+owner?.name||seen.has(key))return false;
  seen.add(key);return true;
 }).slice(0,5);
 return {...summary,recent};
}
if(typeof module==='object'){module.exports={characterOverview};return;}
const doc=root.document, node=(tag,txt,cls)=>{const el=doc.createElement(tag);if(txt!=null)el.textContent=txt;if(cls)el.className=cls;return el;};
const nf=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:1});
const pairs=[['kills','처치'],['assists','어시스트'],['deaths','사망']];
const metrics=(data,labels)=>labels.map(([k,label])=>{
 const el=node('div',null,'character-stat');el.append(node('dt',label),node('dd',data?.[k]!=null?nf.format(data[k]):'—'));return el;
});
const mapRealm=Object.fromEntries([
 ...'시엘 네자칸 바이젤 카이시넬 유스티엘 아리엘 프레기온 메스람타에다 히타니에 나니아 타하바타 루터스 페르노스 다미누 카사카 바카르마 챈가룽 코치룽 이슈타르 티아마트 포에타'.split(' ').map((n,i)=>[String(1001+i),n]),
 ...'이스라펠 지켈 트리니엘 루미엘 마르쿠탄 아스펠 에레슈키갈 브리트라 네몬 하달 루드라 울고른 무닌 오다르 젠카카 크로메데 콰이링 바바룽 파프니르 인드나흐 이스할겐'.split(' ').map((n,i)=>[String(2001+i),n])
]);
function paint(state){
 const main=doc.getElementById('myCharacterSummary');if(!main)return;
 if(!state){main.hidden=true;for(const el of main.querySelectorAll('[data-my-summary-body]'))el.replaceChildren();return;}
 const o=characterOverview(state);
 const daily=doc.getElementById('myCharToday'),all=doc.getElementById('myCharTotal'),duels=doc.getElementById('myCharWinRate');
 doc.getElementById('myCharTodayHeading').textContent=o.today?'오늘 전적':'현재 앱 집계';
 daily.replaceChildren(...metrics(o.today||o.current,pairs));
 all.replaceChildren(...metrics(o.total,pairs));
 doc.getElementById('myCharTotalHint').textContent=o.hasCumulative?'이 PC에 저장된 해당 캐릭터 전적':'누적 전적을 보내는 앱 버전에서 표시됩니다.';
 duels.textContent=o.rate!==null?nf.format(o.rate)+'%':'미집계';
 doc.getElementById('myCharDuelHint').textContent=o.duels&&(o.duels.wins+o.duels.losses)>0?o.duels.wins+'승 '+o.duels.losses+'패 · 확인된 1:1 기준':'확인된 1:1 승패 기록이 없습니다.';
 const recent=doc.getElementById('myCharRecent');
 const info=state.owner;
 recent.replaceChildren(...o.recent.map(p=>{
  const item=node('li'), link=node('a',null,'character-recent-link');
  link.href='/jjungteogi-updates/pvp-session.html#live='+encodeURIComponent(JSON.stringify({left:{name:info.name,server:info.server,job:root.JjungVerifiedJob?.()||info.job},right:{name:p.name,server:p.server,job:p.job}}));
  const badge=root.JjungPortraits?.badge(doc,p);if(badge)link.append(badge);
  link.append(node('strong',p.name),node('span',mapRealm[p.server]||'서버 '+p.server,'sub'));
  item.append(link);return item;
 }));
 if(!o.recent.length)recent.append(node('li','아직 받은 최근 교전 기록이 없습니다.','sub'));
 main.hidden=false;
}
root.JjungPaintCharacterOverview=paint;
})(typeof window==='undefined'?null:window);
