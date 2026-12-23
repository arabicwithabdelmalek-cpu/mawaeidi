"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");
const T=global.MawaeidiScheduleTime,M=global.MawaeidiLessonModel,S=global.MawaeidiSessionState;
const date="2026-12-20",time="10:00";
const group=M.normalizeLesson({id:"group",name:"أ",studentType:"group",schedules:[{day:T.dayNameForDateKey(date),time}],duration:60});
const session={date,time,sourceDate:date,sourceTime:time,revision:0};
let clock="09:59",fail=false;
const ctx={
  window:{MawaeidiSessionState:S,MawaeidiScheduleTime:{...T,occurrenceHasStarted:o=>T.occurrenceHasStarted(o,date,clock)}},
  scheduleWriteAllowed:()=>!ctx.saveInFlight,currentUser:{id:"user"},cloudReady:true,sessionSequence:1,lessons:[group],
  lastCloudLessons:[group],cloneBackupValue:structuredClone,saveInFlight:false,lastCloudUpdatedAt:"",
  cloud:{rpc:async(name,args)=>{
    assert.equal(name,"mawaeidi_save_attendance_roll");
    if(args.p_lessons)assert.equal(args.p_expected_lessons,ctx.lastCloudLessons);
    return {data:{status:fail?"conflict":"saved",revision:args.p_roll.revision,updated_at:"stamp"}};
  }}
};
vm.runInNewContext(fs.readFileSync(require.resolve("../app/10-session-status.js"),"utf8"),ctx);
const save=status=>ctx.saveAttendanceRoll("user","group",session,[{name:"ريم",status}],"");
const records=()=>ctx.lessons[0].sessionRecords;
(async()=>{
  await save("present");
  assert.equal(records().length,0,"an advance mark must not charge a future class");
  clock="10:01";
  fail=true;
  assert.equal((await save("present")).ok,false);
  assert.equal(session.revision,1);
  assert.equal(records().length,0);
  fail=false;
  await save("present");
  assert.equal(records()[0].status,"completed");
  assert.equal(records()[0].viaRoll,true);
  await save("absent");
  assert.equal(records().length,1);
  await save("");
  assert.equal(records().length,0,"undo only an automatically confirmed class");
  for(const status of ["free","cancelled_unpaid","cancelled_counted","completed"]){
    ctx.lessons=[S.lessonWithSessionStatus(group,{kind:"base",date,time},status)];
    await save("present");await save("");
    assert.equal(records()[0].status,status);
  }
  console.log("Attendance confirmation, retry, undo and explicit status precedence passed.");
})().catch(err=>{console.error(err);process.exitCode=1});
