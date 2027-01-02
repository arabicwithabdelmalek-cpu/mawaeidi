"use strict";
// صورة الطالب في شاشة إضافة الحصة بتيجي من ملفه، والاسم الجديد بس هو اللي بيختار له صورة وتتحفظ في ملفه.
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
require("../schedule-time.js");require("../lesson-model.js");
const M=global.MawaeidiLessonModel;
const store=new Map([["mawaeidi.v2.avatar.s2","avatar-7"]]);
const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const window={};window.parent=window;
const ctx={window,console,setTimeout,clearTimeout,localStorage,document:{querySelector:()=>null},Intl,Date,Math,JSON,Promise,queueMicrotask};
for(const file of ["student-link","screens"])vm.runInNewContext(fs.readFileSync(require.resolve("../v2/"+file+".js"),"utf8"),ctx);
const students=[
  {id:"s1",first_name:"أكبر",status:"حالي",photo_url:"https://photos.example/a.webp"},
  {id:"s2",first_name:"محمد",last_name:"عبد العظيم",status:"حالي"},
  {id:"s4",first_name:"يوسف",last_name:"حسن",status:"حالي"},{id:"s5",first_name:"يوسف",last_name:"علي",status:"حالي"}];
const sent=[],opened=[];
const H={addDays:(k,n)=>{const d=new Date(k+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)},ready:()=>true,params:()=>({}),nowTime:()=>"08:00",today:()=>"2026-12-20",dayName:()=>"الأحد",lessons:()=>[],students:()=>students,
  go:(...a)=>opened.push(a),savedAndClose(){},firstUpcoming:()=>"2026-12-20",pkg:()=>null,lessonConflicts:()=>[],fmt:t=>t,alertLeads:()=>[],
  buildLesson:raw=>M.normalizeLesson({...raw,id:"n"}),normalizeLesson:M.normalizeLesson,
  studentsFor:async list=>{sent.push(list);return list.map((x,i)=>x.id||"new"+i)},addLesson:async raw=>({...raw,id:"L1"})};
