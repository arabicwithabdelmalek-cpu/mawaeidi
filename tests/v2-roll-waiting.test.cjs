"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const host=fs.readFileSync(path.join(__dirname,"../v2/host.js"),"utf8");
const start=host.indexOf("  const rollCache=new Map();"),end=host.indexOf("  // الباقة: «فاضل كام حصة»",start);
assert.ok(start>0&&end>start);

function setup(rows){
  let calls=0,notified=0,wait=true,user={id:"u"};
  const api=new Function("attendanceMonth","notify","awaiting","isGroupLesson","user",
    `${host.slice(start,end).replaceAll("currentUser","user()")}\nreturn {rollWaiting};`)(
    async()=>{calls++;if(rows instanceof Error)throw rows;return rows},()=>{notified++},()=>wait,lesson=>lesson.studentType==="group",()=>user);
  return {...api,calls:()=>calls,notified:()=>notified,setWait:v=>{wait=v},switchUser:id=>{user={id}}};
}
const tick=()=>new Promise(done=>setTimeout(done,5));
const session=(date,extra={})=>({lesson:{id:"g",type:"teach",studentType:"group",...extra},date,time:"18:00"});
const group=(active=true)=>[{lessonId:"g",active,records:[{session_date:"2026-12-16",session_time:"18:00:00",students:[{name:"سارة",status:"present"}]},
  {session_date:"2026-12-09",session_time:"18:00:00",students:[{name:"سارة",status:"present"},{name:"آدم",status:""}]}]}];
(async()=>{
  let t=setup(group());
  assert.equal(t.rollWaiting(session("2026-12-23")),false,"قبل ما الكشوف تتحمّل ما نقولش إنها ناقصة");
  await tick();
  assert.equal(t.notified(),1);
  assert.equal(t.rollWaiting(session("2026-12-23")),true);
  assert.equal(t.rollWaiting(session("2026-12-16")),false,"الحصة اللي ليها كشف مش مستنية");
  assert.equal(t.rollWaiting(session("2026-12-09")),true,"كشف ناقص فيه طالب = لسه مستنية");
  assert.equal(t.rollWaiting(session("2026-12-23",{studentType:"private"})),false);
  assert.equal(t.calls(),1,"الشهر بيتحمّل مرة واحدة");
  t.setWait(false);assert.equal(t.rollWaiting(session("2026-12-23")),false);
  t.setWait(true);t.switchUser("other");assert.equal(t.rollWaiting(session("2026-12-23")),false,"كشوف حساب ما تظهرش في حساب تاني");

  t=setup(group(false));t.rollWaiting(session("2026-12-23"));await tick();
  assert.equal(t.rollWaiting(session("2026-12-23")),false,"المجموعة اللي التسجيل فيها واقف ما تتحسبش");

  t=setup(new Error("offline"));t.rollWaiting(session("2026-12-23"));await tick();
  assert.equal(t.rollWaiting(session("2026-12-23")),false);assert.equal(t.calls(),1,"الفشل ما يعملش طلبات ورا بعض");
  console.log("group roll waiting checks passed");
})().catch(error=>{console.error(error);process.exit(1)});
