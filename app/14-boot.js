// مواعيدي — تشغيل التطبيق: إنشاء مساحات العمل، المستمعات العامة، والمؤقتات. يُحمَّل آخرًا.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
// --- Workspaces and preferences that run app functions while loading (moved from the top of the old app-main.js) ---
const cloud=window.supabase?.createClient
  ?window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
    auth:{persistSession:true,autoRefreshToken:true,...(window.MawaeidiNative?.authStorage?{storage:window.MawaeidiNative.authStorage}:{})}
  })
  :null;
const lessonRecaps=window.MawaeidiRecaps?.create({
  cloud, account:()=>cloudReady&&!window.MawaeidiBackend?.view?currentUser?.id:null,
  lessons:()=>lessons, occurrences:datedOccurrencesForDate, inactive:occurrenceIsInactive,
  started:occurrenceHasStarted, timeLabel:fmt
});
const eventsWorkspace=window.MawaeidiEvents?.create({
  cloud, account:()=>cloudReady?currentUser?.id||null:null,
  wallTime:(date,time)=>wallTimeToInstant(date,time,SCHEDULE_TIMEZONE),
  dateLabel:formatSessionDate, timeLabel:fmt, openDialog:openToolDialog, closeDialog:closeToolDialog,
  notifyLabel:nativeAlarmAvailable()?"فعّل منبّه التطبيق من الأدوات عشان الموبايل يرن.":"فعّل الإشعارات من الأدوات عشان يوصلك التذكير.",
  onChange:()=>{renderWeek();renderMonth();queueNativeAlarmSync(true);}
});
const studentsWorkspace=window.MawaeidiStudents.create({
  root:document.getElementById("studentsView"),
  cloud
});
const attendanceWorkspace=window.MawaeidiAttendance?.create({
  view:document.getElementById("attendanceView"), cloud, saveRoll:saveAttendanceRoll,
  account:()=>cloudReady?currentUser?.id||null:null,
  lessons:()=>lessons, today:()=>currentDateKey(), bounds:monthBounds, monthLabel,
  dateLabel:formatSessionDate, timeLabel:fmt, openDialog:openToolDialog, closeDialog:closeToolDialog,
  openSchedule:()=>setSection("schedule"),
  openStatus:(occurrence, choice)=>openSessionStatus(occurrence.lesson.id,occurrence.date,occurrence.time,occurrence.kind,occurrence.recordId,choice),
  addGroup:()=>{setSection("schedule");openNew();document.getElementById("studentType").value="group";toggleFields()}
});
let weekTimeMode=savedWeekTimeMode();
let weekDensity=savedWeekDensity();
let recoveryLinkDetected=hasRecoveryMarker();

