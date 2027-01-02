"use strict";
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");
const state=global.MawaeidiSessionState;
require("../v2/student-link.js");
const window={MawaeidiStudentLink:global.MawaeidiStudentLink};
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),{window,console,setTimeout,clearTimeout});
const A=window.V2A;
const component=(state={})=>({state,setState(patch){Object.assign(this.state,patch)}});
const today="2026-12-10";
const addDays=(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10);
const dayName=d=>new Intl.DateTimeFormat("ar-EG",{weekday:"long",timeZone:"UTC"}).format(new Date(d));
const lesson={id:"l",type:"teach",studentType:"individual",duration:45,name:"سارة",schedules:[],sessionRecords:[]};
const session=(date,status,attendanceKind)=>({lesson,date,time:"10:00",kind:"base",record:{status,attendanceKind}});
const daily={
  "2026-11-30":[session("2026-11-30","completed")],
  "2026-12-03":[session("2026-12-03","completed")],
  "2026-12-05":[session("2026-12-05","default")],
  "2026-12-06":[session("2026-12-06","cancelled_counted","paid")],
  "2026-12-07":[session("2026-12-07","completed")],
  "2026-12-08":[session("2026-12-08","cancelled_unpaid")],
  "2026-12-09":[session("2026-12-09","rescheduled")],
  [today]:[session(today,"cancelled_counted")],
  "2026-12-12":[session("2026-12-12","default")],
};
const H={
  ready:()=>true,params:()=>({id:"s"}),today:()=>today,nowTime:()=>"11:30",userName:()=>"علي",
  occurrences:key=>daily[key]||[],lessons:()=>[lesson],students:()=>[{id:"s",first_name:"سارة"}],
  studentsReady:()=>true,followups:async()=>[],studentTime:()=>null,
  rawStatus:o=>o.record.status,status:o=>o.record.status,started:o=>o.date<=today,ended:o=>o.date<=today,
  inactive:state.occurrenceIsInactive,attendanceMonth:async()=>[],addDays,dayName,rememberDay(){},
  buildLesson:l=>l,lessonConflicts:()=>[]
};
require("./helpers/month-rolls.cjs")(H);
const view=(name,c=component())=>A[name](c,{},H);
async function test(){
  const desktop=view("desktop");
  assert.match(desktop.rateText,/67%/);
  assert.doesNotMatch(desktop.summary,/مفيش حصص/);
  for(const name of ["month","desk-month"]){
    const m=view(name);
    assert.equal(m.mRate,"67%");assert.equal(m.mCancel,"2");assert.equal(m.agenda[0].s,"غاب");
  }
  for(const name of ["student-profile","desk-profile"])assert.equal(view(name).pPct,"67%");
  for(const name of ["att-report","desk-report"]){
    const r=view(name);
    assert.equal(r.studs[0].p,67);assert.equal(r.studs[0].c,"2 من 3");
    assert.equal(r.abs,"1");assert.equal(r.canc,"2");assert.equal(r.done,"2");
    assert.equal(r.topAbs[0].n,"سارة");assert.ok(r.rsRows.some(x=>x.r==="مستنية تسجيل"));
    const c=component({x_rep:"student"});
    const group={lessonId:"g",name:"الصف",records:[{session_date:today,students:Array.from({length:14},(_,i)=>({name:"طالب "+(i+1),status:"present"}))}]};
    H.rollMonth=()=>[group];
    const choices=view(name,c);assert.equal(choices.xRepStuds.length,15);
    choices.xRepStuds.at(-1).pick();assert.equal(view(name,c).rsName,"طالب 14");
    choices.onSearch({target:{value:"طالب 13"}});assert.equal(view(name,c).rsName,"طالب 13");
    assert.equal(view(name,c).xRepStuds.length,1);
    H.rollMonth=()=>[];
  }
  for(const name of ["home","desktop"]){
    const c=component();
    view(name,c).days.find(x=>x.num==="11").pick();
    const friday=view(name,c);
    assert.equal(friday.noRows,true);assert.equal(friday.noNext,false);
    assert.equal(friday.closestName,"سارة");assert.match(friday.weekLeft,/45/);
    friday.xQaToggle();
    view(name,c).quickNameSet({target:{value:"اختبار"}});
    view(name,c).quickTimeSet({target:{value:"18:15"}});
    let saved;
    H.addLesson=async raw=>{saved=raw;return raw};
    H.lessonConflicts=()=>[{}];await view(name,c).xQaSave();assert.equal(saved,undefined);
    H.lessonConflicts=()=>[];await view(name,c).xQaSave();
    assert.equal(saved.schedules[0].day,"الجمعة");assert.equal(saved.schedules[0].time,"18:15");
    assert.equal(view(name,c).xQaOpen,false);
  }
  const base={kind:"base",date:today,time:"10:00"};
  const paid=state.lessonWithSessionStatus(lesson,base,"cancelled_counted","","","ملاحظة","paid");
  const restored=global.MawaeidiLessonModel.normalizeLesson(JSON.parse(JSON.stringify(paid)));
  assert.equal(restored.sessionRecords[0].attendanceKind,"paid");
  assert.equal(restored.sessionRecords[0].note,"ملاحظة");
  const absent=state.lessonWithSessionStatus(paid,base,"cancelled_counted");
  assert.equal(absent.sessionRecords[0].attendanceKind,undefined);
  const moved=state.lessonWithSessionStatus(lesson,base,"rescheduled","2026-12-11","12:00");
  const replacement={kind:"replacement",recordId:moved.sessionRecords[1].id};
  const excused=state.lessonWithSessionStatus(moved,replacement,"cancelled_unpaid","","","","excused");
  assert.equal(excused.sessionRecords[1].attendanceKind,"excused");
  assert.equal(state.lessonWithSessionStatus(excused,replacement,"completed").sessionRecords[1].attendanceKind,undefined);
}
test().then(()=>console.log("V2 attendance, complete roster, quick add, empty days and cancellation types passed.")).catch(e=>{console.error(e);process.exitCode=1});
