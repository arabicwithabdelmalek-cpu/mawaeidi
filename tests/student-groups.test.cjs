// المجموعة في ملف الطالب هي نفسها اللي في الجدول وفي كشف الحضور.
const assert=require("node:assert/strict");
require("../v2/student-link.js");
const S=global.MawaeidiStudentLink;
const st=(id,first_name,last_name="",study_group="",x={})=>({id,first_name,last_name,study_group,status:"حالي",study_type:study_group?"مجموعة":"غير محدد",...x});
const group=(id,name,studentIds,groupStudents,x={})=>({id,type:"teach",studentType:"group",name,studentIds,groupStudents,schedules:[{day:"السبت",time:"19:30"}],...x});

// الاسم بأي شكل اتكتب
for(const n of ["مجموعة 11","المجموعة ١١","المجموعه 11","11","«11»","جروب 11"])assert.equal(S.groupId(n),"11",n);
assert.equal(S.groupId("مجموعة النحو"),S.groupId("النحو"));
assert.notEqual(S.groupId("مجموعة 11"),S.groupId("مجموعة 1"));
assert.equal(S.groupId("مجموعة"),"مجموعه");
// أكتر من مجموعة في الملف
assert.deepEqual(S.groupsIn("مجموعة 11؛ النحو؛ المجموعة ١١"),["مجموعة 11","النحو"]);
assert.deepEqual(S.groupsIn("مجموعة أحمد، سارة وواحد كمان"),["مجموعة أحمد، سارة وواحد كمان"]);
assert.deepEqual(S.groupsIn("مجموعة 11، النحو",id=>id==="11"),["مجموعة 11","النحو"]);
assert.deepEqual(S.groupsIn("غير محدد"),[]);assert.deepEqual(S.groupsIn(""),[]);
assert.equal(S.groupsText(["مجموعة 11","النحو"]),"مجموعة 11؛ النحو");
assert.equal(S.groupsText([]),"");
const long="م".repeat(100);assert.equal(S.groupsText([long,long+"ب"]),long,"never cuts a name in the middle");

const students=[st("s1","كريم","حسن","مجموعة 11"),st("s2","هالة"),st("s3","طارق","","مجموعة ١١"),st("s4","ليو","","النحو"),st("s5","إيما","","محادثة"),
  st("s6","نور","","مجموعة 11",{status:"سابق"}),st("s7","يوسف","","مجموعة 11؛ محادثة")];
const lessons=[group("g1","مجموعة 11",["s1","s2"],["كريم","هالة"]),group("g2","النحو",["s4"],["ليو"]),{id:"a",type:"teach",studentType:"individual",name:"هالة",studentIds:["s2"]}];
const list=S.groupList(lessons,students,"2027-01-02"),by=id=>list.find(g=>g.id===id);
assert.deepEqual(list.map(g=>g.name),["مجموعة 11","النحو","محادثة"]);
assert.deepEqual(by("11").ids,["s1","s2","s3","s7"],"from the lesson, then the files of students who still study");
assert.deepEqual(by("محادثه").lessons,[]);assert.deepEqual(by("محادثه").ids,["s5","s7"]);
assert.deepEqual(S.people(by("11"),students),[{name:"كريم",sid:"s1"},{name:"هالة",sid:"s2"},{name:"طارق",sid:"s3"},{name:"يوسف",sid:"s7"}]);