const component=state=>({state,setState(p){Object.assign(this.state,p)}});
const M2=window.MawaeidiStudentLink,see=(c,h=H)=>window.V2A.add(c,{},h),tap=(list,name)=>list.find(x=>x.n===name);
(async()=>{
  // مجموعة جديدة: طلابك قدامك تعلّم عليهم، والاسم الجديد بس هو اللي بيختار له صورة
  let c=component({a_kind:"group"}),v=see(c);
  assert.equal(v.showWho,false);assert.equal(v.gTyping,true,"no groups yet, so the name field is open");
  assert.equal(v.teamTitle,"اختار طلابها");assert.equal(v.team.map(m=>m.on).join(),"false,false,false,false");
  assert.equal(tap(v.team,"أكبر").face.photo,"https://photos.example/a.webp");
  assert.equal(tap(v.team,"محمد عبد العظيم").face.photo,"assets/avatar-7.webp","الشكل المختار من ملفه");
  tap(v.team,"أكبر").tap();v=see(c);assert.equal(tap(v.team,"أكبر").on,"true");assert.equal(v.teamCount,"طالب واحد");
  assert.equal(v.hasFile,false);assert.equal(v.showAvatars,false,"مفيش اختيار صورة لطالب ليه ملف");
  v.addOpen();v=see(c);v.addType({target:{value:"يوسف علي"}});v=see(c);
  assert.equal(v.addNew,false,"the full name belongs to a student, so no new file");v.addKey({key:"Enter"});v=see(c);
  assert.equal(tap(v.team,"يوسف علي").on,"true");assert.equal(v.showAvatars,false);
  v.addType({target:{value:"سلمى"}});v=see(c);assert.equal(v.addNewText,"+ طالب جديد: سلمى");v.addNewPick();v=see(c);
  assert.equal(v.showAvatars,true);assert.equal(v.picFor,"صورة سلمى");v.avs.find(a=>a.id==="avatar-3").pick();v=see(c);
  assert.equal(v.gHint,"مجموعة أكبر، يوسف وواحد كمان","the name it gets if left empty");
  v.save();await new Promise(done=>setTimeout(done,20));
  assert.equal(JSON.stringify(sent.pop()),JSON.stringify([{id:"s1"},{id:"s5"},{name:"سلمى",pic:"avatar-3"}]));

  // مجموعة موجودة: تختار مربعها، الميعاد يدخل في نفس حصتها، والكشف بيمشي مع اللي متعلّم عليه
  const team={id:"g",type:"teach",studentType:"group",lessonSource:"private",name:"مجموعة 11",studentIds:["s1","s4"],groupStudents:["أكبر","يوسف حسن"],duration:60,platform:"Zoom",
    schedules:[{day:"الأحد",time:"19:30"}],billing:{mode:"package",size:8,start:"2026-12-06"}},saved=[];
  const G={...H,lessons:()=>[team],groups:()=>M2.groupList([team],students),saveLesson:async(...a)=>{saved.push(a);return true},weekDays:()=>["السبت","الأحد"],pkg:()=>null,closed:[],savedAndClose(t){this.closed.push(t)}};
  c=component({a_kind:"group",a_days:{2:true},a_time:600});v=see(c,G);
  assert.equal(v.gs.map(g=>g.n+" | "+g.t+" | "+g.on).join(),"مجموعة 11 | الأحد 7:30\u00a0م | false");assert.equal(v.showTeam,false);assert.equal(v.saveDisabled,"true");
  v.gs[0].pick();v=see(c,G);assert.equal(v.notJoin,false,"same lesson, same package");assert.equal(v.saveLabel,"حفظ الحصة");
  assert.equal(v.team.map(m=>m.n+":"+m.on).join(),"أكبر:true,يوسف حسن:true");assert.match(v.summarySub,/^مجموعة 11 · طالبين · ساعة · Zoom$/);
  tap(v.team,"يوسف حسن").tap();v=see(c,G);assert.equal(v.teamOutText,"هيخرج من المجموعة: يوسف حسن");
  v.addOpen();v=see(c,G);tap(v.addHints,"محمد عبد العظيم").pick();v=see(c,G);
  v.save();await new Promise(done=>setTimeout(done,20));
  const [L,,,,,shown]=saved[0];
  assert.equal(L.id,"g");assert.equal(JSON.stringify(L.groupStudents),JSON.stringify(["أكبر","محمد عبد العظيم"]));assert.equal(JSON.stringify(L.studentIds),JSON.stringify(["s1","s2"]));
  assert.equal(L.schedules.length,2);assert.equal(L.billing.size,8);assert.equal(JSON.stringify(shown),JSON.stringify(["s1","s4"]),"files of everyone shown are kept in step");
  assert.match(G.closed[0],/^اتضاف الثلاثاء 10:00 ص لمجموعة 11\.$/);
  // اسم مكتوب في «+ طالب» ولسه ما اتضافش: الجديد بيتحفظ مع الحصة، واللي شبه حد عندك بيسأل الأول
  c=component({a_kind:"group",a_days:{2:true},a_time:600});v=see(c,G);v.gs[0].pick();v=see(c,G);v.addOpen();v=see(c,G);
  v.addType({target:{value:"يوس"}});v=see(c,G);assert.equal(v.teamCount,"طالبين");v.save();v=see(c,G);
  assert.equal(saved.length,1,"nothing saved while the name is half typed");assert.equal(v.addWarn,true);assert.equal(v.addWarnText,"«يوس» لسه ما اتضافش. اختاره من الأسامي، أو دوس «طالب جديد».");
  v.addType({target:{value:"ليان"}});v=see(c,G);assert.equal(v.addWarn,false);assert.equal(v.teamCount,"3 طلاب");assert.equal(v.team.length,2,"no chip while typing");
  v.save();await new Promise(done=>setTimeout(done,20));
  assert.equal(JSON.stringify(sent.pop()),JSON.stringify([{name:"ليان"}]));assert.equal(saved.pop()[0].groupStudents.join(),"أكبر,يوسف حسن,ليان");
  // اسم زي مجموعة موجودة بيعلّم عليها بدل ما يعمل واحدة تانية
  c=component({a_kind:"group",a_days:{2:true},a_time:600});v=see(c,G);v.gNew();v=see(c,G);tap(v.team,"محمد عبد العظيم").tap();v=see(c,G);
  v.gType({target:{value:"المجموعة ١١"}});v=see(c,G);v.gPut();v=see(c,G);
  assert.equal(v.gs[0].on,"true");assert.equal(v.team.map(m=>m.n+":"+m.on).join(),"أكبر:true,يوسف حسن:true,محمد عبد العظيم:true");

  const solo=component({a_q:"هدى",a_av:"avatar-8"});
  v=window.V2A.add(solo,{},H);assert.equal(v.showAvatars,true);v.save();
  await new Promise(done=>setTimeout(done,20));
  assert.equal(JSON.stringify(sent.pop()),JSON.stringify([{name:"هدى",pic:"avatar-8"}]));
  assert.equal(store.has("mawaeidi.v2.avatar.L1"),false,"الصورة في ملف الطالب، مش نسخة تانية على الحصة");
  console.log("Add-lesson student file photo checks passed.");
})().catch(error=>{console.error(error);process.exit(1)});
