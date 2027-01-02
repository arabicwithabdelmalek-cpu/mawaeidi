"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");
const monthRolls=require("./helpers/month-rolls.cjs");
const source=name=>fs.readFileSync(require.resolve("../v2/"+name+".js"),"utf8");
const session=global.MawaeidiSessionState;
const today="2026-12-10",previous="2026-12-03",ym="2026-12";
const tick=()=>new Promise(done=>setImmediate(done));
const component=(state={})=>({state,setState(patch){Object.assign(this.state,patch)}});
require("../v2/student-link.js");
const window={MawaeidiStudentLink:global.MawaeidiStudentLink};
vm.runInNewContext(source("screens"),{window,console,URL,setTimeout(){},clearTimeout(){}});
const view=(key,c,H)=>window.V2A[key](c,{},H);
const lesson={id:"A",name:"أحمد",type:"teach",studentType:"individual",duration:30,schedules:[{day:"الخميس",time:"10:00"}]};
const marked=session.lessonWithSessionStatus(lesson,{kind:"base",date:previous,time:"10:00"},"completed");
const moved={...marked,schedules:[{day:"الخميس",time:"12:00"}]};
const entries=[{id:"j",first_name:"جون"},{id:"a",first_name:"أحمد"},{id:"g",first_name:"سالم"}];
const roll=[{lessonId:"group",name:"صف",records:[{session_date:previous,session_time:"11:00",
 students:[{name:"أحمد",status:"present"},{name:"جون",status:"absent"},{name:"سالم",status:"absent"}]}]}];
const host={
 today:()=>today,nowTime:()=>"11:37",userName:()=>"تجربة",ready:()=>true,params:()=>({id:"j"}),
 lessons:()=>[moved],students:()=>entries,studentsReady:()=>true,studentTime:()=>null,followups:async()=>[],
 addDays:(date,n)=>new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10),
 dayName:global.MawaeidiScheduleTime.dayNameForDateKey,
 occurrences:d=>session.datedOccurrencesForDate(d,[moved]),ended:()=>true,started:()=>true,
 inactive:session.occurrenceIsInactive,status:session.occurrenceStatus,rawStatus:session.occurrenceRawStatus,
 eventsList:()=>[{id:"e",title:"اجتماع",date:today,time:"12:45"}],attendanceMonth:async()=>roll
};
async function reports(){
 const live=host.occurrences(previous);
 assert.equal(live.length,1);
 assert.equal(live[0].time,"12:00");
 for(const schedules of [marked.schedules,moved.schedules,[]]){
  const data={...moved,schedules},H={...host,lessons:()=>[data],occurrences:d=>session.datedOccurrencesForDate(d,[data])};
  const history=window.V2U.attendanceHistory(H,previous);
  assert.equal(history.filter(o=>o.record?.status==="completed"&&o.time==="10:00").length,1);
 }
 for(const name of ["att-report","desk-report"]){
  const c=component(),H=monthRolls({...host});
  let downloaded;
  H.downloadFile=text=>{downloaded=text;return true};
  H.attendanceMonth=async()=>{throw Error("offline")};
  const r=()=>view(name,c,H);
  assert.equal(r().reportLoading,true);
  await tick();
  assert.equal(r().reportError,true);
  assert.equal(r().reportReady,false);
  r().exCsv();assert.equal(downloaded,undefined);
  H.attendanceMonth=async()=>roll;
  r().reportRetry();assert.equal(r().reportLoading,true);
  await tick();
  assert.equal(r().reportReady,true);
  assert.equal(r().done,"2");
  assert.equal(r().abs,"2");
  assert.ok(r().studs.some(x=>x.n==="أحمد"&&x.p===100&&x.c==="1 من 1"));
  c.state.x_rep="student";
  r().xRepStuds.find(x=>x.l==="أحمد").pick();
  assert.equal(r().done,"2");assert.equal(r().abs,"0");
  assert.equal(r().rsPct,"100%");
  r().exCsv();assert.ok(downloaded.includes("حضر"));assert.ok(!downloaded.includes("غاب"));
  r().xRepStuds.find(x=>x.l==="جون").pick();
  assert.equal(r().done,"0");assert.equal(r().abs,"1");assert.equal(r().rsPct,"0%");
 }
 for(const name of ["student-profile","desk-profile"]){
  const c=component(),one=monthRolls({...host});view(name,c,one);await tick();
  assert.equal(view(name,c,one).pPct,"0%");
  const H={...one,students:()=>entries.concat({id:"other",first_name:"جون"})};
  assert.equal(view(name,c,H).pPct,"—","ambiguous names should not link by accident");
 }
 const clicked=[],H={...monthRolls({...host}),go:(n,p)=>clicked.push(p.t),
   occurrences:key=>key===today?["10:00","10:30"].map(time=>({lesson:{...lesson,id:time},date:key,time})):[]};
 const week=view("desk-week",component(),H);
 const cards=week.rows.flatMap(row=>row.cells||[]).flatMap(cell=>cell.cards);
 assert.equal(cards.length,2);cards.forEach(card=>card.open());
 assert.deepEqual(clicked,["10:00","10:30"]);
 for(const name of ["week","desk-week","month","desk-month","desktop","home"]){
   const model=view(name,component(),H);
   assert.equal(model.appointments[0].title,"اجتماع");
   if(name==="month"||name==="desk-month")assert.equal(model.mCount,"2");
 }
}
async function pagination(){
 let size,fail=false;
 const context={console,URLSearchParams,window:{innerWidth:390,addEventListener(){}},setInterval(){},render(){},
  lessons:[],sessionSequence:1,currentUser:{id:"owner"},cloudReady:true,monthBounds:()=>({start:"2026-12-01",end:"2026-12-31"}),
  cloud:{from:table=>({
   select(){return this},eq(field,id){assert.equal(field,"user_id");assert.equal(id,"owner");return this},
   gte(){return this},lte(){return this},order(){return this},
   async range(start,end){
    if(table.endsWith("_groups"))return {data:[{lesson_id:"g",name:"متوقفة",active_since:null}]};
    if(fail&&start>0)return {error:Error("incomplete")};
    return {data:Array.from({length:Math.min(size,end+1)-start},(_,i)=>({lesson_id:"g",id:start+i}))};
   }
  })}};
 context.window.MawaeidiAttendanceModel={hiddenKeys:()=>new Map(),recordKey:r=>r.id};
 vm.runInNewContext(source("host"),context);
 const H=context.window.MawaeidiV2;
 for(size of [999,1000,1001]){
  const records=(await H.attendanceMonth(ym))[0].records;
  assert.equal(records.length,size);assert.equal(new Set(records.map(r=>r.id)).size,size);
 }
 size=1001;fail=true;
 await assert.rejects(H.attendanceMonth(ym),/incomplete/);
}
(async()=>{
 await reports();await pagination();
 console.log("V2 historical attendance, group profiles, scoped exports, retries, pagination, calendar and same-hour selection passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