// --- Global listeners, timers and start-up ---
function keepToolDialogKeyboardFocus(event){
  if(event.key!=="Tab"||!document.getElementById("toolBackdrop").classList.contains("show"))return;
  const dialog=document.getElementById("toolDialog");
  const focusables=[...dialog.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
    .filter(el=>!el.hidden&&!el.closest("[hidden]")&&el.getClientRects().length);
  if(!focusables.length){event.preventDefault();dialog.focus({preventScroll:true});return}
  const first=focusables[0],last=focusables[focusables.length-1],current=document.activeElement;
  if(!dialog.contains(current)||current===dialog){
    event.preventDefault();(event.shiftKey?last:first).focus({preventScroll:true});
  }else if(event.shiftKey&&current===first){
    event.preventDefault();last.focus({preventScroll:true});
  }else if(!event.shiftKey&&current===last){
    event.preventDefault();first.focus({preventScroll:true});
  }
}
window.addEventListener("beforeunload",event=>{if(saveInFlight||(pendingScheduleConflict&&!pendingScheduleConflict.downloaded)){event.preventDefault();event.returnValue="";}});
document.addEventListener("keydown",e=>{
  if(document.getElementById("backupPasswordDialog")?.open||document.querySelector("dialog.rc-dialog[open]"))return;
  const conflictLayer=document.getElementById("scheduleConflictLayer");
  if(conflictLayer&&!conflictLayer.hidden){
    if(e.key==="Escape"){e.preventDefault();dismissScheduleConflict();return}
    if(e.key==="Tab"){
      const buttons=[...conflictLayer.querySelectorAll("button:not([disabled])")];
      const first=buttons[0],last=buttons[buttons.length-1];
      if(!first){e.preventDefault();return}
      if(e.shiftKey&&(document.activeElement===first||!conflictLayer.contains(document.activeElement))){
        e.preventDefault();last.focus();return;
      }
      if(!e.shiftKey&&(document.activeElement===last||!conflictLayer.contains(document.activeElement))){
        e.preventDefault();first.focus();return;
      }
      return;
    }
  }
  if(e.key==="Tab")keepToolDialogKeyboardFocus(e);
  if(e.key==="Escape"){
    if(document.getElementById("toolBackdrop").classList.contains("show")){closeToolDialog();return}
    if(document.getElementById("dataMenu")?.open){closeDataMenu(true);return}
    if(document.getElementById("authGate").classList.contains("hidden"))closeDrawer();
  }
  if(e.key==="Enter"&&!document.getElementById("authGate").classList.contains("hidden"))submitAuth();
});
document.addEventListener("click",e=>{
  const menu=document.getElementById("dataMenu");
  if(menu?.open&&!menu.contains(e.target))closeDataMenu();
});
document.addEventListener("visibilitychange",()=>{syncWorldClockTimer(true);refreshDailyOverviewClock();requestAutoRefresh()});
window.addEventListener("focus",()=>{refreshDailyOverviewClock();requestAutoRefresh()});
window.addEventListener("pageshow",refreshDailyOverviewClock);
let dailyOverviewDate="",dailyOverviewMinute="",dailyOverviewNext=null;
function refreshDailyOverviewClock(){
  if(document.visibilityState!=="visible"||currentSection!=="schedule"||!currentUser||!cloudReady)return;
  const now=new Date(),today=currentDateKey(now),minute=currentTimeKey(now);
  if(today===dailyOverviewDate&&minute===dailyOverviewMinute){
    const state=nextLessonCardState(dailyOverviewNext,mins(minute)+now.getUTCSeconds()/60);
    if(state)updateNextLessonClock(document.getElementById("nextCard"),state);
    return;
  }
  const changedDay=Boolean(dailyOverviewDate&&dailyOverviewDate!==today);
  dailyOverviewDate=today;dailyOverviewMinute=minute;
  if(changedDay){render();return}
  const items=datedOccurrencesForDate(today,filtered()),model=dailyOverviewModel(items,mins(minute));
  renderHeader(model,today,now);renderDailyDashboard(model);
  const timeline=document.getElementById("timeline");
  if(timeline&&!timeline.contains(document.activeElement)){
    const statusKey=items.map(item=>occurrenceStatus(item)).join("|");
    if(timeline.dataset.statusKey!==statusKey)renderTimeline(items);
  }
}
setInterval(()=>{refreshDailyOverviewClock();eventsWorkspace?.renderHome()},1000);
if(eventsWorkspace)setInterval(syncOneTimeEvents,60000);

window.addEventListener("mawaeidi-native-resume",async()=>{
  refreshDailyOverviewClock();
  if(window.MawaeidiNative?.isNative)await restoreNativeSession();
  refreshDailyOverviewClock();
  if(!nativeAlarmAvailable()||!currentUser||!cloudReady)return;
  await refreshFromCloud(true);
  queueNativeAlarmSync(true);
  refreshNotificationMenuStatus();
});
window.addEventListener("online",requestAutoRefresh);
window.addEventListener("online",()=>lessonRecaps?.refresh());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)lessonRecaps?.refresh()});
window.addEventListener("online",syncOneTimeEvents);
window.addEventListener("focus",syncOneTimeEvents);
document.addEventListener("visibilitychange",syncOneTimeEvents);
window.addEventListener("online",()=>{if(window.MawaeidiNative?.isNative)restoreNativeSession();});
window.addEventListener("offline",()=>{if(currentUser)setSync("error","غير متصل بالإنترنت")});
window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();
  deferredInstallPrompt=event;
  refreshInstallAction();
});
window.addEventListener("appinstalled",()=>{
  deferredInstallPrompt=null;
  refreshInstallAction();
});

