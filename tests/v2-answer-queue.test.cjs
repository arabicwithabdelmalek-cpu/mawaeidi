"use strict";
// إجابة الحصة: بتظهر على طول، بتتحفظ مرة واحدة بآخر اختيار، وبترجع لو ما اتحفظتش. والكشف بيتحفظ معاها.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
for(const f of ["schedule-time","lesson-model","session-state","lesson-answer","package-model","attendance-model"])require("../"+f+".js");
const host=fs.readFileSync(path.join(__dirname,"../v2/host.js"),"utf8"),app=fs.readFileSync(path.join(__dirname,"../app/10-session-status.js"),"utf8");
const cut=(text,from,to)=>{const a=text.indexOf(from),b=text.indexOf(to,a);assert(a>=0&&b>a,from);return text.slice(a,b)};
const code=[
  cut(host,"  // كل حفظ للجدول بيستنى اللي قبله","  // Validate every slot"),
  cut(host,"  const rollCache=new Map();","  // الباقة: «فاضل كام حصة»"),
  cut(host,"  // ===== «الحصة دي اتاخدت؟» =====","  // ===== حساب الشهر ====="),
  cut(app,"async function saveAttendanceRoll(","function rescheduleConflict(")
].join("\n");
const L=globalThis.MawaeidiLessonModel,S=globalThis.MawaeidiSessionState,A=globalThis.MawaeidiAnswer,P=globalThis.MawaeidiPackage;
const clone=x=>JSON.parse(JSON.stringify(x)),tick=(ms=0)=>new Promise(done=>setTimeout(done,ms));
const today="2027-01-02";
const group=L.normalizeLesson({id:"g",name:"مجموعة 11",type:"teach",studentType:"group",groupStudents:["كريم","هالة"],duration:60,schedules:[{day:"السبت",time:"19:30"}],billing:{mode:"package",size:4,start:"2026-12-12"}});
const solo=L.normalizeLesson({id:"s",name:"سارة",type:"teach",duration:60,schedules:[{day:"السبت",time:"18:00"}],billing:{mode:"package",size:2,start:"2026-12-19"},
  sessionRecords:["2026-12-19","2026-12-26"].map(date=>({kind:"base",date,time:"18:00",status:"completed"}))});
const yes={held:"yes",free:false,why:"",mode:""},me={held:"no",free:false,why:"me",mode:"skip"};

