"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
require("../schedule-time.js");
const store=new Map();
const cloud={async rpc(name,row){
  assert.equal(name,"mawaeidi_save_lesson_recap");
  if(!store.has("mawaeidi_lesson_recaps"))store.set("mawaeidi_lesson_recaps",[]);
  store.get("mawaeidi_lesson_recaps").push(row);return {data:{status:"saved"},error:null};
},from(name){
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
 // Lesson notes: linked to the restored student, never doubled, and absent from older files.
 const note={lesson_id:"lesson",student_id:"old",source_slot:"2026-12-20 10:00",session_slot:"2026-12-20 10:00",topic:"المضارع",homework:"تمرين",next_step:""};
 const withNotes=ctx.inspectRelatedBackup({...related,recaps:[note]},{...counts,recaps:1},plan);
 assert.equal(checked.recaps.length,0);
 assert.equal((await ctx.mergeRelatedBackup(withNotes,ids,"new-owner",()=>{})).recaps,1);
 assert.equal(store.get("mawaeidi_lesson_recaps")[0].student_id,"new");
 assert.equal((await ctx.mergeRelatedBackup(withNotes,ids,"new-owner",()=>{})).recaps,0);
 assert.throws(()=>ctx.inspectRelatedBackup({...related,recaps:[{...note,source_slot:"bad"}]},{...counts,recaps:1},plan),/invalid_recap/);
 assert.throws(()=>ctx.inspectRelatedBackup(related,{...counts,recaps:1},plan),/invalid_related_count/);
 // Prices and payments: kept as they are, equal payments keep their number, a price already in the account wins.
 const price={lesson_id:"lesson",kind:"price",per:"package",on_date:"2026-12-20",amount:1200,currency:"EGP",title:"",detail:"",note:"",created_at:"2026-12-20T12:00:00Z"};
 const paid={lesson_id:"lesson",kind:"payment",per:"",on_date:"2026-12-27",amount:400,currency:"EGP",title:"رسول",detail:"",note:"",created_at:"2026-12-27T12:00:00Z"};
 const money=[price,paid,{...paid,created_at:"2026-12-27T13:00:00Z"}],withMoney=ctx.inspectRelatedBackup({...related,recaps:[],money},{...counts,recaps:0,money:3},plan);
 assert.equal(checked.money.length,0,"older files have no money");
 assert.equal((await ctx.mergeRelatedBackup(withMoney,ids,"new-owner",()=>{})).money,3);
 assert.equal((await ctx.mergeRelatedBackup(withMoney,ids,"new-owner",()=>{})).money,0,"restoring again adds nothing");
 const dearer=ctx.inspectRelatedBackup({...related,money:[{...price,amount:900}]},{...counts,money:1},plan);
 assert.equal((await ctx.mergeRelatedBackup(dearer,ids,"new-owner",()=>{})).money,0);
 assert.deepEqual(store.get("mawaeidi_money").map(r=>[r.user_id,r.kind,r.amount]),[["new-owner","price",1200],["new-owner","payment",400],["new-owner","payment",400]]);
 assert.equal((await ctx.createRelatedBackup("new-owner",[{id:"new"}])).counts.money,3);
 for(const bad of [{amount:-1},{amount:"400"},{currency:"جنيه"},{on_date:"2026-13-01"},{kind:"gift"},{lesson_id:"<b>"}])
  assert.throws(()=>ctx.inspectRelatedBackup({...related,money:[{...paid,...bad}]},{...counts,money:1},plan),/invalid_money/);
 assert.throws(()=>ctx.inspectRelatedBackup(related,{...counts,money:1},plan),/invalid_related_count/);
 ctx.currentUser.id="changed";
 await assert.rejects(merge(),/backup_account_changed/);
 console.log("Related backup validation, owner binding, remapping and repeat merge passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
