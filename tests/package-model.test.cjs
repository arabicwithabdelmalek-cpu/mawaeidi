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
