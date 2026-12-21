"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync(require.resolve("../v2/host.js"),"utf8");
async function test(){
  let mounted=false,flag="1";
  const pending=new Map();
  const window={innerWidth:390,addEventListener(){}};
  const context={window,console,URLSearchParams,location:{pathname:"/mawaeidi/",search:"?v2=1"},
    currentUser:{id:"regular"},cloudReady:true,render(){},setInterval(){},
    localStorage:{getItem:()=>flag,setItem:(key,v)=>{flag=v},removeItem(){}},
    document:{
      getElementById:()=>null,
      body:{classList:{add(){},remove(){}},appendChild(){mounted=true}},
      documentElement:{style:{}},createElement:()=>({style:{},remove(){mounted=false}})
    },
    cloud:{from:()=>({select:()=>({eq:(_,id)=>({maybeSingle:()=>new Promise(done=>pending.set(id,done))})})})}
  };
  vm.runInNewContext(source,context);
  const H=window.MawaeidiV2;
  const switchTo=id=>{context.currentUser=id?{id}:null;H.notify()};
  async function resolve(id,admin){
    pending.get(id)({data:admin?{user_id:id}:null,error:null});
    await new Promise(done=>setImmediate(done));
  }
  H.notify();await resolve("regular",false);
  assert.equal(mounted,false,"device preference cannot enable V2 for a non-admin");
  switchTo("admin");assert.equal(mounted,false);
  await resolve("admin",true);assert.equal(mounted,true);
  switchTo("other");assert.equal(mounted,false,"switch removes iframe immediately");
  await resolve("other",false);assert.equal(mounted,false);
  switchTo("admin");switchTo(null);await resolve("admin",true);
  assert.equal(mounted,false,"late response cannot restore a logged-out session");
  flag="0";switchTo("admin");await resolve("admin",true);assert.equal(mounted,false);
}
test().then(()=>console.log("Owner rollout, account change, local override and logout passed.")).catch(e=>{console.error(e);process.exitCode=1});