// الطالب الجديد بيدخل الكشف من ملفه، ولو اتشال بيطلع من غير ما غيره يتأثر
let out=S.setGroups(lessons,students,[{id:"s4",lessons:["g1","g2"]}]);
assert.deepEqual(out[0].studentIds,["s1","s2","s4"]);assert.deepEqual(out[0].groupStudents,["كريم","هالة","ليو"]);assert.equal(out[1],lessons[1]);assert.equal(out[2],lessons[2]);
assert.equal(S.setGroups(out,students,[{id:"s4",lessons:["g1","g2"]}]),out,"nothing to change");
out=S.setGroups(out,students,[{id:"s1",lessons:[]}]);
assert.deepEqual(out[0].studentIds,["s2","s4"]);assert.deepEqual(out[0].groupStudents,["هالة","ليو"]);
// اسمه في الكشف ورقمه مش مربوط: بيتربط من غير ما الاسم يتكرر
out=S.setGroups([group("g1","مجموعة 11",["s2"],["كريم","هالة"])],students,[{id:"s1",lessons:["g1"]}]);
assert.deepEqual(out[0].groupStudents,["كريم","هالة"]);assert.deepEqual(out[0].studentIds,["s2","s1"]);
// مربوط واسمه مش في الكشف
out=S.setGroups([group("g1","مجموعة 11",["s1","s2"],["هالة"])],students,[{id:"s1",lessons:["g1"]}]);
assert.deepEqual(out[0].groupStudents,["هالة","كريم حسن"]);
// كريم تاني مش في المجموعة: حفظ ملفه ما بيشيلش كريم اللي فيها
const twoK=students.concat(st("s8","كريم","علي"));
assert.equal(S.setGroups(lessons,twoK,[{id:"s8",lessons:[]}]),lessons);
// اتنين بنفس الاسم بالظبط في نفس المجموعة: بيطلع واحد بس
const same=[st("x1","أحمد"),st("x2","أحمد")],both=[group("g","مجموعة 5",["x1","x2"],["أحمد","أحمد"])];
out=S.setGroups(both,same,[{id:"x2",lessons:[]}]);assert.deepEqual(out[0].groupStudents,["أحمد"]);assert.deepEqual(out[0].studentIds,["x1"]);
// حصة المرة الواحدة اللي فاتت ما بتتلمسش ومش بتطلع كمجموعة
const once=group("o","مراجعة",["s1"],["كريم"],{schedules:[],singleSession:{date:"2026-12-20",time:"10:00"}});
assert.equal(S.groupList([once],[],"2027-01-02").length,0);
assert.equal(S.setGroups([once],students,[{id:"s1",lessons:[]}],"2027-01-02")[0],once);

// نفس المجموعة متقسمة على حصتين، ومجموعتين مختلفتين بنفس الاسم
const split=[group("t1","مجموعة 11",["s1","s2"],["كريم","هالة"]),group("t2","مجموعة 11",["s1","s2"],["كريم","هالة"]),group("t3","مجموعة 11",["s4"],["ليو"])];
const gs=S.groupList(split,students);
assert.deepEqual(gs.filter(g=>g.id==="11").map(g=>[g.key,g.lessons.map(L=>L.id)]),[["11",["t1","t2"]],["11~1",["t3"]]]);
let edited=split.map(L=>L.id==="t1"?{...L,studentIds:["s2","s5"],groupStudents:["هالة","إيما"]}:L);
out=S.spread(split,edited,"t1",students);
assert.deepEqual(out[1].studentIds,["s2","s5"]);assert.deepEqual(out[1].groupStudents,["هالة","إيما"]);assert.equal(out[2],split[2],"another group with the same name is left alone");
assert.equal(S.spread(split,split.map(L=>L.id==="t1"?{...L,duration:45}:L),"t1",students)[1],split[1]);

// الحصة اتحفظت: ملفات الطلاب بتقول نفس الكلام
edited=[{...lessons[0],studentIds:["s2","s4"],groupStudents:["هالة","ليو"]},...lessons.slice(1)];
const shown=S.groupList(lessons,students)[0].ids;
assert.deepEqual(S.fileChanges(lessons,edited,students,"g1").map(x=>x.id),["s1","s2","s4"],"a file nobody showed the teacher is left alone");
assert.deepEqual(S.fileChanges(lessons,edited,students,"g1",shown),[
  {id:"s1",study_group:"",study_type:"غير محدد"},{id:"s2",study_group:"مجموعة 11",study_type:"مجموعة"},{id:"s3",study_group:"",study_type:"غير محدد"},
  {id:"s4",study_group:"النحو؛ مجموعة 11"},{id:"s7",study_group:"محادثة"}],"who left keeps his other group, who stopped keeps his file");
assert.deepEqual(S.fileChanges(lessons,lessons.map(L=>L.id==="g1"?{...L,duration:30}:L),students,"g1"),[]);
// الاسم اتغيّر
const named=S.fileChanges(lessons,lessons.map(L=>L.id==="g1"?{...L,name:"مجموعة 12"}:L),[students[0],students[1]],"g1");
assert.deepEqual(named,[{id:"s1",study_group:"مجموعة 12"},{id:"s2",study_group:"مجموعة 12",study_type:"مجموعة"}]);
// مجموعة جديدة
assert.deepEqual(S.fileChanges([],[group("n","محادثة",["s2","s5"],["هالة","إيما"])],[students[1],students[4]],"n"),[{id:"s2",study_group:"محادثة",study_type:"مجموعة"}]);

