"use strict";
// الساعة المقترحة في إضافة حصة، وتقرير الطالب الفردي، وصفحة الحضور لمدرّس من غير مجموعات.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");require("../attendance-model.js");
const window={},context={window,console,setTimeout,clearTimeout,Intl,Date};
for(const f of ["screens","att"])vm.runInNewContext(fs.readFileSync(require.resolve("../v2/"+f+".js"),"utf8"),context);
const A=window.V2A,tick=()=>new Promise(done=>setImmediate(done));
const component=(state={})=>({state,setState(patch){this.state=Object.assign({},this.state,patch)}});
const DAYS=["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
const today="2026-12-17",now="14:05",min=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
const dayName=d=>DAYS[new Date(d+"T12:00Z").getUTCDay()];
const lesson=(id,name,schedules,x={})=>({id,name,type:"teach",studentType:"individual",duration:60,schedules,sessionRecords:[],...x});
// الخميس 17 ديسمبر: سارة 3:00 م، ومنى 4:30 م
let lessons=[lesson("a","سارة",[{day:"الخميس",time:"15:00"}]),lesson("b","منى",[{day:"الخميس",time:"16:30"}])];
const marks={"2026-12-10":{status:"completed"},"2026-12-03":{status:"cancelled_counted",note:"سافرت"},"2026-11-26":{status:"cancelled_unpaid"}};
const H={
  ready:()=>true,today:()=>today,nowTime:()=>now,dayName,addDays:(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10),
  params:()=>H.p||{},attState:{},attModel:()=>globalThis.MawaeidiAttendanceModel,go:(...a)=>{H.went=a},lessons:()=>lessons,
  occurrences:date=>lessons.flatMap(L=>L.schedules.filter(s=>s.day===dayName(date)&&(!s.from||s.from<=date)).map(s=>({lesson:L,date,time:s.time,kind:"base",record:L.id==="a"?marks[date]:undefined}))),
  rawStatus:o=>o.record?.status||"default",ended:o=>o.date<today||o.date===today&&min(o.time)+60<=min(now),inactive:()=>false,status:()=>"upcoming",
  autoDone:o=>!o.record&&o.date<"2026-12-15",awaiting:()=>false,
  buildLesson:raw=>raw,lessonConflicts:c=>lessons.filter(L=>L.schedules.some(s=>c.schedules.some(x=>x.day===s.day&&Math.abs(min(x.time)-min(s.time))<60))),
  attendanceGroup:async()=>({state:"missing"}),attendanceGroups:async()=>[],downloadFile:(text)=>{H.file=text;return true}
};
(async()=>{
  // التقرير: من غير مجموعات بيفتح على الطالب، والزرار شغال
  const x=component();A["att-export"](x,{},H);await tick();let e=A["att-export"](x,{},H);
  assert.equal(e.isStudent,true);assert.equal(e.showGroup,false);assert.equal(e.runOff,"false");
  assert.deepEqual([...e.people].map(p=>p.l),["سارة","منى"]);
  assert.match(e.preview,/تقرير سارة .*: حصتين، غاب مرة واحدة، و\d+ حصص من غير تسجيل حضور/);
  e.opts[2].flip();e=A["att-export"](x,{},H);e.formats[2].pick();A["att-export"](x,{},H).run();
  assert.match(H.file,/حضر 1 من 2/);assert.match(H.file,/غائب من غير عذر,سافرت/);assert.match(H.file,/اتحسبت لوحدها/);assert.match(H.file,/اتلغت/);
  A["att-export"](x,{},H).kinds[0].pick();e=A["att-export"](x,{},H);
  assert.equal(e.runOff,"true");assert.match(e.preview,/طالب واحد/);

  // الحضور: الحصص الجاية بدل كلام المجموعات
  for(const name of ["att-groups","desk-att-groups"]){
    const c=component();A[name](c,{},H);await tick();let v=A[name](c,{},H);
    // عنده حصص عدّت: كل طالب وأرقامه بدل الحصص الجاية
    assert.equal(v.hasTabNote,false);assert.equal(v.showSoon,false);assert.deepEqual([...v.soloRows].map(x=>x.name),["سارة","منى"]);
    const keep=lessons;lessons=keep.map(L=>({...L,schedules:L.schedules.map(s=>({...s,from:today}))}));v=A[name](c,{},H);
    assert.equal(v.showSoon,true);assert.equal(v.soon.length,3);assert.match(v.soon[0].when,/^النهارده · 3:00/);
    lessons=[];v=A[name](c,{},H);lessons=keep;
    assert.equal(v.noSoon,true);assert.equal(v.soonTitle,"لسه مفيش حصص");v.addLesson();assert.equal(H.went[0],"add");
  }
  console.log("v2 six fixes: ok");
})().catch(error=>{console.error(error);process.exit(1)});
