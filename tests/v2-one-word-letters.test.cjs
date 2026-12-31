"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const dir=path.join(__dirname,"..","v2"),read=f=>fs.readFileSync(path.join(dir,f),"utf8");
const pages=fs.readdirSync(dir).filter(f=>/^D-.*\.html$/.test(f));
test("an unrecorded lesson has one name in every screen",()=>{
  const screens=read("screens.js");
  assert.doesNotMatch(screens,/سجّل؟|لم يُسجّل|pending\?"سجّل الحضور"/);
  assert.match(screens,/n===2\?" مستنيين تسجيل":" مستنية تسجيل"/);
  for(const f of pages)assert.doesNotMatch(read(f),/محتاج تسجيل/,f);
});
test("no screen draws an hourglass",()=>{
  const code=[...pages,"screens.js","att.js","today.css"].map(read).join("\n");
  assert.doesNotMatch(code,/M6 3h12M6 21h12|(?:state-empty-week|empty-rest-day|onboard-1|login-desktop)\b/);
  for(const f of ["state-week-rest","rest-day-books","onboard-week","login-desk"]){
    assert.ok(fs.existsSync(path.join(dir,"assets",f+".webp")),f);
    assert.ok(code.includes("assets/"+f+".webp"),f+" is used");
  }
});
test("the report shows letters or the uploaded photo, not drawn portraits",()=>{
  for(const f of ["D-att-report.dc.html","D-desk-report.dc.html"]){
    const html=read(f).split('<script type="text/x-dc"')[0];
    assert.doesNotMatch(html,/assets\/avatar-/,f);
    assert.match(html,/\{\{s\.face\.letter\}\}/,f);assert.match(html,/\{\{rsFace\.letter\}\}/,f);
  }
});
