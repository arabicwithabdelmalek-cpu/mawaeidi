"use strict";
// «اليوم» على الموبايل: الحصص الأول، وزرار واحد للخطوة الجاية
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");
const state=global.MawaeidiSessionState,store=new Map(),window={addEventListener(){}};
const sandbox=vm.createContext({window,console,setTimeout,clearTimeout,URL,crypto:require("node:crypto"),
  document:{addEventListener(){},querySelector(){return null}},
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
for(const f of ["screens","day-tools"])vm.runInContext(fs.readFileSync(require.resolve("../v2/"+f+".js"),"utf8"),sandbox);
const today="2026-12-13",addDays=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const lesson=(time,x={},date=today,status="default")=>({date,time,kind:"base",record:{status},
  lesson:{id:date+time,name:"حصة "+time,studentType:"individual",duration:60,type:"teach",sessionRecords:[],...x}});
const min=t=>window.V2U.toMin(t);
function view(list,now="12:00",params={}){
  const calls=[];
  const H={ready:()=>true,user:()=>({id:"a"}),userName:()=>"علي",params:()=>params,today:()=>today,nowTime:()=>now,dayName:()=>"الأحد",addDays,studentTime:()=>null,
    occurrences:k=>list.filter(o=>o.date===k),lessons:()=>list.map(o=>o.lesson),eventsList:()=>[],rawStatus:state.occurrenceRawStatus,inactive:state.occurrenceIsInactive,
    started:o=>o.date<today||o.date===today&&o.time<=now,ended:o=>o.date<today||o.date===today&&min(o.time)+o.lesson.duration<=min(now),
    status:o=>H.started(o)&&!H.ended(o)?"ongoing":H.started(o)?H.rawStatus(o):"upcoming",
    rollWaiting:o=>o.lesson.studentType==="group"&&H.ended(o),go:(s,p)=>calls.push([s,p]),
    setStatus:async(cx,s)=>{calls.push([cx.time,s]);return true}};
  const c={state:{},setState(x){Object.assign(this.state,x)}};
  return {v:window.V2A.home(c,{},H),calls};
}
(async()=>{
  const link={platform:"https://zoom.us/j/1"};
  let {v,calls}=view([lesson("09:00"),lesson("10:00"),lesson("14:00",link)]);
  assert.equal(v.hasDock,true);assert.equal(v.dockName,"حصة 09:00");assert.equal(v.dockLabel,"اتدرست");
  await Promise.all([v.dockGo({}),v.dockGo({})]);
  assert.deepEqual(calls,[["09:00","completed"]],"a double tap records one lesson only");
  assert.equal(v.daySummary,"3 حصص · فاضل 1");
  v=view([lesson("09:00"),lesson("11:30",link)]).v;assert.equal(v.dockLabel,"دخول الحصة","the running lesson comes first");
  v=view([lesson("09:00"),lesson("12:10",link)]).v;assert.equal(v.dockLabel,"دخول الحصة","a lesson about to start comes first");
  v=view([lesson("09:00"),lesson("12:10")]).v;assert.equal(v.dockLabel,"اتدرست","nothing to join, so recording stays first");
  v=view([lesson("14:00")]).v;assert.equal(v.dockName,"حصة 14:00");assert.match(v.dockNote,/^القادمة/);
  const g=view([lesson("09:00",{studentType:"group",groupStudents:["أ","ب"]})]);
  assert.equal(g.v.dockLabel,"سجّل الكشف");g.v.dockGo({});assert.equal(g.calls[0][0],"attendance");
  v=view([lesson("18:00",{},addDays(today,-1))]).v;assert.equal(v.dockLabel,"اتدرست","yesterday's lesson is still offered");
  assert.equal(view([]).v.hasDock,false);
  assert.equal(view([lesson("09:00")],"12:00",{d:addDays(today,1)}).v.hasDock,view([lesson("09:00")],"12:00",{d:addDays(today,1)}).v.isToday,"only on today");
  const s=fs.readFileSync(require.resolve("../v2/D-home.dc.html"),"utf8"),at=x=>{const i=s.indexOf(x);assert.ok(i>0,x);return i};
  const order=['class="day-bar"','class="day-mobile"','day-pending"','pkg-ended"','upcoming"','today-glance"','day-notes"','day-agenda"','class="day-dock"','aria-label="التنقل الرئيسي"'].map(at);
  assert.deepEqual(order,[...order].sort((a,b)=>a-b),"lessons first, the rest below, nothing removed");
  for(const k of ["nile-scene","day-metrics","day-strip","rc-target","dayFinished","hasTight","countdown","returnToday","customize"])at(k);
  console.log("Phone Today: lessons first, one next step, double tap guard passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
