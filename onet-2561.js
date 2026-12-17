(() => {
'use strict';
const BANK=Array.isArray(window.KRUWI_ONET_2561)?window.KRUWI_ONET_2561:[];
const KEY='kruwi-onet-2561-session-v2';
const HISTORY='kruwi-onet-2561-results-v2';
const DURATION=90*60;
const TOPICS={life:'🧬 วิทยาศาสตร์ชีวภาพ',physical:'⚡ วิทยาศาสตร์กายภาพ',earth:'🌍 โลกและอวกาศ'};
const $=id=>document.getElementById(id);
const PDF_URL="https://www.krupatom.com/wp-content/uploads/2019/03/95-วิทยาศาสตร์-100.pdf";
const mirrorPage=n=>24+(BANK[n-1]?.sourcePage||1);
function sourceUrl(n){return PDF_URL+'#page='+mirrorPage(n)}
function updateSource(n){
 const link=$('sourcePdfLink');const frame=$('sourcePdfFrame');const details=$('sourcePdfDetails');
 if(!link||!frame||!details)return;
 const url=sourceUrl(n);link.href=url;link.textContent='เปิดหน้าที่ '+mirrorPage(n)+' ของ PDF ต้นฉบับในแท็บใหม่ ↗';
 if(details.open)frame.src=url;else frame.removeAttribute('src');
}

const dateLabel=value=>new Date(value).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'});
let mode='practice',session=null,timerHandle=null;
const pageOf=n=>BANK[n-1]?.sourcePage||'—';
function safeRead(key,initial){try{const val=JSON.parse(localStorage.getItem(key));return val??initial}catch{return initial}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
function getHistory(){const v=safeRead(HISTORY,[]);return Array.isArray(v)?v.filter(x=>x&&Number.isFinite(x.score)&&Number.isFinite(x.total)&&x.total>0).slice(-30):[]}
function validSession(v){return v&&['mock','practice'].includes(v.mode)&&Array.isArray(v.answers)&&v.answers.length===BANK.length&&Number.isInteger(v.index)&&v.index>=0&&v.index<BANK.length&&Number.isFinite(v.startedAt)&&(!v.deadline||Number.isFinite(v.deadline))}
function answered(q,ans){return q.parts?Array.isArray(ans)&&ans.length===q.parts.length&&ans.every(v=>v===true||v===false):Number.isInteger(ans)&&ans>=0&&ans<4}
function option(label,text,checked,onChange){
 const row=document.createElement('label');row.className='option';
 const input=document.createElement('input');input.type='radio';input.name=label;input.checked=checked;input.addEventListener('change',onChange);
 const number=document.createElement('span');number.className='option-number';number.textContent=text.prefix;
 const span=document.createElement('span');span.textContent=text.value;
 row.append(input,number,span);return row;
}
function renderSetup(){
 const hist=getHistory();
 $('attemptCount').textContent=String(hist.length);
 $('bestScore').textContent=hist.length?Math.max(...hist.map(x=>Math.round(x.score/x.total*100)))+'%':'—';
 $('averageScore').textContent=hist.length?Math.round(hist.reduce((a,x)=>a+x.score/x.total,0)/hist.length*100)+'%':'—';
 const saved=safeRead(KEY,null);
 $('savedHint').textContent=validSession(saved)?'📌 มีการฝึกที่ยังไม่เสร็จ ระบบจะเปิดให้ทำต่อเมื่อกดเริ่ม':'มี '+BANK.filter(q=>q.review).length+' ข้อที่ยังไม่คิดคะแนน เพราะรอตรวจทานเฉลย';
}
function save(){if(session)write(KEY,session)}
function showQuestion(){
 if(!session)return;
 const q=BANK[session.index],ans=session.answers[session.index],count=BANK.filter((item,i)=>answered(item,session.answers[i])).length;
 $('progressBar').style.width=(count/BANK.length*100).toFixed(1)+'%';
 $('questionNo').textContent='ข้อ '+q.n+' / '+BANK.length;
 $('questionTopic').textContent=TOPICS[q.t]||q.t;
 $('questionPage').textContent='เอกสาร หน้า '+pageOf(q.n)+'/23';
 $('questionText').textContent=q.q;
 const fig=$('questionFigure');fig.replaceChildren();fig.hidden=!q.fig;
 if(q.fig){const diagram=null;if(diagram){const area=document.createElement('div');area.className='figure-diagram';area.innerHTML=diagram;fig.append(area)}{const b=document.createElement('b');b.textContent='อ้างอิงภาพและตาราง';const t=document.createElement('div');t.textContent=q.fig;fig.append(b,t)}}
 const container=$('questionOptions');container.replaceChildren();
 if(q.parts){
  q.parts.forEach((item,pi)=>{
   const part=document.createElement('div');part.className='part';
   const label=document.createElement('strong');label.textContent=item[0];part.append(label);
   const choices=document.createElement('div');choices.className='yesno';
   [true,false].forEach(bool=>{
    choices.append(option('part-'+q.n+'-'+pi,{prefix:bool?'✓':'✕',value:bool?'ใช่':'ไม่ใช่'},ans?.[pi]===bool,()=>{
     if(!Array.isArray(session.answers[session.index]))session.answers[session.index]=Array(q.parts.length).fill(null);
     session.answers[session.index][pi]=bool;save();showQuestion();
    }));
   });part.append(choices);container.append(part);
  });
 }else{
  q.o.forEach((choice,oi)=>container.append(option('question-'+q.n,{prefix:String(oi+1),value:choice},ans===oi,()=>{
   session.answers[session.index]=oi;save();showQuestion();
  })));
 }
 const fb=$('practiceFeedback');fb.hidden=true;fb.className='feedback';
 if(session.mode==='practice' && answered(q,ans)){
  fb.hidden=false;
  if(q.review){fb.classList.add('review');fb.textContent='⚠️ ข้อนี้ไม่คิดคะแนน: '+q.review}
  else if(q.parts){
   const num=q.parts.filter((p,i)=>p[1]===ans[i]).length;
   fb.classList.add(num===q.parts.length?'':'bad');
   fb.textContent='ตอบถูก '+num+'/'+q.parts.length+' ข้อย่อย · '+q.e;
  }else{
   const good=ans===q.a;fb.classList.add(good?'':'bad');
   fb.textContent=(good?'✅ ตอบถูก':'❌ ยังไม่ถูก · เฉลยแนวทางคือข้อ '+(q.a+1))+' — '+q.e;
  }
 }
 $('prevBtn').disabled=session.index===0;
 $('nextBtn').textContent=session.index===BANK.length-1?'ส่งข้อสอบและดูผล':'ข้อถัดไป →';
 updateSource(q.n);renderNav();requestAnimationFrame(()=>{if(window.matchMedia('(max-width:900px)').matches)$('exam').scrollIntoView({block:'start',behavior:'smooth'})});
}
function renderNav(){
 const c=$('questionGrid');c.replaceChildren();
 BANK.forEach((q,i)=>{
  const b=document.createElement('button');b.type='button';b.className='number-btn'+(session.index===i?' current':'')+(answered(q,session.answers[i])?' answered':'')+(q.review?' review':'');
  b.textContent=String(q.n);b.setAttribute('aria-label','ไปข้อ '+q.n+(q.review?' ข้อตรวจทาน':''));
  b.setAttribute('aria-current',session.index===i?'step':'false');
  b.addEventListener('click',()=>{session.index=i;save();showQuestion()});
  c.append(b);
 });
}
function tick(){
 if(!session||session.mode!=='mock')return;
 const left=Math.max(0,Math.ceil((session.deadline-Date.now())/1000));
 $('timer').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
 $('timer').parentElement.classList.toggle('urgent',left<300);
 if(left===0)finish(true);
}
function stopTimer(){if(timerHandle){clearInterval(timerHandle);timerHandle=null}}
function openExam(){
 window.KruWiExamPresence?.start();
 $('setup').hidden=true;$('results').hidden=true;$('exam').hidden=false;
 $('examModeLabel').textContent=session.mode==='mock'?'จำลองสนามสอบ 90 นาที':'ฝึกพร้อมเฉลยทันที';
 $('timer').textContent=session.mode==='mock'?'60:00':'ไม่จำกัด';
 stopTimer();
 if(session.mode==='mock'){tick();if(session)timerHandle=setInterval(tick,1000)}
 showQuestion();
}
function start(){
 const existing=safeRead(KEY,null);
 if(validSession(existing)&&existing.mode!==mode&&!confirm('มีข้อสอบค้างไว้ในโหมดอื่น ต้องการเริ่มชุดใหม่แทนหรือไม่?'))return;
 window.KruWiStudent.enter('onet-2561',mode,Boolean(validSession(existing)&&existing.mode===mode),startRegistered);
}
function startRegistered(){
 const old=safeRead(KEY,null);
 if(validSession(old)&&old.mode===mode){
  session=old;openExam();return;
 }
 session={mode,answers:BANK.map(q=>q.parts?Array(q.parts.length).fill(null):null),index:0,startedAt:Date.now(),deadline:mode==='mock'?Date.now()+DURATION*1000:null};
 window.KruWiUsage?.track('exam_start');
 save();openExam();
}
function move(delta){
 if(!session)return;
 if(delta>0&&session.index===BANK.length-1){askSubmit();return}
 session.index=Math.max(0,Math.min(BANK.length-1,session.index+delta));save();showQuestion();
}
function askSubmit(){
 const missing=BANK.filter((q,i)=>!answered(q,session.answers[i])).length;
 if(!confirm(missing?'ยังตอบไม่ครบ '+missing+' ข้อ ต้องการส่งคำตอบตอนนี้หรือไม่?':'ต้องการส่งข้อสอบและดูคะแนนหรือไม่?'))return;
 finish(false);
}
function tally(s){
 const by={life:{score:0,total:0},physical:{score:0,total:0},earth:{score:0,total:0},technology:{score:0,total:0}};
 let score=0,total=0;
 BANK.forEach((q,i)=>{
  if(q.review)return;
  const meta=by[q.t];
  if(q.parts){q.parts.forEach(([_,right],j)=>{total++;meta.total++;if(s.answers[i]?.[j]===right){score++;meta.score++}})}
  else{total++;meta.total++;if(s.answers[i]===q.a){score++;meta.score++}}
 });
 return {score,total,by};
}
function finish(expired){
 if(!session)return;
 window.KruWiExamPresence?.stop();
 stopTimer();
 const s=session;session=null;
 const sum=tally(s),record={...sum,mode:s.mode,answers:s.answers,at:Date.now(),elapsed:Math.max(0,Math.round((Date.now()-s.startedAt)/1000)),expired:!!expired};
 try{localStorage.removeItem(KEY)}catch{}
 const hist=getHistory();hist.push({score:record.score,total:record.total,at:record.at,mode:record.mode});write(HISTORY,hist.slice(-30));
 window.KruWiUsage?.track('exam_finish',{percent:Math.round(100*record.score/record.total)});
 showResults(record);
 window.KruWiStudent.finish('onet-2561',s.answers);
 // Upload only self-reported practice score, never an official verified score. Student cookie is httpOnly and handled server-side.
 if(record.total>0){fetch('/api/me',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(me=>{
  if(me?.user?.role==='student'){return fetch('/api/practice-score',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({category:'onet',topic:'ข้อสอบ O-NET 2561 (ฝึก)',score:record.score,max_score:record.total})})}
 }).catch(()=>{})}
}
function txt(tag,text,cls){
 const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=text;return el;
}
function showResults(record){
 $('setup').hidden=true;$('exam').hidden=true;$('results').hidden=false;
 const percent=Math.round(record.score/record.total*100);
 $('scoreNumber').textContent=record.score+' / '+record.total;
 $('scorePercent').textContent=percent+'%';
 $('scoreMessage').textContent=record.expired?'หมดเวลาสอบฝึกแล้ว ลองทบทวนเฉลยเพื่อพัฒนาคะแนน':percent>=80?'เยี่ยมมาก! ทบทวนข้อที่พลาดและรักษาความสม่ำเสมอ':percent>=60?'ทำได้ดีแล้ว ลองฝึกเพิ่มเติมในสาระที่ยังอ่อน':'ฝึกต่อได้เลยครับ อ่านเฉลยแล้วลองทำใหม่อีกครั้ง';
 $('scoreMeta').textContent=dateLabel(record.at)+' · '+(record.mode==='mock'?'โหมดจำลองสอบ':'โหมดฝึก')+' · ใช้เวลา '+Math.round(record.elapsed/60)+' นาที · มี '+BANK.filter(q=>q.review).length+' ข้อไม่คิดคะแนน';
 const stats=$('topicStats');stats.replaceChildren();
 for(const [key,label] of Object.entries(TOPICS)){
  const x=record.by[key];if(!x||x.total===0)continue;const box=txt('div','', 'statbox');
  const heading=txt('span',label);const count=txt('b',x.score+'/'+x.total);
  const bar=txt('div','','bar'),fill=txt('span','');
  fill.style.width=x.total?Math.round(x.score/x.total*100)+'%':'0%';bar.append(fill);box.append(heading,count,bar);stats.append(box);
 }
 const review=$('reviewList');review.replaceChildren();
 BANK.forEach((q,i)=>{
  const details=document.createElement('details');details.className='review-item';
  const summary=document.createElement('summary');
  const ans=record.answers[i];let right=0,full=0;
  if(q.parts){full=q.parts.length;right=q.parts.filter((x,j)=>ans?.[j]===x[1]).length}else if(!q.review){full=1;right=ans===q.a?1:0}
  const status=q.review?'⚠️ ไม่คิดคะแนน':right===full?'✅ ถูก':'❌ '+right+'/'+full;
  summary.append(txt('span','ข้อ '+q.n+' · '+q.q.slice(0,70)+(q.q.length>70?'…':'')),txt('span',status,q.review?'unscored':right===full?'right':'miss'));
  const body=txt('div','','explanation');
  body.append(txt('p',q.q));
  if(q.fig)body.append(txt('p','ภาพ/ข้อมูลประกอบ: '+q.fig,'hint'));
  if(q.parts){
   q.parts.forEach((part,pi)=>{
    const response=ans?.[pi]===true?'ใช่':ans?.[pi]===false?'ไม่ใช่':'ไม่ตอบ';
    body.append(txt('p',part[0]+' | ตอบ: '+response+' | เฉลยแนวทาง: '+(part[1]?'ใช่':'ไม่ใช่')));
   });
  }else{
   body.append(txt('p','คำตอบของคุณ: '+(Number.isInteger(ans)?(ans+1)+'. '+q.o[ans]:'ไม่ตอบ')));
   if(q.review)body.append(txt('p','ไม่คิดคะแนน: '+q.review,'unscored'));
   else body.append(txt('p','เฉลย: '+(q.a+1)+'. '+q.o[q.a],'right'));
  }
  if(q.e)body.append(txt('p','อธิบาย: '+q.e));
  details.append(summary,body);review.append(details);
 });
 renderSetup();$('results').scrollIntoView({block:'start',behavior:'smooth'});
}
function reset(){
 const oldNotice=document.getElementById('studentExamSaveNotice');if(oldNotice)oldNotice.hidden=true;
 if(session&&!confirm('ลบคำตอบชุดนี้แล้วเริ่มใหม่หรือไม่?'))return;
 window.KruWiExamPresence?.stop();
 stopTimer();session=null;try{localStorage.removeItem(KEY)}catch{}
 $('exam').hidden=true;$('results').hidden=true;$('setup').hidden=false;
 renderSetup();$('setup').scrollIntoView({behavior:'smooth'});
}
$('sourcePdfDetails')?.addEventListener('toggle',()=>{if(session)updateSource(BANK[session.index].n)});
if(!BANK.length){$('savedHint').textContent='ไม่พบไฟล์ข้อสอบ กรุณาตรวจสอบ onet-2561-bank.js';$('startBtn').disabled=true;return}
document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
 mode=button.dataset.mode;
 document.querySelectorAll('[data-mode]').forEach(x=>{const active=x===button;x.classList.toggle('active',active);x.setAttribute('aria-pressed',String(active))});
 renderSetup();
}));
$('startBtn').addEventListener('click',start);
$('nextBtn').addEventListener('click',()=>move(1));
$('prevBtn').addEventListener('click',()=>move(-1));
$('submitBtn').addEventListener('click',askSubmit);
$('restartBtn').addEventListener('click',reset);
$('newAttemptBtn').addEventListener('click',reset);
$('printBtn').addEventListener('click',()=>{document.querySelectorAll('.review-item').forEach(d=>d.open=true);window.print()});
renderSetup();
const pending=safeRead(KEY,null);
if(validSession(pending)){
 mode=pending.mode;
 document.querySelectorAll('[data-mode]').forEach(x=>{const selected=x.dataset.mode===mode;x.classList.toggle('active',selected);x.setAttribute('aria-pressed',String(selected))});
 $('savedHint').textContent='📌 มีการทำข้อสอบค้างไว้ กดเริ่มเพื่อทำต่อได้';
 if(pending.deadline&&pending.deadline<Date.now()){
  // An expired old session is no longer a valid attempt. Require a fresh name and start.
  try{localStorage.removeItem(KEY)}catch{}
  $('savedHint').textContent='⏱ รอบก่อนหมดเวลาแล้ว กรุณาลงชื่อเพื่อเริ่มทำชุดใหม่';
 }
}
})();