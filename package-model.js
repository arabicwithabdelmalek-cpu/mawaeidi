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
function packageInfo(lesson,today,opts){
  const b=lesson&&lesson.billing;
  if(!b||b.mode!=="package")return null;
  const occurrences=opts&&opts.occurrences,ended=(opts&&opts.ended)||(o=>o.date<today);
  if(typeof occurrences!=="function")return null;
  const sessions=[];let skipped=0;
  const hasSlots=(lesson.schedules||[]).length||lesson.pastSchedules?.length||lesson.singleSession||(lesson.sessionRecords||[]).some(r=>r.kind==="replacement");
  for(let i=0,d=b.start;hasSlots&&i<MAX_DAYS&&sessions.length<b.size;i++,d=addDays(d,1)){
    for(const o of occurrences(d,[lesson])){
      if(d===b.start&&b.startTime&&o.time<b.startTime)continue;
      const s=statusOf(o);
      if(SKIP.includes(s)){if(s!=="rescheduled")skipped++;continue}
      if(sessions.length<b.size)sessions.push(o);
    }
  }
  // الحصة اللي عدّت ولسه ما اتسجلتش «مستنية تسجيل»: ما بتتحسبش لحد ما تتسجل، أو لحد ما يعدّي عليها يومين (opts.ended)
  const waitingFn=opts&&opts.waiting;
  const used=sessions.filter(o=>USED.includes(statusOf(o))||(statusOf(o)==="default"&&ended(o))).length;
  const waiting=typeof waitingFn==="function"?sessions.filter(o=>statusOf(o)==="default"&&!ended(o)&&waitingFn(o)).length:0;
  const last=sessions[sessions.length-1]||null;
  return {size:b.size,start:b.start,used,waiting,left:Math.max(0,b.size-used),skipped,
    end:last&&sessions.length===b.size?last.date:"",endTime:last&&sessions.length===b.size?last.time:"",
    finished:used>=b.size,sessions:sessions.map(o=>({date:o.date,time:o.time}))};
}
function sessionNumber(info,date,time){
  if(!info)return 0;
  const i=info.sessions.findIndex(s=>s.date===date&&s.time===time);
  return i<0?0:i+1;
}
// تجديد الباقة يبدأ بعد آخر حصة في القديمة، حتى لو فيه ميعاد تاني في نفس اليوم.
function renewBilling(lesson,info,size,today){
  const b=lesson.billing;
  const end=info&&info.end?info.end:today;
  const history=(b.history||[]).concat([{start:b.start,end,size:b.size}]).slice(-24);
  // Two appointments can share the boundary day. Never consume the old slot twice.
  const state=root.MawaeidiSessionState;
  const next=info?.endTime&&state?.datedOccurrencesForDate(end,[lesson])
    .find(o=>o.time>info.endTime&&!SKIP.includes(statusOf(o)));
  return {mode:"package",size:Math.round(Number(size))||b.size,
    ...(next?{start:end,startTime:next.time}:{start:addDays(end,1)}),history};
}
root.MawaeidiPackage=Object.freeze({packageInfo,sessionNumber,renewBilling,addDays});
})(typeof window!=="undefined"?window:globalThis);
