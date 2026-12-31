"use strict";
// صورة الطالب في شاشة إضافة الحصة بتيجي من ملفه، والاسم الجديد بس هو اللي بيختار له صورة وتتحفظ في ملفه.
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
require("../schedule-time.js");require("../lesson-model.js");
const M=global.MawaeidiLessonModel;
const store=new Map([["mawaeidi.v2.avatar.s2","avatar-7"]]);
const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const window={};window.parent=window;
const ctx={window,console,setTimeout,clearTimeout,localStorage,Intl,Date,Math,JSON,Promise,queueMicrotask};
for(const file of ["student-link","screens"])vm.runInNewContext(fs.readFileSync(require.resolve("../v2/"+file+".js"),"utf8"),ctx);
const students=[
  {id:"s1",first_name:"أكبر",status:"حالي",photo_url:"https://photos.example/a.webp"},
  {id:"s2",first_name:"محمد",last_name:"عبد العظيم",status:"حالي"},
  {id:"s4",first_name:"يوسف",last_name:"حسن",status:"حالي"},{id:"s5",first_name:"يوسف",last_name:"علي",status:"حالي"}];
const sent=[],opened=[];
const H={addDays:(k,n)=>{const d=new Date(k+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)},ready:()=>true,params:()=>({}),nowTime:()=>"08:00",today:()=>"2026-12-20",dayName:()=>"الأحد",lessons:()=>[],students:()=>students,
  go:(...a)=>opened.push(a),savedAndClose(){},firstUpcoming:()=>"2026-12-20",lessonConflicts:()=>[],fmt:t=>t,alertLeads:()=>[],
  buildLesson:raw=>M.normalizeLesson({...raw,id:"n"}),normalizeLesson:M.normalizeLesson,
  studentsFor:async list=>{sent.push(list);return list.map((x,i)=>x.id||"new"+i)},addLesson:async raw=>({...raw,id:"L1"})};
const component=state=>({state,setState(p){Object.assign(this.state,p)}});
const member=(name,sid="",pic="")=>({name,sid,pic});
(async()=>{
  const c=component({a_kind:"group",a_mi:0,a_members:[member("أكبر","s1"),member("محمد عبد العظيم"),member("سلمى","","avatar-3"),member("يوسف"),member("")]});
  let v=window.V2A.add(c,{},H);
  assert.equal(v.members[0].src,"https://photos.example/a.webp");
  assert.equal(v.members[1].av,"avatar-7","الاسم المكتوب اللي ليه ملف بياخد صورة ملفه");
  assert.equal(v.members[1].tag,"من طلابك");assert.equal(v.members[2].tag,"جديد");
  assert.equal(v.hasFile,true);assert.equal(v.showAvatars,false,"مفيش اختيار صورة لطالب ليه ملف");
  v.openFile();assert.equal(opened[0][0],"student-form");assert.equal(opened[0][1].id,"s1");assert.equal(opened[0][1].keepDraft,true);
  c.state.a_mi=2;v=window.V2A.add(c,{},H);assert.equal(v.hasFile,false);assert.equal(v.showAvatars,true);
  c.state.a_mi=3;v=window.V2A.add(c,{},H);assert.equal(v.hasMany,true);assert.equal(v.showAvatars,false);
  c.state.a_mi=4;v=window.V2A.add(c,{},H);assert.equal(v.showAvatars,false,"الخانة الفاضية من غير اختيار صورة");

  const solo=component({a_q:"هدى",a_av:"avatar-8"});
  v=window.V2A.add(solo,{},H);assert.equal(v.showAvatars,true);v.save();
  await new Promise(done=>setTimeout(done,20));
  assert.equal(JSON.stringify(sent[0]),JSON.stringify([{name:"هدى",pic:"avatar-8"}]));
  assert.equal(store.has("mawaeidi.v2.avatar.L1"),false,"الصورة في ملف الطالب، مش نسخة تانية على الحصة");
  console.log("Add-lesson student file photo checks passed.");
})().catch(error=>{console.error(error);process.exit(1)});
