(function installPackageModel(root){
"use strict";
// باقة الحصص: بنمشي على مواعيد الحصة من أول يوم في الباقة لحد ما نعدّ عدد الحصص.
// الحصة اللي «اتلغت وما تتحسبش» أو «مجانية» ما بتتحسبش، فآخر الباقة بيتأخر لوحده.
// الحصة المنقولة بتتحسب في ميعادها الجديد.
const SKIP=["cancelled_unpaid","free","rescheduled"];
const USED=["completed","cancelled_counted"];
const MAX_DAYS=1100;
function addDays(key,n){const d=new Date(key+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function statusOf(o){return (o.record&&o.record.status)||"default"}
const counts=o=>!SKIP.includes(statusOf(o));
const isUsed=(o,ended)=>USED.includes(statusOf(o))||(statusOf(o)==="default"&&ended(o));
// حصص باقة معيّنة بالترتيب. pack={start,startTime?,size,end?}، و«end» للباقات القديمة بس
function packageSessions(lesson,pack,occurrences){
  const sessions=[];let skipped=0;
  const hasSlots=(lesson.schedules||[]).length||lesson.pastSchedules?.length||lesson.singleSession||(lesson.sessionRecords||[]).some(r=>r.kind==="replacement");
  for(let i=0,d=pack.start;hasSlots&&i<MAX_DAYS&&sessions.length<pack.size&&(!pack.end||d<=pack.end);i++,d=addDays(d,1)){
    for(const o of occurrences(d,[lesson])){
      if(d===pack.start&&pack.startTime&&o.time<pack.startTime)continue;
      if(!counts(o)){if(statusOf(o)!=="rescheduled")skipped++;continue}
      if(sessions.length<pack.size)sessions.push(o);
    }
  }
  return {sessions,skipped};
}
// أول حصة اتسجلت إنها اتاخدت (أو اتحسبت) بعد يوم معيّن. الباقة الجديدة بتبدأ منها بدل الصفر
function firstRecorded(lesson,after=""){
  return (lesson?.sessionRecords||[]).filter(r=>USED.includes(r.status)&&r.date>after).map(r=>r.date).sort()[0]||"";
}
function packageInfo(lesson,today,opts){
  const b=lesson&&lesson.billing;
  if(!b||b.mode!=="package")return null;
  const occurrences=opts&&opts.occurrences,ended=(opts&&opts.ended)||(o=>o.date<today);
  if(typeof occurrences!=="function")return null;
  const {sessions,skipped}=packageSessions(lesson,{start:b.start,startTime:b.startTime,size:b.size},occurrences);
  // الحصة اللي عدّت ولسه ما اتسجلتش «مستنية تسجيل»: ما بتتحسبش لحد ما تتسجل، أو لحد ما يعدّي عليها يومين (opts.ended)
  const waitingFn=opts&&opts.waiting;
  const used=sessions.filter(o=>isUsed(o,ended)).length;
  const waiting=typeof waitingFn==="function"?sessions.filter(o=>statusOf(o)==="default"&&!ended(o)&&waitingFn(o)).length:0;
  const last=sessions[sessions.length-1]||null,full=!!last&&sessions.length===b.size,finished=used>=b.size;
  // حصص اتدرست بعد ما الباقة خلصت ولسه ما اتجددتش
  const after=full?sessionsAfter(lesson,last,today,occurrences):[],extra=finished?after.filter(o=>isUsed(o,ended)||waitingFn?.(o)):[];
  return {size:b.size,start:b.start,used,waiting,left:Math.max(0,b.size-used),skipped,
    end:full?last.date:"",endTime:full?last.time:"",
    // going = المعلم سجّل بنفسه حصة بعد الآخر، يعني الطالب كمّل
    finished,going:after.some(o=>USED.includes(statusOf(o))),extra:extra.map(o=>({date:o.date,time:o.time})),sessions:sessions.map(o=>({date:o.date,time:o.time}))};
}
// الباقة خلصت والطالب كمّل: أول حصة اتسجلت بعدها بتبدأ باقة جديدة بنفس العدد لوحدها.
// حصة اتحسبت من غير ما حد يسجلها ما بتبدأش باقة، عشان الطالب اللي بطّل ما يتحسبش عليه حاجة.
// ولو اتراجع عن الحصة اللي بدأتها، الباقة الجديدة بتتشال والقديمة بترجع زي ما كانت.
function settle(lesson,today,opts){
  let next=lesson;
  for(let b=next.billing;b?.mode==="package"&&b.auto&&b.history?.length;b=next.billing){
    if(packageSessions(next,b,opts.occurrences).sessions.some(o=>USED.includes(statusOf(o))))break;
    const {end,...was}=b.history[b.history.length-1],history=b.history.slice(0,-1);
    next={...next,billing:{mode:"package",...was,...(history.length?{history}:{})}};
  }
  for(let i=0;i<24;i++){
    const info=packageInfo(next,today,opts);
    if(!info?.going)break;
    next={...next,billing:{...renewBilling(next,info,info.size,today),auto:true}};
  }
  return next;
}
function sessionsAfter(lesson,last,until,occurrences){
  const out=[];
  for(let i=0,d=last.date;i<MAX_DAYS&&d<=until;i++,d=addDays(d,1))
    for(const o of occurrences(d,[lesson]))if(counts(o)&&(d>last.date||o.time>last.time))out.push(o);
  return out;
}
function sessionNumber(info,date,time){
  if(!info)return 0;
  const i=info.sessions.findIndex(s=>s.date===date&&s.time===time);
  return i<0?0:i+1;
}
// مكان الحصة من الباقة الحالية: قبلها (old = كانت في باقة قديمة)، جوّاها، أو بعدها
function sessionPlace(billing,info,date,time){
  if(!billing||billing.mode!=="package"||!info)return "";
  if(sessionNumber(info,date,time))return "in";
  const before=date<billing.start||(date===billing.start&&!!billing.startTime&&time<billing.startTime);
  if(before)return (billing.history||[]).some(h=>date>=h.start&&date<=h.end)?"old":"before";
  return info.end&&(date>info.end||(date===info.end&&time>info.endTime))?"after":"skipped";
}
// تجديد الباقة يبدأ بعد آخر حصة في القديمة، حتى لو فيه ميعاد تاني في نفس اليوم.
function startAfter(lesson,end,endTime){
  // Two appointments can share the boundary day. Never consume the old slot twice.
  const next=endTime&&root.MawaeidiSessionState?.datedOccurrencesForDate(end,[lesson]).find(o=>o.time>endTime&&counts(o));
  return next?{start:end,startTime:next.time}:{start:addDays(end,1)};
}
const closed=(b,end)=>(b.history||[]).concat([{start:b.start,end,size:b.size,...(b.startTime?{startTime:b.startTime}:{}),...(b.auto?{auto:true}:{})}]).slice(-24);
function renewBilling(lesson,info,size,today){
  const b=lesson.billing,end=info&&info.end?info.end:today;
  return {mode:"package",size:Math.round(Number(size))||b.size,...startAfter(lesson,end,info?.endTime),history:closed(b,end)};
}
// التحويل من باقة لشهري أو «من غير»: الباقة بتدخل السجل لحد آخر حصة اتحسبت فيها
function closeBilling(lesson,today,now){
  const b=lesson?.billing,state=root.MawaeidiSessionState;
  if(b?.mode!=="package")return b?.history||[];
  const over=root.MawaeidiScheduleTime?.occurrenceHasEnded;
  const done=!state?[]:packageSessions(lesson,b,state.datedOccurrencesForDate).sessions.filter(o=>o.date<today||o.date===today&&over?.(o,today,now));
  return done.length?closed(b,done[done.length-1].date):b.history||[];
}
// تعديل حصة في باقة قديمة بعد ما اتجددت: لو بقت ما تتحسبش، آخر الباقة القديمة بيتأخر حصة والجديدة تبدأ بعدها
// (والعكس)، عشان الطالب ما يخسرش حصة ولا يكسب واحدة.
function shiftPackages(before,after){
  const b=after?.billing,state=root.MawaeidiSessionState;
  if(b?.mode!=="package"||!b.history?.length||!state||before?.billing?.start!==b.start||before.billing.history?.length!==b.history.length)return after;
  const walk=(lesson,p)=>packageSessions(lesson,{start:p.start,startTime:p.startTime,size:p.size},state.datedOccurrencesForDate).sessions;
  const old=b.history.concat([{start:b.start,size:b.size,...(b.startTime?{startTime:b.startTime}:{})}]),list=old.map(p=>({...p}));
  const begin=(p,s)=>{p.start=s.start;if(s.startTime)p.startTime=s.startTime;else delete p.startTime};
  for(let i=0;i<old.length-1;i++){
    const was=walk(before,old[i]),now=walk(after,list[i]),wasEnd=was[was.length-1],end=now[now.length-1];
    // الباقة اللي اتقفلت قبل ما تكمل بتفضل زي ما هي
    if(was.length<old[i].size||now.length<old[i].size||wasEnd.date!==old[i].end)continue;
    if(wasEnd.date===end.date&&wasEnd.time===end.time)continue;
    list[i].end=end.date;
    // اللي بعدها بتتحرك معاها، إلا لو كانت بادئة بعد فاصل ولسه بعيدة
    if(old[i+1].start===startAfter(before,wasEnd.date,wasEnd.time).start||list[i+1].start<=end.date)begin(list[i+1],startAfter(after,end.date,end.time));
  }
  const now=list.pop();
  return {...after,billing:{mode:"package",size:b.size,start:now.start,...(now.startTime?{startTime:now.startTime}:{}),...(b.auto?{auto:true}:{}),history:list}};
}
root.MawaeidiPackage=Object.freeze({packageInfo,packageSessions,isUsed,counts,sessionNumber,sessionPlace,firstRecorded,renewBilling,settle,closeBilling,shiftPackages,addDays});
})(typeof window!=="undefined"?window:globalThis);
