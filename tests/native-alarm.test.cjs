const {appSource}=require("./helpers/app-source.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");

const config=JSON.parse(read("capacitor.config.json"));
assert.equal(config.appId,"com.abdelmalek.mawaeidi");
assert.equal(config.webDir,"mobile-dist");
assert.equal(config.server,undefined,"The production app must bundle local assets instead of loading the live website");

const index=read("index.html");
assert.match(index,/native-bridge\.js/);
assert.match(index,/mobile-app\.css/);

assert.match(index,/activity-tracker\.js\?v=\d+/, "Native app must load usage tracker");
const prepareScript=read("scripts/prepare-mobile.mjs");
assert.match(prepareScript,/"activity-tracker\.js"/, "Native bundle must contain the tracker");
const tracker=read("activity-tracker.js");
assert.match(tracker,/mawaeidi_usage_sessions/, "Usage tracking must write to shared Supabase sessions");
assert.match(tracker,/getPlatform/, "Usage tracking must identify Android via Capacitor");
assert.match(tracker,/auth\.onAuthStateChange/, "Usage tracking must react to sign-in");

const app=appSource();
assert.match(app,/function nativeAlarmPayload\(/);
assert.match(app,/NATIVE_ALARM_HORIZON_DAYS=42/);
assert.match(app,/window\.MawaeidiNative\.syncFromApp/);
assert.match(app,/function nativeOccurrenceCanAlert/);
const payloadStart=app.indexOf("function nativeAlarmPayload(");
const buildPayload=new Function("Date","currentDateKey","addDaysToDateKey","datedOccurrencesForDate",
  "lessons","nativeOccurrenceCanAlert","wallTimeToInstant","SCHEDULE_TIMEZONE","nativeLessonReminderLeads",
  "notificationLeadText","fmt","currentUser","savedNotificationLeads","NATIVE_ALARM_HORIZON_DAYS","NATIVE_ALARM_LIMIT","eventsWorkspace","nativeAlarmSound",
  app.slice(payloadStart,app.indexOf("\n}",payloadStart)+2)+"\nreturn nativeAlarmPayload"
)(
  {now:()=>10000},()=>"2026-12-04",date=>date,
  ()=>[{time:"08:00",subject:"تجويد",teacher:"الشيخ أحمد",lesson:{id:"near-by",name:"حصة",subject:"قرآن، تجويد",reminderSound:"rast"}}],[],()=>true,
  ()=>new Date(311000),"Africa/Cairo",()=>[5],String,String,{id:"user"},()=>[5],0,450,{alarms:()=>[{id:"event|fixture",fireAt:10500}],ready:()=>true,versions:()=>({fixture:1})},sound=>sound||"bells"
);
assert.equal(buildPayload().alarms[0]?.id,"event|fixture");
assert.equal(buildPayload().eventsReady,true);
assert.equal(buildPayload().alarms[1]?.fireAt,11000,"sync must include an alarm one second from its trigger");
assert.equal(buildPayload().alarms[0].sound,"bells","personal events ring with the main tone");
assert.equal(buildPayload().alarms[1].sound,"rast","a lesson rings with its own tone");
assert.equal(buildPayload().alarms[1].body,"تجويد · مع الشيخ أحمد · 08:00","only the subject and teacher of that day");

// Every tone the app offers is bundled in the APK, mapped by the alarm service, and identical to the web copy.
const tones=[...read("v2/alarm-ring.js").match(/const TONES=(\[\[.*?\]\])/)[1].matchAll(/\["([a-z]+)"/g)].map(match=>match[1]);
assert.equal(tones.length,7);
const toneSource=read("android/app/src/main/java/com/abdelmalek/mawaeidi/AlarmTone.java");
for(const tone of tones){
  assert.match(toneSource,new RegExp(`case "${tone}": return R\\.raw\\.alarm_${tone};`));
  const bytes=file=>fs.readFileSync(path.join(root,file));
  assert.ok(bytes(`v2/assets/alarms/${tone}.mp3`).equals(bytes(`android/app/src/main/res/raw/alarm_${tone}.mp3`)),tone+" matches the web tone");
}
const ringSource=read("android/app/src/main/java/com/abdelmalek/mawaeidi/AlarmRingService.java");
assert.match(ringSource,/tones = \{ chosen, selected,/,"the lesson tone falls back to the phone tone");
assert.match(read("android/app/src/main/java/com/abdelmalek/mawaeidi/MawaeidiAlarmPlugin.java"),/alarm\.put\("sound", safeSound\(source/);

const bridge=read("native-bridge.js");
for(const method of ["getAlarmState","enableAlarms","disableAlarms","syncFromApp","testAlarm","getAppInfo","checkForUpdates","openUpdate"]){
  assert.match(bridge,new RegExp(`\\b${method}\\b`));
}
assert.match(bridge,/api\.github\.com\/repos\/arabicwithabdelmalek-cpu\/mawaeidi\/releases/);
assert.match(bridge,/nativeUpdateBanner/);

const manifest=read("android/app/src/main/AndroidManifest.xml");
for(const permission of [
  "SCHEDULE_EXACT_ALARM",
  "USE_FULL_SCREEN_INTENT",
  "POST_NOTIFICATIONS",
  "RECEIVE_BOOT_COMPLETED",
  "FOREGROUND_SERVICE_MEDIA_PLAYBACK"
]) assert.match(manifest,new RegExp(permission));
for(const component of ["AlarmActivity","AlarmRingService","AlarmReceiver","BootReceiver"]){
  assert.match(manifest,new RegExp(component));
}

const plugin=read("android/app/src/main/java/com/abdelmalek/mawaeidi/MawaeidiAlarmPlugin.java");
assert.match(plugin,/replaceAlarms/);
assert.match(plugin,/canUseFullScreenIntent/);
assert.match(plugin,/ACTION_REQUEST_SCHEDULE_EXACT_ALARM/);
assert.match(plugin,/getAppInfo/);
assert.match(plugin,/openExternalUrl/);
assert.match(plugin,/untrusted_update_url/);

const gradle=read("android/app/build.gradle");
for(const variable of ["MAWAEIDI_VERSION_CODE","MAWAEIDI_VERSION_NAME","MAWAEIDI_KEYSTORE_PATH","MAWAEIDI_KEYSTORE_PASSWORD","MAWAEIDI_KEY_ALIAS","MAWAEIDI_KEY_PASSWORD"]){
  assert.match(gradle,new RegExp(variable));
}
assert.match(gradle,/signingConfigs/);

const releaseWorkflow=read(".github/workflows/android-release.yml");
assert.match(releaseWorkflow,/assembleRelease/);
assert.match(releaseWorkflow,/apksigner/);
assert.match(releaseWorkflow,/gh release create/);
assert.match(releaseWorkflow,/secrets\.MAWAEIDI_KEYSTORE_BASE64/);
assert.match(releaseWorkflow,/release\/android-version\.json/);

const releaseManifest=JSON.parse(read("release/android-version.json"));
assert.match(releaseManifest.version,/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
assert.equal(typeof releaseManifest.notes,"string");
assert.equal(typeof releaseManifest.prerelease,"boolean");

const mobileCss=read("mobile-app.css");
assert.match(mobileCss,/native-update-banner/);
assert.match(mobileCss,/native-agenda-day/);
assert.match(mobileCss,/native-week-agenda-active/);
assert.match(mobileCss,/body\.native-app #studentsView \.data-actions-menu/);
assert.match(mobileCss,/left:0!important/);
assert.match(mobileCss,/body\.native-app \.world-mini-clock \.world-mini-number/);
assert.match(mobileCss,/body\.native-app \.world-analog-clock \.world-clock-number/);
assert.match(mobileCss,/body\.native-app \.hurufiyat/);
assert.match(mobileCss,/--native-paper:#EDF3F6/);
assert.match(index,/id="nativeWeekControls"/);
assert.match(index,/id="nativeWeekAgenda"/);
assert.match(index,/id="weekTimeToolbar"/);
assert.match(index,/id="weekGrid"/,"The website must retain its weekly grid");
assert.doesNotMatch(index,/id="nativeGridMode"/,"Android must not expose the weekly grid mode");
assert.doesNotMatch(index,/id="nativeWeekOptionsButton"/);
assert.match(app,/function renderNativeWeekAgenda\(/);
assert.match(app,/if\(nativeWeek\)\{/,"Native weekly view must render only agenda cards");
assert.doesNotMatch(app,/nativeWeekLayout/,"No saved grid preference should restore grid mode");
assert.match(app,/sessionStatusButtonMarkup\(occurrence\)/);
assert.match(app,/openNew\(\);setScheduleRows\(\[\{day,time:"18:00"\}\]\)/);
assert.match(app,/const nativeWeek=renderNativeWeekChrome\(\)/);
assert.match(index,/id="nativeLessonWizard"/);
assert.match(index,/id="nativeLessonActions"/);
assert.match(index,/id="nativeLessonBack"/);
assert.match(index,/id="nativeLessonNext"/);
assert.match(index,/data-native-step="1"/);
assert.match(index,/data-native-step="2"/);
assert.match(index,/data-native-step="3"/);
assert.match(mobileCss,/Native-only lessons wizard/);
assert.match(mobileCss,/body\.native-app #drawer\[data-native-lesson-step="1"\]/);
for(const name of ["nativeLessonGoToStep","nativeLessonNextStep","nativeLessonPreviousStep","nativeLessonValidateStep"]){
  assert.match(app,new RegExp("function "+name+"\\("));
}


const dayOrder=read("day-order.js");
assert.match(dayOrder,/function arrangeAgenda\(/);
assert.match(dayOrder,/native-week-actions/);
assert.match(mobileCss,/body\.native-app \.next::before,/);
assert.match(mobileCss,/body\.native-app #weekView \.week-navigation/);
assert.match(mobileCss,/body\.native-app #weekView \.native-week-actions #dayOrderOpen/);
assert.match(app,/async function chooseNativeAlarmTone\(/);
assert.match(app,/native-alarm-tone/);
assert.match(bridge,/async chooseAlarmTone\(/);

const tone=read("android/app/src/main/java/com/abdelmalek/mawaeidi/AlarmTone.java");
assert.match(tone,/SharedPreferences/);
assert.match(tone,/selectedUri\(Context context\)/);
assert.match(tone,/RingtoneManager\.TYPE_ALARM/);
const pluginTone=read("android/app/src/main/java/com/abdelmalek/mawaeidi/MawaeidiAlarmPlugin.java");
assert.match(pluginTone,/new RingtoneManager\(activity\)/);
assert.match(pluginTone,/new AlertDialog\.Builder\(activity\)/);
assert.match(pluginTone,/setSingleChoiceItems\(/);
assert.match(pluginTone,/RingtoneManager\.getRingtone\(activity,/);
assert.match(pluginTone,/AlarmTone\.save\(activity, chosen\)/);
assert.match(pluginTone,/soundTitle/);
assert.doesNotMatch(pluginTone,/startActivityForResult\(/, "In-app ringtone selection must not open an external activity");

const alarmService=read("android/app/src/main/java/com/abdelmalek/mawaeidi/AlarmRingService.java");
assert.match(alarmService,/AlarmTone\.selectedUri\(this\)/);
assert.match(alarmService,/AlarmTone\.defaultUri\(\)/);
assert.match(alarmService,/setLooping\(true\)/);
assert.match(alarmService,/R\.raw\.fallback_alarm/);
assert.equal(read("android/app/src/main/res/raw/fallback_alarm.ogg").slice(0,4),"OggS");
assert.doesNotMatch(alarmService,/setSilent\(true\)/,"Alarm notification must be eligible to appear on screen");

const service=read("android/app/src/main/java/com/abdelmalek/mawaeidi/AlarmRingService.java");
assert.match(service,/setLooping\(true\)/);
assert.match(service,/setFullScreenIntent/);
assert.match(service,/MAX_RING_MILLIS/);

console.log("Native alarm architecture checks passed.");
