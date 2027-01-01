// مواعيدي — حالة كل حصة بتاريخها: تمت، أُلغيت، تأجلت…
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function baseSessionRecord(...args){return window.MawaeidiSessionState.baseSessionRecord(...args)}
function replacementSessionRecord(...args){return window.MawaeidiSessionState.replacementSessionRecord(...args)}
function occurrenceHasEnded(...args){return window.MawaeidiScheduleTime.occurrenceHasEnded(...args)}
function occurrenceHasStarted(...args){return window.MawaeidiScheduleTime.occurrenceHasStarted(...args)}
function occurrenceRawStatus(...args){return window.MawaeidiSessionState.occurrenceRawStatus(...args)}
function occurrenceStatus(...args){return window.MawaeidiSessionState.occurrenceStatus(...args)}
function sessionStatusInfo(...args){return window.MawaeidiSessionState.sessionStatusInfo(...args)}
function occurrenceIsInactive(...args){return window.MawaeidiSessionState.occurrenceIsInactive(...args)}
function datedOccurrencesForDate(date,list=lessons){return window.MawaeidiSessionState.datedOccurrencesForDate(date,list)}
function currentWeekOccurrences(list=filtered(),anchor=selectedWeekAnchor()){
  return days.flatMap(day=>datedOccurrencesForDate(weekDateForDay(day,anchor),list));
}
function sessionStatusButtonMarkup(occurrence){
  const info=sessionStatusInfo(occurrenceStatus(occurrence));
  const prefix=occurrence.kind==="replacement"?"بديل · ":"";
  const note=textValue(occurrence.record?.note).trim(),noteHint=note?` — ملاحظة: ${note}`:"";
  return `<button type="button" class="session-status-chip ${info.className}${note?" has-note":""}" title="${esc(info.full+noteHint)}" aria-label="تغيير حالة حصة ${esc(occurrence.lesson.name||"بدون اسم")}: ${esc(info.full+noteHint)}" onclick="event.stopPropagation();openSessionStatus('${occurrence.lesson.id}','${occurrence.date}','${occurrence.time}','${occurrence.kind}','${occurrence.recordId||""}')">${prefix}${esc(info.short)}${note?'<span class="session-note-mark" aria-hidden="true">✎</span>':""}</button>`;
}
function slotDetailsAt(lesson,date,time){
  const day=dayNameForDateKey(date);
  const slot=(lesson.schedules||[]).concat(lesson.pastSchedules||[]).find(s=>s.day===day&&s.time===time&&(!s.from||s.from<=date)&&(!s.until||date<s.until));
  return detailsForSlot(lesson,slot||lesson.singleSession);
}
function findSessionOccurrence(lessonId,date,time,kind="base",recordId=""){
  const lesson=lessons.find(item=>item.id===lessonId);
  if(!lesson||!validDateKey(date)||!TIME_RE.test(time))return null;
  if(kind==="replacement"){
    const record=replacementSessionRecord(lesson,recordId);
    return record?{lesson,date:record.date,day:dayNameForDateKey(record.date),time:record.time,kind:"replacement",record,recordId:record.id,sourceDate:record.sourceDate,sourceTime:record.sourceTime,...slotDetailsAt(lesson,record.sourceDate,record.sourceTime)}:null;
  }
  const single=lesson.singleSession;
  if(single&&(single.date!==date||single.time!==time))return null;
  const record=baseSessionRecord(lesson,date,time);
  return {lesson,date,day:dayNameForDateKey(date),time,kind:"base",record,recordId:record?.id||"",...slotDetailsAt(lesson,date,time)};
}
function sessionStatusOption(value,title,detail,selected){
  return `<label class="session-status-option"><input type="radio" name="sessionStatusChoice" value="${value}" ${selected===value?"checked":""} onchange="toggleSessionRescheduleFields()"><span><b>${title}</b><small>${detail}</small></span></label>`;
}
function openSessionStatus(lessonId,date,time,kind="base",recordId="",choice=""){
  const occurrence=findSessionOccurrence(lessonId,date,time,kind,recordId);if(!occurrence)return;
  const raw=occurrenceRawStatus(occurrence),selected=choice||(raw==="default"?"automatic":raw);
  let replacement=null;
  if(kind==="base"&&raw==="rescheduled")replacement=replacementSessionRecord(occurrence.lesson,occurrence.record?.replacementId);
  const suggestedDate=replacement?.date||occurrence.date,suggestedTime=replacement?.time||occurrence.time;
  activeSessionContext={lessonId,date:occurrence.date,time:occurrence.time,kind,recordId:occurrence.recordId||""};
  const info=sessionStatusInfo(occurrenceStatus(occurrence));
  const moveDetails=replacement?`<br>الموعد البديل: ${esc(formatSessionDate(replacement.date))} · ${esc(fmt(replacement.time))}`:kind==="replacement"?`<br>بديل عن: ${esc(formatSessionDate(occurrence.sourceDate))} · ${esc(fmt(occurrence.sourceTime))}`:"";
  const content=`<div class="session-status-form">
    <div class="session-status-current"><strong>${esc(occurrence.lesson.name||"بدون اسم")}</strong>${esc(formatSessionDate(occurrence.date))} · ${esc(fmt(occurrence.time))}<br>الحالة الحالية: ${esc(info.full)}${moveDetails}</div>
    <div class="session-status-options">
      ${sessionStatusOption("automatic","تلقائي حسب الموعد","قبل الموعد: قادمة، وبعد انتهائه: تمت.",selected)}
      ${sessionStatusOption("completed","تمت","تم عقد الحصة.",selected)}
      ${sessionStatusOption("cancelled_unpaid","إلغاء عادي","لم تُعقد الحصة ولا تُحتسب.",selected)}
      ${sessionStatusOption("cancelled_counted","إلغاء متأخر","أُلغيت الحصة بعد الموعد المتفق عليه.",selected)}
      ${sessionStatusOption("free","حصة مجانية","لتسجيل حصة مجانية.",selected)}
      ${sessionStatusOption("rescheduled",kind==="replacement"?"تأجيل الموعد البديل":"تأجيل الحصة","ينقل هذه الحصة وحدها إلى تاريخ ووقت جديدين.",selected)}
    </div>
    <div class="session-reschedule-fields${selected==="rescheduled"?" show":""}" id="sessionRescheduleFields">
      <div class="field"><label for="sessionNewDate">التاريخ الجديد</label><input id="sessionNewDate" type="date" value="${suggestedDate}"></div>
      <div class="field"><label for="sessionNewTime">الوقت الجديد</label><input id="sessionNewTime" type="time" value="${suggestedTime}"></div>
    </div>
    <div class="field session-note-field">
      <label for="sessionNote">ملاحظة الحصة <small>اختيارية</small></label>
      <textarea id="sessionNote" maxlength="${MAX_SESSION_NOTE_LENGTH}" rows="3" placeholder="مثلاً: راجعنا الوحدة الثالثة، أو سبب الغياب…">${esc(occurrence.record?.note||"")}</textarea>
      <small>تخص هذه الحصة فقط وتظهر على أجهزتك الأخرى.</small>
    </div>
    <div class="session-status-note">التغيير يخص هذه الحصة بتاريخها فقط، وسيظهر في سجل التعديلات وعلى أجهزتك الأخرى.</div>
    <div class="session-status-actions"><button type="button" class="save" onclick="saveSessionStatus(this)">حفظ الحالة</button><button type="button" class="cancel" onclick="closeToolDialog()">إغلاق</button></div>
  </div>`;
  openToolDialog("حالة الحصة","تعديل سريع لا يغيّر موعدك الأسبوعي الأساسي.",content);
  activeSessionContext={lessonId,date:occurrence.date,time:occurrence.time,kind,recordId:occurrence.recordId||""};
  if(lessonRecaps?.eligible(occurrence)){
    const recap=document.createElement("button");
    recap.type="button";recap.className="rc-link";recap.textContent="وقفنا فين؟";
    recap.onclick=()=>lessonRecaps.open(occurrence,recap);
    document.querySelector(".session-status-form .session-note-field")?.before(recap);
  }
}
function toggleSessionRescheduleFields(){
  const selected=document.querySelector('input[name="sessionStatusChoice"]:checked')?.value;
  document.getElementById("sessionRescheduleFields")?.classList.toggle("show",selected==="rescheduled");
}
// A complete group roll confirms one lesson, independently of the students'
// individual marks. Never override an explicit cancellation or a free lesson.
// plan: الجدول اللي هيتحفظ مع الكشف جاهز من بره (null = الكشف بس)، و settle بيكمّل تعديل الحصة قبل الحفظ.
async function saveAttendanceRoll(userId,lessonId,session,students,topic,{plan,settle=lesson=>lesson}={}){
  if(!cloudReady||!userId||currentUser?.id!==userId||!scheduleWriteAllowed())return {ok:false,reason:"account"};
  const seq=sessionSequence;
  const o=plan===undefined&&datedOccurrencesForDate(session.date,lessons).find(o=>o.lesson.id===lessonId&&o.time===session.time&&
    (o.sourceDate||o.date)===session.sourceDate&&(o.sourceTime||o.time)===session.sourceTime);
  const complete=students.length>0&&students.every(s=>["present","absent","excused"].includes(s.status));
  const roll={lesson_id:lessonId,source_date:session.sourceDate,source_time:session.sourceTime,
    session_date:session.date,session_time:session.time,topic:String(topic||"").slice(0,2000),students,revision:session.revision+1};
  let next=plan||null;
  if(o&&o.lesson.studentType==="group"&&occurrenceHasStarted(o)&&
    (complete&&occurrenceRawStatus(o)==="default"||!complete&&o.record?.viaRoll)){
    const context={date:o.date,time:o.time,kind:o.kind,recordId:o.recordId};
    const updated=lessonWithSessionStatus(o.lesson,context,complete?"completed":"automatic","","",o.record?.note||"");
    const mark=updated.sessionRecords.find(r=>r.kind===o.kind&&r.date===o.date&&r.time===o.time);
    if(complete&&mark)mark.viaRoll=true;
    next=lessons.map(l=>l.id===lessonId?settle(updated):l);
  }
  saveInFlight=true;
  try{
    const {data,error}=await cloud.rpc("mawaeidi_save_attendance_roll",{p_roll:roll,
      ...(next?{p_lessons:next,p_expected_lessons:lastCloudLessons}:{})});
    if(currentUser?.id!==userId||sessionSequence!==seq)return {ok:false,reason:"account"};
    if(error)throw error;
    if(data?.status!=="saved")return {ok:false,reason:plan&&data?.status==="conflict"?"conflict":"changed"};
    if(next){
      if(!plan)lessons=next;
      lastCloudLessons=cloneBackupValue(next);
      lastCloudUpdatedAt=data.updated_at;
    }
    session.revision=data.revision;session.students=students;session.topic=roll.topic;
    if(next)session.status=complete?"completed":"default";
    return {ok:true};
  }finally{saveInFlight=false}
}
function rescheduleConflict(context,newDate,newTime){
  const lesson=lessons.find(item=>item.id===context.lessonId);if(!lesson)return null;
  const start=mins(newTime),moved=findSessionOccurrence(context.lessonId,context.date,context.time,context.kind,context.recordId),end=start+Number(moved?.duration||lesson.duration||60);
  return [-1,0,1].flatMap(offset=>datedOccurrencesForDate(addDaysToDateKey(newDate,offset),lessons)).find(item=>{
    if(context.kind==="base"&&item.kind==="base"&&item.lesson.id===context.lessonId&&item.date===context.date&&item.time===context.time)return false;
    if(context.kind==="replacement"&&item.kind==="replacement"&&item.lesson.id===context.lessonId&&item.recordId===context.recordId)return false;
    if(occurrenceIsInactive(item))return false;
    const otherStart=mins(item.time)+(item.date<newDate?-1440:item.date>newDate?1440:0),otherEnd=otherStart+Number(item.duration||item.lesson.duration||60);
    return start<otherEnd&&end>otherStart;
  })||null;
}
function lessonWithSessionStatus(...args){return window.MawaeidiSessionState.lessonWithSessionStatus(...args)}
async function saveSessionStatus(button){
  if(!scheduleWriteAllowed())return;
  const context=activeSessionContext,status=document.querySelector('input[name="sessionStatusChoice"]:checked')?.value;
  if(!context||!["automatic","completed","cancelled_unpaid","cancelled_counted","free","rescheduled"].includes(status))return;
  let newDate="",newTime="",note=document.getElementById("sessionNote")?.value||"";
  if(status==="rescheduled"){
    newDate=document.getElementById("sessionNewDate")?.value||"";newTime=document.getElementById("sessionNewTime")?.value||"";
    if(!validDateKey(newDate)||!TIME_RE.test(newTime)){alert("اختر تاريخًا ووقتًا صحيحين.");return}
    if(newDate===context.date&&newTime===context.time){alert("اختر موعدًا مختلفًا عن الموعد الحالي.");return}
    const conflict=rescheduleConflict(context,newDate,newTime);
    if(conflict){alert(`الموعد الجديد يتعارض مع حصة ${conflict.lesson.name||"أخرى"} الساعة ${fmt(conflict.time)}.`);return}
  }
  const index=lessons.findIndex(item=>item.id===context.lessonId);if(index<0)return;
  const previous=lessons;
  try{
    const updated=lessonWithSessionStatus(lessons[index],context,status,newDate,newTime,note);
    lessons=lessons.map((item,itemIndex)=>itemIndex===index?updated:item);
  }catch(error){console.error("تعذّر تحديث حالة الحصة.",error);alert("تعذّر تحديث هذه الحصة. حدّث الصفحة وحاول مرة أخرى.");return}
  if(button)button.disabled=true;
  if(!await persist()){lessons=previous;if(button)button.disabled=false;return}
  closeToolDialog();render();
}
