(function installLessonModel(root){
"use strict";
const days=["الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت","الأحد"];
const TIME_RE=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const BACKUP_FORMAT="mawaeidi-backup";
const BACKUP_VERSION=3;
const MAX_BACKUP_LESSONS=2000;
const MAX_SESSION_RECORDS=5000;
const MAX_SESSION_NOTE_LENGTH=1000;
const DEFAULT_NOTIFICATION_LEAD=15;
const DEFAULT_NOTIFICATION_LEADS=[60,15];
// أي عدد دقايق من وقت الحصة نفسها لحد يوم كامل قبلها
const MAX_NOTIFICATION_LEAD=1440;
const MAX_NOTIFICATION_LEADS=5;
const MAX_SLOT_TEXT=120;
const SESSION_RECORD_STATUSES=["default","completed","cancelled_unpaid","cancelled_counted","free","rescheduled"];
// ليه الحصة ما اتدرستش، جنب «تتحسب ولا لأ» (الحالة نفسها): teacher أنا لغيتها، students الطلاب لغوا، absent غاب، excused غاب بعذر.
// paid = الطلاب لغوا وتتحسب. و«غاب» وتتحسب من غير سبب مكتوب، زي النسخ القديمة بالظبط.
const OUTCOME_KINDS={cancelled_counted:["paid","excused"],cancelled_unpaid:["excused","teacher","students","absent"]};
function textValue(value){return typeof value==="string"?value:""}
function validTimeZone(...args){return root.MawaeidiScheduleTime.validTimeZone(...args)}
function validDateKey(...args){return root.MawaeidiScheduleTime.validDateKey(...args)}
function makeId(){if(root.crypto&&typeof root.crypto.randomUUID==="function")return root.crypto.randomUUID();return `lesson-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;}
function cloneBackupValue(value){
  return JSON.parse(JSON.stringify(value));
}
// Number(null) and Number("") are 0, which is a real lead ("at the start"), so accept only actual numbers.
function isNotificationLead(value){
  if(typeof value==="string"?!value.trim():typeof value!=="number")return false;
  const lead=Number(value);
  return Number.isInteger(lead)&&lead>=0&&lead<=MAX_NOTIFICATION_LEAD;
}
function normalizeNotificationLeads(value,fallback=DEFAULT_NOTIFICATION_LEADS){
  const clean=list=>[...new Set((Array.isArray(list)?list:[list]).filter(isNotificationLead).map(Number))].sort((a,b)=>b-a).slice(0,MAX_NOTIFICATION_LEADS);
  const normalized=clean(value);
  return normalized.length?normalized:clean(fallback);
}
function validNotificationLead(value){
  return isNotificationLead(value)?Number(value):DEFAULT_NOTIFICATION_LEAD;
}
function normalizeSessionRecords(value){
  const records=[],ids=new Set(),baseKeys=new Set();
  for(const item of (Array.isArray(value)?value:[]).slice(0,MAX_SESSION_RECORDS)){
    if(!item||typeof item!=="object")continue;
    const kind=item.kind==="replacement"?"replacement":"base",date=textValue(item.date),time=textValue(item.time);
    if(!validDateKey(date)||!TIME_RE.test(time))continue;
    let status=SESSION_RECORD_STATUSES.includes(item.status)?item.status:"default";
    const note=textValue(item.note).trim().slice(0,MAX_SESSION_NOTE_LENGTH);
    if(kind==="base"&&status==="default"&&!note)continue;
    if(kind==="replacement"&&status==="rescheduled")status="default";
    const sourceDate=textValue(item.sourceDate),sourceTime=textValue(item.sourceTime);
    if(kind==="replacement"&&(!validDateKey(sourceDate)||!TIME_RE.test(sourceTime)))continue;
    const baseKey=`${date}|${time}`;
    if(kind==="base"&&baseKeys.has(baseKey))continue;
    let id=textValue(item.id);
    if(!/^[A-Za-z0-9_-]{1,120}$/.test(id))id=kind==="base"?`base-${date}-${time.replace(":","")}`:makeId();
    while(ids.has(id))id=makeId();
    ids.add(id);
    if(kind==="base")baseKeys.add(baseKey);
    const record={id,kind,date,time,status,updatedAt:textValue(item.updatedAt)||new Date().toISOString()};
    if(note)record.note=note;
    if(status==="completed"&&item.viaRoll===true)record.viaRoll=true;
    // Keep the scheduling/billing status compatible with older clients.
    if(OUTCOME_KINDS[status]?.includes(item.attendanceKind))record.attendanceKind=item.attendanceKind;
    if(kind==="base"&&status==="rescheduled"&&/^[A-Za-z0-9_-]{1,120}$/.test(textValue(item.replacementId)))record.replacementId=textValue(item.replacementId);
    if(kind==="replacement"){record.sourceDate=sourceDate;record.sourceTime=sourceTime}
    records.push(record);
  }
  const replacementIds=new Set(records.filter(item=>item.kind==="replacement").map(item=>item.id));
  const linkedReplacementIds=new Set(records.filter(item=>item.kind==="base"&&item.status==="rescheduled"&&replacementIds.has(item.replacementId)).map(item=>item.replacementId));
  return records.filter(item=>item.kind==="base"?(item.status!=="rescheduled"||linkedReplacementIds.has(item.replacementId)):linkedReplacementIds.has(item.id));
}
// الحساب: شهري، أو باقة عدد حصص من تاريخ معيّن (الباقة للحصة كلها، والمجموعة بتشاركها)
const DATE_KEY_RE=/^\d{4}-\d{2}-\d{2}$/;
// auto = الباقة دي بدأت لوحدها بعد ما اللي قبلها خلصت
const started=value=>value.auto===true?{auto:true}:{};
function normalizeBilling(value){
  if(!value||typeof value!=="object")return null;
  // سجل الباقات القديمة بيفضل حتى لو الحساب بقى شهري أو «من غير»
  const history=(Array.isArray(value.history)?value.history:[]).filter(h=>h&&DATE_KEY_RE.test(textValue(h.start))&&DATE_KEY_RE.test(textValue(h.end))&&Number(h.size)>=1&&Number(h.size)<=100)
    .slice(-24).map(h=>({start:h.start,end:h.end,size:Math.round(Number(h.size)),...(TIME_RE.test(h.startTime)?{startTime:h.startTime}:{}),...started(h)}));
  const kept=history.length?{history}:{};
  if(value.mode==="monthly")return {mode:"monthly",...kept};
  if(value.mode==="none")return history.length?{mode:"none",history}:null;
  if(value.mode!=="package")return null;
  const size=Math.round(Number(value.size)),start=textValue(value.start);
  if(!(size>=1&&size<=100)||!DATE_KEY_RE.test(start)||!validDateKey(start))return null;
  return {mode:"package",size,start,...(TIME_RE.test(value.startTime)?{startTime:value.startTime}:{}),...started(value),...kept};
}
// إيقاف الحصة (الطالب «واقف»): فترات من/لحد. «لحد» فاضية = لسه واقفة.
// الحصة في الفترة دي ما بتظهرش في الجدول ولا التنبيهات، والباقة بتتجمد.
function normalizePauses(value){
  if(!Array.isArray(value))return [];
  const out=value.filter(p=>p&&DATE_KEY_RE.test(textValue(p.from))&&validDateKey(p.from)&&(textValue(p.to)===""||(DATE_KEY_RE.test(textValue(p.to))&&validDateKey(p.to)&&p.to>=p.from)))
    .map(p=>({from:p.from,to:textValue(p.to),...(TIME_RE.test(p.fromTime)?{fromTime:p.fromTime}:{}),...(p.to&&TIME_RE.test(p.toTime)?{toTime:p.toTime}:{})})).sort((a,b)=>a.from.localeCompare(b.from)).slice(-24);
  // فترة واحدة بس مفتوحة (الأخيرة)
  return out.filter((p,i)=>p.to!==""||i===out.length-1);
}
// أيام متخفية من كشف الحضور: الحصة بتفضل في الجدول بحالتها، بس اليوم ما بيدخلش في أرقام الكشف.
const HIDDEN_REASONS=["cancelled","private","unknown"],MAX_HIDDEN_SESSIONS=400;
function normalizeHiddenSessions(value){
  const seen=new Set();
  return (Array.isArray(value)?value:[]).filter(h=>{
    if(!h||!validDateKey(textValue(h.date))||!TIME_RE.test(textValue(h.time)))return false;
    const key=h.date+"|"+h.time;if(seen.has(key))return false;
    seen.add(key);return true;
  }).slice(-MAX_HIDDEN_SESSIONS).map(h=>({date:h.date,time:h.time,reason:HIDDEN_REASONS.includes(h.reason)?h.reason:"private"}));
}
// أول يوم للحصة («بدأت من»). فاضي = ميعاد قديم من غير تاريخ بداية، يعني ظاهر في كل اللي فات.
function lessonStart(lesson){
  const from=[...(lesson?.schedules||[]),...(lesson?.pastSchedules||[])].map(s=>s.from||"").sort();
  return from[0]||"";
}
// حصة ليوم واحد بره المواعيد الأسبوعية: ميعاد بيبدأ وبيخلص في نفس اليوم، فكل النسخ القديمة بتفهمه
const nextDay=key=>root.MawaeidiScheduleTime.addDaysToDateKey(key,1);
const isExtraDay=s=>!!s?.from&&!!s.until&&s.until===nextDay(s.from);
function withExtraDay(lesson,date,time,details){
  if(!validDateKey(date)||!TIME_RE.test(textValue(time))||lesson.singleSession)return lesson;
  const day=root.MawaeidiScheduleTime.dayNameForDateKey(date),past=lesson.pastSchedules||[];
  if((lesson.schedules||[]).concat(past).some(s=>s.day===day&&s.time===time&&(!s.from||s.from<=date)&&(!s.until||date<s.until)))return lesson;
  return {...lesson,pastSchedules:past.concat({day,time,...slotDetails(details),from:date,until:nextDay(date)})};
}
function withoutExtraDay(lesson,date,time){
  const past=(lesson.pastSchedules||[]).filter(s=>!(isExtraDay(s)&&s.from===date&&s.time===time));
  if(past.length===(lesson.pastSchedules||[]).length)return lesson;
  return normalizeLesson({...lesson,pastSchedules:past,sessionRecords:(lesson.sessionRecords||[]).filter(r=>!(r.kind==="base"&&r.date===date&&r.time===time))});
}
// تغيير يوم البداية: لو أبدر، أول مواعيد الحصة بتمتد لحد اليوم ده. لو أحدث، اللي قبله بيختفي من الجدول.
function withLessonStart(lesson,start){
  if(!validDateKey(start)||lesson.singleSession)return lesson;
  const weekly=[...(lesson.schedules||[]),...(lesson.pastSchedules||[]).filter(s=>!isExtraDay(s))];
  const first=weekly.map(s=>s.from||"").sort()[0]||"",earlier=first&&start<first;
  const move=s=>(earlier?s.from===first:(s.from||"")<start)?{...s,from:start}:s;
  const past=(lesson.pastSchedules||[]).map(s=>isExtraDay(s)?s:move(s)).filter(s=>isExtraDay(s)?s.from>=start:s.from<s.until||!s.from);
  const next={...lesson,schedules:(lesson.schedules||[]).map(move)};
  if(past.length)next.pastSchedules=past;else delete next.pastSchedules;
  return next;
}
function validDuration(value){const n=Number(value);return Number.isFinite(n)&&n>=15&&n<=720?n:0}
// مادة أو شيخ أو مدة خاصة بالميعاد ده بس (فاضي = زي الحصة كلها)
function slotDetails(slot){
  const subject=textValue(slot?.subject).trim().slice(0,MAX_SLOT_TEXT),teacher=textValue(slot?.teacher).trim().slice(0,MAX_SLOT_TEXT);
  const duration=validDuration(slot?.duration);
  return {...(subject?{subject}:{}),...(teacher?{teacher}:{}),...(duration?{duration}:{})};
}
// مادة وشيخ ميعاد معيّن. لما المواد تبقى لكل يوم، lesson.subject بيبقى فيها كل المواد مع بعض
// (عشان النسخ القديمة)، فالميعاد اللي من غير مادة بيفضل من غير مادة.
function detailsForSlot(lesson,slot){
  const slots=[...(lesson?.schedules||[]),...(lesson?.pastSchedules||[])];
  const pick=key=>textValue(slot?.[key])||(slots.some(s=>textValue(s?.[key]))?"":textValue(lesson?.[key]).trim());
  return {subject:pick("subject"),teacher:pick("teacher"),duration:durationForSlot(lesson,slot)};
}
// مدة ميعاد معيّن: مدته هو، أو مدة الحصة كلها
function durationForSlot(lesson,slot){return validDuration(slot?.duration)||validDuration(lesson?.duration)||60}
// Keep old slots outside the editable weekly list. "until" is exclusive.
// Undated legacy slots retain their original range until explicitly changed.
function cleanSlots(slots,history=false){
  return (Array.isArray(slots)?slots:[]).filter(s=>s&&days.includes(s.day)&&TIME_RE.test(textValue(s.time))
    &&(!history||validDateKey(s.until))).map(s=>({day:s.day,time:s.time,...slotDetails(s),
      ...(validDateKey(s.from)?{from:s.from}:{}),...(history?{until:s.until}:{})}));
}
function reviseSchedule(previous,draft,{today=root.MawaeidiScheduleTime.currentDateKey(),now=root.MawaeidiScheduleTime.currentTimeKey(),start="",stop=""}={}){
  const next=normalizeLesson(draft);
  if(next.singleSession)return next;
  const old=previous?.schedules||[],history=cleanSlots(previous?.pastSchedules,true);
  const same=(a,b)=>a.day===b.day&&a.time===b.time;
  const tomorrow=root.MawaeidiScheduleTime.addDaysToDateKey(today,1);
  const passed=s=>s.day===root.MawaeidiScheduleTime.dayNameForDateKey(today)&&s.time<now;
  for(const slot of old){
    if(next.schedules.some(s=>same(s,slot)))continue;
    const until=[today,stop,passed(slot)?tomorrow:today].sort().pop();
    if(!slot.from||slot.from<until)history.push({...slot,until});
  }
  next.schedules=next.schedules.map(s=>{
    const kept=old.find(o=>same(s,o));
    if(kept)return {day:kept.day,time:kept.time,...slotDetails(s),...(kept.from?{from:kept.from}:{})};
    const since=validDateKey(start)?start:validDateKey(s.from)?s.from:today;
    const from=[today,since,previous&&passed(s)?tomorrow:today].sort().pop();
    return {day:s.day,time:s.time,...slotDetails(s),from};
  });
  if(history.length)next.pastSchedules=history;
  if(previous?.hiddenSessions&&!draft.hiddenSessions)next.hiddenSessions=normalizeHiddenSessions(previous.hiddenSessions);
  const had=previous?.billing;
  if(had&&next.type==="teach"){
    const pack=next.billing?.mode==="package";
    if(pack&&had.mode==="package"&&had.start===next.billing.start&&had.startTime&&!next.billing.startTime)next.billing.startTime=had.startTime;
    // الباقات القديمة ما بتتمسحش: لا لما الباقة تتغير، ولا لما الحساب يبقى شهري أو «من غير»
    const history=had.mode==="package"&&!pack?root.MawaeidiPackage?.closeBilling(previous,today,now)||had.history:next.billing?.history||had.history;
    if(history?.length)next.billing=normalizeBilling({mode:"none",...next.billing,history});
  }
  return next;
}
function normalizeLesson(item){
  const id=textValue(item.id);
  // Older clients retain IDs but strip fields they do not recognize on sync.
  // Never create a recurring schedule as a fallback for a dated lesson.
  const encoded=/^once-(\d{4}-\d{2}-\d{2})-(\d\d)(\d\d)-[\w-]+$/.exec(id);
  const single=item.singleSession??(encoded&&{date:encoded[1],time:encoded[2]+":"+encoded[3]});
  const once=!item.schedules?.length&&single&&validDateKey(textValue(single.date))&&TIME_RE.test(textValue(single.time));
  const reminderMode=item.reminderMode==="off"||item.reminderMode==="custom"?item.reminderMode:"default";
  return {
    id:/^[A-Za-z0-9_-]{1,120}$/.test(id)?id:makeId(),
    type:item.type==="learn"?"learn":"teach",
    studentType:item.studentType==="group"?"group":"individual",
    lessonSource:item.lessonSource==="center"?"center":"private",
    name:textValue(item.name),
    groupStudents:Array.isArray(item.groupStudents)?item.groupStudents.filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim()):[],
    // أرقام الطلاب المربوطين بالحصة (من سجل الطلاب). مش موجودة = الحصة لسه ما اتربطتش.
    ...(Array.isArray(item.studentIds)?{studentIds:[...new Set(item.studentIds.filter(x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,64}$/.test(x)))].slice(0,60)}:{}),
    studentTimeZone:validTimeZone(item.studentTimeZone)?textValue(item.studentTimeZone).trim():"",
    centerName:textValue(item.centerName),
    subject:textValue(item.subject),
    ...(textValue(item.teacher).trim()?{teacher:textValue(item.teacher).trim().slice(0,MAX_SLOT_TEXT*2)}:{}),
    duration:validDuration(item.duration)||60,
    platform:textValue(item.platform),
    repeat:once?"مرة واحدة":"أسبوعيًا",
    ...(once?{singleSession:{date:single.date,time:single.time}}:{}),
    reminderMode,
    ...(normalizeBilling(item.billing)?{billing:normalizeBilling(item.billing)}:{}),
    // حصة فردية من غير تسجيل حضور (مش موجودة = بتتسجل). المجموعة إعدادها في كشوف الحضور
    ...(item.attendance==="off"&&item.type!=="learn"&&item.studentType!=="group"?{attendance:"off"}:{}),
    ...(normalizePauses(item.pauses).length?{pauses:normalizePauses(item.pauses)}:{}),
    reminderLeads:normalizeNotificationLeads(item.reminderLeads,[DEFAULT_NOTIFICATION_LEAD]),
    // صوت المنبه للحصة دي بس (مش موجود = الصوت الأساسي بتاع الجهاز)
    ...(/^[a-z0-9-]{1,24}$/.test(textValue(item.reminderSound))?{reminderSound:item.reminderSound}:{}),
    notes:textValue(item.notes),
    sessionRecords:normalizeSessionRecords(item.sessionRecords),
    ...(normalizeHiddenSessions(item.hiddenSessions).length?{hiddenSessions:normalizeHiddenSessions(item.hiddenSessions)}:{}),
    ...(Array.isArray(item.pastSchedules)&&item.pastSchedules.length?{pastSchedules:cleanSlots(item.pastSchedules,true)}:{}),
    schedules:cleanSlots(item.schedules)
  };
}
function normalizeLessons(list){
  const seen=new Set();
  return (Array.isArray(list)?list:[]).filter(item=>item&&typeof item==="object").map(item=>{
    const lesson=normalizeLesson(item);
    while(seen.has(lesson.id))lesson.id=makeId();
    seen.add(lesson.id);
    return lesson;
  });
}
function parseScheduleBackupObject(obj){
  let source;
  if(Array.isArray(obj))source=obj;
  else if(obj&&obj.format===BACKUP_FORMAT&&[1,2,BACKUP_VERSION].includes(obj.version)&&Array.isArray(obj.lessons))source=obj.lessons;
  else if(obj&&obj.format==="mawaeidi-schedule"&&obj.version===1&&Array.isArray(obj.lessons))source=obj.lessons;
  else throw new Error("invalid_schedule_backup");
  if(source.length>MAX_BACKUP_LESSONS)throw new Error("too_many_lessons");
  if(source.some(item=>!item||typeof item!=="object"||Array.isArray(item)))throw new Error("invalid_lesson");
  const normalized=normalizeLessons(source);
  if(normalized.some(item=>!item.schedules.length&&!item.singleSession))throw new Error("invalid_schedule");
  return normalized;
}
function mergeBackupLessons(current,incoming){
  const merged=normalizeLessons(current);
  const positions=new Map(merged.map((lesson,index)=>[lesson.id,index]));
  let added=0;
  let updated=0;
  for(const lesson of incoming||[]){
    if(positions.has(lesson.id)){
      merged[positions.get(lesson.id)]=cloneBackupValue(lesson);
      updated++;
    }else{
      positions.set(lesson.id,merged.length);
      merged.push(cloneBackupValue(lesson));
      added++;
    }
  }
  return {lessons:normalizeLessons(merged),added,updated};
}
root.MawaeidiLessonModel=Object.freeze({normalizeHiddenSessions,lessonStart,withLessonStart,withExtraDay,withoutExtraDay,isExtraDay,isNotificationLead,detailsForSlot,durationForSlot,reviseSchedule,normalizeNotificationLeads,validNotificationLead,normalizeSessionRecords,normalizeLesson,normalizeLessons,parseScheduleBackupObject,mergeBackupLessons});
})(typeof window!=="undefined"?window:globalThis);
