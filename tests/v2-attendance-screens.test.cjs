"use strict";
// شاشات الحضور الجديدة: قائمة المجموعات، كشف الشهر، كشف أي حصة، والتصدير.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");require("../attendance-model.js");require("../lesson-answer.js");
const model=globalThis.MawaeidiAttendanceModel;
const {normalizeLesson}=globalThis.MawaeidiLessonModel;
const session=globalThis.MawaeidiSessionState,{lessonWithSessionStatus}=session;

const window={MawaeidiAnswer:globalThis.MawaeidiAnswer};window.parent=window;
const context={window,console,setTimeout,clearTimeout,Intl,Date};
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),context);
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/att.js"),"utf8"),context);
const A=window.V2A;
const same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const tick=()=>new Promise(done=>setImmediate(done));
const component=(state={})=>({state,setState(patch){this.state=Object.assign({},this.state,patch)}});

// مجموعة «النحو»: الثلاثاء والسبت 6 م، من أول ديسمبر 2026. النهارده الخميس 17 ديسمبر، 6:30 م:
// حصة الثلاثاء 15 لسه جوه اليومين، وحصة 1 ديسمبر اللي من غير كشف اتحسبت لوحدها.
const today="2026-12-17",now="18:30";
const end=o=>Date.parse(o.date+"T"+o.time+":00Z")/60000+(o.duration||o.lesson.duration||60),clock=Date.parse(today+"T"+now+":00Z")/60000;
const rawStatus=session.occurrenceRawStatus,ended=o=>end(o)<=clock,autoDone=o=>rawStatus(o)==="default"&&end(o)+2880<=clock;
let lesson=normalizeLesson({id:"g",name:"النحو",type:"teach",studentType:"group",groupStudents:["سارة","جون"],duration:60,
  schedules:[{day:"الثلاثاء",time:"18:00"},{day:"السبت",time:"18:00"}]});
lesson=lessonWithSessionStatus(lesson,{date:"2026-12-12",time:"18:00",kind:"base"},"cancelled_counted");
const roster=model.monthlySessions({group:{active_since:"2026-12-01"},lesson,records:[],start:"2026-12-01",end:"2026-12-31"})[0].students;
const [sara,john]=roster;
const rec=(date,marks,topic="")=>({lesson_id:"g",source_date:date,source_time:"18:00:00",session_date:date,session_time:"18:00:00",topic,revision:1,
  students:[{...sara,status:marks[0]},{...john,status:marks[1],note:marks[2]||""}]});
const records=[rec("2026-12-05",["present","present"],"الحال"),rec("2026-12-08",["present","absent","سافر"]),rec("2026-12-15",["present",""])];
const old={lesson_id:"old",source_date:"2026-08-30",source_time:"10:00:00",session_date:"2026-08-30",session_time:"10:00:00",topic:"",revision:1,
  students:[{id:"x",name:"علي",status:"present",note:""}]};
const group={lesson_id:"g",name:"النحو",active_since:"2026-12-01"};

