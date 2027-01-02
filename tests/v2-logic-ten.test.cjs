"use strict";
// العشر نقط بتاعة اللوجيك: «مستنية تسجيل» ويومين، أول يوم في الباقة، حضور المجموعة الجديدة،
// «اتدرست / ماحصلتش»، ميعاد لحصة الطالب، رسالة التعارض، «توقف حصصه كمان؟»، نهاية الباقة، الشهري، أول مرة.
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
const monthRolls=require("./helpers/month-rolls.cjs");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");require("../package-model.js");require("../v2/student-link.js");
const T=global.MawaeidiScheduleTime,M=global.MawaeidiLessonModel,S=global.MawaeidiSessionState,P=global.MawaeidiPackage;
const store=new Map();
const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const window={MawaeidiPackage:P,MawaeidiStudentLink:global.MawaeidiStudentLink};window.parent=window;
const ctx={window,console,setTimeout,clearTimeout,localStorage,Intl,Date,Math,JSON,Promise};
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),ctx);
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/att.js"),"utf8"),ctx);
const A=window.V2A;
const component=(state={})=>({state,setState(p){Object.assign(this.state,p)}});
const today="2026-12-20",NOW="14:00";
const addDays=(d,n)=>T.addDaysToDateKey(d,n),dn=k=>T.dayNameForDateKey(addDays(today,k)),D=k=>addDays(today,k);
const toMin=t=>{const [h,m]=t.split(":").map(Number);return h*60+m};
const absMin=(date,time)=>Date.parse(date+"T00:00:00Z")/60000+toMin(time);
const nowAbs=absMin(today,NOW);
function host(lessonsIn,studentsIn){
  let lessons=M.normalizeLessons(lessonsIn);const students=studentsIn.slice();
  const ended=o=>absMin(o.date,o.time)+(o.lesson.duration||60)<=nowAbs;
  const autoDone=o=>S.occurrenceRawStatus(o)==="default"&&ended(o)&&absMin(o.date,o.time)+(o.lesson.duration||60)+48*60<=nowAbs;
  const awaiting=o=>S.occurrenceRawStatus(o)==="default"&&ended(o)&&!autoDone(o);
  const H={
    closed:[],savedAndClose:(...a)=>H.closed.push(a),
    lessonStart:l=>globalThis.MawaeidiLessonModel?.lessonStart(l)||"",ready:()=>true,isAdmin:()=>false,params:()=>H._params||{},today:()=>today,nowTime:()=>NOW,userName:()=>"عبد الملك",user:()=>({id:"me"}),
    lessons:()=>lessons,occurrences:d=>S.datedOccurrencesForDate(d,lessons),
    rawStatus:S.occurrenceRawStatus,status:o=>S.occurrenceRawStatus(o)!=="default"?S.occurrenceRawStatus(o):ended(o)?"completed":absMin(o.date,o.time)<=nowAbs?"ongoing":"upcoming",
    started:o=>absMin(o.date,o.time)<=nowAbs,ended,inactive:S.occurrenceIsInactive,studentTime:()=>null,eventsList:()=>[],
    addDays,dayName:d=>T.dayNameForDateKey(d),rememberDay(){},fmt:t=>t,
    autoDone,awaiting,
    pkg:L=>P.packageInfo(L,today,{occurrences:S.datedOccurrencesForDate,ended:autoDone,waiting:awaiting}),
    firstUpcoming:raw=>{const L=M.normalizeLesson(Object.assign({},raw,{id:"probe",name:"x",pauses:[]}));
      for(let i=0;i<60;i++){const d=D(i);if(S.datedOccurrencesForDate(d,[L]).some(o=>!ended(o)))return d}return today},
    lessonPaused:L=>!!(L.pauses||[]).some(p=>!p.to),
    pauseLessons:async(ids,on)=>{lessons=lessons.map(L=>{if(!ids.includes(L.id))return L;const ps=(L.pauses||[]).map(p=>({...p}));
      if(on)ps.push({from:today,to:""});else{const o=ps[ps.length-1];if(o.from>D(-1))ps.pop();else o.to=D(-1)}return M.normalizeLesson({...L,pauses:ps})});return true},
    students:()=>students,studentsReady:()=>true,studentFilter:()=>({}),
    studentSave:async(id,d)=>{const s=students.find(x=>x.id===id);Object.assign(s,d);return {ok:true,student:s}},
    normalizeLesson:M.normalizeLesson,buildLesson:raw=>M.normalizeLesson({...raw,id:"new-"+Math.random().toString(36).slice(2)}),
    lessonConflicts:cand=>{const out=[];for(let i=0;i<7;i++){const d=D(i);for(const o of S.datedOccurrencesForDate(d,lessons)){if(o.lesson.id===cand.id)continue;
      for(const s of cand.schedules||[])if(s.day===T.dayNameForDateKey(d)&&toMin(s.time)<toMin(o.time)+o.lesson.duration&&toMin(o.time)<toMin(s.time)+cand.duration)out.push({name:o.lesson.name,day:s.day,exTime:o.time})}}return out},
    saveLesson:async L=>{lessons=lessons.some(x=>x.id===L.id)?lessons.map(x=>x.id===L.id?L:x):lessons.concat(L);H.saved=L;return true},
    addLesson:async raw=>{const L=H.buildLesson(raw);lessons=lessons.concat(L);H.added=L;return L},
    packageAction:async(id,kind,size)=>{H.renewed=[id,kind,size];return true},
    setStatus:async()=>true,setStatuses:async()=>true,
    go:(...a)=>{H.dest=a},studentTool:a=>{H.tool=a},attendanceMonth:async()=>[],attModel:()=>({}),attState:{},
    attendanceGroups:async()=>[],linkReview:()=>[],linkStatus:()=>({}),
  };
  return monthRolls(H);
}
// ياسين: باقة 6 حصص، 3 اتدرسوا، واحدة عدّى عليها 3 أيام من غير تسجيل (تتحسب لوحدها)، وواحدة إمبارح (مستنية)، وحصة النهارده آخر حصة
const yas={id:"l-yas",name:"ياسين",type:"teach",duration:60,studentIds:["st-yas"],
  schedules:[{day:dn(-3),time:"10:00"},{day:dn(-1),time:"18:00"},{day:dn(0),time:"17:00"}],billing:{mode:"package",size:6,start:D(-10)},
  sessionRecords:[-10,-8,-7].map(k=>({kind:"base",date:D(k),time:k===-10?"10:00":k===-8?"18:00":"17:00",status:"completed"}))};