// مين في ملفه المجموعة ومش في كشفها
assert.deepEqual(S.offRoll(lessons,students,[],"2027-01-02").map(x=>[x.lessonId,x.student.id]),[["g1","s3"],["g1","s7"]]);
assert.deepEqual(S.offRoll(lessons,students,["g1|#s3"],"2027-01-02").map(x=>x.student.id),["s7"]);
// حصة لسه ما اتربطتش: مجموعتين في الملف بيتعرفوا
const pending=S.link([{id:"p",type:"teach",studentType:"group",name:"محادثة",groupStudents:[]}],students).lessons[0];
assert.deepEqual(pending.studentIds,["s5","s7"]);
// مجموعات طالب واحد: اللي هو فيها وبعدها اللي في ملفه، والواقف بنفس مربع المجموعة
const list2=S.groupList(lessons,students);
const keys=id=>S.teamsOf(students.find(s=>s.id===id),list2).map(g=>g.key);
assert.deepEqual(keys("s4"),["النحو"]);assert.ok(keys("s6").length<=1);
assert.deepEqual(S.teamsOf(st("z1","واقف","","مجموعة ١١؛ جديدة",{status:"متوقف مؤقتًا"}),list2).map(g=>[g.key,g.lessons.length]),[["11",1],["جديده",0]]);
// «النحو» في الملف وهو في كشف «النحو المستوى الأول»: مجموعة واحدة. واللي مش في الكشف ملفه بيفضل بيقول مجموعته
const longer=[group("n1","مجموعة النحو المستوى الأول",["a1"],["علي"])],pair=[st("a1","علي","","النحو"),st("a2","عمر","","النحو")],near=S.groupList(longer,pair);
assert.deepEqual(near.map(g=>[g.name,g.ids]),[["مجموعة النحو المستوى الأول",["a1"]],["النحو",["a2"]]]);
assert.deepEqual(S.teamsOf(pair[0],near).map(g=>g.name),["مجموعة النحو المستوى الأول"]);

// host.js: أكتر من طالب بيدخلوا أو بيخرجوا مرة واحدة، والمستوردين بيدخلوا كشف مجموعتهم
const fs=require("node:fs"),code=fs.readFileSync(require.resolve("../v2/host.js"),"utf8");
const cut=(a,b)=>{const i=code.indexOf(a),j=code.indexOf(b,i);assert.ok(i>0&&j>i,a);return code.slice(i,j)};
const api=new Function("env",`with(env){${cut("  const groups=()=>SL()","  // حصة المجموعة اتحفظت")}${cut("  async function studentCommitImport(","\n  }\n")+"\n  }"}\nreturn {groups,groupMember,studentGroups,studentCommitImport}}`);
(async()=>{
  const env={VIEWING:null,lessons:[group("g1","مجموعة 11",["p1"],["كريم"]),group("g2","النحو",["p2"],["هالة"])],files:[st("p1","كريم","","مجموعة 11"),st("p2","هالة","","النحو؛ مجموعة 11"),st("p3","يوسف","","مجموعة ١١")],
    writes:0,saved:[],SL:()=>S,studentsList:()=>env.files,isGroupLesson:L=>L.studentType==="group",currentDateKey:()=>"2027-01-02",notify(){},
    write:async put=>{env.writes++;env.lessons=put(env.lessons);return true},
    saveFile:async(id,draft)=>{env.saved.push(id);env.files=env.files.map(s=>s.id===id?{...s,...draft}:s);return {ok:true}},
    registry:()=>({commitImport:async()=>{env.files=env.files.concat(st("p4","سلمى","","النحو"),st("p5","راشد","","النحو",{status:"سابق"}),st("p6","نور","","محادثة"));return {ok:true,count:3}}})};
  const h=api(env);
  assert.equal(await h.groupMember(["p2","p3"],"11",true),true);
  assert.equal(env.writes,1,"one save for everyone");assert.deepEqual(env.lessons[0].groupStudents,["كريم","هالة","يوسف"]);assert.deepEqual(env.lessons[1].studentIds,["p2"],"the other group keeps its student");
  assert.deepEqual(env.saved,[],"their files already say so");
  assert.equal(await h.groupMember(["p2","p3"],"11",false),true);
  assert.deepEqual(env.lessons[0].studentIds,["p1"]);assert.deepEqual(env.files.slice(1).map(s=>[s.study_group,s.study_type||""]),[["النحو","مجموعة"],["","غير محدد"]]);
  assert.equal((await h.studentCommitImport()).ok,true);
  assert.deepEqual(env.lessons[1].groupStudents,["هالة","سلمى"],"only who studies now joins");assert.deepEqual(env.lessons[0].studentIds,["p1"]);
  assert.equal(await h.groupMember("nobody","11",true),false);
  console.log("student groups: OK");
})().catch(error=>{console.error(error);process.exit(1)});