const calls={go:[],saved:[],files:[],answers:[],loads:0};let stamp=0;
function groupResult(lessonId,start,end){
  if(lessonId!=="g")return {state:"missing"};
  const sessions=model.monthlySessions({group,lesson,records,start,end,held:true,autoDone});
  return {state:"ok",userId:"u",group,lesson,active:true,name:"النحو",sessions,summary:model.summarize(sessions,today,lesson.groupStudents,now)};
}
const H={
  ready:()=>true,today:()=>today,nowTime:()=>now,lessons:()=>[lesson],occurrences:d=>session.datedOccurrencesForDate(d,[lesson]),
  rawStatus,ended,autoDone,awaiting:o=>rawStatus(o)==="default"&&ended(o)&&!autoDone(o),inactive:session.occurrenceIsInactive,
  rollOf:o=>({state:"ok",students:records.find(r=>r.session_date===o.date)?.students||roster}),rollStamp:()=>stamp,flash:t=>{calls.said=t},
  answerAll:async list=>{calls.answers.push(list);return true},addDays:(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10),
  params:()=>H.p||{},attState:{},attModel:()=>model,
  go:(name,p)=>calls.go.push([name,p||{}]),
  attendanceGroup:async(l,s,e)=>groupResult(l,s,e),
  attendanceGroups:async ym=>{
    calls.loads++;if(H.offline)throw new Error("offline");
    const g=groupResult("g",ym+"-01",ym+"-31");
    return [{lessonId:"g",name:"النحو",lesson,group,active:true,sessions:g.sessions,summary:g.summary,saved:3,recorded:3,overallRate:83,
      recent:[{rate:100},{rate:50},{rate:100}],lastDate:"2026-12-15",roster:2},
      {lessonId:"old",name:"الصيف",lesson:null,group:{lesson_id:"old",name:"الصيف",active_since:null},active:false,sessions:[],
        summary:model.summarize([],today,[],now),saved:1,recorded:1,overallRate:100,recent:[{rate:100}],lastDate:old.session_date,roster:1}];
  },
  savedAndClose:(...a)=>{calls.closed=a},
  attendanceSaveSession:async(l,session,students,topic)=>{calls.saved.push({l,session,students,topic});return {ok:true}},
  downloadFile:(text,name,type)=>{calls.files.push({text,name,type});return true}
};
const view=(name,c)=>A[name](c,{},H);

