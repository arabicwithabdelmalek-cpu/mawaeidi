const assert=require("assert");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");require("../package-model.js");
const {normalizeLesson}=globalThis.MawaeidiLessonModel,{datedOccurrencesForDate}=globalThis.MawaeidiSessionState,P=globalThis.MawaeidiPackage;
const day=k=>globalThis.MawaeidiScheduleTime.dayNameForDateKey(k);
// 2026-12-07 الاثنين، الحصة كل اتنين وخميس
const base={id:"l1",name:"فاطمة",schedules:[{day:day("2026-12-07"),time:"10:00"},{day:day("2026-12-10"),time:"10:00"}],billing:{mode:"package",size:4,start:"2026-12-07"}};
let L=normalizeLesson(base);
assert.deepEqual(L.billing,{mode:"package",size:4,start:"2026-12-07"});
assert.equal(normalizeLesson({...base,billing:{mode:"package",size:0,start:"2026-12-07"}}).billing,undefined);
assert.deepEqual(normalizeLesson({...base,billing:{mode:"monthly"}}).billing,{mode:"monthly"});
const opts=today=>({occurrences:datedOccurrencesForDate,ended:o=>o.date<today});
let i=P.packageInfo(L,"2026-12-12",opts("2026-12-12"));
assert.equal(i.used,2);assert.equal(i.left,2);assert.equal(i.end,"2026-12-17");
assert.equal(P.sessionNumber(i,"2026-12-14","10:00"),3);
// إلغاء ما اتحسبش بيأخر الآخر حصة
L=normalizeLesson({...base,sessionRecords:[{kind:"base",date:"2026-12-10",time:"10:00",status:"cancelled_unpaid"}]});
i=P.packageInfo(L,"2026-12-12",opts("2026-12-12"));
assert.equal(i.used,1);assert.equal(i.skipped,1);assert.equal(i.end,"2026-12-21");
// إلغاء بيتحسب ما بيأخرش
L=normalizeLesson({...base,sessionRecords:[{kind:"base",date:"2026-12-10",time:"10:00",status:"cancelled_counted"}]});
i=P.packageInfo(L,"2026-12-12",opts("2026-12-12"));
assert.equal(i.used,2);assert.equal(i.end,"2026-12-17");
// خلصت وبعدين تجديد
L=normalizeLesson(base);i=P.packageInfo(L,"2026-12-20",opts("2026-12-20"));
assert.ok(i.finished);
const nb=normalizeLesson({...base,billing:P.renewBilling(L,i,8,"2026-12-20")}).billing;
assert.deepEqual(nb,{mode:"package",size:8,start:"2026-12-18",history:[{start:"2026-12-07",end:"2026-12-17",size:4}]});
// شهري = مفيش باقة
assert.equal(P.packageInfo(normalizeLesson({...base,billing:{mode:"monthly"}}),"2026-12-12",opts("2026-12-12")),null);
console.log("package-model ok");
// «مستنية تسجيل»: الحصة اللي عدّت ومحدش سجّلها ما بتتحسبش لحد ما يعدّي عليها يومين
{
  const L2=normalizeLesson(base);
  const i2=P.packageInfo(L2,"2026-12-12",{occurrences:datedOccurrencesForDate,ended:o=>o.date<="2026-12-08",waiting:o=>o.date<"2026-12-12"});
  assert.equal(i2.used,1);assert.equal(i2.waiting,1);assert.equal(i2.left,3);
}
// الإيقاف: الحصة بتختفي في فترة الإيقاف (إلا المتسجلة)، والباقة بتتجمد
{
  const paused=normalizeLesson({...base,pauses:[{from:"2026-12-10",to:"2026-12-13"}],sessionRecords:[{kind:"base",date:"2026-12-10",time:"10:00",status:"completed"}]});
  assert.deepEqual(paused.pauses,[{from:"2026-12-10",to:"2026-12-13"}]);
  assert.equal(datedOccurrencesForDate("2026-12-10",[paused]).length,1,"recorded lesson stays");
  const free=normalizeLesson({...base,pauses:[{from:"2026-12-14",to:""}]});
  assert.equal(datedOccurrencesForDate("2026-12-14",[free]).length,0);
  assert.equal(datedOccurrencesForDate("2027-01-04",[free]).length,0);
  assert.equal(datedOccurrencesForDate("2026-12-10",[free]).length,1);
  const pi=P.packageInfo(free,"2026-12-12",opts("2026-12-12"));
  assert.equal(pi.end,"","frozen package has no end while paused");
  assert.equal(normalizeLesson({...base,pauses:[{from:"bad",to:""}]}).pauses,undefined);
  assert.equal(normalizeLesson({...base,pauses:[{from:"2026-12-10",to:"2026-12-01"}]}).pauses,undefined);
}
console.log("package pauses ok");
// الباقة القديمة بعد التجديد
{
  const {lessonWithSessionStatus}=globalThis.MawaeidiSessionState,M=globalThis.MawaeidiLessonModel;
  const mark=(l,date,status)=>lessonWithSessionStatus(l,{lessonId:"l1",date,time:"10:00",kind:"base"},status);
  const first=normalizeLesson(base),done=P.packageInfo(first,"2026-12-20",opts("2026-12-20"));
  const renewed=normalizeLesson({...base,billing:P.renewBilling(first,done,4,"2026-12-20")});
  // حصة قديمة بقت ما تتحسبش: القديمة بتكمّل بالحصة اللي بعدها، والجديدة بتبدأ بعدها (الطالب ما بيخسرش حصة)
  const shifted=mark(renewed,"2026-12-10","cancelled_unpaid");
  assert.deepEqual(shifted.billing,{mode:"package",size:4,start:"2026-12-22",history:[{start:"2026-12-07",end:"2026-12-21",size:4}]});
  // ولو رجعت اتحسبت، كل حاجة بترجع مكانها
  assert.deepEqual(mark(shifted,"2026-12-10","completed").billing,renewed.billing);
  // غاب وتتحسب زي اتدرست، فمفيش حاجة بتتحرك
  assert.deepEqual(mark(renewed,"2026-12-10","cancelled_counted").billing,renewed.billing);
  // تعديل حصة في الباقة الحالية ما بيغيّرش بدايتها
  assert.deepEqual(mark(renewed,"2026-12-21","cancelled_unpaid").billing,renewed.billing);
  // الباقة الجديدة بدأت بعد فاصل: بتفضل مكانها
  const gap=normalizeLesson({...renewed,billing:{...renewed.billing,start:"2027-01-04"}});
  assert.deepEqual(mark(gap,"2026-12-10","cancelled_unpaid").billing,{...gap.billing,history:[{start:"2026-12-07",end:"2026-12-21",size:4}]});
  // باقتين ورا بعض: التعديل بيمشي لحد الباقة الحالية
  const two=normalizeLesson({...base,billing:P.renewBilling(renewed,P.packageInfo(renewed,"2027-01-05",opts("2027-01-05")),4,"2027-01-05")});
  assert.deepEqual(mark(two,"2026-12-10","cancelled_unpaid").billing,{mode:"package",size:4,start:"2027-01-05",
    history:[{start:"2026-12-07",end:"2026-12-21",size:4},{start:"2026-12-22",end:"2027-01-04",size:4}]});
  // مكان الحصة من الباقة
  const at=(l,d)=>P.sessionPlace(l.billing,P.packageInfo(l,"2026-12-20",opts("2026-12-20")),d,"10:00");
  assert.deepEqual(["2026-12-03","2026-12-07","2026-12-17","2026-12-21"].map(d=>at(first,d)),["before","in","in","after"]);
  assert.deepEqual(["2026-12-03","2026-12-10","2026-12-21"].map(d=>at(renewed,d)),["before","old","in"]);
  // حصص بعد ما الباقة خلصت
  assert.deepEqual(P.packageInfo(first,"2026-12-25",opts("2026-12-25")).extra.map(x=>x.date),["2026-12-21","2026-12-24"]);
  assert.deepEqual(P.packageInfo(renewed,"2026-12-25",opts("2026-12-25")).extra,[]);
  // التحويل لشهري أو «من غير» ما بيمسحش سجل الباقات
  const monthly=M.reviseSchedule(renewed,{...renewed,billing:{mode:"monthly"}},{today:"2026-12-22"});
  assert.deepEqual(monthly.billing,{mode:"monthly",history:[{start:"2026-12-07",end:"2026-12-17",size:4},{start:"2026-12-18",end:"2026-12-21",size:4}]});
  const off=M.reviseSchedule(monthly,{...monthly,billing:undefined});
  assert.deepEqual(off.billing,{mode:"none",history:monthly.billing.history});
  assert.deepEqual(M.reviseSchedule(off,{...off,billing:{mode:"package",size:8,start:"2027-01-04"}}).billing.history,monthly.billing.history);
  // باقة ما اتدرسش فيها حاجة ما بتدخلش السجل
  assert.equal(M.reviseSchedule(first,{...first,billing:undefined},{today:"2026-12-07",now:"08:00"}).billing,undefined);
  // يوم بره المواعيد: بيتحسب من الباقة، وتغيير البداية ما بيمدّوش
  const extra=M.withExtraDay(normalizeLesson({...base,schedules:base.schedules.map(s=>({...s,from:"2026-12-07"}))}),"2026-12-06","18:00",{duration:30});
  assert.deepEqual(extra.pastSchedules,[{day:day("2026-12-06"),time:"18:00",duration:30,from:"2026-12-06",until:"2026-12-07"}]);
  assert.equal(M.lessonStart(extra),"2026-12-06");
  const o=datedOccurrencesForDate("2026-12-06",[extra])[0];
  assert.deepEqual([o.time,o.duration,datedOccurrencesForDate("2026-12-13",[extra]).length],["18:00",30,0]);
  assert.equal(M.withExtraDay(extra,"2026-12-06","18:00"),extra);
  assert.equal(M.withExtraDay(extra,"2026-12-07","10:00"),extra,"a regular slot is not added twice");
  const wider=M.withLessonStart(extra,"2026-11-30");
  assert.deepEqual(["2026-11-29","2026-11-30","2026-12-06","2026-12-13"].map(d=>datedOccurrencesForDate(d,[wider]).length),[0,1,1,0]);
  assert.equal(M.withLessonStart(extra,"2026-12-07").pastSchedules,undefined);
  assert.equal(M.withoutExtraDay(extra,"2026-12-06","18:00").pastSchedules,undefined);
  assert.equal(P.packageInfo({...extra,billing:{mode:"package",size:4,start:"2026-12-06"}},"2026-12-12",opts("2026-12-12")).end,"2026-12-14");
}
console.log("package history ok");
