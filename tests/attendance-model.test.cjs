"use strict";
const assert=require("node:assert/strict");
require("../schedule-time.js");
require("../lesson-model.js");
require("../session-state.js");
require("../attendance-model.js");

const {studentNames,monthlySessions,sessionCounts,summarize,weeklyAttendance,studentAbsences,needsRecording,attendanceRate}=globalThis.MawaeidiAttendanceModel;
const {normalizeLesson}=globalThis.MawaeidiLessonModel;
const {lessonWithSessionStatus}=globalThis.MawaeidiSessionState;

assert.deepEqual(studentNames(["محمد، عمر","كمال\n   نور","  "]),["محمد","عمر","كمال","نور"]);
const group={active_since:"2026-12-01"};
const lesson=normalizeLesson({id:"group",studentType:"group",groupStudents:["محمد","عمر"],schedules:[
  {day:"الأربعاء",time:"14:00"},{day:"السبت",time:"14:00"}
]});
const december={start:"2026-12-01",end:"2026-12-31"};
const original=monthlySessions({group,lesson,records:[],...december});
assert.equal(original.length,9);
assert.equal(original[0].date,"2026-12-02");
assert.equal(original[0].students.length,2);
assert.deepEqual(sessionCounts(original[0]),{present:0,excused:0,absent:0,unrecorded:2});
assert.equal(summarize(original,"2026-12-02").pending,1);

{
  // يوم متخفي: بيخرج من الأرقام، ومن غير ما يضيع
  const secret={...lesson,hiddenSessions:[{date:original[0].sourceDate,time:"14:00",reason:"unknown"}]};
  const shown=monthlySessions({group,lesson:secret,records:[],...december});
  assert.equal(shown.length,8);assert.equal(summarize(shown,"2026-12-02").pending,0);
  const only=monthlySessions({group,lesson:secret,records:[],...december,hidden:true});
  assert.equal(only.length,1);assert.equal(only[0].hiddenReason,"unknown");
  assert.equal(monthlySessions({group,lesson:secret,records:[],...december,hidden:"all"}).length,9);
}

const tracked={...original[0],students:original[0].students.map((student,index)=>({
  ...student,status:index?"excused":"present",note:index?"بعذر":""
}))};
assert.deepEqual(sessionCounts(tracked),{present:1,excused:1,absent:0,unrecorded:0});
const saved={source_date:tracked.date,source_time:"14:00:00",
  session_date:tracked.date,session_time:"14:00:00",topic:"مراجعة",students:tracked.students,revision:1};
const movedLesson=lessonWithSessionStatus(lesson,{
  date:tracked.date,time:tracked.time,kind:"base"
},"rescheduled","2027-01-02","16:00");
const evolved=lessonWithSessionStatus({...movedLesson,groupStudents:["كمال"]},{
  date:"2026-12-05",time:"14:00",kind:"base"
},"cancelled_counted");
const dec=monthlySessions({group,lesson:evolved,records:[saved],...december});
assert.equal(dec.some(session=>session.id===tracked.id),false);
assert.equal(summarize(dec,"2026-12-05").cancelled,1);
const cancelled=dec.find(session=>session.cancelled);
assert.equal(cancelled.status,"cancelled_counted");
assert.equal(cancelled.schedule.kind,"base");
const jan=monthlySessions({group,lesson:evolved,records:[saved],start:"2027-01-01",end:"2027-01-31"});
const moved=jan.find(session=>session.id===tracked.id);
assert.equal(moved.date,"2027-01-02");
assert.equal(moved.time,"16:00");
assert.equal(moved.topic,"مراجعة");
assert.deepEqual(moved.students.map(student=>student.name),["محمد","عمر"]);
assert.equal(summarize(jan,"2027-01-06").rate,50);
assert.equal(summarize(jan,"2027-01-06").complete,1);
assert.equal(summarize(jan,"2027-01-06").excused,1);
assert.equal(moved.schedule.kind,"replacement");
const cancelReplacement=lessonWithSessionStatus(evolved,moved.schedule,"cancelled_unpaid");
const afterCancel=monthlySessions({group,lesson:cancelReplacement,records:[saved],start:"2027-01-01",end:"2027-01-31"});
assert.equal(afterCancel.find(session=>session.id===tracked.id).status,"cancelled_unpaid");
assert.equal(summarize(afterCancel,"2027-01-06").cancelled,1);
assert.equal(summarize(afterCancel,"2027-01-06").present,0);
assert.equal(monthlySessions({group:{active_since:null},lesson,records:[saved],...december}).length,1);
assert.equal(monthlySessions({group,lesson:null,records:[saved],...december})[0].students.length,2);
const nextWeek={...tracked,date:"2026-12-09",students:[{...tracked.students[0],status:"absent",note:"ملاحظة خاصة بالأول"}]};
const reportingSessions=[tracked,original[1],nextWeek,{...tracked,date:"2026-12-16",cancelled:true}];
const reportWeeks=weeklyAttendance(reportingSessions);
assert.deepEqual(reportWeeks.map(week=>[week.start,attendanceRate(week)]),[["2026-11-30",50],["2026-12-07",0]]);
assert.deepEqual(studentAbsences(reportingSessions,tracked.students[1].id),[
  {date:tracked.date,time:tracked.time,status:"excused",note:"بعذر"}
]);
assert.deepEqual(studentAbsences(reportingSessions,tracked.students[0].id),[
  {date:"2026-12-09",time:tracked.time,status:"absent",note:"ملاحظة خاصة بالأول"}
]);
const rosterOnly=summarize([],"2026-12-01",["محمد","محمد"]);
assert.equal(rosterOnly.students.length,2);
assert.notEqual(rosterOnly.students[0].id,rosterOnly.students[1].id);
assert.equal(rosterOnly.rate,null);
assert.equal(needsRecording(original[0],"2026-12-02","13:00"),false);
assert.equal(needsRecording(original[0],"2026-12-02","14:00"),true);
console.log("Monthly attendance recurrence, moves, cancellations, roster history, and summary checks passed");