let nativeSessionRestore=null;
function showNativeSessionRetry(message){
  showAuth();
  setAuthMessage(message,true);
  let button=document.getElementById("nativeSessionRetry");
  if(!button){
    button=document.createElement("button");
    button.type="button";
    button.id="nativeSessionRetry";
    button.className="auth-submit";
    button.textContent="إعادة الاتصال بالحساب";
    button.addEventListener("click",()=>restoreNativeSession());
    document.getElementById("authMessage").after(button);
  }
}
function restoreNativeSession(){
  if(!cloud||authMode!=="signin"||loadingUserId||!window.MawaeidiNative?.isNative)return Promise.resolve();
  if(nativeSessionRestore)return nativeSessionRestore;
  nativeSessionRestore=(async()=>{
    const sequence=sessionSequence;
    try{
      const {data,error}=await cloud.auth.getSession();
      if(sequence!==sessionSequence||authMode!=="signin")return;
      if(error)throw error;
      if(data.session?.user){
        if(!cloudReady||currentUser?.id!==data.session.user.id)await activateSession(data.session.user);
      }else if(!currentUser){
        document.getElementById("nativeSessionRetry")?.remove();
        showAuth();setAuthMessage("سجّل الدخول إلى حسابك.");
      }
    }catch(error){
      if(sequence!==sessionSequence||authMode!=="signin")return;
      if(cloudReady)setSync("error","تعذّر الاتصال؛ سنعيد المحاولة");
      else showNativeSessionRetry("تعذّر الاتصال بالحساب. تحقق من الإنترنت ثم أعد المحاولة.");
    }
  })().finally(()=>{nativeSessionRestore=null});
  return nativeSessionRestore;
}
async function initApp(){
  refreshInstallAction();
  registerAppWorker();
  render();
  if(!cloud){
    showAuth();
    setAuthMessage("تعذّر تحميل خدمة الحساب. تحقق من اتصال الإنترنت ثم حدّث الصفحة.",true);
    return;
  }
  cloud.auth.onAuthStateChange((event,session)=>{
    if(event==="PASSWORD_RECOVERY"&&session?.user){
      enterPasswordUpdate(session.user);
    }else if(event==="SIGNED_OUT"){
      setTimeout(()=>{
        stopRealtime();
        resetScheduleConflict();
        resetStudentWorkspace();
        resetWorldClockSync();
        sessionSequence++;loadingUserId=null;currentUser=null;cloudReady=false;lessons=[];editingId=null;
        recoveryUser=null;lastCloudUpdatedAt=null;lastCloudLessons=null;setAuthMode("signin");closeDrawer();closeToolDialog();updateNotificationMenuStatus(false);render();showAuth();setAuthMessage("سجّل الدخول للوصول إلى جدولك.");
      },0);
    }else if(event==="SIGNED_IN"&&session?.user&&authMode!=="update"){
      if(recoveryLinkDetected){enterPasswordUpdate(session.user);return}
      setTimeout(()=>activateSession(session.user),0);
    }
  });
  let data,error;
  try{({data,error}=await cloud.auth.getSession());}catch(cause){error=cause;}
  if(error){
    console.error("تعذّر قراءة جلسة مواعيدي.",error);
    if(window.MawaeidiNative?.isNative)showNativeSessionRetry("تعذّر الاتصال بالحساب. تحقق من الإنترنت ثم أعد المحاولة.");
    else {showAuth();setAuthMessage("تعذّر الاتصال بالحساب. حدّث الصفحة وحاول مرة أخرى.",true);}
    return;
  }
  if(data.session?.user){
    if(authMode==="update")return;
    if(recoveryLinkDetected)enterPasswordUpdate(data.session.user);
    else await activateSession(data.session.user);
  }else if(authMode!=="update"){
    showAuth();setAuthMessage("سجّل الدخول إلى حسابك.");
  }
}
initApp();
