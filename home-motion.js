(() => {
 const home=document.getElementById('home');
 const podium=document.getElementById('homePodium');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,rankFrame=0,rankTimer=0,rankSeen=false;
 function playRanks(){
  if(!rankSeen||home.classList.contains('hidden')||reduced.matches)return;
  cancelAnimationFrame(rankFrame);clearTimeout(rankTimer);podium.classList.remove('rank-motion');
  rankFrame=requestAnimationFrame(()=>{rankFrame=requestAnimationFrame(()=>{podium.classList.add('rank-motion');rankTimer=setTimeout(()=>podium.classList.remove('rank-motion'),2850);});});
 }
 function play(){
  if(reduced.matches||home.classList.contains('hidden'))return;
  cancelAnimationFrame(frame);home.classList.remove('object-motion');
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{home.classList.add('object-motion');playRanks();});});
 }
 const observer=new IntersectionObserver(items=>{
  if(!items.some(i=>i.isIntersecting))return;
  rankSeen=true;playRanks();observer.disconnect();
 },{threshold:0.22});
 observer.observe(podium);
 window.addEventListener('hashchange',()=>{if(!home.classList.contains('hidden')){play();}});
 const updatePreference=()=>{if(reduced.matches){cancelAnimationFrame(frame);cancelAnimationFrame(rankFrame);home.classList.remove('object-motion');podium.classList.remove('rank-motion');}};
 reduced.addEventListener('change',updatePreference);
 updatePreference();play();
})();
(() => {
 const cup=document.getElementById('serverCup');
 if(!cup)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0;
 function stop(){cancelAnimationFrame(frame);cup.classList.remove('cup-in-view');}
 function play(){
  stop();
  if(reduced.matches||document.hidden||document.getElementById('home').classList.contains('hidden'))return;
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>cup.classList.add('cup-in-view'));});
 }
 let visible=false,played=false;
 const showGlow=()=>cup.classList.toggle('cup-visible',visible&&!document.hidden&&!reduced.matches);
 if(typeof IntersectionObserver==='function'){
  const observer=new IntersectionObserver(items=>{
   visible=items.some(item=>item.isIntersecting&&item.intersectionRatio>=.12);
   showGlow();if(visible&&!played){played=true;play();}
  },{threshold:[0,.12]});
  observer.observe(cup);
 }
 const preference=()=>{if(reduced.matches)stop();showGlow();};
 preference();reduced.addEventListener('change',preference);
 document.addEventListener('visibilitychange',showGlow);
})();
