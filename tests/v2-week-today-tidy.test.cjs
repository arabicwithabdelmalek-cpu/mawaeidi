"use strict";
// ملاحظات 1 يناير 2027: تظبيط الجدول وصفحة اليوم ونافذة الحصة
const assert=require("node:assert/strict"),test=require("node:test"),fs=require("node:fs"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"..","v2",f),"utf8");

test("شاشة البداية: مفيش مربعات غامقة بين خطوط «هذا الوقت سيمضي»",()=>{
  for(const f of ["D-splash","D-desk-splash"])assert.doesNotMatch(read(f+".dc.html"),/<path[^>]*style="fill: var\(--brand\)"/,f);
});
test("الجدول: من غير جملة الشرح ولا «مضغوط / عادي / مريح»، والتصفية في زرار واحد",()=>{
  const week=read("D-desk-week.dc.html");
  assert.doesNotMatch(week,/\{\{hint\}\}|\{\{dens\}\}|مضغوط|cancelStyle/);
  assert.match(week,/class="wk-open"[^>]*aria-expanded="\{\{filterAria\}\}"/);
  assert.doesNotMatch(read("screens.js"),/ظاهر بس الساعات|أكتر يوم زحمة/);
});
test("اليوم: زرار «العودة للوقت الحالي» اتشال من الموبايل والكمبيوتر",()=>{
  for(const f of ["D-home.dc.html","D-desktop.dc.html","river.js","today.css","day-tools.css"])assert.doesNotMatch(read(f),/back-now/,f);
});
test("العداد: ساعات ودقايق، والثواني في آخر ساعة بس",()=>{
  const src=read("screens.js"),i=src.indexOf("  function countdownAt("),pad=n=>String(n).padStart(2,"0");
  const at=new Function("pad",src.slice(i,src.indexOf("\n  }\n",i)+4)+"\nreturn countdownAt")(pad);
  const long=at({atMinute:14*3600+20*60,total:10800},24);
  assert.ok(long.countLong&&!long.countShort);
  assert.deepEqual([long.hoursLeft,long.minutesLeft],["14","20"]);
  assert.equal(at({atMinute:7200,total:10800},0).hasMinutesLeft,false);
  const last=at({atMinute:3600,total:10800},0);
  assert.ok(last.countShort);assert.equal(last.countdown,"60:00");
  assert.equal(at({atMinute:3600,total:10800},5).countdown,"59:55");
});
test("الفردي ليه زرار «الحضور» قبل الميعاد، إلا لو تسجيل الحضور مقفول",()=>{
  assert.match(read("screens.js"),/if\(!learn&&L\.studentType!=="group"&&L\.attendance!=="off"&&!ended&&!H\.inactive\(o\)&&H\.rawStatus\(o\)==="default"\)\{\s*row\.showAtt=true/);
});
