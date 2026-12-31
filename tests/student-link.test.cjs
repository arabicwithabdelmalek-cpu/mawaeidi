const assert=require("node:assert/strict");
require("../schedule-time.js");
require("../lesson-model.js");
require("../v2/student-link.js");
const model=global.MawaeidiLessonModel,SL=global.MawaeidiStudentLink;
// studentIds: بتتحفظ لو موجودة بس، ومن غير تكرار أو قيم غلط
const L0={id:"a",name:"أحمد",schedules:[{day:"السبت",time:"10:00"}]};
assert.equal("studentIds" in model.normalizeLesson(L0),false);
assert.deepEqual(model.normalizeLesson({...L0,studentIds:["s1","s1","bad id",5,"s2"]}).studentIds,["s1","s2"]);
assert.deepEqual(model.normalizeLesson({...L0,studentIds:[]}).studentIds,[]);
const n=model.normalizeLesson({...L0,studentIds:["s1"]});assert.deepEqual(model.normalizeLesson(n),n);

const students=[
  {id:"s1",first_name:"أحمد",last_name:"علي"},
  {id:"s2",first_name:"سارة",last_name:""},
  {id:"s3",first_name:"محمد",last_name:"حسن"},
  {id:"s4",first_name:"محمد",last_name:"سمير"},
  {id:"s5",first_name:"Rasul",last_name:""},
  {id:"s6",first_name:"منى",study_group:"مجموعة تقي"}
];
const lessons=[
  {id:"l1",type:"teach",studentType:"individual",name:"درس أحمد"},
  {id:"l2",type:"teach",studentType:"group",name:"تقي",groupStudents:["سارة","محمد","كريم"]},
  {id:"l3",type:"teach",studentType:"individual",name:"رسول"},
  {id:"l4",type:"teach",studentType:"individual",name:"يوسف",lessonSource:"center",centerName:"معهد النور"},
  {id:"l5",type:"learn",name:"تجويد"},
  {id:"l6",type:"teach",studentType:"individual",name:"سارة",studentIds:["s2"]}
];
const creates=SL.plan(lessons,students);
assert.deepEqual(creates.map(c=>c.first_name),["كريم","يوسف"]);
assert.equal(creates[0].study_group,"تقي");assert.equal(creates[0].study_type,"مجموعة");
assert.equal(creates[1].institute,"معهد النور");
const after=students.concat([{id:"s7",first_name:"كريم"},{id:"s8",first_name:"يوسف"}]);
const r=SL.link(lessons,after);
assert.equal(r.changed,4);
const by=id=>r.lessons.find(L=>L.id===id);
assert.deepEqual(by("l1").studentIds,["s1"]);
assert.deepEqual(by("l2").studentIds,["s2","s7","s6"]); // محمد فيه اتنين، فبيستنى المراجعة
assert.deepEqual(by("l3").studentIds,["s5"]);
assert.deepEqual(by("l4").studentIds,["s8"]);
assert.equal("studentIds" in by("l5"),false);
assert.equal(by("l6"),lessons[5]);
// تاني مرة مفيش حاجة تتغير
assert.equal(SL.link(r.lessons,after).changed,0);
assert.equal(SL.plan(r.lessons,after).length,0);
const rev=SL.review(r.lessons,after);
assert.equal(rev.length,1);assert.equal(rev[0].name,"محمد");assert.deepEqual(rev[0].candidates.map(s=>s.id),["s3","s4"]);
// بعد ما يختار، المراجعة تختفي
const picked=r.lessons.map(L=>L.id==="l2"?{...L,studentIds:L.studentIds.concat("s4")}:L);
assert.equal(SL.review(picked,after).length,0);
assert.equal(SL.groupTitle(["أحمد علي","سارة"]),"مجموعة أحمد وسارة");
assert.equal(SL.groupTitle(["أحمد","سارة","كريم"]),"مجموعة أحمد، سارة وواحد كمان");
// «أحمد من باكو» مع وجود «أحمد»، و«درس النحو»: ما بيتعملوش طلاب، بيستنوا المراجعة
const more=[
  {id:"m1",type:"teach",studentType:"individual",name:"أحمد من باكو"},
  {id:"m2",type:"teach",studentType:"individual",name:"درس النحو"}
];
assert.deepEqual(SL.plan(more,students),[]);
const linkedMore=SL.link(more,students).lessons;
assert.deepEqual(linkedMore.map(L=>L.studentIds),[[],[]]);
const rv=SL.review(linkedMore,students);
assert.deepEqual(rv.map(x=>[x.lessonId,x.kind,x.candidates.map(s=>s.id).join()]),[["m1","maybe","s1"],["m2","none",""]]);
assert.equal(SL.review(linkedMore,students,["m2|النحو"]).length,1);
console.log("student-link ok");
