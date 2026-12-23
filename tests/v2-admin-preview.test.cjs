"use strict";
// «ادخل حسابه»: من لوحة الإدارة بنسجّل الفتحة على السيرفر، وبعدها نفتح الموقع كله بحساب الشخص ده في نفس التبويب (index.html?view=<id>).
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../v2/host.js"),"utf8");
(async()=>{
  const pending=new Map(),made=[];
  const window={innerWidth:390,addEventListener(){}};
  const el=()=>{const o={style:{},remove(){o.removed=true},append(...k){o.kids=k},setAttribute(){},firstChild:null};made.push(o);return o};
  const location={pathname:"/",search:"",href:"/index.html"};
  const context={window,console,URLSearchParams,setTimeout,clearTimeout,location,history:{replaceState(){}},
    currentUser:{id:"admin"},cloudReady:true,render(){},setInterval(){},lessons:[],
    normalizeLessons:list=>list,datedOccurrencesForDate:()=>[],
    localStorage:{getItem:()=>"1",setItem(){},removeItem(){}},
    document:{body:{classList:{add(){},remove(){}},appendChild(){}},documentElement:{style:{}},head:{appendChild(){}},
      addEventListener(){},createElement:()=>el()},
    cloud:{from:()=>({select:()=>({eq:(_,id)=>({maybeSingle:()=>new Promise(done=>pending.set(id,done))})})})}
  };
  vm.runInNewContext(source,context);
  const H=window.MawaeidiV2;
  H.notify();pending.get("admin")({data:{user_id:"admin"},error:null});await new Promise(d=>setImmediate(d));
  assert.ok(made.find(o=>o.id==="v2Frame"),"V2 mounted for the admin");
  const calls=[];
  H.adminPreview=async id=>{calls.push(id);return {readonly:true,user:{id,name:"سارة أحمد"}}};
  await H.previewStart("sara-123456");
  assert.deepEqual(calls,["sara-123456"],"every opening goes through the audited server read first");
  assert.equal(location.href,"./index.html?view=sara-123456&v2=1","the whole site opens with that account in the same tab");
  H.adminPreview=async()=>{throw new Error("other_admin_protected")};
  location.href="/index.html";
  await assert.rejects(H.previewStart("boss2-123456"),/other_admin_protected/);
  assert.equal(location.href,"/index.html","a refused opening stays on the admin page");
  // جوّه الحساب نفسه (pb-compat في وضع القراية): مفيش فتح لحساب تاني من هنا
  const viewCtx=Object.assign({},context,{window:{innerWidth:390,addEventListener(){},MawaeidiBackend:{view:{id:"sara-123456"}}},location:{pathname:"/",search:"?view=sara-123456",href:""}});
  vm.runInNewContext(source,viewCtx);
  const V=viewCtx.window.MawaeidiV2;
  assert.equal((await V.saveName("x")).ok,false,"writes are refused inside the view");
  assert.equal(await V.commit([]),false);
  await assert.rejects(V.previewStart("x-123456"),/admin_only/);
  assert.equal(JSON.stringify(V.previewing()),JSON.stringify({id:"sara-123456"}));
  console.log("Enter account: audited first, opens the whole site read-only, writes refused inside.");
})().catch(e=>{console.error(e);process.exitCode=1});