function setup({active=true,records=[]}={}){
  const server={lessons:clone([group,solo]),rolls:clone(records),saves:0,rollCalls:0,fail:"",hold:null};
  const log={notify:0,render:0,flash:[],alerts:0,conflict:0};
  // net: النت فاصل. once: فصل مرة ورجع. lost: اتحفظ على السيرفر والرد ما وصلش
  const wait=async()=>{if(server.hold)await server.hold;if(server.fail==="once"){server.fail="";throw new Error("offline")}if(server.fail==="net")throw new Error("offline")};
  const save=(expected,next)=>{if(JSON.stringify(expected)!==JSON.stringify(server.lessons))return false;server.lessons=clone(next);server.saves++;return true};
  const reply=()=>{if(server.fail==="lost"){server.fail="";throw new Error("no reply")}};
  const cloud={
    rpc:async(name,{p_roll:r,p_lessons,p_expected_lessons})=>{
      server.rollCalls++;await wait();
      const old=server.rolls.find(x=>x.lesson_id===r.lesson_id&&x.source_date===r.source_date&&x.source_time===r.source_time);
      if((old?.revision||0)+1!==r.revision)return {data:{status:"changed"}};
      if(p_lessons&&!save(p_expected_lessons,p_lessons))return {data:{status:"conflict"}};
      server.rolls=server.rolls.filter(x=>x!==old).concat(clone(r));reply();
      return {data:{status:"saved",revision:r.revision,updated_at:"now"}};
    },
    from:()=>{const q={};const row=()=>({data:server.rolls.map(clone)[0]||null});for(const k of ["select","eq","in"])q[k]=()=>q;q.maybeSingle=async()=>row();return q}
  };
  const month=async()=>{await tick();return [{lessonId:"g",name:"مجموعة 11",active,records:clone(server.rolls)}]};
  const env={cloud,log,server,month,save,wait,reply,clone,today};
  const api=new Function("env","S","L","P",`
    let lessons=env.clone(env.server.lessons),lastCloudLessons=env.clone(env.server.lessons),lastCloudUpdatedAt="";
    let currentUser={id:"u"},cloudReady=true,saveInFlight=false,pendingScheduleConflict=null,sessionSequence=1,attendanceWorkspace=null;
    const window=globalThis,cloud=env.cloud,TIME_RE=/^\\d\\d:\\d\\d$/,ATT_SESSIONS="x",ATT_FIELDS="*",console={error(){},warn(){}};
    const {lessonWithSessionStatus,baseSessionRecord,replacementSessionRecord,occurrenceRawStatus}=S,{normalizeLesson}=L,cloneBackupValue=env.clone;
    const validDateKey=x=>/^\\d{4}-\\d\\d-\\d\\d$/.test(x||""),currentDateKey=()=>env.today;
    const datedOccurrencesForDate=(d,list=lessons)=>S.datedOccurrencesForDate(d,list),occurrenceHasStarted=()=>true;
    const autoDone=o=>occurrenceRawStatus(o)==="default"&&o.date<"2026-12-31",awaiting=o=>occurrenceRawStatus(o)==="default"&&o.date<=env.today&&!autoDone(o);
    const isGroupLesson=l=>l.studentType==="group",withStudentIds=(id,list)=>list,attendanceMonth=env.month;
    const tidyQuestions=()=>{env.log.tidy=(env.log.tidy||0)+1};
    const notify=()=>{env.log.notify++},render=()=>{env.log.render++},flash=text=>{env.log.flash.push(text)};
    const showScheduleConflict=()=>{env.log.conflict++},scheduleWriteAllowed=()=>{if(saveInFlight)env.log.alerts++;return !saveInFlight&&!pendingScheduleConflict};
    const refreshFromCloud=async()=>{await 0;if(env.server.fail==="net")return false;lessons=env.clone(env.server.lessons);lastCloudLessons=env.clone(env.server.lessons);return true};
    async function persist(silent,att,again){
      const draft=env.clone(lessons),expected=lastCloudLessons;saveInFlight=true;
      try{await env.wait();if(!env.save(expected,draft)){if(again)return "conflict";pendingScheduleConflict={};return false}
        env.reply();lastCloudLessons=draft;return true}
      catch{if(again)return "unknown";pendingScheduleConflict={reason:"unconfirmed"};return false}finally{saveInFlight=false}
    }
    ${code}
    return {answer,answerAll,rollOf,rollStamp:()=>rollStamp,commit,write,rollMonth,lessons:()=>lessons,setLessons:x=>{lessons=x},resolve:()=>{pendingScheduleConflict=null},
      o:(id,date=env.today)=>datedOccurrencesForDate(date,lessons).find(o=>o.lesson.id===id)};
  `)(env,S,L,P);
  return {...api,server,log};
}
const status=(t,id,date)=>t.o(id,date).record?.status||"default",marks=x=>x.students.map(s=>s.status).join();
const onServer=(t,id,date=today)=>S.datedOccurrencesForDate(date,t.server.lessons).find(o=>o.lesson.id===id).record?.status||"default";

