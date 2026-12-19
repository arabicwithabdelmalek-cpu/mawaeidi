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
