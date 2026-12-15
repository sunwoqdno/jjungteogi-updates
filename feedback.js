(()=>{
 'use strict';
 const get=id=>document.getElementById(id);
 const form=get('feedbackForm'),button=get('sendFeedback'),status=get('feedbackStatus'),message=get('feedbackDetails'),count=get('feedbackCount');
 if(!form||!button||!status||!message||!count)return;
 const title=get('feedbackSubject');
 const show=(text,state)=>{status.textContent=text;status.dataset.state=state;};
 const showCount=()=>{count.textContent=message.value.length.toLocaleString('ko-KR')+' / 3,000자';};
 let key=null,fingerprint='';
 message.addEventListener('input',showCount);
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(button.disabled||!form.reportValidity())return;
  const payload={category:get('feedbackCategory').value,nickname:get('feedbackNickname').value.trim(),title:title.value.trim(),message:message.value.trim(),website:get('feedbackWebsite').value};
  if(payload.title.length<4||payload.message.length<10){
   show('제목은 4자, 상세 내용은 10자 이상 적어주세요.','error');
   (payload.title.length<4?title:message).focus();return;
  }
  const copy=JSON.stringify(payload);
  try{if(!key||fingerprint!==copy){key=crypto.randomUUID();fingerprint=copy;}}
  catch{show('보안 연결이 확인되지 않아 접수할 수 없습니다.','error');return;}
  button.disabled=true;button.textContent='접수 중…';show('운영자 문의함으로 전송 중입니다.','pending');
  try{
   const r=await fetch('https://tqhrhrkkucdnrvotmdea.supabase.co/functions/v1/jjung-feedback',{method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'submit',...payload}),signal:AbortSignal.timeout(12000)});
   const data=await r.json().catch(()=>null);
   if(r.status===429){show('잠시 접수 요청이 많습니다. 10분 후 다시 시도해 주세요.','error');return;}
   if(!r.ok||data?.ok!==true||!/^[A-F0-9]{8}$/.test(data?.ticket||'')){show('접수하지 못했습니다. 작성한 내용은 그대로 남아 있습니다.','error');return;}
   form.reset();showCount();key=null;fingerprint='';show('문의가 접수됐습니다. 접수번호 '+data.ticket,'ok');
  }catch{show('서버 응답을 확인하지 못했습니다. 이미 접수되었을 수 있으니 잠시 뒤 다시 확인해 주세요.','error');}
  finally{button.disabled=false;button.textContent='문의 접수하기';}
 });
 button.disabled=false;showCount();
})();
