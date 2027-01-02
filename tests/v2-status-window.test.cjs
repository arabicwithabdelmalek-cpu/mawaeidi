"use strict";
// نافذة «الحصة دي اتاخدت؟»: سؤال واحد للمجموعة والفردي، بيتحفظ مع أول لمسة، وأثره على الحضور والباقة والحساب بيبان في نفس المكان.
// النافذة هنا فوق الكود الحقيقي للحفظ والفلوس (host.js)، والسيرفر بس هو اللي متمثّل.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
for(const f of ["schedule-time","lesson-model","session-state","lesson-answer","package-model","money-model","attendance-model"])require("../"+f+".js");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8"),host=read("v2/host.js"),app=read("app/10-session-status.js");
const cut=(text,from,to)=>{const a=text.indexOf(from),b=text.indexOf(to,a);assert(a>=0&&b>a,from);return text.slice(a,b)};
const code=[
  cut(host,"  // كل حفظ للجدول بيستنى اللي قبله","  // Validate every slot"),
  cut(host,"  const rollCache=new Map();","  // أول يوم في الباقة تلقائي"),
  cut(host,"  // ===== «الحصة دي اتاخدت؟» =====","  // بعد حفظ الحصة: السعر الجديد"),
  cut(app,"async function saveAttendanceRoll(","function rescheduleConflict(")
].join("\n");
const L=globalThis.MawaeidiLessonModel,S=globalThis.MawaeidiSessionState,A=globalThis.MawaeidiAnswer,P=globalThis.MawaeidiPackage,M=globalThis.MawaeidiMoney,T=globalThis.MawaeidiScheduleTime;
const clone=x=>JSON.parse(JSON.stringify(x)),tick=(ms=4)=>new Promise(done=>setTimeout(done,ms));
const held=(time,...dates)=>dates.map(date=>({kind:"base",date,time,status:"completed"}));
const LESSONS=[
  {id:"g",name:"مجموعة 11",type:"teach",studentType:"group",groupStudents:["كريم","هالة","طارق"],duration:60,schedules:[{day:"الثلاثاء",time:"19:30"},{day:"السبت",time:"19:30"}],billing:{mode:"package",size:8,start:"2026-12-15"},
    sessionRecords:held("19:30","2026-12-15","2026-12-19","2026-12-22","2026-12-26","2026-12-29")},
  {id:"s",name:"ياسين",type:"teach",duration:60,schedules:[{day:"السبت",time:"17:00"}],billing:{mode:"package",size:2,start:"2026-12-19"},sessionRecords:held("17:00","2026-12-19","2026-12-26")},
  {id:"m",name:"رسول",type:"teach",duration:60,schedules:[{day:"السبت",time:"15:00"}],billing:{mode:"monthly"}},
  {id:"n",name:"عمر",type:"teach",duration:60,schedules:[{day:"السبت",time:"13:00"}]},
  {id:"k",name:"النحو",type:"learn",duration:60,schedules:[{day:"السبت",time:"11:00"}]}
].map(L.normalizeLesson);
const MONEY=[["g",2400,"2026-12-15","package"],["s",1200,"2026-12-19","package"],["m",1000,"2027-01-01","month"]].map(([lesson_id,amount,on_date,per],i)=>({id:"p"+i,user_id:"u",lesson_id,kind:"price",per,amount,currency:"EGP",on_date,title:"",detail:"",note:"",created_at:"0"+i}));

