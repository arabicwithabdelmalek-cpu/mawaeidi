"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
require("../schedule-time.js");
const store=new Map();
const cloud={from(name){
  if(!store.has(name))store.set(name,[]);
  const table=store.get(name);
  return {select(){return this},eq(){return this},order(){return {data:table}},insert(r){table.push(r);return {error:null}}};
}};
const ctx={currentUser:{id:"new-owner"},cloudReady:true,cloud,attendanceWorkspace:{reset(){}},eventsWorkspace:{refresh(){}},TextEncoder,validDateKey:global.MawaeidiScheduleTime.validDateKey};
vm.runInNewContext(fs.readFileSync(require.resolve("../app/07-backup.js"),"utf8"),ctx);
const linked=ctx.linkedBackupLesson({studentIds:["old"]},new Map([["old","new"]]));
assert.equal(linked.studentIds[0],"new");
const related={version:1,groups:[{lesson_id:"lesson",name:"class",active_since:"2026-12-20"}],
  sessions:[{lesson_id:"lesson",source_date:"2026-12-20",source_time:"10:00",session_date:"2026-12-20",session_time:"10:00",
    students:[{name:"ريم",student_id:"old",status:"present"}],revision:1}],
  followups:[{student_id:"old",kind:"note",body:"abc",created_at:"2026-12-20T12:00:00Z"}],
  events:[{id:"ignore",user_id:"old-owner",title:"test",starts_at:"2026-12-20T10:00:00Z",reminder_leads:[15]}]};
const counts={groups:1,sessions:1,followups:1,events:1};
const plan={items:[{student:{id:"old"}}]};
const checked=ctx.inspectRelatedBackup(related,counts,plan);
assert.throws(()=>ctx.inspectRelatedBackup(related,{...counts,sessions:2},plan),/invalid_related_count/);
assert.throws(()=>ctx.inspectRelatedBackup(related,counts,{items:[]}),/invalid_followup/);
(async()=>{
 const ids=new Map([["old","new"]]);
 const merge=()=>ctx.mergeRelatedBackup(checked,ids,"new-owner",()=>{});
 assert.equal((await merge()).sessions,1);
 store.get("mawaeidi_attendance_sessions")[0].source_time="10:00:00";
 assert.equal(Object.values(await merge()).reduce((x,y)=>x+y),0);
 assert.equal(store.get("mawaeidi_attendance_sessions")[0].students[0].student_id,"new");
 assert.equal(store.get("mawaeidi_student_followups")[0].student_id,"new");
 assert.equal(store.get("mawaeidi_events")[0].user_id,"new-owner");
 assert.equal(store.get("mawaeidi_events")[0].id,undefined);
 const exported=await ctx.createRelatedBackup("new-owner",[{id:"new"}]);
 assert.equal(exported.counts.followups,1);
 ctx.currentUser.id="changed";
 await assert.rejects(merge(),/backup_account_changed/);
 console.log("Related backup validation, owner binding, remapping and repeat merge passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