async function test(){
  // قائمة المجموعات
  for(const name of ["att-groups","desk-att-groups"]){
    const c=component({tab:"active"});
    assert.equal(view(name,c).tabNote,"بنحمّل المجموعات…");
    await tick();
    const v=view(name,c);
    assert.equal(v.groups.length,1);
    assert.equal(v.groups[0].name,"مجموعة «النحو»");
    assert.match(v.groups[0].meta,/طالبين · الثلاثاء والسبت 6:00 م/);
    assert.equal(v.groups[0].wait,"حصة مستنية تسجيل");assert.equal(v.groups[0].pct,"80%");
    // حصة المجموعة المستنية بنفس زرارين الفردي
    assert.equal(v.dueCount,"1");assert.equal(v.todoTitle,"حصة مستنية تسجيل");assert.equal(v.hasTodoAll,false);
    same(v.todo.map(t=>[t.name,t.when,t.face.isGroup]),[["مجموعة «النحو»","الثلاثاء 15 ديسمبر · 6:00 م",true]]);
    calls.go.length=0;v.todo[0].miss({});assert.equal(calls.go[0][0],"status");assert.equal(calls.go[0][1].initialAction,"miss");
    calls.answers.length=0;v.todo[0].done({});same(calls.answers[0].map(x=>[x.o.date,x.a.held]),[["2026-12-15","yes"]]);
    assert.equal(v.tabs[1].l,"الأرشيف · 1");
    v.tabs[1].pick();
    const archive=view(name,c);
    assert.equal(archive.groups[0].name,"مجموعة «الصيف»");
    assert.equal(archive.groups[0].done,"كشف واحد محفوظ");
    calls.go.length=0;v.groups[0].open({preventDefault(){}});
    same(calls.go[0],["att-group",{l:"g",ym:"2026-12"}]);
    // بعد أي إجابة الأرقام بتتحمّل تاني، والقديمة ظاهرة لحد ما توصل (ولو النت فصل)
    const before=calls.loads;stamp++;assert.equal(view(name,c).groups.length,1);assert.equal(view(name,c).tabNote.includes("بنحمّل"),false);
    H.offline=true;await new Promise(done=>setTimeout(done,560));H.offline=false;
    assert.equal(calls.loads,before+1);assert.equal(view(name,c).loadFailed,false);assert.equal(view(name,c).groups.length,1);
  }

  // شهر جديد لسه ما اتسجلش فيه حاجة: آخر شهر فيه كشوف يفضل باين ويتفتح هو، وبعد أول تسجيل الشهر الجديد يرجع الأساس
  const load=H.attendanceGroups,bare={present:0,excused:0,absent:0,complete:0,pending:0,cancelled:0,rate:null,students:[]};
  for(const name of ["att-groups","desk-att-groups"])for(const [summary,ym,pct,short,done] of [
    [bare,"2026-11","80%","نوفمبر: 5 حصص اتسجلت","نوفمبر: 5 حصص اتسجلت"],
    [{...bare,present:2,complete:1,rate:100},"2026-12","100%","حصة واحدة اتسجلت","حصة واحدة اتسجلت · نوفمبر: 5 حصص"]]){
    H.attendanceGroups=async m=>(await load(m)).slice(0,1).map(g=>({...g,summary,before:{ym:"2026-11",count:5,rate:80}}));
    const c=component({tab:"active"});view(name,c);await tick();
    const g=view(name,c).groups[0];
    assert.equal(g.pct,pct);assert.equal(g.done,done);assert.ok(g.short.startsWith(short.trim()),g.short);assert.match(g.short,/نوفمبر: 5 حصص/);
    calls.go.length=0;g.open({preventDefault(){}});same(calls.go[0],["att-group",{l:"g",ym}]);
  }
  H.attendanceGroups=load;

  // كشف شهر المجموعة
  H.p={l:"g",ym:"2026-12"};
  for(const name of ["att-group","desk-att-group"]){
    const c=component({m:0,f:"all",v:"sheet"});
    view(name,c);await tick();
    const v=view(name,c);
    assert.equal(v.groupTitle,"مجموعة «النحو»");
    assert.equal(v.monthLabel,"ديسمبر 2026");
    assert.equal(v.pending,"1");assert.equal(v.complete,"2");assert.equal(v.cancelled,"1");
    assert.equal(v.rate,"80%");
    const jon=v.studs.find(r=>r.name==="جون");
    assert.equal(jon.a,"1");assert.equal(jon.pct,"50%");
    assert.equal(v.sessions[0].pill,"قادمة");
    // الملغية بسببها، واتحسبت ولا لأ
    const late=v.sessions.find(s=>s.pill==="الطلاب لغوا");assert.equal(late.title,"اتلغت واتحسبت · 6:00 م");
    calls.go.length=0;late.menu({preventDefault(){}});assert.equal(calls.go[0][0],"status");assert.equal(calls.go[0][1].d,"2026-12-12");
    const part=v.sessions.find(s=>s.pill==="تسجيل ناقص");
    // اللي لسه ما اتسجلش (أو اتحسب لوحده) بيفتح «الحصة دي اتاخدت؟»، واللي اتسجل بيفتح الكشف الكامل
    calls.go.length=0;part.open({preventDefault(){}});assert.equal(calls.go[0][0],"status");assert.equal(calls.go[0][1].d,"2026-12-15");
    const alone=v.sessions.find(s=>s.pill==="اتحسبت لوحدها");assert.equal(alone.day,"1");assert.equal(alone.btn,"سجّل");
    calls.go.length=0;alone.open({preventDefault(){}});assert.equal(calls.go[0][0],"status");
    calls.go.length=0;v.sessions.find(s=>s.day==="8").open({preventDefault(){}});
    same(calls.go[0],["att-session",{l:"g",sd:"2026-12-08",st:"18:00",ym:"2026-12"}]);
    v.filters[1].pick();
    assert.equal(view(name,c).sessions.length,1);
    calls.go.length=0;jon.open();same(calls.go[0],["att-export",{l:"g",kind:"student",who:john.id,from:"2026-12",to:"2026-12"}]);
    view(name,c).prevMonth();assert.equal(view(name,c).monthLabel,"نوفمبر 2026");
  }

  // إخفاء يوم من الكشف: لازم سبب، والتأجيل بينقل الحصة، والفشل بيفضل في النافذة
  for(const name of ["att-group","desk-att-group"]){
    const hides=[],moves=[],flashes=[];let good=true;
    Object.assign(H,{hideSession:async(...a)=>{hides.push(a);return good},saveOccurrence:async(...a)=>{moves.push(a);return true},moveProblem:()=>"",flash:t=>flashes.push(t)});
    const c=component({m:0,f:"all",v:"sheet"});view(name,c);await tick();
    const first=groupResult("g","2026-12-01","2026-12-31").sessions.find(s=>s.date==="2026-12-01");
    const ask=()=>{c.setState({hd:{id:first.id}});return view(name,c)};
    let v=ask();
    assert.equal(v.hideOpen,true);assert.equal(v.hideOff,"true");v.hideSave();await tick();assert.equal(hides.length,0,"no reason, no save");
    v.hideWhy.find(w=>/مش فاكر/.test(w.l)).pick();good=false;view(name,c).hideSave();await tick();
    assert.equal(hides[0][0],"g");assert.equal(hides[0][1].date,"2026-12-01");assert.equal(hides[0][2],"unknown");
    assert.match(view(name,c).hideErr,/ما اتحفظش/);
    good=true;view(name,c).hideSave();await tick();await tick();assert.equal(flashes.length,1);
    ask().hideWhy.find(w=>/اتأجلت/.test(w.l)).pick();
    v=view(name,c);assert.equal(v.hideMove,true);v.hideSave();await tick();assert.equal(moves.length,0);assert.match(view(name,c).hideErr,/اليوم الجديد/);
    view(name,c).hideDateSet({target:{value:"2026-12-20"}});view(name,c).hideSave();await tick();
    same(moves[0].slice(1),["rescheduled",{date:"2026-12-20",time:"18:00"}]);
  }

  // كشف حصة قديمة: ملاحظة لكل طالب وموضوع الحصة
  H.p={l:"g",sd:"2026-12-15",st:"18:00",ym:"2026-12"};
  const c=component({picker:false});
  view("att-session",c);await tick();
  let s=view("att-session",c);
  assert.equal(s.subTitle,"كشف الحصة");
  assert.equal(s.students.length,2);
  assert.equal(s.students[1].p.on,"true");
  s.students[1].a.set();
  view("att-session",c).students[1].toggleNote();
  view("att-session",c).students[1].setNote({target:{value:"اتأخر في المواصلات "}});
  view("att-session",c).setTopic({target:{value:" المبني للمجهول "}});
  s=view("att-session",c);
  assert.equal(s.footer,"حضر 1 من 2 · غاب 1");
  await s.save();
  same(calls.saved[0].students.map(x=>[x.status,x.note]),[["present",""],["absent","اتأخر في المواصلات"]]);
  assert.equal(calls.saved[0].topic,"المبني للمجهول");
  assert.match(view("att-session",c).footer,/اتحفظ الكشف/);
  assert.match(calls.closed[0],/^اتحفظ حضور .*: حضر 1 من 2 · غياب 1$/);assert.ok(calls.closed[1].includes("att-session"),"the sheet closes itself after saving");
  // اختيار حصة ملغية من القائمة
  const pick=view("att-session",c).pickList.find(p=>p.pill==="ملغية");
  pick.pick();
  s=view("att-session",c);
  assert.equal(s.hasMsg,true);assert.match(s.msg,/اتلغت/);assert.equal(s.saveOff,"true");
  // الشهر اللي قبله مايضيعش الحصة المختارة
  view("att-session",c).pickPrev();await tick();
  assert.equal(view("att-session",c).pickMonth,"نوفمبر 2026");
  assert.match(view("att-session",c).sessionLabel,/12 ديسمبر/);
  // حصة قديمة أكتر من أسبوع
  H.p={l:"g",sd:"2026-12-01",st:"18:00",ym:"2026-12"};
  const c2=component();view("desk-att-session",c2);await tick();
  assert.equal(view("desk-att-session",c2).subTitle,"كشف حصة قديمة");

  // التصدير: طالب واحد، ومجموعة كاملة بفترة
  H.p={l:"g",kind:"student",who:john.id,from:"2026-12",to:"2026-12"};
  const x=component({kind:"class",who:"ج",o:{notes:true,abs:true,det:false},fmt:"pdf"});
  view("att-export",x);await tick();view("att-export",x);await tick();
  let e=view("att-export",x);
  assert.equal(e.isStudent,true);
  assert.match(e.preview,/تقرير جون في مجموعة «النحو» شهر ديسمبر 2026/);
  e.formats[2].pick();await view("att-export",x).run();
  const csv=calls.files.at(-1);
  assert.match(csv.name,/\.csv$/);assert.match(csv.text,/2026-12-08/);assert.match(csv.text,/سافر/);
  view("att-export",x).kinds[0].pick();
  view("att-export",x).opts[2].flip();
  view("att-export",x).fromSet({target:{value:"2026-10"}});view("att-export",x);await tick();
  e=view("att-export",x);
  assert.equal(e.fromVal,"2026-10");
  assert.match(e.preview,/من أكتوبر لديسمبر 2026: طالبين، 3 حصص، نسبة الحضور 80%/);
  e.formats[1].pick();await view("att-export",x).run();
  const html=calls.files.at(-1);
  assert.match(html.text,/<title>تقرير حضور مجموعة «النحو»<\/title>/);
  assert.match(html.text,/تفاصيل الحصص/);assert.match(html.text,/تواريخ الغياب/);
  assert.doesNotMatch(html.text,/<script/);
  view("att-export",x).fromSet({target:{value:"2099-01"}});
  assert.equal(view("att-export",x).fromVal,"2026-10","future month is ignored");
  view("att-export",x).toSet({target:{value:"2026-09"}});
  assert.equal(view("att-export",x).runOff,"true");
}

