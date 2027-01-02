"use strict";
// الحضور بيشغّل الباقة معاه، والباقة بتحسب المتسجل قبلها، والكشف كله على بعضه.
// الحالة الحقيقية: مجموعة الأحد والتلات والخميس من غير باقة، اتسجل لها 5 حصص في ديسمبر و29 اتلغت من غير حساب.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
for(const name of ["schedule-time","lesson-model","session-state","package-model","money-model","lesson-answer","attendance-model"])require("../"+name+".js");
const T=global.MawaeidiScheduleTime,M=global.MawaeidiLessonModel,S=global.MawaeidiSessionState,P=global.MawaeidiPackage,model=global.MawaeidiAttendanceModel;
const win={MawaeidiPackage:P,MawaeidiMoney:global.MawaeidiMoney,MawaeidiLessonModel:M,MawaeidiAnswer:global.MawaeidiAnswer};win.parent=win;
const ctx={window:win,console,setTimeout,clearTimeout,queueMicrotask,localStorage:{getItem:()=>null,setItem(){},removeItem(){}},document:{getElementById:()=>null,querySelector:()=>null},Intl,Date,Math,JSON,Promise};
for(const f of ["student-link","screens","att"])vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../v2/"+f+".js"),"utf8"),ctx);
const A=win.V2A,tick=()=>new Promise(r=>setImmediate(r)),plain=x=>JSON.parse(JSON.stringify(x));
const component=(state={})=>({state,setState(p){this.state=Object.assign({},this.state,p)}});
const today="2027-01-02",now="09:00",at=(d,t)=>Date.parse(d+"T"+t+":00Z")/60000;
// نفس كود host.js: الباقات وبداية الكشف
const code=fs.readFileSync(path.join(__dirname,"../v2/host.js"),"utf8"),cut=(a,b)=>{const i=code.indexOf(a),j=code.indexOf(b,i);assert.ok(i>0&&j>i,a);return code.slice(i,j)};
const end=o=>at(o.date,o.time)+60,raw=S.occurrenceRawStatus,ended=o=>end(o)<=at(today,now),autoDone=o=>raw(o)==="default"&&end(o)+2880<=at(today,now),awaiting=o=>raw(o)==="default"&&ended(o)&&!autoDone(o);
const env={window:win,currentDateKey:()=>today,addDaysToDateKey:T.addDaysToDateKey,datedOccurrencesForDate:S.datedOccurrencesForDate,pkg:L=>P.packageInfo(L,today,{occurrences:S.datedOccurrencesForDate,ended:autoDone,waiting:awaiting})};
const real=new Function("env",`with(env){${cut("  function rollsFrom(","  // كشف المجموعة بيبدأ")}${cut("  const packCache=","  // أول كشف محفوظ")}${cut("  function sheetStart(","  async function attendanceGroups(")}return {rollsFrom,packs,sheetStart}}`)(env);

const R=(date,status="completed")=>({id:"b"+date,kind:"base",date,time:"19:00",status});
const g11={id:"g",name:"مجموعة 11",type:"teach",studentType:"group",groupStudents:["كريم","هالة"],duration:60,schedules:["الأحد","الثلاثاء","الخميس"].map(day=>({day,time:"19:00"})),
  sessionRecords:[...["20","22","24","27","31"].map(d=>R("2026-12-"+d)),R("2026-12-29","cancelled_unpaid")]};
