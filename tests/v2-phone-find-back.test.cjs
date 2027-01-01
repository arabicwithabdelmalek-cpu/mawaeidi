"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"..","v2",f),"utf8");
test("quick search sits beside the title on the main phone pages",()=>{
  for(const f of ["D-week","D-month","D-att-groups","D-students"])
    assert.match(read(f+".dc.html"),/<div class="title-find"><h1 [^>]*>[^<]*<\/h1><button class="open-finder page-find" type="button" aria-label="[^"]+">/,f);
  assert.match(read("D-home.dc.html"),/open-finder/);
});
