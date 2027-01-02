"use strict";
// قسم «الفردي» في صفحة الحضور، وكشف شهر كل طالب فردي.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");require("../package-model.js");require("../lesson-answer.js");
const {MawaeidiScheduleTime:T,MawaeidiLessonModel:M,MawaeidiSessionState:S,MawaeidiPackage:P}=globalThis;
const window={MawaeidiPackage:P,MawaeidiAnswer:globalThis.MawaeidiAnswer};window.parent=window;
const ctx={window,console:{...console,error(){}},setTimeout,clearTimeout,Intl,Date,localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
for(const f of ["screens","att"])vm.runInNewContext(fs.readFileSync(require.resolve("../v2/"+f+".js"),"utf8"),ctx);
const A=window.V2A,tick=()=>new Promise(r=>setImmediate(r));
const component=(state={})=>({state,setState(p){this.state=Object.assign({},this.state,p)}});
const plain=x=>JSON.parse(JSON.stringify(x));
const at=(date,time)=>Date.parse(date+"T"+time+":00Z")/60000;

// النهارده الأحد 20 ديسمبر 2026، الساعة 2 الضهر
function host(raw,{today="2026-12-20",now="14:00",students=[]}={}){
  let lessons=M.normalizeLessons(raw);
  const clock=at(today,now),end=o=>at(o.date,o.time)+(o.duration||o.lesson.duration||60);
  const rawStatus=S.occurrenceRawStatus,ended=o=>end(o)<=clock,autoDone=o=>rawStatus(o)==="default"&&end(o)+2880<=clock;
  const H={
    ready:()=>true,today:()=>today,nowTime:()=>now,addDays:T.addDaysToDateKey,dayName:T.dayNameForDateKey,isAdmin:()=>false,
    lessons:()=>lessons,occurrences:d=>S.datedOccurrencesForDate(d,lessons),rawStatus,ended,autoDone,awaiting:o=>rawStatus(o)==="default"&&ended(o)&&!autoDone(o),
    status:o=>rawStatus(o)!=="default"?rawStatus(o):ended(o)?"completed":at(o.date,o.time)<=clock?"ongoing":"upcoming",inactive:S.occurrenceIsInactive,
    pkg:L=>P.packageInfo(L,today,{occurrences:S.datedOccurrencesForDate,ended:autoDone,waiting:()=>false}),
    lessonPaused:L=>(L.pauses||[]).some(p=>!p.to),students:()=>students,attState:{},attModel:()=>({}),attendanceGroups:async()=>[],
    params:()=>H.p||{},go:(name,p)=>{H.went=[name,plain(p||{})]},back(){},flash:t=>{H.said=t},
    saveLesson:async L=>{H.saved=L;if(H.fail)return false;lessons=lessons.map(x=>x.id===L.id?M.normalizeLesson(L):x);return true},
    packageAction:async(...a)=>{H.action=a;return !H.fail},pauseLessons:async(...a)=>{H.paused=plain(a);return !H.fail},
    answerAll:list=>{H.marked=plain(list.map(({o,a})=>[o.lesson.id,o.date,o.time,a]));if(H.fail)return Promise.resolve(false);
      for(const {o} of list)lessons=lessons.map(L=>L.id===o.lesson.id?S.lessonWithSessionStatus(L,{lessonId:L.id,date:o.date,time:o.time,kind:o.kind,recordId:o.recordId||""},"completed"):L);return Promise.resolve(true)}
  };
  return H;
}
const L=(id,name,slots,x={})=>({id,name,type:"teach",studentType:"individual",duration:60,schedules:slots.map(([day,time,from="2026-12-01"])=>({day,time,from})),...x});
const R=(date,time,status,attendanceKind,x={})=>({id:"b-"+date+time,kind:"base",date,time,status,...(attendanceKind?{attendanceKind}:{}),...x});
const lessons=[
  // سارة: الأحد والأربعاء. 2 اتدرست، 6 بعذر، 9 غياب، 13 اتلغت مدفوعة، 16 لوحدها، 20 النهارده الساعة 5
  L("sara","سارة",[["الأحد","17:00"],["الأربعاء","17:00"]],{studentIds:["s1"],billing:{mode:"monthly"},sessionRecords:[
    R("2026-12-02","17:00","completed"),R("2026-12-06","17:00","cancelled_unpaid","excused",{note:"تعبانة"}),R("2026-12-09","17:00","cancelled_counted","absent"),
    R("2026-12-13","17:00","cancelled_counted","paid"),R("2026-12-27","17:00","cancelled_unpaid","excused")]}),
  // ياسين: درسين لنفس الطالب
  L("yas1","ياسين",[["السبت","12:00"]],{studentIds:["s2"]}),
  L("yas2","ياسين",[["الاثنين","10:00","2026-12-10"]],{studentIds:["s2"],sessionRecords:[R("2026-12-14","10:00","free")]}),
  L("john","جون",[["الأربعاء","12:00"]],{studentIds:["s3"],attendance:"off"}),
  L("omar","عمر",[["الخميس","20:00"]],{studentIds:["s4"],pauses:[{from:"2026-12-11",to:""}]}),
  L("new","زينب",[["الجمعة","09:00","2026-12-25"]],{studentIds:["s5"]}),
  L("me","الشيخ أحمد",[["السبت","08:00"]],{type:"learn"}),
  L("grp","النحو",[["الثلاثاء","19:00"]],{studentType:"group",groupStudents:["ليو","إيما"]})
];
const students=[{id:"s1",first_name:"سارة",photo_url:"https://x.test/sara.jpg"},{id:"s2",first_name:"ياسين"}];

(async()=>{
  for(const screen of ["att-groups","desk-att-groups"]){
    const H=host(lessons,{students}),c=component();A[screen](c,{},H);await tick();
    const view=()=>A[screen](c,{},H),row=name=>view().soloRows.find(x=>x.name===name);
    let v=view();
    // سطر لكل طالب فردي بالترتيب، ومن غير المجموعات ولا «أتعلّم أنا»
    assert.deepEqual([...v.soloRows].map(x=>x.name),["زينب","سارة","عمر","ياسين"]);
    assert.equal(v.soloMonth,"ديسمبر 2026");assert.equal(v.hasSoloList,true);assert.equal(v.soloNone,false);
    // «حضر كام من كام»، والغياب والعذر والإلغاء، والباقي للشهري. والاعتذار المتسجل مقدمًا ما بيتعدش قبل يومه
    const sara=row("سارة");
    assert.equal(sara.due,"2 من 4");assert.equal(sara.barW,"50%");assert.equal(sara.line,"غياب 1 · بعذر 1 · اتلغت 1 · فاضل 3 في الشهر");
    assert.equal(sara.hasWait,false);assert.equal(sara.face.photo,"https://x.test/sara.jpg");assert.equal(sara.meta,"الأحد والأربعاء 5:00 م");
    // درسين لنفس الطالب في سطر واحد: 5 و12 اتحسبوا لوحدهم، و14 مجاني، و19 مستنية
    const yas=row("ياسين");
    assert.equal(yas.due,"3 من 3");assert.equal(yas.hasWait,true);assert.equal(yas.wait,"حصة مستنية تسجيل");
    assert.match(yas.meta,/السبت 12:00 م، .*10:00 ص/);assert.equal(row("زينب").line,"لسه مفيش حصص");assert.equal(row("زينب").hasDue,false);
    assert.match(row("عمر").meta,/واقفة مؤقتًا$/);assert.equal(row("عمر").due,"2 من 2");
    assert.equal(v.dueCount,"1");assert.equal(v.cancelled,"1");assert.equal(v.rateTile,"نسبة حضور المجموعات");
    // الموقوفين ومن غير تسجيل: سطر بيتفتح
    assert.deepEqual([...v.soloFolds].map(f=>f.label),["من غير تسجيل حضور · 1","واقفين مؤقتًا · 1"]);assert.equal(v.soloFolds[0].open,false);
    v.soloFolds[0].toggle();v=view();assert.equal(v.soloFolds[0].open,true);assert.equal(v.soloFolds[1].open,false);
    H.fail=true;await v.soloFolds[0].people[0].act();v=view();assert.equal(v.hasSoloFixErr,true);
    H.fail=false;await v.soloFolds[0].people[0].act();assert.equal(H.saved.attendance,"on");assert.equal(H.said,"اشتغل تسجيل حضور جون");
    v=view();assert.equal(v.hasSoloFixErr,false);assert.equal(v.soloFolds.length,1);assert.equal(row("جون").due,"3 من 3");
    await v.soloFolds[0].people[0].act();assert.deepEqual(H.action,["omar","resume"]);
    // الشهور: اللي فات بأرقامه، ومفيش شهر بعد الحالي
    assert.equal(v.soloNextOff,"true");v.soloNext();assert.equal(view().soloMonth,"ديسمبر 2026");
    v.soloPrev();v=view();assert.equal(v.soloMonth,"نوفمبر 2026");assert.equal(v.soloNextOff,"false");assert.equal(v.soloNone,true);assert.equal(v.soloNoneText,"مفيش حصص فردية في نوفمبر 2026.");
    v.soloNext();view().soloRows.find(x=>x.name==="سارة").open();assert.deepEqual(H.went,["att-group",{l:"solo",who:"s:s1",ym:"2026-12"}]);
  }

  // أول الشهر قبل أول حصة: بيفتح على الشهر اللي فات، ولما حصة تعدّي يرجع للشهر الحالي
  {
    const open=async o=>{const H=host(lessons,o),c=component();A["att-groups"](c,{},H);await tick();return A["att-groups"](c,{},H)};
    let v=await open({today:"2027-01-01",now:"08:00"});
    assert.equal(v.soloMonth,"ديسمبر 2026");assert.equal(v.soloRows.find(x=>x.name==="زينب").due,"1 من 1");assert.equal(v.soloNextOff,"false");
    v=await open({today:"2027-01-02",now:"13:30"});
    assert.equal(v.soloMonth,"يناير 2027");assert.equal(v.soloRows.some(x=>x.name==="عمر"),false,"الموقوف من غير حصص في الشهر بيبان تحت بس");
    // مدرّس لسه بادئ: الحصص الجاية زي ما هي. ومدرّس من غير فردي: القسم مش موجود
    const fresh=host([L("z","زينب",[["الجمعة","09:00","2026-12-25"]])]),c=component();A["desk-att-groups"](c,{},fresh);await tick();
    assert.equal(A["desk-att-groups"](c,{},fresh).showSoon,true);
    const none=host([lessons.at(-1)]),d=component();A["desk-att-groups"](d,{},none);await tick();v=A["desk-att-groups"](d,{},none);
    assert.equal(v.hasSoloList,false);assert.equal(v.rateTile,"نسبة الحضور");
    // فردي بس: اللي اتلغى ما بيطلّعش عدادات المجموعات بأصفار
    const solo=host([lessons[0]]),e=component();A["desk-att-groups"](e,{},solo);await tick();v=A["desk-att-groups"](e,{},solo);
    assert.equal(v.showStats,false);assert.equal(v.showSoon,false);assert.equal(v.soloRows.length,1);
  }

  // كشف الشهر: نفس صفحة كشف المجموعة
  for(const screen of ["att-group","desk-att-group"]){
    const H=host(lessons,{students}),c=component(),sheet=()=>A[screen](c,{},H);H.p={l:"solo",who:"s:s1",ym:"2026-12"};
    let v=sheet();
    assert.deepEqual([v.isSolo,v.isGroup,v.groupTitle,v.monthLabel,v.backLabel,v.exportLabel],[true,false,"سارة","ديسمبر 2026","الحضور والغياب","تقرير الطالب"]);
    assert.deepEqual(plain(v.stats).map(x=>x.l+" "+x.v),["اتدرست 2","غياب 1","بعذر 1","مستنية تسجيل 0"]);
    // الأحدث الأول، ومن الجاية أقرب حصة بس. والمتسجل مقدمًا بيبان بحالته
    assert.deepEqual([...v.soloSessions].map(x=>x.day+" "+x.pill),["27 غاب بعذر","20 قادمة","16 اتحسبت لوحدها","13 اتلغت مدفوعة","9 غاب","6 غاب بعذر","2 اتدرست"]);
    assert.equal(v.soloSessions[5].note,"تعبانة");assert.equal(v.soloSessions[1].btn,"التفاصيل");assert.equal(v.soloSessions[2].cls,"so-pill auto");
    v.soloSessions[4].open();assert.deepEqual(H.went,["status",{l:"sara",d:"2026-12-09",t:"17:00",kind:"base",recordId:H.went[1].recordId}]);assert.ok(H.went[1].recordId);
    // أيام الشهر: ديسمبر 2026 بيبدأ التلات، فأول خانة (الاتنين) فاضية
    assert.equal(v.calDays.length,35);assert.equal(v.calDays[0].n,"");assert.equal(v.calDays[1].n,"1");
    const day=n=>v.calDays.find(x=>x.n===String(n));
    assert.deepEqual([2,6,9,13,16,20,23].map(n=>day(n).cls),["so-day present","so-day excused","so-day absent","so-day cancel","so-day auto","so-day next today","so-day next"]);
    assert.equal(day(3).has,false);assert.equal(day(9).aria,"الأربعاء 9 ديسمبر: غاب");
    assert.deepEqual([...v.calKey].map(x=>x.l),["اتدرست","اتحسبت لوحدها","غاب","بعذر","اتلغت","جاية"]);
    v.openExport();assert.deepEqual(H.went,["att-export",{l:"solo",kind:"student",who:"s:s1",from:"2026-12",to:"2026-12"}]);
    assert.equal(v.hasFile,true);v.openFile();assert.deepEqual(H.went,["student-profile",{id:"s1"}]);
    v.nextMonth();assert.equal(sheet().monthLabel,"ديسمبر 2026");v.prevMonth();v=sheet();
    assert.equal(v.monthLabel,"نوفمبر 2026");assert.equal(v.noSoloSessions,true);assert.equal(v.noSoloText,"مفيش حصص في نوفمبر 2026.");

    // المستنية تسجيل: «اتدرست» من الكشف على طول، و«ماحصلتش» بتسأل عن السبب
    c.state={};H.p={l:"solo",who:"s:s2",ym:"2026-12"};v=sheet();
    const wait=v.soloSessions.find(x=>x.wait);assert.equal(wait.day,"19");assert.deepEqual([v.stats[3].cls,v.stats[3].s],["due","مستنية"]);assert.match(wait.title,/ياسين/);
    wait.miss();assert.equal(H.went[0],"status");assert.equal(H.went[1].initialAction,"miss");
    H.said="";H.fail=true;wait.done();await tick();v=sheet();assert.equal(v.stats[3].v,"1");assert.equal(H.said,"");
    H.fail=false;v.soloSessions.find(x=>x.wait).done();await tick();v=sheet();
    assert.deepEqual(H.marked,[["yas1","2026-12-19","12:00",{held:"yes",free:false,why:"",mode:""}]]);
    assert.equal(H.said,"ياسين: اتدرست");assert.deepEqual(plain(v.stats).map(x=>x.v),["4","0","0","0"]);

    // طالب اتمسح أو رابط قديم: بيرجع لصفحة الحضور
    const gone=component();H.p={l:"solo",who:"s:nobody"};A[screen](gone,{},H);await new Promise(r=>setTimeout(r,5));assert.equal(H.went[0],"att-groups");
    // كشف المجموعة زي ما هو
    const g=component();H.p={};H.attState={};v=A[screen](g,{},H);assert.equal(v.isGroup,true);assert.equal(v.isSolo,false);v.openExport();assert.equal(H.went[0],"att-export");
  }

  // الصفحات الأربعة بتستخدم نفس الملف، وكل صفحة كشف بتختار بين المجموعة والطالب
  const html=name=>fs.readFileSync(path.join(__dirname,"../v2/D-"+name+".dc.html"),"utf8");
  for(const name of ["att-group","desk-att-group"])for(const key of ["isGroup","isSolo","soloSessions","exportLabel"])assert.ok(html(name).includes("{{"+key+"}}"),name+" "+key);
  for(const name of ["att-groups","desk-att-groups"])for(const key of ["hasSoloList","soloRows","soloFolds","soloMonth"])assert.ok(html(name).includes("{{"+key+"}}"),name+" "+key);
  // الرابط اللي فوق اسم الطالب جوه العنوان، عشان لونه يتغيّر معاه بالليل
  assert.ok(html("desk-att-group").split('class="so-back"')[0].split("<header").pop().indexOf("</header>")<0);
  console.log("v2 solo attendance: ok");
})().catch(error=>{console.error(error);process.exit(1)});
