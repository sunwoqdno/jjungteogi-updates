/* Analysis only: activity is not an artifact observation. */
(()=>{
const active = new Set('파프니르 네자칸 에레슈키갈 트리니엘 프레기온 메스람타에다 유스티엘 시엘 이스라펠 이스할겐 울고른 코치룽 바이젤 루터스 네몬 마르쿠탄 포에타 아리엘 크로메데 루미엘 젠카카 카이시넬'.split(' '));
const snapshotDate='2026-12-09';
function applicableCoverage(schedule,now){
 return new Date(now+9*3600000).toISOString().slice(0,10)===snapshotDate
   &&typeof schedule?.matching?.effectiveFrom==='string'
   &&schedule.matching.effectiveFrom.startsWith(snapshotDate+'T');
}
if(typeof module==='object')module.exports={applicableCoverage};
if(typeof document==='undefined')return;
function renderCoverage(){
 const root=document.getElementById('coverage');if(!root)return;
 const groups=window.SCHEDULE?.matching?.groups||[];
 if(!applicableCoverage(window.SCHEDULE,Date.now())){
  root.innerHTML='<p class="sub">매칭 변경 또는 분석 시각 경과로 이전 수신 후보를 표시하지 않습니다. 실제 점령 피드는 미연동입니다.</p>';
  return;
 }
 const known=groups.filter(g=>active.has(g.west)||active.has(g.east));
 const missing=groups.length-known.length;
 root.innerHTML='<div class="coverage-summary"><div><span class="sub">전체 매칭</span><strong>'+groups.length+'쌍</strong></div><div><span class="sub">자동 수신 후보</span><strong>'+known.length+'쌍</strong></div><div><span class="sub">제보 대상 후보</span><strong>'+missing+'쌍</strong></div><div><span class="sub">실제 수신 검증</span><strong>미연동</strong></div></div><p class="sub">12/9 최근 24시간 랭킹 전송 활동 기준의 후보 분류입니다. 실제 점령 정보가 아닙니다.</p><div class="scroll" style="max-height:380px"><table><thead><tr><th>매칭 서버</th><th>활동 확인</th><th>수신 방식</th><th>점령 상태</th></tr></thead><tbody>'+groups.map(g=>{const seen=[g.west,g.east].filter(x=>active.has(x));return '<tr class="coverage-row"><td>'+esc(g.west)+' × '+esc(g.east)+'</td><td>'+esc(seen.join(' · ')||'없음')+'</td><td><span class="coverage-label '+(seen.length?'':'requires')+'">'+(seen.length?'자동 수신 후보':'제보 필요 후보')+'</span></td><td>미확인</td></tr>'}).join('')+'</tbody></table></div>';
}
renderCoverage();setInterval(renderCoverage,60000);
})();
