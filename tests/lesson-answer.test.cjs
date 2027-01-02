// إجابة واحدة لكل حصة: اللي بيتحفظ، واللي بيتقري منه الحضور والباقة وحساب الشهر.
const assert=require("assert");
for(const f of ["schedule-time","lesson-model","session-state","lesson-answer","package-model","money-model","attendance-model"])require("../"+f+".js");
const {MawaeidiLessonModel:L,MawaeidiSessionState:S,MawaeidiAnswer:A,MawaeidiPackage:P,MawaeidiMoney:M,MawaeidiAttendanceModel:AM}=globalThis;
const occ=S.datedOccurrencesForDate,same=assert.deepEqual;
const lesson=x=>L.normalizeLesson({type:"teach",studentType:"individual",duration:60,...x});
const at=(l,date,time)=>occ(date,[l]).find(o=>o.time===time);
const put=(l,date,time,a)=>{const w=A.write(a,l),o=at(l,date,time);return S.lessonWithSessionStatus(l,{lessonId:l.id,date,time,kind:o?.kind||"base",recordId:o?.recordId||""},w.status,"","","",w.kind)};
const pick=({held,free,why,mode})=>({held,free,why,mode});

const solo=lesson({id:"solo",name:"سارة",schedules:[{day:"السبت",time:"18:00"}],billing:{mode:"package",size:4,start:"2026-12-05"}});
const group=lesson({id:"group",name:"مجموعة 11",studentType:"group",groupStudents:["كريم","هالة","طارق"],schedules:[{day:"السبت",time:"19:30"}],billing:{mode:"package",size:4,start:"2026-12-05"}});
const learn=lesson({id:"learn",name:"تجويد",type:"learn",schedules:[{day:"السبت",time:"10:00"}]});
const yes={held:"yes",free:false,why:"",mode:""},no=(why,mode)=>({held:"no",free:false,why,mode});

// كل إجابة بترجع زي ما اتكتبت، وبتتحفظ بحالة النسخ القديمة بتفهمها
for(const [l,time,a,status,kind,word] of [
  [solo,"18:00",yes,"completed",undefined,"اتدرست"],[solo,"18:00",{...yes,free:true},"free",undefined,"مجانية"],
  [solo,"18:00",no("me","skip"),"cancelled_unpaid","teacher","إنت لغيتها"],
  [solo,"18:00",no("absent","count"),"cancelled_counted",undefined,"غاب"],[solo,"18:00",no("absent","skip"),"cancelled_unpaid","absent","غاب"],
  [solo,"18:00",no("excused","count"),"cancelled_counted","excused","غاب بعذر"],[solo,"18:00",no("excused","skip"),"cancelled_unpaid","excused","غاب بعذر"],
  [group,"19:30",yes,"completed",undefined,"اتدرست"],[group,"19:30",no("me","skip"),"cancelled_unpaid","teacher","إنت لغيتها"],
  [group,"19:30",no("students","count"),"cancelled_counted","paid","الطلاب لغوا"],[group,"19:30",no("students","skip"),"cancelled_unpaid","students","الطلاب لغوا"],
  [learn,"10:00",yes,"completed",undefined,"اتدرست"],[learn,"10:00",no("absent","count"),"cancelled_counted",undefined,"فاتتك"],[learn,"10:00",no("old","skip"),"cancelled_unpaid",undefined,"اتلغت"]]){
  const o=at(put(l,"2026-12-12",time,a),"2026-12-12",time);
  same([o.record.status,o.record.attendanceKind,A.word(o)],[status,kind,word]);
  same(pick(A.read(o)),a);
  assert(A.same(A.read(o),a));
}
// الناقص ما بيتحفظش
for(const a of [A.NONE,no("","skip"),no("students",""),null])assert.equal(A.write(a,group),null);
// تسجيل قديم: «اتلغت مدفوعة» و«إلغاء عادي» من غير سبب
const old=(l,time,status,kind)=>at(S.lessonWithSessionStatus(l,{lessonId:l.id,date:"2026-12-12",time,kind:"base"},status,"","","",kind),"2026-12-12",time);
same(pick(A.read(old(solo,"18:00","cancelled_counted","paid"))),no("old","count"));
same(pick(A.read(old(solo,"18:00","cancelled_unpaid",""))),no("old","skip"));
same(pick(A.read(old(group,"19:30","cancelled_unpaid","excused"))),no("old","skip"));
same(pick(A.read(old(group,"19:30","cancelled_counted",""))),no("students","count"));
// الأسئلة: السبب، واللي بعده، والاختيار الجاهز
const monthly=lesson({...solo,id:"m",billing:{mode:"monthly"}}),plain=lesson({...solo,id:"p",billing:null});
same([A.reasons(solo),A.reasons(group),A.reasons(solo,true)],[["me","absent","excused"],["me","students"],["me","excused"]]);
same(["me","absent","excused"].map(w=>[A.follow(solo,w),A.preset(solo,w)]),[["make","skip"],["count","count"],["count","skip"]]);
same([A.follow(group,"students"),A.preset(group,"students")],["count",""]);
same(["me","absent","excused"].map(w=>[A.follow(monthly,w),A.preset(monthly,w)]),[["make","skip"],["","count"],["","count"]]);
same([A.follow(plain,"absent"),A.preset(plain,"absent"),A.preset(plain,"excused")],["","count","skip"]);

