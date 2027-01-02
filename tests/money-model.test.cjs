const assert=require("assert");
for(const f of ["schedule-time","lesson-model","session-state","package-model","money-model"])require("../"+f+".js");
const L=globalThis.MawaeidiLessonModel,S=globalThis.MawaeidiSessionState,P=globalThis.MawaeidiPackage,M=globalThis.MawaeidiMoney;
const today="2027-01-01",occ=S.datedOccurrencesForDate;
const env={today,occurrences:occ,ended:o=>o.date<"2026-12-31"};
const lesson=x=>L.normalizeLesson({type:"teach",studentType:"individual",duration:60,...x});
const mark=(l,date,time,status)=>S.lessonWithSessionStatus(l,{lessonId:l.id,date,time,kind:"base"},status);
const price=(lesson_id,on_date,amount,more)=>({id:"p"+lesson_id+on_date+amount,kind:"price",per:"package",lesson_id,on_date,amount,currency:"EGP",...more});
const pay=(lesson_id,on_date,amount,more)=>({id:"m"+lesson_id+on_date+amount,kind:"payment",lesson_id,on_date,amount,currency:"EGP",...more});
const report=(lessons,rows,ym,e=env)=>M.monthReport(lessons,rows,ym,e);

// رسول: الاثنين والخميس والجمعة، بدأ حد 27 ديسمبر في ميعاد مختلف، والخميس 31 اعتذر. باقة 12 بـ 1,200
let r=lesson({id:"rasul",name:"رسول",schedules:[["الاثنين","22:00"],["الخميس","21:00"],["الجمعة","22:00"]].map(([day,time])=>({day,time,from:"2026-12-27"})),billing:{mode:"package",size:12,start:"2026-12-27"}});
r=L.withExtraDay(r,"2026-12-27","20:00",{duration:15});
for(const [d,t] of [["2026-12-27","20:00"],["2026-12-28","22:00"],["2027-01-01","22:00"]])r=mark(r,d,t,"completed");
r=mark(r,"2026-12-31","21:00","cancelled_unpaid");
const rows=[price("rasul","2026-12-27",1200)];
let dec=report([r],rows,"2026-12"),jan=report([r],rows,"2027-01");
assert.deepEqual([dec.value,jan.value],[{EGP:200},{EGP:1000}]);
assert.deepEqual([dec.lessons[0].count,jan.lessons[0].count,jan.lessons[0].used],[2,10,1]);
assert.deepEqual(jan.usedValue,{EGP:100});
assert.deepEqual(M.account(r,rows,env).periods[0].end,"2027-01-22");
// لو اعتذار الخميس اتحسب: 3 في ديسمبر و9 في يناير
const counted=mark(r,"2026-12-31","21:00","cancelled_counted");
assert.deepEqual([report([counted],rows,"2026-12").value.EGP,report([counted],rows,"2027-01").value.EGP],[300,900]);
// الفلوس: لسه ما اتدفعتش، وبعدين «دخل لي» في شهر الاستلام كلها مرة واحدة
assert.deepEqual([jan.due,jan.received,jan.unpaid[0].left],[{EGP:1200},{},1200]);
const part=report([r],rows.concat(pay("rasul","2027-01-01",800)),"2027-01");
assert.deepEqual([part.received,part.unpaid[0].left,part.unpaid[0].periods[0].paid],[{EGP:800},400,800]);
const full=rows.concat(pay("rasul","2027-01-01",800),pay("rasul","2027-01-05",400));
assert.deepEqual([report([r],full,"2027-01").unpaid,report([r],full,"2026-12").received,report([r],full,"2026-12").unpaid],[[],{},[]]);

// «لسه ما اتدفعتش» متقسمة: المتأخر لوحده، واللي هيدفع في الآخر لوحده، واللي لسه ما بدأش
{
  const ends=[{...price("rasul","2026-12-28",1200),detail:"end"}];
  assert.deepEqual(report([r],rows,"2027-01").unpaid.map(d=>[d.kind,d.periods[0].taught]),[["late",3]],"27, 28 December and 1 January; the excused day does not count");
  assert.deepEqual(report([r],ends,"2027-01").unpaid.map(d=>d.kind),["end"]);
  const two=lesson({id:"two",name:"جون",schedules:[{day:"الأحد",time:"16:00"}],billing:{mode:"package",size:2,start:"2026-12-27",history:[{start:"2026-12-13",size:2,end:"2026-12-20"}]}});
  const both=report([two],[{...price("two","2026-12-13",300),detail:"end"}],"2027-01");
  assert.deepEqual(both.unpaid.map(d=>[d.kind,d.left,d.periods.length]),[["late",300,1],["end",300,1]],"a finished package is late even for who pays at the end");assert.deepEqual(both.due,{EGP:600});
  const unborn=lesson({id:"later",name:"مريم",schedules:[{day:"الأحد",time:"18:00"}],billing:{mode:"package",size:4,start:"2027-01-03"}});
  assert.deepEqual(report([unborn,two,r],rows.concat(price("later","2027-01-03",500),price("two","2026-12-13",300)),"2027-01").unpaid.map(d=>[d.lessonId,d.kind]),[["two","late"],["rasul","late"],["later","soon"]]);
}

