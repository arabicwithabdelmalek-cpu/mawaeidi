"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=f=>fs.readFileSync(path.join(root,f),"utf8");

// Esc على صفحات الفورم الكاملة بيدوس زرار «إغلاق» اللي في راسها
const bridge=read("v2/bridge.js");
assert.match(bridge,/header \[aria-label="إغلاق"\],h1 ~ \[aria-label="إغلاق"\]/);
assert.match(bridge,/if\(!asSheet&&typeof document!=="undefined"/);
assert.match(bridge,/!d\.contains\(btn\)/,"a dialog on top of the form keeps Esc for itself");
const add=read("v2/D-desk-add.dc.html");
assert.match(add,/<header[\s\S]*?aria-label="إغلاق"[\s\S]*?<\/header>/,"the desktop add page keeps its close button in the header");

// صفحة الاستيراد بتتفتح فوق الصفحة اللي وراها
const host=read("v2/host.js");
const sheets=host.match(/const SHEETS=new Set\(\[([^\]]*)\]\)/)[1];
assert.match(sheets,/"student-import","desk-student-import"/);
assert.match(bridge,/#v2root:has\(> \[role=dialog\]\)/);

// العدد بالعربي فوق العشرة
const att=read("v2/att.js");
const hwSrc=att.match(/const hw=n=>[^;]+;/)[0];
const hw=new Function(hwSrc+"return hw;")();
assert.equal(hw(3),"حصص");assert.equal(hw(10),"حصص");assert.equal(hw(11),"حصة");assert.equal(hw(17),"حصة");
assert.doesNotMatch(att,/\+" حصص (مجموعات|فردية|كمان)/);
const screens=read("v2/screens.js");
assert.doesNotMatch(screens,/\+" ساعات"/);
assert.doesNotMatch(screens,/back\+" أيام"/);
console.log("V2 small polish checks passed (Esc on form pages, import over its page, Arabic counts above ten)");
