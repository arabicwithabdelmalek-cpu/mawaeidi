"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");
const state=global.MawaeidiSessionState;
const store=new Map();
const window={addEventListener(){}};
const sandbox=vm.createContext({
  window,console,setTimeout,clearTimeout,crypto:require("node:crypto"),
  document:{addEventListener(){},querySelector(){return null}},
  localStorage:{getItem:key=>store.get(key)??null,setItem:(k,v)=>store.set(k,v)}
});
for(const file of ["screens","day-tools"])
  vm.runInContext(fs.readFileSync(require.resolve("../v2/"+file+".js"),"utf8"),sandbox);
const {sunlight,preferences}=window.V2Day;
for(const [day,rise,set] of [["2026-06-21",354,1199],["2026-12-21",407,1019]]){
  const s=sunlight(day,720);
  assert.ok(Math.abs(s.rise-rise)<5&&Math.abs(s.set-set)<5,"Cairo civil time including DST");
  assert.equal(sunlight(day,s.rise-1).riverSky,"night");
  assert.equal(sunlight(day,s.rise).riverSky,"day");
  assert.equal(sunlight(day,s.rise+1).light,"dawn");
  assert.equal(sunlight(day,s.set-1).light,"dusk");
  assert.equal(sunlight(day,s.set).riverSky,"night");
  assert.equal(s.twilight,"0.000");
}
const bad=preferences({order:["pending","pending","notes"],motion:"false",space:"300",week:false});
assert.equal(bad.order.join(","),"pending,notes,agenda");
assert.equal(bad.motion,true);
assert.equal(bad.space,"auto");
assert.equal(bad.week,false);

const today="2026-12-13";
const addDays=(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10);
function lesson(time,duration=60,status="default"){
  return {date:today,time,kind:"base",record:{status},lesson:{id:time,name:"حصة "+time,
    studentType:"individual",duration,type:"teach",sessionRecords:[]}};
}
function fixture(list,events=[]){
  const lessons=list.map(o=>o.lesson);
  const H={owner:"first",ready:()=>true,user:()=>({id:H.owner}),userName:()=>"علي",params:()=>({}),
    today:()=>today,nowTime:()=>"11:30",dayName:()=> "الأحد",addDays,studentTime:()=>null,
    occurrences:key=>key===today?list:[],lessons:()=>lessons,eventsList:()=>events,
    rawStatus:state.occurrenceRawStatus,inactive:state.occurrenceIsInactive,
    started:o=>o.date<today||o.date===today&&o.time<="11:30",
    ended:o=>o.date<today||o.date===today&&window.V2U.toMin(o.time)+o.lesson.duration<=690,
    status:o=>H.started(o)&&!H.ended(o)?"ongoing":H.started(o)?H.rawStatus(o):"upcoming"};
  return H;
}
const component=()=>({state:{},setState(change){Object.assign(this.state,change)}});
for(const screen of ["home","desktop"]){
  const active=lesson("11:00",120),nested=lesson("12:00",20);
  const host=fixture([active,nested,lesson("12:40",60,"cancelled_unpaid"),lesson("13:00"),lesson("14:00")],
    [{date:today,time:"14:00",title:"كشف طبي"}]);
  const view=window.V2A[screen](component(),{},host);
  const [live,second,cancelled,adjacent,event]=view.visibleRows.filter(r=>r.isRow);
  assert.ok(live.live&&live.warning&&second.warning);
  assert.match(live.remaining,/1 س 30 د/);
  assert.equal(live.movable,false);
  assert.equal(second.movable,true);
  assert.equal(cancelled.movable,false);
  assert.equal(cancelled.warning,"");
  assert.equal(adjacent.warning,"");
  assert.match(event.warning,/كشف طبي/);
  assert.match(view.brief,/متداخلة/);
  assert.equal(view.days[6].count,4);
  assert.equal(view.cardOrder,"columns");
}
const student=lesson("14:00");
const records=student.lesson.sessionRecords;
function mark(before,status,attendanceKind){
  records.push({id:String(before),kind:"base",date:addDays(today,-before),time:"12:00",status,attendanceKind});
}
mark(30,"cancelled_counted","absent");mark(28,"cancelled_counted","paid");
mark(25,"cancelled_unpaid","excused");mark(8,"cancelled_counted","absent");
let host=fixture([student]);
const view=()=>window.V2A.home(c,{},host);
let c=component();
assert.equal(view().visibleRows.find(r=>r.isRow).absence,"");
mark(29,"cancelled_counted","absent");
c=component();
assert.match(view().visibleRows.find(r=>r.isRow).absence,/مرتين/);
assert.equal(view().cardOrder,"panorama");
view().noteChange({target:{value:"تحضير الدرس"}});
view().addNote();
const toggle=view().tasks[0].toggle;
host.owner="second";
assert.equal(view().tasks.length,0);
toggle();
host.owner="first";
assert.equal(view().tasks[0].text,"تحضير الدرس");
assert.equal(view().tasks[0].done,"false");
view().tasks[0].toggle();
c=component();
assert.equal(view().tasks[0].done,"true");
const key=[...store.keys()][0];
store.set(key,"{}");
view().tasks[0].toggle();
assert.equal(store.get(key),"{}");
assert.match(view().noteError,/صفحة تانية/);
console.log("Today controls, Cairo daylight, conflicts, attendance window and account-local notes passed.");
