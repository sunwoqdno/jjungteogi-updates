(() => {
 const mark=document.querySelector('.brand-lockup');
 if(!mark)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0;
 function play(){
  cancelAnimationFrame(frame);mark.classList.remove('brand-play');
  if(reduced.matches||document.hidden)return;
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>mark.classList.add('brand-play'));});
 }
 reduced.addEventListener('change',()=>{if(reduced.matches){cancelAnimationFrame(frame);mark.classList.remove('brand-play');}});
 play();
})();
