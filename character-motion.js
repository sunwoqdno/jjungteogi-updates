(() => {
  const page=document.getElementById('character');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const mix=document.getElementById('characterPvpMix');
  const values=[...document.querySelectorAll('#characterPvpStats strong')].slice(0,2).map(e=>Number(e.textContent.trim().replace(/,/g,'')));
  if(values.length===2&&values.every(n=>Number.isSafeInteger(n)&&n>=0)&&values[0]+values[1]>0){
    mix.style.setProperty('--kill-share',100*values[0]/(values[0]+values[1])+'%');
    mix.querySelector('.sub').textContent+=' · 처치 '+Math.round(100*values[0]/(values[0]+values[1]))+'% · 어시스트 '+(100-Math.round(100*values[0]/(values[0]+values[1])))+'%';
    mix.hidden=false;
  }
  let frame=0;
  const play=()=>{
    cancelAnimationFrame(frame);page.classList.remove('character-motion');
    if(motion.matches||page.classList.contains('hidden')||!page.classList.contains('app-linked'))return;
    frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>page.classList.add('character-motion'));});
  };
  const pref=play;
  let shown=!page.classList.contains('hidden');
  new MutationObserver(()=>{const next=!page.classList.contains('hidden');if(next!==shown){shown=next;play();}}).observe(page,{attributes:true,attributeFilter:['class']});
  motion.addEventListener('change',pref);window.addEventListener('jjung-character-link',pref);pref();
})();
