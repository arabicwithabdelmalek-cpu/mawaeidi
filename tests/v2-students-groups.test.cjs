"use strict";
// صفحة الطلاب والفلتر والملف لما الطالب يكون في أكتر من مجموعة، وسؤال «مش في كشف مجموعته».
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const monthRolls=require("./helpers/month-rolls.cjs");
for(const name of ["schedule-time","lesson-model","session-state","package-model","lesson-answer"])require("../"+name+".js");
const T=global.MawaeidiScheduleTime,M=global.MawaeidiLessonModel,S=global.MawaeidiSessionState,K=global.MawaeidiStudentLink;
const store=new Map(),localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const window={MawaeidiStudentLink:K,MawaeidiPackage:global.MawaeidiPackage,MawaeidiAnswer:global.MawaeidiAnswer};window.parent=window;
const ctx={window,console,setTimeout,clearTimeout,queueMicrotask,localStorage,Intl,Date,Math,JSON,Promise,URL};
for(const f of ["screens","students2"])vm.runInNewContext(fs.readFileSync(require.resolve("../v2/"+f+".js"),"utf8"),ctx);
const A=window.V2A,component=(state={})=>({state,setState(p){this.state=Object.assign({},this.state,p)}}),tick=()=>new Promise(r=>setImmediate(r));
const today="2026-12-20",D=n=>T.addDaysToDateKey(today,n),day=n=>T.dayNameForDateKey(D(n)),plain=v=>JSON.parse(JSON.stringify(v));

const P=(id,first_name,more={})=>({id,first_name,last_name:"",status:"حالي",study_type:"غير محدد",country:"مصر",...more});
const group=(id,name,ids,names,more={})=>({id,name,type:"teach",studentType:"group",lessonSource:"private",duration:60,studentIds:ids,groupStudents:names,schedules:[{day:day(1),time:"18:00"}],...more});
const solo=(id,name,sid,more={})=>({id,name,type:"teach",studentType:"individual",lessonSource:"private",duration:60,studentIds:[sid],schedules:[{day:day(2),time:"10:00"}],...more});
function host(lessonsIn,students,extra={}){
  const lessons=M.normalizeLessons(lessonsIn),filter={status:"all",group:"",inst:"",level:"",sort:"",view:"list",src:"all",kind:"all"},H={calls:[],filter,
    ready:()=>true,isAdmin:()=>false,params:()=>H.p||{},today:()=>today,nowTime:()=>"14:00",user:()=>({id:"me"}),lessons:()=>lessons,occurrences:d=>S.datedOccurrencesForDate(d,lessons),
    rawStatus:S.occurrenceRawStatus,status:S.occurrenceRawStatus,started:o=>o.date<today,ended:o=>o.date<today,inactive:S.occurrenceIsInactive,autoDone:()=>false,awaiting:()=>false,studentTime:()=>null,
    addDays:T.addDaysToDateKey,dayName:T.dayNameForDateKey,fmt:t=>t,lessonPaused:L=>!!(L.pauses||[]).some(p=>!p.to),pkg:()=>null,rememberDay(){},
    students:()=>students,studentsReady:()=>true,studentFilter:()=>H.filter,savedStudentFilter:()=>null,emptyStudentFilter:()=>({...filter}),setStudentFilter:f=>{H.filter=f},studentOptions:()=>({levels:[]}),
    go:(...a)=>H.calls.push(a),back(){},studentTool(){},studentBatch:(a,ids)=>H.calls.push([a,ids]),attendanceMonth:async()=>[],followups:async()=>[],linkReview:()=>[],linkStatus:()=>({}),...extra};
  return monthRolls(H);
}
// يوسف في مجموعتين وعنده فردي كمان. هدى في مجموعة مركز وبتاخد خاص. نور ملفه بس اللي فيه المجموعة
const people=[P("y","يوسف",{study_group:"مجموعة 11؛ القواعد"}),P("k","كريم"),P("h","هدى",{institute:"لسان"}),P("n","نور",{study_group:"المجموعة ١١",study_type:"مجموعة"}),
  P("z","زياد",{study_type:"فردي"}),P("g","غادة",{study_type:"مجموعة"}),P("s","سامي",{status:"سابق",study_group:"مجموعة 11"}),P("m","منى",{study_group:"مجموعة 2",study_type:"مجموعة"})];
