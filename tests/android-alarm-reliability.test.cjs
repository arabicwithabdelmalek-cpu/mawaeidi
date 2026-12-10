"use strict";
// Guards the Android alarm reliability fixes (no device needed; CI compiles the Java).
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"..");
const java=name=>fs.readFileSync(path.join(root,"android/app/src/main/java/com/abdelmalek/mawaeidi",name),"utf8");
const manifest=fs.readFileSync(path.join(root,"android/app/src/main/AndroidManifest.xml"),"utf8");

// 1. Exact alarms must not depend on a permission the user can (or never did) grant.
assert.match(manifest,/android\.permission\.USE_EXACT_ALARM/);
assert.match(manifest,/android\.permission\.SCHEDULE_EXACT_ALARM/,"kept for Android 12 (API 31-32)");

// 2. A refused ringing service must still alert the user, never fail silently.
const receiver=java("AlarmReceiver.java");
assert.match(receiver,/catch \(Exception error\)[\s\S]*showFallbackNotification\(context, alarm, raw\)/);
assert.match(receiver,/notification_fallback/);
assert.match(receiver,/setUsage\(AudioAttributes\.USAGE_ALARM\)/,"fallback channel rings as an alarm");

// 3. Dropped registrations are restored from the stored list without opening the web app.
const scheduler=java("AlarmScheduler.java");
assert.match(scheduler,/static void rescheduleStoredIfDue\(Context context, boolean force\)/);
assert.match(receiver,/goAsync\(\)[\s\S]*rescheduleStoredIfDue\(context, true\)[\s\S]*pending\.finish\(\)/);
assert.match(java("MainActivity.java"),/onResume\(\)[\s\S]*rescheduleStoredIfDue\(appContext, false\)/);
console.log("Android alarm reliability: exact-alarm permission, silent-failure fallback and self-healing reschedule passed.");
// Every bottom-navigation section needs its own icon in both icon styles of mobile-app.css.
const css=fs.readFileSync(path.join(root,"mobile-app.css"),"utf8");
for(const id of ["scheduleSectionButton","worldClockSectionButton","studentsSectionButton","attendanceSectionButton"]){
  assert.match(css,new RegExp(`#${id}::before\\{content:`),id+" text icon");
  assert.match(css,new RegExp(`#${id}::before \\{mask-image:url\\(`),id+" svg icon");
}
