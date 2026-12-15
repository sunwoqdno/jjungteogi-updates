'use strict';
const LIMIT=32768;
const REPLAY_JOBS=Object.freeze({'검성':'gladiator','수호성':'templar','살성':'assassin','궁성':'ranger','마도성':'sorcerer','정령성':'elementalist','치유성':'cleric','호법성':'chanter','권성':'fighter'});
const replayJobIcon=job=>Object.hasOwn(REPLAY_JOBS,job)?'/jjungteogi-updates/icons/'+REPLAY_JOBS[job]+'.png':null;
const STRING=(value,max)=>typeof value==='string'&&value.length>0&&value.length<=max&&!/[\u0000-\u001f\u007f]/u.test(value);
const SERVER=x=>typeof x==='string'&&/^[12][0-9]{3}$/.test(x)&&!x.endsWith('000');
// Display only: IDs and raw slot keys remain the comparison keys.
// Realm labels from the existing verified PlayNC KR origin-server list.
const REALM_NAMES=new Map([
 ...'시엘 네자칸 바이젤 카이시넬 유스티엘 아리엘 프레기온 메스람타에다 히타니에 나니아 타하바타 루터스 페르노스 다미누 카사카 바카르마 챈가룽 코치룽 이슈타르 티아마트 포에타'.split(' ').map((name,i)=>[String(1001+i),name]),
 ...'이스라펠 지켈 트리니엘 루미엘 마르쿠탄 아스펠 에레슈키갈 브리트라 네몬 하달 루드라 울고른 무닌 오다르 젠카카 크로메데 콰이링 바바룽 파프니르 인드나흐 이스할겐'.split(' ').map((name,i)=>[String(2001+i),name])
]);
const SLOTS=new Map(Object.entries({
 mainhand:'주무기',subhand:'보조무기',helmet:'투구',shoulder:'어깨',torso:'상의',pants:'하의',
 gloves:'장갑',boots:'신발',pendant:'펜던트',necklace:'목걸이',belt:'허리띠',cape:'망토',
 amulet:'아뮬렛',wing:'날개',wings:'날개',ring1:'반지 1',ring2:'반지 2',ringleft:'반지 1',ringright:'반지 2',
 earring1:'귀걸이 1',earring2:'귀걸이 2',earringleft:'귀걸이 1',earringright:'귀걸이 2',
 bracelet1:'팔찌 1',bracelet2:'팔찌 2',braceletleft:'팔찌 1',braceletright:'팔찌 2',
 brooch1:'브로치 1',brooch2:'브로치 2',seal1:'인장 1',seal2:'인장 2',rune1:'룬 1',rune2:'룬 2'
}));
const OFFICIAL_SKILL_IDS=new Map(Object.entries({
 '12430000':'방패 돌격','12710000':'체력 강화','12740000':'철벽 방어','12790000':'생존 의지'
}));
const playerLabel=p=>p.name+' · '+(REALM_NAMES.get(p.server)||'서버명 미확인');
const avatarBadge=(doc,player,record)=>doc.defaultView?.JjungPortraits?.badge(doc,player,{lookupPortrait:record.preview!==true});
function addAvatar(doc,parent,player,record){
 const avatar=avatarBadge(doc,player,record);
 if(avatar){parent.classList.add('has-pvp-avatar');parent.append(avatar);}
}

function slotLabel(raw){
 const code=raw.replace(/[-_ ]/g,'').toLowerCase();
 const arcana=/^arcana(0?[1-9]|10)$/.exec(code);
 if(arcana)return '아르카나 '+Number(arcana[1]);
 if(SLOTS.has(code))return SLOTS.get(code);
 return /[가-힣]/u.test(raw)?raw:'장비 부위 미확인';
}
const ICON_BASE='https://assets.playnccdn.com/static-aion2-gamedata/resources/';
const ICON_FILE=/^[A-Za-z0-9_-]{1,160}\.png$/;
const catalog=typeof module==='object'?require('./pvp-gear-icons.js'):{legacy:LEGACY_GEAR_ICONS,byId:OFFICIAL_GEAR_ICONS};
const slotKey=slot=>{const label=slotLabel(slot);return label==='장비 부위 미확인'?slot:label;};
const knownIcons=new Map();
for(const [slot,name,file] of catalog.legacy){
 const key=slotKey(slot)+'\0'+name;
 knownIcons.set(key,knownIcons.has(key)&&knownIcons.get(key)!==file?null:file);
}
const itemId=x=>typeof x==='string'&&/^[0-9]{6,12}$/.test(x);
function itemIcon(row){
 const file=row.iconFile??(itemId(row.itemId)?catalog.byId[row.itemId]:undefined)??knownIcons.get(slotKey(row.slot)+'\0'+row.name);
 return typeof file==='string'&&ICON_FILE.test(file)?ICON_BASE+file:null;
}
function detailLabel(raw){
 const parts=/^아르카나 · (.+?)(?: (\+?\d+))?$/u.exec(raw);
 if(!parts||/[가-힣]/u.test(parts[1]))return raw;
 const name=OFFICIAL_SKILL_IDS.get(parts[1])||'스킬명 미확인';
 return '아르카나 · '+name+(parts[2]?' '+parts[2]:'');
}
function readFragment(fragment){
 const m=/^#v([12])\.([A-Za-z0-9_-]{1,32768})$/.exec(fragment);
 if(!m||m[2].length>LIMIT||(m[1]==='2'&&m[2].length>29000))throw Error('fragment');
 return [m[1], Uint8Array.from(atob(m[2].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))];
}
function comparisonRecord(fragment){
 const [version,bytes]=readFragment(fragment);
 if(version!=='1')throw Error('format');
 return decodeRecord(bytes);
}
async function comparisonRecordAsync(fragment){
 const [version,bytes]=readFragment(fragment);
 if(version==='1')return decodeRecord(bytes);
 const limit=786432;
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const out=new Uint8Array(limit);
 let total=0;
 try{
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   if(total+value.length>limit)throw Error('size');
   out.set(value,total);
   total+=value.length;
  }
 }catch(error){
  await reader.cancel().catch(()=>{});
  throw error;
 }finally{reader.releaseLock();}
 return decodeRecord(out.subarray(0,total));
}
 const fitted=(value,cap,key)=>Array.isArray(value)&&value.length<=cap&&new Set(value.map(x=>x?.[key])).size===value.length;
 function checkedPlayer(p){
  if(!p||!STRING(p.name,50)||!SERVER(p.server)||!fitted(p.equipment,48,'slot')||!fitted(p.stats,32,'label'))throw Error('profile');
  const equipment=p.equipment.map(row=>{
   if(!STRING(row?.slot,48)||!STRING(row.name,100)||!Array.isArray(row.details)||row.details.length>16||!row.details.every(v=>STRING(v,110)))throw Error('equipment');
   const checked={slot:row.slot,name:row.name,details:row.details};
   if(itemId(row.itemId))checked.itemId=row.itemId;
   if(typeof row.iconFile==='string'&&ICON_FILE.test(row.iconFile))checked.iconFile=row.iconFile;
   return checked;
  });
  const stats=p.stats.map(row=>{
   if(!STRING(row?.label,48)||!STRING(row.value,48)||!['public','equipment'].includes(row.kind))throw Error('stat');
   return {label:row.label,value:row.value,kind:row.kind};
  });
  const job=replayJobIcon(p.job)?p.job:null;
  return {name:p.name,server:p.server,equipment,stats,...(job?{job}:{})};
 }