function setup({today="2027-01-02",now="21:00",lessons=LESSONS,viewing=false}={}){
  const server={lessons:clone(lessons),rolls:[],money:clone(MONEY),saves:0,fail:false},log={flash:[],back:0,go:[],closed:[]};
  const save=(expected,next)=>{if(JSON.stringify(expected)!==JSON.stringify(server.lessons))return false;server.lessons=clone(next);server.saves++;return true};
  const table=()=>{
    let op="read",body=null,one=false;const where=[],q={select:()=>q,order:()=>q,in:()=>q,eq(k,v){where.push(r=>r[k]===v);return q},insert(r){op="insert";body=r;return q},update(r){op="update";body=r;return q},delete(){op="delete";return q},single(){one=true;return q},maybeSingle(){one=true;return q},
      then:(ok,no)=>tick(1).then(()=>{
        if(server.fail)return {data:null,error:{message:"network"}};
        let hit=server.money.filter(r=>where.every(f=>f(r)));
        if(op==="insert"){hit=[{...body,created_at:"1"+server.money.length}];server.money.push(...hit)}
        if(op==="update")hit.forEach(r=>Object.assign(r,body));
        if(op==="delete")server.money=server.money.filter(r=>!hit.includes(r));
        return {data:one?clone(hit)[0]||null:clone(hit),error:null};
      }).then(ok,no)};
    return q;
  };
  const cloud={from:name=>name==="mawaeidi_money"?table():{select(){return this},eq(){return this},in(){return this},maybeSingle:async()=>({data:null})},
    rpc:async(name,{p_roll:r,p_lessons,p_expected_lessons})=>{
      await tick(1);if(server.fail)throw new Error("offline");
      const old=server.rolls.find(x=>x.lesson_id===r.lesson_id&&x.source_date===r.source_date&&x.source_time===r.source_time);
      if((old?.revision||0)+1!==r.revision)return {data:{status:"changed"}};
      if(p_lessons&&!save(p_expected_lessons,p_lessons))return {data:{status:"conflict"}};
      server.rolls=server.rolls.filter(x=>x!==old).concat(clone(r));return {data:{status:"saved",revision:r.revision,updated_at:"now"}};
    }};
  const env={cloud,server,save,clone,today,now,tick,month:async()=>{await tick(1);return [{lessonId:"g",name:"مجموعة 11",active:true,records:clone(server.rolls)}]},log,viewing};
  const api=new Function("env","S","L","P","T",`
    let lessons=env.clone(env.server.lessons),lastCloudLessons=env.clone(env.server.lessons),lastCloudUpdatedAt="",VIEWING=env.viewing,ids=0;
    let currentUser={id:"u"},cloudReady=true,saveInFlight=false,pendingScheduleConflict=null,sessionSequence=1,attendanceWorkspace=null;
    const window=globalThis,cloud=env.cloud,TIME_RE=/^\\d\\d:\\d\\d$/,ATT_SESSIONS="x",ATT_FIELDS="*",console={error(){},warn(){}},makeId=()=>"new"+(++ids);
    const {lessonWithSessionStatus,baseSessionRecord,replacementSessionRecord,occurrenceRawStatus}=S,{normalizeLesson}=L,cloneBackupValue=env.clone,addDaysToDateKey=T.addDaysToDateKey;
    const validDateKey=x=>/^\\d{4}-\\d\\d-\\d\\d$/.test(x||""),currentDateKey=()=>env.today,currentTimeKey=()=>env.now,mins=t=>{const [h,m]=t.split(":").map(Number);return h*60+m};
    const datedOccurrencesForDate=(d,list=lessons)=>S.datedOccurrencesForDate(d,list);
    const at=(d,t)=>Date.parse(d+"T"+t+":00Z")/60000,nowAt=()=>at(env.today,env.now),endOf=o=>at(o.date,o.time)+(o.duration||o.lesson.duration||60);
    const occurrenceHasStarted=o=>at(o.date,o.time)<=nowAt(),occurrenceHasEnded=o=>endOf(o)<=nowAt();
    const autoDone=o=>occurrenceRawStatus(o)==="default"&&occurrenceHasEnded(o)&&(o.lesson.attendance==="off"||endOf(o)+2880<=nowAt()),awaiting=o=>occurrenceRawStatus(o)==="default"&&occurrenceHasEnded(o)&&!autoDone(o);
    const isGroupLesson=l=>l.studentType==="group",withStudentIds=(id,list)=>list,attendanceMonth=env.month,notify=()=>{},render=()=>{},flash=(text,action,bad)=>{env.log.flash.push({text,action,bad})};
    const showScheduleConflict=()=>{},scheduleWriteAllowed=()=>!saveInFlight,refreshFromCloud=async()=>true;
    const moveProblem=(o,d,t)=>datedOccurrencesForDate(d).some(x=>x.lesson.id!==o.lesson.id&&x.time===t)?"busy":null;
    async function persist(silent,att,again){
      const draft=env.clone(lessons),expected=lastCloudLessons;saveInFlight=true;
      try{await env.tick(1);if(env.server.fail)throw new Error("offline");if(!env.save(expected,draft))return again?"conflict":false;lastCloudLessons=draft;return true}
      catch{return false}finally{saveInFlight=false}
    }
    ${code}
    const at0=p=>{const l=lessons.find(x=>x.id===p.l);if(!l)return null;
      if(p.kind==="replacement"){const r=replacementSessionRecord(l,p.recordId);return r?{lesson:l,date:r.date,time:r.time,kind:"replacement",record:r,recordId:r.id,sourceDate:r.sourceDate,sourceTime:r.sourceTime}:null}
      const r=baseSessionRecord(l,p.d,p.t);return {lesson:l,date:p.d,time:p.t,kind:"base",record:r,recordId:r?.id||""}};
    return {ready:()=>true,answer,lessonSpot,freeDays,rollOf,rollRetry,autoDone,money,moneyPrice,moneyWhen,paySet,findOccurrence:at0,ended:occurrenceHasEnded,started:occurrenceHasStarted,rawStatus:occurrenceRawStatus,
      today:currentDateKey,nowTime:currentTimeKey,addDays:addDaysToDateKey,newId:makeId,lessons:()=>lessons,occurrences:d=>datedOccurrencesForDate(d),viewing:()=>VIEWING,pkg,rollMonth,
      moveProblem,nearestFree:()=>"",dayName:d=>d,studentTime:()=>null,students:()=>[],flash,resolve:()=>{pendingScheduleConflict=null}};
  `)(env,S,L,P,T);
  Object.assign(api,{back:()=>{log.back++},go:(...a)=>log.go.push(a),recaps:{eligible:o=>o.lesson.type==="teach",open(){}},savedAndClose:text=>log.closed.push(text),trashLesson:async()=>true,
    saveOccurrence:async(o,status,x)=>{log.moved=[status,x.date,x.time,x.scope,x.note];return true}});
  return {H:api,server,log};
}
function open(t,l,{d="2027-01-02",time,screen="status",...more}={}){
  const at={g:"19:30",s:"17:00",m:"15:00",n:"13:00",k:"11:00"};t.H.params=()=>({l,d,t:time||at[l],kind:"base",...more});
  const win={MawaeidiAnswer:A,MawaeidiMoney:M,MawaeidiPackage:P,addEventListener(){}};win.parent=win;
  const ctx={window:win,console,setTimeout,clearTimeout,queueMicrotask,Intl,Date,Math,JSON,Promise,document:{body:{},querySelector:()=>null},localStorage:{getItem:()=>null,setItem(){}}};
  for(const f of ["screens","status"])vm.runInNewContext(read("v2/"+f+".js"),ctx);
  const c={state:{},setState(p){Object.assign(this.state,p)}},view=()=>win.V2A[screen](c,{},t.H);
  const pick=(list,label)=>{const x=view()[list].find(y=>y.l===label);assert(x,list+" → "+label+" مش موجود: "+view()[list].map(y=>y.l));x.pick();return tick(25)};
  return {c,view,win,pick,does:name=>{view()[name]();return tick(25)},on:list=>view()[list].filter(y=>y.on==="true").map(y=>y.l).join(),cells:()=>view().cells.map(x=>x.v.replace(/[\u2066\u2069]/g,"")).join(" | ")};
}
const record=(t,id,date="2027-01-02")=>{const r=t.server.lessons.find(l=>l.id===id).sessionRecords.find(x=>x.kind==="base"&&x.date===date);return r?[r.status,r.attendanceKind||""].join(" ").trim():""};
const pays=(t,id)=>t.server.money.filter(r=>r.lesson_id===id&&r.kind==="payment").map(r=>r.amount+" "+r.on_date);
const warm=async t=>{t.H.money();t.H.rollMonth("2027-01");await tick(12)};

