/* KruWi teacher-only analytics. No sample numbers and no public report endpoints. */
(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const labelPages = {'home':'หน้าแรก / บทเรียน','onet-practice':'คลังโจทย์ O-NET','onet-2561':'O-NET ปี 2561','onet-2562':'O-NET ปี 2562','onet-2563':'O-NET ปี 2563','onet-2565':'O-NET ปี 2565','teacher-tools':'เครื่องมือครู','p2-science':'วิทยาศาสตร์ ป.2'};
 const examKeys = ['onet-practice','onet-2561','onet-2562','onet-2563','onet-2565'];
 let signedIn = false, setupMode = false, latest = null;
 let studentRoster=[],rosterReady=false,rosterLimited=false;
 const n = value => Number(value) || 0;
 const integer = value => n(value).toLocaleString('th-TH',{maximumFractionDigits:0});
 const percentText = value => Number.isFinite(Number(value)) ? Number(value).toLocaleString('th-TH',{maximumFractionDigits:1})+'%' : '—';
 const message = (text, kind='') => { $('statusMessage').textContent=text; $('statusMessage').className='status'+(kind?' '+kind:''); $('statusMessage').hidden=false };
 async function request(endpoint, options) {
   let response;
   try { response = await fetch('/api/'+endpoint,{credentials:'same-origin',cache:'no-store',...(options||{})}) }
   catch { throw Object.assign(new Error('ไม่สามารถติดต่อเซิร์ฟเวอร์ Cloudflare ได้'),{status:0}) }
   let body;
   try { body = await response.json() } catch { body = {error:'เซิร์ฟเวอร์ไม่ได้ส่งข้อมูล JSON'} }
   if(!response.ok) throw Object.assign(new Error(body.error || 'เกิดข้อผิดพลาดในการเรียกข้อมูล'),{status:response.status});
   return body;
 }
 const post = (path,payload) => request(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
 function showLogin(firstSetup=false){
   setupMode=firstSetup; signedIn=false;latest=null;
   $('authPanel').hidden=false; $('dashboard').hidden=true; $('logoutBtn').hidden=true;
   $('setupFields').hidden=!setupMode;
   $('setupToken').required=setupMode; $('displayName').required=setupMode;
   $('password').autocomplete=setupMode?'new-password':'current-password';
   $('authTitle').textContent=setupMode?'สร้างบัญชีครูครั้งแรก':'เข้าสู่ระบบสำหรับครู';
   $('authDescription').textContent=setupMode?'ใช้รหัส ADMIN_SETUP_TOKEN ที่ตั้งไว้ใน Cloudflare เพื่อสร้างบัญชีผู้ดูแลเพียงครั้งเดียว':'เข้าสู่ระบบบัญชีครู เพื่ออ่านสถิติจริงของเว็บไซต์';
   $('authSubmit').textContent=setupMode?'สร้างบัญชีครูและเปิดแดชบอร์ด':'เข้าสู่ระบบดูแดชบอร์ด';
   $('authError').hidden=true;
 }
 function showSetup(error){
   $('setupNotice').hidden=false;
   $('dashboard').hidden=true; $('authPanel').hidden=true;
   message('การเก็บสถิติยังไม่พร้อม: '+error,'error');
 }
 async function initialize(){
   message('กำลังตรวจสอบฐานข้อมูลและสิทธิ์การใช้งาน…');
   try{
     const status=await request('status');
     $('setupNotice').hidden=true;
     if(status.setup_required){showLogin(true);message('ฐานข้อมูลพร้อมแล้ว แต่ยังไม่มีบัญชีครู — กรอกข้อมูลสร้างบัญชีครูครั้งแรก');return}
     try{
       const me=await request('me');
       if(me.user?.role!=='teacher'){showLogin();message('บัญชีนี้ไม่ใช่บัญชีครู กรุณาออกจากระบบและใช้บัญชีครู','error');return}
       signedIn=true;await loadDashboard();return;
     }catch(e){
       if(e.status===401){showLogin(false);message('โปรดเข้าสู่ระบบบัญชีครูเพื่อดูรายงาน');return}
       throw e;
     }
   }catch(e){showSetup(e.message)}
 }
 async function login(evt){
   evt.preventDefault();
   const username=$('username').value.trim();
   const password=$('password').value;
   const submit=$('authSubmit');
   const error=$('authError');
   error.hidden=true;submit.disabled=true;
   try {
     if(setupMode){
       await post('setup',{username,password,display_name:$('displayName').value.trim(),setup_token:$('setupToken').value});
       $('setupToken').value='';
     }else{
       await post('login',{username,password});
     }
     const me=await request('me');
     if(me.user?.role!=='teacher')throw new Error('บัญชีนี้ไม่ใช่ครูผู้ดูแล');
     $('password').value='';
     signedIn=true;
     await loadDashboard();
   }catch(e){error.textContent=e.message;error.hidden=false;message('ยังไม่สามารถเปิดแดชบอร์ด: '+e.message,'error')}
   finally{submit.disabled=false}
 }

 // Private student roster; self-declared names are not verified school accounts.
 function studentName(r){return [r.first_name,r.last_name].filter(Boolean).join(' ')}
 function studentGroupKey(r){
   return [r.exam_key,r.grade||'',r.room||'',(r.first_name||'').trim().toLocaleLowerCase('th-TH'),(r.last_name||'').trim().toLocaleLowerCase('th-TH')].join('|');
 }
 function studentTime(t){
   if(!Number.isFinite(Number(t))||Number(t)<=0)return '—';
   return new Date(Number(t)*1000).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'});
 }
 function rosterItems(){
   const exam=$('studentExamFilter').value;
   const status=$('studentStatusFilter').value;
   const textSearch=$('studentNameSearch').value.trim().toLocaleLowerCase('th-TH');
   let rows=studentRoster.filter(r=>(exam==='all'||r.exam_key===exam)&&(!textSearch||[studentName(r),r.grade,r.room].join(' ').toLocaleLowerCase('th-TH').includes(textSearch)));
   const grouped=new Map();
   for(const r of rows){
     const k=studentGroupKey(r),old=grouped.get(k);
     if(!old||(old.status==='started'&&r.status==='submitted'))grouped.set(k,r);
   }
   const counts=[...grouped.values()];
   $('studentsSubmittedCount').textContent=integer(counts.filter(r=>r.status==='submitted').length);
   $('studentsPendingCount').textContent=integer(counts.filter(r=>r.status!=='submitted').length);
   $('studentsAttemptCount').textContent=integer(rows.length);
   if($('studentAttemptFilter').value==='latest')rows=counts;
   if(status!=='all')rows=rows.filter(r=>r.status===status);
   return rows;
 }
 function showStudentRoster(){
   if(!rosterReady)return;
   const rows=rosterItems(),body=$('studentResultRows');body.replaceChildren();
   if(!rows.length){
     const tr=create('tr'),td=create('td','','ยังไม่พบรายชื่อนักเรียนตามตัวกรอง');td.colSpan=9;tr.append(td);body.append(tr);return;
   }
   for(const r of rows){
     const tr=create('tr'),name=create('td','',studentName(r)),room=create('td','',r.grade?(r.grade+(r.room?'/'+r.room:'')):'—');
     const exam=create('td','',labelPages[r.exam_key]||r.exam_key);
     const mode=create('td','',r.mode==='mock'?'จับเวลา':'ฝึก');
     const status=create('td'),tag=create('span','submission-status '+r.status,r.status==='submitted'?'✅ ส่งแล้ว':'⌛ ยังไม่ส่ง');
     status.append(tag);
     const score=create('td',r.status==='submitted'?'student-score':'',r.status==='submitted'?integer(r.score)+' / '+integer(r.max_score):'—');
     const percentage=create('td','',r.status==='submitted'&&Number(r.max_score)>0?percentText(100*n(r.score)/n(r.max_score)):'—');
     const time=create('td','',studentTime(r.submitted_at||r.started_at));
     const manage=create('td'),button=create('button','student-delete','ลบ');
     button.type='button';button.dataset.removeId=String(r.id);button.setAttribute('aria-label','ลบข้อมูลการสอบของ '+studentName(r));
     manage.append(button);tr.append(name,room,exam,mode,status,score,percentage,time,manage);body.append(tr);
   }
 }
 async function loadStudentRoster(){
   if(!signedIn)return;
   $('studentRosterStatus').textContent='กำลังโหลดรายชื่อและคะแนนนักเรียน…';
   const days=$('studentPeriodFilter').value;
   try{
     const data=await request('exam-student-results?days='+encodeURIComponent(days));
     studentRoster=Array.isArray(data.rows)?data.rows:[];rosterReady=true;rosterLimited=!!data.limited;
     $('studentRosterStatus').textContent='แสดง '+integer(studentRoster.length)+' รายการจากฐานข้อมูล'+(rosterLimited?' (มีมากกว่า 2,000 รายการ แสดงเฉพาะล่าสุด)': ' · อัปเดตเมื่อกดรีเฟรชหรือทุก 60 วินาที');
     showStudentRoster();
   }catch(e){
     studentRoster=[];rosterReady=false;
     $('studentRosterStatus').textContent='ยังโหลดรายชื่อนักเรียนไม่ได้: '+e.message+' · ตรวจสอบว่าได้รัน migrations/0004_student_exam_submissions.sql ใน Cloudflare D1 แล้ว';
     const body=$('studentResultRows');body.replaceChildren();
     const tr=create('tr'),td=create('td','','ยังไม่ได้เชื่อมตารางผลสอบนักเรียน');td.colSpan=9;tr.append(td);body.append(tr);
   }
 }
 async function deleteStudentRow(id){
   const row=studentRoster.find(r=>r.id===id);
   if(!row||!window.confirm('ลบข้อมูลการส่งข้อสอบของ '+studentName(row)+' ชุด '+(labelPages[row.exam_key]||row.exam_key)+' ใช่หรือไม่? การลบย้อนกลับไม่ได้'))return;
   try{
     await post('exam-delete-result',{id,confirm:true});
     await loadStudentRoster();
   }catch(e){window.alert('ไม่สามารถลบรายการนี้ได้: '+e.message)}
 }
 function exportStudentRoster(){
   if(!rosterReady||!studentRoster.length){window.alert('ยังไม่มีข้อมูลรายชื่อสำหรับดาวน์โหลด');return}
   const rows=rosterItems(),headers=['ชื่อ','นามสกุล','ชั้น','ห้อง','ชุดข้อสอบ','โหมด','สถานะ','คะแนน','คะแนนเต็ม','เปอร์เซ็นต์','เริ่มสอบ (เวลาไทย)','ส่งข้อสอบ (เวลาไทย)'];
   const values=[headers,...rows.map(r=>[
     r.first_name,r.last_name,r.grade||'',r.room||'',labelPages[r.exam_key]||r.exam_key,
     r.mode==='mock'?'จับเวลา':'ฝึก',r.status==='submitted'?'ส่งแล้ว':'ยังไม่ส่ง',
     r.score??'',r.max_score??'',r.status==='submitted'&&n(r.max_score)>0?Math.round(100*n(r.score)/n(r.max_score)):'',
     studentTime(r.started_at),studentTime(r.submitted_at)
   ])];
   const body='\uFEFF'+values.map(row=>row.map(csvEscape).join(',')).join('\r\n');
   const url=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'}));
   const link=create('a');link.href=url;link.download='kruwi-onet-students-'+new Date().toISOString().slice(0,10)+'.csv';
   document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 function renderOnline(data){
   const count=Number(data.online_exam_tabs);
   $('onlineExamTabs').textContent=Number.isFinite(count)?integer(count):'—';
   const stamped=Number(data.online_as_of);
   const fmt=Number.isFinite(stamped)&&stamped>0?new Date(stamped*1000).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Asia/Bangkok'}):'—';
   $('onlineUpdated').textContent='· ล่าสุด '+fmt+' น.';
 }
 async function refreshOnline(){
   if(!signedIn||document.hidden||!latest)return;
   try {
     const data=await request('online-now');
     latest.online_exam_tabs=data.online_exam_tabs;
     latest.online_by_exam=data.online_by_exam;
     latest.online_as_of=data.online_as_of;
     renderOnline(latest);
     exams(latest);
   }catch(e){
     $('onlineUpdated').textContent='· ไม่สามารถดึงยอดล่าสุดได้ กรุณากดรีเฟรช';
     if(e.status===401||e.status===403){showLogin();message('กรุณาเข้าสู่ระบบบัญชีครูอีกครั้ง','error')}
   }
 }
 function setMetrics(data){
   const daily=(data.daily||[]), exams=(data.exams||[]);
   const views=daily.reduce((a,x)=>a+n(x.views),0);
   const starts=exams.reduce((a,x)=>a+n(x.starts),0);
   const finishes=exams.reduce((a,x)=>a+n(x.finishes),0);
   const scoreSum=exams.reduce((a,x)=>a+n(x.score_sum),0);
   const scoreCount=exams.reduce((a,x)=>a+n(x.score_count),0);
   $('metricViews').textContent=integer(views);
   $('metricLessons').textContent=integer(data.lessons);
   $('metricStarts').textContent=integer(starts);
   $('metricFinishes').textContent=integer(finishes);
   $('metricAverage').textContent=scoreCount?percentText(scoreSum/scoreCount):'—';
   $('metricStudents').textContent=integer(data.registered_students);
   const from=new Date(data.from_day+'T00:00:00+07:00');
   const to=new Date(data.to_day+'T00:00:00+07:00');
   const fmt=v=>v.toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Bangkok'});
   $('periodCaption').textContent=fmt(from)+' – '+fmt(to)+' · บันทึกยอดรวมตามเวลาไทย';
 }
 function create(tag,cls,content){
   const el=document.createElement(tag);
   if(cls)el.className=cls;
   if(content!==undefined)el.textContent=String(content);
   return el;
 }
 function chart(data){
   const root=$('dailyChart');root.replaceChildren();
   const counts=new Map((data.daily||[]).map(x=>[x.day,n(x.views)]));
   const days=n(data.period_days);
   const start=new Date(data.from_day+'T00:00:00+07:00');
   const values=[];
   for(let i=0;i<days;i++){
     const current=new Date(start.getTime()+i*86400000);
     const iso=new Date(current.getTime()+7*3600000).toISOString().slice(0,10);
     values.push({iso,value:counts.get(iso)||0});
   }
   const max=Math.max(1,...values.map(x=>x.value));
   const hasData=values.some(x=>x.value>0);
   root.hidden=!hasData;$('dailyEmpty').hidden=hasData;
   if(!hasData)return;
   const tickStep=days<=7?1:days<=30?5:15;
   values.forEach((x,i)=>{
     const col=create('div','chart-day');
     const b=create('span','bar');
     b.style.setProperty('--height',String(x.value/max*100)+'%');
     col.append(b);
     col.title=x.iso+' · '+integer(x.value)+' ครั้ง';
     col.setAttribute('aria-label',col.title);
     if(i%tickStep===0||i===values.length-1){
       const l=create('span','tick',String(Number(x.iso.slice(8,10)))+'/'+String(Number(x.iso.slice(5,7))));
       col.append(l);
     }
     root.append(col);
   });
 }
 function pages(data){
   const root=$('pageRanking');root.replaceChildren();
   const list=(data.pages||[]).filter(x=>n(x.views)>0).slice(0,7);
   $('pagesEmpty').hidden=list.length>0;
   if(!list.length)return;
   const max=Math.max(...list.map(x=>n(x.views)),1);
   list.forEach(item=>{
     const row=create('div','rank-row');
     const meta=create('div','rank-meta');
     meta.append(create('strong','',labelPages[item.page]||item.page),create('span','',integer(item.views)+' ครั้ง'));
     const track=create('div','rank-track'),bar=create('div','rank-fill');
     bar.style.setProperty('--width',String(n(item.views)/max*100)+'%');
     track.append(bar);row.append(meta,track);root.append(row);
   });
 }
 function fillTable(target,rows,cols){
   const body=$(target);body.replaceChildren();
   if(!rows.length){const tr=create('tr');const td=create('td','', 'ยังไม่มีข้อมูลสำหรับช่วงเวลานี้');td.colSpan=cols;tr.append(td);body.append(tr);return}
   for(const values of rows){
     const tr=create('tr');values.forEach((value,i)=>{
       const td=create('td');td.append(create(i===0?'strong':'span','',value));tr.append(td);
     });body.append(tr);
   }
 }
 function exams(data){
   const m=new Map((data.exams||[]).map(x=>[x.page,x]));
   const online=new Map((data.online_by_exam||[]).map(x=>[x.page,n(x.active)]));
   fillTable('examTable',examKeys.map(page=>{
     const item=m.get(page)||{};
     const starts=n(item.starts),finished=n(item.finishes),scores=n(item.score_count);
     return [labelPages[page],integer(online.get(page)||0),integer(starts),integer(finished),starts?percentText(100*finished/starts):'—',scores?percentText(n(item.score_sum)/scores):'—'];
   }),6);
 }
 function classes(data){
   const grade=$('gradeSelect').value;
   const rows=(data.classes||[]).filter(x=>grade==='all'||x.grade===grade).map(x=>[
    x.grade+'/'+x.room,x.academic_year,integer(x.registered_students),integer(x.active_students),
    integer(x.score_records),x.avg_practice_percent===null?'—':percentText(x.avg_practice_percent)
   ]);
   fillTable('classTable',rows,6);
 }
 function render(data){
   latest=data;
   setMetrics(data);renderOnline(data);chart(data);pages(data);exams(data);classes(data);
   if(rosterReady)showStudentRoster();
   $('authPanel').hidden=true;$('setupNotice').hidden=true;$('dashboard').hidden=false;$('logoutBtn').hidden=false;
   message('เชื่อมต่อฐานข้อมูลแล้ว · แสดงข้อมูลที่บันทึกจริงตั้งแต่เปิดระบบ','ok');
 }
 async function loadDashboard(){
   if(!signedIn)return;
   const days=$('daysSelect').value;
   message('กำลังโหลดรายงาน '+days+' วัน…');
   try {const report=await request('analytics-report?days='+encodeURIComponent(days));render(report);await loadStudentRoster()}
   catch(e) {
     if(e.status===401||e.status===403){showLogin();message('กรุณาเข้าสู่ระบบบัญชีครูอีกครั้ง','error')}
     else showSetup(e.message+' · ตรวจสอบการสร้างตาราง 0002_usage_analytics.sql และ 0003_exam_presence.sql');
   }
 }
 async function logout(){
   try{await post('logout',{})}catch{}
   signedIn=false;studentRoster=[];rosterReady=false;
   showLogin(false);message('ออกจากระบบแล้ว');
 }
 const csvEscape=value=>{
   let s=String(value??'');
   if(/^[=+@\-]/.test(s))s="'"+s;
   return '"'+s.replace(/"/g,'""')+'"';
 };
 function exportCSV(){
   if(!latest)return;
   const sections=[
     [['รายวัน','วันที่','การเข้าชม','เริ่มทำ','ส่งข้อสอบ'],...(latest.daily||[]).map(d=>['ข้อมูล',d.day,d.views,d.starts,d.finishes])],
     [['ชุดข้อสอบ','ปี','เริ่มทำ','ส่งข้อสอบ','คะแนนรวมร้อยละ','จำนวนคะแนน'],...(latest.exams||[]).map(e=>['ชุดปี',e.page,e.starts,e.finishes,e.score_sum,e.score_count])],
     [['ชั้นเรียน','ชั้น/ห้อง','ปีการศึกษา','นักเรียนทั้งหมด','นักเรียนมีคะแนน','รายการคะแนน','คะแนนฝึกเฉลี่ย'],...(latest.classes||[]).map(c=>['ชั้นเรียน',c.grade+'/'+c.room,c.academic_year,c.registered_students,c.active_students,c.score_records,c.avg_practice_percent])]
   ];
   const content='\uFEFF'+sections.map(block=>block.map(row=>row.map(csvEscape).join(',')).join('\r\n')).join('\r\n\r\n');
   const blob=new Blob([content],{type:'text/csv;charset=utf-8;'});
   const url=URL.createObjectURL(blob),link=create('a');
   link.href=url;link.download='kruwi-usage-'+latest.from_day+'-'+latest.to_day+'.csv';
   document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 $('studentPeriodFilter').addEventListener('change',loadStudentRoster);
 ['studentNameSearch','studentExamFilter','studentStatusFilter','studentAttemptFilter'].forEach(id=>$(id).addEventListener('input',showStudentRoster));
 $('studentResultRows').addEventListener('click',event=>{const b=event.target.closest('[data-remove-id]');if(b)deleteStudentRow(Number(b.dataset.removeId))});
 $('studentExportBtn').addEventListener('click',exportStudentRoster);
 setInterval(()=>{if(signedIn&&!document.hidden)loadStudentRoster()},60000);
 $('authForm').addEventListener('submit',login);
 $('daysSelect').addEventListener('change',loadDashboard);
 $('gradeSelect').addEventListener('change',()=>{if(latest)classes(latest)});
 $('refreshBtn').addEventListener('click',loadDashboard);
 $('exportBtn').addEventListener('click',exportCSV);
 $('logoutBtn').addEventListener('click',logout);
 setInterval(refreshOnline,30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshOnline()});
 initialize();
})();
