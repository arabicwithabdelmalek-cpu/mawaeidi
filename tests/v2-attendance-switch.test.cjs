"use strict";
// زرار تشغيل ووقف الحضور في تعديل حصة المجموعة: الحالة مكتوبة، والحفظ بيبعت التغيير الصح
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");
const T=global.MawaeidiScheduleTime,M=global.MawaeidiLessonModel;
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
for(const f of ["v2/D-desk-lesson.dc.html","v2/D-lesson-form.dc.html"]){
  const html=read(f);
  assert.match(html,/role="switch" aria-checked="\{\{attSwitch\}\}"/,f);
  assert.match(html,/\{\{attState\}\}/,f);
  assert.doesNotMatch(html,/avatar-\{\{m\.a\}\}/,f+": avatar-0 does not exist, so the circle was blank");
}
const localStorage={getItem:()=>null,setItem(){},removeItem(){}};
const document={getElementById:()=>null,addEventListener(){},querySelector:()=>null};
const window={};window.parent=window;
vm.runInNewContext(read("v2/screens.js"),{window,document,console,setTimeout,clearTimeout,localStorage,Intl,Date,Math,JSON,Promise});
const today="2026-12-20";
const group=M.normalizeLesson({id:"g1",name:"المستوى الأول",type:"teach",studentType:"group",groupStudents:["جون","إيما"],studentIds:["a","b"],duration:60,
  schedules:[{day:T.dayNameForDateKey(today),time:"18:00"}]});
const tick=()=>new Promise(r=>setTimeout(r,0));
function open(config){
  const c={state:{},setState(p){Object.assign(this.state,typeof p==="function"?p(this.state):p)}};
  const H={ready:()=>true,params:()=>({l:"g1"}),lessons:()=>[group],today:()=>today,nowTime:()=>"14:00",students:()=>[{id:"a",first_name:"جون"}],
    attendanceConfig:async()=>config,lessonStart:()=>"",lessonConflicts:()=>[],occurrences:()=>[],linkReview:()=>[],zones:()=>[],alertLeads:()=>[],
    normalizeLesson:M.normalizeLesson,buildLesson:r=>M.normalizeLesson({...r,id:"new"}),firstUpcoming:()=>today,lessonPaused:()=>false,pkg:()=>null,
    addDays:(d,n)=>T.addDaysToDateKey(d,n),dayName:d=>T.dayNameForDateKey(d),fmt:t=>t,back(){},go(){},isAdmin:()=>false,
    saveLesson:async(L,change)=>{H.change=change;return true},savedAndClose:t=>{H.closed=t}};
  return {c,H,view:()=>window.V2A["lesson-form"](c,{},H)};
}
(async()=>{
  // قبل ما الحالة تتحمّل: مفيش «متوقف» كدابة، والزرار مقفول
  let s=open(true),v=s.view();
  assert.equal(v.attWait,"true");assert.notEqual(v.attState,"متوقف");
  v.attToggle();assert.equal(s.c.state.lfAtt,undefined);
  await tick();v=s.view();
  assert.equal(v.attState,"شغال");assert.equal(v.attSwitch,"true");
  assert.deepEqual(Array.from(v.members,m=>m.letter),["ج","إ"],"letters come from the file or the typed name");
  // وقف
  v.attToggle();v=s.view();
  assert.equal(v.attState,"متوقف");assert.match(v.attNote,/بعد ما تحفظ.*محفوظة/);
  assert.equal(window.v2Dirty(),true,"leaving with an unsaved switch warns");
  v.save();await tick();await tick();
  assert.equal(s.H.change.enabled,false);assert.equal(s.H.change.fresh,false);assert.match(s.H.closed,/الحضور وقف/);
  // تشغيل لمجموعة موجودة
  s=open(false);s.view();await tick();v=s.view();
  assert.equal(v.attState,"متوقف");
  v.attToggle();v=s.view();assert.match(v.attNote,/من النهارده/);
  v.save();await tick();await tick();
  assert.equal(s.H.change.enabled,true);assert.equal(s.H.change.fresh,true);assert.match(s.H.closed,/الحضور اشتغل/);
  // حفظ من غير ما يلمسه: مفيش تغيير
  s=open(true);s.view();await tick();s.view().save();await tick();await tick();
  assert.equal(s.H.change,null);assert.doesNotMatch(s.H.closed,/الحضور/);
  // النت وقع: ما بنقولش متوقف
  s=open(null);s.view();await tick();v=s.view();
  assert.equal(v.attState,"مش معروف");v.attToggle();assert.equal(s.view().attState,"مش معروف");
  console.log("Attendance switch: state, unsaved warning, on/off save and unknown state passed.");
})().catch(e=>{console.error(e);process.exit(1)});
