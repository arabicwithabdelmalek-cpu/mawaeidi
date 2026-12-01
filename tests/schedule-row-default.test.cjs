"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const app=fs.readFileSync(path.join(__dirname,"../app-main.js"),"utf8");
function extract(name){
  const start=app.indexOf(`function ${name}(`);assert.ok(start>=0,name);
  return app.slice(start,app.indexOf("\n}",start)+2);
}
const days=["الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت","الأحد"];
const nextScheduleDay=new Function("days",`${extract("nextScheduleDay")}\nreturn nextScheduleDay;`)(days);
assert.equal(nextScheduleDay("الاثنين"),"الثلاثاء");
assert.equal(nextScheduleDay("الأربعاء"),"الخميس");
assert.equal(nextScheduleDay("الأحد"),"الاثنين");
assert.equal(nextScheduleDay(undefined),"الاثنين");

function addedDay(existingDays){
  let receivedDay=null;
  const selects=existingDays.map(value=>({value}));
  const box={
    querySelectorAll(selector){assert.equal(selector,".schedule-day");return selects},
    insertAdjacentHTML(position,html){assert.equal(position,"beforeend");receivedDay=html}
  };
  const document={getElementById(id){assert.equal(id,"scheduleRows");return box}};
  const scheduleRowHTML=day=>day;
  new Function("document","nextScheduleDay","scheduleRowHTML",`${extract("addScheduleRow")}\naddScheduleRow();`)(document,nextScheduleDay,scheduleRowHTML);
  return receivedDay;
}
assert.equal(addedDay(["الاثنين"]),"الثلاثاء");
assert.equal(addedDay(["الأربعاء"]),"الخميس");
assert.equal(addedDay(["الاثنين","الثلاثاء"]),"الأربعاء");
assert.equal(addedDay([]),"الاثنين");
console.log("New lesson schedule rows start on the day after the last selected day.");