(async()=>{
  // «أيوه» من غير لمس الكشف: كلهم حاضرين، والحالة والكشف بيتحفظوا في نداء واحد
  let t=setup();t.rollMonth("2027-01");await tick(5);
  assert.deepEqual([status(t,"g"),marks(t.rollOf(t.o("g")))],["default",","]);
  let saved=t.answer(t.o("g"),yes);
  assert.equal(status(t,"g"),"completed","الإجابة بتبان قبل ما تتحفظ");
  assert.equal(marks(t.rollOf(t.o("g"))),"present,present");
  assert.equal(await saved,true);
  assert.deepEqual([t.server.saves,t.server.rollCalls,onServer(t,"g"),marks(t.server.rolls[0]),t.server.rolls[0].revision],[1,1,"completed","present,present",1]);
  assert.equal(status(t,"g"),"completed");assert.equal(t.log.tidy,1,"its notification leaves this device");
  // غاب واحد: الكشف بس، والجدول ما بيتبعتش تاني
  const gone=list=>list.map(s=>({...s,status:s.name==="هالة"?"excused":"present"}));
  assert.equal(await t.answer(t.o("g"),yes,{students:gone(t.rollOf(t.o("g")).students)}),true);
  assert.deepEqual([t.server.saves,t.server.rollCalls,marks(t.server.rolls[0]),t.server.rolls[0].revision],[1,2,"present,excused",2]);
  // نفس الإجابة تاني: مفيش حفظ
  await t.answer(t.o("g"),yes);assert.deepEqual([t.server.saves,t.server.rollCalls],[1,2]);
  // «لأ» بتسيب الكشف، ولو رجع «أيوه» بيلاقي اللي علّم عليه
  const stamp=t.rollStamp();
  await t.answer(t.o("g"),me);assert.deepEqual([onServer(t,"g"),t.server.rollCalls],["cancelled_unpaid",2]);
  assert.ok(t.rollStamp()>stamp,"صفحة الحضور بتعرف إن أرقام المجموعة اتغيّرت");
  await t.answer(t.o("g"),yes);assert.deepEqual([onServer(t,"g"),marks(t.server.rolls[0])],["completed","present,excused"]);
  // تراجع: الحصة والكشف فاضيين، ومستنية تسجيل تاني
  await t.answer(t.o("g"),null);
  assert.deepEqual([onServer(t,"g"),marks(t.server.rolls[0]),status(t,"g")],["default",",","default"]);

  // دوس كتير ورا بعض: بتتحفظ آخر إجابة، من غير أي رسالة «انتظر»
  t=setup();let open;t.server.hold=new Promise(done=>{open=done});
  const first=t.answer(t.o("s"),yes);await tick();
  const rest=[t.answer(t.o("s"),me),t.answer(t.o("s"),{...yes,free:true}),t.answer(t.o("s"),me)];
  assert.equal(status(t,"s"),"cancelled_unpaid");
  open();t.server.hold=null;
  assert.deepEqual(await Promise.all([first,...rest]),[true,true,true,true]);
  assert.deepEqual([onServer(t,"s"),t.server.saves,t.log.alerts,t.log.flash],["cancelled_unpaid",2,0,[]]);

  // الباقة الجديدة بتبدأ مع الإجابة، وبتتشال مع التراجع
  await t.answer(t.o("s"),yes);assert.deepEqual([t.server.lessons[1].billing.start,t.server.lessons[1].billing.auto],["2026-12-27",true]);
  await t.answer(t.o("s"),null);assert.deepEqual(t.server.lessons[1].billing,solo.billing);

  // «كلهم اتدرسوا»: فردي ومجموعة مع بعض، الجدول بيتحفظ مرة واحدة
  t=setup();assert.equal(await t.answerAll(["g","s"].map(id=>({o:t.o(id),a:yes}))),true);
  assert.deepEqual([onServer(t,"g"),onServer(t,"s"),t.server.saves,t.server.rolls.length],["completed","completed",1,1]);
  assert.equal(await t.answerAll(["g","s"].map(id=>({o:t.o(id),a:null}))),true);
  assert.deepEqual([onServer(t,"g"),onServer(t,"s"),marks(t.server.rolls[0])],["default","default",","]);

  // الحضور واقف في المجموعة: الحالة بس
  t=setup({active:false});await t.answer(t.o("g"),yes);assert.deepEqual([onServer(t,"g"),t.server.rollCalls,t.rollOf(t.o("g")).state],["completed",0,"off"]);

  // الملاحظة لوحدها ما بتغيّرش الإجابة، وبتفضل مع التراجع
  t=setup();await t.answer(t.o("s"),undefined,{note:"وقفنا عند الدرس 3"});assert.deepEqual([status(t,"s"),t.o("s").record.note],["default","وقفنا عند الدرس 3"]);
  await t.answer(t.o("s"),yes);await t.answer(t.o("s"),undefined,{note:"الدرس 4"});assert.deepEqual([status(t,"s"),t.o("s").record.note],["completed","الدرس 4"]);
  await t.answer(t.o("s"),null);assert.deepEqual([status(t,"s"),t.o("s").record.note],["default","الدرس 4"]);

  // يوم تاني: الحصة بتتنقل، والتراجع بيرجّعها
  t=setup();assert.equal(await t.answer(t.o("s"),{held:"no",why:"me",mode:"move"},{}),false,"من غير يوم مفيش حفظ");
  await t.answer(t.o("s"),{held:"no",why:"me",mode:"move"},{date:"2027-01-04",time:"18:00"});
  assert.deepEqual([onServer(t,"s"),t.o("s","2027-01-04")?.kind],["rescheduled","replacement"]);
  await t.answer(t.o("s"),null);assert.deepEqual([onServer(t,"s"),t.o("s","2027-01-04")],["default",undefined]);

  // النت فاصل: الحصة بترجع زي ما كانت برسالة واحدة، من غير نافذة تعارض. وأول ما يرجع الإجابة بتتحفظ
  t=setup();t.rollMonth("2027-01");await tick(5);t.server.fail="net";
  for(const [i,id] of ["s","g"].entries()){
    assert.equal(await t.answer(t.o(id),yes),false);
    assert.deepEqual([status(t,id),onServer(t,id),t.log.flash.length,t.log.conflict],["default","default",i+1,0]);
  }
  t.server.fail="";for(const id of ["s","g"]){assert.equal(await t.answer(t.o(id),yes),true);assert.equal(onServer(t,id),"completed")}
  // فصل لحظة: بتتحفظ لوحدها من تاني محاولة. والرد ضاع بعد ما اتحفظت: ما بتتحفظش مرتين، والكشف بيبان زي ما اتسجل
  for(const fail of ["once","lost"])for(const id of ["s","g"]){
    t=setup();t.rollMonth("2027-01");await tick(5);const one=list=>list.map((s,i)=>({...s,status:i?"absent":"present"}));
    t.server.fail=fail;assert.equal(await t.answer(t.o(id),yes,id==="g"?{students:one(t.rollOf(t.o("g")).students)}:{}),true,fail+" "+id);
    assert.deepEqual([status(t,id),onServer(t,id),t.server.saves,t.log.flash.length,t.log.conflict],["completed","completed",1,0,0],fail+" "+id);
    if(id==="g")assert.deepEqual([marks(t.rollOf(t.o("g"))),marks(t.server.rolls[0]),t.server.rolls[0].revision],["present,absent","present,absent",1],fail);
  }

  // جهاز تاني غيّر الجدول أو الكشف: الإجابة بتتحط على النسخة الجديدة من غير نافذة تعارض
  for(const id of ["s","g"]){
    t=setup();t.rollMonth("2027-01");await tick(5);
    t.server.lessons[1].name="سارة يلماز";
    t.server.rolls=[{lesson_id:"g",source_date:today,source_time:"19:30",session_date:today,session_time:"19:30",topic:"الفاعل",students:[{name:"كريم",status:"absent"},{name:"هالة",status:""}],revision:3}];
    assert.equal(await t.answer(t.o(id),yes),true);
    assert.deepEqual([onServer(t,id),t.server.lessons[1].name,t.log.conflict],["completed","سارة يلماز",0]);
    if(id==="g")assert.deepEqual([marks(t.server.rolls[0]),t.server.rolls[0].revision,t.server.rolls[0].topic],["absent,present",4,"الفاعل"]);
  }

  // تعديل تاني وقت الحفظ بيستنى دوره وبياخد الإجابة معاه
  t=setup();t.server.hold=new Promise(done=>{open=done});
  const a=t.answer(t.o("s"),yes),before=t.lessons(),b=t.commit(before.map(l=>l.id==="g"?{...l,name:"مجموعة 12"}:l));
  await tick();open();t.server.hold=null;
  assert.deepEqual([await a,await b,onServer(t,"s"),t.server.lessons[0].name,t.log.alerts],[true,true,"completed","مجموعة 12",0]);
  // ولو التعديل وقع، الإجابة اللي جت وهو بيتحفظ ما بتاخدوش معاها
  t=setup();t.server.hold=new Promise(done=>{open=done});
  const bad=t.write(now=>now.map(l=>l.id==="g"?{...l,name:"غلط"}:l));await tick();
  const c=t.answer(t.o("s"),yes);t.server.fail="net";open();t.server.hold=null;
  assert.deepEqual([await bad,await c,t.lessons()[0].name,status(t,"s")],[false,false,"مجموعة 11","default"]);
  console.log("answer queue ok");
})().catch(error=>{console.error(error);process.exit(1)});