function host(list){
  let lessons=M.normalizeLessons(list);
  const H={ready:()=>true,today:()=>today,nowTime:()=>now,addDays:T.addDaysToDateKey,dayName:T.dayNameForDateKey,isAdmin:()=>false,lessons:()=>lessons,students:()=>[],zones:()=>[],alertLeads:()=>[],fmt:t=>t,
    occurrences:d=>S.datedOccurrencesForDate(d,lessons),occurrencesOf:(d,L)=>S.datedOccurrencesForDate(d,[L]),rawStatus:raw,status:raw,ended,autoDone,awaiting,inactive:S.occurrenceIsInactive,pkg:env.pkg,packs:real.packs,
    firstUpcoming:()=>"2027-01-03",lessonStart:M.lessonStart,normalizeLesson:M.normalizeLesson,buildLesson:r=>M.normalizeLesson({...r,id:"n"}),lessonConflicts:()=>[],lessonPaused:()=>false,
    attendanceConfig:async()=>!!H.on,attendanceFirst:async()=>H.roll||"",attState:{},attModel:()=>model,params:()=>H.p||{},go:(n,p)=>{H.went=[n,plain(p||{})]},back(){},flash(){},savedAndClose(){},
    saveLesson:async(L,change)=>{H.saved=plain(L);H.change=plain(change||null);return true},
    attendanceGroup:async()=>{const lesson=lessons[0],group={lesson_id:"g",name:lesson.name,active_since:"2026-12-20"},start=real.sheetStart(group,[],today);
      const sessions=model.monthlySessions({group,lesson,records:[],start,end:"2027-02-02",held:true,autoDone});return {state:"ok",group,lesson,active:true,name:lesson.name,sessions,summary:model.summarize(sessions,today,lesson.groupStudents,now)}}};
  return H;
}
const form=(c,H)=>A["lesson-form"](c,{},H);

