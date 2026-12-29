"use strict";
// الجدول على الكمبيوتر: «+ إضافة» ظاهرة في الخانات الفاضية، وبتبدأ بعد الحصة الممتدة
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");
const S=global.MawaeidiSessionState,window={addEventListener(){}};
const box=vm.createContext({window,console,setTimeout,clearTimeout,URL,document:{addEventListener(){},querySelector(){return null}},localStorage:{getItem:()=>null,setItem(){}}});
vm.runInContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),box);
const add=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10),today="2026-12-16";
const L=(date,time,duration=60,status="default")=>({date,time,kind:"base",record:{status},lesson:{id:date+time,name:"س",type:"teach",studentType:"individual",duration,sessionRecords:[]}});
const list=[L("2026-12-17","08:30"),L("2026-12-17","11:00",120),L("2026-12-18","09:00"),L("2026-12-18","12:00"),L("2026-12-19","08:30",60,"cancelled_unpaid")];
let went;
const H={ready:()=>true,user:()=>({id:"a"}),params:()=>({}),today:()=>today,nowTime:()=>"10:00",addDays:add,studentTime:()=>null,occurrences:k=>list.filter(o=>o.date===k),
  lessons:()=>list.map(o=>o.lesson),eventsList:()=>[],rawStatus:S.occurrenceRawStatus,inactive:S.occurrenceIsInactive,ended:o=>o.date<today,status:()=>"upcoming",go:(s,p)=>went=p};
const v=window.V2A["desk-week"]({state:{},setState(){}},{},H);
const hour=h=>v.rows.find(r=>r.isHour&&r.label===h).cells;
const nine=hour("9:00 ص"),noon=hour("12:00 م");
assert.equal(nine[3].empty,true);nine[3].add();assert.equal(went.d,"2026-12-17");assert.equal(went.t,"09:30","starts after the running lesson");
assert.match(nine[3].addAria,/9:30/);
assert.equal(noon[3].empty,false,"a fully taken hour offers nothing");
nine[5].add();assert.equal(went.t,"09:00","a cancelled lesson frees its time");
assert.equal(nine[4].empty,false);assert.equal(nine[0].late,"true");assert.equal(nine[6].late,"false");
const html=fs.readFileSync(require.resolve("../v2/D-desk-week.dc.html"),"utf8");
assert.ok(!html.includes(".addcell{opacity:0"),"visible without hovering");
console.log("Week table: visible add in empty cells passed.");
