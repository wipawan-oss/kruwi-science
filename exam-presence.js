/* Live exam presence: privacy-preserving count of active browser tabs (not identified pupils).
 * Random token lives in sessionStorage for this browser tab; server only stores SHA-256(token).
 * An active tab sends a pulse every 30 seconds and disappears after 120 seconds without a pulse.
 */
(() => {
 'use strict';
 const pages={'/index.html':'onet-practice','/':'onet-practice','/onet-2561.html':'onet-2561','/onet-2562.html':'onet-2562','/onet-2563.html':'onet-2563','/onet-2565.html':'onet-2565'};
 const page=pages[location.pathname]||null;
 let active=false,clock=null,token=null;
 function getToken(){
   if(token)return token;
   try{
     const saved=sessionStorage.getItem('kruwi-current-exam-tab');
     if(saved&&/^[0-9a-f]{32}$/.test(saved))return token=saved;
     const bytes=crypto.getRandomValues(new Uint8Array(16));
     const generated=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
     sessionStorage.setItem('kruwi-current-exam-tab',generated);
     return token=generated;
   }catch{return null}
 }
 function transmit(action,keepalive=false){
   if(!page||!getToken())return;
   try{fetch('/api/exam-presence',{
     method:'POST',credentials:'omit',keepalive,
     headers:{'content-type':'application/json'},
     body:JSON.stringify({page,token,action})
   }).catch(()=>{})}catch{}
 }
 function start(){
   if(!page)return;
   const wasActive=active;
   active=true;
   if(!document.hidden)transmit('pulse');
   if(!wasActive||clock===null){
     if(clock!==null)clearInterval(clock);
     clock=setInterval(()=>{if(active&&!document.hidden)transmit('pulse')},30000);
   }
 }
 function stop(){
   if(clock!==null){clearInterval(clock);clock=null}
   if(!active)return;
   active=false;transmit('leave',true);
 }
 document.addEventListener('visibilitychange',()=>{
   if(!active)return;
   transmit(document.hidden?'leave':'pulse',document.hidden);
 });
 window.addEventListener('pagehide',()=>{if(active)transmit('leave',true)});
 window.KruWiExamPresence=Object.freeze({start,stop});
})();
