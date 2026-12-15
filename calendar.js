/* RFC 5545 export of existing Korean schedule; no foreign game data. */
(()=>{
const {matchRange}=typeof module==='object'?require('./live-contract.js'):window.JjungLiveContract;
const escapeICS=s=>String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);
const utc=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
const fold=s=>{let out='',n=0;for(const char of s){let size=new TextEncoder().encode(char).length;if(n+size>75){out+='\r\n ';n=1}out+=char;n+=size}return out};
function calendar(schedule,server,now=new Date()){
 const g=schedule.matching.groups.find(x=>[x.west,x.east].includes(server));if(!g)throw Error('서버를 선택하세요.');
 const range=matchRange(schedule.matching);if(!range)throw Error('매칭 적용일 미확인');
 const from=new Date(range.from),end=new Date(range.until);
 if(!Number.isFinite(+now)||+now>=+end)throw Error('최신 매칭 정보 확인 후 이용할 수 있습니다.');
 const result=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Jjungteogi//Abyss Calendar//KO','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:'+escapeICS('쭝터기 '+server+' 어비스 일정')];
 const base=new Date(Math.max(+from,+now)+9*3600000);base.setUTCHours(0,0,0,0);
 for(let day=0;day<Math.min(7,Math.ceil((+end-+base)/86400000));day++){const local=new Date(+base+day*86400000);const date=local.toISOString().slice(0,10);
 for(const e of schedule.events.filter(x=>x.confidence==='patch'&&x.kind==='abyss'&&x.days.includes(local.getUTCDay()))){
 const time=e.groupTimes?.[g.slot-1];if(!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time||''))continue;
 const start=new Date(date+'T'+time+':00+09:00');if(start<from||start>=end||start<now)continue;
 result.push('BEGIN:VEVENT','UID:'+escapeICS([e.id,g.group,date,time].join('-')+'@jjungteogi'),'DTSTAMP:'+utc(now),'DTSTART:'+utc(start),'SUMMARY:'+escapeICS(e.name+' · '+server),'DESCRIPTION:'+escapeICS(g.west+' VS '+g.east+' / 기존 매칭표 기준. 게임 내 최종 확인.'),'BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY','DESCRIPTION:'+escapeICS(e.name+' 10분 전'),'END:VALARM','END:VEVENT');
 }}
 result.push('END:VCALENDAR');return result.map(fold).join('\r\n')+'\r\n';
}
if(typeof module==='object')module.exports={calendar};
if(typeof document==='undefined')return;
window.jjungCalendar=calendar;
document.getElementById('downloadCalendar')?.addEventListener('click',()=>{const status=document.getElementById('calendarStatus');try{const server=document.getElementById('serverSelect').value;const ics=calendar(window.SCHEDULE,server);if(!ics.includes('BEGIN:VEVENT'))throw Error('남은 공식 일정이 없습니다.');const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='쭝터기-'+server+'-어비스.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='캘린더 파일 생성 완료 · 매칭 변경 시 다시 저장';}catch(e){status.textContent=e.message}});
})();
