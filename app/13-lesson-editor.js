// مواعيدي — نموذج الحصة: المواعيد، الطلاب، الإضافة السريعة، النقل، الحفظ والحذف.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function scheduleRowHTML(day="الاثنين",time="18:00",sequence=0,details={}){
  const safeDay=days.includes(day)?day:"الاثنين";
  const safeTime=TIME_RE.test(String(time))?String(time):"18:00";
  const safeSequence=Number.isInteger(Number(sequence))&&Number(sequence)>=0?Number(sequence):0;
  const opts=days.map(d=>`<option ${d===safeDay?"selected":""}>${d}</option>`).join("");
  return `<div class="row" data-schedule-order="${safeSequence}" data-subject="${esc(details.subject||"")}" data-teacher="${esc(details.teacher||"")}">
    <select class="schedule-day" aria-label="يوم الحصة" onchange="updateStudentTimeZoneHint()">${opts}</select>
    <input class="schedule-time" type="time" value="${safeTime}" aria-label="وقت الحصة" required oninput="updateStudentTimeZoneHint()">
    <button type="button" class="small-btn remove" onclick="removeScheduleRow(this)">حذف</button>
  </div>`;
}
function setScheduleRows(schedules,single=null){
  const box=document.getElementById("scheduleRows");box.innerHTML="";
  const add=box.parentElement?.querySelector(".add-time"),hint=box.nextElementSibling;
  if(add)add.hidden=!!single;
  if(hint)hint.hidden=!!single;
  if(single){box.textContent="مرة واحدة · "+single.date+" · "+single.time+" — لتغيير الموعد افتح حالة الحصة.";return}
  (schedules?.length?schedules:[{day:"الاثنين",time:"18:00"}]).forEach((s,index)=>box.insertAdjacentHTML("beforeend",scheduleRowHTML(s.day,s.time,index,s)));
}
function nextScheduleDay(day){
  const index=days.indexOf(day);
  return index<0?"الاثنين":days[(index+1)%days.length];
}
function scheduleRowsInLogicalOrder(box=document.getElementById("scheduleRows")){
  return [...box.querySelectorAll(".row")].map((row,index)=>{
    const stored=Number(row.dataset.scheduleOrder);
    return {row,index,order:Number.isFinite(stored)?stored:index};
  }).sort((a,b)=>a.order-b.order||a.index-b.index).map(item=>item.row);
}
function addScheduleRow(){
  const box=document.getElementById("scheduleRows");
  const rows=scheduleRowsInLogicalOrder(box),previousRow=rows[rows.length-1];
  const previousDay=previousRow?.querySelector(".schedule-day")?.value;
  const nextOrder=rows.reduce((max,row,index)=>{
    const stored=Number(row.dataset.scheduleOrder);
    return Math.max(max,Number.isFinite(stored)?stored:index);
  },-1)+1;
  box.insertAdjacentHTML("beforeend",scheduleRowHTML(nextScheduleDay(previousDay),"18:00",nextOrder));
}
function removeScheduleRow(btn){
  const rows=document.querySelectorAll("#scheduleRows .row");
  if(rows.length<=1){alert("يجب أن يكون للحصة موعد واحد على الأقل.");return}
  btn.closest(".row").remove();
}
function readSchedules(){
  return scheduleRowsInLogicalOrder().map(r=>({
    day:r.querySelector(".schedule-day").value,
    time:r.querySelector(".schedule-time").value,
    ...(r.dataset.subject?{subject:r.dataset.subject}:{}),...(r.dataset.teacher?{teacher:r.dataset.teacher}:{})
  }));
}

function setLessonReminderFields(mode="default",leads=[DEFAULT_NOTIFICATION_LEAD]){
  const safeMode=mode==="off"||mode==="custom"?mode:"default";
  document.getElementById("lessonReminderMode").value=safeMode;
  const selected=new Set(normalizeNotificationLeads(leads,[DEFAULT_NOTIFICATION_LEAD]));
  // مواعيد مخصوصة اتحطت من الشكل الجديد: نعرضها هنا كمان عشان ما تضيعش عند الحفظ
  const box=document.querySelector(".lesson-reminder-lead")?.closest("label")?.parentElement;
  box?.querySelectorAll("[data-custom-lead]").forEach(label=>label.remove());
  for(const lead of selected)if(box&&!box.querySelector(`.lesson-reminder-lead[value="${lead}"]`))
    box.insertAdjacentHTML("beforeend",`<label class="lead-option" data-custom-lead><input class="lesson-reminder-lead" type="checkbox" value="${lead}" onchange="validateLessonReminderChoice(this)"><span>قبل ${notificationLeadText(lead)}</span></label>`);
  document.querySelectorAll(".lesson-reminder-lead").forEach(input=>{input.checked=selected.has(Number(input.value))});
  toggleLessonReminderFields();
}
function toggleLessonReminderFields(){
  const mode=document.getElementById("lessonReminderMode").value;
  const custom=document.getElementById("lessonReminderCustom");
  const hint=document.getElementById("lessonReminderHint");
  custom.classList.toggle("show",mode==="custom");
  if(mode==="off")hint.textContent="لن يُرسل أي تنبيه لهذه الحصة على أجهزتك.";
  else if(mode==="custom")hint.textContent="هذه المواعيد ستتجاوز الإعداد العام لهذه الحصة فقط.";
  else hint.textContent="سيُستخدم موعد التنبيه الافتراضي المحفوظ على كل جهاز.";
}
function validateLessonReminderChoice(changedInput){
  const selected=checkedNotificationLeads(".lesson-reminder-lead");
  if(!selected.length){
    if(changedInput)changedInput.checked=true;
    alert("اختر موعد تنبيه واحدًا على الأقل لهذه الحصة.");
    return false;
  }
  if(selected.length>MAX_NOTIFICATION_LEADS){
    if(changedInput)changedInput.checked=false;
    alert("يمكن اختيار خمسة تنبيهات بحد أقصى للحصة.");
    return false;
  }
  return true;
}

