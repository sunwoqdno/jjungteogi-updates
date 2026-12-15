/* Profile slots use bundled job emblems, never external profile photos. */
((root)=>{
 'use strict';
 if(!root?.document)return;
 const jobs={검성:'gladiator',수호성:'templar',살성:'assassin',궁성:'ranger',마도성:'sorcerer',정령성:'elementalist',치유성:'cleric',호법성:'chanter',권성:'fighter'};
 const known=job=>typeof job==='string'&&Object.hasOwn(jobs,job);
 let self={key:'',job:null};
 const key=p=>p?.server+'/'+p?.name;
 const verify=(d,p)=>d?.name===p.name&&d.server===p.server&&known(d.job)?d.job:null;
 function applyIcon(img,job){
  img.removeAttribute('data-portrait');
  if(!known(job)){img.hidden=true;img.removeAttribute('src');img.removeAttribute('data-job-icon');if(img.nextElementSibling)img.nextElementSibling.hidden=false;return;}
  img.dataset.jobIcon='1';img.src='/jjungteogi-updates/icons/'+jobs[job]+'.png';img.alt=job;img.title=job;img.hidden=false;
  if(img.nextElementSibling)img.nextElementSibling.hidden=true;
 }
 function badge(doc,p){
  const span=doc.createElement('span');span.className='pvp-avatar';span.setAttribute('aria-hidden','true');
  if(known(p?.job)){
   const icon=doc.createElement('img');icon.src='/jjungteogi-updates/icons/'+jobs[p.job]+'.png';icon.alt='';icon.decoding='async';span.append(icon);
  }else{const neutral=doc.createElement('span');neutral.textContent='◇';span.append(neutral);span.title='직업 미확인';}
  return span;
 }
 async function applyVerifiedSelf(identity){
  if(!identity?.name||!/^[12]\d{3}$/.test(identity.server))return;
  const id=key(identity),pictures=[...root.document.querySelectorAll('.profile .avatar img,#character .portrait img')];
  const duplicates=[...root.document.querySelectorAll('[data-self-job]')];
  const paint=job=>{
   if(root.JjungSelfIdentityKey!==id)return;
   self={key:id,job};
   for(const img of pictures){
    if(img.nextElementSibling){img.nextElementSibling.textContent='◇';img.nextElementSibling.title='직업 미확인';}
    applyIcon(img,job);
   }
   for(const img of duplicates){img.hidden=true;img.removeAttribute('src');}
  };
  const given=known(identity.job)?identity.job:null;
  paint(given);
  if(given)return;
  const local=await root.JjungAppPublicJob?.(identity);
  if(root.JjungSelfIdentityKey!==id)return;
  let job=verify(local,identity);
  if(!job)try{
   const r=await fetch('https://jjung-abyss-responsive.dakick.chatgpt.site/api/pvp-public-profile',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:identity.name,server:identity.server,view:'job'}),signal:AbortSignal.timeout(12000)});
   if(r.ok)job=verify(await r.json(),identity);
  }catch{}
  paint(job);
 }
 root.JjungVerifiedJob=()=>root.JjungSelfIdentityKey===self.key?self.job:null;
 root.JjungPortraits=Object.freeze({badge,applyVerifiedSelf});
})(typeof window==='undefined'?null:window);
