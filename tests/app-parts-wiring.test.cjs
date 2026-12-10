"use strict";
// The main application is split into ordered classic scripts under app/ that share one
// global scope. This checks that index.html loads every part, in file-name order, with
// one version, that 14-boot.js (start-up code) is last, and that the service worker
// precaches exactly those URLs plus the extracted stylesheets.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {ROOT,appParts}=require("./helpers/app-source.cjs");
const html=fs.readFileSync(path.join(ROOT,"index.html"),"utf8");
const sw=fs.readFileSync(path.join(ROOT,"sw.js"),"utf8");

const parts=appParts();
assert.ok(parts.length>1,"app/ must contain the application parts");
assert.ok(!fs.existsSync(path.join(ROOT,"app-main.js")),"app-main.js must not come back next to app/");
assert.equal(parts.at(-1),"app/14-boot.js","start-up code must be the last part");

const loaded=[...html.matchAll(/<script src="\.\/(app\/[^"?]+)\?v=(\d+)" defer><\/script>/g)];
assert.deepEqual(loaded.map(match=>match[1]),parts,"index.html must load every app/ part in file-name order");
const versions=new Set(loaded.map(match=>match[2]));
assert.equal(versions.size,1,"all app/ parts share one cache-busting version");
const [version]=versions;

// Shared libraries the app depends on load before it; account scripts that use it load after.
const first=html.indexOf('src="./app/01-'),last=html.indexOf('src="./app/14-boot.js');
for(const before of ["schedule-time.js","lesson-model.js","session-state.js","world-clock-model.js","events.js","attendance.js"])
  assert.ok(html.indexOf(before+"?v=")<first,before+" must load before the app parts");
for(const after of ["account.js","account-page.js","day-order.js","activity-tracker.js"])
  assert.ok(html.indexOf(after+"?v=")>last,after+" must load after the app parts");

for(const part of parts)assert.ok(sw.includes(`"./${part}?v=${version}"`),`sw.js must precache ${part}?v=${version}`);
const sheets=[...html.matchAll(/<link rel="stylesheet" href="\.\/(styles\/[^"]+)">/g)].map(match=>match[1]);
assert.ok(sheets.length>=1,"extracted stylesheets must be linked");
for(const sheet of sheets){
  assert.ok(sw.includes(`"./${sheet}"`),`sw.js must precache ${sheet}`);
  const css=fs.readFileSync(path.join(ROOT,sheet.split("?")[0]),"utf8");
  assert.doesNotMatch(css,/url\(["']?\.\/icons\//,`${sheet} lives in styles/, so icon URLs must start with ../icons/`);
}
assert.doesNotMatch(html,/<style[\s>]/,"styles belong in styles/*.css, not inline in index.html");
console.log(`App parts wiring: ${parts.length} ordered parts, ${sheets.length} stylesheets, service worker precache passed.`);
