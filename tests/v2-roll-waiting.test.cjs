"use strict";
// كشوف الشهر: بتتحمّل مرة واحدة، وكشف ناقص أو ناقص تحميل ما يخليش الحصة تبان متسجلة
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const monthRolls=require("./helpers/month-rolls.cjs");
require("../lesson-answer.js");

const window={MawaeidiAnswer:global.MawaeidiAnswer};window.parent=window;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../v2/screens.js"),"utf8"),{window,console,URL,setTimeout,clearTimeout});
const {waits}=window.V2U;

function setup(rows){
  let calls=0,notified=0,wait=true,user={id:"u"};
  const H=monthRolls({attendanceMonth:async()=>{calls++;if(H.rows instanceof Error)throw H.rows;return H.rows},rows,awaiting:()=>wait},
    {notify:()=>{notified++},user:()=>user});
  H.rollOf=o=>{
    const ym=o.date.slice(0,7),all=H.rollMonth(ym);if(!all)return {state:H.rollFailed(ym)?"failed":"loading",students:[]};
    const g=all.find(x=>x.lessonId===o.lesson.id);if(!g?.active)return {state:"off",students:[]};
    return {state:"ok",students:g.records.find(r=>r.session_date===o.date)?.students||[{name:"سارة",status:""},{name:"آدم",status:""}]};
  };
  return Object.assign(H,{calls:()=>calls,notified:()=>notified,setWait:v=>{wait=v},switchUser:id=>{user={id}}});
}
const tick=()=>new Promise(done=>setTimeout(done,5));
const session=(date,extra={})=>({lesson:{id:"g",type:"teach",studentType:"group",...extra},date,time:"18:00"});
const group=(active=true)=>[{lessonId:"g",active,records:[{session_date:"2026-12-16",session_time:"18:00:00",students:[{name:"سارة",status:"present"}]},
  {session_date:"2026-12-09",session_time:"18:00:00",students:[{name:"سارة",status:"present"},{name:"آدم",status:""}]}]}];
(async()=>{
  let H=setup(group());
  assert.equal(H.rollMonth("2026-12"),null);assert.equal(H.rollOf(session("2026-12-23")).state,"loading");
  await tick();
  assert.equal(H.notified(),1);
  assert.equal(waits(H,session("2026-12-23")),true);
  assert.equal(waits(H,session("2026-12-16")),false,"الحصة اللي كشفها كامل مش مستنية");
  assert.equal(waits(H,session("2026-12-09")),true,"كشف ناقص فيه طالب = لسه مستنية");
  assert.equal(waits(H,session("2026-12-23",{studentType:"private"})),true,"الفردي بنفس السؤال");
  assert.equal(waits(H,session("2026-12-23",{type:"learn"})),false);
  assert.equal(H.calls(),1,"الشهر بيتحمّل مرة واحدة");
  H.setWait(false);assert.equal(waits(H,session("2026-12-23")),false);
  H.switchUser("other");assert.equal(H.rollMonth("2026-12"),null,"كشوف حساب ما تظهرش في حساب تاني");

  // مجموعة الحضور واقف فيها: بتتسأل «اتدرست ولا لأ» عادي
  H=setup(group(false));H.rollMonth("2026-12");await tick();
  assert.equal(waits(H,session("2026-12-16")),true);

  // الفشل بيتقال، وما يعملش طلبات ورا بعض، و«جرّب تاني» بتحمّل
  H=setup(new Error("offline"));H.rollMonth("2026-12");await tick();
  assert.equal(H.rollMonth("2026-12"),null);assert.equal(H.rollFailed("2026-12"),true);assert.equal(H.calls(),1);
  H.rows=group();H.rollRetry("2026-12");assert.equal(H.rollFailed("2026-12"),false);await tick();
  assert.equal(H.calls(),2);assert.equal(H.rollMonth("2026-12").length,1);
  console.log("group roll waiting checks passed");
})().catch(error=>{console.error(error);process.exit(1)});
