"use strict";
// بداية الحصة بتمشي على الباقة، والأيام اللي فاتت، والسعر، وصفحة «حساب الشهر».
// الحالة الحقيقية: رسول (الاثنين والخميس والجمعة، باقة 12)، بدأ الأحد 27 ديسمبر، وبعدها 28، واعتذر 31، واشتغل 1 يناير.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
for(const name of ["schedule-time","lesson-model","session-state","package-model","money-model","lesson-answer","attendance-model"])require("../"+name+".js");
const T=global.MawaeidiScheduleTime,L=global.MawaeidiLessonModel,S=global.MawaeidiSessionState,P=global.MawaeidiPackage,M=global.MawaeidiMoney;
const hostCode=fs.readFileSync(path.join(__dirname,"../v2/host.js"),"utf8");
const cut=(a,b)=>{const i=hostCode.indexOf(a),j=hostCode.indexOf(b,i);assert.ok(i>0&&j>i,a);return hostCode.slice(i,j)};
const real=new Function("env",`with(env){${cut("  function withPast(","  async function addLesson(")}${cut("  const MONEY=","  async function trashLesson(")}
  return {withPast,money,moneyLoad,moneyRefresh,moneyWrite,moneyReport,moneyAccount,moneyPriceOf,moneyPrice,moneyWhen,moneyAfterLesson}}`);

const store=new Map(),localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const win={MawaeidiPackage:P,MawaeidiMoney:M,MawaeidiLessonModel:L,MawaeidiAnswer:global.MawaeidiAnswer};win.parent=win;
const ctx={window:win,console,setTimeout,clearTimeout,queueMicrotask,localStorage,Intl,Date,Math,JSON,Promise};
for(const file of ["student-link","screens","att","money"])vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../v2/"+file+".js"),"utf8"),ctx);
const A=win.V2A;
const component=(state={})=>({state,setState(p){Object.assign(this.state,p)}});
const wait=(ms=5)=>new Promise(done=>setTimeout(done,ms));
const plain=v=>JSON.parse(JSON.stringify(v));