(async()=>{
  // ===== المجموعة: أيوه، ومين غاب =====
  let t=setup();await warm(t);let w=open(t,"g"),v=w.view();
  assert.deepEqual([v.title,v.sub,v.question,v.yesNo,v.tools,v.done,v.quick],["مجموعة 11","السبت 2 يناير · 7:30–8:30 م","الحصة دي اتاخدت؟",true,true,false,false]);
  await w.does("sayYes");v=w.view();
  assert.equal(record(t,"g"),"completed");assert.equal(t.server.saves,1,"الحالة والكشف في حفظة واحدة");
  assert.deepEqual([v.yes,v.no,v.whoText,v.people.map(p=>p.t).join(),v.offs.length,v.tools,v.quick],["true","false","حضروا كلهم","حاضر,حاضر,حاضر",0,false,true]);
  assert.equal(w.cells(),"3 من 3 | فاضل 2 من 8 | +300 جنيه");assert.equal(v.line,"آخر حصة في الباقة السبت 9 يناير");
  v.people[2].tap();await tick(25);v=w.view();
  assert.deepEqual([v.whoText,v.people[2].t,v.people[2].off,v.offs.map(o=>[o.n,o.a,o.e].join()).join()],["غاب واحد","غاب","true","طارق,true,false"]);
  v.offs[0].setE();await tick(25);v=w.view();
  assert.deepEqual([v.people[2].t,t.server.rolls[0].students.map(s=>s.status).join(),t.server.saves],["غاب بعذر","present,present,excused",1]);
  // القفل: رسالة بالأثر، و«تراجع» بيرجّع الحصة والكشف زي ما كانوا
  v.cancel();assert.equal(t.log.back,1);assert.equal(t.log.flash[0].text,"مجموعة 11: فاضل 2 من 8 في الباقة");
  assert.equal(await t.log.flash[0].action.run(),true);assert.deepEqual([record(t,"g"),t.server.rolls[0].students.map(s=>s.status).join()],["",",,"]);
  // فتح وقفل من غير ما يتغيّر حاجة: من غير رسالة
  w=open(t,"g");w.view().cancel();assert.equal(t.log.flash.length,1);

  // ===== المجموعة: لأ =====
  w=open(t,"g",{initialAction:"miss"});v=w.view();
  assert.deepEqual([v.no,w.view().whys.map(y=>y.l).join(),v.ask2,v.done],["true","أنا لغيتها,الطلاب لغوا",false,false]);
  await w.pick("whys","الطلاب لغوا");v=w.view();
  assert.deepEqual([v.q2,v.two.map(y=>y.l).join(),v.done,record(t,"g")],["تتحسب من الباقة؟","أيوه,لأ",false,""],"مفيش اختيار جاهز، فلسه ما اتحفظش");
  await w.pick("two","أيوه");assert.equal(record(t,"g"),"cancelled_counted paid");assert.equal(w.cells(),"الطلاب لغوا | فاضل 2 من 8 | +300 جنيه");
  await w.pick("two","لأ");assert.equal(record(t,"g"),"cancelled_unpaid students");v=w.view();
  assert.equal(w.cells(),"الطلاب لغوا | فاضل 3 من 8 | 0 جنيه");assert.equal(v.line,"آخر حصة في الباقة بقت الثلاثاء 12 يناير");
  await w.pick("whys","أنا لغيتها");assert.equal(record(t,"g"),"cancelled_unpaid teacher");assert.deepEqual([w.view().q2,w.on("two")],["تتعوّض إزاي؟","الباقة تتمد"]);
  // «أديها في يوم تاني»: بتتحفظ لما اليوم يتختار
  await w.pick("two","أديها في يوم تاني");v=w.view();assert.equal(record(t,"g"),"cancelled_unpaid teacher");assert.equal(v.days.length,4);assert.equal(v.days.some(d=>d.w==="الثلاثاء"),false,"يوم ليه ميعاد أصلًا مش بديل");
  v.days[0].pick();await tick(25);v=w.view();
  assert.equal(record(t,"g"),"rescheduled");assert.match(v.line,/^هتتحسب لما تديها يوم \S+ \d+ يناير 7:30 م$/);assert.equal(v.days.filter(d=>d.on==="true").length,1);assert.match(w.cells(),/^اتنقلت \| فاضل 3 من 8 \| 0 جنيه$/);
  const to=t.server.lessons[0].sessionRecords.find(r=>r.kind==="replacement");
  // نفس الميعاد البديل من ناحيته: نقله ليوم تاني وبعدين «أيوه»، فيرجع لمكانه الأول
  w=open(t,"g",{d:to.date,time:to.time,kind:"replacement",recordId:to.id});assert.deepEqual([w.view().hasWhyTitle,w.view().question],[false,"الحصة دي مش هتحصل؟"]);
  await w.pick("whys","أنا لغيتها");await w.pick("two","أديها في يوم تاني");w.view().days[1].pick();await tick(25);v=w.view();
  assert.notEqual(t.server.lessons[0].sessionRecords.find(r=>r.id===to.id).date,to.date);assert.match(v.line,/^هتتحسب لما/);
  v.undo();await tick(25);assert.equal(t.server.lessons[0].sessionRecords.find(r=>r.id===to.id).date,to.date);

  // ===== باقة جديدة بتبدأ لوحدها وبتسأل «دفع كام؟» =====
  t=setup();await warm(t);w=open(t,"s");assert.equal(w.view().askPay,false);
  await w.does("sayYes");v=w.view();
  assert.equal(w.cells(),"حضر | 1 من 2 جديدة | +600 جنيه");assert.deepEqual([v.askPay,v.payTitle,v.paySide,v.pays.map(p=>p.l).join()],[true,"دفع كام؟","باقة جديدة · حصتين","1,200 جنيه,مبلغ تاني,لسه"]);
  await w.pick("pays","1,200 جنيه");assert.deepEqual(pays(t,"s"),["1200 2027-01-02"]);assert.equal(w.on("pays"),"1,200 جنيه");
  await w.pick("pays","مبلغ تاني");assert.deepEqual(pays(t,"s"),[],"غيّر رأيه: الدفعة اتشالت");
  w.view().setPart({target:{value:"٥٠٠"}});v=w.view();assert.equal(v.payRest,"الباقي 700 جنيه هيفضل في «لسه ما اتدفعتش»");v.savePart();await tick(25);
  assert.deepEqual(pays(t,"s"),["500 2027-01-02"]);
  w.view().setPart({target:{value:"abc"}});w.view().savePart();assert.equal(w.view().payErr,true);
  await w.pick("pays","لسه");assert.deepEqual(pays(t,"s"),[]);assert.equal(w.on("laters"),"متأخر");
  await w.pick("laters","بيدفع في آخر الباقة");assert.equal(w.on("laters"),"بيدفع في آخر الباقة");assert.equal(t.server.money.filter(r=>r.detail==="end").length,1);
  // تراجع: الباقة الجديدة والدفعة بيتشالوا
  await w.pick("pays","1,200 جنيه");await w.does("undo");assert.deepEqual([pays(t,"s"),t.server.lessons[1].billing.start,w.view().askPay],[[],"2026-12-19",false]);
  // «غاب» بيتحسب، و«غاب بعذر» لأ فالباقة الجديدة لسه ما بدأتش
  await w.does("sayNo");await w.pick("whys","غاب");assert.deepEqual([record(t,"s"),w.on("two"),w.view().askPay],["cancelled_counted","أيوه",true]);
  await w.pick("whys","غاب بعذر");assert.deepEqual([record(t,"s"),w.on("two"),w.view().askPay,w.view().line],["cancelled_unpaid excused","لأ",false,"الباقة الجديدة هتبدأ السبت 9 يناير"]);
  assert.match(w.cells(),/^غاب بعذر \| لسه ما بدأتش/);
  // مجانية ما تتحسبش
  await w.does("sayYes");await w.does("setFree");assert.equal(record(t,"s"),"free");assert.deepEqual([w.view().freeText,w.view().free],["مجانية","true"]);

  // ===== الشهري: من غير سؤال «تتحسب؟» والمبلغ ثابت =====
  w=open(t,"m");await w.does("sayNo");assert.equal(w.view().whys.map(y=>y.l).join(),"أنا لغيتها,غاب,غاب بعذر");
  await w.pick("whys","غاب");assert.deepEqual([w.view().ask2,w.view().done,w.view().canFree],[false,true,false]);
  await w.pick("whys","أنا لغيتها");v=w.view();assert.equal(v.two.map(y=>y.l+"/"+y.d).join(),"مش هتتعوّض/حساب الشهر ثابت,أديها في يوم تاني/تختار اليوم");
  assert.deepEqual([w.cells(),v.cells[2].l,v.line],["إنت لغيتها | فاضل 4 من 5 | 1,000 جنيه","حساب يناير ثابت","المبلغ زي ما هو كل شهر"]);
  // من غير حساب: سطر واحد من غير أرقام. ودرس أنا اللي بتعلّمه بكلامه
  w=open(t,"n");await w.does("sayYes");v=w.view();assert.deepEqual([v.hasCells,v.line],[false,"اتسجّلت: حضر"]);
  w=open(t,"k");v=w.view();assert.deepEqual([v.title,v.question,v.yesLabel],["درس النحو","حضرت الدرس ده؟","أيوه، حضرته"]);
  await w.does("sayNo");await w.pick("whys","فاتتني");assert.deepEqual([record(t,"k"),w.view().line,w.view().ask2],["cancelled_counted","اتسجّل إنه فاتك",false]);

  // ===== قبل الميعاد: السبب على طول، والتعديل فوق =====
  w=open(t,"g",{d:"2027-01-05"});v=w.view();assert.deepEqual([v.yesNo,v.askWhy,v.topTools,v.tools,v.question],[false,true,true,false,"الحصة دي مش هتحصل؟"]);
  await w.pick("whys","أنا لغيتها");assert.equal(record(t,"g","2027-01-05"),"cancelled_unpaid teacher");
  w=open(t,"s",{d:"2027-01-09"});assert.equal(w.view().whys.map(y=>y.l).join(),"أنا لغيتها,الطالب اعتذر");

  // ===== بعد يومين اتحسبت لوحدها، والسؤال لسه مفتوح. والملاحظة بتتحفظ لوحدها =====
  t=setup({today:"2027-01-06"});await warm(t);w=open(t,"n");v=w.view();assert.deepEqual([v.hasInfo,v.infoText,v.done,v.tools],[true,"اتحسبت لوحدها بعد يومين من غير تسجيل",false,true]);
  await w.does("sayNo");await w.pick("whys","غاب");await w.does("openNote");assert.equal(w.view().hasNote,true);
  w.view().setNote({target:{value:"اعتذر متأخر"}});w.win.v2Close();await tick(25);
  assert.equal(t.server.lessons.find(l=>l.id==="n").sessionRecords.find(r=>r.date==="2027-01-02").note,"اعتذر متأخر");

  // ===== نقل الميعاد =====
  w=open(t,"g",{d:"2027-01-09"});await w.does("openMove");v=w.view();assert.deepEqual([v.isMove,v.ask,v.askWhy,v.showFoot,v.hasNote],[true,false,false,true,true]);
  v.setDate({target:{value:"2027-01-11"}});await w.does("save");assert.deepEqual(t.log.moved,["rescheduled","2027-01-11","19:30","once",""]);assert.match(t.log.closed[0],/^اتنقلت حصة مجموعة 11 ليوم الاثنين 11 يناير الساعة 7:30 م$/);

  // ===== الاتصال مقطوع: الإجابة بترجع، والنافذة ما بتكدبش =====
  t=setup();await warm(t);w=open(t,"s");t.server.fail=true;await w.does("sayYes");v=w.view();
  assert.deepEqual([v.done,v.yes,record(t,"s")],[false,"false",""]);assert.equal(t.log.flash.pop().bad,true);
  // حصة اتمسحت
  w=open(t,"zzz");assert.deepEqual([w.view().title,w.view().showFoot,w.win.v2Close],["الحصة مش موجودة",true,null]);

  // القالبين نفس النافذة، وكل اسم فيهم ليه قيمة
  const body=f=>cut(read("v2/"+f),'<div class="st-root"',"</x-dc>");assert.equal(body("D-status.dc.html"),body("D-desk-status.dc.html"));
  t=setup();await warm(t);w=open(t,"g");const keys=new Set(Object.keys(w.view()));
  // ===== النت فاصل: النافذة بترجع زي ما كانت وبتقول إنها ما اتحفظتش، والمحاولة اللي بعدها بتمسح الكلام =====
  for(const [id,undo] of [["g",false],["s",false],["g",true]]){
    t=setup();await warm(t);w=open(t,id);if(undo)await w.does("sayYes");
    t.server.fail=true;await w.does(undo?"undo":"sayYes");await tick(40);v=w.view();
    assert.deepEqual([v.hasError,v.errorText,v.yes,record(t,id)],[true,"ما اتحفظش. راجع الاتصال وجرّب تاني.",String(undo),undo?"completed":""],id+" "+undo);
    t.server.fail=false;await w.does(undo?"undo":"sayYes");v=w.view();
    assert.deepEqual([v.hasError,v.yes,record(t,id)],[false,String(!undo),undo?"":"completed"],id+" "+undo);
  }
  // «ادخل حسابه»: الحفظ مرفوض برسالته هو، مش بسبب الاتصال
  t=setup({viewing:true});t.H.answer=async()=>false;w=open(t,"s");w.view().sayYes?.();await tick(25);v=w.view();
  assert.deepEqual([v.hasError,record(t,"s"),t.server.saves],[false,"",0]);
  const holes=[...body("D-status.dc.html").matchAll(/\{\{\s*([A-Za-z]\w*)[\s}.]/g)].map(m=>m[1]).filter(k=>!["true","false","p","o","y","x","t"].includes(k));
  const lazy=["payTitle","paySide","priceText","priceCur","priceOff","partCur","payErrText"];
  assert.deepEqual([...new Set(holes)].filter(k=>!keys.has(k)&&!lazy.includes(k)),[]);
  console.log("v2-status-window: OK");
})().catch(e=>{console.error(e);process.exit(1)});