const schedule=[group("g1","مجموعة 11",["y","k"],["يوسف","كريم"]),group("g2","القواعد",["y"],["يوسف"],{schedules:[{day:day(3),time:"09:00"}]}),
  group("g3","المستوى الأول",["h"],["هدى"],{lessonSource:"center",centerName:"لسان"}),group("g4","بدون طلاب",[],["سليم"]),solo("i1","يوسف","y"),solo("i2","هدى","h")];
const heads=v=>v.rows.reduce((out,r)=>{if(r.secHead)out.push([r.secTitle,r.secMeta,[]]);if(out.length)out[out.length-1][2].push(r.name);return out},[]);

(async()=>{
  let H=host(schedule,people),c=component(),v=A.students(c,{},H);
  assert.deepEqual(plain(heads(v)).map(([t,,n])=>t+": "+n.join("، ")),["القواعد","المستوى الأول"].map(n=>"مجموعة «"+n+"»: "+(n==="القواعد"?"يوسف":"هدى"))
    .concat("مجموعة 2: منى","مجموعة 11: كريم، نور، يوسف","المجموعات: مجموعة «بدون طلاب»","مجموعة من غير اسم: غادة","فردي: زياد، هدى، يوسف، سامي"));
  const [rules,,two,eleven]=heads(v);
  assert.match(rules[1],/^طالب واحد · .*9:00/,"the group's own next lesson, not the student's nearest one");
  assert.equal(two[1],"طالب واحد · لسه مالهاش مواعيد");assert.match(eleven[1],/^3 طلاب · بكرة/);
  assert.equal(v.countText,"","nobody is counted twice");assert.match(v.headCount,/^8 طلاب/);
  assert.equal(v.rosterTabs.find(t=>t.key==="all").count,"9","8 students and the group that has none");
  v.xSelAll();v=A.students(c,{},H);assert.equal(v.xSelCount,"8");v.xExport();assert.equal(H.calls.pop()[1].slice().sort().join(),"g,h,k,m,n,s,y,z");

  // البحث: كل واحد مرة واحدة، ومكتوب معاه كل مجموعاته
  c=component({q:"يوسف"});v=A.students(c,{},H);
  assert.equal(v.rows.length,1);assert.equal(v.rows[0].secHead,false);assert.equal(v.rows[0].cardMeta,"فردي ومجموعة 11 ومجموعة «القواعد» · مصر");assert.equal(v.countText,"1 من 9");
  c=component({q:"مجموعة 11"});assert.equal(A.students(c,{},H).rows.map(r=>r.name).join(),"كريم,نور,يوسف,سامي","كريم's file is empty, he is found by the lesson he is in");

  // الفلتر: المجموعة والنوع بيبصّوا على كل أماكن الطالب، ومش بيظهر غير المكان المطلوب
  const filtered=f=>{H.filter={...H.emptyStudentFilter(),...f};return plain(heads(A.students(component(),{},H))).map(([t,,n])=>t+": "+n.join("، "))};
  assert.deepEqual(filtered({group:"المجموعة 11"}),["مجموعة 11: كريم، نور، يوسف، سامي"]);
  assert.deepEqual(filtered({kind:"grp"}).slice(0,1),["مجموعة «القواعد»: يوسف"]);
  H.filter={...H.emptyStudentFilter(),kind:"ind"};assert.equal(A.students(component(),{},H).rows.map(r=>r.name).join(),"زياد,هدى,يوسف");
  assert.deepEqual(filtered({src:"ctr"}),["مجموعة «المستوى الأول»: هدى"]);
  H.filter={...H.emptyStudentFilter(),src:"prv",kind:"ind"};assert.equal(A.students(component(),{},H).rows.map(r=>r.name).join(),"زياد,هدى,يوسف");
  const count=async f=>{H.filter={...H.emptyStudentFilter(),...f};const c=component();A["students-filter"](c,{},H);await tick();return A["students-filter"](c,{},H).applyLabel};
  assert.equal(await count({}),"اعرض 8 طلاب");assert.equal(await count({kind:"ind"}),"اعرض 3 طلاب");assert.equal(await count({src:"ctr"}),"اعرض طالب واحد");
  assert.equal(await count({group:"مجموعة 11"}),"اعرض 4 طلاب");
  assert.equal(A["students-filter"](component(),{},H).groups.map(g=>g.l).join(),"كل المجموعات,القواعد,المستوى الأول,بدون طلاب,مجموعة 2,مجموعة 11");
  H.filter=H.emptyStudentFilter();

  // الكمبيوتر: اللي اتداس عليه هو اللي بيتعلّم، مش أول مكان بيظهر فيه
  c=component();v=A["desk-students"](c,{},H);
  const at=v.rows.map((r,i)=>r.name==="يوسف"?i:-1).filter(i=>i>=0);assert.equal(at.length,3);
  v.rows[at[1]].pick();v=A["desk-students"](c,{},H);assert.equal(v.rows.map(r=>r.selected).indexOf("true"),at[1]);assert.equal(v.rows.filter(r=>r.selected==="true").length,1);assert.equal(v.sel.name,"يوسف");

  // ملف الطالب
  H.p={id:"y"};v=A["student-profile"](component(),{},H);
  assert.equal(v.pWho,"خاص · فردي ومجموعة 11 ومجموعة «القواعد» · مصر");assert.match(JSON.stringify(v.rows),/"مجموعة 11، القواعد"/);
  H.p={id:"h"};assert.equal(A["student-profile"](component(),{},H).pWho,"خاص ولسان · فردي ومجموعة «المستوى الأول» · مصر");

  // ملفه بيقول في مجموعة واسمه مش في كشفها: سؤال واحد للمجموعة
  const off=K.offRoll(H.lessons(),people,[],today),asked=[];
  assert.equal(off.map(r=>r.name).join(),"نور");
  H=host(schedule,people,{linkReview:()=>off,groupMember:async(...a)=>{asked.push(a);return true},linkSkip:(...a)=>asked.push(a)});
  c=component({x_linkOpen:true});v=A.students(c,{},H);
  assert.equal(v.linkRevTitle,"طالب مش في كشف مجموعته");assert.equal(v.linkRev.length,1);assert.equal(v.linkRev[0].q,"في ملف «نور» مكتوب مجموعة 11، والاسم مش في كشف الحضور.");
  v.linkRev[0].cands[0].pick();await tick();assert.deepEqual(plain(asked.pop()),[["n"],"11",true]);
  v=A.students(c,{},H);v.linkRev[0].fresh();await tick();assert.deepEqual(plain(asked.pop()),[["n"],"11",false]);
  v=A.students(c,{},H);v.linkRev[0].skip();await tick();assert.deepEqual(plain(asked.pop()),["g1","#n"]);
  const many=["أ","ب","ج","د","هـ","و"].map((n,i)=>({...off[0],name:n,student:P("x"+i,n)})),who={kind:"maybe",lessonId:"i1",lesson:H.lessons()[4],name:"يوسف",candidates:[people[0]]};
  H=host(schedule,people,{linkReview:()=>many});v=A.students(component({x_linkOpen:true}),{},H);
  assert.equal(v.linkRevTitle,"6 طلاب مش في كشف مجموعتهم");assert.equal(v.linkRev.length,1);assert.match(v.linkRev[0].q,/^في ملفات أ وب وج ود و2 كمان مكتوب مجموعة 11، وأساميهم/);
  H=host(schedule,people,{linkReview:()=>[who,...many]});v=A.students(component({x_linkOpen:true}),{},H);
  assert.equal(v.linkRevTitle,"سؤالين عن الطلاب وحصصهم");assert.equal(v.linkRev.length,2);
  console.log("✓ Students page with several groups per student passed.");
})().catch(error=>{console.error(error);process.exit(1)});
