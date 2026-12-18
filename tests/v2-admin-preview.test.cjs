"use strict";
// معاينة حساب تاني من لوحة الإدارة: نفس شاشات اليوم والجدول والطلاب ببيانات الحساب ده، والحفظ مقفول، والخروج بيرجّع كل حاجة.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../v2/host.js"),"utf8");
(async()=>{
  const pending=new Map(),made=[];
  const window={innerWidth:390,addEventListener(){}};
  const el=()=>{const o={style:{},remove(){o.removed=true},append(...k){o.kids=k},setAttribute(){},firstChild:null};made.push(o);return o};
  const myLessons=[{id:"mine",name:"حصتي",schedules:[{day:"السبت",time:"10:00"}]}];
  const context={window,console,URLSearchParams,setTimeout,clearTimeout,location:{pathname:"/",search:""},
    currentUser:{id:"admin"},cloudReady:true,render(){},setInterval(){},lessons:myLessons,
    normalizeLessons:list=>list.map(l=>Object.assign({duration:60,type:"teach"},l)),
    datedOccurrencesForDate:(date,list)=>list.map(lesson=>({lesson,date,time:"10:00"})),
    localStorage:{getItem:()=>"1",setItem(){},removeItem(){}},
    document:{body:{classList:{add(){},remove(){}},appendChild(){}},documentElement:{style:{}},
      createElement:()=>{const o=el();Object.defineProperty(o,"firstChild",{get(){return o.kids&&o.kids[0]}});return o}},
    cloud:{from:()=>({select:()=>({eq:(_,id)=>({maybeSingle:()=>new Promise(done=>pending.set(id,done))})})})}
  };
  vm.runInNewContext(source,context);
  const H=window.MawaeidiV2;
  H.notify();pending.get("admin")({data:{user_id:"admin"},error:null});await new Promise(d=>setImmediate(d));
  const frame=made.find(o=>o.id==="v2Frame");
  assert.ok(frame,"V2 mounted for the admin");
  let audited=0;
  H.adminPreview=async id=>{audited++;return {lessons:[{name:"ليلى",type:"teach",schedules:[{day:"الأحد",time:"17:00"}]}],students:[{name:"كريم",status:"paused",level:"مبتدئ",country:"مصر"}],clock:{base_zone:"Europe/Berlin",zones:["Europe/Berlin"]}}};
  H.adminUsage=()=>({ok:true,users:[{id:"sara",name:"سارة أحمد",email:"sara@example.com"}],sessions:[]});
  const ownCommit=H.commit,ownLessons=H.lessons;
  H.go("admin-member",{id:"sara"});
  assert.match(frame.src,/D-admin-member\.dc\.html/);
  await H.previewStart("sara","week");
  assert.equal(audited,1,"every preview goes through the audited server read");
  assert.match(frame.src,/D-week\.dc\.html/,"opens the real schedule screen");
  assert.equal(H.lessons()[0].name,"ليلى");assert.equal(H.occurrences("2026-12-20")[0].lesson.name,"ليلى");
  assert.equal(H.students()[0].first_name,"كريم");assert.equal(H.studentsReady(),true);
  assert.equal(H.userName(),"سارة أحمد");assert.equal(H.worldInfo().base,"Europe/Berlin");
  assert.equal(JSON.stringify(H.previewing()),JSON.stringify({id:"sara",name:"سارة أحمد"}));
  const bar=made.find(o=>o.id==="v2PreviewBar");
  assert.ok(bar&&!bar.removed);assert.match(bar.kids[0].textContent,/سارة أحمد/);assert.equal(frame.style.top,"48px");
  // كل الحفظ مقفول، والشاشات التانية مش بتتفتح
  assert.equal(await H.commit([]),false);assert.equal(await H.setStatus({},"completed"),false);
  assert.equal((await H.studentSave("x",{})).ok,false);assert.equal(context.lessons,myLessons);
  H.go("add");assert.match(frame.src,/D-week\.dc\.html/,"add stays closed in preview");
  H.go("students");assert.match(frame.src,/D-students\.dc\.html/);
  // رجوع: من الطلاب للجدول، وبعدها خروج من المعاينة لصفحة الحساب
  H.back();assert.match(frame.src,/D-week\.dc\.html/);assert.ok(H.previewing());
  H.back();assert.equal(H.previewing(),null);assert.match(frame.src,/D-admin-member\.dc\.html/);
  assert.equal(H.commit,ownCommit);assert.equal(H.lessons,ownLessons);assert.equal(H.lessons()[0].name,"حصتي");
  assert.ok(bar.removed);assert.equal(frame.style.top,"0");
  // زرار «خروج» من أي صفحة جوه المعاينة، وأي رابط للإدارة بيقفلها
  await H.previewStart("sara","home");assert.match(frame.src,/D-home\.dc\.html/);
  H.go("admin-m");assert.equal(H.previewing(),null);assert.equal(H.lessons()[0].name,"حصتي");
  await H.previewStart("sara","students");H.previewEnd();assert.equal(H.previewing(),null);assert.match(frame.src,/D-admin/);
  console.log("Admin read-only preview: real screens with the account's data, writes blocked, exit restores everything.");
})().catch(e=>{console.error(e);process.exitCode=1});
