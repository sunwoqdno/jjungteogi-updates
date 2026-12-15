(() => {
 'use strict';
 const positive=v=>Number.isSafeInteger(v)&&v>0;
 function serverStandings(rows){
  if(!Array.isArray(rows))return [];
  const seen=new Set(), sums=new Map();
  for(const row of rows){
   if(!positive(row?.rank)||row.rank>50||seen.has(row.rank)||!positive(row.score)||typeof row.server!=='string')continue;
   const server=row.server.trim();
   if(!server||server.length>32||/^(?:미확인|미지정|unknown|[-—])$/i.test(server))continue;
   seen.add(row.rank);
   const info=sums.get(server)||{server,total:0,count:0};
   if(!Number.isSafeInteger(info.total+row.score))continue;
   info.total+=row.score;info.count++;
   sums.set(server,info);
  }
  const sorted=[...sums.values()].sort((a,b)=>b.total-a.total||a.server.localeCompare(b.server,'ko'));
  let previous=null;
  return sorted.map((entry,i)=>{const place=previous?.total===entry.total?previous.place:i+1;previous={...entry,place};return previous;}).filter(x=>x.place<=3);
 }
 if(typeof module!=='undefined')module.exports={serverStandings};
 if(typeof document==='undefined')return;
 const list=document.getElementById('serverCupRanks');
 if(!list)return;
 const num=new Intl.NumberFormat('ko-KR');
 const el=(tag,classes,text)=>{const n=document.createElement(tag);if(classes)n.className=classes;if(text!==undefined)n.textContent=text;return n;};
 let last;
 function update(){
  const feed=window.RANKS?.find(x=>x.p==='rp-week');const ranks=serverStandings(feed?.data?.rows);
  const key=JSON.stringify(ranks);if(last===key)return;last=key;
  list.replaceChildren(...ranks.map(row=>{
   const li=el('li');li.dataset.place=String(row.place);li.style.setProperty('--bar',(row.total/ranks[0].total*100).toFixed(2)+'%');
   const medal=el('div','cup-ranking rank');
   medal.setAttribute('aria-label',row.place+'위');
   medal.innerHTML=window.rankIcon(row.place-1);
   medal.append(el('span',null,String(row.place).padStart(2,'0')));
   const body=el('div'), name=el('h3',null,row.server);
   const points=el('strong','cup-score');points.append(el('span',null,num.format(row.total)),el('small',null,'RP'));
   const track=el('div','cup-track');track.setAttribute('aria-hidden','true');track.append(el('span'));
   body.className='cup-metrics';
   const flourish=el('span','cup-flourish');flourish.setAttribute('aria-hidden','true');
   flourish.append(el('span','cup-art'),el('span','cup-sweep'),el('span','cup-sparks'));
   body.append(name,points,track);li.append(flourish,medal,body);return li;
  }));
 }
 update();
 window.addEventListener('jjung-data-refresh',update);
})();
