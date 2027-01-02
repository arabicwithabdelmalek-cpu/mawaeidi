"use strict";
// شاشات الطلاب الجديدة: النموذج، الاستيراد، المتابعات، الفلتر، الملخص، وحساب الطالب.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const store=new Map();
const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
require("../v2/student-link.js");
const window={MawaeidiStudentLink:global.MawaeidiStudentLink};
const URLx={createObjectURL:()=>"blob:x",revokeObjectURL(){}};
const context={window,console,setTimeout,clearTimeout,Intl,Date,queueMicrotask,localStorage,URL:URLx,Promise};
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),context);
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/students2.js"),"utf8"),context);
const A=window.V2A;
const same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const tick=()=>new Promise(done=>setImmediate(done));
const component=(state={})=>({state,setState(patch){this.state=Object.assign({},this.state,patch)}});
const ev={preventDefault(){},stopPropagation(){}};
const input=v=>({target:{value:v}});

const students=[
  {id:"s1",first_name:"سارة",last_name:"علي",country:"مصر",status:"حالي",current_level:"مبتدئ",study_type:"فردي",username:"sara1",login_password:"Pa$$-1234",email:"sara@example.com",whatsapp:"+20 100",created_at:"2026-01-01"},
  {id:"s2",first_name:"كريم",last_name:"",country:"تركيا",status:"متوقف مؤقتًا",current_level:"متوسط",study_type:"مجموعة",study_group:"مجموعة الأحد",institute:"معهد قرطبة",created_at:"2026-02-01"},
  {id:"s3",first_name:"ليلى",last_name:"",country:"مصر",status:"جديد",current_level:"غير محدد",study_type:"فردي",created_at:"2026-03-01"}
];
let filter={status:"all",group:"",inst:"",level:"",sort:"",view:"list"},saved=null;
const calls={go:[],back:0,saves:[],trash:[],fup:[],copied:[],files:[]};
const H={
  ready:()=>true,studentsReady:()=>true,students:()=>students,lessons:()=>[],occurrences:()=>[],today:()=>"2026-12-17",addDays:(d,n)=>{const x=new Date(d+"T00:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)},
  rawStatus:()=>"default",ended:()=>false,inactive:()=>false,attendanceMonth:async()=>[],
  params:()=>H.p||{},go:(n,p)=>calls.go.push([n,p||{}]),back:()=>calls.back++,
  studentFilter:()=>Object.assign({},filter),setStudentFilter:f=>{filter=Object.assign({},f);return filter},
  savedStudentFilter:()=>saved,saveStudentFilter:f=>{saved=Object.assign({},f);return true},
  emptyStudentFilter:()=>({status:"all",group:"",inst:"",level:"",sort:"",view:"list"}),
  studentOptions:()=>({statuses:["حالي","سابق","متوقف مؤقتًا","جديد","غير محدد"],levels:["مبتدئ","متوسط","متقدم","غير محدد"],studyTypes:["فردي","مجموعة","غير محدد"],countries:[{name:"مصر"}]}),
  studentSave:async(id,draft,opts)=>{calls.saves.push([id,draft,opts]);return {ok:true,created:!id,student:Object.assign({id:id||"new1"},draft)}},
  studentTrash:async id=>{calls.trash.push(id);return true},
  studentPlanImport:async()=>({ok:true,fileName:"a.csv",rows:3,creates:1,exists:1,problems:1,tooMany:false,
    preview:[{name:"نور",country:"مصر",status:"حالي",result:"create"},{name:"سارة",country:"مصر",status:"حالي",result:"exists"},{name:"",country:"",status:"",result:"problem",problem:"البلد مطلوب."}]}),
  studentCommitImport:async()=>({ok:true,count:1}),studentCsvTemplate:()=>"first_name,country",
  downloadFile:(t,n)=>{calls.files.push(n);return true},
  followups:async()=>[{id:"f1",kind:"note",body:"راجع الواجب",due_on:"2026-12-10"},{id:"f2",kind:"contact",body:"اتصل",done_at:"2026-12-01T10:00:00Z"}],
  followupChange:async(sid,id,kind)=>{calls.fup.push([sid,id,kind])},
  studentHistory:async()=>[{action:"تعديل بيانات الطالب",at:"2026-12-16T10:30:00Z",changes:["البلد: من «مصر» إلى «تركيا»"]}],
  copyText:async t=>{calls.copied.push(t);return true},studentTool:()=>{},studentBatch:()=>{},
  zoneEntry:()=>null
};
require("./helpers/month-rolls.cjs")(H);
const view=(name,c)=>A[name](c,{},H);

(async()=>{
  // الفلتر: بيبدأ من الفلتر الحالي، والتطبيق بيرجع للقائمة اللي بتتفلتر فعلًا
  let c=component();
  let v=view("students-filter",c);await tick();v=view("students-filter",c);
  assert.equal(v.applyLabel,"اعرض 3 طلاب");
  assert.ok(v.groups.some(o=>o.v==="مجموعة الأحد"));assert.ok(v.insts.some(o=>o.v==="معهد قرطبة"));
  v.statuses.find(s=>s.l==="واقفين").pick(ev);v=view("students-filter",c);
  assert.equal(v.applyLabel,"اعرض طالب واحد");
  assert.equal(v.noSaved,"true");
  v.save(ev);v=view("students-filter",c);assert.match(v.savedText,/اتحفظت/);assert.equal(saved.status,"pause");
  v.reset(ev);v=view("students-filter",c);assert.equal(v.applyLabel,"اعرض 3 طلاب");
  v.restore(ev);v=view("students-filter",c);assert.equal(v.applyLabel,"اعرض طالب واحد");
  v.fLevelSet(input("متوسط"));v=view("students-filter",c);assert.equal(v.fLevel,"متوسط");
  v.apply(ev);assert.equal(filter.status,"pause");assert.equal(filter.level,"متوسط");assert.equal(calls.back,1);

  // القائمة بتطبّق الفلتر، وزرار الفلترة والملخص بيفتحوا الشاشات الجديدة
  const lc=component();
  let list=view("students",lc);
  assert.equal(list.rows.length,1);assert.equal(list.rows[0].name,"كريم");
  assert.match(list.countText,/فيه فلتر/);assert.equal(list.filtLabel,"فلترة ●");
  list.xFiltToggle(ev);same(calls.go.pop(),["students-filter",{}]);
  list.openSummary(ev);same(calls.go.pop(),["students-summary",{}]);
  list.xViews[1].pick(ev);assert.equal(filter.view,"cards");list=view("students",lc);assert.equal(list.xCards,true);
  filter=H.emptyStudentFilter();
  assert.equal(view("students",lc).rows.length,3);

  // الملخص: الحاليين بس (حالي + جديد) أو كل السجل، والضغط على حالة بيفلتر القائمة
  c=component();
  let s=view("students-summary",c);
  assert.equal(s.headText,"3 طلاب في السجل · من بلدين");
  same(s.statuses.map(x=>x.v),["2","1","0"]);
  assert.equal(s.countries[0].l,"مصر");assert.equal(s.countries[0].v,"2");
  same(s.levels.map(x=>x.v),["1","0","0","1"]);
  s.scopes[1].pick(ev);s=view("students-summary",c);same(s.levels.map(x=>x.v),["1","1","0","1"]);
  assert.ok(s.insts.some(x=>x.l==="معهد قرطبة"));
  s.statuses[1].open(ev);assert.equal(filter.status,"pause");same(calls.go.pop(),["students",{}]);
  filter=H.emptyStudentFilter();

  // حساب الطالب: كلمة السر مستخبية لحد ما تدوس، والنسخ بالقيم الحقيقية
  H.p={id:"s1"};c=component();
  let a=view("student-account",c);
  assert.equal(a.user,"sara1");assert.equal(a.pass,"••••••••••");assert.equal(a.shown,"false");
  a.flip(ev);a=view("student-account",c);assert.equal(a.pass,"Pa$$-1234");
  a.copyPass(ev);await tick();assert.equal(calls.copied.pop(),"Pa$$-1234");
  assert.ok(a.rows.some(r=>r.k==="واتساب"&&r.v==="+20 100"));
  assert.equal(a.hasUrl,false);assert.equal(a.hasPass,true);assert.equal(a.hasUser,true);
  clearTimeout(c.__hide);
  H.p={id:"s2"};a=view("student-account",component());assert.equal(a.pass,"مفيش كلمة سر محفوظة");assert.equal(a.hasPass,false);assert.equal(a.hasUser,false);

  // النموذج: التحقق، الحفظ بنفس السجل، والسلة بخطوتين
  H.p={};c=component();
  let f=view("student-form",c);await tick();f=view("student-form",c);
  assert.equal(f.isEdit,false);
  f.save(ev);assert.equal(c.state.msg,"الاسم الأول مطلوب.");
  f.set_first_name(input("نور"));f=view("student-form",c);
  same(f.statuses.map(x=>x.l),["بيدرس","واقف مؤقتًا","خلّص معايا"]);assert.equal(f.askPause,false);
  f.save(ev);await tick();await tick();
  assert.equal(calls.saves[0][0],null);assert.equal(calls.saves[0][1].first_name,"نور");same(calls.go.pop(),["student-profile",{id:"new1"}]);
  H.p={id:"s1"};c=component();f=view("student-form",c);await tick();f=view("student-form",c);
  assert.equal(f.isEdit,true);assert.equal(f.f_first_name,"سارة");
  f.avs[1].pick(ev);f=view("student-form",c);assert.equal(f.avs[1].sel,"true");
  f.save(ev);await tick();await tick();assert.equal(store.get("mawaeidi.v2.avatar.s1"),"avatar-2");
  f=view("student-form",c);f.trash(ev);assert.equal(calls.trash.length,0);view("student-form",c).trash(ev);await tick();
  same(calls.trash,["s1"]);clearTimeout(c.__ta);
  // المهملات: «احذف الكل» بيمسح اللي ظاهر بالفلتر، وبعد التأكيد بس
  {
    const wiped=[],D=new Date().toISOString();
    let trash=[{token:"l1",kind:"lesson",label:"أ",deletedAt:D},{token:"s1",kind:"student",recordId:"1",label:"ب",deletedAt:D},{token:"s2",kind:"student",recordId:"2",label:"ج",deletedAt:D}];
    Object.assign(H,{historyLoad:async()=>[],trashLoad:async()=>trash.slice(),trashPurgeMany:async t=>{wiped.push(t);trash=trash.filter(x=>!t.includes(x.token));return {done:t.length,failed:0}}});
    const c=component({t:"trash",f:"student"});view("trash",c);await tick();
    let v=view("trash",c);assert.equal(v.canWipe,true);assert.equal(v.wipeOpen,false);
    v.wipeAsk();v=view("trash",c);assert.equal(v.wipeOpen,true);assert.match(v.wipeTitle,/طالبين/);assert.equal(wiped.length,0);
    v.wipeCancel();assert.equal(view("trash",c).wipeOpen,false);assert.equal(wiped.length,0);
    v.wipeAsk();view("trash",c).wipe();await tick();await tick();
    assert.equal(JSON.stringify(wiped),'[["s1","s2"]]');assert.equal(trash.length,1);clearTimeout(c.__tt);
  }

  // الاستيراد: مراجعة قبل الإضافة، والموجودين والمشاكل بيتخطّوا
  c=component();let im=view("student-import",c);
  im.filePicked({target:{files:[{name:"a.csv"}],value:""}});await tick();im=view("student-import",c);
  assert.equal(im.stepPreview,true);assert.equal(im.importLabel,"استيراد طالب واحد");assert.equal(im.rows.length,3);
  im.toDone(ev);await tick();await tick();im=view("student-import",c);
  assert.equal(im.stepDone,true);assert.equal(im.doneTitle,"اتضاف طالب واحد");assert.match(im.doneText,/كانوا موجودين/);
  im.template(ev);assert.equal(calls.files.pop(),"mawaeidi-students-template.csv");

  // المتابعات: المفتوحة والمخلّصة وسجل التعديلات
  H.p={id:"s1"};c=component();let fu=view("student-followups",c);await tick();await tick();fu=view("student-followups",c);
  assert.equal(fu.open.length,1);assert.match(fu.open[0].due,/متأخرة/);
  fu.open[0].done(ev);await tick();await tick();same(calls.fup.pop(),["s1","f1","done"]);
  view("student-followups",c);await tick();await tick();fu=view("student-followups",c);fu.open[0].del(ev);assert.equal(calls.fup.length,0);
  view("student-followups",c).open[0].del(ev);await tick();same(calls.fup.pop(),["s1","f1","delete"]);clearTimeout(c.__fa);
  fu.tabs[2].pick(ev);view("student-followups",c);await tick();await tick();fu=view("student-followups",c);
  assert.equal(fu.log.length,1);assert.equal(fu.log[0].lines[0].t,"البلد: من «مصر» إلى «تركيا»");
  console.log("✓ V2 student screens: filter, list filter, summary, account, form, import and follow-ups passed.");
})().catch(error=>{console.error(error);process.exit(1)});
