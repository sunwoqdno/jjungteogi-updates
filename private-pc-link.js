(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const params=new URLSearchParams(location.hash.slice(1));
 const key=params.get('key'),port=Number(params.get('pc'));
 const keyPattern=/^[A-Za-z0-9_-]{32,64}$/;
 const validPair=v=>v&&typeof v.key==='string'&&keyPattern.test(v.key)&&Number.isInteger(v.port)&&v.port>=1024&&v.port<=65535;
 const appTab=validPair({key,port});
 const ticket=params.get('launch');
 const autoLaunch=appTab&&keyPattern.test(ticket||'');
 const appRoute=appTab&&params.get('to')==='ranking'?'ranking':'home';
 const pairStorage='jjung-owner-pc-ephemeral-pair';
 const reconnectStorage='jjung-owner-pc-reconnect-v1', reconnectAge=86400000;
 let pair=appTab?{key,port}:null, usingRemembered=false;
 function readPair(storage,name,maxAge){
  try{
   const saved=JSON.parse(window[storage].getItem(name)||'null'),age=Date.now()-saved?.at;
   if(validPair(saved)&&Number.isFinite(age)&&age>=0&&age<maxAge)return {key:saved.key,port:saved.port};
   if(saved)window[storage].removeItem(name);
  }catch{}
  return null;
 }
 function savePair(storage,name,value){
  try{window[storage].setItem(name,JSON.stringify({key:value.key,port:value.port,at:Date.now()}));}catch{}
 }
 function forgetPair(){
  try{window.localStorage.removeItem(reconnectStorage);window.sessionStorage.removeItem(pairStorage);}catch{}
  pair=null;usingRemembered=false;
 }
 if(pair)savePair('sessionStorage',pairStorage,pair);
 else pair=readPair('sessionStorage',pairStorage,7200000);
 let base='',session='',verifying=false;
 const dialog=$('appSignin'),steps=[...dialog.querySelectorAll('.signin-steps li')],retry=$('retryAppSignin'),permissionHelp=$('pcPermissionHelp');
 if(appTab){history.replaceState(null,'',location.pathname+'#'+appRoute);page(appRoute);}
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('jjung-owner-pc-link-v1'):null;
 if(channel)channel.addEventListener('message',e=>{
   const d=e.data;
   if(validPair(pair)&&!usingRemembered&&d?.type==='find'&&typeof d.id==='string'&&/^[0-9a-f-]{36}$/.test(d.id))
    channel.postMessage({type:'offer',id:d.id,pair});
 });
 async function findPair(){
  if(pair&&!usingRemembered)return pair;
  if(channel){
   const offered=await new Promise(resolve=>{
    const id=crypto.randomUUID();
    const done=value=>{clearTimeout(timer);channel.removeEventListener('message',receive);resolve(value);};
    const receive=e=>{if(e.data?.type==='offer'&&e.data.id===id&&validPair(e.data.pair))done(e.data.pair);};
    const timer=setTimeout(()=>done(null),450);
    channel.addEventListener('message',receive);channel.postMessage({type:'find',id});
   });
   if(offered){usingRemembered=false;return offered;}
  }
  const saved=readPair('localStorage',reconnectStorage,reconnectAge);
  usingRemembered=!!saved;
  return saved;
 }
 function paint(stage,message,error=false){
  $('appSigninState').textContent=message;retry.hidden=!error;
  steps.forEach((x,i)=>{
   const state=stage===3||i<stage-1?'done':i===stage-1?(error?'stopped':'current'):'waiting';
   x.dataset.status=state;
   if(state==='current'||state==='stopped')x.setAttribute('aria-current','step');else x.removeAttribute('aria-current');
   x.querySelector('[data-step-label]').textContent=state==='done'?'완료':state==='current'?'확인 중':state==='stopped'?'연결 안 됨':'대기';
  });
 }
 const possessionStorage='jjung-known-artifact-owners-v1';
 const corridorCodes=new Set([1001,1002,1003,2001,2002,2003]);
 let signed=false,etag='',busy=false,activeOwner='',cacheKey='',lastState=null;
 function rememberPossession(state,now=Date.now()){
  const m=state.match,realm=state.owner.server;
  const active=m&&Number.isSafeInteger(m.revision)&&m.revision>0&&
   Number.isSafeInteger(m.startsAtMs)&&Number.isSafeInteger(m.endsAtMs)&&m.startsAtMs<=now&&now<m.endsAtMs&&
   m.endsAtMs-m.startsAtMs<=31*86400000&&typeof m.left==='string'&&typeof m.right==='string'&&m.left!==m.right&&
   [m.left,m.right].includes(state.owner.serverName);
  if(!active)return {...state,rows:[]};
  const scope=JSON.stringify([realm,m.revision,m.startsAtMs,m.endsAtMs,m.left,m.right]),map=new Map();
  let stored=null;
  try{const raw=window.localStorage.getItem(possessionStorage);if(raw?.length<=4096)stored=JSON.parse(raw);}catch{}
  const checked=x=>corridorCodes.has(x?.artifactId)&&['elyos','asmodian','none'].includes(x.ownerFaction)&&
   Number.isSafeInteger(x.observedAtMs)&&x.observedAtMs>=m.startsAtMs&&x.observedAtMs<m.endsAtMs&&x.observedAtMs<=now+5000&&
   now<(window.JjungArtifactCycleExpiry?.(window.SCHEDULE,state.owner.serverName,m,x.observedAtMs)??m.endsAtMs);
  if(stored?.scope===scope&&Array.isArray(stored.rows))for(const x of stored.rows.slice(0,6))if(checked(x))map.set(x.artifactId,x);
  const received=window.JjungArtifactLastReceived?.(state.owner.serverName,now);
  const samePair=received?.match?.startsAtMs===m.startsAtMs&&
   [received.match.left,received.match.right].every(name=>[m.left,m.right].includes(name));
  for(const x of [...(samePair?received.rows:[]),...state.rows.slice(0,12)]){
   if(!checked(x)||map.get(x.artifactId)?.observedAtMs>=x.observedAtMs)continue;
   const {artifactId,ownerFaction,observedAtMs}=x;
   map.set(artifactId,{artifactId,ownerFaction,observedAtMs});
  }
  const rows=[...map.values()].sort((a,b)=>a.artifactId-b.artifactId);
  const next={scope,rows};
  try{if(JSON.stringify(stored)!==JSON.stringify(next))window.localStorage.setItem(possessionStorage,JSON.stringify(next));}catch{}
  const siegePreparingAt=window.JjungArtifactPreparationAt?.(window.SCHEDULE,state.owner.serverName,m,now)??null;
  return {...state,rows,siegePreparingAt};
 }
 const make=(t,value,classes)=>{const el=document.createElement(t);if(value!==undefined)el.textContent=value;if(classes)el.className=classes;return el;};
 const req=(url,value,timeout=6000)=>fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json','X-Jjung-Test':'1',...(session?{'X-Jjung-Session':session}:{})},body:JSON.stringify(value),credentials:'omit',signal:AbortSignal.timeout(timeout)});

 function paintAuth(ok){
  document.querySelectorAll('[data-self-auth]').forEach(el=>{
   el.dataset.connected=ok?'1':'0';
   const label=ok?'앱 인증 확인':'앱 연결 확인 중';
   if(el.dataset.authStyle==='dot')el.setAttribute('aria-label',label);
   else el.textContent=label;
  });
 }
 window.JjungAppPublicJob=async identity=>{
  if(!signed||!session)return null;
  try{
   const r=await fetch('https://jjung-abyss-responsive.dakick.chatgpt.site/api/pvp-public-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:identity.name,server:identity.server,view:'avatar'}),credentials:'omit',signal:AbortSignal.timeout(9000)});
   if(!r.ok)return null;
   const d=await r.json();return {name:d.name,server:d.server,job:d.job};
  }catch{return null;}
 };
 function setSigned(b){
  signed=b;$('openAppSignin').hidden=b;$('integrationIntel').hidden=!b;
  if(!b){paintAuth(false);window.JjungSelfIdentityKey='';etag='';activeOwner='';cacheKey='';lastState=null;window.JjungPaintCharacterOverview?.(null);document.body.dataset.testMember='0';}
 }
 function pickOwner(owner){
  const key=owner.server+'/'+owner.name;if(activeOwner===key)return;activeOwner=key;window.JjungSelfIdentityKey=key;
  const serverSelect=$('serverSelect'),intelServer=$('intelServer');
  for(const select of [serverSelect,intelServer]){
   if(select&&[...select.options].some(o=>o.value===owner.serverName)){
    select.value=owner.serverName;select.dispatchEvent(new Event('change'));
   }
  }
  const profile=$('appProfileName');
  profile.textContent=owner.name;$('appProfileServer').textContent=owner.serverName;
  const character=$('character');character.querySelector('h1').textContent=owner.name;
  character.querySelector('.character-identity p').textContent=owner.serverName+'';
  $('appContext').querySelector('p').textContent='쭝터기에서 인식한 캐릭터와 최근 교전 기록을 표시합니다.';
  window.JjungPortraits?.applyVerifiedSelf(owner);
 }
 function sections(state){
  const d=$('integrationIntel');
  const pair=state.match?state.match.left+' - '+state.match.right:'공식 어비스 매칭 미확인';
  const cards=[];
  const card=(title,...content)=>{const e=make('article',undefined,'panel intel-card');e.append(make('h3',title),...content);cards.push(e);};
  const layers=make('ul',undefined,'intel-events artifact-board-layers');
  const ownerNames={elyos:'천족',asmodian:'마족',none:'미점령',siege:'점령전'};
  const corridorNames={1001:'뿌리',1002:'유황',1003:'군도',2001:'중앙',2002:'늪지',2003:'고목'};
  const corridorOrder=[1002,1001,1003,2003,2001,2002];
  for(const layer of [1,2]){
   const layerIds=corridorOrder.filter(id=>Math.trunc(id/1000)===layer);
   const incoming=new Map(state.rows.map(x=>[x.artifactId,x]));
   let found=layerIds.map(id=>incoming.get(id)).filter(Boolean);
   if(state.siegePreparingAt!=null){
    const observed=new Map(found.filter(x=>x.observedAtMs>=state.siegePreparingAt&&['elyos','asmodian'].includes(x.ownerFaction)).map(x=>[x.artifactId,x]));
    found=layerIds.map(artifactId=>observed.get(artifactId)||{artifactId,ownerFaction:'siege'});
   }
   const line=make('li');line.append(make('strong',layer===1?'하층':'중층'));
   const details=make('span',undefined,'artifact-corridors');
   if(!found.length)details.textContent='수신 미확인';
   found.forEach(x=>{
    const item=make('span',undefined,'artifact-corridor');
    item.append(make('span',corridorNames[x.artifactId],'artifact-corridor-name'));
    const kind=['elyos','asmodian','siege'].includes(x.ownerFaction)?x.ownerFaction:'';
    const chip=make('span',undefined,'artifact-owner-chip '+kind);
    if(kind){const mark=make('span',undefined,'game-artifact game-artifact-'+kind);mark.setAttribute('aria-hidden','true');chip.append(mark);}
    chip.append(document.createTextNode(ownerNames[x.ownerFaction]||'미확인'));
    item.append(chip);details.append(item);
   });
   line.append(details);
   layers.append(line);
  }
  card('실시간 전황판',make('p',pair),layers.cloneNode(true));
  const list=make('ul',undefined,'intel-events');
  for(const row of state.recent){
   const li=make('li'),who=make('span',undefined,'integration-person');
   const avatar=window.JjungPortraits?.badge(document,row);
   if(avatar)who.append(avatar);
   const id=make('a',row.name,'recent-compare-id');
   const picked=JSON.stringify({left:{name:state.owner.name,server:state.owner.server,job:window.JjungVerifiedJob?.()||state.owner.job},right:{name:row.name,server:row.server,job:row.job}});
   id.href='/jjungteogi-updates/pvp-session.html#live='+encodeURIComponent(picked);
   id.setAttribute('aria-label',row.name+' 장비 비교');
   who.append(id,make('small',row.server,'sub'));li.append(who);list.append(li);
  }
  if(!state.recent.length)list.append(make('li','아직 확인된 최근 교전이 없습니다.'));
  const act=state.activity;
  const summary=act&&Number.isSafeInteger(act.kills)?'현재 앱 세션 · 처치 '+act.kills+' · 어시스트 '+act.assists+' · 사망 '+act.deaths:'현재 앱 세션 교전 집계 미확인';
  card('내 캐릭터·최근 교전',make('p',state.owner.name+' · '+state.owner.serverName),make('p',summary,'sub'),list);
  cards.at(-1).id='myRecentCombat';
  d.replaceChildren(...cards);
  window.JjungRenderAbyssMatchBoard?.();
 }
 async function stateResponse(token,tag=''){
  const headers={'X-Jjung-Session':token,...(tag?{'If-None-Match':tag}:{})};
  return fetch(base+'/api/test/state',{headers,cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(5000)});
 }
 async function verifiedState(r){
  if(!r.ok)throw Error('state unavailable');
  const data=await r.json(),owner=data?.owner;
  if(typeof owner?.name!=='string'||!/^[가-힣A-Za-z0-9]{1,30}$/.test(owner.name)||
     !/^[12][0-9]{3}$/.test(owner.server)||typeof owner.serverName!=='string'||!owner.serverName||
     !Array.isArray(data.rows)||!Array.isArray(data.recent))throw Error('invalid state');
  return data;
 }
 function showState(raw,tag){
  lastState=raw;const state=rememberPossession(raw);
  etag=tag||'';pickOwner(state.owner);paintAuth(true);
  const key=JSON.stringify([state.rows,state.recent,state.activity,state.owner,state.enabled,state.batches,state.duplicates,state.match,state.receiveMode,state.siegePreparingAt]);
  if(key!==cacheKey){cacheKey=key;sections(state);window.JjungPaintCharacterOverview?.(state);}
 }
 async function refresh(){
  if(!signed||busy||verifying||document.hidden)return;busy=true;
  try{
   const r=await stateResponse(session,etag);
   if(r.status===304){if(lastState)showState(lastState,etag);else paintAuth(true);return;}
   if(r.status===401){session='';setSigned(false);page('home');return;}
   showState(await verifiedState(r),r.headers.get('ETag'));
  }catch{paintAuth(false);}finally{busy=false;}
 }
 async function login(automatic=false){
  if(verifying)return;
  verifying=true;
  permissionHelp.open=false;permissionHelp.hidden=true;
  if(!automatic&&!dialog.open)dialog.showModal();
  const fail=(message,permission=false)=>{
   if(!dialog.open)dialog.showModal();
   permissionHelp.hidden=!permission;
   permissionHelp.open=permission;
   paint(2,message,true);
  };
  paint(2,'쭝터기 앱에서 인식한 캐릭터를 확인하고 있습니다.');
  try{
   let response;
   if(signed&&session&&!automatic){
    response=await stateResponse(session);
    if(response.status===401){session='';setSigned(false);response=null;}
   }
   if(!response){
    pair=await findPair();
    if(!pair){fail('이 브라우저에서 앱 연결이 등록되지 않았습니다. 쭝터기 앱에서 홈페이지를 한 번 열어주세요.');return;}
    base='http://127.0.0.1:'+pair.port;
    permissionHelp.hidden=false;
    paint(2,'브라우저 알림이 뜨면 ‘허용’을 누르세요.');
    const r=await req('/api/test/login',{nonce:pair.key,...(automatic?{launch:ticket}:{})},35000);const d=await r.json();
    if(!r.ok){
     if(r.status===403&&!automatic){forgetPair();fail('기존 앱 연결이 만료됐습니다. 실행 중인 쭝터기 앱에서 홈페이지를 다시 열어주세요.');return;}
     fail(d.error||'캐릭터를 확인하지 못했습니다.');return;
    }
    if(!keyPattern.test(d.session||''))throw Error();
    session=d.session;response=await stateResponse(session);
   }
   const state=await verifiedState(response);
   savePair('localStorage',reconnectStorage,pair);
   savePair('sessionStorage',pairStorage,pair);
   usingRemembered=false;
   setSigned(true);document.body.dataset.testMember='1';
   const requested=location.hash.slice(1);
   const next=['character','combat','intel'].includes(requested)?requested:'home';
   history.replaceState(null,'',location.pathname+'#'+next);page(next);
   if(typeof resetPageScroll==='function')resetPageScroll();
   if(appRoute==='ranking'){history.replaceState(null,'',location.pathname+'#ranking');page('ranking');}
   showState(state,response.headers.get('ETag'));
   permissionHelp.hidden=true;
   paint(3,'로그인되었습니다. 창을 닫고 내 캐릭터 또는 전황 분석을 이용하세요.');
  }catch{fail('쭝터기와 연결되지 않았습니다. 앱이 실행 중인지 확인해 주세요. 앱을 다시 실행했다면 앱에서 홈페이지를 한 번 다시 열어주세요.',true);}
  finally{verifying=false;}
 }
 $('openAppSignin').addEventListener('click',()=>void login());
 $('loginRequiredAction').addEventListener('click',()=>void login());
 retry.addEventListener('click',()=>void login());
 dialog.addEventListener('close',()=>{
  const target=signed?document.querySelector('.account-controls .profile'):$('openAppSignin');
  target?.focus({preventScroll:true});
 });
 setSigned(false);document.body.dataset.testMember='0';
 if(autoLaunch)void login(true);
 setInterval(refresh,8000);document.addEventListener('visibilitychange',refresh);
})();
