"use strict";
// الحصة الجارية على نفس خط باقي الحصص، وتيليجرام جنب واتساب في نموذج الطالب
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"../v2",f),"utf8");
const css=read("day-tools.css"),live=css.match(/\.river-page \.today-slot\[data-phase=live\]\{([^}]*)\}/)[1];
assert.doesNotMatch(live,/border/,"a border on the running lesson pushes its time and dot off the line");
for(const f of ["D-student-form.dc.html","D-desk-student-form.dc.html"]){
  const html=read(f),pair=html.match(/<div class="stf-pair">([\s\S]*?)<\/div>/);
  assert.ok(pair,f+": contact pair");
  for(const k of ["whatsapp","telegram"]){
    assert.ok(pair[1].includes("{{f_"+k+"}}"),f+": "+k+" in the pair");
    assert.equal(html.split("{{f_"+k+"}}").length,2,f+": one "+k+" field");
  }
}
console.log("Running lesson alignment and WhatsApp/Telegram pair checks passed");
