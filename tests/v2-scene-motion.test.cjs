"use strict";
// خلفية الصفحات وحركتها: كل صفحة في القايمة موجودة وليها رسمة، والجدول واليوم والإدارة من غير خلفية،
// والحركة بتقف لمن اختار «تقليل الحركة».
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=f=>fs.readFileSync(path.join(__dirname,"../v2",f),"utf8");
function draw(screen,search=""){
  const classes=new Set(),made=[];
  const el=()=>({dataset:{},style:{setProperty(){}},classList:{toggle(){}},setAttribute(){},set innerHTML(v){made.push(v)}});
  const document={documentElement:{classList:{add:c=>classes.add(c)},append(){}},createElement:el,addEventListener(){},body:null};
  vm.runInNewContext(read("scene.js"),{window:{V2_SCREEN:screen,H:{}},document,location:{search},setInterval(){},Date,Math});
  return {on:classes.has("has-scene"),svg:made[0]||""};
}
test("every listed page exists and draws its own landmark",()=>{
  const pages=[...read("scene.js").match(/const PLACE=\{([\s\S]*?)\};/)[1].matchAll(/"?([\w-]+)"?:"(\w+)"/g)];
  assert.ok(pages.length>12);
  for(const [,page,place] of pages){
    assert.ok(["D-"+page,"D-desk-"+page].some(n=>fs.existsSync(path.join(__dirname,"../v2",n+".dc.html"))),page);
    const r=draw("desk-"+page);
    assert.ok(r.on&&r.svg.includes('data-place="'+place+'"'),page);
    assert.doesNotMatch(r.svg,/NaN|undefined/,page);
  }
});
test("schedule, today, admin and sheets keep their own background",()=>{
  for(const s of ["home","desktop","week","desk-week","month","desk-month","admin","desk-admin-member","login"])assert.equal(draw(s).on,false,s);
  assert.equal(draw("students","?v=1&sheet=1").on,false);
});
test("reduced motion turns everything off",()=>{
  assert.match(read("scene.css"),/prefers-reduced-motion:reduce\)\{\.scene \*\{animation:none!important\}/);
  assert.match(read("motion.js"),/calm\.matches/);
});