function addGroupStudentField(name="",focus=false){
  const list=document.getElementById("groupStudents");
  const row=document.createElement("div");
  row.className="attendance-roster-row";
  const input=document.createElement("input");
  input.value=name;input.placeholder="اسم الطالب";input.setAttribute("aria-label","اسم الطالب");
  const remove=document.createElement("button");
  remove.type="button";remove.className="attendance-button attendance-remove-student";remove.textContent="إزالة";
  const labelRemove=()=>remove.setAttribute("aria-label",input.value.trim()?"إزالة "+input.value.trim():"إزالة خانة الطالب");
  labelRemove();
  input.addEventListener("input",labelRemove);
  remove.addEventListener("click",()=>{
    const next=row.nextElementSibling||row.previousElementSibling;
    if(!next){input.value="";input.focus();return}
    row.remove();next.querySelector("input").focus();
  });
  row.append(input,remove);list.append(row);
  if(focus)input.focus();
}
function setGroupStudentFields(names){
  const list=document.getElementById("groupStudents");
  list.replaceChildren();
  const students=window.MawaeidiAttendanceModel.studentNames(names);
  (students.length?students:[""]).forEach(name=>addGroupStudentField(name));
}
function readGroupStudentFields(){
  const inputs=document.querySelectorAll("#groupStudents input");
  return window.MawaeidiAttendanceModel.studentNames(Array.from(inputs,input=>input.value));
}
let attendanceConfigRequest=0;
function setGroupAttendanceField(lesson=null){
  const checkbox=document.getElementById("groupAttendanceEnabled");
  const hint=document.getElementById("groupAttendanceHint");
  const request=++attendanceConfigRequest;
  checkbox.checked=false;checkbox.disabled=false;
  checkbox.dataset.initial="false";hint.textContent="";
  if(!lesson||lesson.studentType!=="group"||lesson.type!=="teach"||!currentUser||!cloudReady||!attendanceWorkspace)return;
  checkbox.disabled=true;
  hint.textContent="جارٍ تحميل إعداد الحضور…";
  const userId=currentUser.id;
  attendanceWorkspace.configuration(userId,lesson.id).then(enabled=>{
    if(request!==attendanceConfigRequest||currentUser?.id!==userId)return;
    checkbox.checked=enabled;checkbox.dataset.initial=String(enabled);checkbox.disabled=false;
    hint.textContent="";
  }).catch(()=>{
    if(request!==attendanceConfigRequest||currentUser?.id!==userId)return;
    hint.textContent="تعذّر تحميل إعداد الحضور. أعد فتح الحصة للمحاولة.";
  });
}
function openExistingGroupSchedule(id){
  if(!lessons.some(lesson=>lesson.id===id&&lesson.studentType==="group"))return;
  openEdit(id);
  document.getElementById("drawerTitle").textContent="إضافة موعد للمجموعة";
  document.getElementById("drawerSub").textContent="أضف الموعد الأسبوعي في السطر الجديد أسفل المواعيد.";
  addScheduleRow();
  scheduleRowsInLogicalOrder().at(-1)?.querySelector("select")?.focus();
}
function toggleFields(){
  const st=document.getElementById("studentType").value;
  const src=document.getElementById("lessonSource").value;
  const isTeaching=document.getElementById("type").value==="teach";
  document.getElementById("attendanceToggleField").hidden=st!=="group"||!isTeaching;
  const available=editingId?[]:lessons.filter(lesson=>lesson.studentType==="group"&&(lesson.type==="teach")===isTeaching);
  const picker=document.getElementById("existingGroupSelect");
  picker.replaceChildren(new Option("اختر المجموعة",""),...available.map(lesson=>new Option(lesson.name,lesson.id)));
  document.getElementById("existingGroupField").hidden=!available.length;
  document.getElementById("groupField").style.display=st==="group"?"flex":"none";
  document.getElementById("centerField").style.display=src==="center"?"flex":"none";
  document.getElementById("nameLabel").textContent=st==="group"?"اسم المجموعة / عنوان الدرس":"اسم الطالب / عنوان الدرس";
}
function nativeLessonReportError(message,fieldId=""){
  const box=document.getElementById("nativeLessonError");
  if(box){box.textContent=message;box.hidden=false}
  if(fieldId)document.getElementById(fieldId)?.focus?.({preventScroll:false});
  return false;
}
function nativeLessonClearError(){
  const box=document.getElementById("nativeLessonError");
  if(box){box.textContent="";box.hidden=true}
}
function nativeLessonGoToStep(value){
  if(!window.MawaeidiNative?.isNative)return;
  const drawer=document.getElementById("drawer");
  const wizard=document.getElementById("nativeLessonWizard");
  const actions=document.getElementById("nativeLessonActions");
  if(!drawer||!wizard||!actions)return;
  const step=Math.max(1,Math.min(3,Number(value)||1));
  drawer.dataset.nativeLessonStep=String(step);
  wizard.hidden=false;actions.hidden=false;
  nativeLessonClearError();
  const labels=[
    "أدخل بيانات الطالب أو المجموعة ونوع الحصة.",
    "حدّد المادة والمدة ومواعيد الحصة الأسبوعية.",
    "اضبط التنبيه والملاحظات إن احتجت، ثم احفظ الحصة."
  ];
  const instruction=document.getElementById("nativeLessonInstruction");
  if(instruction)instruction.textContent=labels[step-1];
  wizard.querySelectorAll("[data-native-stage]").forEach(item=>{
    const stage=Number(item.dataset.nativeStage),active=stage===step;
    item.classList.toggle("active",active);
    item.classList.toggle("completed",stage<step);
    if(active)item.setAttribute("aria-current","step");else item.removeAttribute("aria-current");
  });
  const back=document.getElementById("nativeLessonBack");
  const next=document.getElementById("nativeLessonNext");
  const save=document.getElementById("saveLessonBtn");
  if(back)back.hidden=step===1;
  if(next)next.hidden=step===3;
  if(save){
    save.hidden=step!==3;
    if(step===3)save.textContent=editingId?"حفظ التعديلات":"حفظ الحصة";
  }
  const content=drawer.querySelector(".drawer-body");
  if(content)content.scrollTop=0;
}
function nativeLessonValidateStep(step){
  nativeLessonClearError();
  if(step===1){
    const name=document.getElementById("name")?.value.trim()||"";
    const type=document.getElementById("studentType")?.value;
    if(type==="individual"&&!name)return nativeLessonReportError("اكتب اسم الطالب أو عنوان الحصة أولًا.","name");
    if(type==="group"&&!readGroupStudentFields().length){
      document.querySelector("#groupStudents input")?.focus();
      return nativeLessonReportError("أضف اسم طالب واحدًا على الأقل في المجموعة.");
    }
    if(document.getElementById("lessonSource")?.value==="center"&&!document.getElementById("centerName")?.value.trim())return nativeLessonReportError("اكتب اسم المركز للحصة التابعة للمركز.","centerName");
    if(document.getElementById("studentTimeZoneInput")?.value.trim()&&!readLessonTimeZone())return nativeLessonReportError("اختر منطقة زمنية صحيحة من الاقتراحات.","studentTimeZoneInput");
  }
  if(step===2){
    const duration=Number(document.getElementById("duration")?.value);
    if(!Number.isFinite(duration)||duration<15||duration>720)return nativeLessonReportError("مدة الحصة يجب أن تكون بين 15 و720 دقيقة.","duration");
    const rows=readSchedules();
    if(!rows.length||rows.some(row=>!days.includes(row.day)||!TIME_RE.test(row.time)))return nativeLessonReportError("أضف يومًا ووقتًا صحيحين لكل حصة.");
    const box=document.getElementById("conflictBox");
    const overlap=conflicts({id:editingId||"",schedules:rows,duration});
    if(overlap.length){
      if(box){
        box.innerHTML="<strong>يوجد تعارض:</strong><br>"+overlap.map(item=>`${item.day} ${fmt(item.time)} مع ${esc(item.name)} (${fmt(item.exTime)})`).join("<br>");
        box.style.display="block";
      }
      return nativeLessonReportError("هناك تعارض بين مواعيد الحصص. راجع الأيام والأوقات قبل المتابعة.");
    }
    if(box){box.innerHTML="";box.style.display="none"}
  }
  return true;
}
function nativeLessonNextStep(){
  if(!window.MawaeidiNative?.isNative)return;
  const current=Number(document.getElementById("drawer")?.dataset.nativeLessonStep||1);
  if(current>=3||!nativeLessonValidateStep(current))return;
  nativeLessonGoToStep(current+1);
}
function nativeLessonPreviousStep(){
  if(!window.MawaeidiNative?.isNative)return;
  const current=Number(document.getElementById("drawer")?.dataset.nativeLessonStep||1);
  nativeLessonGoToStep(Math.max(1,current-1));
}
function openDrawer(){
  const drawer=document.getElementById("drawer");
  if(!drawer.classList.contains("show"))drawerReturnFocus=document.activeElement;
  document.getElementById("backdrop").classList.add("show");
  drawer.classList.add("show");
  drawer.setAttribute("aria-hidden","false");
  document.body.classList.add("drawer-open");
  if(window.MawaeidiNative?.isNative)nativeLessonGoToStep(1);
  requestAnimationFrame(()=>{
    if(drawer.classList.contains("show"))drawer.focus({preventScroll:true});
  });
}
function closeDrawer(){
  const drawer=document.getElementById("drawer");
  if(!drawer.classList.contains("show"))return;
  document.getElementById("backdrop").classList.remove("show");
  drawer.classList.remove("show");
  drawer.setAttribute("aria-hidden","true");
  document.body.classList.remove("drawer-open");
  const returnFocus=drawerReturnFocus;
  drawerReturnFocus=null;
  const fallback=document.getElementById("primaryActionButton");
  requestAnimationFrame(()=>{
    if(returnFocus?.isConnected&&!returnFocus.hidden&&returnFocus.getAttribute?.("aria-hidden")!=="true")
      returnFocus.focus({preventScroll:true});
    else if(fallback&&!fallback.hidden)fallback.focus({preventScroll:true});
  });
  setTimeout(flushPendingRemote,0);
}