// جدول الفلوس على السيرفر: fail = الاتصال مقطوع، lose = الصف اتكتب والرد ضاع
function table(){
  const db={rows:[],fail:false,lose:false,n:0};
  db.cloud={from(name){
    assert.equal(name,"mawaeidi_money");let op="read",body=null,one=false;const where=[];
    const q={select(){return q},order(){return q},eq(k,v){where.push(r=>r[k]===v);return q},insert(r){op="insert";body=r;return q},update(r){op="update";body=r;return q},delete(){op="delete";return q},
      single(){one=true;return q},maybeSingle(){one=true;return q},
      then(ok,no){return Promise.resolve().then(()=>{
        if(db.fail)return {data:null,error:{message:"network"}};
        let hit=db.rows.filter(r=>where.every(f=>f(r)));
        if(op==="insert"){if(db.rows.some(r=>r.id===body.id))return {data:null,error:{message:"duplicate"}};hit=[{...body,created_at:String(++db.n).padStart(6,"0")}];db.rows.push(...hit);if(db.lose){db.lose=false;return {data:null,error:{message:"lost"}}}}
        if(op==="update")hit.forEach(r=>Object.assign(r,body));
        if(op==="delete")db.rows=db.rows.filter(r=>!hit.includes(r));
        const data=plain(hit);return {data:one?data[0]||null:data,error:null};
      }).then(ok,no)}};
    return q;
  }};
  return db;
}
function host(list,{today="2027-01-01",now="23:30",students=[],viewing=false}={}){
  let lessons=L.normalizeLessons(list),id=0;const db=table();
  const min=(d,t)=>Date.parse(d+"T"+t+":00Z")/60000,at=()=>min(today,now),add=T.addDaysToDateKey;
  const ended=o=>min(o.date,o.time)+(o.duration||o.lesson.duration||60)<=at();
  const autoDone=o=>S.occurrenceRawStatus(o)==="default"&&ended(o)&&(o.lesson.attendance==="off"||min(o.date,o.time)+(o.duration||o.lesson.duration||60)+2880<=at());
  const awaiting=o=>S.occurrenceRawStatus(o)==="default"&&ended(o)&&!autoDone(o);
  const save=next=>{lessons=lessons.some(x=>x.id===next.id)?lessons.map(x=>x.id===next.id?next:x):lessons.concat(next)};
  const env={window:win,VIEWING:viewing,cloudReady:true,currentUser:{id:"me"},cloud:db.cloud,notify(){},makeId:()=>"row"+(++id),currentDateKey:()=>today,datedOccurrencesForDate:S.datedOccurrencesForDate,
    addDaysToDateKey:add,autoDone,lessonWithSessionStatus:S.lessonWithSessionStatus,console:{warn(){},error(){}},get lessons(){return lessons}};
  const api=real(env);
  const H={db,...api,ready:()=>true,isAdmin:()=>false,viewing:()=>viewing,params:()=>H._params||{},today:()=>today,nowTime:()=>now,userName:()=>"عبد الملك",user:()=>({id:"me"}),
    lessons:()=>lessons,occurrences:d=>S.datedOccurrencesForDate(d,lessons),occurrencesOf:(d,x)=>S.datedOccurrencesForDate(d,[x]),rawStatus:S.occurrenceRawStatus,
    status:o=>ended(o)?"completed":"upcoming",started:ended,ended,inactive:S.occurrenceIsInactive,autoDone,awaiting,studentTime:()=>null,eventsList:()=>[],addDays:add,dayName:d=>T.dayNameForDateKey(d),
    rememberDay(){},fmt:t=>t,zones:()=>[],back(){},newId:()=>"n"+(++id),lessonStart:x=>L.lessonStart(x)||"",lessonPaused:x=>!!(x.pauses||[]).some(p=>!p.to),
    pkg:x=>x?.billing?.mode==="package"?P.packageInfo(x,today,{occurrences:S.datedOccurrencesForDate,ended:autoDone,waiting:awaiting}):null,
    firstUpcoming:raw=>{const x=L.normalizeLesson({...raw,id:"probe",name:"x",pauses:[]});for(let i=0;i<60;i++)if(S.datedOccurrencesForDate(add(today,i),[x]).some(o=>!ended(o)))return add(today,i);return today},
    normalizeLesson:L.normalizeLesson,reviseSchedule:(old,x)=>L.reviseSchedule(old,x,{today,now}),buildLesson:raw=>L.normalizeLesson({...raw,id:"new"+(++id)}),lessonConflicts:()=>[],attendanceConfig:async()=>false,
    saveLesson:async(x,change,resume,startOn,past)=>{const old=lessons.find(y=>y.id===x.id);save(api.withPast(H.reviseSchedule(old,x),past,startOn));return true},
    addLesson:async(raw,startOn,track,past)=>{const x=H.buildLesson(raw);save(api.withPast(x,past,startOn));return x},
    closed:[],savedAndClose:(...a)=>H.closed.push(a),flashes:[],flash:(...a)=>H.flashes.push(a),go:(...a)=>{H.dest=a},
    students:()=>students,groups:()=>ctx.window.MawaeidiStudentLink.groupList(H.lessons(),students,today),studentsReady:()=>true,studentFilter:()=>({}),studentsFor:async list=>list.map(x=>x.id||"new-student"),studentSave:async()=>({ok:true}),linkReview:()=>[],linkStatus:()=>({}),
    followups:async()=>[],attendanceMonth:async()=>[],attModel:()=>global.MawaeidiAttendanceModel,attState:{},attendanceGroups:async()=>[],avatarUrl:()=>""};
  return H;
}
const slots=(from,...list)=>list.map(([day,time])=>({day,time,from}));
const rasul=(x={})=>({id:"l1",name:"رسول",type:"teach",studentType:"individual",duration:15,studentIds:["st1"],schedules:slots("2026-12-27",["الاثنين","22:00"],["الخميس","21:00"],["الجمعة","22:00"]),billing:{mode:"package",size:12,start:"2027-01-01"},...x});
const event=value=>({target:{value}});

