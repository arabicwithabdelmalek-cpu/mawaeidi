"use strict";
// ملاحظات فيديو 31 ديسمبر: حاجات كانت بتتقطع على شاشات اللابتوب (عرض 1024 لحد 1735)
const assert=require("node:assert/strict"),test=require("node:test"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"..","v2",f),"utf8");
const window={};
vm.runInNewContext(read("screens.js"),{window,console,setTimeout,clearTimeout,Intl,Date});
const U=window.V2U;

test("صفحة المجموعة: زراير الحصة ليها عمود ثابت، والصف بيترتّب على عرض الكارت مش عرض الشاشة",()=>{
  const css=read("pages.css");
  assert.match(css,/\.sess-split>div:first-child\{container:sess\/inline-size\}/);
  assert.match(css,/@container sess \(max-width:860px\)\{\s*\.sess-row\{grid-template-columns:48px minmax\(0,1fr\) 124px 242px/);
  assert.match(css,/\.sess-row \.pg-end\{display:grid;grid-template-columns:minmax\(116px,1fr\) 68px 46px\}/);
  // :has جوه :has مش مسموح بيها، والمتصفح بيرمي السطر كله
  assert.doesNotMatch(css,/:has\([^{]*:has\(/);
  assert.match(read("D-desk-att-group.dc.html"),/\.t\{display:table;table-layout:fixed;box-sizing:border-box\}/);
});

test("الشهر على الكمبيوتر: إخفاء الساعة على الشاشة الصغيرة ما يخفيش اسم الحصة",()=>{
  const css=read("pages.css");
  assert.match(css,/@media\(max-width:1439px\)\{\.mon-l>span\{display:none\}\}/);
  assert.doesNotMatch(css,/\.mon-l span/);
  assert.doesNotMatch(css.match(/\.mon-l b\{[^}]*\}/)[0],/nowrap|ellipsis/);
});

test("اسم المجموعة: من غير تكرار، ولوحده في الخانات الضيقة",()=>{
  const g=name=>({studentType:"group",name});
  assert.equal(U.lessonTitle(g("المجموعة 3")),"المجموعة 3");
  assert.equal(U.lessonTitle(g("مجموعة آدم")),"مجموعة آدم");
  assert.equal(U.lessonTitle(g("آدم")),"مجموعة «آدم»");
  assert.equal(U.shortTitle(g("آدم")),"آدم");
  assert.equal(U.shortTitle(g("مجموعة آدم")),"آدم");
  assert.equal(U.shortTitle(g("المجموعة 3")),"المجموعة 3");
  assert.equal(U.shortTitle({name:"ليلى"}),"ليلى");
});

test("اسم فيه إنجليزي بيتعزل قبل الساعة، والعربي بيفضل زي ما هو",()=>{
  assert.equal(U.iso("سليم وMurad"),"\u2068سليم وMurad\u2069");
  assert.equal(U.iso("آدم"),"آدم");
});

test("مجموعة مالهاش كشف ناقص ما يتكتبش عليها «اتحسبت لوحدها»",()=>{
  const group={lesson:{studentType:"group"}},solo={lesson:{}};
  assert.equal(U.autoCounted({autoDone:()=>true,rollWaiting:()=>false},group),false);
  assert.equal(U.autoCounted({autoDone:()=>true,rollWaiting:()=>true},group),true);
  assert.equal(U.autoCounted({autoDone:()=>true,rollWaiting:()=>false},solo),true);
  assert.equal(U.autoCounted({autoDone:()=>false},solo),false);
});

test("«العودة للوقت الحالي»: يظهر لما سطر الآن يختفي بس، وفي هامش الصفحة",()=>{
  assert.match(read("river.js"),/back\.hidden=!now\|\|!scroller\?\.scrollTop\|\|now\.getBoundingClientRect\(\)\.bottom>0;/);
  assert.match(read("today.css"),/@media\(min-width:1024px\)\{button\.back-now\{left:1px;transform:none;width:30px;height:30px/);
  assert.match(read("D-desktop.dc.html"),/<button title="العودة للوقت الحالي" class="back-now"/);
});
