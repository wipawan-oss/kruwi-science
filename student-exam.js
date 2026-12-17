/* O-NET self-reported student name entry. Scores are computed by the API from answers. */
(() => {
 'use strict';
 const EXAMS=new Set(['onet-practice','onet-2561','onet-2562','onet-2563','onet-2565']);
 const STORAGE='kruwi-student-attempt:';
 const id=x=>document.getElementById(x);
 const key=exam=>STORAGE+exam;
 let entry=null,onReady=null,busy=false;
 function read(exam){
  try{const x=JSON.parse(sessionStorage.getItem(key(exam)));return x&&/^[0-9a-f]{48}$/.test(x.token)?x:null}catch{return null}
 }
 function save(exam,x){try{sessionStorage.setItem(key(exam),JSON.stringify(x))}catch{}}
 function clear(exam){try{sessionStorage.removeItem(key(exam))}catch{}}
 function dialog(){
  if(id('studentNameDialog'))return id('studentNameDialog');
  const d=document.createElement('dialog');d.id='studentNameDialog';d.className='student-entry-dialog';d.setAttribute('aria-labelledby','studentNameHeading');
  d.innerHTML=[
   '<form id="studentNameForm" method="dialog">',
   '<div class="student-entry-head"><span aria-hidden="true">📘</span><div><div class="student-entry-label">KRU WI · O-NET</div><h2 id="studentNameHeading">ลงชื่อก่อนทำข้อสอบ</h2></div></div>',
   '<p class="student-entry-exam" id="studentNameExam"></p>',
   '<div class="student-entry-two">',
   '<label>ชื่อจริง <span aria-hidden="true">*</span><input required minlength="2" maxlength="65" name="first_name" id="studentFirstName" type="text" autocomplete="off" placeholder="เช่น กานต์"></label>',
   '<label>นามสกุล <span aria-hidden="true">*</span><input required minlength="2" maxlength="65" name="last_name" id="studentLastName" type="text" autocomplete="off" placeholder="เช่น ใจดี"></label></div>',
   '<div class="student-entry-two">',
   '<label>ระดับชั้น <select name="grade"><option value="ม.3">ม.3</option><option value="ม.2">ม.2</option><option value="ม.1">ม.1</option><option value="">ไม่ระบุ</option></select></label>',
   '<label>ห้อง (ถ้ามี)<input name="room" type="text" maxlength="10" autocomplete="off" placeholder="เช่น 1"></label></div>',
   '<p class="student-entry-note">🛡️ ชื่อและคะแนนจะบันทึกเพื่อให้ครูตรวจงานเท่านั้น ไม่แสดงให้ผู้เข้าชมเว็บทั่วไป โปรดกรอกชื่อจริงของตนเอง และอย่าใส่เลขบัตรประชาชนหรือเบอร์โทร</p>',
   '<p class="student-entry-error" id="studentNameError" role="alert" hidden></p>',
   '<div class="student-entry-actions"><button type="button" class="student-entry-secondary" id="studentNameCancel">ยกเลิก</button><button type="submit" class="student-entry-submit" id="studentNameGo">ลงชื่อและเริ่มทำข้อสอบ →</button></div>',
   '</form>'
  ].join('');
  document.body.append(d);
  id('studentNameCancel').addEventListener('click',()=>d.close());
  d.addEventListener('close',()=>{if(!busy){entry=null;onReady=null}});
  id('studentNameForm').addEventListener('submit',async ev=>{
   ev.preventDefault();
   if(!entry||!onReady||busy)return;
   busy=true;
   const values=Object.fromEntries(new FormData(id('studentNameForm')).entries());
   const error=id('studentNameError'),btn=id('studentNameGo');
   error.hidden=true;btn.disabled=true;btn.textContent='กำลังบันทึกการลงชื่อ…';
   try{
    const res=await fetch('/api/exam-register',{method:'POST',credentials:'omit',headers:{'content-type':'application/json'},body:JSON.stringify({...values,exam_key:entry.exam,mode:entry.mode})});
    const v=await res.json().catch(()=>({}));
    if(!res.ok||!v.token)throw Error(v.error||'เซิร์ฟเวอร์ไม่พร้อม กรุณาลองใหม่');
    const exam=entry.exam,proceed=onReady;
    save(exam,{token:v.token,first_name:v.first_name,last_name:v.last_name,started:Date.now()});
    id('studentNameForm').reset();d.close();entry=null;onReady=null;
    proceed();
   }catch(err){error.textContent='ยังไม่สามารถเริ่มข้อสอบได้: '+(err.message||'กรุณาตรวจสอบอินเทอร์เน็ต');error.hidden=false}
   finally{busy=false;btn.disabled=false;btn.textContent='ลงชื่อและเริ่มทำข้อสอบ →'}
  });
  return d;
 }
 function enter(exam,mode,resume,proceed){
  if(!EXAMS.has(exam)||typeof proceed!=='function')return;
  if(resume&&read(exam)){proceed();return}
  const d=dialog();if(busy)return;
  entry={exam,mode};onReady=proceed;
  id('studentNameExam').textContent=(exam==='onet-practice'?'คลังโจทย์ฝึก O-NET':'ข้อสอบ O-NET ปี '+exam.slice(-4))+' · '+(mode==='mock'?'จำลองสอบจับเวลา':'ฝึกทำข้อสอบ');
  id('studentNameError').hidden=true;
  if(d.open)d.close();
  d.showModal();id('studentFirstName').focus();
 }
 function notice(exam){
  const container=id(exam==='onet-practice'?'onetResult':'results');
  if(!container)return null;
  let n=id('studentExamSaveNotice');
  if(!n){n=document.createElement('section');n.id='studentExamSaveNotice';n.setAttribute('role','status');n.setAttribute('aria-live','polite');container.prepend(n)}
  n.hidden=false;n.replaceChildren();return n;
 }
 async function finish(exam,answers){
  const host=notice(exam),state=read(exam);
  if(!host)return;
  if(!state){host.className='student-submit-notice warning';host.textContent='⚠️ ไม่พบการลงชื่อสำหรับรอบนี้ คะแนนยังไม่ถึงคุณครู กรุณาลงชื่อและเริ่มรอบใหม่';return}
  const payload={token:state.token,answers};
  async function send(){
   host.className='student-submit-notice pending';
   host.textContent='⏳ กำลังตรวจคำตอบและส่งคะแนนให้ครู…';
   try{
    const res=await fetch('/api/exam-submit',{method:'POST',credentials:'omit',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
    const v=await res.json().catch(()=>({}));
    if(!res.ok||!v.ok)throw Error(v.error||'บันทึกคะแนนไม่สำเร็จ');
    host.className='student-submit-notice success';
    host.textContent='✅ บันทึกผลให้ครูแล้ว: '+state.first_name+' '+state.last_name+' · '+v.score+'/'+v.total+' คะแนน ตามเฉลยในระบบ';
    clear(exam);
   }catch(err){
    host.className='student-submit-notice warning';
    const message=document.createElement('span');message.textContent='⚠️ ยังไม่ส่งคะแนนให้ครู: '+(err.message||'เครือข่ายขัดข้อง')+' ';
    const btn=document.createElement('button');btn.className='student-resend';btn.type='button';btn.textContent='ส่งคะแนนอีกครั้ง';
    btn.addEventListener('click',send);host.replaceChildren(message,btn);
   }
  }
  await send();
 }
 window.KruWiStudent=Object.freeze({enter,finish,hasOpen:exam=>!!read(exam)});
})();