function openNew(){
  editingId=null;
  document.getElementById("drawerTitle").textContent="إضافة حصة";
  document.getElementById("drawerSub").textContent="أدخل بيانات الحصة مرة واحدة، ثم أضف كل مواعيدها.";
  document.getElementById("copyBtn").style.display="none";
  document.getElementById("deleteBtn").style.display="none";
  ["name","subject","platform","notes","centerName"].forEach(id=>document.getElementById(id).value="");
  setGroupStudentFields([]);setGroupAttendanceField();
  setLessonTimeZoneField("");
  document.getElementById("type").value="teach";
  document.getElementById("studentType").value="individual";
  document.getElementById("lessonSource").value="private";
  document.getElementById("duration").value=60;
  document.getElementById("conflictBox").style.display="none";
  setScheduleRows([{day:window.MawaeidiNative?.isNative?todayName():"الاثنين",time:"18:00"}]);
  setLessonReminderFields("default",[DEFAULT_NOTIFICATION_LEAD]);
  toggleFields();openDrawer();
}
function quickAddCandidate(){
  const day=document.getElementById("quickDay")?.value||"الاثنين",time=document.getElementById("quickTime")?.value||"18:00",duration=Number(document.getElementById("quickDuration")?.value||60);
  return normalizeLesson({id:"quick-preview",type:document.getElementById("quickType")?.value==="learn"?"learn":"teach",studentType:"individual",lessonSource:"private",name:document.getElementById("quickName")?.value.trim()||"حصة جديدة",duration,repeat:"أسبوعيًا",reminderMode:"default",reminderLeads:[DEFAULT_NOTIFICATION_LEAD],sessionRecords:[],schedules:[{day,time}]});
}
function quickAddConflictList(){
  const candidate=quickAddCandidate(),basic=conflicts(candidate),schedule=candidate.schedules[0],date=weekDateForDay(schedule.day),start=mins(schedule.time),end=start+candidate.duration;
  const dated=datedOccurrencesForDate(date,lessons).filter(item=>!occurrenceIsInactive(item)).filter(item=>start<mins(item.time)+Number(item.lesson.duration||60)&&end>mins(item.time)).map(item=>({day:schedule.day,time:schedule.time,name:item.lesson.name||"حصة أخرى",exTime:item.time}));
  const seen=new Set();return [...basic,...dated].filter(item=>{const key=`${item.day}|${item.exTime}|${item.name}`;if(seen.has(key))return false;seen.add(key);return true});
}
function updateQuickAddConflict(){
  const box=document.getElementById("quickConflict");if(!box)return;
  const list=quickAddConflictList();box.classList.toggle("show",Boolean(list.length));
  box.innerHTML=list.length?`<strong>هذا الوقت غير متاح.</strong><br>${list.map(item=>`${esc(item.name)} · ${esc(fmt(item.exTime))}`).join("<br>")}`:"";
}
function openQuickAddForToday(){
  const minutes=mins(currentTimeKey());
  const nextHalfHour=Math.ceil((minutes+1)/30)*30;
  const timeMinutes=nextHalfHour%(24*60);
  const time=`${String(Math.floor(timeMinutes/60)).padStart(2,"0")}:${String(timeMinutes%60).padStart(2,"0")}`;
  const todayIndex=days.indexOf(todayName());
  const day=nextHalfHour>=24*60&&todayIndex>=0?days[(todayIndex+1)%days.length]:todayName();
  openQuickAdd(day,time);
}
function openQuickAdd(day,time){
  const safeDay=days.includes(day)?day:"الاثنين",safeTime=TIME_RE.test(String(time))?String(time):"18:00";
  const content=`<div class="quick-add-form">
    <div class="quick-add-grid">
      <div class="field full"><label for="quickName">اسم الطالب / عنوان الحصة</label><input id="quickName" maxlength="160" placeholder="مثلاً: أحمد" autocomplete="off"></div>
      <div class="field"><label for="quickType">نوع الحصة</label><select id="quickType"><option value="teach">أُدرِّس</option><option value="learn">أدرس</option></select></div>
      <div class="field"><label for="quickDuration">المدة</label><select id="quickDuration" onchange="updateQuickAddConflict()"><option value="30">30 دقيقة</option><option value="45">45 دقيقة</option><option value="60" selected>60 دقيقة</option><option value="90">90 دقيقة</option><option value="120">120 دقيقة</option></select></div>
      <div class="field"><label for="quickDay">اليوم</label><select id="quickDay" onchange="updateQuickAddConflict()">${days.map(item=>`<option value="${item}" ${item===safeDay?"selected":""}>${item}</option>`).join("")}</select></div>
      <div class="field"><label for="quickTime">الوقت</label><input id="quickTime" type="time" value="${safeTime}" oninput="updateQuickAddConflict()"></div>
    </div>
    <div class="quick-conflict" id="quickConflict" role="alert"></div>
    <div class="quick-add-note">الحفظ السريع ينشئ موعدًا أسبوعيًا ببيانات أساسية. لإضافة اسم المركز أو المنصة استخدم «تفاصيل أكثر».</div>
    <div class="quick-actions"><button type="button" class="save" onclick="saveQuickAdd(this)">حفظ سريع</button><button type="button" onclick="expandQuickAddToDrawer()">تفاصيل أكثر</button><button type="button" onclick="closeToolDialog()">إلغاء</button></div>
  </div>`;
  openToolDialog("إضافة سريعة",`${safeDay} · ${fmt(safeTime)}`,content);setTimeout(()=>{document.getElementById("quickName")?.focus();updateQuickAddConflict()},0);
}
async function saveQuickAdd(button){
  if(!scheduleWriteAllowed())return;
  const name=document.getElementById("quickName")?.value.trim()||"",candidate=quickAddCandidate();
  if(!name){alert("اكتب اسم الطالب أو عنوان الحصة.");document.getElementById("quickName")?.focus();return}
  if(!Number.isFinite(candidate.duration)||candidate.duration<15||candidate.duration>720){alert("اختر مدة صحيحة.");return}
  const list=quickAddConflictList();if(list.length){updateQuickAddConflict();return}
  const lesson=reviseSchedule(null,{...candidate,id:makeId(),name});
  const previous=lessons;button.disabled=true;lessons=[...lessons,lesson];
  if(!await persist()){lessons=previous;button.disabled=false;return}
  render();closeToolDialog();
}
function expandQuickAddToDrawer(){
  const name=document.getElementById("quickName")?.value.trim()||"",type=document.getElementById("quickType")?.value||"teach",duration=Number(document.getElementById("quickDuration")?.value||60),day=document.getElementById("quickDay")?.value||"الاثنين",time=document.getElementById("quickTime")?.value||"18:00";
  closeToolDialog();openNew();document.getElementById("name").value=name;document.getElementById("type").value=type;document.getElementById("duration").value=duration;setScheduleRows([{day,time}]);
}
function weeklyMoveCandidate(context,targetDay,targetTime,targetDate=weekDateForDay(targetDay)){
  const lesson=lessons.find(item=>item.id===context.lessonId);if(!lesson)return null;
  const schedules=(lesson.schedules||[]).map(item=>item.day===context.day&&item.time===context.time?{...item,from:undefined,day:targetDay,time:targetTime}:{...item});
  if(!(lesson.schedules||[]).some(item=>item.day===context.day&&item.time===context.time))return null;
  return reviseSchedule(lesson,{...lesson,schedules},{start:targetDate,stop:context.date});
}
function weekMoveConflict(context,targetDay,targetTime,scope){
  if(!context||!days.includes(targetDay)||!TIME_RE.test(targetTime))return {message:"اختر يومًا ووقتًا صحيحين."};
  const targetDate=weekDateForDay(targetDay);
  if(scope==="single"){
    if(targetDate===context.date&&targetTime===context.time)return {message:"هذا هو الموعد الحالي بالفعل."};
    const conflict=rescheduleConflict(context,targetDate,targetTime);return conflict?{message:`يتعارض مع ${conflict.lesson.name||"حصة أخرى"} · ${fmt(conflict.time)}`} : null;
  }
  if(context.kind==="replacement")return {message:"الموعد البديل يمكن نقله لهذه الحصة فقط."};
  if(targetDay===context.day&&targetTime===context.time)return {message:"هذا هو الموعد الأسبوعي الحالي بالفعل."};
  const candidate=weeklyMoveCandidate(context,targetDay,targetTime);if(!candidate)return {message:"تعذّر العثور على الموعد الأسبوعي الأصلي."};
  const recurring=conflicts(candidate)[0];if(recurring)return {message:`يتعارض ${recurring.date||"أسبوعيًا"} مع ${recurring.name} · ${fmt(recurring.exTime)}`};
  const dated=rescheduleConflict(context,targetDate,targetTime);return dated?{message:`يتعارض في هذا الأسبوع مع ${dated.lesson.name||"حصة أخرى"} · ${fmt(dated.time)}`} : null;
}
function updateWeekMoveConflict(){
  const box=document.getElementById("weekMoveConflict");if(!box||!activeWeekMoveContext)return;
  const day=document.getElementById("weekMoveDay")?.value,time=document.getElementById("weekMoveTime")?.value,scope=document.querySelector('input[name="weekMoveScope"]:checked')?.value||"single",conflict=weekMoveConflict(activeWeekMoveContext,day,time,scope);
  box.classList.toggle("show",Boolean(conflict));box.innerHTML=conflict?`<strong>لا يمكن النقل:</strong> ${esc(conflict.message)}`:"";
}
function openWeekMoveDialog(context,presetDay,presetTime){
  if(!context)return;activeWeekMoveContext={...context};
  const targetDay=days.includes(presetDay)?presetDay:context.day,targetTime=TIME_RE.test(String(presetTime))?String(presetTime):context.time,lesson=lessons.find(item=>item.id===context.lessonId);if(!lesson)return;
  const weeklyDisabled=context.kind==="replacement"||!!lesson.singleSession;
  const content=`<div class="week-move-form">
    <div class="week-move-grid"><div class="field"><label for="weekMoveDay">اليوم الجديد</label><select id="weekMoveDay" onchange="updateWeekMoveConflict()">${days.map(item=>`<option value="${item}" ${item===targetDay?"selected":""}>${item}</option>`).join("")}</select></div><div class="field"><label for="weekMoveTime">الوقت الجديد</label><input id="weekMoveTime" type="time" value="${targetTime}" oninput="updateWeekMoveConflict()"></div></div>
    <div class="move-scope"><label><input type="radio" name="weekMoveScope" value="single" checked onchange="updateWeekMoveConflict()"><span><strong>هذه الحصة فقط</strong><br>ينقل موعد هذا الأسبوع دون تغيير الجدول الأساسي.</span></label><label><input type="radio" name="weekMoveScope" value="weekly" ${weeklyDisabled?"disabled":""} onchange="updateWeekMoveConflict()"><span><strong>الموعد الأسبوعي</strong><br>يغيّر هذا الموعد في الأسابيع القادمة كلها.</span></label></div>
    <div class="week-move-conflict" id="weekMoveConflict" role="alert"></div>
    <div class="quick-actions"><button type="button" class="save" onclick="saveWeekMove(this)">نقل الموعد</button><button type="button" onclick="closeToolDialog()">إلغاء</button></div>
  </div>`;
  openToolDialog("نقل الموعد",`${lesson.name||"بدون اسم"} · ${formatSessionDate(context.date)} · ${fmt(context.time)}`,content);activeWeekMoveContext={...context};setTimeout(updateWeekMoveConflict,0);
}
async function saveWeekMove(button){
  if(!scheduleWriteAllowed())return;
  const context=activeWeekMoveContext;if(!context)return;
  const targetDay=document.getElementById("weekMoveDay")?.value,targetTime=document.getElementById("weekMoveTime")?.value,scope=document.querySelector('input[name="weekMoveScope"]:checked')?.value||"single",conflict=weekMoveConflict(context,targetDay,targetTime,scope);
  if(conflict){updateWeekMoveConflict();return}
  const index=lessons.findIndex(item=>item.id===context.lessonId);if(index<0)return;
  const previous=lessons;button.disabled=true;
  if(scope==="weekly"){
    const candidate=weeklyMoveCandidate(context,targetDay,targetTime);if(!candidate){button.disabled=false;return}
    lessons=lessons.map((item,itemIndex)=>itemIndex===index?candidate:item);
  }else{
    const targetDate=weekDateForDay(targetDay),updated=lessonWithSessionStatus(lessons[index],context,"rescheduled",targetDate,targetTime);
    lessons=lessons.map((item,itemIndex)=>itemIndex===index?updated:item);
  }
  if(!await persist()){lessons=previous;button.disabled=false;return}
  render();closeToolDialog();
}
function openEdit(id){
  const l=lessons.find(x=>x.id===id);if(!l)return;
  editingId=id;
  document.getElementById("drawerTitle").textContent="تعديل الحصة";
  document.getElementById("drawerSub").textContent="عدّل البيانات أو المواعيد من نفس المكان.";
  document.getElementById("copyBtn").style.display="inline-block";
  document.getElementById("deleteBtn").style.display="inline-block";
  document.getElementById("type").value=l.type||"teach";
  document.getElementById("studentType").value=l.studentType||"individual";
  document.getElementById("lessonSource").value=l.lessonSource||"private";
  document.getElementById("name").value=l.name||"";
  setGroupStudentFields(l.groupStudents);setGroupAttendanceField(l);
  setLessonTimeZoneField(l.studentTimeZone||"");
  document.getElementById("centerName").value=l.centerName||"";
  document.getElementById("subject").value=l.subject||"";
  document.getElementById("duration").value=l.duration||60;
  document.getElementById("platform").value=l.platform||"";
  document.getElementById("notes").value=l.notes||"";
  document.getElementById("conflictBox").style.display="none";
  setScheduleRows(l.schedules||[],l.singleSession);
  setLessonReminderFields(l.reminderMode,l.reminderLeads);
  toggleFields();openDrawer();
}

