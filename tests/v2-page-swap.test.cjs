"use strict";
// التنقل: الصفحة القديمة تفضل ظاهرة لحد ما الجديدة تقول إنها جاهزة، فما يظهرش فراغ ولا نص صفحة.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../v2/host.js"),"utf8");
(async()=>{
  const frames=[];let role;
  const element=()=>{const e={style:{},contentWindow:{focus(){}},remove(){e.removed=true}};frames.push(e);return e};
  const window={innerWidth:1440,addEventListener(){}};
  vm.runInNewContext(source,{window,console,URLSearchParams,setTimeout,clearTimeout,setInterval(){},location:{pathname:"/",search:""},history:{pushState(){}},
    currentUser:{id:"admin"},cloudReady:true,lessons:[],render(){},localStorage:{getItem:()=>"1",setItem(){},removeItem(){}},
    document:{body:{classList:{add(){},remove(){}},appendChild(){}},documentElement:{style:{}},getElementById:()=>null,createElement:element},
    cloud:{from:()=>({select:()=>({eq:()=>({maybeSingle:()=>new Promise(done=>{role=done})})})})}});
  const H=window.MawaeidiV2,live=()=>frames.filter(f=>!f.removed);
  H.notify();role({data:{user_id:"admin"},error:null});await new Promise(r=>setImmediate(r));
  const first=live()[0];
  H.screenReady(first.contentWindow,"desk-splash");
  H.go("desk-week");
  const week=live().find(f=>f!==first);
  assert.equal(first.removed,undefined,"the visible page stays while the next one loads");
  assert.equal(first.inert,true);assert.equal(H.leaving(first.contentWindow),true);
  H.go("desk-trash");
  assert.equal(week.removed,true,"a page that never appeared is dropped");
  assert.equal(first.removed,undefined);
  const trash=live().find(f=>f!==first);
  H.screenReady(week.contentWindow,"desk-week");
  assert.equal(first.removed,undefined,"a stale ready signal changes nothing");
  H.screenReady(trash.contentWindow,"desk-trash");
  assert.deepEqual(live(),[trash],"one complete page is left");
  assert.equal(H.leaving(trash.contentWindow),false);
  console.log("Page swap: old page stays until the new one is ready.");
  process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
