"use strict";
// كل ميعاد في الأسبوع ممكن تكون له مدة خاصة بيه
const assert=require("node:assert/strict"),test=require("node:test"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.join(__dirname,"..");
const box={Intl,Date,console};box.window=box;box.globalThis=box;vm.createContext(box);
for(const f of ["schedule-time.js","lesson-model.js","session-state.js"])vm.runInContext(fs.readFileSync(path.join(root,f),"utf8"),box);
const {normalizeLesson,reviseSchedule,durationForSlot}=box.MawaeidiLessonModel,{datedOccurrencesForDate}=box.MawaeidiSessionState,{occurrenceHasEnded}=box.MawaeidiScheduleTime;
const plain=x=>JSON.parse(JSON.stringify(x));
const lesson=normalizeLesson({id:"r",name:"رسول",duration:15,schedules:[
  {day:"الاثنين",time:"22:00",duration:15,from:"2026-12-27"},{day:"الخميس",time:"21:00",duration:60,from:"2026-12-27"},{day:"الجمعة",time:"22:00",from:"2026-12-27"}]});

test("المدة بتتحفظ مع الميعاد، والميعاد اللي من غير مدة ياخد مدة الحصة",()=>{
  assert.deepEqual(plain(lesson.schedules.map(s=>s.duration??null)),[15,60,null]);
  assert.deepEqual(plain(lesson.schedules.map(s=>durationForSlot(lesson,s))),[15,60,15]);
  assert.equal(normalizeLesson({id:"b",duration:45,schedules:[{day:"الاثنين",time:"10:00",duration:5}]}).schedules[0].duration,undefined);
});
test("حصة كل يوم بتاخد مدة ميعادها، والمنقولة بتاخد مدة ميعادها الأصلي",()=>{
  const at=(d,L=lesson)=>datedOccurrencesForDate(d,[L])[0].duration;
  assert.deepEqual([at("2026-12-28"),at("2026-12-31"),at("2027-01-01")],[15,60,15]);
  const moved=normalizeLesson({...lesson,sessionRecords:[{id:"m",kind:"base",date:"2026-12-31",time:"21:00",status:"rescheduled",replacementId:"x"},
    {id:"x",kind:"replacement",date:"2027-01-02",time:"18:00",status:"default",sourceDate:"2026-12-31",sourceTime:"21:00"}]});
  assert.equal(at("2027-01-02",moved),60);
});
test("نهاية الحصة بتتحسب بمدة ميعادها",()=>{
  const o=datedOccurrencesForDate("2026-12-31",[lesson])[0];
  assert.equal(occurrenceHasEnded(o,"2026-12-31","21:30"),false);
  assert.equal(occurrenceHasEnded(o,"2026-12-31","22:01"),true);
});
test("تعديل مدة ميعاد ما بيغيّرش تاريخ بدايته، والميعاد المتشال بيفضل بمدته في الفايت",()=>{
  const opts={today:"2027-01-01",now:"10:00"};
  const longer=reviseSchedule(lesson,{...lesson,schedules:lesson.schedules.map(s=>s.day==="الاثنين"?{...s,duration:30}:s)},opts);
  assert.deepEqual(plain(longer.schedules[0]),{day:"الاثنين",time:"22:00",duration:30,from:"2026-12-27"});
  const less=reviseSchedule(lesson,{...lesson,schedules:lesson.schedules.filter(s=>s.day!=="الخميس")},opts);
  assert.equal(less.pastSchedules[0].duration,60);
});