(async()=>{
  // 1) تعديل رسول: الأحد 27 مش من أيامه، والباقة بترجع لأول يوم
  {
    const H=host([rasul()],{students:[{id:"st1",first_name:"رسول",status:"حالي"}]});H._params={l:"l1"};H.money();await wait();
    const c=component(),view=()=>A["lesson-form"](c,{},H);let v=view();await wait();v=view();
    assert.equal(v.askOff,true);assert.match(v.offTitle,/^الأحد 27 ديسمبر مش من أيام الحصة\. حصل فيه إيه؟$/);
    v.offOpts[0].pick();v=view();
    assert.deepEqual(plain(v.pastRows.map(r=>r.day+" "+r.v)),["الأحد 27 ديسمبر done","الاثنين 28 ديسمبر done","الخميس 31 ديسمبر done","الجمعة 1 يناير done"]);
    v.pastRows[2].set(event("excused"));v=view();
    // أول يوم في الباقة بقى أول يوم في الحصة لوحده، وينفع يرجع زي ما كان
    assert.equal(v.pkgStart,"2026-12-27");assert.equal(v.hasMissed,true);assert.match(v.missedText,/كان الجمعة، 1 يناير/);assert.equal(v.missedLabel,"رجّعه");
    v.takeMissed();v=view();assert.equal(v.pkgStart,"2027-01-01");assert.match(v.missedText,/حصتين قبل أول يوم في الباقة/);assert.equal(v.missedLabel,"احسبهم من الباقة");
    v.takeMissed();v=view();assert.equal(v.hasMissed,false);assert.equal(v.pkgStart,"2026-12-27");assert.match(v.pkgText,/^اتخصم 3 من 12 · فاضل 9 حصص · آخر حصة الجمعة، 22 يناير/);
    v.priceSet(event("١٬٢٠٠"));v=view();assert.equal(v.priceNote,"الحصة بـ 100 جنيه");
    v.save();await wait(20);
    const x=H.lessons()[0],info=H.pkg(x);
    assert.equal(x.billing.start,"2026-12-27");assert.deepEqual([info.used,info.left,info.end],[3,9,"2027-01-22"]);
    assert.deepEqual(x.sessionRecords.map(r=>r.date+" "+r.status).sort(),["2026-12-27 completed","2026-12-28 completed","2026-12-31 cancelled_unpaid","2027-01-01 completed"],"what the list showed is what gets recorded");
    assert.deepEqual(plain(H.moneyReport("2026-12").value),{EGP:200});assert.deepEqual(plain(H.moneyReport("2027-01").value),{EGP:1000});
    assert.deepEqual(plain(H.moneyReport("2027-01").due),{EGP:1200});assert.equal(H.closed.length,1);
    // فتح التعديل تاني: مفيش سؤال، والسعر مكتوب
    const again=component();A["lesson-form"](again,{},H);await wait();v=A["lesson-form"](again,{},H);assert.equal(v.askOff,false);assert.equal(v.priceVal,"1200");
  }
  // باقة شغالة من زمان: لو الأيام اللي قبلها هتخلّصها، ما بتتحركش لوحدها
  {
    const H=host([rasul({schedules:slots("2026-12-06",["الاثنين","22:00"],["الخميس","21:00"],["الجمعة","22:00"]),billing:{mode:"package",size:8,start:"2026-12-18"}})],{students:[{id:"st1",first_name:"رسول",status:"حالي"}]});H._params={l:"l1"};H.money();await wait();
    const c=component(),view=()=>A["lesson-form"](c,{},H);view();await wait();let v=view();assert.equal(v.askOff,true);
    v.offOpts[0].pick();v=view();assert.equal(v.pkgStart,"2026-12-18");assert.equal(v.hasMissed,true);assert.equal(v.missedLabel,"احسبهم من الباقة");
  }
  // 2) إضافة حصة بدأت من أسبوعين: الباقة بتمشي مع البداية، والسعر الغلط ما بيتحفظش
  {
    const H=host([]);H.money();await wait();
    const c=component({a_type:"teach",a_name:"عماد",a_q:"عماد",a_days:{5:true},a_time:17*60,a_bill:{mode:"package",size:8,start:""}}),view=()=>A.add(c,{},H);
    let v=view();assert.equal(v.pkgStart,"2027-01-08","next Friday, today's 17:00 already passed");
    c.setState({a_past:true});v=view();v.startSet(event("2026-12-18"));v=view();assert.equal(v.pkgStart,"2026-12-18");assert.equal(v.askOff,false);assert.equal(v.pastRows.length,3);
    v.startSet(event("2026-12-16"));v=view();assert.equal(v.askOff,true);
    v.offOpts[1].pick();v=view();assert.equal(v.pastRows[0].v,"unpaid","a cancelled day does not count");
    v.offOpts[2].pick();v=view();assert.equal(v.pkgStart,"2026-12-18","nothing that day: starts on the first real day");assert.equal(v.askOff,false);
    v.priceSet(event("كتير"));v=view();assert.equal(v.priceBad,"true");v.priceSet(event("800"));v=view();
    (v.save||v.saveLesson||v.add)?.();await wait(30);
    const x=H.lessons()[0];assert.ok(x,"saved");assert.equal(x.billing.start,"2026-12-18");assert.equal(H.pkg(x).used,3);
    assert.deepEqual(H.db.rows.map(r=>[r.kind,r.per,r.on_date,r.amount]),[["price","package","2026-12-18",800]]);
  }
  // 3) صفحة «حساب الشهر»
  {
    const sara={id:"l2",name:"سارة",type:"teach",studentType:"individual",duration:60,schedules:slots("2026-12-12",["السبت","18:00"]),billing:{mode:"monthly"}};
    const group={id:"g1",name:"النحو",type:"teach",studentType:"group",groupStudents:["ليو","إيما"],duration:60,schedules:slots("2026-12-08",["الثلاثاء","19:30"]),billing:{mode:"package",size:8,start:"2026-12-08"}};
    const H=host([rasul({billing:{mode:"package",size:12,start:"2026-12-28"}}),sara,group]),c=component(),view=()=>A.money(c,{},H);
    assert.equal(view().moneyLoading,true);await wait();let v=view();
    assert.equal(v.moneyReady,true);assert.equal(win.V2C(H).hasMoneyNav,true);assert.equal(v.hasValueTotal,false,"no price yet, no misleading zero");
    assert.ok(v.rows.every(r=>r.noPrice));
    // السعر من الصفحة
    const row=name=>view().rows.find(r=>r.name.includes(name)),due=(name,kind)=>view().dues.flatMap(g=>g.rows.map(r=>({...r,part:g.kind}))).find(r=>r.name.includes(name)&&(!kind||r.part===kind));
    row("رسول").open();row("رسول").f.save();assert.match(row("رسول").f.err,/اكتب السعر أرقام/);
    row("رسول").f.setAmount(event("1200"));row("رسول").f.save();await wait(20);
    assert.equal(row("رسول").amount,"1,000");assert.match(row("رسول").sub,/^10 حصص من باقة 12 · حصتين في ديسمبر$/);assert.equal(due("رسول").amount,"1,200");
    assert.deepEqual(plain(view().dues.map(g=>[g.kind,g.title,g.total])),[["late","متأخر",""]],"one part: its total is the total above");assert.equal(due("رسول").sub,"باقة 12 حصة من 28 ديسمبر · اتدرس منها 1");
    // استلام جزء، والباقي بيفضل
    due("رسول").open();assert.equal(due("رسول").f.amount,"1200");assert.equal(due("رسول").f.date,"2027-01-01");
    due("رسول").f.setAmount(event("٨٠٠"));due("رسول").f.save();await wait(20);
    assert.equal(due("رسول").amount,"400");assert.match(due("رسول").sub,/دفع 800 من 1,200/);
    v=view();assert.equal(v.inTotals[0].n,"800");assert.equal(v.pays[0].sub,"عن باقة 12 حصة · 1 يناير");
    // «تراجع» بيشيل نفس الصف بس
    assert.equal(await H.flashes.at(-1)[1].run(),true);assert.equal(view().pays.length,0);assert.equal(due("رسول").amount,"1,200");
    // الاتصال قطع والرد ضاع: المبلغ ما بيتسجلش مرتين
    due("رسول").open();H.db.fail=true;due("رسول").f.save();await wait(20);assert.match(due("رسول").f.err,/ما اتحفظش/);assert.equal(due("رسول").f.amount,"1200");
    H.db.fail=false;await wait();H.db.lose=true;due("رسول").f.save();await wait(20);
    assert.equal(H.db.rows.filter(r=>r.kind==="payment").length,1);assert.equal(due("رسول"),undefined,"fully paid");
    // تعديل وحذف بدوستين
    view().pays[0].open();view().pays[0].f.setAmount(event("700"));view().pays[0].f.save();await wait(20);assert.equal(due("رسول").amount,"500");
    view().pays[0].open();view().pays[0].f.del();assert.equal(H.db.rows.filter(r=>r.kind==="payment").length,1,"first tap only arms");
    assert.equal(view().pays[0].f.delLabel,"دوس تاني للحذف");view().pays[0].f.del();await wait(20);assert.equal(view().pays.length,0);
    await H.flashes.at(-1)[1].run();assert.equal(view().pays[0].amount,"700","undo brings it back");
    // المجموعة: اختيار طالب بيحط نصيبه
    await H.moneyPrice(H.lessons()[2],{kind:"package",start:"2026-12-08",amount:1500,currency:"EGP"});
    due("النحو").open();due("النحو").f.setPayer(event("ليو"));assert.equal(due("النحو").f.amount,"750");due("النحو").f.save();await wait(20);
    assert.match(due("النحو").sub,/دفع 750 من 1,500 \(ليو\)/);
    // «هيدفعوا في آخر الباقة»: بتتنقل لقسمها من غير ما مبلغ يتكتب، و«تراجع» بيرجّعها
    due("النحو").open();assert.equal(due("النحو").f.shiftLabel,"هيدفعوا في آخر الباقة");due("النحو").f.shift();await wait(20);
    assert.deepEqual(plain(view().dues.map(g=>[g.title,g.total,g.rows.length])),[["متأخر","500 جنيه",1],["هيدفعوا في آخر الباقة","750 جنيه",1]]);assert.equal(view().duesTotal,"1,250 جنيه");
    assert.equal(H.flashes.at(-1)[0],"مجموعة «النحو» · الدفع في آخر الباقة");assert.equal(H.db.rows.filter(r=>r.kind==="payment").length,2);
    due("النحو").open();assert.equal(due("النحو").f.shiftLabel,"خلّيهم متأخرين");due("النحو").f.cancel();
    await H.flashes.at(-1)[1].run();assert.equal(due("النحو").part,"late");
    await H.moneyWhen(H.lessons()[2],{kind:"package",start:"2026-12-08",when:"end"});assert.match(due("النحو","end").sub,/^باقة 8 حصص · دفع 750 من 1,500/);
    // الشهري بعملة تانية: كل عملة لوحدها
    await H.moneyPrice(H.lessons()[1],{kind:"month",start:"2026-12-01",amount:50,currency:"USD"});v=view();
    assert.match(v.duesTotal,/100 دولار/);assert.equal(due("سارة","late").sub,"شهر ديسمبر");assert.equal(due("سارة","soon").sub,"شهر يناير");assert.equal(view().dues.at(-1).title,"لسه ما بدأوش");assert.deepEqual(plain(v.inTotals.map(x=>x.n+" "+x.cur)),["1,450 جنيه"]);
    // «استلمت فلوس»: تغيير الطالب بيغيّر المبلغ المقترح والعملة، إلا لو المبلغ اتكتب بالإيد
    view().addPay();view().newF.setWho(event("l1"));assert.equal(view().newF.amount,"500");
    view().newF.setWho(event("l2"));assert.deepEqual([view().newF.amount,view().newF.cur],["50","USD"],"the late month first");
    view().newF.setAmount(event("30"));view().newF.setWho(event("l1"));assert.equal(view().newF.amount,"30");view().newF.cancel();
    // شهر قديم: تغيير السعر ما يمسّش اللي بعده
    v.prevMonth();v=view();assert.equal(v.inTitle,"دخل لي في ديسمبر");assert.equal(v.prevOff,"true");assert.equal(v.away,true);
    row("سارة").open();assert.equal(row("سارة").f.hasScope,true);row("سارة").f.setAmount(event("40"));row("سارة").f.save();await wait(20);
    assert.deepEqual(plain(H.moneyReport("2026-12").value.USD),40);assert.equal(H.moneyReport("2027-01").value.USD,50);
    view().toNow();assert.equal(view().inTitle,"دخل لي في يناير");
    // كارت الباقة بيقول اللي لسه
    const card=A.packages(component(),{},H).pkgSections.flatMap(s=>s.cards).find(k=>k.name==="رسول");assert.equal(card.payText,"1,200 جنيه · لسه 500 جنيه");card.openPay();assert.equal(H.dest[0],"money");
  }
  // 4) «ادخل حسابه»: الفلوس مش بتظهر لحد غير صاحبها
  {
    const H=host([rasul()],{viewing:true});
    assert.equal(A.money(component(),{},H).moneyHidden,true);assert.equal(win.V2C(H).hasMoneyNav,false);assert.equal(await H.moneyWrite({insert:[{lesson_id:"l1",kind:"payment",on_date:"2027-01-01",amount:1,currency:"EGP"}]}),false);
  }
  // 5) من شهري لـ «من غير»: الشهور اللي فاتت بتفضل بسعرها، واللي جاي مالوش سعر
  {
    const H=host([{id:"l2",name:"سارة",type:"teach",studentType:"individual",duration:60,schedules:slots("2026-12-05",["السبت","18:00"]),billing:{mode:"monthly"}}],{today:"2027-01-20",now:"12:00"});H.money();await wait();
    await H.moneyPrice(H.lessons()[0],{kind:"month",start:"2026-12-01",amount:600,currency:"EGP"});
    await H.saveLesson({...H.lessons()[0],billing:undefined});await H.moneyAfterLesson("l2",null);
    assert.equal(H.moneyReport("2026-12").value.EGP,600);assert.equal(H.moneyReport("2027-01").value.EGP,600,"already taught this month");assert.equal(H.moneyReport("2027-02").value.EGP,undefined);
  }
  // 6) غياب الشهر اللي فات في كشف المجموعة بيظهر عند الطالب، واللي اسمه مش في الكشف ما يتقالش عنه «اتدرست»
  {
    const students=[{id:"s1",first_name:"ليو",status:"حالي"},{id:"s2",first_name:"إيما",status:"حالي"}];
    const group={id:"g1",name:"النحو",type:"teach",studentType:"group",groupStudents:["ليو","إيما"],studentIds:["s1","s2"],duration:60,schedules:slots("2026-12-08",["الثلاثاء","19:30"])};
    const H=host([group],{students}),c=component();H._params={id:"s2"};
    const roll=(date,...list)=>({session_date:date,session_time:"19:30",students:list.map(([name,status])=>({name,status}))});
    let rows=null;H.rollMonth=ym=>ym==="2026-12"?rows:[];H.rollFailed=()=>false;
    const label=date=>{const v=A["student-profile"](c,{},H);return v.histRows.find(r=>r.day.includes(date))?.st};
    A["student-profile"](c,{},H);await wait(20);
    assert.equal(label("15 ديسمبر"),"…","still loading");
    rows=[{lessonId:"g1",active:true,records:[roll("2026-12-08",["ليو","present"],["إيما","present"]),roll("2026-12-15",["ليو","present"],["إيما","absent"]),roll("2026-12-22",["ليو","present"])]}];
    assert.equal(label("15 ديسمبر"),"غاب");assert.equal(label("8 ديسمبر"),"حضر");assert.equal(label("22 ديسمبر"),"مش في الكشف");assert.equal(label("29 ديسمبر"),"اتحسبت لوحدها");
  }
  // 7) أول الشهر: حصة المجموعة اللي خلصت آخر يوم في الشهر اللي فات لسه مستنية في صفحة الحضور، بنفس زرار الفردي
  {
    const group={id:"g1",name:"النحو",type:"teach",studentType:"group",groupStudents:["ليو"],duration:60,schedules:slots("2026-12-08",["الثلاثاء","19:30"],["الخميس","19:30"])};
    const H=host([group]),c=component(),model=global.MawaeidiAttendanceModel,x=H.lessons()[0],sheet=model.monthlySessions({group:{active_since:"2026-12-08"},lesson:x,records:[],start:"2027-01-01",end:"2027-01-31",held:true,autoDone:H.autoDone});
    H.attendanceGroups=async()=>[{lessonId:"g1",name:"النحو",lesson:x,group:{active_since:"2026-12-08"},active:true,sessions:sheet,summary:model.summarize(sheet,"2027-01-01",["ليو"],"23:30"),saved:0,recorded:0,recent:[],lastDate:"",roster:1}];
    A["att-groups"](c,{},H);await wait(20);const v=A["att-groups"](c,{},H);
    assert.deepEqual(plain(v.todo.map(t=>[t.name,t.when])),[["مجموعة «النحو»","إمبارح · 7:30 م"]]);assert.equal(v.dueCount,"1");assert.equal(v.groups[0].wait,"حصة مستنية تسجيل");
    v.todo[0].open({});assert.equal(H.dest[0],"status");assert.equal(H.dest[1].d,"2026-12-31");
  }
  console.log("Lesson start, past days, prices, the month account and last month's rolls passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