const replayHitLabels={miss:'빗나감',evade:'회피',block:'막기',resist:'저항',parry:'무기 막기',dodge:'회피'};
function checkedReplay(raw,viewedAt){
 if(!raw||!Number.isInteger(raw.wins)||!Number.isInteger(raw.losses)||raw.wins<0||raw.losses<0||raw.wins+raw.losses>20)return null;
 const out={wins:raw.wins,losses:raw.losses,events:[]};
 if(!Array.isArray(raw.events)||!raw.events.length||raw.events.length>32||!Number.isSafeInteger(raw.startedAt)
    ||raw.startedAt>viewedAt||raw.startedAt<viewedAt-7*86400000)return out;
 let prev=-1;
 for(const e of raw.events){
  if(!e||!Number.isSafeInteger(e.ms)||e.ms<0||e.ms<prev||e.ms>120000||raw.startedAt+e.ms>viewedAt
     ||!['left','right'].includes(e.side)||!['damage','hit_result','kill','death'].includes(e.kind))return out;
  if(e.kind==='damage'&&(!Number.isSafeInteger(e.amount)||e.amount<1||e.amount>1000000000))return out;
  if(e.kind==='hit_result'&&!Object.hasOwn(replayHitLabels,e.result))return out;
  prev=e.ms;
 }
 return {...out,startedAt:raw.startedAt,events:raw.events.map(({ms,side,kind,amount,result})=>({ms,side,kind,amount,result}))};
}
function replayScore(r){
 const total=(r?.wins??0)+(r?.losses??0);
 return total?{total,pct:numberText(Math.round(r.wins/total*1000)/10),mood:r.wins===r.losses?'tie':r.wins>r.losses?'win':'loss'}:null;
}
function decodeRecord(bytes){
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(!data||!Number.isSafeInteger(data.viewedAt)||data.viewedAt<=0||data.viewedAt>Date.now()+300000)throw Error('time');
 const left=checkedPlayer(data.left),right=checkedPlayer(data.right);
 if(left.name===right.name&&left.server===right.server)throw Error('same profile');
 const record={left,right,viewedAt:data.viewedAt};
 const replay=checkedReplay(data.replay,data.viewedAt);if(replay)record.replay=replay;
 if(data.recent!==undefined){
  if(!Array.isArray(data.recent)||data.recent.length>9)throw Error('recent');
  const key=p=>p.server+':'+p.name;
  const seen=new Set([key(left),key(right)]);
  record.recent=data.recent.map(row=>{
   if(!row||!STRING(row.name,50)||!SERVER(row.server)||seen.has(key(row)))throw Error('recent');
   seen.add(key(row));
   if(row.equipment===undefined)return {name:row.name,server:row.server};
   const item=checkedPlayer(row);
   if(!item.equipment.length)throw Error('recent equipment');
   return item;
  });
 }
 return record;
}
function readLivePair(fragment){
 if(typeof fragment!=='string'||!fragment.startsWith('#live=')||fragment.length>2400)throw Error('route');
 const pair=JSON.parse(decodeURIComponent(fragment.slice(6)));
 const check=p=>{
  if(typeof p?.name!=='string'||!/^[가-힣A-Za-z0-9]{1,30}$/u.test(p.name)||!SERVER(p.server))throw Error('identity');
  return {name:p.name,server:p.server,...(replayJobIcon(p.job)?{job:p.job}:{})};
 };
 const left=check(pair?.left),right=check(pair?.right);
 if(left.name===right.name&&left.server===right.server)throw Error('same profile');
 return {left,right};
}
async function loadLivePair(pair,fetcher=fetch){
 const pick=async id=>{
  const blank={...id,equipment:[],stats:[]};
  try{
   const response=await fetcher('https://jjung-abyss-responsive.dakick.chatgpt.site/api/pvp-public-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:id.name,server:id.server,view:'gear'}),signal:AbortSignal.timeout(40000)});
   if(!response.ok)return blank;
   const profile=await response.json();
   if(profile?.name!==id.name||profile.server!==id.server)return blank;
   return checkedPlayer({...profile,job:profile.job||id.job});
  }catch{return blank;}
 };
 const [left,right]=await Promise.all([pick(pair.left),pick(pair.right)]);
 return {left,right,viewedAt:Date.now(),live:true};
}
function numericGearLine(line){
 const level=/^(강화|돌파) \+([0-9]{1,3})$/u.exec(line);
 if(level)return {key:'단계:'+level[1],value:Number(level[2]),unit:'단계'};
 const m=/^(기본|각인|마석|신석·영석) · (.+?) ([+-]?(?:[0-9]{1,9}|[0-9]{1,3}(?:,[0-9]{3}){1,2})(?:\.[0-9]{1,4})?) *(%)?$/u.exec(line);
 if(!m)return null;
 const name=m[2].trim().replace(/ +/g,' ');
 if(!name||/[~∼–—+−/()]|(?:^| )\d+(?:\.\d+)?$/u.test(name))return null;
 return {key:m[1]+':'+name.toLowerCase(),value:Number(m[3].replace(/,/g,'')),unit:m[4]?'%p':''};
}
function gearDeltas(left,right){
 const once=rows=>{
  const values=new Map();
  rows.forEach((row,index)=>{
   const n=numericGearLine(row);
   if(n)values.set(n.key,values.has(n.key)?null:{...n,index});
  });
  return values;
 };
 const mine=new Map(),theirs=new Map();
 if(!left||!right)return [mine,theirs];
 const lhs=once(left.details),rhs=once(right.details);
 for(const [key,a] of lhs){
  const b=rhs.get(key);
  if(!a||!b||a.unit!==b.unit)continue;
  const delta=Number((a.value-b.value).toFixed(4));
  if(!delta)continue;
  const diff=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:4}).format(Math.abs(delta))+a.unit;
  mine.set(a.index,{high:delta>0,text:diff+(delta>0?' 높음':' 낮음')});
  theirs.set(b.index,{high:delta<0,text:diff+(delta<0?' 높음':' 낮음')});
 }
 return [mine,theirs];
}
// An observed gear subtotal, never a prediction of the game's stacking or hit formula.
const PVP_OPTIONS=[
 ['PvP 피해 증폭','상대 캐릭터에게 주는 피해','전용'],
 ['PvP 피해 내성','상대 캐릭터에게 받는 피해를 줄이는 옵션','전용'],
 ['PvP 공격력','상대 캐릭터와 싸울 때 적용되는 공격력','전용'],
 ['PvP 방어력','상대 캐릭터와 싸울 때 적용되는 방어력','전용'],
 ['PvP 명중','상대 캐릭터를 공격할 때 쓰이는 명중 관련 옵션','전용'],
 ['PvP 회피','상대 캐릭터의 공격을 피하는 데 쓰이는 옵션','전용'],
 ['PvP 막기','상대 캐릭터의 공격을 막는 데 쓰이는 옵션','전용'],
 ['PvP 치명타','상대 캐릭터를 공격할 때 쓰이는 치명타 관련 옵션','전용'],
 ['PvP 치명타 저항','상대 캐릭터의 치명타에 대한 저항 옵션','전용'],
 ['명중','공격 명중에 관련된 일반 옵션','일반'],
 ['추가 명중','별도로 표시된 추가 명중 옵션','일반'],
 ['회피','공격 회피에 관련된 일반 옵션','일반'],
 ['추가 회피','별도로 표시된 추가 회피 옵션','일반'],
 ['막기','공격 막기에 관련된 일반 옵션','일반'],
 ['치명타','공격의 치명타에 관련된 일반 옵션','일반'],
 ['피해 증폭','피해를 높이는 일반 옵션','일반'],
 ['피해 내성','받는 피해를 줄이는 일반 옵션','일반'],
 ['치명타 저항','치명타에 대한 저항 옵션','일반']
];
const optionByKey=new Map(PVP_OPTIONS.map(x=>[x[0].toLowerCase(),x]));
const numberText=n=>new Intl.NumberFormat('ko-KR',{maximumFractionDigits:4}).format(n);
function pvpOption(line){
 const n=numericGearLine(line);
 if(!n)return null;
 const label=optionByKey.get(n.key.slice(n.key.indexOf(':')+1));
 return label?{label,amount:n.value,unit:n.unit?'%':''}:null;
}
function pvpGearSummary(gear){
 const map=new Map();
 for(const item of gear){
  const slots=new Map();
  for(const line of item.details){
   const n=pvpOption(line);
   if(!n)continue;
   const key=n.label[0]+'|'+n.unit;
   const slot=slots.get(key)??{values:[],n};
   slot.values.push(n.amount);slots.set(key,slot);
  }
  for(const [key,{values,n}] of slots){
   let entry=map.get(key);
   if(!entry){entry={meta:n.label,unit:n.unit,value:0,parts:[]};map.set(key,entry);}
   entry.value=Number((entry.value+values.reduce((a,b)=>a+b,0)).toFixed(4));
   entry.parts.push({slot:item.slot,values});
  }
 }
 return map;
}
const FOCUS_GROUPS=[
 ['명중',['PvP 명중','명중','추가 명중']],
 ['피해 증폭',['PvP 피해 증폭','피해 증폭']],
 ['막기',['PvP 막기','막기']],
 ['치명타',['PvP 치명타','치명타']],
 ['회피',['PvP 회피','회피','추가 회피']],
 ['치명타 저항',['PvP 치명타 저항','치명타 저항']],
 ['피해 내성',['PvP 피해 내성','피해 내성']]
];
const familyFor=new Map(FOCUS_GROUPS.flatMap(([group,labels])=>labels.map(label=>[label,group])));
const DEFAULT_FOCUS=FOCUS_GROUPS.slice(0,4).map(([group])=>group);
function focusGroups(gear){
 const counts=new Map();let pvpCritStone=false;
 for(const item of gear)for(const detail of item.details){
  if(!/^(각인|마석) · /u.test(detail))continue;
  const option=pvpOption(detail)?.label[0];
  const group=familyFor.get(option);
  if(option==='PvP 치명타'&&detail.startsWith('마석 · '))pvpCritStone=true;
  if(group)counts.set(group,(counts.get(group)??0)+1);
 }
 const ranked=[...counts].sort((a,b)=>b[1]-a[1]);
 const total=ranked.reduce((sum,[,n])=>sum+n,0);
 if(total<4||ranked[0][1]<2)return [];
 const result=[ranked[0][0]];
 if(ranked[1]?.[1]>=2&&ranked[1][1]/total>=.2&&ranked[0][1]/total<.7)result.push(ranked[1][0]);
 else if(pvpCritStone&&!result.includes('치명타'))result.push('치명타');
 return result;
}
const MATCHUP_ROWS=[
 {title:'내 공격 · 막기',left:['명중','PvP 명중','추가 명중'],right:['막기','PvP 막기'],unit:'',attack:0,block:true},
 {title:'내 공격 · PvP 피해 증폭',left:['PvP 피해 증폭'],right:['PvP 피해 내성'],unit:'%',attack:0},
 {title:'상대 공격 · 치명타',left:['치명타 저항','PvP 치명타 저항'],right:['치명타','PvP 치명타'],unit:'',attack:1},
 {title:'상대 공격 · 막기',left:['막기','PvP 막기'],right:['명중','PvP 명중','추가 명중'],unit:'',attack:1,block:true},
 {title:'내 공격 · 회피',left:['명중','PvP 명중','추가 명중'],right:['회피','PvP 회피','추가 회피'],unit:'',attack:0},
 {title:'상대 공격 · 회피',left:['회피','PvP 회피','추가 회피'],right:['명중','PvP 명중','추가 명중'],unit:'',attack:1},
 {title:'상대 공격 · PvP 피해 증폭',left:['PvP 피해 내성'],right:['PvP 피해 증폭'],unit:'%',attack:1},
 {title:'내 공격 · 치명타',left:['치명타','PvP 치명타'],right:['치명타 저항','PvP 치명타 저항'],unit:'',attack:0},
 {title:'내 공격 · PvP 피해 증폭 (수치)',left:['PvP 피해 증폭'],right:['PvP 피해 내성'],unit:'',attack:0,optional:true},
 {title:'상대 공격 · PvP 피해 증폭 (수치)',left:['PvP 피해 내성'],right:['PvP 피해 증폭'],unit:'',attack:1,optional:true}
];
const extraMatchups=[
 ['일반 피해 증폭',['피해 증폭'],['피해 내성'],'%'],
 ['철벽',['철벽 관통'],['철벽'],'%'],
 ['치명타 피해',['치명타 피해 증폭'],['치명타 피해 내성'],'%'],
 ['강타',['강타'],['강타 저항'],'%'],
 ['상태이상',['상태이상 적중'],['상태이상 저항'],'%'],
 ['전방 피해',['전방 피해 증폭'],['전방 피해 내성'],'%'],
 ['후방 피해',['후방 피해 증폭'],['후방 피해 내성'],'%'],
 ['무기 피해',['무기 피해 증폭'],['무기 피해 내성'],'%']
].flatMap(([title,off,def,unit])=>[
 {title:'내 공격 · '+title,left:off,right:def,unit,attack:0,optional:true},
 {title:'상대 공격 · '+title,left:def,right:off,unit,attack:1,optional:true}
]);
function matchupRows(left,right){
 const values=gear=>{
  const out=new Map();
  for(const item of gear)for(const line of item.details){
   const n=numericGearLine(line);
   if(!n)continue;
   const key=n.key.slice(n.key.indexOf(':')+1)+'|'+(n.unit?'%':'');
   out.set(key,(out.get(key)??0)+n.value);
  }
  return out;
 };
 const maps=[values(left),values(right)];
 return [...MATCHUP_ROWS,...extraMatchups].map(row=>{
  const sides=[row.left,row.right].map((names,i)=>{
   const terms=names.filter(name=>maps[i].has(name.toLowerCase()+'|'+row.unit))
    .map(name=>({name,value:maps[i].get(name.toLowerCase()+'|'+row.unit)}));
   const total=terms.length?Number(terms.reduce((sum,term)=>sum+term.value,0).toFixed(4)):null;
   return {label:names[0],terms,total};
  });
  const gap=sides.every(side=>side.total!==null)
   ?Number((sides[row.attack].total-sides[1-row.attack].total).toFixed(4)):null;
  const blockPen=row.block?['막기 관통','pvp 막기 관통'].flatMap(name=>['','%'].flatMap(unit=>{
   const value=maps[row.attack].get(name+'|'+unit);
   return value===undefined?[]:[numberText(value)+unit];
  })):[];
  return {...row,sides,gap,blockPen};
 }).filter(row=>!row.optional||row.sides.some(side=>side.total!==null));
}
const styleOrder=['막기','회피','치명타 저항','피해 내성','명중','피해 증폭','치명타'];
function styleHasPvP(gear,kind){
 return gear.some(item=>item.details.some(line=>/^(각인|마석) · /u.test(line)&&pvpOption(line)?.label[0]==='PvP '+kind));
}
function styleTitle(gear,groups=focusGroups(gear)){
 if(!groups.length)return '특화 미확인';
 return groups.map(g=>({
  '치명타':'치명','치명타 저항':'치저',
  '피해 증폭':styleHasPvP(gear,'피해 증폭')?'피피증':'피증',
  '피해 내성':styleHasPvP(gear,'피해 내성')?'PvP 피내':'피내'
 }[g]??g)).join(' + ');
}
function prioritizedMatchups(left,right,rows=matchupRows(left,right)){
 const focus=[focusGroups(left),focusGroups(right)],gear=[left,right],out=[];
 const lookup=new Map(rows.map(row=>[row.title,row]));
 const route=(side,group)=>{
  const offense=group==='명중'||group==='치명타'||group==='피해 증폭';
  const attack=offense?side:1-side;
  const name=axis=>(attack===0?'내 공격 · ':'상대 공격 · ')+axis;
  if(group==='막기'||group==='회피')return lookup.get(name(group));
  if(group==='치명타'||group==='치명타 저항')return lookup.get(name('치명타'));
  if(group==='피해 증폭'||group==='피해 내성'){
   const pvpRows=[lookup.get(name('PvP 피해 증폭')),lookup.get(name('PvP 피해 증폭 (수치)'))].filter(Boolean);
   const general=lookup.get(name('일반 피해 증폭'));
   const known=(row)=>row?.sides[side].total!=null;
   const pvp=pvpRows.find(r=>r.gap!==null)??pvpRows.find(known);
   if(styleHasPvP(gear[side],group))return pvp??pvpRows[0];
   return known(general)?general:pvp;
  }
  if(group==='명중'){
   // Don't default to Block when there's no observed corresponding defense.
   const known=focus[1-side].filter(g=>g==='막기'||g==='회피');
   const ordered=[...new Set([...known,'회피','막기'])];
   const possible=ordered.map(name).map(k=>lookup.get(k)).filter(row=>row&&row.sides[1-side].total!==null);
   return possible[0]??null;
  }
  return null;
 };
 for(const side of [1,0]){
  const priority=side===1?styleOrder:['피해 증폭','치명타',...styleOrder.filter(g=>g!=='피해 증폭'&&g!=='치명타')];
  const order=[...focus[side]].sort((a,b)=>priority.indexOf(a)-priority.indexOf(b));
  for(const group of order){
   const entry=route(side,group);
   // Show why a known opponent focus could not be compared, but avoid tacking on
   // an incomplete self-side row just to fill the three visible slots.
   if(!entry||out.includes(entry)||side===0&&entry.gap===null)continue;
   out.push(entry);
   if(out.length===3)return out;
  }
 }
 return out;
}
function matchupFormula({sides,unit,attack,gap}){
 const inputs=sides.map((side,i)=>{
  const label=(i===0?'내 ':'상대 ')+side.label;
  if(side.total===null)return label+' = 미확인';
  const terms=side.terms.map(t=>t.name+' '+numberText(t.value)+unit);
  return label+' = '+terms.join(' + ')+' = '+numberText(side.total)+unit;
 });
 const diff=gap===null?'한쪽 장비 옵션을 확인하지 못해 차이를 계산할 수 없습니다.'
  :'공격 쪽 '+numberText(sides[attack].total)+unit+' − 방어 쪽 '+numberText(sides[1-attack].total)+unit+' = '+(gap>0?'+':'')+numberText(gap)+(unit?'%p':'');
 return {inputs,diff};
}
// Starts once the affected row is visible. Final data is never dependent on animation.
const viewportMotionRuns=new WeakMap();
const motionDisplayFormat=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:4});
function countValue(node,value,unit=''){
 node.textContent=numberText(value)+unit;
 node.setAttribute('data-motion-value',String(value));
 node.setAttribute('data-motion-unit',unit);
 return node;
}
function markMotionBar(meter,value,max){
 meter.min=0;meter.max=max;meter.value=value;
 meter.setAttribute('data-motion-bar',String(value));
 meter.setAttribute('aria-hidden','true');
 return meter;
}
function installViewportMotion(root,view,selector='.matchup-names,.matchup-row,.focus-pvp tbody tr,.focus-player'){
 if(!root?.querySelectorAll||!view?.IntersectionObserver||!view.requestAnimationFrame)return;
 viewportMotionRuns.get(root)?.();
 const reduced=view.matchMedia?.('(prefers-reduced-motion: reduce)');
 if(reduced?.matches)return;
 const rows=[...root.querySelectorAll(selector)];
 const active=new Map();
 let finished=false;
 const obs=new view.IntersectionObserver(entries=>{
  if(finished)return;
  for(const e of entries){
   if(!e.isIntersecting||e.intersectionRatio<.24)continue;
   const target=e.target;obs.unobserve(target);
   if(reduced?.matches)continue;
   target.classList.add('scroll-motion-in');
   const digits=[...target.querySelectorAll('[data-motion-value]')].map((node,index)=>{
    const value=Number(node.getAttribute('data-motion-value')),unit=node.getAttribute('data-motion-unit')??'';
    const visual=node.ownerDocument.createElement('span'),accessible=node.ownerDocument.createElement('span');
    const end=motionDisplayFormat.format(value)+unit;
    visual.setAttribute('aria-hidden','true');visual.className='motion-count-digit';
    visual.textContent='0'+unit;accessible.className='insight-sr';accessible.textContent=end;
    node.replaceChildren(visual,accessible);
    return {node,visual,value,unit,end,delay:54*Math.min(index,4),places:Math.min(4,String(value).split('.')[1]?.length??0)};
   });
   const bars=[...target.querySelectorAll('[data-motion-bar]')].map(node=>{
    const value=Number(node.getAttribute('data-motion-bar'));node.value=0;return {node,value};
   });
   if(!digits.length&&!bars.length)continue;
   const duration=1120,start=view.performance.now();
   let frame=0;
   const restore=()=>{
    if(frame)view.cancelAnimationFrame(frame);
    for(const d of digits)d.node.textContent=d.end;
    for(const b of bars)b.node.value=b.value;
    active.delete(target);
   };
   const tick=now=>{
    if(finished||target.isConnected===false||reduced?.matches){restore();return;}
    const elapsed=now-start;
    const progress=delay=>1-Math.pow(1-Math.max(0,Math.min(1,(elapsed-delay)/duration)),2.6);
    for(const b of bars)b.node.value=b.value*progress(0);
    for(const d of digits){
     const v=+(d.value*progress(d.delay)).toFixed(d.places);
     d.visual.textContent=motionDisplayFormat.format(v)+d.unit;
    }
    if(elapsed>=duration+(digits.at(-1)?.delay??0)){restore();return;}
    frame=view.requestAnimationFrame(tick);
   };
   active.set(target,restore);frame=view.requestAnimationFrame(tick);
  }
 },{threshold:[.24],rootMargin:'0px 0px -6% 0px'});
 for(const row of rows)obs.observe(row);
 viewportMotionRuns.set(root,()=>{
  finished=true;obs.disconnect();for(const restore of active.values())restore();
 });
}
function matchupPanel(doc,left,right){
 const mk=(tag,label,cls)=>{const e=doc.createElement(tag);if(label!==undefined)e.textContent=label;if(cls)e.className=cls;return e;};
 const box=mk('section',undefined,'matchup'),names=mk('div',undefined,'matchup-names');
 const header=mk('div',undefined,'matchup-head');
 header.append(mk('h2','PvP 장비 상성'),mk('p','전달된 장비 기록 기준 · 인게임 최종 능력치나 승률이 아닙니다.'));
 const profile=(p)=>{
  const side=mk('div',undefined,'matchup-build');
  const style=styleTitle(p.equipment);
  side.append(mk('small',p.name),mk('strong',style,'matchup-build-title'+(style==='특화 미확인'?' matchup-build-unknown':'')));
  return side;
 };
 names.append(profile(left),mk('small','VS'),profile(right));
 box.append(header,names);
 const more=mk('details',undefined,'matchup-evidence matchup-more');
 more.append(mk('summary','전체 상성 보기'));
 const rows=matchupRows(left.equipment,right.equipment),key=prioritizedMatchups(left.equipment,right.equipment,rows);
 if(!key.length)box.append(mk('p','우선 비교할 특화·대응 옵션이 미확인입니다. 확인된 값은 전체 상성에서 볼 수 있습니다.','matchup-gap'));
 for(const entry of [...key,...rows.filter(x=>!key.includes(x))]){
  const {title,sides,unit,attack,gap,blockPen}=entry;
  const primary=key.includes(entry);
  const row=mk('article',undefined,'matchup-row'),pair=mk('div',undefined,'matchup-pair');
  row.append(mk('h3',title));
  const ready=sides.every(side=>side.total!==null);
  const max=ready?Math.max(1,...sides.map(side=>side.total)):1;
  for(const side of sides){
   const cell=mk('div',undefined,'matchup-side');
   const topline=mk('div',undefined,'matchup-value');
   const shown=side.total===null?mk('strong','미확인'):countValue(mk('strong'),side.total,unit);
   topline.append(mk('span',side.label),shown);
   cell.append(topline);
   if(ready&&sides.every(s=>s.total>=0)){
    cell.append(markMotionBar(mk('meter'),side.total,max));
   }
   pair.append(cell);
  }
  row.append(pair);
  const delta=unit?'%p':'';
  const gapLabel=mk('p',gap===null?'한쪽 옵션이 미확인이라 차이를 계산하지 않았습니다.'
   :gap===0?'조회된 장비 옵션 합계가 같음'
   : '장비 옵션 기준 · '+(attack===0?'내 ':'상대 ')+sides[attack].label+' 수치가 '+sides[1-attack].label+'보다 '+numberText(Math.abs(gap))+delta+(gap>0?' 높음':' 낮음'),
   'matchup-gap');
  if(blockPen.length)row.append(mk('p',(attack===0?'내 ':'상대 ')+'막기 관통 '+blockPen.join(' / ')+' · 차이 계산에는 미반영','matchup-gap'));
  const reveal=mk('details',undefined,'matchup-formula'),body=mk('div',undefined,'matchup-formula-body');
  const button=mk('summary','계산식');
  button.setAttribute('aria-label',title+' 계산식');
  const formula=matchupFormula(entry);
  for(const input of formula.inputs)body.append(mk('div',input));
  body.append(mk('strong',formula.diff));
  if(entry.block)body.append(mk('p','막기 확률을 계산한 값이 아닙니다. 인게임 최종 스탯, 막기 관통, 스킬 등을 반영하지 않았습니다.'));
  else if(title.endsWith('· 회피'))body.append(mk('p','회피 확률을 계산한 값이 아닙니다. 내실·버프 등이 빠진 장비 수치만 비교합니다.'));
  else if(title.includes('· PvP 피해 증폭')&&unit==='%'){
   body.append(mk('p','이 차이는 최종 피해 증가율이 아닙니다. NC가 공개한 게임 내 보정 예시는 차이 +100%p → 약 +75%, +200%p → 약 +100%입니다.'));
   const patch=mk('a','NC 11/11 보정 안내');patch.href='https://lounge.plaync.com/feed/86891?country=KR&locale=ko-KR';patch.target='_blank';patch.rel='noopener noreferrer';body.append(patch);
  }else if(title.endsWith('· 치명타'))body.append(mk('p','치저는 치명타가 뜨는 판정에 대응합니다. 치명타 확률이나 치명타 피해를 계산한 값이 아닙니다.'));
  else body.append(mk('p','장비에서 읽은 수치만 비교했습니다. 인게임 판정과 최종 피해량은 포함하지 않습니다.'));
  const explain=mk('div',undefined,'matchup-explain');
  reveal.append(button,body);explain.append(gapLabel,reveal);row.append(explain);
  (primary?box:more).append(row);
 }
 box.append(more);
 const evidence=mk('details',undefined,'matchup-evidence');
 const official=mk('a','NC 막기 판정 공지'),test=mk('a','국내 PvE 비교 실험');
 official.href='https://lounge.plaync.com/feed/62741?country=KR&locale=ko-KR';
 test.href='https://game.savetip.co.kr/aion2-accuracy-efficiency-guide/';
 for(const a of [official,test]){a.target='_blank';a.rel='noopener noreferrer';}
 const situational=mk('a','NC 전방 옵션 공지');situational.href='https://lounge.plaync.com/feed/73813';situational.target='_blank';situational.rel='noopener noreferrer';
 const balance=mk('a','NC 11/11 피해 증폭 보정');balance.href='https://lounge.plaync.com/feed/86891?country=KR&locale=ko-KR';balance.target='_blank';balance.rel='noopener noreferrer';
 const refs=mk('p');refs.append(official,mk('span',' · '),balance,mk('span',' · '),situational,mk('span',' · '),test);
 evidence.append(mk('summary','계산 기준과 출처'),
  mk('p','차이 = 공격 옵션 합계 − 대응 방어 옵션 합계. 명중·회피·막기·치명타의 표시된 수치 옵션은 합산하고, 일반 피해 증폭과 PvP 피해 증폭은 따로 봅니다. 각 그래프는 해당 줄의 큰 값을 눈금 끝으로 사용하며 확률을 뜻하지 않습니다.'),
  mk('p','공식 공지는 완벽 방패 막기·완벽 무기 막기를 별도로 설명합니다. 공개 실험은 초월 보스 대상이라 한국 PvP 막기 확률로 환산하지 않습니다. 막기 관통은 수치가 있을 때 별도로 표시합니다. 스킬·버프, 내실과 세트 효과는 합산하지 않습니다.'),
  mk('p','NC 11/11 공지에 따르면 PvP에서 피해 증폭과 내성의 차이가 커질수록 효율이 보정됩니다. 이 화면의 장비 차이를 실제 피해 증가율로 읽으면 안 됩니다.'),
  mk('p','PvP 피해 증폭과 치명타 저항은 서로 상쇄하지 않습니다. 치명타 저항은 치명타 판정, 치명타 피해 내성은 치명타가 발생한 뒤의 피해에 대응합니다. 전방·후방·무기 피해 옵션은 해당 조건에만 적용됩니다.'),
  mk('p','예상 승률 미산정: 같은 패치의 장비 스냅샷과 승패가 확인된 1:1 교전 자료가 필요합니다.'),refs);
 box.append(evidence);
 return box;
}
function pvpFocusPanel(doc,left,right){
 const mk=(tag,label)=>{const e=doc.createElement(tag);if(label!==undefined)e.textContent=label;return e;};
 const section=mk('section'),headline=mk('div'),profiles=mk('div'),table=mk('table'),head=mk('thead'),body=mk('tbody'),header=mk('tr'),scroll=mk('div');
 section.className='focus-pvp';headline.className='focus-heading';profiles.className='focus-profiles';scroll.className='scroll';
 headline.append(mk('h2','핵심 세팅 비교'),mk('p','장비 옵션 기준 · 인게임 최종 수치 아님 · 막대는 같은 옵션과 단위끼리 비교'));
 section.append(headline,profiles);
 const focus=[left,right].map(p=>focusGroups(p.equipment)),maps=[left,right].map(p=>pvpGearSummary(p.equipment));
 for(const [i,p] of [left,right].entries()){
  const card=mk('article'),line=mk('div');
  card.className='focus-player';line.className='focus-badges';
  card.append(mk('strong',p.name));
  if(focus[i].length)for(const group of focus[i])line.append(mk('span',group));
  else line.append(mk('small','특화 판정에 필요한 각인·마석 부족'));
  card.append(line);profiles.append(card);
 }
 for(const name of [left.name,'핵심 옵션',right.name]){
  const h=mk('th',name);h.scope='col';header.append(h);
 }
 head.append(header);
 const order=[...new Set([...focus[0],...focus[1],...DEFAULT_FOCUS])];
 for(const group of order){
  const names=FOCUS_GROUPS.find(([k])=>k===group)[1],row=mk('tr'),th=mk('th',group);th.scope='row';
  for(const [side,map] of maps.entries()){
   const cell=mk('td');
   if(focus[side].includes(group))cell.className='focus-highlight';
   const vals=names.flatMap(name=>['','%'].map(unit=>map.get(name+'|'+unit)).filter(Boolean));
   if(!vals.length)cell.append(mk('small','미확인'));
   else for(const value of vals){
    const line=mk('div');line.className='focus-metric';
    line.append(mk('small',value.meta[0]),countValue(mk('strong'),value.value,value.unit));
    const other=maps[1-side].get(value.meta[0]+'|'+value.unit);
    if(other&&value.value>=0&&other.value>=0){
     const bar=markMotionBar(mk('meter'),value.value,Math.max(1,value.value,other.value));
     bar.className='focus-bar';line.append(bar);
    }
    cell.append(line);
   }
   row.append(cell);
   if(side===0)row.append(th);
  }
  body.append(row);
 }
 table.append(head,body);scroll.append(table);section.append(scroll);
 return section;
}
function detailDisclosure(doc,panel){
 const wrap=doc.createElement('div'),button=doc.createElement('button'),body=doc.createElement('div');
 wrap.className='pvp-detail-disclosure';button.className='pvp-detail-toggle';button.type='button';
 button.textContent='상세 보기';button.setAttribute('aria-expanded','false');
 button.setAttribute('aria-controls','pvp-full-options');
 body.id='pvp-full-options';body.hidden=true;body.append(panel);
 let expansion=null;
 button.addEventListener('click',()=>{
  expansion?.cancel();body.classList?.remove('is-expanding');
  const opening=body.hidden;
  button.setAttribute('aria-expanded',String(opening));button.textContent=opening?'상세 접기':'상세 보기';
  body.hidden=!opening;
  if(opening&&typeof body.animate==='function'&&!(doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches)){
   const height=body.getBoundingClientRect().height;
   body.classList.add('is-expanding');
   const animation=body.animate([{height:'0px',opacity:.25},{height:height+'px',opacity:1}],{duration:720,easing:'cubic-bezier(.2,.7,.2,1)'});
   expansion=animation;animation.onfinish=()=>{if(expansion===animation){body.classList.remove('is-expanding');expansion=null;}};
  }
 });
 wrap.append(button,body);return wrap;
}
function pvpSummaryPanel(doc,left,right){
 const make=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const l=pvpGearSummary(left.equipment),r=pvpGearSummary(right.equipment),block=make('section'),wrap=make('div');
 block.className='pvp-gear-summary';wrap.className='scroll';
 block.append(make('h2','장비 PvP 옵션 비교'));
 const note=make('p','장비 상세에서 확인된 옵션만 합산했습니다. 게임 내 최종 능력치나 실전 피해량이 아니며, 확인하지 못한 옵션은 0으로 계산하지 않습니다.');
 note.className='pvp-summary-note';block.append(note);
 const table=make('table'),head=make('thead'),body=make('tbody'),header=make('tr');
 for(const text of ['옵션 · PvP에서의 효과',playerLabel(left),playerLabel(right),'확인분 차이']){const th=make('th',text);th.scope='col';header.append(th);}
 head.append(header);
 let lastGroup='',rows=0;
 for(const [name,effect,group] of PVP_OPTIONS)for(const unit of ['','%']){
  const key=name+'|'+unit,a=l.get(key),b=r.get(key);
  if(!a&&!b)continue;
  if(lastGroup!==group){
   const sep=make('tr'),label=make('th',group==='전용'?'PvP 전용 옵션':'교전 관련 일반 옵션');
   sep.className='gear-group';label.setAttribute('colspan','4');sep.append(label);body.append(sep);lastGroup=group;
  }
  rows++;
  const row=make('tr'),label=make('th',name);label.scope='row';
  label.append(make('small',effect));row.append(label);
  const delta=a&&b?Number((a.value-b.value).toFixed(4)):null;
  for(const [side,data] of [a,b].entries()){
   const cell=make('td');
   if(data){
    cell.append(make('strong',numberText(data.value)+unit));
    const src=make('small',data.parts.length+'부위 확인');
    src.title=data.parts.map(p=>slotLabel(p.slot)+' '+p.values.map(v=>numberText(v)+unit).join(' + ')).join(' · ');
    cell.append(src);
    if(delta&&(side===0?delta>0:delta<0))cell.className='pvp-higher';
   }else cell.append(make('small','미확인'));
   row.append(cell);
  }
  const difference=delta===null?'비교 불가':delta===0?'같음':(delta>0?'내 장비 ':'상대 장비 ')+numberText(Math.abs(delta))+(unit?'%p':'')+' 높음';
  row.append(make('td',difference));body.append(row);
 }
 if(!rows){block.append(make('p','장비 상세에서 확인할 수 있는 PvP 옵션이 없습니다.'));return block;}
 table.append(head,body);wrap.append(table);block.append(wrap);
 const limit=make('p','세트 효과·칭호·버프·조건부 효과와 잘려서 보이지 않는 옵션은 포함하지 않습니다.');
 limit.className='pvp-summary-note';block.append(limit);
 return block;
}
function pairGearDetails(cards){
 if(cards.length!==2)return;
 for(const {card,summary} of cards){
  summary.addEventListener('click',event=>{
   // Keep the two native disclosures in one state, including keyboard clicks.
   event.preventDefault();
   const open=!card.open;
   for(const other of cards)other.card.open=open;
  });
 }
}
function paint(doc,record,{opponentChanged=false,savedAt=null,rightViewedAt=null}={}){
 const el=(tag,content)=>{const node=doc.createElement(tag);if(content!==undefined)node.textContent=content;return node;};
 const {left,right,viewedAt}=record;
 doc.getElementById('heading').textContent=left.name+' VS '+right.name;
 const versus=doc.getElementById('versus');
 if(versus){
  const profile=(player,label)=>{
   const card=el('article');card.className='profile-card';
   addAvatar(doc,card,player,record);
   const copy=el('div');copy.className='pvp-player-copy';
   copy.append(el('small',label),el('strong',player.name),el('span',REALM_NAMES.get(player.server)||'서버명 미확인'));
   card.append(copy);
   return card;
  };
  const divider=el('span','VS');divider.className='versus-mark';
  if(versus.hidden||versus.children.length!==3){
   versus.replaceChildren(profile(left,'내 캐릭터'),divider,profile(right,'교전 상대'));versus.hidden=false;
  }else if(opponentChanged){
   const next=profile(right,'교전 상대');next.className+=' opponent-enter';versus.lastElementChild.replaceWith(next);
  }
 }
 const time=new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'medium',timeZone:'Asia/Seoul'}).format(viewedAt);
 const fmt=ms=>new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Seoul'}).format(ms);
 const context=savedAt?'상대 장비 보관본 · 조회 '+fmt(rightViewedAt)+' · 별표 '+fmt(savedAt)
  :rightViewedAt&&rightViewedAt!==viewedAt?'상대의 이전 장비 조회 '+fmt(rightViewedAt):'조회 시점 '+time+' KST';
 doc.getElementById('state').textContent=context+' · 교전 당시 장비가 아닙니다.';
 const pair=(heading,first,second,key,show)=>{
  const block=el('section'), scroll=el('div'), table=el('table'), head=el('thead'), header=el('tr'), body=el('tbody');
  block.append(el('h2',heading));scroll.className='scroll';
  if(key==='slot'){block.className='gear-section';
   const other=new Map(second.map(r=>[r.slot,r.name]));
   const different=first.filter(r=>other.has(r.slot)&&other.get(r.slot)!==r.name).length;
   const hint=el('div');hint.className='gear-hint';
   hint.append(el('span','한쪽 장비를 누르면 양쪽 옵션이 열립니다. 같은 옵션은 수치 차이를 표시합니다.'));
   if(different){const count=el('b','장비가 다른 부위 '+different+'곳');count.className='gear-count';hint.append(count);}
   block.append(hint);}
  [heading,playerLabel(left),playerLabel(right)].forEach(x=>header.append(el('th',x)));head.append(header);
  const maps=[first,second].map(rows=>new Map(rows.map(r=>[r[key],r])));
  const keys=new Set([...maps[0].keys(),...maps[1].keys()]);
  const groups=key==='slot'?[
   ['무기 · 방어구',new Set(['주무기','보조무기','투구','어깨','상의','하의','장갑','신발','망토','날개'])],
   ['장신구 · 특수 장비',new Set(['목걸이','허리띠','펜던트','아뮬렛','반지 1','반지 2','귀걸이 1','귀걸이 2','팔찌 1','팔찌 2','브로치 1','브로치 2','인장 1','인장 2','룬 1','룬 2'])],
   ['아르카나',null],['기타 장비',null]
  ]:null;
  const group=k=>{const label=slotLabel(k);return groups.findIndex(([_,set],i)=>set?set.has(label):i===2?/^아르카나 /u.test(label):true);};
  const ordered=groups?[...keys].sort((a,b)=>group(a)-group(b)):keys;
  let previous=-1;
  for(const k of ordered){
   if(groups&&group(k)!==previous){
    previous=group(k);
    const groupRow=el('tr'),label=el('th',groups[previous][0]);
    label.setAttribute('colspan','3');groupRow.className='gear-group';groupRow.append(label);body.append(groupRow);
   }
   const row=el('tr'),label=el('th',key==='slot'?slotLabel(k):k);
   if(key==='slot'&&label.textContent!==k)label.title=k;
   row.append(label);
   const pairCards=[],different=key==='slot'&&maps.every(m=>m.has(k))&&maps[0].get(k).name!==maps[1].get(k).name;
   const deltas=key==='slot'?gearDeltas(maps[0].get(k),maps[1].get(k)):null;
   for(const [side,map] of maps.entries()){
    const cell=el('td'),val=map.get(k);
    if(val){
     const disclosure=show(cell,val,different,deltas?.[side],side);
     if(disclosure)pairCards.push(disclosure);
    }else cell.append(el('small','확인된 자료 없음'));
    row.append(cell);
   }
   if(key==='slot')pairGearDetails(pairCards);
   body.append(row);
  }
  if(!keys.size){block.append(el('p','확인된 자료가 없습니다.'));return block;}
  table.append(head,body);scroll.append(table);block.append(scroll);return block;
 };
 const stat=(cell,row)=>{cell.append(el('strong',row.value));cell.append(el('small',row.kind==='equipment'?'장비 옵션 합계 · 총스탯 아님':'공개 프로필 표시값'));};
 const gear=(cell,row,different,deltas,side)=>{
  const card=el('details'), summary=el('summary'), tile=el('span'), copy=el('span'), opts=el('div');
  card.className='gear-card'+(different?' gear-different':'');
  summary.className='gear-summary';
  tile.className='gear-tile';copy.className='gear-copy';opts.className='gear-options';
  const missing=el('span','이미지 미확인');missing.className='gear-unknown';tile.append(missing);
  const source=itemIcon(row);
  if(source){
   const img=el('img');
   img.alt='';img.width=42;img.height=42;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
   img.addEventListener('load',()=>{missing.hidden=true;});
   img.addEventListener('error',()=>{img.hidden=true;missing.hidden=false;});
   img.src=source;tile.append(img);
  }
  copy.append(el('strong',row.name));
  const levels=row.details.filter(text=>/^(강화|돌파) \+\d+$/.test(text));
  if(levels.length)copy.append(el('small',levels.join(' · ')));
  summary.append(tile,copy);card.append(summary);
  const itemEffects=[...pvpGearSummary([row]).values()].filter(x=>x.meta[2]==='전용');
  if(itemEffects.length){
   const pv=el('div');pv.className='item-pvp-effects';pv.append(el('b','이 장비의 PvP 효과'));
   for(const effect of itemEffects)pv.append(el('small',effect.meta[0]+' '+numberText(effect.value)+effect.unit+' · '+effect.meta[1]));
   opts.append(pv);
  }
  row.details.forEach((detail,index)=>{
   const label=el('small',detailLabel(detail));
   if(label.textContent!==detail)label.title=detail;
   const delta=deltas?.get(index);
   if(!delta){opts.append(label);return;}
   const line=el('div'),badge=el('span',(side===0?'내 장비 ':'상대 장비 ')+delta.text);
   line.className='gear-option-line'+(delta.high?' gear-option-high':'');
   badge.className='gear-delta'+(delta.high?' gear-delta-high':'');
   line.append(label,badge);opts.append(line);
  });
  if(!row.details.length)opts.append(el('small','확인된 세부 옵션 없음'));
  card.append(opts);cell.append(card);return {card,summary};
 };
 const panels=[matchupPanel(doc,left,right),pvpFocusPanel(doc,left,right),detailDisclosure(doc,pvpSummaryPanel(doc,left,right))];
 if(left.stats.length||right.stats.length)panels.push(pair('확인된 능력치',left.stats,right.stats,'label',stat));
 panels.push(pair('장비 상세',left.equipment,right.equipment,'slot',gear),insightPanel(doc,left,right));
 const comparison=doc.getElementById('compare');
 comparison.replaceChildren(...panels);installViewportMotion(comparison,doc.defaultView);
}
const INSIGHT_AXES=[
 ['명중 · 회피 · 막기',['명중','추가 명중','회피','추가 회피','막기','막기 관통']],
 ['피해 증폭 · 내성',['피해 증폭','피해 내성']],
 ['치명타 · 치명타 저항',['치명타','치명타 저항','치명타 피해 증폭','치명타 피해 내성']]
];
function insightSources(player,profile){
 const equip=player.equipment??[];
 const groups={장비:[],아르카나:[],데바니온:[],장착칭호:[]};
 for(const item of equip)groups[/^아르카나/iu.test(slotLabel(item.slot))?'아르카나':'장비'].push(...item.details);
 for(const board of profile?.boards??[])for(const s of board.stats)groups.데바니온.push('기본 · '+s);
 for(const title of profile?.titles??[])for(const s of title.stats)groups.장착칭호.push('기본 · '+s);
 const result={};
 for(const [source,lines] of Object.entries(groups)){
  const m=new Map();
  for(const line of lines){
   const n=numericGearLine(line);if(!n||n.unit==='단계')continue;
   const key=n.key.slice(n.key.indexOf(':')+1),plain=key.replace(/^pvp /,'');
   if(!INSIGHT_AXES.some(([,labels])=>labels.includes(plain)))continue;
   const shown=key.startsWith('pvp ')?'PvP '+plain:plain;
   const mapKey=shown+'|'+n.unit;
   m.set(mapKey,Number(((m.get(mapKey)??0)+n.value).toFixed(4)));
  }
  result[source]=m;
 }
 return result;
}
const insightCache=new Map();
async function readInsight(p){
 const key=p.server+'|'+p.name;
 if(insightCache.has(key))return insightCache.get(key);
 const promise=(async()=>{
  try{
   const response=await fetch('https://jjung-abyss-responsive.dakick.chatgpt.site/api/pvp-public-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:p.name,server:p.server}),signal:AbortSignal.timeout(48000)});
   if(!response.ok)return null;
   const r=await response.json();
   return r.name===p.name&&r.server===p.server&&Array.isArray(r.boards)&&Array.isArray(r.skills)&&Array.isArray(r.titles)&&Array.isArray(r.deity)?r:null;
  }catch{return null;}
 })();
 if(insightCache.size>=24)insightCache.delete(insightCache.keys().next().value);
 insightCache.set(key,promise);
 const result=await promise;if(!result)insightCache.delete(key);
 return result;
}
function insightPanel(doc,left,right){
 const mk=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const box=mk('section',undefined,'insight-panel');
 const load=mk('button','공개 정보 불러오기','insight-load');load.type='button';
 const head=mk('div',undefined,'insight-head');head.append(mk('h2','내실 · PvP 세팅 상세'),load);
 const status=mk('small','장비 기록 기준 · 공개 프로필 미조회','insight-status');status.setAttribute('role','status');
 const nav=mk('div',undefined,'insight-nav');nav.setAttribute('role','group');nav.setAttribute('aria-label','내실 보기');
 const content=mk('div',undefined,'insight-content');
 const sourceInfo=mk('details',undefined,'insight-info');
 sourceInfo.append(mk('summary','조회 기준'),mk('p','장비·아르카나는 앱 조회 기록입니다. 공개 정보 불러오기는 두 캐릭터의 이름과 서버를 NC에 보내 현재 공개 프로필을 조회합니다. 교전 당시 세팅이나 인게임 최종 스탯이 아니며, 보이지 않는 값은 0으로 계산하지 않습니다.','insight-note'));
 box.append(head,status,nav,content,sourceInfo);
 let selected='요약',openAxis='',profiles=[null,null];
 const tabs=['요약','스탯','데바니온','스킬','칭호','아르카나','펫·만신전'];
 const tabButtons=new Map();
 for(const name of tabs){
  const button=mk('button',name);button.type='button';
  button.addEventListener('click',()=>select(name));
  tabButtons.set(name,button);nav.append(button);
 }
 const folks=[left,right];
 const validIcon=url=>typeof url==='string'&&/^https:\/\/assets\.playnccdn\.com\/static-aion2-gamedata\/resources\/[a-z0-9_\-]{1,160}\.png$/i.test(url);
 const chip=(entry,caption='',lines=[])=>{
  const c=mk('div',undefined,'insight-entry'),text=mk('div');
  if(validIcon(entry.icon)){
   const img=mk('img');img.src=entry.icon;img.alt='';img.loading='lazy';img.width=34;img.height=34;img.addEventListener('error',()=>{img.hidden=true;});c.append(img);
  }
  text.append(mk('strong',entry.name));if(caption)text.append(mk('small',caption));
  for(const line of lines)text.append(mk('small',line,'insight-effect'));
  c.append(text);return c;
 };
 function collectAxis(sources,labels){
  return Object.keys(sources[0]).flatMap(source=>{
   const keys=[...new Set(sources.flatMap(m=>[...m[source].keys()]))].filter(k=>labels.includes(k.split('|')[0].replace(/^PvP /,'')));
   return keys.map(k=>({label:k.split('|')[0],unit:k.split('|')[1],source,a:sources[0][source].get(k),b:sources[1][source].get(k)}));
  });
 }
 const format=(n,unit)=>n===undefined?'미확인':numberText(n)+(unit?'%':'');
 const sourceName=source=>source==='장착칭호'?'장착 칭호':source;
 function gridHead(){
  const t=mk('div',undefined,'insight-axis-labels');
  t.append(mk('strong',left.name),mk('small','비교 항목'),mk('strong',right.name));return t;
 }
 function statValue(tag,own,other,unit,side){
  const v=mk(tag,undefined,'insight-stat-value insight-stat-'+side);
  v.append(own===undefined?mk('span','미확인'):countValue(mk('span'),own,unit?'%':''));
  if(own!==undefined&&other!==undefined&&own>other){
   v.className+=' insight-higher';
   v.title='같은 출처의 수치가 더 높음';
   v.append(mk('span',' (수치 높음)','insight-sr'));
  }
  return v;
 }
 function renderSummary(axes){
  const rows=mk('div',undefined,'insight-brief');
  rows.append(gridHead());
  for(const [axis,list] of axes){
   const sample=list.find(x=>x.a!==undefined&&x.b!==undefined&&x.a!==x.b)
    ??list.find(x=>x.a!==undefined&&x.b!==undefined)??list[0];
   const row=mk('button',undefined,'insight-brief-row');row.type='button';
   row.setAttribute('aria-label',axis+' 출처별 상세');
   row.addEventListener('click',()=>select('스탯',axis,true));
   const label=mk('span');label.append(mk('strong',axis));
   if(sample)label.append(mk('small',sourceName(sample.source)+' · '+sample.label+(list.length>1?' 외 '+(list.length-1)+'개':'')));
   row.append(statValue('span',sample?.a,sample?.b,sample?.unit,'left'),label,statValue('span',sample?.b,sample?.a,sample?.unit,'right'));rows.append(row);
  }
  content.append(rows,mk('p','같은 옵션의 더 높은 수치만 강조합니다. 행을 누르면 출처별 상세가 열립니다.','insight-note'));
  installViewportMotion(content,doc.defaultView,'.insight-brief-row');
 }
 function statRows(axes){
  return axes.map(([title,list])=>{
   const axis=mk('details',undefined,'insight-group insight-axis-detail'),summary=mk('summary');summary.append(mk('strong',title),mk('small',list.length?list.length+'개 옵션':'미확인'));
   axis.append(summary);axis.open=title===openAxis;
   if(!list.length){axis.append(mk('p','비교 가능한 수치가 없습니다.','insight-note'));return axis;}
   const table=mk('table'),head=mk('thead'),h=mk('tr'),body=mk('tbody');
   for(const label of [left.name,'옵션 · 출처',right.name,'차이 (내 − 상대)']){const th=mk('th',label);th.scope='col';h.append(th);}
   head.append(h);
   for(const r of list){
    const row=mk('tr'),title=mk('th',r.label);title.scope='row';title.append(mk('small',sourceName(r.source)));
    const delta=r.a===undefined||r.b===undefined?null:Number((r.a-r.b).toFixed(4));
    const difference=delta===null?'—':delta===0?'같음':(delta>0?'+':'')+numberText(delta)+(r.unit?'%p':'');
    row.append(statValue('td',r.a,r.b,r.unit,'left'),title,statValue('td',r.b,r.a,r.unit,'right'),mk('td',difference));body.append(row);
   }
   table.append(head,body);axis.append(table);return axis;
  });
 }
 function render(){
  for(const [name,b] of tabButtons)b.setAttribute('aria-pressed',String(name===selected));
  content.replaceChildren();
  const sources=folks.map((p,i)=>insightSources(p,profiles[i]));
  const axes=INSIGHT_AXES.map(([title,labels])=>[title,collectAxis(sources,labels)]);
  if(selected==='요약'){renderSummary(axes);return;}
  const profilesByGroup=[
   ['일반 스탯',(p)=>p?.core?.map(x=>chip({name:x.name},numberText(x.value),x.bonuses))],
   ['주신 스탯',(p)=>p?.deity?.map(x=>chip({name:x.name},numberText(x.value),x.bonuses))],
   ['데바니온',(p)=>p?.boards?.map(x=>chip(x,x.open!==null&&x.total!==null?'개방 '+x.open+' / '+x.total:'개방 현황 미확인',x.state==='confirmed'?[...x.stats,...x.skillEffects.map(v=>'스킬 · '+v)]:[x.state==='locked'?'미개방 보드':'세부 효과 미확인']))],
   ['핵심 스킬',(p)=>p?.skills?.filter(x=>x.equipped).map(x=>chip(x,[x.type==='Stigma'?'스티그마':x.type==='Dp'?'DP 스킬':'장착',x.level===null?'레벨 미확인':'Lv. '+x.level].join(' · ')))],
   ['패시브 스킬',(p)=>p?.skills?.filter(x=>x.type==='Passive'&&!x.equipped).map(x=>chip(x,x.level===null?'레벨 미확인':'Lv. '+x.level))],
   ['칭호',(p)=>p?.titles?.map(x=>chip(x,({Attack:'공격',Defense:'방어',Etc:'기타'}[x.slot]??'장착'),x.stats))],
   ['펫작',(p)=>[...(p?.pet?[chip(p.pet,p.pet.level===null?'장착 펫':'장착 펫 · Lv. '+p.pet.level)]:[]),mk('small','종족 이해도 옵션·프리셋 미확인')]],
   ['만신전',()=>[mk('small','장식품·배치·프리셋 미확인. 주신 스탯 합계만으로 만신전 배치를 알 수 없습니다.')]],
   ['아르카나',(_,i)=>folks[i].equipment.filter(x=>/^아르카나/iu.test(slotLabel(x.slot))).map(x=>chip({name:x.name,icon:itemIcon(x)},slotLabel(x.slot),x.details.map(detailLabel)))]
  ];
  const byTab={
   '스탯':['일반 스탯','주신 스탯'],'데바니온':['데바니온'],'스킬':['핵심 스킬','패시브 스킬'],
   '칭호':['칭호'],'아르카나':['아르카나'],'펫·만신전':['펫작','만신전']
  };
  if(selected==='스탯')content.append(...statRows(axes));
  for(const [heading,entries] of profilesByGroup.filter(([name])=>byTab[selected]?.includes(name))){
   const section=mk('details',undefined,'insight-group'),cols=mk('div',undefined,'insight-pair');
   section.open=['데바니온','핵심 스킬','칭호','아르카나','펫작'].includes(heading);
   section.append(mk('summary',heading));
   for(let i=0;i<2;i++){
    const c=mk('div',undefined,'insight-column'),lines=entries(profiles[i],i);
    c.append(mk('h4',folks[i].name));c.append(...(lines?.length?lines:[mk('small','공개 자료 미확인')]));
    cols.append(c);
   }
   section.append(cols);content.append(section);
  }
 }
 function select(name,axis='',focus=false){selected=name;openAxis=axis;render();if(focus)content.querySelector?.('details[open] > summary')?.focus();}
 render();
 load.addEventListener('click',async()=>{
  if(load.disabled)return;
  load.disabled=true;status.textContent='NC 공개 정보 확인 중…';
  profiles=await Promise.all(folks.map(readInsight));
  if(box.isConnected===false)return;
  render();
  const fmt=ms=>new Intl.DateTimeFormat('ko-KR',{timeStyle:'short',timeZone:'Asia/Seoul'}).format(ms);
  status.textContent=profiles.filter(Boolean).length?profiles.map((p,i)=>folks[i].name+' · '+(p?'공개 조회 '+fmt(p.fetchedAt)+' KST · 데바니온 효과 '+p.boards.filter(b=>b.state==='confirmed').length+'/'+p.boards.filter(b=>b.state!=='locked').length+' 보드 확인':'공개 조회 실패')).join(' / '):'공개 프로필을 확인하지 못했습니다. 앱 장비 비교는 그대로 유지됩니다.';
  load.disabled=profiles.every(Boolean);load.textContent=load.disabled?'공개 정보 불러옴':'다시 조회';
 });
 return box;
}
const replayJobCache=new Map();
function loadReplayJob(p){
 const key=p.server+'|'+p.name;
 if(!replayJobCache.has(key)){
  if(replayJobCache.size>=24)replayJobCache.delete(replayJobCache.keys().next().value);
  const promise=(async()=>{
   try{
    const response=await fetch('https://jjung-abyss-responsive.dakick.chatgpt.site/api/pvp-public-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:p.name,server:p.server,view:'job'}),signal:AbortSignal.timeout(26000)});
    if(!response.ok)return null;
    const row=await response.json();
    return row.name===p.name&&row.server===p.server&&replayJobIcon(row.job)?row.job:null;
   }catch{return null;}
  })();
  replayJobCache.set(key,promise);
 }
 return replayJobCache.get(key);
}
function replaySummaryScene(doc,score,mine,opponent){
 const mk=(tag,cls,copy)=>{const e=doc.createElement(tag);e.className=cls;if(copy)e.textContent=copy;return e;};
 const outcome=score?.mood==='win'?'left':score?.mood==='loss'?'right':'even';
 const stage=mk('div','score-arena score-arena-'+outcome);
 stage.setAttribute('aria-hidden','true');
 function showJob(token,placeholder,job){
  const src=replayJobIcon(job);if(!src)return false;
  const img=mk('img','score-job-icon');img.alt=job;img.width=64;img.height=64;
  img.addEventListener('error',()=>{img.remove();placeholder.hidden=false;});
  img.addEventListener('load',()=>{placeholder.hidden=true;});
  img.src=src;token.append(img);return true;
 }
 const parts=[mine,opponent].map((p,i)=>{
  const side=i?'right':'left',fighter=mk('div','score-fighter score-fighter-'+side), token=mk('div','score-fighter-token'), placeholder=mk('span','score-fighter-initial','◇');
  token.title=p.job||'직업 미확인';
  token.append(placeholder);fighter.append(token,mk('b','score-fighter-name',p.name));
  const hasJob=showJob(token,placeholder,p.job);
  if(outcome===side)fighter.append(mk('span','score-fighter-victory','우세'));
  return {fighter,token,placeholder,p,hasJob};
 });
 const flash=mk('div','score-arena-impact');
 for(let i=0;i<3;i++)flash.append(mk('i','score-spark'));
 stage.append(parts[0].fighter,flash,parts[1].fighter);
 let loaded=false;
 function load(){
  if(loaded)return;
  loaded=true;
  for(const {token,placeholder,p,hasJob} of parts)if(!hasJob)void loadReplayJob(p).then(job=>{
   if(stage.isConnected===false)return;
   if(showJob(token,placeholder,job))token.title=job;
  });
 }
 return {stage,load};
}
const replayControllers=new WeakMap();
function setupReplay(doc,record){
 const by=id=>doc.getElementById(id), replay=by('replay'), tabs=by('views');
 if(!replay||!tabs)return;
 if(replayControllers.has(doc)){replayControllers.get(doc)(record);return;}
 const compare=by('compare'), gear=by('view-gear'), duel=by('view-replay');
 const play=by('replay-play'), seek=by('replay-seek'), log=by('replay-events'), event=by('replay-event');
 const left=by('duel-left'), right=by('duel-right'), impact=by('duel-impact'), rate=by('replay-win-rate');
 let elapsed=0,lastIndex=-2,frame=0,begin=0,playing=false,duration=0,entries=[],lines=[],loadScene=()=>{};
 const make=(tag,value)=>{const el=doc.createElement(tag);el.textContent=value;return el;};
 function render(ms){
  elapsed=Math.min(duration,Math.max(0,ms));seek.value=String(Math.floor(elapsed));
  by('replay-time').textContent=(elapsed/1000).toFixed(1)+'초 / '+(duration/1000).toFixed(1)+'초';
  const idx=entries.findLastIndex(e=>e.ms<=elapsed);
  if(idx===lastIndex)return;
  lastIndex=idx;const entry=entries[idx];
  event.textContent=entry?.text??(entries.length?'재생을 누르면 관측 기록이 재생됩니다.':'이 상대의 재생 기록을 받지 못했습니다. 쭝터기에서 이 상대의 비교를 다시 열어주세요.');
  left.classList.toggle('active',entry?.side==='left');right.classList.toggle('active',entry?.side==='right');
  impact.textContent=entries.length&&elapsed>=duration?'기록 끝':'VS';
  lines.forEach((line,i)=>{if(i===idx)line.setAttribute('aria-current','step');else line.removeAttribute('aria-current');});
 }
 function pause(){if(frame)cancelAnimationFrame(frame);frame=0;playing=false;play.textContent=entries.length&&elapsed>=duration?'다시 재생':'재생';}
 function tick(now){if(!playing)return;render(now-begin);if(elapsed<duration)frame=requestAnimationFrame(tick);else pause();}
 function show(replaying){
  compare.hidden=replaying;replay.hidden=!replaying;
  gear.setAttribute('aria-pressed',String(!replaying));duel.setAttribute('aria-pressed',String(replaying));
  if(!replaying)pause();else loadScene();
 }
 function update(current){
  pause();const r=current.replay,score=replayScore(r),mine=current.left.name,opponent=current.right.name;
  rate.className='replay-score replay-score-'+(score?.mood??'empty');
  const title=make('h2','최근 상대 전적'),text=make('p','');
  if(score){
   const pct=make('strong',score.pct+'%');pct.className='replay-score-number';
   text.append(mine+'님은 '+opponent+'님과의 최근 교전에서 ',pct,'의 승률로 '+({win:'이기고 있습니다!!',loss:'지고 있습니다…',tie:'팽팽하게 맞서고 있습니다.'})[score.mood]);
  }else text.textContent=mine+'님은 '+opponent+'님과의 최근 교전에서 확인된 승패가 없습니다.';
  const scene=replaySummaryScene(doc,score,current.left,current.right);
  loadScene=scene.load;
  const how=make('small',score?'최근 7일 · 확인된 1:1 '+score.total+'경기 · '+r.wins+'승 '+r.losses+'패':'미확정 교전·다인전은 승률에서 제외합니다.');
  const caption=make('small','전적 연출 · 실제 교전 재생 아님');caption.className='score-animation-caption';
  rate.replaceChildren(title,text,how,scene.stage,caption);
  if(!replay.hidden)loadScene();
  if(!score||score.mood==='tie'){
   const toggle=make('button','연출 멈추기');toggle.type='button';toggle.className='score-animation-toggle';
   toggle.addEventListener('click',()=>{const paused=scene.stage.classList.toggle('arena-paused');toggle.textContent=paused?'연출 다시 켜기':'연출 멈추기';});
   rate.append(toggle);
  }
  for(const [node,player] of [[left,current.left],[right,current.right]]){
   node.replaceChildren();addAvatar(doc,node,player,current);node.append(make('b',player.name));
  }
  entries=(r?.events??[]).map(e=>{
   const actor=e.side==='left'?mine:opponent, target=e.side==='left'?opponent:mine;
   let text=e.kind==='damage'?actor+' → '+target+' · 피해 '+numberText(e.amount)
    :e.kind==='hit_result'?actor+' → '+target+' · '+replayHitLabels[e.result]
    :actor+' → '+target+' · '+(e.kind==='kill'?'처치 기록':'사망 기록');
   return {...e,text};
  });
  lines=entries.map(e=>make('li',(e.ms/1000).toFixed(1)+'초 · '+e.text));
  log.replaceChildren(...lines);
  by('replay-note').textContent=current.preview?'화면 확인용 가상 교전 '+entries.length+'건 · 실제 이용자의 전적이나 앱 관측 기록이 아닙니다.':entries.length?'앱 관측 기록 '+entries.length+'건 · '+new Intl.DateTimeFormat('ko-KR',{dateStyle:'short',timeStyle:'medium',timeZone:'Asia/Seoul'}).format(r.startedAt)+' KST · 전체 전투가 아닙니다.':'다른 상대나 예시 기록으로 대체하지 않습니다.';
  duration=entries.length?Math.max(500,entries.at(-1).ms):0;
  seek.max=String(duration);play.disabled=seek.disabled=!entries.length;
  lastIndex=-2;render(0);pause();
 }
 gear.addEventListener('click',()=>show(false));duel.addEventListener('click',()=>show(true));
 play.addEventListener('click',()=>{
  if(playing){pause();return;}
  if(!entries.length)return;
  if(elapsed>=duration)render(0);
  begin=performance.now()-elapsed;playing=true;play.textContent='일시정지';frame=requestAnimationFrame(tick);
 });
 seek.addEventListener('input',()=>{const next=Number(seek.value);pause();render(next);pause();});
 replayControllers.set(doc,update);update(record);tabs.hidden=false;
}
const opponentKey=p=>p.server+':'+p.name;
const localKey=owner=>'jjung.pvp.v1:'+JSON.stringify([owner.server,owner.name]);
const validTime=ms=>Number.isSafeInteger(ms)&&ms>0&&ms<=Date.now()+300000;
function cleanLocalRow(row,owner,starred){
 if(!row||!STRING(row.name,50)||!SERVER(row.server)||opponentKey(row)===opponentKey(owner)||!validTime(row.viewedAt))return null;
 if(starred&&(!validTime(row.starredAt)||!row.equipment))return null;
 const checked=row.equipment?checkedPlayer(row):{name:row.name,server:row.server};
 if(starred&&!checked.equipment?.length)return null;
 return {...checked,viewedAt:row.viewedAt,...(starred?{starredAt:row.starredAt}:{})};
}
function dedupRows(rows,limit){
 const out=[],seen=new Set();
 for(const r of rows){const key=opponentKey(r);if(seen.has(key))continue;seen.add(key);out.push(r);if(out.length===limit)break;}
 return out;
}
function loadLocal(storage,owner){
 const raw=storage?.getItem(localKey(owner));
 if(!raw)return {recent:[],favorites:[]};
 if(raw.length>2400000)throw Error('local size');
 const data=JSON.parse(raw);
 if(!Array.isArray(data.recent)||!Array.isArray(data.favorites))throw Error('local format');
 const read=(rows,starred)=>rows.flatMap(row=>{try{const checked=cleanLocalRow(row,owner,starred);return checked?[checked]:[];}catch{return [];}});
 return {recent:dedupRows(read(data.recent,false),10),favorites:dedupRows(read(data.favorites,true),Infinity)};
}
function saveLocal(storage,owner,data){
 if(!storage)throw Error('storage unavailable');
 const body=JSON.stringify(data);
 if(body.length>2400000)throw Error('storage full');
 storage.setItem(localKey(owner),body);
}
function mergeLocalRecent(record,previous){
 const old=new Map(previous.map(r=>[opponentKey(r),r]));
 const incoming=[record.right,...(record.recent??[])].map(r=>{
  const prior=old.get(opponentKey(r));
  return prior?.equipment?.length&&(!r.equipment?.length||prior.viewedAt>record.viewedAt)
    ?prior:{...r,viewedAt:record.viewedAt};
 });
 return dedupRows([...incoming,...previous],10);
}
function toggleLocalFavorite(storage,owner,row){
 // Read the latest storage before a write, so a different already-open tab is not overwritten.
 const data=loadLocal(storage,owner),key=opponentKey(row);
 if(data.favorites.some(r=>opponentKey(r)===key))data.favorites=data.favorites.filter(r=>opponentKey(r)!==key);
 else{
  const saved=cleanLocalRow({...row,starredAt:Date.now()},owner,true);
  if(!saved)throw Error('no equipment to save');
  data.favorites=[saved,...data.favorites];
 }
 saveLocal(storage,owner,data);
 return data.favorites;
}
function localLists(doc,record,storage){
 const by=id=>doc.getElementById(id),owner=record.left;
 const note=by('favorites-message'),status=by('favorites-status');
 let local={recent:[],favorites:[]};
 try{local=loadLocal(storage,owner);}catch{status.textContent='브라우저에 저장된 목록을 읽지 못했습니다.';}
 const recent=record.live?[{...record.right,viewedAt:record.viewedAt}]:mergeLocalRecent(record,local.recent);
 let favorite=local.favorites;
 try{if(!record.live)saveLocal(storage,owner,{recent,favorites:favorite});}catch{status.textContent='이 브라우저에 최근 교전 목록을 저장하지 못했습니다.';}
 let selected={key:opponentKey(record.right),starred:false};
 const paintSelection=(r,starred)=>{
  selected={key:opponentKey(r),starred};
  const picked={...record,right:r,replay:!starred&&opponentKey(r)===opponentKey(record.right)?record.replay:undefined};
  paint(doc,picked,{opponentChanged:true,savedAt:starred?r.starredAt:null,rightViewedAt:r.viewedAt});
  setupReplay(doc,picked);
  render();
 };
 function render(){
  const mk=(r,starred)=>{
   const group=doc.createElement('div'),pick=doc.createElement('button'),star=doc.createElement('button');
   group.className='opponent-entry';pick.type=star.type='button';
   pick.disabled=!r.equipment?.length;
   addAvatar(doc,pick,r,record);const pickLabel=doc.createElement('span');pickLabel.textContent=playerLabel(r)+(pick.disabled?' · 장비 미확인':'');pick.append(pickLabel);
   pick.setAttribute('aria-pressed',String(selected.key===opponentKey(r)&&selected.starred===starred));
   pick.addEventListener('click',()=>{if(!pick.disabled)paintSelection(r,starred);});
   const marked=favorite.some(x=>opponentKey(x)===opponentKey(r));
   star.className='opponent-star';star.textContent=marked?'★':'☆';
   star.disabled=!marked&&!r.equipment?.length;
   star.setAttribute('aria-pressed',String(marked));
   star.setAttribute('aria-label',r.name+(marked?' 관심 상대에서 제거':' 관심 상대에 추가'));
   star.title=marked?'관심 상대에서 제거':'이 장비 기록을 관심 상대에 보관';
   star.addEventListener('click',()=>{
    try{
     favorite=toggleLocalFavorite(storage,owner,r);
     status.textContent=marked?'관심 상대에서 제거했습니다.':'지금 보이는 장비를 보관했습니다.';
     if(marked&&selected.starred&&selected.key===opponentKey(r)){
      const backup=recent.find(x=>opponentKey(x)===selected.key&&x.equipment?.length)??recent.find(x=>x.equipment?.length);
      if(backup){paintSelection(backup,false);return;}
     }
     render();
    }catch{status.textContent='저장하지 못했습니다. 브라우저의 사이트 데이터 설정이나 남은 저장 공간을 확인해 주세요.';}
   });
   group.append(pick,star);return group;
  };
  by('recent-options').replaceChildren(...recent.map(r=>mk(r,false)));
  by('favorite-options').replaceChildren(...favorite.map(r=>mk(r,true)));
  note.textContent=favorite.length?'별표를 눌렀을 때 보던 장비입니다. 이 브라우저에만 저장됩니다.':'최근 교전에서 ☆를 누르면 당시 화면에 표시된 장비를 이 브라우저에 보관합니다.';
 }
 render();
 by('recent').hidden=false;by('favorites').hidden=false;
}
function mount(doc,record,storage){
 paint(doc,record);
 if(doc.getElementById('favorites')){
  localLists(doc,record,storage);setupReplay(doc,record);return;
 }
 const nav=doc.getElementById('recent');
 const options=[record.right,...(record.recent??[])];
 const buttons=options.map((row,index)=>{
  const button=doc.createElement('button');
  button.type='button';
  button.disabled=!row.equipment;
  const chipLabel=playerLabel(row)+(button.disabled?' · 장비 미확인':'');
  const avatar=avatarBadge(doc,row,record);
  if(avatar){button.classList.add('has-pvp-avatar');const copy=doc.createElement('span');copy.textContent=chipLabel;button.append(avatar,copy);}
  else button.textContent=chipLabel;
  button.setAttribute('aria-pressed',String(index===0));
  button.addEventListener('click',()=>{
   if(button.disabled||button.getAttribute?.('aria-pressed')==='true')return;
   for(const other of buttons)other.setAttribute('aria-pressed',String(other===button));
   const picked={...record,right:row,replay:index===0?record.replay:undefined};
   paint(doc,picked,{opponentChanged:true});setupReplay(doc,picked);
  });
  return button;
 });
 doc.getElementById('recent-options').replaceChildren(...buttons);
 nav.hidden=false;
 setupReplay(doc,record);
}
if(typeof module==='object')module.exports={comparisonRecord,comparisonRecordAsync,readLivePair,loadLivePair,paint,mount,playerLabel,slotLabel,detailLabel,itemIcon,pairGearDetails,loadLocal,saveLocal,mergeLocalRecent,toggleLocalFavorite,numericGearLine,gearDeltas,pvpGearSummary,focusGroups,matchupRows,matchupFormula,insightSources,installViewportMotion,prioritizedMatchups,styleTitle,checkedReplay,replayScore,replayJobIcon};
if(typeof document!=='undefined')void (async()=>{
 try{
  const payload=location.hash;
  if(payload)history.replaceState(null,'',location.pathname);
  let storage;try{storage=window.localStorage;}catch{}
  if(payload.startsWith('#live=')){
   const pair=readLivePair(payload);
   const state=document.getElementById('state');
   document.getElementById('heading').textContent=pair.left.name+' VS '+pair.right.name;
   state.textContent='현재 공개 장비를 불러오는 중입니다.';
   const record=await loadLivePair(pair);
   mount(document,record,storage);
   const missing=[record.left,record.right].filter(p=>!p.equipment.length);
   state.textContent=missing.length?missing.map(p=>p.name).join(', ')+' 장비를 불러오지 못했습니다. 쭝터기 앱의 장비 비교에서도 확인할 수 있습니다.':'현재 공개 장비입니다. 교전 당시 장비가 아닙니다.';
   return;
  }
  mount(document,await comparisonRecordAsync(payload),storage);
 }catch{
  document.getElementById('state').textContent='표시할 비교 자료가 없습니다. 쭝터기에서 최근 교전 상대의 ‘나와 비교하기’를 다시 눌러주세요.';
 }
})();
