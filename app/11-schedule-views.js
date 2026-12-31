// مواعيدي — الأقسام والفلاتر، لوحة اليوم، التقويم الشهري، مركز التذكيرات، وبطاقة الحصة القادمة.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function handlePrimaryAction(){
  if(currentSection==="students")studentsWorkspace.openNew();
  else if(currentSection==="schedule")openAddChooser(openNew);
}
function updateSectionChrome(){
 if(currentSection!=="students")studentsWorkspace.deactivate();
 document.getElementById("scheduleWorkspace").hidden=currentSection!=="schedule";
 document.getElementById("worldClockView").hidden=currentSection!=="world";
 document.getElementById("studentsView").hidden=currentSection!=="students";
 const attendance=document.getElementById("attendanceView");
 if(attendance)attendance.hidden=currentSection!=="attendance";
 document.querySelectorAll(".workspace-switch button").forEach(button=>{
  const active=(currentSection==="schedule"&&button.id==="scheduleSectionButton")||(currentSection==="world"&&button.id==="worldClockSectionButton")||(currentSection==="students"&&button.id==="studentsSectionButton")||(currentSection==="attendance"&&button.id==="attendanceSectionButton");
  button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));
 });
 const btn=document.getElementById("primaryActionButton");btn.hidden=currentSection!=="schedule";
 if(!btn.hidden)btn.textContent="＋ إضافة";
 syncWorldClockTimer();
}
function setSection(section){
 currentSection=["schedule","world","students","attendance"].includes(section)?section:"schedule";
 updateSectionChrome();
 if(currentSection==="schedule")refreshDailyOverviewClock();
 if(currentSection==="world")openWorldClock();
 if(currentSection==="attendance")attendanceWorkspace?.open();
 if(currentSection==="students"&&currentUser&&cloudReady)studentsWorkspace.activate(currentUser);
}
function filtered(){return lessons.filter(l=>l&&(currentFilter==="all"||l.type===currentFilter))}
function toggleNativeWeekMetrics(){
  if(!window.MawaeidiNative?.isNative)return;
  nativeWeekMetricsVisible=!nativeWeekMetricsVisible;
  renderNativeWeekChrome();
}
function renderNativeWeekChrome(){
  const wrapper=document.getElementById("weekView");
  const controls=document.getElementById("nativeWeekControls");
  const agenda=document.getElementById("nativeWeekAgenda");
  if(!wrapper||!controls||!agenda)return false;
  const native=Boolean(window.MawaeidiNative?.isNative);
  controls.hidden=!native;
  wrapper.classList.toggle("native-week-agenda-active",native);
  wrapper.classList.remove("native-week-grid-active","native-week-options-open");
  wrapper.classList.toggle("native-week-metrics-open",native&&nativeWeekMetricsVisible);
  agenda.hidden=!native;
  const metricsButton=document.getElementById("nativeWeekMetricsButton");
  if(metricsButton)metricsButton.setAttribute("aria-pressed",String(nativeWeekMetricsVisible));
  return native;
}
function renderNativeWeekAgenda(occurrences,anchor=selectedWeekAnchor(),today=todayName()){
  const mount=document.getElementById("nativeWeekAgenda");
  if(!mount||!window.MawaeidiNative?.isNative)return;
  mount.replaceChildren();
  const currentWeek=selectedWeekOffset===0;
  days.forEach(day=>{
    const date=weekDateForDay(day,anchor);
    const items=occurrences.filter(item=>item.day===day),events=scheduledEvents(date);
    const activeCount=items.filter(item=>!occurrenceIsInactive(item)).length;
    const details=document.createElement("details");
    details.className="native-agenda-day";
    if(currentWeek&&day===today)details.classList.add("is-today");
    details.dataset.agendaDate=date;
    details.open=nativeWeekExpandedDays.has(date)?nativeWeekExpandedDays.get(date):items.length+events.length>0;
    details.addEventListener("toggle",()=>nativeWeekExpandedDays.set(date,details.open));
    const summary=document.createElement("summary");
    summary.innerHTML=`<span class="native-agenda-heading"><strong>${esc(day)}</strong><small>${esc(formatSessionDate(date,true))}${currentWeek&&day===today?" · اليوم":""}</small></span><span class="native-agenda-count">${[activeCount?activeCount+" حصة":"",events.length?events.length+" موعد":""].filter(Boolean).join(" · ")||"لا توجد مواعيد"}</span><span class="native-agenda-chevron" aria-hidden="true"></span>`;
    details.appendChild(summary);
    const content=document.createElement("div");
    content.className="native-agenda-day-content";
    if(!items.length&&!events.length){
      const empty=document.createElement("p");
      empty.className="native-agenda-empty";
      empty.textContent="اليوم بدون مواعيد. يمكنك إضافة حصة جديدة.";
      content.appendChild(empty);
    }
    items.forEach(occurrence=>{
      const lesson=occurrence.lesson;
      const inactive=occurrenceIsInactive(occurrence);
      const title=lesson.name||"بدون اسم";
      const type=lesson.type==="teach"?"أُدرِّس":"أدرس";
      const typeClass=lesson.type==="teach"?"teach":"learn";
      const item=document.createElement("article");
      item.className=`native-agenda-lesson ${typeClass}${inactive?" is-inactive":""}`;
      item.style.setProperty("--native-source-color",sourceColor(lesson));
      const meta=[occurrence.subject||lesson.subject,sourceLabel(lesson),lesson.platform,`${Number(lesson.duration)||60} دقيقة`]
        .filter(Boolean).map(esc).join(" · ");
      const studentTime=studentTimeInline(occurrence);
      item.innerHTML=`
        <div class="native-agenda-clock">${esc(fmt(occurrence.time))}<small>بتوقيت مصر</small></div>
        <div class="native-agenda-lesson-copy">
          <h3>${esc(title)}</h3>
          <p>${meta}</p>
          ${studentTime?`<p class="native-agenda-student-time">${esc(studentTime)}</p>`:""}
          <div class="native-agenda-lesson-actions">
            <span class="native-agenda-kind ${typeClass}">${type}</span>
            ${sessionStatusButtonMarkup(occurrence)}
            <button type="button" class="native-agenda-edit" aria-label="تعديل ${esc(title)}">تعديل</button>
          </div>
        </div>`;
      item.querySelector(".native-agenda-edit")?.addEventListener("click",()=>openEdit(lesson.id));
      content.appendChild(item);
    });
    const add=document.createElement("button");
    add.type="button";
    add.className="native-agenda-add";
    add.textContent="＋ إضافة لهذا اليوم";
    add.setAttribute("aria-label",`إضافة موعد أو حصة يوم ${day}`);
    add.addEventListener("click",()=>openAddChooser(()=>{openNew();setScheduleRows([{day,time:"18:00"}])},date,"18:00"));
    events.forEach(event=>content.appendChild(eventsWorkspace.card(event)));
    content.appendChild(add);
    details.appendChild(content);
    mount.appendChild(details);
  });
}
function savedWeekTimeMode(){
  try{return localStorage.getItem(WEEK_TIME_MODE_KEY)==="full"?"full":"compact"}catch{return "compact"}
}
function rememberWeekTimeMode(mode){
  try{localStorage.setItem(WEEK_TIME_MODE_KEY,mode)}catch{}
}
function savedWeekDensity(){
  try{
    const value=localStorage.getItem(WEEK_DENSITY_KEY);
    return ["compact","normal","comfortable"].includes(value)?value:"normal";
  }catch{return "normal"}
}
function rememberWeekDensity(value){try{localStorage.setItem(WEEK_DENSITY_KEY,value)}catch{}}
function setWeekDensity(value){
  weekDensity=["compact","comfortable"].includes(value)?value:"normal";
  rememberWeekDensity(weekDensity);renderWeek();
}
function renderWeekDensityChrome(){
  [["weekDensityCompact","compact"],["weekDensityNormal","normal"],["weekDensityComfortable","comfortable"]].forEach(([id,value])=>{
    const button=document.getElementById(id),active=weekDensity===value;
    if(button){button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active))}
  });
}
function shiftedWeekTime(time,deltaMinutes){
  const base=mins(time),total=base+Number(deltaMinutes||0);
  if(!Number.isFinite(base)||total<0||total>=1440)return null;
  return `${String(Math.floor(total/60)).padStart(2,"0")}:${String(total%60).padStart(2,"0")}`;
}
function fullDayWeekTimes(){return Array.from({length:24},(_,hour)=>`${String(hour).padStart(2,"0")}:00`)}
let weekCancelledOnly=false;
function weekOccurrenceCancelled(occurrence){
  return ["cancelled_unpaid","cancelled_counted"].includes(occurrenceRawStatus(occurrence));
}
function setWeekCancellationFilter(cancelledOnly){
  weekCancelledOnly=cancelledOnly;
  renderWeek();
}
function getWeekLayout(list=filtered(),anchor=selectedWeekAnchor(),cancelledOnly=false){
  const allOccurrences=currentWeekOccurrences(list,anchor);
  const occurrences=cancelledOnly?allOccurrences.filter(weekOccurrenceCancelled):allOccurrences;
  const occurrenceTimes=[...new Set(occurrences.map(o=>o.time))];
  let times=occurrenceTimes;
  if(!cancelledOnly&&weekTimeMode==="full")times=[...new Set([...fullDayWeekTimes(),...occurrenceTimes])];
  else if(!cancelledOnly&&expandedWeekTimes.size)times=[...new Set([...occurrenceTimes,...expandedWeekTimes])];
  times.sort((a,b)=>mins(a)-mins(b));
  const slots=new Map(times.flatMap(time=>days.map(day=>[`${time}|${day}`,[]])));
  occurrences.forEach(item=>slots.get(`${item.time}|${item.day}`)?.push(item));
  return {occurrences,allOccurrences,times,slots};
}
function renderWeekTimeModeChrome(){
  const compact=weekTimeMode!=="full",compactButton=document.getElementById("weekCompactTimeMode"),fullButton=document.getElementById("weekFullTimeMode"),hint=document.getElementById("weekTimeModeHint");
  if(compactButton){compactButton.classList.toggle("active",compact);compactButton.setAttribute("aria-pressed",String(compact));compactButton.disabled=weekCancelledOnly}
  if(fullButton){fullButton.classList.toggle("active",!compact);fullButton.setAttribute("aria-pressed",String(!compact));fullButton.disabled=weekCancelledOnly}
  if(hint)hint.textContent=weekCancelledOnly?"تظهر المواعيد الملغاة المسجّلة فقط.":compact?"المواعيد الموجودة فقط؛ استخدم علامة + بين الصفوف لإظهار ساعة فارغة.":"كل ساعات اليوم من 00:00 إلى 23:00، مع إظهار أي مواعيد إضافية مثل أنصاف الساعات.";
}
function setWeekTimeMode(mode){
  weekTimeMode=mode==="full"?"full":"compact";
  expandedWeekTimes.clear();rememberWeekTimeMode(weekTimeMode);renderWeek();
}
function revealWeekTime(time){
  if(weekTimeMode!=="compact"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return;
  expandedWeekTimes.add(time);renderWeek();
  requestAnimationFrame(()=>document.querySelector(`[data-week-time="${time}"]`)?.scrollIntoView({block:"nearest",behavior:"smooth"}));
}
function changeScheduleWeek(delta){
  const next=selectedWeekOffset+Number(delta||0);
  selectedWeekOffset=Math.max(-260,Math.min(260,next));
  expandedWeekTimes.clear();renderWeek();
}
function resetScheduleWeek(){selectedWeekOffset=0;expandedWeekTimes.clear();renderWeek()}

function setFilter(f,btn){
  currentFilter=f;expandedWeekTimes.clear();
  document.querySelectorAll(".filter").forEach(b=>{b.classList.remove("active");b.setAttribute("aria-pressed","false")});
  btn.classList.add("active");
  btn.setAttribute("aria-pressed","true");
  render();
}
function setView(v,btn){
  currentView=v;
  document.querySelectorAll(".tab").forEach(b=>{b.classList.remove("active");b.setAttribute("aria-pressed","false")});
  btn.classList.add("active");
  btn.setAttribute("aria-pressed","true");
  document.getElementById("todayView").style.display=v==="today"?"grid":"none";
  document.getElementById("weekView").style.display=v==="week"?"block":"none";
  document.getElementById("monthView").hidden=v!=="month";
  render();
}

function dailyOverviewModel(items,now){
  const active=[],busy=[];
  let completed=0,teachCount=0,learnCount=0,teachMinutes=0,learnMinutes=0;
  for(const item of items){
    const raw=occurrenceRawStatus(item);
    if(["cancelled_unpaid","cancelled_counted","rescheduled"].includes(raw))continue;
    const start=mins(item.time),duration=Math.max(0,Number(item.lesson.duration||60)||0),end=start+duration;
    const finished=raw==="completed"||raw==="free"||(raw==="default"&&end<=now);
    active.push({item,start,end,finished});
    if(finished)completed++;
    else if(end>now)busy.push({start,end});
    if(item.lesson.type==="teach"){teachCount++;teachMinutes+=duration}
    else if(item.lesson.type==="learn"){learnCount++;learnMinutes+=duration}
  }
  busy.sort((a,b)=>a.start-b.start||a.end-b.end);
  let gap=null,occupiedUntil=null;
  for(const block of busy){
    if(occupiedUntil!==null&&block.start>occupiedUntil){
      gap={start:occupiedUntil,end:block.start,minutes:block.start-occupiedUntil};break;
    }
    occupiedUntil=Math.max(occupiedUntil??now,block.end);
  }
  const next=active.filter(x=>!x.finished&&x.end>now).sort((a,b)=>a.start-b.start)[0]||null;
  return {total:active.length,completed,remaining:active.length-completed,teachCount,learnCount,teachMinutes,learnMinutes,gap,next};
}
const formatStudyNumber=new Intl.NumberFormat("ar-EG-u-nu-arab",{useGrouping:false}).format;
function dailyDurationText(value,formatNumber=String){
  const minutes=Math.max(0,Math.round(value)),hours=Math.floor(minutes/60),rest=minutes%60;
  return hours?formatNumber(hours)+" س"+(rest?" "+formatNumber(rest)+" د":""):formatNumber(rest)+" د";
}
function dailyMinuteLabel(value){
  const minute=Math.max(0,Math.min(1439,value));
  return fmt(String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0"));
}
function renderDailyDashboard(model){
  const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value};
  put("dailyTotal",model.total);
  put("dailyRemaining",model.remaining+" حصة متبقية");
  put("dailyTeach",dailyDurationText(model.teachMinutes));put("dailyTeachCount",model.teachCount+" حصة تدريس");
  put("dailyLearn",dailyDurationText(model.learnMinutes,formatStudyNumber));put("dailyLearnCount",formatStudyNumber(model.learnCount)+" حصة دراسة");
  put("dailyGap",model.gap?dailyDurationText(model.gap.minutes):"—");
  put("dailyGapRange",model.gap?dailyMinuteLabel(model.gap.start)+" – "+dailyMinuteLabel(model.gap.end):"لا يوجد فراغ بين الحصص المتبقية");
  put("dailyProgressText",model.total?model.completed+" من "+model.total+" حصة منتهية حسب الجدول":"لا توجد حصص في هذا التصنيف");
  const progress=document.getElementById("dailyProgress");if(progress){progress.max=Math.max(1,model.total);progress.value=model.completed}
}
function render(){
  updateSectionChrome();
  if(currentSection==="attendance")attendanceWorkspace?.refresh();
  const nowDate=new Date(),today=currentDateKey(nowDate),list=filtered(),items=datedOccurrencesForDate(today,list);
  dailyOverviewDate=today;dailyOverviewMinute=currentTimeKey(nowDate);
  const model=dailyOverviewModel(items,mins(dailyOverviewMinute));
  const week=days.flatMap(day=>datedOccurrencesForDate(weekDateForDay(day,today),list)).filter(item=>!occurrenceIsInactive(item));
  renderHeader(model,today,nowDate);
  renderDailyDashboard(model);
  renderTimeline(items);
  renderSummary(week,today);
  renderWeekBars(week,today);
  renderWeek();
  if(currentView==="month")renderMonth();
}
let monthAnchor="",monthSelected="",reminderCenterSequence=0;
function monthCalendarModel(anchor,today,getItems){
  const first=anchor.slice(0,7)+"-01",date=new Date(first+"T12:00:00Z");
  const year=date.getUTCFullYear(),month=date.getUTCMonth();
  const count=new Date(Date.UTC(year,month+1,0)).getUTCDate(),offset=(date.getUTCDay()+6)%7;
  const cells=Array(offset).fill(null);
  let total=0,minutes=0,busyDays=0;
  for(let i=1;i<=count;i++){
    const key=first.slice(0,8)+String(i).padStart(2,"0");
    const items=getItems(key),active=items.filter(x=>!occurrenceIsInactive(x));
    const duration=active.reduce((sum,x)=>sum+Math.max(0,Number(x.lesson.duration||60)||0),0);
    cells.push({key,day:i,count:active.length,minutes:duration,today:key===today,items});
    total+=active.length;minutes+=duration;if(active.length)busyDays++;
  }
  while(cells.length%7)cells.push(null);
  return {first,cells,total,minutes,busyDays,freeDays:count-busyDays};
}
function changeScheduleMonth(delta){
  const date=new Date((monthAnchor||currentDateKey()).slice(0,7)+"-01T12:00:00Z");
  date.setUTCMonth(date.getUTCMonth()+delta);
  monthAnchor=date.toISOString().slice(0,10);monthSelected=monthAnchor;renderMonth();
}
function resetScheduleMonth(){monthAnchor=currentDateKey();monthSelected=monthAnchor;renderMonth()}
function renderMonth(){
  const root=document.getElementById("monthCalendar"),agenda=document.getElementById("monthAgenda");
  if(!root||!agenda||currentView!=="month")return;
  const focusedDay=root.contains(document.activeElement)?document.activeElement.dataset.day:null;
  const today=currentDateKey(),list=filtered();
  if(!monthAnchor)monthAnchor=today;
  if(!monthSelected)monthSelected=today;
  const model=monthCalendarModel(monthAnchor,today,key=>datedOccurrencesForDate(key,list));
  if(!model.cells.some(c=>c?.key===monthSelected))monthSelected=model.first;
  document.getElementById("monthRangeLabel").textContent=new Date(model.first+"T12:00:00Z").toLocaleDateString("ar-EG",{month:"long",year:"numeric",timeZone:"UTC"});
  document.getElementById("monthSummary").textContent=model.total+" حصة · "+dailyDurationText(model.minutes)+" · "+model.freeDays+" يوم بلا حصص";
  root.innerHTML=["الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت","الأحد"].map(x=>'<span class="month-weekday" title="'+x+'">'+x.slice(0,3)+'</span>').join("")+model.cells.map(c=>{
    if(!c)return '<span class="month-blank" aria-hidden="true"></span>';
    const eventCount=scheduledEvents(c.key).length;
    const level=c.count>=5?"high":c.count>=3?"medium":c.count||eventCount?"low":"empty";
    const countLabel=[c.count?c.count+" حصة":"",eventCount?eventCount+" موعد":""].filter(Boolean).join(" · ");
    return '<button type="button" class="month-day '+level+(eventCount?" has-event":"")+(c.today?" is-today":"")+'" data-day="'+c.key+'" aria-pressed="'+(c.key===monthSelected)+'"'+(c.today?' aria-current="date"':"")+' aria-label="' +c.key+'، '+(countLabel||"فارغ")+'"><strong>'+c.day+'</strong><small>'+(countLabel||"—")+'</small></button>';
  }).join("");
  const selected=model.cells.find(c=>c?.key===monthSelected);
  document.getElementById("monthSelectedLabel").textContent=formatSessionDate(monthSelected);
  root.querySelectorAll("[data-day]").forEach(btn=>btn.onclick=()=>{monthSelected=btn.dataset.day;renderMonth();root.querySelector('[data-day="'+monthSelected+'"]')?.focus({preventScroll:true})});
  if(focusedDay)root.querySelector('[data-day="'+focusedDay+'"]')?.focus({preventScroll:true});
  const items=selected?.items||[],events=scheduledEvents(monthSelected);
  agenda.innerHTML=items.length?items.map((item,i)=>{
    const status=sessionStatusInfo(occurrenceStatus(item));
    return '<button type="button" class="month-lesson" data-index="'+i+'"><span><strong>'+esc(item.lesson.name||"حصة")+'</strong><small>'+esc(fmt(item.time))+' · '+esc(dailyDurationText(Number(item.lesson.duration||60)))+'</small></span><span class="month-status '+esc(status.className)+'">'+esc(status.short)+'</span></button>';
  }).join(""):events.length?"":'<p class="month-empty-message">لا توجد مواعيد في هذا اليوم حسب التصفية الحالية.</p>';
  events.forEach(event=>agenda.appendChild(eventsWorkspace.card(event)));
  agenda.querySelectorAll("[data-index]").forEach(btn=>btn.onclick=()=>{
    const o=items[Number(btn.dataset.index)];if(o)openSessionStatus(o.lesson.id,o.date,o.time,o.kind,o.recordId||"");
  });
}
function reminderCenterModel(now,start,getItems,defaultLeads){
  const alerts=[],sessions=[];
  for(let day=0;day<=7;day++){
    const date=addDaysToDateKey(start,day);
    for(const o of getItems(date)){
      if(occurrenceIsInactive(o)||["completed","free"].includes(occurrenceRawStatus(o)))continue;
      const at=wallTimeToInstant(date,o.time,SCHEDULE_TIMEZONE)?.getTime();
      if(!Number.isFinite(at)||at>now+7*86400000)continue;
      const lesson=o.lesson,name=lesson.name||"حصة",duration=Math.max(0,Number(lesson.duration||60)||0),end=at+duration*60000;
      if(end<=now)continue;
      sessions.push({at,end,name});
      if(at<=now)continue;
      const leads=lesson.reminderMode==="off"?[]:lesson.reminderMode==="custom"?normalizeNotificationLeads(lesson.reminderLeads,[DEFAULT_NOTIFICATION_LEAD]):defaultLeads;
      for(const lead of leads){
        const fire=at-lead*60000;if(fire<=now)continue;
        alerts.push({fire,at,date,time:o.time,name,lead,lessonId:lesson.id,subject:o.subject||"",teacher:o.teacher||"",sound:lesson.reminderSound||""});
      }
    }
  }
  alerts.sort((a,b)=>a.fire-b.fire);sessions.sort((a,b)=>a.at-b.at);
  const tight=[];
  let last=sessions[0];
  for(const b of sessions.slice(1)){
    const gap=Math.round((b.at-last.end)/60000);
    if(gap<=10&&b.at>now)tight.push({first:last.name,second:b.name,gap,at:b.at});
    if(b.end>last.end)last=b;
  }
  return {alerts,tight};
}
function reminderCenterDate(timestamp){
  return new Intl.DateTimeFormat("ar-EG",{timeZone:SCHEDULE_TIMEZONE,weekday:"short",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}).format(new Date(timestamp));
}
function nativeReminderActivityMarkup(state){
  const next=state.nextLessonAlarm,last=state.lastLessonAlarm;
  const nextText=state.enabled&&Number.isFinite(next?.fireAt)
    ?[next.lessonName,reminderCenterDate(next.fireAt)].filter(Boolean).join(" · ")
    :state.enabled?"لا يوجد تنبيه محفوظ لحصة قادمة.":"المنبّه متوقف.";
  const statuses={
    received:"وصل إلى التطبيق",
    ringing:"بدأ تشغيل النغمة",
    sound_failed:"وصل إلى التطبيق وتعذّر تشغيل النغمة",
    service_failed:"وصل إلى التطبيق وتعذّر تشغيل خدمة المنبّه"
  };
  const lastText=Number.isFinite(last?.receivedAt)
    ?[statuses[last.status]||statuses.received,reminderCenterDate(last.receivedAt)].join(" · ")
    :"لم يُسجّل وصول تنبيه حصة بعد.";
  return `<div class="tool-card">
    <div class="reminder-center-row"><span><strong>المنبّه القادم المحفوظ على الهاتف</strong><small>${esc(nextText)}</small></span></div>
    <div class="reminder-center-row"><span><strong>آخر تنبيه حصة وصل للتطبيق</strong><small>${esc(lastText)}</small></span></div>
  </div>`;
}
async function openReminderCenter(){
  if(!currentUser||!cloudReady){alert("انتظر حتى يكتمل تحميل حسابك.");return}
  const owner=currentUser.id,sequence=++reminderCenterSequence,session=sessionSequence;
  openToolDialog("مركز التنبيهات","جاهزية الجهاز ومواعيد التنبيه المتوقعة.",'<div class="tool-status">جارٍ التحقق من حالة الجهاز…</div>');
  const native=Boolean(window.MawaeidiNative?.isNative);
  let state={enabled:false,error:"تعذّرت قراءة الحالة"};
  try{state=native?await window.MawaeidiNative.getAlarmState(owner):await readNotificationState()}catch{}
  if(currentUser?.id!==owner||sessionSequence!==session||sequence!==reminderCenterSequence||!document.getElementById("toolBackdrop").classList.contains("show")||document.getElementById("toolTitle").textContent!=="مركز التنبيهات")return;
  const ready=native?Boolean(state.available&&state.enabled&&state.notificationsAllowed&&state.exactAlarmAllowed):Boolean(state.enabled&&state.permission==="granted"&&!state.error);
  const summary=ready?"الجهاز جاهز للتنبيهات":state.enabled?"التنبيهات مفعّلة لكن الجاهزية غير مؤكدة":"التنبيهات غير مفعّلة أو تعذّر التحقق";
  const diagnostics=native?["إذن الإشعارات: "+(state.notificationsAllowed?"متاح":"غير مؤكد أو غير ممنوح"),"المنبّه الدقيق: "+(state.exactAlarmAllowed?"متاح":"غير مؤكد أو غير ممنوح"),"شاشة القفل: "+(state.fullScreenAllowed?"متاحة":"غير مؤكدة أو غير ممنوحة")]:["إذن المتصفح: "+(state.permission==="granted"?"مسموح":state.permission==="denied"?"محظور":"غير ممنوح أو غير مؤكد"),"الاتصال: "+(navigator.onLine?"متصل":"غير متصل")];
  if(native&&Number.isFinite(state.pendingCount))diagnostics.push("منبّهات مسجلة على الجهاز: "+state.pendingCount);
  if(state.error)diagnostics.push("تعذّر التحقق الكامل من الإعدادات.");
  const model=reminderCenterModel(Date.now(),currentDateKey(),date=>datedOccurrencesForDate(date,lessons),normalizeNotificationLeads(state.leads||savedNotificationLeads()));
  const rows=model.alerts.slice(0,12).map(a=>'<div class="reminder-center-row"><span><strong>'+esc(a.name)+'</strong><small>موعد الحصة '+esc(reminderCenterDate(a.at))+'</small></span><span><strong>'+esc(reminderCenterDate(a.fire))+'</strong><small>قبل '+a.lead+' دقيقة</small></span></div>').join("");
  const warnings=model.tight.slice(0,6).map(a=>'<div class="reminder-center-row"><span><strong>'+esc(a.first)+' ← '+esc(a.second)+'</strong><small>'+esc(reminderCenterDate(a.at))+'</small></span><strong>'+ (a.gap<0?"تداخل "+Math.abs(a.gap)+" د":a.gap===0?"بلا فاصل":a.gap+" د")+'</strong></div>').join("");
  document.getElementById("toolBody").innerHTML='<div class="tool-status '+(ready?"on":"")+'">'+esc(summary)+'</div><div class="reminder-center-diagnostics">'+diagnostics.map(line=>'<span>'+esc(line)+'</span>').join("")+'</div>'+
    '<div class="tool-actions"><button type="button" class="tool-primary" onclick="openNotificationSettings()">إعدادات التنبيهات واختبارها</button><button type="button" class="tool-secondary" onclick="openReminderCenter()">تحديث الحالة</button></div>'+
    (native&&state.available?nativeReminderActivityMarkup(state):"")+
    '<div class="tool-card"><h3>التنبيهات المتوقعة · 7 أيام ('+model.alerts.length+')</h3><p>تقدير من جدول حصصك وإعدادات هذا الجهاز، وليس تأكيدًا على تسليم التنبيه أو جدولته في النظام.</p>'+(rows||'<p>لا توجد تنبيهات متوقعة في هذه الفترة.</p>')+(model.alerts.length>12?'<p>تُعرض أقرب 12 تنبيهًا فقط.</p>':'')+'</div>'+
    '<div class="tool-card"><h3>حصص متتالية · 10 دقائق أو أقل</h3>'+(warnings||'<p>لا توجد فواصل قصيرة بين الحصص القادمة خلال أسبوع.</p>')+'</div>'+
    (native?"":'<p class="install-help">سجل التسليم الفعلي غير متاح حاليًا. قد تؤثر أذونات النظام والاتصال والبطارية في وصول الإشعار.</p>');
}


function nextLessonCardState(next,now){
  if(!next)return null;
  const ongoing=next.start<=now&&next.end>now;
  const duration=Math.max(1,next.end-next.start);
  return {ongoing,remaining:Math.max(0,ongoing?next.end-now:next.start-now),elapsed:ongoing?Math.min(duration,Math.max(0,now-next.start)):0,duration};
}
function renderHeader(model,today,d){
  const tn=dayNameForDateKey(today),cairoDate=new Date(`${today}T12:00:00Z`);
  document.getElementById("dateLabel").textContent=cairoDate.toLocaleDateString("ar-EG",{day:"numeric",month:"short",timeZone:"UTC"});
  document.getElementById("todayHeading").textContent=`${tn} — ${cairoDate.toLocaleDateString("ar-EG",{day:"numeric",month:"long",timeZone:"UTC"})}`;
  document.getElementById("todayCount").textContent=`${model.total} حصة`;
  dailyOverviewNext=model.next;
  renderNextLessonCard(model,mins(currentTimeKey(d))+d.getUTCSeconds()/60);
  if(typeof lessonRecaps!=="undefined"){
    const target=document.getElementById("lessonRecap");
    lessonRecaps?.mount(target,document.getElementById("v2Frame")?null:model.next?.item);
  }
}
function renderNextLessonCard(model,now){
  const card=document.getElementById("nextCard"),next=model.next?.item,state=nextLessonCardState(model.next,now);
  if(!card)return;
  const hadFocus=card.contains(document.activeElement);
  card.classList.toggle("is-ongoing",Boolean(state?.ongoing));
  card.classList.toggle("is-empty",!next);
  if(!next){
    const hasLessons=model.total>0;
    const key="empty:"+hasLessons;
    if(card.dataset.cardKey!==key){
      card.innerHTML=`
        <div class="next-card-top"><div class="label">مواعيد اليوم</div><span class="next-card-context">بتوقيت مصر</span></div>
        <div class="next-empty-symbol" aria-hidden="true">✓</div>
        <div class="name">${hasLessons?"لا توجد حصص أخرى اليوم":"يوم بلا حصص"}</div>
        <div class="meta">${hasLessons?"يمكنك مراجعة جدول الأسبوع أو إضافة موعد جديد.":"أضف حصة أو راجع بقية الأسبوع."}</div>
        <div class="next-card-footer"><button type="button" class="next-card-action next-add">＋ إضافة</button><button type="button" class="next-card-link next-week">عرض الأسبوع</button></div>`;
      card.querySelector(".next-add").onclick=()=>openAddChooser(openQuickAddForToday,currentDateKey());
      card.querySelector(".next-week").onclick=()=>{const tab=document.querySelector('.tab[aria-controls="weekView"]');if(tab)setView("week",tab)};
      card.dataset.cardKey=key;
      if(hadFocus)card.querySelector(".next-add").focus({preventScroll:true});
    }
    return;
  }
  const l=next.lesson,title=l.name||"بدون اسم",studentTime=studentTimeInline(next);
  const caption=state.ongoing?"الحصة الجارية":"الحصة القادمة",kind=l.type==="teach"?"أُدرِّس":"أدرس";
  const endLabel=dailyLessonEndLabel(next),details=[next.subject||l.subject,l.platform].filter(Boolean).join(" · ");
  const key=JSON.stringify([next.date,next.time,l.id,title,l.type,l.duration,details,studentTime,endLabel,state.ongoing]);
  if(card.dataset.cardKey!==key){
    card.innerHTML=`
      <div class="next-card-top"><div class="label"><span class="next-status-dot" aria-hidden="true"></span>${caption}</div><span class="next-card-context">بتوقيت مصر</span></div>
      <div class="next-card-times"><div class="time">${esc(fmt(next.time))}</div><span class="next-end-time">إلى ${esc(endLabel)}</span></div>
      <div class="name">${esc(title)}</div>
      ${details?`<div class="meta">${esc(details)}</div>`:""}
      <div class="next-card-details"><span class="next-kind ${l.type==="teach"?"teach":"learn"}">${kind}</span><span>${esc(dailyDurationText(state.duration))}</span>${studentTime?`<span class="next-student-time">${esc(studentTime)}</span>`:""}</div>
      <div class="next-card-footer"><div class="next-countdown"><small>${state.ongoing?"الوقت المتبقي بحسب الجدول":"تبدأ بعد"}</small><strong id="nextRemainingTime">—</strong></div><button type="button" class="next-card-action next-edit">تفاصيل الحصة</button></div>
      ${state.ongoing?`<progress class="next-class-progress" aria-label="الوقت المنقضي من الحصة حسب الجدول" max="${state.duration}" value="${state.elapsed}"></progress>`:""}`;
    card.querySelector(".next-edit").onclick=()=>openEdit(l.id);
    card.dataset.cardKey=key;
    if(hadFocus)card.querySelector(".next-edit").focus({preventScroll:true});
  }
  updateNextLessonClock(card,state);
}
function updateNextLessonClock(card,state){
  if(!card||!state)return;
  const seconds=Math.max(0,Math.round(state.remaining*60));
  const label=seconds<60?seconds+" ث":dailyDurationText(Math.ceil(seconds/60));
  const remaining=card.querySelector("#nextRemainingTime");
  if(remaining&&remaining.textContent!==label)remaining.textContent=label;
  const progress=card.querySelector(".next-class-progress");
  if(progress)progress.value=state.elapsed;
}

function dailyLessonEndLabel(occurrence){
  const end=mins(occurrence.time)+Math.max(0,Number(occurrence.lesson.duration||60)||0);
  const minute=end%1440;
  const label=fmt(String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0"));
  return end>=1440?label+" (+1 يوم)":label;
}
function renderTimeline(items=datedOccurrencesForDate(currentDateKey(),filtered())){
  const box=document.getElementById("timeline");
  box.dataset.statusKey=items.map(item=>occurrenceStatus(item)).join("|");
  if(!items.length){
    box.innerHTML='<div class="daily-empty"><strong>لا توجد حصص في هذا اليوم</strong><p>يمكنك إضافة موعد جديد أو تغيير التصفية.</p><button type="button" class="small-btn add-time" onclick="openQuickAddForToday()">＋ إضافة حصة</button></div>';
    return;
  }
  box.replaceChildren();
  const fragment=document.createDocumentFragment();
  items.forEach((o,i)=>{
    const l=o.lesson,status=occurrenceStatus(o),inactive=occurrenceIsInactive(o);
    const src=l.lessonSource==="center"?(l.centerName?"مركز: "+l.centerName:"مركز"):"خاص",srcColor=sourceColor(l),studentTime=studentTimeInline(o);
    const people=l.studentType==="group"?("مجموعة"+(l.groupStudents?.length?" · "+l.groupStudents.length+" طلاب":"")):"فردي";
    const title=l.name||"بدون اسم";
    const details=[o.subject||l.subject,l.platform].filter(Boolean).map(esc).join(" · ");
    const row=document.createElement("div");
    row.className="timeline-row"+(status==="ongoing"?" is-ongoing":"")+(status==="completed"||status==="free"?" is-finished":"");
    row.style.animationDelay=Math.min(i,5)*.035+"s";
    row.innerHTML=`
      <div class="t-time"><strong>${esc(fmt(o.time))}</strong><small>إلى ${esc(dailyLessonEndLabel(o))}</small></div>
      <article class="lesson ${l.type}${inactive?" session-inactive":""}" style="--source-color:${srcColor}">
        <div class="daily-lesson-main">
          <div class="daily-lesson-top">
            <button type="button" class="lesson-name daily-lesson-title" aria-label="فتح وتعديل الحصة: ${esc(title)}">${esc(title)}</button>
            <div class="daily-lesson-status">${sessionStatusButtonMarkup(o)}</div>
          </div>
          ${details?`<div class="lesson-meta">${details}</div>`:""}
          <div class="pills">
            <span class="pill ${l.type}">${l.type==="teach"?"أُدرِّس":"أدرس"}</span>
            <span class="pill">${esc(people)}</span>
            <span class="pill">${esc(src)}</span>
            <span class="daily-lesson-duration">${esc(String(l.duration||60))} دقيقة</span>
          </div>
          ${studentTime?`<div class="daily-lesson-student-time">${esc(studentTime)}</div>`:""}
        </div>
        <div class="actions daily-lesson-actions">
          <button type="button" class="icon-btn daily-copy" title="نسخ الحصة" aria-label="نسخ الحصة">⧉</button>
          <button type="button" class="icon-btn daily-edit" title="تعديل الحصة" aria-label="تعديل الحصة">✎</button>
        </div>
      </article>`;
    const card=row.querySelector(".lesson");
    card.addEventListener("click",event=>{if(!event.target.closest("button"))openEdit(l.id)});
    row.querySelector(".daily-lesson-title").addEventListener("click",()=>openEdit(l.id));
    if(typeof lessonRecaps!=="undefined"&&lessonRecaps?.eligible(o)){
      const recap=document.createElement("button");
      recap.type="button";recap.className="rc-row-link";recap.textContent="وقفنا فين؟";
      recap.onclick=()=>lessonRecaps.open(o,recap);
      row.querySelector(".daily-lesson-main").append(recap);
    }
    row.querySelector(".daily-copy").addEventListener("click",()=>copyLessonById(l.id));
    row.querySelector(".daily-edit").addEventListener("click",()=>openEdit(l.id));
    fragment.append(row);
  });
  box.append(fragment);
}

function renderSummary(all,today){
  const tn=dayNameForDateKey(today);
  document.getElementById("totalCount").textContent=all.length;
  document.getElementById("teachCount").textContent=all.filter(o=>o.lesson.type==="teach").length;
  document.getElementById("learnCount").textContent=all.filter(o=>o.lesson.type==="learn").length;
  document.getElementById("todayMini").textContent=all.filter(o=>o.day===tn).length;
}

function renderWeekBars(occ,today){
  const box=document.getElementById("weekBars"),tn=dayNameForDateKey(today);
  const data=days.map(day=>({day,count:occ.filter(o=>o.day===day).length}));
  const max=Math.max(1,...data.map(x=>x.count));
  box.innerHTML=data.map(x=>`
    <div class="bar-row${x.day===tn?" is-today":""}">
      <b>${x.day}</b>
      <div class="track"><div class="fill" style="width:${x.count/max*100}%"></div></div>
      <span>${x.count}</span>
    </div>`).join("");
}

function weekHoursText(minutes){
  const hours=Math.round((Math.max(0,minutes)/60)*10)/10;
  return `${new Intl.NumberFormat("ar-EG",{maximumFractionDigits:1}).format(hours)} س`;
}
function renderWeekSmartSummary(occurrences){
  const box=document.getElementById("weekSmartSummary");if(!box)return;
  const active=(occurrences||[]).filter(item=>!occurrenceIsInactive(item));
  const teachMinutes=active.filter(item=>item.lesson.type==="teach").reduce((sum,item)=>sum+Number(item.lesson.duration||60),0);
  const learnMinutes=active.filter(item=>item.lesson.type==="learn").reduce((sum,item)=>sum+Number(item.lesson.duration||60),0);
  const dayCounts=days.map(day=>({day,count:active.filter(item=>item.day===day).length})).sort((a,b)=>b.count-a.count||days.indexOf(a.day)-days.indexOf(b.day));
  const busiest=dayCounts[0]||{day:"—",count:0};
  box.innerHTML=`
    <div class="week-summary-card"><small>حصص الأسبوع</small><strong>${active.length}</strong><span>${active.length?"المواعيد الفعلية في هذا الأسبوع":"لا توجد حصص"}</span></div>
    <div class="week-summary-card"><small>وقت التدريس</small><strong>${weekHoursText(teachMinutes)}</strong><span>${active.filter(item=>item.lesson.type==="teach").length} حصة أُدرِّس</span></div>
    <div class="week-summary-card"><small>وقت الدراسة</small><strong>${weekHoursText(learnMinutes)}</strong><span>${active.filter(item=>item.lesson.type==="learn").length} حصة أدرس</span></div>
    <div class="week-summary-card"><small>الأكثر ازدحامًا</small><strong>${busiest.count?esc(busiest.day):"—"}</strong><span>${busiest.count?`${busiest.count} حصة`:"الأسبوع هادئ"}</span></div>`;
}
function appendWeekGapControl(grid,time){
  if(!time)return;
  const gap=document.createElement("div"),button=document.createElement("button");
  gap.className="week-gap-control";gap.setAttribute("aria-hidden","false");
  button.type="button";button.setAttribute("aria-label",`إظهار صف الساعة ${fmt(time)}`);
  button.innerHTML=`<b aria-hidden="true">＋</b><small>${esc(fmt(time))}</small>`;
  button.onclick=()=>revealWeekTime(time);gap.appendChild(button);grid.appendChild(gap);
}
