"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const js=fs.readFileSync(path.join(__dirname,"../students/student-registry.js"),"utf8");
const source=js.match(/async function refreshQuietly\(\)\{[\s\S]*?\n\}/)[0];

// نسخة صغيرة من سجل الطلاب، والرد من السيرفر بيستنى لحد ما الاختبار يطلقه
function registry(){
  return new Function(`
    let release;const wait=new Promise(done=>{release=done});
    const STUDENTS_TABLE="s",mode="cloud",summaryLoaded=true;
    let students=[{id:"a"}],trashedStudents=[],currentUser={id:"u"},cloudLoadSequence=1,renders=0;
    const cloud={from:()=>({select:()=>({order:()=>wait})})};
    const hydrateStudentPhotos=async rows=>rows,refreshCountryFilter=()=>{},renderAll=()=>{renders++};
    ${source}
    return {refreshQuietly,reply:r=>release(r),save:s=>students.unshift(s),switchUser:id=>{currentUser={id}},
      ids:()=>students.map(s=>s.id).join(),trash:()=>trashedStudents.map(s=>s.id).join(),renders:()=>renders};`)();
}
const rows=[{id:"b"},{id:"a"},{id:"x",deleted_at:"2026-12-01"}];
(async()=>{
  let r=registry(),run=r.refreshQuietly();r.reply({data:rows});
  assert.equal(await run,true);assert.equal(r.ids(),"b,a");assert.equal(r.trash(),"x");assert.equal(r.renders(),1);

  r=registry();run=r.refreshQuietly();r.save({id:"new"});r.reply({data:rows});
  assert.equal(await run,false,"طالب اتحفظ أثناء التحميل ما يختفيش");assert.equal(r.ids(),"new,a");

  r=registry();run=r.refreshQuietly();r.switchUser("other");r.reply({data:rows});
  assert.equal(await run,false);assert.equal(r.ids(),"a");

  r=registry();run=r.refreshQuietly();r.reply({error:new Error("offline")});
  assert.equal(await run,false);assert.equal(r.ids(),"a");
  console.log("quiet student refresh checks passed");
})().catch(error=>{console.error(error);process.exit(1)});
