/* KruWi Science for Grade 2: child-friendly local learning experience.
 * No child names, scores or answers transmitted to the server.
 * Learning progress is saved only in this browser via localStorage.
 */
(() => {
  'use strict';
  const lessons=Array.isArray(window.KRUWI_P2_LESSONS)?window.KRUWI_P2_LESSONS:[];
  const KEY='kruwi-grade2-progress-v1';
  const $=id=>document.getElementById(id);
  const text=(tag,value,cls)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(value!==undefined)node.textContent=String(value);
    return node;
  };
  let progress={};
  try{
    const p=JSON.parse(localStorage.getItem(KEY)||'{}');
    if(p&&typeof p==='object'&&!Array.isArray(p))progress=p;
  }catch{}
  let current=null,quiz=null;
  const views=['homeView','lessonView','quizView','resultView'];
  const colors=['ก','ข','ค'];
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(progress))}catch{}
  }
  function show(which){
    views.forEach(id=>$(id).hidden=id!==which);
    if(window.speechSynthesis)window.speechSynthesis.cancel();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function stars(score){
    return score===5?3:score>=4?2:score>=0?1:0;
  }
  function record(id){
    const item=progress[id];
    return item&&Number.isInteger(item.best)&&item.best>=0&&item.best<=5?item:null;
  }
  function summary(){
    const completed=lessons.filter(l=>record(l.id)).length;
    const sum=lessons.reduce((total,l)=>total+(record(l.id)?stars(record(l.id).best):0),0);
    $('progressCount').textContent=completed+' / '+lessons.length;
    $('starCount').textContent=String(sum);
    $('overallProgress').style.width=String(lessons.length?100*completed/lessons.length:0)+'%';
    $('progressEncouragement').textContent=completed===0?'เริ่มบทแรกกันเลย!':completed===lessons.length?'ครบทุกบทแล้ว! เก่งมาก 🎉':'ฝึกมาแล้ว '+completed+' บท เยี่ยมมาก!';
  }
  function renderCards(){
    const grid=$('lessonCards');grid.replaceChildren();
    lessons.forEach((lesson,index)=>{
      const done=record(lesson.id);
      const btn=text('button',undefined,'lesson-card '+lesson.color);
      btn.type='button';btn.setAttribute('aria-label','เปิดบทเรียนที่ '+(index+1)+' '+lesson.title);
      const top=text('div',undefined,'card-top');
      top.append(text('span',lesson.emoji,'lesson-icon'),text('span','บทที่ '+(index+1),'number'));
      btn.append(top,text('h3',lesson.title),text('p',lesson.tag+' · '+lesson.mins+' นาที'));
      const foot=text('div',undefined,'card-bottom');
      foot.append(text('span',done?'⭐'.repeat(stars(done.best))+'☆'.repeat(3-stars(done.best)):'☆☆☆','card-stars'),
                  text('span',done?'ฝึกอีกครั้ง ↗':'เริ่มเรียน →','card-action'));
      btn.append(foot);
      btn.addEventListener('click',()=>openLesson(lesson.id));
      grid.append(btn);
    });
    summary();
  }
  function openLesson(id){
    const lesson=lessons.find(x=>x.id===id);
    if(!lesson)return;
    current=lesson;
    $('lessonEmoji').textContent=lesson.emoji;
    $('lessonLabel').textContent='บทเรียน '+(lessons.indexOf(lesson)+1)+' · '+lesson.tag;
    $('lessonTitle').textContent=lesson.title;
    $('lessonIntro').textContent=lesson.intro;
    const factbox=$('lessonFacts');factbox.replaceChildren();
    lesson.facts.forEach((fact,i)=>{
      const row=text('div',undefined,'fact');
      row.append(text('span',String(i+1),'fact-index'),text('p',fact));
      factbox.append(row);
    });
    $('lessonExample').textContent=lesson.example;
    $('activityTitle').textContent='🧪 '+lesson.activity.title;
    $('activityMaterials').textContent='อุปกรณ์: '+lesson.activity.materials;
    $('activitySafety').textContent='🛟 ความปลอดภัย: '+lesson.activity.safety;
    const steps=$('activitySteps');steps.replaceChildren();
    lesson.activity.steps.forEach(step=>steps.append(text('li',step)));
    window.KruWiUsage?.track('lesson_open');
    show('lessonView');
  }
  function speak(message){
    if(!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)){
      alert('เบราว์เซอร์เครื่องนี้ยังไม่รองรับการอ่านออกเสียงภาษาไทย');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(message);
    utterance.lang='th-TH';utterance.rate=0.85;utterance.pitch=1.05;
    try{window.speechSynthesis.speak(utterance)}catch{}
  }
  function startQuiz(){
    if(!current)return;
    quiz={index:0,answered:false,answers:Array(current.quiz.length).fill(null),correct:0};
    show('quizView');renderQuestion();
  }
  function renderQuestion(){
    if(!quiz||!current)return;
    const item=current.quiz[quiz.index];
    const qtotal=current.quiz.length;
    quiz.answered=false;
    $('quizLessonLabel').textContent=current.emoji+' '+current.title;
    $('quizCounter').textContent='ข้อ '+(quiz.index+1)+' / '+qtotal;
    $('quizQuestion').textContent=item[0];
    $('quizProgress').style.width=String(quiz.index/qtotal*100)+'%';
    $('correctCount').textContent=String(quiz.correct);
    $('quizHint').textContent='เลือกคำตอบที่คิดว่าถูกได้เลย 😊';
    $('feedbackPanel').hidden=true;$('feedbackPanel').className='feedback';
    $('nextQuestionBtn').hidden=true;
    const choices=$('quizChoices');choices.replaceChildren();
    item[1].forEach((choice,i)=>{
      const button=text('button',undefined,'choice');
      button.type='button';button.dataset.answer=String(i);
      button.append(text('span',colors[i],'letter'),text('span',choice));
      button.addEventListener('click',()=>checkAnswer(i));
      choices.append(button);
    });
  }
  function checkAnswer(selected){
    if(!quiz||quiz.answered)return;
    quiz.answered=true;
    const question=current.quiz[quiz.index];
    const correct=selected===question[2];
    quiz.answers[quiz.index]=selected;
    if(correct)quiz.correct++;
    $('correctCount').textContent=String(quiz.correct);
    for(const button of $('quizChoices').children){
      const index=Number(button.dataset.answer);
      button.disabled=true;
      if(index===question[2])button.classList.add('correct');
      else if(index===selected)button.classList.add('wrong');
    }
    $('feedbackPanel').hidden=false;
    $('feedbackPanel').className='feedback'+(correct?'':' bad');
    $('feedbackTitle').textContent=correct?'✅ ถูกต้อง! เยี่ยมมาก 🌟':'💡 ไม่เป็นไร เรียนรู้ไปด้วยกัน!';
    $('feedbackText').textContent='เฉลย: '+colors[question[2]]+'. '+question[1][question[2]]+' — '+question[3];
    $('quizHint').textContent=correct?'ได้คะแนนข้อนี้แล้ว!':'ลองจำคำอธิบายไว้ใช้ตอบครั้งหน้า';
    $('quizProgress').style.width=String((quiz.index+1)/current.quiz.length*100)+'%';
    $('nextQuestionBtn').textContent=quiz.index===current.quiz.length-1?'ดูดาวและคะแนน 🎉':'ข้อต่อไป →';
    $('nextQuestionBtn').hidden=false;
    $('nextQuestionBtn').focus();
  }
  function nextQuestion(){
    if(!quiz||!quiz.answered)return;
    if(quiz.index>=current.quiz.length-1){finishQuiz();return}
    quiz.index++;renderQuestion();
  }
  function finishQuiz(){
    if(!quiz||!current)return;
    const final={...quiz,answers:[...quiz.answers]},lesson=current;
    const past=record(current.id);
    progress[current.id]={
      best:past?Math.max(past.best,final.correct):final.correct,
      attempts:(past?.attempts||0)+1,
      last:final.correct,
      updatedAt:Date.now()
    };
    save();
    const earned=stars(final.correct);
    $('resultTitle').textContent=final.correct===5?'สุดยอด! ตอบถูกทุกข้อ 🎉':final.correct>=3?'เก่งมากเลย!':'ทำได้ดีที่ลองฝึก!';
    $('resultStars').textContent='⭐'.repeat(earned)+'☆'.repeat(3-earned);
    $('resultScore').textContent=final.correct+' / '+current.quiz.length;
    $('resultMessage').textContent=final.correct===5?'ครบ 5 ข้อแล้ว ลองเรียนบทต่อไปกันนะ!':final.correct>=3?'เกือบเต็มแล้ว อ่านเหตุผลอีกครั้งก่อนเรียนบทใหม่':'อ่านเฉลยไปทีละข้อ แล้วลองอีกครั้งได้เสมอ';
    const list=$('reviewAnswers');list.replaceChildren();
    current.quiz.forEach((q,i)=>{
      const gotIt=final.answers[i]===q[2],row=text('div',undefined,'review-item');
      row.append(text('strong',(gotIt?'✅ ':'💡 ')+(i+1)+'. '+q[0]));
      row.append(text('p','ตอบ: '+q[1][final.answers[i]]+(gotIt?' (ถูกต้อง)':' | เฉลย: '+q[1][q[2]]),gotIt?'is-right':'is-wrong'));
      row.append(text('p',q[3]));
      list.append(row);
    });
    const last=lessons.indexOf(current)>=lessons.length-1;
    $('resultNextBtn').textContent=last?'🏠 กลับหน้าบทเรียน':'ไปบทถัดไป →';
    quiz=null;
    renderCards();show('resultView');
  }
  function nextLesson(){
    if(!current)return openHome();
    const idx=lessons.indexOf(current);
    if(idx<0||idx===lessons.length-1)openHome();
    else openLesson(lessons[idx+1].id);
  }
  function openHome(){
    quiz=null;renderCards();show('homeView');
  }
  $('lessonBack').addEventListener('click',openHome);
  $('quitQuizBtn').addEventListener('click',()=>{quiz=null;if(current)openLesson(current.id);else openHome()});
  $('startQuizBtn').addEventListener('click',startQuiz);
  $('readLessonBtn').addEventListener('click',()=>{if(current)speak(current.title+'. '+current.intro+'. '+current.facts.join('. ')+'. ตัวอย่าง '+current.example)});
  $('speakQuestionBtn').addEventListener('click',()=>{if(quiz&&current){const q=current.quiz[quiz.index];speak(q[0]+'. '+q[1].map((x,i)=>colors[i]+'. '+x).join('. '))}});
  $('nextQuestionBtn').addEventListener('click',nextQuestion);
  $('retryQuizBtn').addEventListener('click',startQuiz);
  $('resultHomeBtn').addEventListener('click',openHome);
  $('resultNextBtn').addEventListener('click',nextLesson);
  if(lessons.length){
    renderCards();
    const direct=new URLSearchParams(location.search).get('lesson');
    if(direct&&lessons.some(l=>l.id===direct))openLesson(direct);
  }else{
    $('lessonCards').textContent='ไม่พบข้อมูลบทเรียน กรุณารีโหลดเว็บไซต์';
  }
})();
