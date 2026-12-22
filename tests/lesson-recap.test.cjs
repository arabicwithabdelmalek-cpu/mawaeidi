"use strict";
const assert=require("node:assert/strict");
require("../schedule-time.js");
require("../lesson-model.js");
require("../session-state.js");
require("../lesson-recap.js");

const {datedOccurrencesForDate:occurrences,occurrenceIsInactive:inactive,lessonWithSessionStatus}=global.MawaeidiSessionState;
const {normalizeLesson}=global.MawaeidiLessonModel;
const date="2026-12-20",later="2026-12-23";
function lesson(id,sid,type="individual"){
  return normalizeLesson({id,name:"فاطمة",type:"teach",studentType:type,studentIds:sid?[sid]:[],
    schedules:[{day:"الأحد",time:"10:00"},{day:"الأحد",time:"14:00"},{day:"الأربعاء",time:"15:00"}]});
}
const first=lesson("first","s1"),same=lesson("second","s1"),other=lesson("other","s2");
const group=lesson("group","s1","group"),unlinked=lesson("unlinked"),another=lesson("another");
const list=[first,same,other,group,unlinked,another];
const at=(L,day=date,i=0)=>occurrences(day,[L])[i];
const fields={topic:" صفحة ٤٢ ",homework:" خمس جمل ",next_step:" راجع الحوار "};
let owner="a",calls=0,rows=[],reads=0,fail=false,delay=null;
const cloud={
  from(table){
    assert.equal(table,"mawaeidi_lesson_recaps");
    return {
      select(){return this},eq(){return this},or(){return this},
      lte(k,v){assert.equal(k,"source_slot");this.bound=v;return this},
      in(k,v){assert.equal(k,"source_slot");this.slots=v;return this},order(){return this},
      async fetchPage(page,size){
        reads++;
        if(delay)await delay;
        // Return even unrelated rows to test the second, in-memory boundary.
        return rows.filter(r=>(!this.bound||r.source_slot<=this.bound)&&(!this.slots||this.slots.includes(r.source_slot)))
          .sort((a,b)=>b.source_slot.localeCompare(a.source_slot)).slice((page-1)*size,page*size);
      }
    };
  },
  async rpc(method,p){
    assert.equal(method,"mawaeidi_save_lesson_recap");
    assert(!("user_id" in p));
    calls++;
    if(fail)return {error:"offline"};
    const i=rows.findIndex(r=>r.user_id===owner&&r.lesson_id===p.lesson_id&&r.source_slot===p.source_slot);
    const before=rows[i];
    if(p.id!==(before?.id||"")||p.revision!==(before?.revision||0))return {data:{status:"changed"}};
    if(p.remove){rows.splice(i,1);return {data:{status:"deleted"}}}
    rows[i<0?rows.length:i]={...p,id:p.id||"r"+calls,user_id:owner,revision:p.revision+1};
    return {data:{status:"saved"}};
  }
};
const api=global.MawaeidiRecaps.create({cloud,lessons:()=>list,account:()=>owner,
  occurrences,inactive,started:o=>o.date<later});