// Compare weekly slots on a circular week, and dated exceptions on their actual
// calendar days (including the adjacent day for sessions across midnight).
function conflicts(candidate){
  const out=[],dur=Number(candidate.duration||60),own=candidate.schedules||[];
  const today=currentDateKey(),week=7*1440;
  const openPause=L=>L.pauses?.some(p=>!p.to&&p.from<=today);
  const weeklyStart=s=>days.indexOf(s.day)*1440+mins(s.time);
  const weeklyOverlap=(a,b,len)=>{
    const delta=weeklyStart(b)-weeklyStart(a);
    return [delta,delta-week,delta+week].some(d=>d<dur&&d+len>0);
  };
  const hit=(slot,name,time,date="")=>out.push({day:slot.day,time:slot.time,name,exTime:time,...(date?{date}:{})});
  const checkDate=(date,time,list)=>{
    const start=mins(time);
    for(const offset of [-1,0,1]){
      const day=addDaysToDateKey(date,offset);
      for(const o of datedOccurrencesForDate(day,list)){
        if((o.lesson.id===candidate.id&&o.kind!=="replacement")||occurrenceIsInactive(o))continue;
        const other=mins(o.time)+offset*1440;
        if(start<other+Number(o.lesson.duration||60)&&other<start+dur)
          hit({day:dayNameForDateKey(date),time},o.lesson.name,o.time,date);
      }
    }
  };
  if(candidate.singleSession){
    checkDate(candidate.singleSession.date,candidate.singleSession.time,lessons);
    return out;
  }
  for(const [i,s] of own.entries()){
    for(const other of own.slice(i+1)){
      if(weeklyOverlap(s,other,dur))hit(s,"موعد آخر في الحصة نفسها",other.time);
    }
    if(openPause(candidate))continue;
    for(const ex of lessons){
      if(ex.id!==candidate.id&&!openPause(ex))for(const es of ex.schedules||[]){
        if(weeklyOverlap(s,es,Number(ex.duration||60)))hit(s,ex.name||"حصة أخرى",es.time);
      }
      const dates=new Set((ex.sessionRecords||[]).filter(r=>r.kind==="replacement").map(r=>r.date));
      if(ex.singleSession)dates.add(ex.singleSession.date);
      for(const actual of dates)for(const offset of [-1,0,1]){
        const date=addDaysToDateKey(actual,offset);
        if(date<today||date<s.from||dayNameForDateKey(date)!==s.day||
          window.MawaeidiSessionState.lessonPausedOn(candidate,date,s.time))continue;
        checkDate(date,s.time,[ex]);
      }
    }
  }
  return out;
}