// الكشف: من غير لمس = كلهم حاضرين، واللي اتعلّم بيفضل
const names=group.groupStudents.map(name=>({name,status:""}));
same(A.assume(names,"completed").map(s=>s.status),["present","present","present"]);
same(A.assume([names[0],{...names[1],status:"excused"},names[2]],"free").map(s=>s.status),["present","excused","present"]);
same(A.assume(names,"cancelled_unpaid"),names);
assert(!A.complete(names)&&!A.complete([])&&A.complete(A.assume(names,"completed")));
const month=(l,records=[],more)=>AM.monthlySessions({group:{active_since:"2026-12-01"},lesson:l,records,start:"2026-12-01",end:"2026-12-31",...more});
const held=put(group,"2026-12-12","19:30",yes);
assert.equal(AM.needsRecording(month(held).find(x=>x.date==="2026-12-12"),"2026-12-20"),true);
const sheet=month(held,[],{held:true,autoDone:o=>o.date==="2026-12-05"});
same(sheet.slice(0,3).map(x=>[x.date,AM.needsRecording(x,"2026-12-20"),AM.sessionCounts(x).present]),[["2026-12-05",false,0],["2026-12-12",false,3],["2026-12-19",true,0]]);
same([AM.summarize(sheet,"2026-12-20").rate,AM.summarize(sheet,"2026-12-20").pending],[100,1]);
assert.equal(month(put(group,"2026-12-12","19:30",no("me","skip")))[1].reason,"teacher");

// الباقة الجديدة بتبدأ لوحدها مع أول حصة اتسجلت بعد الآخر
const today="2027-01-16",opts={occurrences:occ,ended:o=>o.date<"2027-01-14",waiting:o=>o.date<today};
const settle=l=>P.settle(l,today,opts),info=l=>P.packageInfo(l,today,opts);
let four=solo;for(const d of ["2026-12-05","2026-12-12","2026-12-19","2026-12-26"])four=settle(put(four,d,"18:00",yes));
same([info(four).finished,info(four).going,four.billing.start,four.billing.history],[true,false,"2026-12-05",undefined]);
// حصة عدّت ومحدش سجلها ما بتبدأش باقة
same(settle(four),four);
const fifth=settle(put(four,"2027-01-02","18:00",yes));
same(fifth.billing,{mode:"package",size:4,start:"2026-12-27",auto:true,history:[{start:"2026-12-05",end:"2026-12-26",size:4}]});
same([info(fifth).used,info(fifth).left],[2,2]);
same(L.normalizeLesson(fifth).billing,fifth.billing);
// مجانية أو ما اتحسبتش: الباقة الجديدة لسه ما بدأتش
for(const a of [{...yes,free:true},no("me","skip"),no("excused","skip")])same(settle(put(four,"2027-01-02","18:00",a)).billing,four.billing);
// تراجع أو غيّر الإجابة: القديمة بترجع زي ما كانت
const back=settle(S.lessonWithSessionStatus(fifth,{lessonId:"solo",date:"2027-01-02",time:"18:00",kind:"base"},"automatic"));
same(back.billing,four.billing);
same(settle(put(fifth,"2027-01-02","18:00",no("me","skip"))).billing,four.billing);
// حصة في الباقة القديمة طلعت ملغية: القديمة بتتمد وبتاخد حصة 2 يناير، والجديدة تستنى اللي بعدها
const late=settle(put(fifth,"2026-12-26","18:00",no("me","skip")));
same([late.billing.start,late.billing.history,info(late).end,info(late).used],["2026-12-05",undefined,"2027-01-02",4]);
same(settle(put(late,"2026-12-26","18:00",yes)).billing,fifth.billing);
// الباقة اللي المعلم جددها بنفسه ما بتتشالش
const byHand={...four,billing:P.renewBilling(four,info(four),6,today)};
same(settle(S.lessonWithSessionStatus(byHand,{lessonId:"solo",date:"2027-01-02",time:"18:00",kind:"base"},"automatic")).billing.size,6);

