/* Short, local feedback. No animated placeholder numbers and no refresh-triggered replay. */
(() => {
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const ids=['schedule','intel','ranking','tools','patch'];
 const panels=ids.map(id=>document.getElementById(id));
 const effects=new Set(); let queued=0;
 const style={
   scan:[{textShadow:'0 0 0 #69efe000'},{textShadow:'0 0 13px #69efe0a0',offset:.43},{textShadow:'0 0 0 #69efe000'}],
   number:[{transform:'translateY(0)'},{transform:'translateY(-3px)',textShadow:'0 0 14px #8ef7e099',offset:.38},{transform:'translateY(0)'}],
   line:[{backgroundColor:'#6de0c42b'},{backgroundColor:'transparent'}],
   turn:[{transform:'perspective(240px) rotateY(0deg)'},{transform:'perspective(240px) rotateY(360deg)'}],
   mark:[{transform:'none'},{transform:'translateY(-4px) rotate(-6deg) scale(1.1)',offset:.4},{transform:'none'}],
   note:[{transform:'translateX(-4px)'},{transform:'translateX(0)'}],
 };
 function stop(){cancelAnimationFrame(queued);for(const a of effects)a.cancel();effects.clear();}
 function run(sel,key,duration=400,stagger=0,limit=12) {
   if(reduce.matches||document.hidden)return;
   [...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length).slice(0,limit).forEach((e,i)=>{
     if (typeof e.animate!=="function" || e.textContent.trim()==="—") return;
     const a=e.animate(style[key],{duration,delay:i*stagger,easing:'cubic-bezier(.22,.68,.34,1)'});effects.add(a);
     a.finished.then(()=>effects.delete(a),()=>effects.delete(a));
   });
 }
 const views={
   schedule:()=>{run('#match','scan',1060);run('#events .event-time','number',760,105,5);},
   intel:()=>{run('#intel .intel-lead','scan',1020);run('#intel .intel-events li strong','number',690,62,8);},
   ranking:()=>{run('#rankPodium .medal:first-child .rank-emblem','mark',1130);run('#rankPodium .medal:not(:first-child) .rank-emblem','turn',1270,220);run('#rankTable tbody tr','line',760,62,6);},
   tools:()=>{run('#tools #winner, #tools #cost','scan',860,115);},
   patch:()=>{run('#jobNotice strong, #jobNotice li','note',670,102);run('#jobs [aria-pressed=true] img','mark',820);},
 };
 function schedule(fn){stop();if(!reduce.matches)queued=requestAnimationFrame(fn);}
 const visible=()=>panels.find(x=>!x.classList.contains('hidden'))?.id;
 let last=visible();
 new MutationObserver(()=>{
   const id=visible();if(id===last)return;last=id;if(id)schedule(views[id]);else stop();
 }).observe(document.querySelector('main'),{subtree:true,attributes:true,attributeFilter:['class']});
 document.getElementById('serverSelect').addEventListener('change',()=>schedule(views.schedule));
 document.querySelector('.intel-controls').addEventListener('change',()=>schedule(views.intel));
 document.getElementById('periods').addEventListener('click',e=>{if(e.target.closest('[data-period]'))schedule(views.ranking);});
 for(const id of ['rankServer','rankJob','search'])document.getElementById(id).addEventListener(id==='search'?'input':'change',()=>schedule(()=>run('#rankTable tbody tr','line',640,50,5)));
 for(const id of ['priceA','priceB','need','owned','box'])document.getElementById(id).addEventListener('input',()=>schedule(()=>run(
   id==='priceA'||id==='priceB'?'#netA,#netB,#winner':'#deficit,#boxes,#cost','number',680,58)));
 document.getElementById('jobs').addEventListener('click',e=>{if(e.target.closest('[data-job]'))schedule(views.patch);});
 reduce.addEventListener('change',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 if(last)schedule(views[last]);
})();
