"use strict";
// الجدول بشكل أوضة المدرس: كل حصة بتظهر مرة واحدة في فترتها، وكل الأزرار بتفتح الحاجة الصح
const assert=require("node:assert/strict"),test=require("node:test"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=f=>fs.readFileSync(path.join(__dirname,"../v2",f),"utf8");
const today="2026-12-10",window={},went=[];
const box={window,console,URL,setTimeout(){},clearTimeout(){},requestAnimationFrame(){}};
vm.runInNewContext(read("screens.js"),box);vm.runInNewContext(read("week-room.js"),box);
const L=(id,o={})=>({id,name:id,type:"teach",studentType:"individual",duration:60,...o});
const center=n=>({lessonSource:"center",centerName:n});
const plan={"2026-12-07":[["00:30",L("ليلى")]],[today]:[["09:00",L("سارة")],["11:59",L("آدم",center("الضاد"))],["12:00",L("عمر")],["17:59",L("هنا",center("النور"))],["18:00",L("مريم",{attendance:"off"})],["23:30",L("نحو",{type:"learn"})]]};
const raws={"آدم":"cancelled_unpaid"};
const H={ready:()=>true,today:()=>today,nowTime:()=>"11:00",lessons:()=>Object.values(plan).flat().map(x=>x[1]),studentTime:()=>null,
  addDays:(d,n)=>new Date(Date.parse(d)+864e5*n).toISOString().slice(0,10),occurrences:d=>(plan[d]||[]).map(([time,lesson])=>({lesson,date:d,time,kind:"base"})),
  eventsList:()=>[],rawStatus:o=>raws[o.lesson.id]||"default",inactive:o=>!!raws[o.lesson.id],ended:o=>o.date<today||o.time<"10:00",
  status:o=>o.time<"10:00"?"completed":"upcoming",go:(n,p)=>went.push([n,p])};
const comp=(state={})=>({state,setState(p){Object.assign(this.state,p)}}),view=(k,c)=>window.V2A[k](c,{},H);
const same=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b);

test("every lesson shows once, in its own part of the day",()=>{
  const v=view("desk-week",comp());
  same(v.roomParts.map(p=>p.rows.map(r=>r.name)),[["سارة","آدم"],["عمر","هنا"],["مريم","نحو"]]);
  assert.equal(v.roomWeek.flatMap(w=>w.cells).flatMap(c=>c.rows).length,7);
  assert.equal(v.roomDays[3].count,"5","cancelled lessons are not counted");
  assert.equal(v.compact,true);assert.equal(v.roomDate,"10 ديسمبر · النهارده");
});
test("status: record, next, cancelled, attendance off and learning lessons",()=>{
  const rows=Object.fromEntries(view("desk-week",comp()).roomParts.flatMap(p=>p.rows).map(r=>[r.name,r]));
  assert.ok(rows["سارة"].ask&&rows["سارة"].act==="سجّل"&&/ wait/.test(rows["سارة"].cls));
  assert.ok(/ off/.test(rows["آدم"].cls)&&!rows["آدم"].ask&&rows["آدم"].said);
  assert.ok(/ next/.test(rows["عمر"].cls)&&rows["عمر"].act==="الحضور");
  assert.ok(!rows["مريم"].ask&&!rows["نحو"].ask);
});
test("buttons open the chosen day, the lesson and the add form for that day",()=>{
  for(const name of ["week","desk-week"]){
    const c=comp();let v=view(name,c);went.length=0;
    v.roomDays[3].add();v.roomParts[1].rows[0].open();v.roomWeek[2].cells[6].add();
    same(went.map(x=>[x[0],x[1].d,x[1].t||""]),[["add",today,""],["status",today,"12:00"],["add","2026-12-13","19:00"]]);
    v.roomDays[6].pick();v=view(name,c);
    assert.equal(v.roomDays[6].open,true);assert.equal(v.roomDays[6].sky,"rest");assert.equal(v.roomRest,true);
    v.roomHours();assert.equal(c.state.mode,"full");
  }
});
test("pictures are light, and motion stops for reduced motion",()=>{
  for(const s of ["day","dusk","night","rest"])assert.ok(fs.statSync(path.join(__dirname,"../v2/assets/room/week-"+s+".webp")).size<25000,s);
  assert.match(read("week-room.css"),/prefers-reduced-motion:reduce\)\{\.dw \*\{animation:none!important\}/);
});
