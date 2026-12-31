"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"..","v2",f),"utf8");
test("quick search sits beside the title on the main phone pages",()=>{
  for(const f of ["D-week","D-month","D-att-groups","D-students"])
    assert.match(read(f+".dc.html"),/<div class="title-find"><h1 [^>]*>[^<]*<\/h1><button class="open-finder page-find" type="button" aria-label="[^"]+">/,f);
  assert.match(read("D-home.dc.html"),/open-finder/);
});
test("the back-to-now button is a labelled small circle on phones",()=>{
  for(const f of ["D-home","D-desktop"])assert.match(read(f+".dc.html"),/class="back-now(?: dense)?" type="button" aria-label="العودة للوقت الحالي" hidden>.*?<span>العودة للوقت الحالي<\/span>/,f);
  assert.match(read("today.css"),/button\.back-now\{[^}]*width:36px;height:36px[^}]*border-radius:50%\}\s*button\.back-now::after\{[^}]*inset:-4px[^}]*\}\s*\.back-now span\{display:none\}/);
});