// نص هنا ونص هناك
const half=lesson({id:"half",name:"ياسين",schedules:[{day:"الأحد",time:"16:00"},{day:"الأربعاء",time:"16:00"}],billing:{mode:"package",size:8,start:"2026-12-16"}});
const halfRows=[price("half","2026-12-16",800)];
assert.deepEqual([report([half],halfRows,"2026-12").value.EGP,report([half],halfRows,"2027-01").value.EGP],[500,300]);
const halfOff=mark(half,"2026-12-20","16:00","cancelled_unpaid");
assert.deepEqual([report([halfOff],halfRows,"2026-12").value.EGP,report([halfOff],halfRows,"2027-01").value.EGP],[400,400]);
// الكسور: مجموع الشهور = سعر الباقة بالظبط
for(const amount of [1000,100,49.99,777]){const q=[price("rasul","2026-12-27",amount)],a=report([r],q,"2026-12").value.EGP,b=report([r],q,"2027-01").value.EGP;assert.equal(M.round(a+b),amount)}
assert.equal(report([r],[price("rasul","2026-12-27",1000)],"2026-12").value.EGP,167);

// التجديد: السعر بيكمّل لوحده، والقديم بيفضل بسعره لما الجديد يتغير
const info=P.packageInfo(half,"2027-01-20",{occurrences:occ,ended:o=>o.date<"2027-01-20"});
const again=lesson({...half,billing:P.renewBilling(half,info,8,"2027-01-20")});
const later={today:"2027-01-20",occurrences:occ,ended:o=>o.date<"2027-01-18"};
let packs=M.account(again,halfRows,later).periods;
assert.deepEqual(packs.map(p=>[p.price,p.left]),[[800,800],[800,800]]);
let plan=M.planPrice(again,halfRows,later,{kind:"package",start:again.billing.start,amount:1000,currency:"EGP"});
assert.deepEqual(plan,{insert:[{lesson_id:"half",kind:"price",per:"package",on_date:again.billing.start,amount:1000,currency:"EGP"}],update:[]});
packs=M.account(again,halfRows.concat({id:"n",...plan.insert[0]}),later).periods;
assert.deepEqual(packs.map(p=>p.price),[800,1000]);
// تغيير سعر الباقة القديمة بس: الجديدة بتفضل بسعرها
plan=M.planPrice(again,halfRows,later,{kind:"package",start:"2026-12-16",amount:600,currency:"EGP"});
assert.deepEqual([plan.update,plan.insert.map(x=>[x.on_date,x.amount])],[[{id:halfRows[0].id,amount:600,currency:"EGP"}],[[again.billing.start,800]]]);
// الفلوس بتسدّد الأقدم الأول، والزيادة رصيد
let acc=M.account(again,halfRows.concat(pay("half","2027-01-20",1000)),later);
assert.deepEqual(acc.periods.map(p=>p.left),[0,600]);
acc=M.account(again,halfRows.concat(pay("half","2027-01-20",2000)),later);
assert.deepEqual([acc.periods.map(p=>p.left),acc.credit],[[0,0],{EGP:400}]);
assert.deepEqual(Object.values(M.account(again,halfRows.concat(pay("half","2026-12-16",300),pay("half","2027-01-20",700)),later).covers).map(x=>x.map(p=>p.start)),
  [["2026-12-16"],["2026-12-16",again.billing.start]]);
// عملة تانية ما بتسدّدش
assert.deepEqual(M.account(half,halfRows.concat(pay("half","2027-01-01",800,{currency:"USD"})),env).credit,{USD:800});

// أول يوم في الباقة اتحرك: السعر والدفع بيفضلوا معاها
const moved=lesson({...r,billing:{mode:"package",size:12,start:"2026-12-28"}});
assert.deepEqual(M.account(moved,full,env).periods.map(p=>[p.price,p.left]),[[1200,0]]);

