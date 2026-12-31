const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),test=require("node:test");
const v2=path.join(__dirname,"..","v2"),read=f=>fs.readFileSync(path.join(v2,f),"utf8");
const body=f=>{const s=read(f);return s.slice(0,s.indexOf('<script type="text/x-dc"'))};
test("every inline switch puts the knob on the left when it is on",()=>{
  for(const f of ["screens.js","rest.js","admin.js"]){
    const code=read(f);
    assert.doesNotMatch(code,/background: ?var\(--ink\); ?justify-content: ?flex-start/,f);
    assert.doesNotMatch(code,/background: ?var\(--line\); ?justify-content: ?flex-end/,f);
  }
});
test("week and month share one day/week/month bar",()=>{
  for(const f of ["D-week","D-month","D-desk-week","D-desk-month"]){
    const bar=/<div role="group" aria-label="طريقة العرض".*?<\/div>/s.exec(body(f+".dc.html"))?.[0]||"";
    assert.deepEqual([...bar.matchAll(/>(اليوم|الأسبوع|الشهر)</g)].map(m=>m[1]),["اليوم","الأسبوع","الشهر"],f);
    assert.match(bar,/href="D-(home|desktop)\.dc\.html"[^>]*>اليوم/,f);
  }
});
test("packages are one tap from attendance on the phone, with one button colour",()=>{
  assert.match(body("D-att-groups.dc.html"),/<nav aria-label="الحضور والباقات".*href="D-packages\.dc\.html"/s);
  assert.match(body("D-packages.dc.html"),/<nav aria-label="الحضور والباقات".*href="D-att-groups\.dc\.html"/s);
  for(const f of ["D-packages","D-desk-packages"])assert.match(body(f+".dc.html"),/onClick="\{\{k\.renew\}\}"[^>]*background:var\(--ink\)/);
});
test("the trash has one name and the welcome is one screen",()=>{
  assert.doesNotMatch(read("D-trash.dc.html"),/السجل والمحذوفات/);
  for(const f of ["D-onboarding","D-desk-onboarding"]){assert.match(body(f+".dc.html"),/\{\{first\}\}/);assert.doesNotMatch(body(f+".dc.html"),/\{\{(next|prev|steps|dots)\}\}/)}
});
