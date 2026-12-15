(()=>{
 'use strict';
 const section=document.querySelector('.home-community'),home=document.getElementById('home');
 if(!section||!home)return;
 const allowed={
  inven:u=>u.hostname==='www.inven.co.kr'&&/^\/board\/aion2\/6388\/\d+$/.test(u.pathname)&&!u.search,
  gallery:u=>u.hostname==='gall.dcinside.com'&&u.pathname==='/mgallery/board/view/'&&u.searchParams.size===2&&u.searchParams.get('id')==='aion2'&&/^\d+$/.test(u.searchParams.get('no')||''),
  patch:u=>nc(u,'update'),cm:u=>nc(u,'cm_story')
 };
 const nc=(u,name)=>u.hostname==='aion2.plaync.com'&&u.pathname==='/ko-kr/board/'+name+'/view'&&u.searchParams.size===1&&/^[a-f0-9]{24}$/.test(u.searchParams.get('articleId')||'');
 const refreshMs=60_000;
 const cards=[...section.querySelectorAll('[data-community-source]')];
 function safeLink(raw,key){
  try{const u=new URL(raw);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash&&allowed[key]?.(u)?u.href:null;}catch{return null;}
 }
 function render(sources){
  for(const card of cards){
   const key=card.dataset.communitySource,feed=sources?.[key],nodes=[],status=card.querySelector('[data-feed-status]');
   for(const item of (Array.isArray(feed?.items)?feed.items:[]).slice(0,5)){
    const href=safeLink(item?.url,key);
    if(!href||typeof item?.title!=='string'||!item.title.trim())continue;
    const row=document.createElement('li'),a=document.createElement('a'),title=document.createElement('span');
    a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.title=title.textContent=item.title.slice(0,145);
    a.append(title);
    if(typeof item.date==='string'&&/^(?:\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}|\d{2}\.\d{2}\.\d{2})$/.test(item.date)){
     const date=document.createElement('small');date.textContent=item.date.replace(/^\d{4}-(\d{2})-(\d{2})$/,'$1.$2');a.append(date);
    }
    row.append(a);nodes.push(row);
   }
   const stamp=Number.isSafeInteger(feed?.checkedAt)?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'}).format(feed.checkedAt):'';
   status.textContent=!nodes.length?'조회 불가':feed.state==='cached'?(stamp?'갱신 지연 · '+stamp:'갱신 지연 · 마지막 확인 글'):'최신 '+nodes.length+'건';
   status.title=stamp?'마지막 확인: '+stamp:'';
   card.querySelector('ul').replaceChildren(...nodes);
  }
 }
 let inView=false,checked=0,busy=false,lastSources=null;
 async function refresh(){
  if(busy||!inView||document.hidden||home.classList.contains('hidden')||Date.now()-checked<refreshMs)return;
  busy=true;checked=Date.now();
  const abort=new AbortController();const timeout=setTimeout(()=>abort.abort(),20_000);
  try{
   const r=await fetch('https://jjung-abyss-responsive.dakick.chatgpt.site/api/community-posts',{signal:abort.signal,credentials:'same-origin',cache:'no-store'});
   if(!r.ok)throw Error('list');
   const d=await r.json();if(!d?.sources)throw Error('list');
   lastSources=d.sources;render(lastSources);
  }catch{render(lastSources&&Object.fromEntries(Object.entries(lastSources).map(([key,feed])=>[key,{...feed,state:'cached'}])));}
  finally{clearTimeout(timeout);busy=false;}
 }
 if(typeof IntersectionObserver==='function')new IntersectionObserver(entries=>{
  inView=entries[0]?.isIntersecting===true;if(inView)void refresh();
 },{rootMargin:'180px 0px'}).observe(section);
 else{inView=true;void refresh();}
 document.addEventListener('visibilitychange',refresh);
 window.addEventListener('pageshow',refresh);
 window.addEventListener('hashchange',refresh);
 setInterval(refresh,refreshMs);
})();
