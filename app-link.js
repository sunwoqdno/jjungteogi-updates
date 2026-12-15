/* Explicit app launch supplies display hints; it never grants access or claims ownership. */
((root)=>{
'use strict';
function parseAppLink(hash,knownServers,jobs){
 if(typeof hash!=='string'||!hash.startsWith('#app?')||hash.length>650)return null;
 const fields=new URLSearchParams(hash.slice(5));
 if([...fields.keys()].some(k=>!['name','server','job'].includes(k)||fields.getAll(k).length!==1))return null;
 const name=fields.get('name')||'',server=fields.get('server')||'',job=fields.get('job')||'';
 if(!/^[가-힣A-Za-z0-9]{1,24}$/.test(name)||!knownServers.includes(server))return null;
 return {name,server,job:Object.hasOwn(jobs,job)?job:''};
}
if(typeof module==='object'){module.exports={parseAppLink};return;}
const select=document.getElementById('serverSelect'),dashboard=document.getElementById('character');
const top=document.querySelector('header .profile'),notice=document.getElementById('appContext');
const scheduleLink=document.getElementById('appServerSchedule'),disconnect=document.getElementById('appDisconnect');
const guide=notice.querySelector('p').textContent;
const homeCard=[...document.getElementById('home').querySelectorAll('article.panel')].find(x=>x.querySelector('h2')?.textContent==='내 캐릭터');
let active=null,priorServer=null;
function render(message){
 const name=active?.name||'예시 캐릭터',job=active?active.job:'수호성';
 const subtitle=active?active.server+' · '+(job||'직업 미확인'):'네자칸 · 수호성 · 미리보기';
 dashboard.classList.toggle('app-linked',!!active);
 dashboard.querySelector('h1').textContent=name;
 dashboard.querySelector('.character-identity p').textContent=subtitle;
 dashboard.querySelector('.character-identity .pill').textContent=active?'앱에서 전달한 표시 정보':'로그인 화면 예시';
 document.getElementById('appProfileName').textContent=name;
 top.querySelector('.sub').textContent=subtitle;
 for(const image of [dashboard.querySelector('.portrait img'),top.querySelector('img'),homeCard.querySelector('.home-member-avatar img')]){
  image.hidden=!job;
  image.nextElementSibling.hidden=!!job;
  if(job){image.src='icons/'+jobs[job]+'.png';image.alt=job;}
  else{image.removeAttribute('src');image.alt='';}
 }
 homeCard.querySelector('.big').textContent=name;
 homeCard.querySelector('.big + .sub').textContent=active?subtitle+' · 앱에서 전달':subtitle;
 notice.querySelector('p').textContent=message||(active?'앱이 전달한 캐릭터와 서버를 표시합니다. 게임 계정 로그인이나 전투 기록 연동은 아닙니다.':guide);
 scheduleLink.hidden=disconnect.hidden=!active;
 window.dispatchEvent(new Event('jjung-character-link'));
}
function activateServer(server){
 if(![...select.options].some(x=>x.value===server))return;
 select.value=server;schedule();window.dispatchEvent(new Event('jjung-data-refresh'));
}
function apply(){
 if(!location.hash.startsWith('#app?'))return;
 const context=parseAppLink(location.hash,[...select.options].map(x=>x.value).filter(Boolean),jobs);
 history.replaceState(null,'',location.pathname+'#character');page('character');
 if(!priorServer)priorServer=select.value;
 active=context;
 if(context&&document.body.dataset.homeMode==='member')activateServer(context.server);
 else activateServer(priorServer);
 render(context?'':'앱 연결 정보를 읽지 못했습니다. 쭝터기에서 홈페이지 연결을 다시 눌러주세요.');
}
scheduleLink.addEventListener('click',()=>{if(active)activateServer(active.server);});
disconnect.addEventListener('click',()=>{active=null;activateServer(priorServer);priorServer=null;render();});
root.addEventListener('hashchange',apply);
render();apply();
})(typeof window==='undefined'?null:window);