async function test(){
  const next=at(first,later),early=at(first),late=at(first,date,1);
  assert(!api.eligible({...early,lesson:{...first,type:"learn"}}));
  assert.equal(await api.write(next,null,fields),"stale");
  assert.equal(calls,0);
  const before=JSON.stringify(list);
  assert.equal(await api.write(early,null,fields),"saved");
  const original=(await api.load(early)).current;
  assert.equal(original.topic,"صفحة ٤٢");
  assert.equal(original.student_id,"s1");
  assert.equal((await api.load(late)).previous.row.id,original.id);
  assert.equal((await api.load(at(same,later))).previous.row.id,original.id);
  for(const L of [other,group,unlinked])assert.deepEqual(await api.load(at(L,later)),{current:null,previous:null});
  await api.write(at(unlinked),null,fields);
  assert.equal((await api.load(at(another,later))).previous,null);
  await api.write(at(group),null,fields);
  assert.equal((await api.load(at(group,later))).previous.row.student_id,"");
  assert.equal(await api.write(early,original,{...fields,homework:""}),"saved");
  assert.equal((await api.load(early)).current.homework,"");
  assert.equal(await api.write(early,original,fields),"changed");
  fail=true;
  await assert.rejects(api.write(late,null,fields),/save/);
  fail=false;
  assert.equal(await api.write(late,null,{...fields,topic:"بعد الظهر"}),"saved");
  assert.equal((await api.load(next)).previous.row.topic,"بعد الظهر");
  assert.equal(JSON.stringify(list),before,"writing a recap must not affect schedule, attendance or package");
  // Move the morning class after the afternoon lesson, keeping its identity.
  const ctx={kind:"base",date,time:"10:00"};
  list[0]=lessonWithSessionStatus(first,ctx,"rescheduled","2026-12-21","11:30","");
  assert.equal(await api.write(early,original,fields),"stale");
  const moved=at(list[0],"2026-12-21");
  const record=(await api.load(moved)).current;
  assert.equal(record.id,original.id);
  assert.equal((await api.load(at(list[0],later))).previous.occurrence.time,"11:30");
  assert.equal(await api.write(moved,record,fields),"saved");
  const latest=(await api.load(moved)).current;
  assert.equal(latest.source_slot,date+" 10:00");
  assert.equal(latest.session_slot,"2026-12-21 11:30");
  list[0]=lessonWithSessionStatus(list[0],{kind:"replacement",recordId:moved.recordId},"cancelled_unpaid","","","");
  assert(!api.eligible(at(list[0],"2026-12-21")));
  assert.equal((await api.load(at(list[0],later))).previous.row.topic,"بعد الظهر");
  const current=(await api.load(at(list[0],date,1))).current;
  assert.equal(await api.write(at(list[0],date,1),current,fields,true),"deleted");
  assert.equal((await api.load(at(list[0],later))).previous,null);
  const savedRows=rows;
  list[0]=first;
  rows=Array.from({length:50},(_,i)=>{
    const source_slot=global.MawaeidiScheduleTime.addDaysToDateKey(date,-7*i)+" 10:00";
    return {...original,id:"weekly"+i,source_slot,session_slot:source_slot};
  });
  let start=reads;
  assert.equal((await api.load(next)).previous.row.id,"weekly0");
  assert.equal(reads-start,1,"long histories should only need one page for the latest lesson");
  const sourceCtx=i=>({...ctx,date:rows[i].source_slot.slice(0,10)});
  for(let i=0;i<4;i++)list[0]=lessonWithSessionStatus(list[0],sourceCtx(i),"cancelled_unpaid","","","");
  start=reads;
  assert.equal((await api.load(at(list[0],later))).previous.row.id,"weekly4");
  assert.equal(reads-start,2,"seek past a cancelled page");
  list[0]=lessonWithSessionStatus(list[0],sourceCtx(49),"rescheduled","2026-12-22","11:30","");
  start=reads;
  assert.equal((await api.load(at(list[0],later))).previous.row.id,"weekly49");
  assert.equal(reads-start,3,"one targeted lookup for the moved lesson outside both pages");
  rows=savedRows;
  // Changing accounts must discard even reads already in flight.
  const count=reads;
  let resume;
  delay=new Promise(resolve=>{resume=resolve});
  const pending=Promise.all([api.load(at(group,later)),api.load(at(group,later))]);
  assert.equal(reads,count+1);
  owner="b";api.reset();resume();
  await assert.rejects(pending,/unavailable/);
  assert.deepEqual(await api.load(at(group,later)),{current:null,previous:null});
  console.log("Lesson recaps: private history, linked identities, moves, cancellations, stale edits, retries and account changes passed.");
}
test().catch(error=>{console.error(error);process.exitCode=1});