// شهري: سعر الشهر كامل، وشهر واحد ينفع يتغير لوحده
const monthly=lesson({id:"sara",name:"سارة",schedules:[{day:"السبت",time:"17:00"},{day:"الثلاثاء",time:"17:00"}],billing:{mode:"monthly"}});
const m=[price("sara","2026-11-01",900,{per:"month"})];
assert.deepEqual(["2026-10","2026-11","2026-12","2027-01","2027-02"].map(x=>report([monthly],m,x).value.EGP),[undefined,900,900,900,900]);
assert.deepEqual([report([monthly],m,"2026-10").lessons[0].free>0,report([monthly],m,"2027-01").due.EGP,report([monthly],m,"2026-11").due.EGP],[true,2700,900]);
plan=M.planPrice(monthly,m,env,{kind:"month",start:"2026-12-01",amount:450,currency:"EGP"});
assert.deepEqual(plan.insert.map(x=>[x.on_date,x.amount,x.per]),[["2026-12-01",450,"month"],["2027-01-01",900,"month"]]);
const edited=m.concat(plan.insert.map((x,i)=>({id:"e"+i,...x})));
assert.deepEqual(["2026-11","2026-12","2027-01"].map(x=>report([monthly],edited,x).value.EGP),[900,450,900]);
assert.deepEqual(M.planPrice(monthly,m,env,{kind:"month",start:"2027-01-01",amount:900,currency:"EGP"}),{insert:[],update:[]});
// شهر كله اعتذارات: مفيش سعر ولا مطلوب
let away=monthly;for(const d of ["2027-01-02","2027-01-05","2027-01-09","2027-01-12","2027-01-16","2027-01-19","2027-01-23","2027-01-26","2027-01-30"])away=mark(away,d,"17:00","cancelled_unpaid");
assert.deepEqual([report([away],m,"2027-01").value,report([away],m,"2027-01").due],[{},{EGP:1800}]);

// من شهري لباقة: الشهور القديمة بتفضل بسعرها، والشهر اللي بدأت فيه الباقة بيمشي بالباقة
const switched=lesson({...monthly,billing:{mode:"package",size:8,start:"2026-12-05"}});
const both=m.concat(price("sara","2026-12-05",1000));
assert.deepEqual(["2026-11","2026-12"].map(x=>report([switched],both,x).value.EGP),[900,1000]);
// من باقة لشهري: الباقة بتتقفل في السجل وفلوسها بتفضل
const back=L.reviseSchedule(switched,{...switched,billing:{mode:"monthly"}},{today:"2027-01-01"});
assert.deepEqual(back.billing,{mode:"monthly",history:[{start:"2026-12-05",end:"2026-12-29",size:8}]});
const all=both.concat(price("sara","2027-01-01",900,{per:"month"}));
assert.deepEqual(["2026-12","2027-01"].map(x=>report([back],all,x).value.EGP),[1000,900]);
const none=L.reviseSchedule(back,{...back,billing:undefined},{today:"2027-01-01"});
assert.deepEqual(none.billing,{mode:"none",history:back.billing.history});
assert.deepEqual(report([none],both,"2026-12").value.EGP,1000);

// الباقة اتقفلت بعد 3 حصص من 8 بـ 800: المطلوب 300، ولو كان دافع 800 الباقي رصيد للشهر
const cut=L.reviseSchedule(half,{...half,billing:{mode:"monthly"}},{today:"2026-12-25"}),month=halfRows.concat(price("half","2027-01-01",500,{per:"month"}));
assert.deepEqual(M.account(cut,month,env).periods.map(p=>[p.kind,p.due,p.left]),[["package",300,300],["month",500,500]]);
assert.deepEqual(M.account(cut,month.concat(pay("half","2026-12-16",800)),env).periods.map(p=>p.left),[0,0]);
assert.equal(report([cut],month,"2026-12").value.EGP,300);

// باقة بقت شهري ولسه من غير سعر للشهر: الحصص اللي قبل الباقة ما كانتش شهري، واللي بعدها بتستنى السعر
const late=lesson({id:"late",name:"ياسين",schedules:[{day:"الأحد",time:"16:00",from:"2026-12-01"},{day:"الأربعاء",time:"16:00",from:"2026-12-01"}],billing:{mode:"monthly",history:[{start:"2026-12-16",end:"2026-12-30",size:5}]}});
const lateRows=[price("late","2026-12-16",500)];
assert.deepEqual(["2026-12","2027-01"].map(ym=>report([late],lateRows,ym).lessons[0].parts.map(x=>[x.period.kind,x.count,x.value])),[[["package",5,500]],[["month",9,0]]]);
// حصة اتمسحت: اللي دخل بيفضل
assert.deepEqual(report([],full,"2027-01").received,{EGP:1200});
assert.equal(M.parseAmount("١٢٠٠٫٥"),1200.5);assert.equal(M.parseAmount("abc"),null);assert.equal(M.parseAmount(" "),"");
console.log("money-model ok");
