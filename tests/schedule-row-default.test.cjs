"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const app=fs.readFileSync(path.join(__dirname,"../app-main.js"),"utf8");
function extract(name){
  const start=app.indexOf(`function ${name}(`);assert.ok(start>=0,name);
  return app.slice(start,app.indexOf("\n}",start)+2);
}
const days=["الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت","الأحد"];
const nextScheduleDay=new Function("days",`${extract("nextScheduleDay")}\nreturn nextScheduleDay;`)(days);
const scheduleRowsInLogicalOrder=new Function("document",`${extract("scheduleRowsInLogicalOrder")}\nreturn scheduleRowsInLogicalOrder;`)({getElementById(){throw Error("explicit box expected");}});
assert.equal(nextScheduleDay("الاثنين"),"الثلاثاء");
assert.equal(nextScheduleDay("الأربعاء"),"الخميس");
assert.equal(nextScheduleDay("الأحد"),"الاثنين");
assert.equal(nextScheduleDay(undefined),"الاثنين");

const row=(day,order)=>({dataset:{scheduleOrder:String(order)},querySelector(selector){assert.equal(selector,".schedule-day");return {value:day}}});
function addedRow(visualRows){
  let received=null;
  const box={
    querySelectorAll(selector){assert.equal(selector,".row");return visualRows},
    insertAdjacentHTML(position,html){assert.equal(position,"beforeend");received=html}
  };
  const document={getElementById(id){assert.equal(id,"scheduleRows");return box}};
  const scheduleRowHTML=(day,time,order)=>({day,time,order});
  new Function("document","nextScheduleDay","scheduleRowsInLogicalOrder","scheduleRowHTML",`${extract("addScheduleRow")}\naddScheduleRow();`)(document,nextScheduleDay,scheduleRowsInLogicalOrder,scheduleRowHTML);
  return received;
}
assert.deepEqual(addedRow([row("الاثنين",0)]),{day:"الثلاثاء",time:"18:00",order:1});
assert.deepEqual(addedRow([row("الأربعاء",0)]),{day:"الخميس",time:"18:00",order:1});
// The custom day-order add-on moves Friday above Monday–Thursday visually.
// The next click must still follow the last logically added Friday with Saturday.
const visuallySorted=[row("الجمعة",4),row("الاثنين",0),row("الثلاثاء",1),row("الأربعاء",2),row("الخميس",3)];
assert.deepEqual(scheduleRowsInLogicalOrder({querySelectorAll:()=>visuallySorted}).map(item=>item.querySelector(".schedule-day").value),days.slice(0,5));
assert.deepEqual(addedRow(visuallySorted),{day:"السبت",time:"18:00",order:5});
assert.deepEqual(addedRow([]),{day:"الاثنين",time:"18:00",order:0});
console.log("New schedule rows follow logical insertion order even when custom day ordering rearranges them visually.");
