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
  // فردي: الإعداد جوه الحصة نفسها
  const solo=M.normalizeLesson({id:"g1",name:"نور",type:"teach",studentIds:["n"],attendance:"off",duration:60,schedules:group.schedules});
  assert.equal(solo.attendance,"off");
  assert.equal(M.reviseSchedule(solo,{...solo,duration:45},today).attendance,"off","other edits keep the choice");
  assert.equal("attendance" in M.normalizeLesson({...solo,studentType:"group"}),false);
  assert.equal("attendance" in M.normalizeLesson({...solo,type:"learn"}),false);
  assert.equal(M.normalizeLessons(JSON.parse(JSON.stringify([solo])))[0].attendance,"off","survives storage and backup");
  s=open(null);s.H.lessons=()=>[solo];v=s.view();
  assert.equal(v.attState,"متوقف");assert.equal(window.v2Dirty(),false);
  s.H.saveLesson=async(L,change)=>{s.H.saved=M.reviseSchedule(solo,L,today);s.H.change=change;return true};
  v.attToggle();v=s.view();assert.equal(v.attState,"شغال");
  v.save();await tick();await tick();
  assert.equal("attendance" in s.H.saved,false,"turning it back on sticks");assert.equal(s.H.change,null);assert.match(s.H.closed,/الحضور اشتغل/);
  // الإضافة: ظاهر وشغال من الأول، والاختيار بيوصل للحفظ
  for(const kind of ["ind","group"]){
    s=open(null);s.H.lessons=()=>[];s.H.students=()=>[];s.H.flash=()=>{};
    s.H.studentsFor=async()=>["x"];s.H.addLesson=async(raw,start,track)=>{s.H.added=[raw,track];return null};
    s.view=()=>window.V2A.add(s.c,{},s.H);s.H.params=()=>({});v=s.view();
    assert.equal(v.canAtt,true);assert.equal(v.attState,"شغال");
    if(kind==="group"){const g=v.kinds.find(k=>/مجموعة/.test(k.label));g.pick();v=s.view();assert.match(v.attNote,/كل طالب/)}
    v.attToggle();assert.equal(s.view().attState,"متوقف");
  }
  const learn=v.types&&v.types.find(t=>/أتعلّم/.test(t.label));
  if(learn){learn.pick();assert.equal(s.view().canAtt,false,"my own lessons have no roll")}
  console.log("Attendance switch: state, unsaved warning, on/off save and unknown state passed.");
})().catch(e=>{console.error(e);process.exit(1)});