const sara={id:"l-sara",name:"سارة",type:"teach",duration:60,studentIds:["st-sara"],schedules:[{day:dn(-2),time:"12:00"}],billing:{mode:"package",size:2,start:D(-9)},
  sessionRecords:[{kind:"base",date:D(-9),time:"12:00",status:"completed"},{kind:"base",date:D(-2),time:"12:00",status:"completed"}]};
const omar={id:"l-omar",name:"عمر",type:"teach",duration:45,studentIds:["st-omar"],schedules:[{day:dn(-4),time:"09:00"}],billing:{mode:"monthly"},
  sessionRecords:[{kind:"base",date:D(-11),time:"09:00",status:"cancelled_unpaid",attendanceKind:"excused"},{kind:"base",date:D(-18),time:"09:00",status:"completed"}]};
const studs=[{id:"st-yas",first_name:"ياسين",status:"حالي"},{id:"st-sara",first_name:"سارة",status:"حالي"},{id:"st-omar",first_name:"عمر",status:"حالي"}];
(async()=>{
  // 2 + 6: الباقة واليوم
  {
    const H=host([yas,sara,omar],studs);
    assert.equal(window.V2C(H).pendingCount,"1");
    const i=H.pkg(H.lessons()[0]);
    assert.equal(i.used,4,"3 marked + 1 counted by itself after two days");
    assert.equal(i.waiting,1);assert.equal(i.end,today);
    for(const screen of ["home","desktop"]){
      const v=A[screen](component(),{},H);
      const row=v.rows.find(r=>r.isRow&&r.name==="ياسين");
      assert.match(row.metaDesk,/آخر حصة في الباقة/);
      assert.match(v.nextMeta,/آخر حصة في الباقة/);
      assert.equal(v.hasPkgEnd,true);assert.equal(v.pkgEndTitle,"باقة سارة خلصت");
      // الباقة الجديدة بتبدأ لوحدها مع أول حصة بتتسجل، فالكارت خبر مش سؤال
      assert.match(v.pkgEndText,/^اتخصم 2 من 2، وآخر حصة كانت الجمعة، 18 ديسمبر\. الباقة الجديدة هتبدأ من حصة /);
      // «اتدرست / ماحصلتش» للفردي: الحصة اللي إمبارح بس مستنية (اللي عدّى عليها يومين اتحسبت)
      assert.equal(v.pendingCount,1);
      const p=v.pendingList[0];
      p.miss({});assert.equal(H.dest[0],"status");assert.equal(H.dest[1].initialAction,"miss");
      assert.equal(v.allPresentLabel,"كلهم اتدرسوا");
      assert.equal(v.hasFirstSteps,false);
    }
    // بعد الباقة: حصة ياسين الأسبوع الجاي
    const c=component({v2day:D(4)}),v=A.home(c,{},H);
    assert.match(v.rows.find(r=>r.isRow&&r.name==="ياسين").meta,/بعد الباقة/);
    // وقّف الحصص / تمام
    const v2=A.home(component(),{},H);await v2.pkgEndPause({});assert.deepEqual(H.renewed.slice(0,2),["l-sara","pause"]);
    v2.pkgEndLater({});assert.equal(A.home(component(),{},H).hasPkgEnd,false,"later hides it");
  }
  // 2: صفحة الحضور
  {
    const H=host([yas,sara,omar],studs),v=A["att-groups"](component(),{},H);
    assert.equal(v.todo.length,1,"only the lesson inside the two days");
    // الباقات ليها قسم لوحدها، و«الشهري» في «الحضور» للمجموعات بس
    const pk=A.packages(component(),{},H),cards=pk.pkgSections.flatMap(x=>x.cards);
    assert.equal(v.packages.some(k=>k.name==="ياسين"),false,"packages live in their own section");
    assert.equal(pk.pkgSections.map(x=>x.title).join(),"خلصت · 1,شغالة · 1");
    const nav=window.V2C(H);assert.equal(nav.hasPkgNav,true);assert.equal(nav.pkgDueCount,"1");
    cards.find(k=>k.name==="سارة").renew();await new Promise(r=>setImmediate(r));assert.equal(H.renewed.join(),"l-sara,renew,2");
    const yasCard=cards.find(k=>k.name==="ياسين");
    assert.match(yasCard.line,/اتخصم 4 · حصة مستنية تسجيل · فاضل حصتين/);
    // 7: الطالب الشهري: أرقام شهره في قسم «الفردي»، والباقي له في الشهر
    const om=v.soloRows.find(k=>k.name==="عمر");
    assert.ok(om,"monthly student");assert.equal(om.due,"2 من 3");assert.equal(om.line,"بعذر 1");
    assert.equal(v.packages.length,0);
    const group=host([{...omar,studentType:"group",groupStudents:["عمر"],pauses:[{from:"2020-01-01",to:""}]}],studs),monthly=A["att-groups"](component(),{},group);
    assert.match(monthly.packages[0].line,/الشهر ده: .* اتدرست · 1 اتلغت/);assert.equal(monthly.pkgTitle,"مجموعات واقفة مؤقتًا");
  }
  // ترتيب الطلاب: كل مجموعة وطلابها، وبعدهم الفردي، ومش بيتغيّر مع المواعيد
  {
    const S=(id,first_name,study_group,status="حالي")=>({id,first_name,study_group,status});
    const people=[S("a","يوسف"),S("b","زيد","النحو"),S("c","بدر","مجموعة «الصرف»"),S("d","أنس","النحو"),S("e","آدم"),S("f","سامي","النحو","سابق")];
    const G=(day,time)=>({id:"g",name:"مجموعة النحو",type:"teach",studentType:"group",groupStudents:["زيد","أنس"],studentIds:["b","d"],schedules:[{day,time}]});
    people.forEach(p=>{p.study_type=p.study_group?"مجموعة":"فردي"});
    const run=(day,time)=>A.students(component(),{},host([G(day,time)],people)).rows;
    const r=run(dn(1),"18:00");
    assert.equal(r.map(x=>x.name).join(),"بدر,أنس,زيد,آدم,يوسف,سامي");
    assert.equal(r.filter(x=>x.secHead).map(x=>x.secTitle).join(),"مجموعة «الصرف»,مجموعة النحو,فردي");
    assert.match(r[1].secMeta,/^طالبين · بكرة/);
    assert.equal(run(dn(5),"09:00").map(x=>x.name).join(),r.map(x=>x.name).join(),"order does not follow the schedule");
  }
  // الحساب اختياري: من غير اختيار مفيش billing ولا أي كلام عن باقة أو شهري
  {
    const plain={...omar,id:"l-plain",billing:undefined};
    const H=host([plain],studs);
    assert.equal(A["att-groups"](component(),{},H).hasPackages,false,"no packages section");
    assert.equal(window.V2C(H).hasPkgNav,false,"no sidebar entry without a package");assert.equal(A.packages(component(),{},H).noPkgs,true);
    const card=A.students(component(),{},H).rows.find(r=>/عمر/.test(r.n||r.name||""));
    assert.ok(card);assert.equal(card.hasPkg,false,"no billing pill");
    const c=component({a_type:"teach",a_name:"ليلى",a_q:"ليلى",a_days:{4:true},a_time:toMin("15:00")});
    let v=A.add(c,{},H);
    assert.equal(v.bills.map(b=>b.label+":"+b.on).join(),"من غير:false,شهري:false,باقة حصص:true");
    assert.equal(v.isPkg,true);assert.equal(v.pkgSize,"12");
    // واللي مش عايز باقة يختار «من غير»
    v.bills[0].pick();v=A.add(c,{},H);assert.equal(v.isPkg,false);assert.equal(v.billHint,"اختياري");
    // تعديل: باقة تتشال، وحصة من غير حساب تفضل من غير
    H.zones=()=>[];H._params={l:"l-plain"};
    v=A["lesson-form"](component(),{},H);assert.equal(v.bills[0].on,"true");
    const H2=host([yas],studs);H2.zones=()=>[];H2.back=()=>{};H2.reviseSchedule=null;H2.attendanceConfig=async()=>false;H2._params={l:"l-yas"};const c2=component();
    v=A["lesson-form"](c2,{},H2);assert.equal(v.isPkg,true);
    v.bills[0].pick();v=A["lesson-form"](c2,{},H2);assert.equal(v.isPkg,false);
    v.save();await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
    assert.equal(H2.saved.id,"l-yas");assert.equal(H2.saved.billing,undefined,"package removed");
  }
  // 3: أول يوم في الباقة = أول حصة جاية
  {
    const H=host([omar],studs),c=component({a_type:"teach",a_days:{[ ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"].indexOf(dn(0)) ]:true},a_time:toMin("10:00")});
    c.state.a_bill={mode:"package",size:8,start:""};
    const v=A.add(c,{},H);
    assert.equal(v.pkgStart,D(7),"10:00 today already passed, so next week");
    assert.match(v.pkgText,/^8 حصص من /);
  }
  // 1 + 10: ميعاد لحصة طالب موجود، ومن غير تعارض مع نفسه بعد الحفظ
  {
    const H=host([yas],studs),c=component({a_who:"s:st-yas",a_days:{4:true},a_time:toMin("11:00")});
    let v=A.add(c,{},H);
    assert.equal(v.canJoin,true);assert.equal(v.notJoin,false);
    assert.equal(v.joinOpts[0].on,"true");assert.match(v.joinOpts[0].label,/ضيف ميعاد لحصة ياسين/);
    assert.equal(v.saveLabel,"ضيف الميعاد");
    v.save();await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
    assert.equal(H.saved.id,"l-yas");assert.equal(H.saved.schedules.length,4);assert.equal(H.saved.billing.size,6,"same package");
    assert.equal(H.closed.length,1,"the add screen closes by itself after saving");assert.match(H.closed[0][0],/^اتضاف .* لحصة ياسين/);assert.equal(H.closed[0][1].join(),"add,desk-add");
    // حصة منفصلة
    const c2=component({a_who:"s:st-yas",a_join:"separate",a_days:{4:true},a_time:toMin("12:00")});
    v=A.add(c2,{},H);assert.equal(v.notJoin,true);assert.equal(v.saveLabel,"حفظ الحصة");
  }
  {
    const H=host([yas,{...yas,id:"other",subject:"تجويد",schedules:[{day:dn(0),time:"20:00"}]}],studs);
    H._params={studentId:"st-yas"};
    const c=component({a_days:{4:true},a_time:toMin("11:00")});
    const v=A.add(c,{},H);
    assert.equal(v.chooseSeries,true);
    assert.equal(v.series.length,2);
    v.series[1].pick();
    A.add(c,{},H).save();
    await new Promise(r=>setImmediate(r));
    assert.equal(H.saved.id,"l-yas");
    assert.equal(H.lessons()[1].schedules.length,1);
  }
  // 5: «توقف حصصه كمان؟»
  {
    const H=host([yas,omar],studs.map(s=>({...s}))),c=component();
    let v=A.students(c,{},H);
    const rowsOf=v=>(v.xCardList||v.rows||v.list||[]);
    const find=v=>{for(const k of Object.keys(v)){const x=v[k];if(Array.isArray(x)){const r=x.find(r=>r&&r.name==="ياسين"&&r.toggleActive);if(r)return r}}return null};
    let r=find(v);assert.ok(r,"card row");
    r.toggleActive({});v=A.students(c,{},H);r=find(v);assert.equal(r.askPause,true);
    r.pauseYes({});await new Promise(r=>setTimeout(r,5));
    assert.equal(H.students().find(s=>s.id==="st-yas").status,"متوقف مؤقتًا");
    assert.ok(H.lessonPaused(H.lessons().find(L=>L.id==="l-yas")));
    assert.equal(H.occurrences(D(0)).filter(o=>o.lesson.id==="l-yas").length,0,"gone from the schedule");
    v=A.students(c,{},H);r=find(v);assert.match(r.next,/حصصه واقفة/);
    r.toggleActive({});await new Promise(r=>setTimeout(r,5));
    assert.equal(H.students().find(s=>s.id==="st-yas").status,"حالي");
    assert.equal(H.lessonPaused(H.lessons().find(L=>L.id==="l-yas")),false,"back as it was");
    // «لأ، هو بس»
    v=A.students(c,{},H);r=find(v);r.toggleActive({});v=A.students(c,{},H);r=find(v);r.pauseNo({});await new Promise(r=>setTimeout(r,5));
    assert.equal(H.lessonPaused(H.lessons().find(L=>L.id==="l-yas")),false);
  }
  // 9: حساب فاضي
  {
    store.clear();const H=host([],[]),v=A.home(component(),{},H);
    assert.equal(v.hasFirstSteps,true);assert.equal(v.firstSteps.length,3);
    assert.equal(JSON.stringify(v.firstSteps.map(f=>f.label)),JSON.stringify(["ضيف أول طالب","حدد مواعيده","سجّل أول حضور"]));
    assert.equal(v.weekVisible,"false");assert.equal(v.agendaVisible,"false");
    v.firstSteps[0].go({});assert.equal(H.tool,"new");
  }
  // القوالب: كل اسم جديد في القوالب له قيمة في الشاشة
  for(const f of ["D-home","D-desktop"]){const s=fs.readFileSync(require.resolve("../v2/"+f+".dc.html"),"utf8");
    for(const k of ["hasFirstSteps","firstSteps","firstStepsText","hasPkgEnd","pkgEndTitle","pkgEndText","pkgEndPause","pkgEndLater","hasPkgEndErr","pkgEndErr","r.miss","p.miss","session.miss"])assert.ok(s.includes("{{"+k+"}}"),f+" "+k);
    assert.ok(!/\.excused\}\}/.test(s),f+" no excused button")}
  for(const f of ["D-add","D-desk-add"]){const s=fs.readFileSync(require.resolve("../v2/"+f+".dc.html"),"utf8");
    for(const k of ["canJoin","joinOpts","joinHint","notJoin"])assert.ok(s.includes("{{"+k+"}}"),f+" "+k)}
  for(const f of ["D-students","D-desk-students"]){const s=fs.readFileSync(require.resolve("../v2/"+f+".dc.html"),"utf8");
    for(const k of ["r.askPause","r.pauseYes","r.pauseNo","r.askStop"])assert.ok(s.includes("{{"+k+"}}"),f+" "+k)}
  console.log("logic ten ok");
})().catch(e=>{console.error(e);process.exitCode=1});
