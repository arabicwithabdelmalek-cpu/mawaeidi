// مواعيدي — حالة التطبيق العامة، تحميل البيانات القديمة، وتفضيلات التنبيه المحفوظة على الجهاز.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function scheduledEvents(date){return currentFilter==="all"?eventsWorkspace?.forDate(date)||[]:[]}
function openAddChooser(addLesson,date,time){
  if(eventsWorkspace)eventsWorkspace.chooser(addLesson,date,time);
  else addLesson();
}
function resetStudentWorkspace(){lessonRecaps?.reset();eventsWorkspace?.reset();studentsWorkspace.reset();attendanceWorkspace?.reset()}

function makeId(){
  if(window.crypto&&typeof window.crypto.randomUUID==="function")return window.crypto.randomUUID();
  return `lesson-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
function textValue(value){return typeof value==="string"?value:""}
function validTimeZone(...args){return window.MawaeidiScheduleTime.validTimeZone(...args)}
function normalizeHiddenSessions(...args){return window.MawaeidiLessonModel.normalizeHiddenSessions(...args)}
function lessonStart(...args){return window.MawaeidiLessonModel.lessonStart(...args)}
function withLessonStart(...args){return window.MawaeidiLessonModel.withLessonStart(...args)}
function withExtraDay(...args){return window.MawaeidiLessonModel.withExtraDay(...args)}
function withoutExtraDay(...args){return window.MawaeidiLessonModel.withoutExtraDay(...args)}
function isExtraDay(...args){return window.MawaeidiLessonModel.isExtraDay(...args)}
function normalizeNotificationLeads(...args){return window.MawaeidiLessonModel.normalizeNotificationLeads(...args)}
function isNotificationLead(...args){return window.MawaeidiLessonModel.isNotificationLead(...args)}
function detailsForSlot(...args){return window.MawaeidiLessonModel.detailsForSlot(...args)}
function durationForSlot(...args){return window.MawaeidiLessonModel.durationForSlot(...args)}
function normalizeSessionRecords(...args){return window.MawaeidiLessonModel.normalizeSessionRecords(...args)}
function reviseSchedule(...args){return window.MawaeidiLessonModel.reviseSchedule(...args)}
function normalizeLesson(...args){return window.MawaeidiLessonModel.normalizeLesson(...args)}
function normalizeLessons(...args){return window.MawaeidiLessonModel.normalizeLessons(...args)}
function validDateKey(...args){return window.MawaeidiScheduleTime.validDateKey(...args)}
function loadLocalLessons(){
  try{
    const raw=localStorage.getItem(LEGACY_STORAGE_KEY);
    if(raw===null)return null;
    const parsed=JSON.parse(raw);
    return normalizeLessons(parsed);
  }catch(error){
    console.warn("تعذّر قراءة بيانات مواعيدي القديمة.",error);
    return [];
  }
}

let lessons=[];
let currentFilter="all";
let currentView="today";
let selectedWeekOffset=0;
let expandedWeekTimes=new Set();
let draggedWeekContext=null;
let activeWeekMoveContext=null;
let currentSection=new URLSearchParams(location.search).get("section")==="students"?"students":"schedule";
let editingId=null;
let lessonSaveInFlight=false;
let drawerReturnFocus=null;
let currentUser=null;
let cloudReady=false;
let authMode="signin";
let sessionSequence=0;
let loadingUserId=null;
let recoveryUser=null;
let lastCloudUpdatedAt=null;
let lastCloudLessons=null;
let realtimeChannel=null;
let refreshInFlight=false;
let saveInFlight=false;
let backupInFlight=false;
let backupStatusToastTimer=null;
function showBackupStatus(message,{error=false,persistent=false}={}){
  const status=document.getElementById("backupStatusToast");
  if(!status)return;
  clearTimeout(backupStatusToastTimer);
  status.textContent=message;
  status.classList.toggle("error",error);
  status.hidden=false;
  if(!persistent)backupStatusToastTimer=setTimeout(()=>{status.hidden=true},5500);
}
let pendingBackupRestorePlan=null;
let pendingRemoteRow=null;
let pendingScheduleConflict=null;
let lastAutoRefreshAt=0;
let deferredInstallPrompt=null;
let serviceWorkerRegistration=null;
let toolReturnFocus=null;
let notificationBusy=false;
let historySnapshots=new Map();
let activeSessionContext=null;
let worldClockInterval=null;
const worldTimelineRenderKeys=new WeakMap();
let worldClockSettings=null;
let worldClockBusy=false;
let worldClockRefreshRequest=null;
let worldClockLoadSequence=0;


function closeDataMenu(restoreFocus=false){
  const menu=document.getElementById("dataMenu");
  const wasOpen=Boolean(menu?.open);
  menu?.removeAttribute("open");
  if(restoreFocus&&wasOpen)menu?.querySelector("summary")?.focus();
}
function isStandalone(){return window.matchMedia?.("(display-mode: standalone)").matches||navigator.standalone===true}
function isIOS(){return /iphone|ipad|ipod/i.test(navigator.userAgent||"")||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)}
function vapidKeyIsConfigured(){return VAPID_PUBLIC_KEY&&!VAPID_PUBLIC_KEY.startsWith("__")}
function validNotificationLead(...args){return window.MawaeidiLessonModel.validNotificationLead(...args)}
function savedNotificationLeads(){
  try{
    const stored=localStorage.getItem(NOTIFICATION_LEADS_KEY);
    if(stored)return normalizeNotificationLeads(JSON.parse(stored));
    const legacy=localStorage.getItem(NOTIFICATION_LEAD_KEY);
    return legacy===null?[...DEFAULT_NOTIFICATION_LEADS]:normalizeNotificationLeads([legacy]);
  }catch{return [...DEFAULT_NOTIFICATION_LEADS]}
}
function rememberNotificationLeads(value){
  const leads=normalizeNotificationLeads(value);
  try{localStorage.setItem(NOTIFICATION_LEADS_KEY,JSON.stringify(leads))}catch{}
  return leads;
}
function notificationLeadText(value){
  const lead=validNotificationLead(value);
  if(lead===0)return "البداية مباشرة";
  if(lead===1440)return "يوم";
  const hours=Math.floor(lead/60),minutes=lead%60;
  const hourText=hours===1?"ساعة":hours===2?"ساعتين":hours+(hours<=10?" ساعات":" ساعة");
  return [hours?hourText:"",minutes?minutes+" دقيقة":""].filter(Boolean).join(" و");
}
function notificationLeadsText(value){
  const labels=normalizeNotificationLeads(value).map(notificationLeadText);
  return labels.length===1?labels[0]:labels.slice(0,-1).join("، ")+" و"+labels.at(-1);
}
function notificationLeadChoices(leads,inputClass="notification-lead",handler="saveNotificationLeads(this)"){
  const selected=new Set(normalizeNotificationLeads(leads));
  return [...new Set([60,30,15,10,5,...selected])].sort((a,b)=>b-a).map(value=>`<label class="lead-option"><input class="${inputClass}" type="checkbox" value="${value}" ${selected.has(value)?"checked":""} onchange="${handler}"><span>قبل ${notificationLeadText(value)}</span></label>`).join("");
}
function checkedNotificationLeads(selector){
  return [...new Set([...document.querySelectorAll(selector+":checked")]
    .map(input=>Number(input.value))
    .filter(isNotificationLead))]
    .sort((a,b)=>b-a);
}