(async()=>{
  // أول حصة متسجلة: اللي ما اتحسبتش مش بداية، واللي قبل آخر باقة اتقفلت مش داخلة
  assert.equal(P.firstRecorded(g11),"2026-12-20");assert.equal(P.firstRecorded(g11,"2026-12-24"),"2026-12-27");
  assert.equal(P.firstRecorded({sessionRecords:[R("2026-12-29","cancelled_unpaid")]}),"");assert.equal(P.firstRecorded(null),"");

  // تشغيل الحضور من التعديل: الباقة بتشتغل معاه وبتعدّ الخمسة، وقفله قبل الحفظ بيرجّعها زي ما كانت
  {
    const H=host([g11]),c=component();H.p={l:"g"};form(c,H);await tick();await tick();
    let v=form(c,H);assert.equal(v.attSwitch,"false");assert.equal(v.isPkg,false);
    v.attToggle();v=form(c,H);assert.equal(v.attSwitch,"true");assert.equal(v.isPkg,true);assert.equal(v.pkgSize,"12");assert.equal(v.pkgStart,"2026-12-20");
    assert.match(v.pkgText,/^حسبنا المتسجل من .*20 ديسمبر\. اتخصم 5 من 12 · فاضل 7 حصص/);
    v.attToggle();assert.equal(form(c,H).isPkg,false);form(c,H).attToggle();
    await form(c,H).save({preventDefault(){}});await tick();
    assert.equal(H.saved.billing.start,"2026-12-20");assert.equal(H.saved.billing.size,12);assert.equal(H.change.fresh,true);assert.equal(H.change.since,"2026-12-20");
    // أول يوم بيتغيّر، و«من غير» بتفضل اختيار حتى والحضور شغال
    form(c,H).pkgStartSet({target:{value:"2026-12-27"}});assert.match(form(c,H).pkgText,/اتخصم 2 من 12/);
    form(c,H).bills[0].pick();v=form(c,H);assert.equal(v.isPkg,false);assert.equal(v.attSwitch,"true");
  }
  // اللي كان شهري: اللي فات بتاع شهره، فالباقة بتبدأ من الحصة الجاية. وبعد باقة قديمة بتبدأ من بعدها
  {
    const H=host([{...g11,billing:{mode:"monthly"}}]),c=component();H.p={l:"g"};form(c,H).bills[2].pick();assert.equal(form(c,H).pkgStart,"2027-01-03");
    const old=host([{...g11,billing:{mode:"none",history:[{size:2,start:"2026-12-20",end:"2026-12-22"}]}}]),d=component();old.p={l:"g"};form(d,old).bills[2].pick();assert.equal(form(d,old).pkgStart,"2026-12-24");
  }
  // كشوف محفوظة أقدم من حالة الحصص: الباقة والكشف بيبدأوا من الأقدم
  {
    const H=host([g11]),c=component();H.roll="2026-12-15";H.p={l:"g",att:"on",billing:"package",focus:"bill",since:"2027-01-03"};form(c,H);await tick();await tick();
    const v=form(c,H);assert.equal(v.attSwitch,"true");assert.equal(v.pkgStart,"2026-12-15");
    assert.equal(real.rollsFrom(g11),"2026-12-20");assert.equal(real.rollsFrom({...g11,billing:{mode:"package",size:8,start:"2026-12-15"}}),"2026-12-15");assert.equal(real.rollsFrom({},"2026-12-31"),"2026-12-31");assert.equal(real.rollsFrom({}),today);
  }
  // الكشف: من غير باقة الحصص ورا بعض والشهر عنوان، وبالباقة الحالية فوق والقديمة تحتها
  for(const screen of ["att-group","desk-att-group"]){
    const see=async L=>{const H=host([L]),c=component({v:"sessions"});H.p={l:"g"};A[screen](c,{},H);await tick();return [A[screen](c,{},H),H,c]};
    let [v,H,c]=await see(g11);
    assert.deepEqual(plain(v.parts).map(x=>[x.title,x.cls,x.rows.map(r=>r.day).join()]),[["يناير 2027","sh-month","3"],["ديسمبر 2026","sh-month","31,29,27,24,22,20"]]);
    assert.match(v.parts[1].rows[0].title,/^الحصة 5 ·/);assert.equal(v.parts[1].sub,"5 حصص");
    assert.equal(v.hasOffer,true);v.offer();assert.deepEqual(H.went,["lesson-form",{l:"g",billing:"package",focus:"bill"}]);
    [v,H,c]=await see({...g11,billing:{mode:"package",size:12,start:"2026-12-27",history:[{size:3,start:"2026-12-20",end:"2026-12-24"}]}});
    assert.deepEqual(plain(v.parts).map(x=>x.title),["الباقة الحالية","يناير 2027","ديسمبر 2026","باقة 3 حصص","ديسمبر 2026"]);
    assert.match(v.parts[0].sub,/^اتحسب 2 من 12 · فاضل 10 حصص/);assert.equal(v.parts[0].hasBar,true);assert.equal(v.hasOffer,false);
    assert.match(v.parts[2].rows[0].title,/^الحصة 2 من 12/);assert.match(v.parts[4].rows[0].title,/^الحصة 3 من 3/);
    // كشف طويل: أول 40 حصة، والباقي بدوسة
    const long={...g11,schedules:["الأحد","الثلاثاء","الخميس"].map(day=>({day,time:"19:00",from:"2026-06-01"})),sessionRecords:[R("2026-06-02")]};
    H=host([long]);const g=H.attendanceGroup;H.attendanceGroup=async()=>{const r=await g();const group={...r.group,active_since:"2026-06-02"};const sessions=model.monthlySessions({group,lesson:r.lesson,records:[],start:"2026-06-02",end:today,held:true,autoDone});return {...r,group,sessions,summary:model.summarize(sessions,today,[],now)}};
    c=component({v:"sessions"});H.p={l:"g"};A[screen](c,{},H);await tick();v=A[screen](c,{},H);
    const n=x=>x.parts.reduce((t,p)=>t+p.rows.length,0);assert.equal(n(v),40);assert.equal(v.hasOlder,true);v.older();assert.equal(n(A[screen](c,{},H)),80);
  }
  for(const f of ["att-group","desk-att-group"]){const h=fs.readFileSync(path.join(__dirname,"../v2/D-"+f+".dc.html"),"utf8");for(const k of ["parts","hasOffer","hasOlder","hasScope"])assert.ok(h.includes("{{"+k+"}}"),f+" "+k)}
  console.log("attendance with package: ok");
})().catch(e=>{console.error(e);process.exit(1)});
