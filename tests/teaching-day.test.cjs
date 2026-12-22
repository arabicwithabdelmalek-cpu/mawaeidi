"use strict";
const assert=require("node:assert/strict");
for(const path of ["schedule-time","lesson-model","session-state","package-model","teaching-day"])require("../"+path+".js");
const T=global.MawaeidiScheduleTime,S=global.MawaeidiSessionState,P=global.MawaeidiPackage;
const {normalizeLesson}=global.MawaeidiLessonModel;
const when=(date,time)=>T.wallTimeToInstant(date,time).getTime();
const first="2026-12-06",second="2026-12-13",third="2026-12-20";
let now=when("2026-12-22","13:44"),lessons=[];
const api=global.MawaeidiTeachingDay.create({account:()=>"teacher",lessons:()=>lessons,now:()=>now});
const occurrence=(lesson,date)=>S.datedOccurrencesForDate(date,[lesson])[0];
const make=(id,extra={})=>normalizeLesson({id,name:"مريم",type:"teach",studentIds:[id],duration:45,
  schedules:[{day:"الأحد",time:"13:00",from:first}],...extra});
const pkg=lesson=>P.packageInfo(lesson,T.currentDateKey(new Date(now)),{occurrences:S.datedOccurrencesForDate,ended:api.autoDone,waiting:api.awaiting});
global.MawaeidiV2={pkg};
const L=make("pkg",{billing:{mode:"package",start:first,size:3}});
lessons=[L];
const current=occurrence(L,third);
assert.equal(api.manual(),false);
assert.equal(api.deadline(current),now+60000);
assert.equal(pkg(L).used,2);
assert.equal(api.awaiting(current),true);
assert.equal(api.tasks().attendance.length,1);
assert.equal(api.tasks().attendance[0].deduction,true);
assert.equal(api.tasks().packages.length,1);
const alert=api.tasks().attendance[0].detail;
assert.match(alert,/خصم تلقائي بعد 1 د/);
assert.equal(api.waiting(),api.waiting(),"reuse one backlog per minute");
now+=60000;
assert.equal(api.awaiting(current),false);
assert.equal(pkg(L).used,3);
assert.equal(api.tasks().attendance.length,0);
assert.equal(api.tasks().packages.length,0);
// Switch before the third deadline. Keep the first two deductions and
// don't silently collect a manual session on a later switch back.
const manual={at:now-30000,manual:true};
api.setPolicy([manual]);
assert.equal(api.autoDone(current),false);
assert.equal(pkg(L).used,2);
assert.equal(api.tasks().attendance[0].deduction,false);
now=when("2026-12-31","12:00");
assert(api.waiting().has(third));
assert.equal(pkg(L).waiting,1);
api.setPolicy([manual,{at:now,manual:false}]);
assert(!api.manual());assert(api.awaiting(current));assert(api.requiresConfirmation(current));
api.setPolicy([manual]);assert(!api.manual(),"ignore a late response from another tab");
now=when("2027-01-06","12:00");
assert(api.autoDone(occurrence(L,"2027-01-03")));
assert(api.awaiting(current));
const context={date:third,time:"13:00",kind:"base"};
const done=S.lessonWithSessionStatus(L,context,"completed","","","");
assert.equal(pkg(done).used,3);
for(const status of ["cancelled_unpaid","free","cancelled_counted"]){
  const updated=S.lessonWithSessionStatus(L,context,status,"","","");
  assert(!api.awaiting(occurrence(updated,third)));
  assert.equal(pkg(updated).used,status==="cancelled_counted"?3:2);
}
const moved=S.lessonWithSessionStatus(L,context,"rescheduled","2027-01-07","13:00","");
assert(!api.awaiting(occurrence(moved,third)));
assert(!api.autoDone(occurrence(moved,"2027-01-07")));
const miss=date=>({kind:"base",date,time:"13:00",status:"cancelled_counted"});
const a=make("a",{sessionRecords:[miss(first)]}),b=make("b",{sessionRecords:[miss(second)]});
lessons=[a,b];assert.equal(api.tasks().absence.length,0,"same name alone must not join histories");
lessons=[a,{...b,studentIds:["a"]}];assert.equal(api.tasks().absence.length,1);
lessons=[make("a",{sessionRecords:[miss(first),{...miss(second),status:"cancelled_unpaid",attendanceKind:"excused"}]})];
assert.equal(api.tasks().absence.length,1,"absence with an excuse is still a recorded absence");
for(const mark of [{...miss(second),attendanceKind:"paid"},{...miss(second),status:"cancelled_unpaid"},{...miss(second),status:"completed"},{...miss(second),status:"free"}]){
  lessons=[make("a",{sessionRecords:[miss(first),mark]})];assert.equal(api.tasks().absence.length,0);
}
api.reset();assert.equal(api.revision,0);assert.equal(api.manual(),false);assert(api.autoDone(current));
console.log("Teaching day policy, deadline boundaries, older manual tasks, package history and linked absences passed.");
