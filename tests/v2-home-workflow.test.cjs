"use strict";
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");
const state=global.MawaeidiSessionState;
const window={};
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),{window,console,setTimeout,clearTimeout});
const A=window.V2A;
const component=(state={})=>({state,setState(patch){Object.assign(this.state,patch)}});
const today="2026-12-10";
const addDays=(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10);
const dayName=d=>new Intl.DateTimeFormat("ar-EG",{weekday:"long",timeZone:"UTC"}).format(new Date(d));
const friday=addDays(today,1);
function occurrence(time,duration=60,group=false){
  return {date:today,time,kind:"base",record:{status:"default"},
    lesson:{id:time,name:"حصة",duration,type:"teach",studentType:group?"group":"individual",sessionRecords:[]}};
}
function fixture(list,events=[]){
  const H={
    ready:()=>true,params:()=>({}),today:()=>today,nowTime:()=>"11:30",userName:()=>"علي",
    occurrences:key=>key===today?list:[],lessons:()=>list.map(o=>o.lesson),studentTime:()=>null,
    rawStatus:state.occurrenceRawStatus,status:o=>H.started(o)&&!H.ended(o)?"ongoing":o.record.status,
    started:o=>o.time<="11:30",ended:o=>window.V2U.toMin(o.time)+o.lesson.duration<=690,
    inactive:state.occurrenceIsInactive,eventsList:()=>events,addDays,dayName,rememberDay(){},
    go:(...args)=>{H.destination=args}
  };
  return H;
}
async function test(){
  for(const screen of ["home","desktop"]){
    const zone=fixture([]);
    for(const [time,sky,digits,period] of [
      ["00:02","night","12:02","صباحًا"],["05:59","night","5:59","صباحًا"],
      ["06:00","day","6:00","صباحًا"],["12:00","day","12:00","مساءً"],
      ["17:59","day","5:59","مساءً"],["18:00","night","6:00","مساءً"]
    ]){
      zone.nowTime=()=>time;
      const view=A[screen](component(),{},zone);
      assert.equal(view.riverSky,sky);
      assert.equal(view.clockDigits,digits);
      assert.equal(view.clockPeriod,period);
      assert.equal(view.isToday,true);
    }
    const individual=occurrence("08:00",45),study=occurrence("09:00",90);
    const ongoing=occurrence("11:00"),future=occurrence("15:00",30,true);
    const cancelled=occurrence("16:00"),moved=occurrence("17:00");
    study.lesson.type="learn";
    cancelled.record.status="cancelled_unpaid";
    moved.record.status="rescheduled";
    const metrics=A[screen](component(),{},fixture([individual,study,ongoing,future,cancelled,moved],
      [{time:"14:00",date:today,title:"زيارة"}]));
    assert.equal(metrics.slotCount,4);
    assert.equal(metrics.teachingTime,"2 س 15 د");
    assert.equal(metrics.totalTime,"3 س 45 د");
    assert.equal(metrics.doneCount,2);
    assert.equal(metrics.leftCount,2);
    assert.equal(metrics.pendingCount,1,"elapsed time does not mark attendance");
    const sunday="2026-12-27",student=occurrence("09:00"),sibling=occurrence("08:00");
    student.lesson.name=sibling.lesson.name="سارة";
    const agenda=fixture([]),day=component(),dashboard=()=>A[screen](day,{},agenda);
    agenda.today=()=>sunday;
    agenda.userName=()=>"Abdelmalek Adel";
    agenda.occurrences=key=>{
      if(key>sunday||key<addDays(sunday,-6))return [];
      return (key===sunday?[sibling,student]:[student]).map(o=>({...o,date:key}));
    };
    agenda.students=()=>[{id:"a",first_name:"سارة"},{id:"b",first_name:"سارة"}];
    assert.equal(dashboard().pendingList.length,2,"ambiguous names stay separate");
    agenda.students=()=>[{id:"a",first_name:"سارة"}];
    const model=dashboard();
    assert.equal(model.shortName,"Abdelmalek");
    assert.equal(model.pendingCount,8);
    assert.equal(model.pendingList.length,1);
    assert.equal(model.pendingList[0].sessions.length,8,"no four-slot truncation");
    model.pendingList[0].sessions.at(-1).go();
    assert.equal(agenda.destination[1].d,"2026-12-21");
    assert.equal(agenda.destination[1].l,student.lesson.id);
    assert.equal(model.restWeek.length,7);
    assert.equal(model.restWeek[0].key,"2026-12-28");
    assert.equal(model.restWeek[6].key,"2027-01-03");
    model.xQaToggle();
    dashboard().quickNameSet({target:{value:"مسودة الأحد"}});
    dashboard().restWeek[6].pick();
    assert.equal(dashboard().addDate,"2027-01-03");
    assert.equal(dashboard().isToday,false);
    assert.equal(dashboard().slotCount,0);
    dashboard().returnToday();
    assert.equal(dashboard().quickName,"مسودة الأحد");

    const list=[occurrence("09:00"),occurrence("10:00")];
    const H=fixture(list),c=component(),view=()=>A[screen](c,{},H);
    view().xQaToggle();view().quickNameSet({target:{value:"مسودة الخميس"}});
    view().days[4].pick();
    assert.equal(view().addDate,friday);assert.match(view().dateLabel,/الجمعة/);
    assert.equal(view().xQaOpen,false);
    view().xQaToggle();view().quickNameSet({target:{value:"مسودة الجمعة"}});
    view().days[3].pick();assert.equal(view().quickName,"مسودة الخميس");
    view().days[4].pick();assert.equal(view().quickName,"مسودة الجمعة");
    view().days[3].pick();assert.equal(view().addDate,today);
    const desktop=screen==="desktop";
    assert.equal(A[desktop?"desk-week":"week"](component({v2d:4}),{},H).addDate,friday);
    assert.equal(A[desktop?"desk-month":"month"](component({v2d:11}),{},H).addDate,friday);
    H.setStatus=async()=>false;
    await view().markPresent();assert.ok(view().hasMarkError&&view().askOpen&&!view().askDone);
    H.setStatus=async()=>{throw Error("offline")};
    await view().markAbsent();assert.ok(view().hasMarkError&&view().askOpen);
    let updates=0;
    H.setStatus=async(ctx,status)=>{
      ++updates;
      const o=list.find(o=>o.time===ctx.time);
      assert.equal(ctx.expectedStatus,o.record.status);
      if(status==="automatic")assert.equal(ctx.expectedKind,o.record.attendanceKind);
      o.record={status:status==="automatic"?"default":status,attendanceKind:status==="cancelled_unpaid"?"excused":""};
      return true;
    };
    const v=view();
    await Promise.all([v.markExcused(),v.markPresent()]);
    assert.equal(updates,1);assert.equal(list[1].record.status,"cancelled_unpaid");
    assert.ok(view().askDone&&view().askOpen&&!view().hasMarkError);
    const changed=list[1].record;
    list[1].record={status:"completed"};assert.equal(view().askDone,false);
    list[1].record=changed;
    let stopped=false;
    await view().undo({stopPropagation(){stopped=true}});
    assert.ok(stopped);assert.equal(list[1].record.status,"default");
    assert.ok(view().askOpen&&!view().askDone);
    const groups=fixture([occurrence("09:00",60,true),occurrence("11:00",60,true)]);
    const groupView=A[screen](component(),{},groups);
    assert.equal(groupView.allDone,false);
    for(const row of groupView.rows.filter(r=>r.isRow)){
      assert.ok(row.showAtt&&row.attLabel&&!row.showChip);
      row.att();assert.equal(groups.destination[0],"attendance");
    }
    const lessons=[occurrence("12:00",180),occurrence("12:30",30),occurrence("15:30")];
    const gap=(events=[])=>A[screen](component(),{},fixture(lessons,events));
    assert.equal(gap().hasGap,false);
    lessons[2].time="17:00";
    assert.equal(gap().hasGap,true);
    const personal=gap([{time:"15:40",date:today,title:"كشف"},{time:"08:00",date:friday,title:"مكالمة"}]);
    assert.equal(personal.hasGap,false);
    assert.match(personal.restWeek[0].title,/مكالمة/);
    assert.notEqual(personal.days[4].dot,"transparent");
  }
  console.log("Home day selection, drafts, attendance, undo, group actions and free time passed.");
}
test().catch(e=>{console.error(e);process.exitCode=1});

// Each long mobile form needs an actual scrolling surface. These screens do
// not have their own list viewport like Home or the weekly calendar.
function bridgeStyle(screen){
  const window={};
  window.parent=window;
  let css;
  const document={
    createElement:()=>({textContent:""}),head:{appendChild(el){css=el.textContent}},
    addEventListener(){},write(){}
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../v2/bridge.js"),"utf8"),{
    window,document,location:{pathname:"/v2/D-"+screen+".dc.html"},
    MutationObserver:class{observe(){}}
  });
  return css;
}
for(const name of ["month","lesson-form","student-profile","att-report","reminders","trash","backup"]){
  assert.match(bridgeStyle(name),/#v2root\.v2fixed\{overflow-y:auto!important/);
}
assert.match(bridgeStyle("lesson-form"),/\.lesson-save\{position:fixed/);
assert.match(fs.readFileSync(require.resolve("../v2/D-lesson-form.dc.html"),"utf8"),/class="lesson-save"/);
for(const name of ["home","week","desktop","desk-month"]){
  assert.doesNotMatch(bridgeStyle(name),/#v2root\.v2fixed\{overflow-y:auto!important/);
}
