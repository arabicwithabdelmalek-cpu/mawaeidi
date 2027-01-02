"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../sw.js"),"utf8");
const bridge=fs.readFileSync(path.join(__dirname,"../v2/bridge.js"),"utf8");
for(const name of ["home","desktop","status","desk-status"]){
 const html=fs.readFileSync(path.join(__dirname,"../v2/D-"+name+".dc.html"),"utf8");
 const file=html.match(/href="\.\.\/(styles\/lesson-recap\.css\?v=\d+)"/)?.[1];
 assert.ok(file&&source.includes('"./'+file+'"'),name+" must use the cached recap stylesheet");
}
for(const asset of ["river.js","river.css","type.css","scene.js","scene.css","motion.js","motion.css"]){
 const request=bridge.split('"').find(s=>s.startsWith("./"+asset+"?v="));
 assert.ok(request&&source.includes('"./v2/'+request.slice(2)+'"'),asset+" cache version must match the browser request");
}
for(const name of ["home","desktop","status","desk-status","world","desk-world","students","desk-students","trash","desk-trash","desk-reminders","att-groups","desk-att-groups","att-group","desk-att-group","add","desk-add","lesson-form","desk-lesson","desk-backup","desk-report","packages","desk-packages","money","desk-money","student-profile","desk-profile"]){
 const html=fs.readFileSync(path.join(__dirname,"../v2/D-"+name+".dc.html"),"utf8");
 for(const [,file] of html.matchAll(/href="\.\/([\w-]+\.css\?v=\d+)"/g)){
  assert.ok(source.includes('"./v2/'+file+'"'),name+" uses a different stylesheet than the offline cache: "+file);
 }
}
for(const page of ["week-room.js","money.js","status.js"]){
 const request=bridge.split('"').find(s=>s.startsWith("./"+page+"?v="));
 assert.ok(request&&source.includes('"./v2/'+request.slice(2)+'"'),page+" cache version must match the browser request");
}
const typeCss=fs.readFileSync(path.join(__dirname,"../v2/type.css"),"utf8");
const fonts=Array.from(typeCss.matchAll(/url\("\.\/(assets\/fonts\/[^"]+)"\)/g),match=>match[1]);
assert.ok(fonts.length>0,"the interface fonts must be available locally");
for(const file of fonts){
 assert.ok(source.includes('"./v2/'+file+'"'),file+" must be cached for offline use");
 assert.ok(fs.existsSync(path.join(__dirname,"../v2",file.split("?")[0])),file+" must exist");
}
const scope="https://example.test/mawaeidi/";
const handlers={},stored=new Map(),oldCache=new Map();
let calls=[],fail=false,cacheFailure=false;
const result=label=>({ok:true,label,clone(){return result(label)}});
const key=request=>new URL(typeof request==="string"?request:request.url,scope).href;
const cache={async match(r){if(cacheFailure)throw Error("cache error");return stored.get(key(r))},async put(r,v){stored.set(key(r),v)}};
const sandbox={URL,Response:{error:()=>({ok:false})},caches:{async open(name){assert.equal(name,"mawaeidi-shell-v208");return cache},async match(r){return stored.get(key(r))||oldCache.get(key(r))}},fetch:async(r)=>{calls.push(r.url);if(fail)throw Error("offline");return result("network")},self:{location:{origin:"https://example.test"},registration:{scope},addEventListener(name,fn){handlers[name]=fn}}};
vm.runInNewContext(source,sandbox);
const ask=(p,mode="cors",method="GET")=>{let response;handlers.fetch({request:{url:new URL(p,scope).href,mode,method},respondWith(p){response=p}});return response};
(async()=>{
 const asset="./app/14-boot.js?v=53";
 stored.set(key(asset),result("current cache"));
 assert.equal((await ask(asset)).label,"current cache");assert.equal(calls.length,0);
 stored.delete(key(asset));oldCache.set(key(asset),result("old cache"));
 assert.equal((await ask(asset)).label,"network");assert.equal(calls.length,1);
 assert.equal((await ask(asset)).label,"network");assert.equal(calls.length,1);
 assert.equal(ask("./app/14-boot.js?v=999"),undefined);
 assert.equal(ask("https://other.test/x.js?v=1"),undefined);
 assert.equal(ask("./admin.html","navigate"),undefined);
 assert.equal(ask(asset,"cors","POST"),undefined);
 stored.set(key("./index.html"),result("cached navigation"));
 assert.equal((await ask("./","navigate")).label,"network");assert.equal(calls.length,2);
 stored.set(key("./manifest.webmanifest"),result("cached manifest"));
 assert.equal((await ask("./manifest.webmanifest")).label,"network");assert.equal(calls.length,3);
 fail=true;assert.equal((await ask("./","navigate")).label,"network");
 assert.equal((await ask(asset)).label,"network");assert.equal(calls.length,4);
 fail=false;cacheFailure=true;assert.equal((await ask(asset)).label,"network");assert.equal(calls.length,5);
 console.log("Versioned cache-first: exact current release, network-first navigation, offline fallback, unrelated requests and cache failure passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