// تبويب «الحضور» من غير حصة بيفتح قائمة المجموعات؛ مع حصة بيفتح الكشف السريع
async function nav(){
  const source=fs.readFileSync(require.resolve("../v2/host.js"),"utf8");
  let frame=null,resolveRole;
  const win={innerWidth:390,addEventListener(){}};
  const ctx={window:win,console,URLSearchParams,location:{pathname:"/",search:""},history:{pushState(){}},
    currentUser:{id:"admin"},cloudReady:true,render(){},setInterval(){},
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}},
    document:{body:{classList:{add(){},remove(){}},appendChild(){}},documentElement:{style:{}},getElementById:()=>null,
      createElement:()=>(frame={style:{},remove(){}})},
    cloud:{from:()=>({select:()=>({eq:()=>({maybeSingle:()=>new Promise(done=>{resolveRole=done})})})})}
  };
  vm.runInNewContext(source,ctx);
  const H=win.MawaeidiV2;
  H.notify();resolveRole({data:{user_id:"admin"},error:null});await tick();
  ctx.sync&&ctx.sync();
  assert.ok(frame,"admin mounts the new design");
  H.go("attendance");assert.match(frame.src,/D-att-groups\.dc\.html/);
  H.go("attendance",{l:"g",d:"2026-12-15",t:"18:00"});assert.match(frame.src,/D-attendance\.dc\.html/);
  win.innerWidth=1440;H.go("D-attendance.dc.html");assert.match(frame.src,/D-desk-att-groups\.dc\.html/);
  H.go("att-group",{l:"g"});assert.match(frame.src,/D-desk-att-group\.dc\.html/);
  assert.equal(H.wired("att-export"),true);
}
test().then(nav).then(()=>console.log("Attendance groups, month sheet, any-session roll with notes, export and tab routing passed."))
  .catch(e=>{console.error(e);process.exitCode=1});