// حساب الشهر: مكان الحصة وسعرها، ومين متأخر ومين هيدفع في الآخر
const env={today,occurrences:occ,ended:opts.ended},price=(id,lesson_id,on_date,amount,more)=>({id,kind:"price",per:"package",lesson_id,on_date,amount,currency:"EGP",...more});
const rows=[price("a","solo","2026-12-05",1200)],list=(l,r=rows)=>M.account(l,r,env).periods;
same([M.sessionPart(list(fifth),"2027-01-02","18:00"),M.sessionPart(list(fifth),"2026-12-19","18:00")].map(x=>[x.period.start,x.index,x.value]),[["2026-12-27",0,300],["2026-12-05",2,300]]);
assert.equal(M.sessionPart(list(put(fifth,"2027-01-02","18:00",no("me","skip"))),"2027-01-02","18:00"),null);
same(list(fifth).map(M.dueKind),["late","late"]);
let plan=M.planWhen(fifth,rows,env,{kind:"package",start:"2026-12-27",when:"end"});
same(plan,{insert:[{lesson_id:"solo",kind:"price",per:"package",on_date:"2026-12-27",amount:1200,currency:"EGP",detail:"end"}],update:[]});
const marked=rows.concat({id:"b",...plan.insert[0]});
same(list(fifth,marked).map(p=>[p.price,p.when,M.dueKind(p)]),[[1200,"","late"],[1200,"end","end"]]);
same(M.planWhen(fifth,marked,env,{kind:"package",start:"2026-12-27",when:"end"}),{insert:[],update:[]});
same(M.planWhen(fifth,marked,env,{kind:"package",start:"2026-12-27",when:"late"}),{insert:[],update:[{id:"b",detail:"late"}]});
// «بيدفع في الآخر» بتكمّل مع الباقات اللي بعدها
let eighth=fifth;for(const d of ["2027-01-09","2027-01-16"])eighth=settle(put(eighth,d,"18:00",yes));
eighth=settle(put(put(eighth,"2027-01-23","18:00",yes),"2027-01-30","18:00",yes));
same(M.account(eighth,marked,{...env,today:"2027-01-31",ended:()=>false}).periods.map(p=>[p.start,p.when]),[["2026-12-05",""],["2026-12-27","end"]]);
const ninth=P.settle(put(eighth,"2027-02-06","18:00",yes),"2027-02-06",opts);
same(M.account(ninth,marked,{...env,today:"2027-02-06",ended:()=>false}).periods.map(p=>[p.start,p.when,M.dueKind(p)]),[["2026-12-05","","late"],["2026-12-27","end","late"],["2027-01-24","end","end"]]);
// باقة جاية لسه ما بدأتش مش متأخرة
const soon=lesson({...solo,id:"soon",schedules:[{day:"الأحد",time:"12:00"}],billing:{mode:"package",size:4,start:"2027-01-17"}});
same(list(soon,[price("s","soon","2027-01-17",400)]).map(M.dueKind),["soon"]);
// شهري: المعلم لغى حصة أو الشهر كله، المبلغ ثابت. ولو الطالب هو اللي اعتذر عنهم كلهم مفيش حساب زي الأول
const fee=[{id:"f",kind:"price",per:"month",lesson_id:"m",on_date:"2026-12-01",amount:1000,currency:"EGP"}],dec=["2026-12-05","2026-12-12","2026-12-19","2026-12-26"];
const off=(n,why)=>dec.slice(0,n).reduce((l,d)=>put(l,d,"18:00",no(why,"skip")),monthly),total=l=>{const r=M.monthReport([l],fee,"2026-12",env);return [r.value.EGP,r.lessons[0]?.count]};
same([total(monthly),total(off(1,"me")),total(off(4,"me")),total(off(4,"excused"))],[[1000,4],[1000,3],[1000,0],[undefined,undefined]]);
same(M.account(off(4,"me"),fee,env).periods[0].left,1000);
console.log("lesson-answer ok");