async function saveLesson(){
  if(lessonSaveInFlight||!scheduleWriteAllowed())return;
  if(window.MawaeidiNative?.isNative){
    for(const stage of [1,2]){
      if(!nativeLessonValidateStep(stage)){nativeLessonGoToStep(stage);nativeLessonValidateStep(stage);return}
    }
  }
  const st=document.getElementById("studentType").value;
  const src=document.getElementById("lessonSource").value;
  const existingLesson=editingId?lessons.find(item=>item.id===editingId):null;
  const reminderMode=document.getElementById("lessonReminderMode").value;
  const reminderLeads=checkedNotificationLeads(".lesson-reminder-lead");
  const duration=Number(document.getElementById("duration").value);
  const groupStudents=st==="group"?readGroupStudentFields():[];
  const lesson={
    ...existingLesson,
    id:editingId||makeId(),
    type:document.getElementById("type").value,
    studentType:st,lessonSource:src,
    name:document.getElementById("name").value.trim(),
    groupStudents,
    studentTimeZone:readLessonTimeZone(),
    centerName:document.getElementById("centerName").value.trim(),
    subject:document.getElementById("subject").value.trim(),
    duration,
    platform:document.getElementById("platform").value.trim(),
    repeat:existingLesson?.singleSession?"مرة واحدة":"أسبوعيًا",
    reminderMode,
    reminderLeads:normalizeNotificationLeads(reminderLeads,[DEFAULT_NOTIFICATION_LEAD]),
    sessionRecords:existingLesson?.sessionRecords||[],
    ...(existingLesson?.pauses?{pauses:existingLesson.pauses}:{}),
    ...(existingLesson?.singleSession?{schedules:[],singleSession:existingLesson.singleSession}:{schedules:readSchedules()}),
    notes:document.getElementById("notes").value.trim()
  };
  if(document.getElementById("studentTimeZoneInput").value.trim()&&!lesson.studentTimeZone){alert("اختر بلد/منطقة الطالب من الاقتراحات. وإذا كانت الدولة فيها أكثر من توقيت، اختر المدينة أو المنطقة.");return}
  if(!Number.isFinite(duration)||duration<15||duration>720){alert("اكتب مدة صحيحة بين 15 و720 دقيقة.");return}
  if(reminderMode==="custom"&&!reminderLeads.length){alert("اختر موعد تنبيه واحدًا على الأقل لهذه الحصة.");return}
  if(reminderMode==="custom"&&reminderLeads.length>MAX_NOTIFICATION_LEADS){alert("يمكن اختيار خمسة تنبيهات بحد أقصى للحصة.");return}
  if((!lesson.schedules.length&&!lesson.singleSession)||lesson.schedules.some(s=>!days.includes(s.day)||!TIME_RE.test(s.time))){alert("اختر يومًا ووقتًا صحيحين لكل موعد.");return}
  if(st==="individual"&&!lesson.name){alert("اكتب اسم الطالب أو عنوان الدرس.");return}
  if(st==="group"&&!groupStudents.length){alert("أضف اسم طالب واحد على الأقل في المجموعة.");return}
  if(st==="group"&&!lesson.name)lesson.name="مجموعة "+groupStudents.slice(0,2).join(" و");
  if(src==="center"&&!lesson.centerName){alert("اكتب اسم المركز.");return}
  if(existingLesson?.studentIds&&(st!==existingLesson.studentType||lesson.type!==existingLesson.type||
    (st==="group"?JSON.stringify(groupStudents)!==JSON.stringify(existingLesson.groupStudents):lesson.name!==existingLesson.name))){
    // The classic form has no ID picker. Keep only links that still refer to the same student.
    const linked=studentsWorkspace.list().filter(s=>existingLesson.studentIds.includes(s.id));
    const names=st==="group"?groupStudents:[lesson.name];
    lesson.studentIds=lesson.type==="teach"?linked.filter(s=>names.includes([s.first_name,s.last_name].filter(Boolean).join(" "))||names.includes(s.first_name)).map(s=>s.id):[];
  }
  const revised=reviseSchedule(existingLesson,lesson);
  const c=conflicts(revised),box=document.getElementById("conflictBox");
  if(c.length){
    if(window.MawaeidiNative?.isNative)nativeLessonGoToStep(2);
    box.innerHTML="<strong>يوجد تعارض:</strong><br>"+c.map(x=>`${x.day} ${fmt(x.time)} مع ${esc(x.name)} (${fmt(x.exTime)})`).join("<br>");
    box.style.display="block";return;
  }
  const attendanceCheckbox=document.getElementById("groupAttendanceEnabled");
  const canTrack=st==="group"&&lesson.type==="teach";
  const wasEnabled=attendanceCheckbox.dataset.initial==="true";
  const enabled=canTrack&&attendanceCheckbox.checked;
  const attendanceChange=enabled!==wasEnabled||(enabled&&lesson.name!==existingLesson?.name)
    ?{lessonId:lesson.id,name:lesson.name,enabled,existing:Boolean(existingLesson)}:null;
  const old=lessons;
  const saveButton=document.getElementById("saveLessonBtn");
  lessonSaveInFlight=true;
  if(saveButton){saveButton.disabled=true;saveButton.textContent="جارٍ الحفظ…";}
  try{
    lessons=editingId?lessons.map(l=>l.id===editingId?revised:l):[...lessons,revised];
    if(!await persist(false,attendanceChange)){lessons=old;return}
    render();closeDrawer();
  }catch(error){
    lessons=old;
    console.error("تعذّر حفظ الحصة.",error);
    alert("تعذّر حفظ الحصة. تحقق من الاتصال وحاول مرة أخرى.");
  }finally{
    lessonSaveInFlight=false;
    if(saveButton){saveButton.disabled=false;saveButton.textContent="حفظ";}
  }
}
function copyLessonById(id){
  const o=lessons.find(l=>l.id===id);if(!o)return;
  openEdit(id);
  editingId=null;setGroupAttendanceField();toggleFields();
  document.getElementById("drawerTitle").textContent="نسخ الحصة";
  document.getElementById("drawerSub").textContent="عدّل الاسم أو الموعد ثم احفظ النسخة الجديدة.";
  document.getElementById("name").value=(o.name||"حصة")+" - نسخة";
  document.getElementById("copyBtn").style.display="none";
  document.getElementById("deleteBtn").style.display="none";
}
function copyLesson(){if(editingId)copyLessonById(editingId)}
async function deleteLesson(){
 if(!scheduleWriteAllowed())return;
 if(!editingId||!confirm("نقل هذه الحصة وكل مواعيدها إلى سلة المحذوفات لمدة 30 يومًا؟ يمكنك استعادتها لاحقًا."))return;
 const old=lessons;lessons=lessons.filter(l=>l.id!==editingId);
 if(!await persist()){lessons=old;return}
 render();closeDrawer();
}
