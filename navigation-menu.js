(()=>{
 'use strict';
 const trigger=document.getElementById('navInfoTrigger'),menu=document.getElementById('navInfoMenu');
 if(!trigger||!menu||typeof menu.hidePopover!=='function')return;
 const place=()=>{
  if(!menu.matches(':popover-open'))return;
  const {left,bottom}=trigger.getBoundingClientRect();
  const available=document.documentElement.clientWidth;
  const nextLeft=Math.min(Math.max(8,left),Math.max(8,available-menu.offsetWidth-8));
  menu.style.left=nextLeft+'px';
  menu.style.top=Math.max(6,bottom+5)+'px';
  menu.style.maxHeight=Math.max(70,window.innerHeight-bottom-14)+'px';
 };
 menu.addEventListener('beforetoggle',e=>{
  const open=e.newState==='open';
  trigger.setAttribute('aria-expanded',String(open));
  if(open){const r=trigger.getBoundingClientRect();menu.style.left=r.left+'px';menu.style.top=(r.bottom+5)+'px';requestAnimationFrame(place);}
 });
 menu.addEventListener('click',e=>{if(e.target.closest('button,a'))menu.hidePopover();});
 window.addEventListener('resize',place);
 window.addEventListener('scroll',place,{capture:true,passive:true});
})();
