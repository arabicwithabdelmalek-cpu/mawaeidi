// مواعيدي — تسجيل الدخول، المزامنة اللحظية، تعارض الحفظ، وحفظ الجدول.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function hasRecoveryMarker(){
  try{
    const query=new URLSearchParams(location.search);
    const hash=new URLSearchParams(location.hash.replace(/^#/,""));
    return query.get("type")==="recovery"||hash.get("type")==="recovery";
  }catch{return /(?:^|[?#&])type=recovery(?:&|$)/.test(location.href)}
}

function setAuthMessage(message,isError=false){
  const box=document.getElementById("authMessage");
  box.textContent=message;
  box.classList.toggle("error",isError);
}
function setSync(state,message){
  const box=document.getElementById("syncStatus");
  if(pendingScheduleConflict&&state==="saved"){
    state="error";
    message=pendingScheduleConflict.reason?"الحفظ غير مؤكّد — اضغط للمراجعة":"تعارض محفوظ — اضغط للمراجعة";
  }
  box.className=`sync-status ${state||""}`.trim();
  document.getElementById("syncStatusText").textContent=message;
  box.disabled=state==="saving";
  box.setAttribute("aria-label",`${message}؛ اضغط لتحديث المواعيد من السحابة`);
}
function isDrawerVisible(){return document.getElementById("drawer").classList.contains("show")||Boolean(document.querySelector("#toolBackdrop.show .session-status-form"))}
function showScheduleConflict(){
  if(!pendingScheduleConflict)return;
  const layer=document.getElementById("scheduleConflictLayer");
  if(layer){layer.hidden=false;layer.querySelector("#scheduleConflictDownload")?.focus({preventScroll:true})}
  const failure=pendingScheduleConflict.reason;
  const title=document.getElementById("scheduleConflictTitle"),message=document.getElementById("scheduleConflictMessage");
  if(title)title.textContent=failure?"تعذّر تأكيد حفظ الجدول":"تعديلات جديدة على الجدول من جهاز آخر";
  if(message)message.textContent=failure?"قد يكون الاتصال انقطع قبل تأكيد النتيجة. تعديلاتك متاحة في هذه النافذة؛ نزّل نسخة منها، ثم حمّل أحدث جدول للتحقق مما حُفظ. لن نعيد إرسال الجدول تلقائيًا.":"لم نحفظ التعديل الحالي حتى لا نكتب فوق مواعيد أخرى. يمكنك تنزيل نسخة من تعديلات هذا الجهاز أولًا، ثم تحميل الجدول الأحدث ومراجعة الفرق.";
  setSync("error",failure==="guard_unavailable"?"حماية التعارض غير مفعّلة":failure?"الحفظ غير مؤكّد — اضغط للمراجعة":"تعارض في تعديلات الجدول");
}
function dismissScheduleConflict(){
  const layer=document.getElementById("scheduleConflictLayer");
  if(layer)layer.hidden=true;
  if(pendingScheduleConflict)setSync("error",pendingScheduleConflict.reason?"الحفظ غير مؤكّد — اضغط للمراجعة":"تعارض محفوظ — اضغط للمراجعة");
}
function resetScheduleConflict(){
  pendingScheduleConflict=null;
  const layer=document.getElementById("scheduleConflictLayer");
  if(layer)layer.hidden=true;
  const button=document.getElementById("scheduleConflictRefresh");
  if(button)button.disabled=true;
  const hint=document.getElementById("scheduleConflictHint");
  if(hint)hint.textContent="احفظ نسخة من تعديلك أولًا، ثم حمّل الجدول الأحدث من السحابة.";
}
function scheduleWriteAllowed(){
  if(pendingScheduleConflict){showScheduleConflict();return false}
  if(saveInFlight){alert("هناك عملية حفظ جارية. انتظر اكتمالها قبل تعديل الجدول مرة أخرى.");return false}
  return true;
}
async function downloadScheduleConflictDraft(){
  const pending=pendingScheduleConflict;
  if(!pending||pending.userId!==currentUser?.id||pending.exporting)return;
  pending.exporting=true;
  const downloadButton=document.getElementById("scheduleConflictDownload");
  if(downloadButton)downloadButton.disabled=true;
  try{
    const data={format:"mawaeidi-schedule",version:1,lesson_count:pending.draft.length,
      exported_at:new Date().toISOString(),lessons:cloneBackupValue(pending.draft)};
    const filename=fullBackupFilename("mawaeidi-unsaved-schedule").replace(/\.zip$/,".json");
    const json=JSON.stringify(data);
    if(window.MawaeidiNative?.isNative&&window.MawaeidiNative.platform==="android"){
      const saved=await window.MawaeidiNative.saveScheduleDraft({filename,json});
      if(!saved?.saved)return;
    }else window.MawaeidiBackup.download(new Blob([json],{type:"application/json;charset=utf-8"}),filename);
    if(pending!==pendingScheduleConflict||pending.userId!==currentUser?.id)return;
    pending.downloaded=true;
    const button=document.getElementById("scheduleConflictRefresh");
    if(button)button.disabled=false;
    const hint=document.getElementById("scheduleConflictHint");
    if(hint)hint.textContent="تم تنزيل نسخة التعديلات غير المحفوظة. يمكنك الآن تحميل أحدث جدول من السحابة.";
  }catch(error){
    console.error("تعذّر تنزيل مسودة الجدول بعد التعارض.",error);
    alert("تعذّر تنزيل النسخة. لا تحدّث الجدول قبل حفظ التعديلات غير المحفوظة.");
  }finally{pending.exporting=false;if(downloadButton)downloadButton.disabled=false}
}
async function reloadScheduleAfterConflict(){
  const pending=pendingScheduleConflict;
  if(!pending||!pending.downloaded||pending.userId!==currentUser?.id||!cloud||!cloudReady)return;
  const button=document.getElementById("scheduleConflictRefresh");
  if(button)button.disabled=true;
  try{
    const {data,error}=await cloud.from("mawaeidi_data").select("user_id,lessons,updated_at")
      .eq("user_id",pending.userId).maybeSingle();
    if(error)throw error;
    if(pending!==pendingScheduleConflict||currentUser?.id!==pending.userId)return;
    if(data&&(data.user_id!==pending.userId||!Array.isArray(data.lessons)))throw new Error("invalid_remote_schedule");
    const remote=data?.lessons||[];
    const normalized=normalizeLessons(remote);
    resetScheduleConflict();
    pendingRemoteRow=null;
    lessons=normalized;
    lastCloudLessons=data?cloneBackupValue(remote):null;
    lastCloudUpdatedAt=textValue(data?.updated_at)||null;
    closeDrawer();closeToolDialog();
    render();queueNativeAlarmSync(true);setSync("saved","تم تحميل أحدث جدول");
  }catch(error){
    console.error("تعذّر تحميل الجدول بعد التعارض.",error);
    setSync("error","تعذّر تحميل أحدث جدول");
    alert("تعذّر التحديث. لا تزال التعديلات غير المحفوظة متاحة من نافذة التعارض.");
  }finally{if(button&&pendingScheduleConflict===pending)button.disabled=false}
}
function remoteRowIsNewer(row){
  const remote=textValue(row?.updated_at);
  if(!remote)return !lastCloudUpdatedAt;
  if(!lastCloudUpdatedAt)return true;
  const remoteTime=Date.parse(remote),localTime=Date.parse(lastCloudUpdatedAt);
  if(Number.isFinite(remoteTime)&&Number.isFinite(localTime))return remoteTime>localTime;
  return remote!==lastCloudUpdatedAt;
}
function applyRemoteRow(row,message="تم تحديث المواعيد"){
  if(pendingScheduleConflict||!row||!currentUser||row.user_id!==currentUser.id||!Array.isArray(row.lessons)||!remoteRowIsNewer(row))return false;
  lessons=normalizeLessons(row.lessons);
  lastCloudLessons=cloneBackupValue(row.lessons);
  lastCloudUpdatedAt=textValue(row.updated_at)||lastCloudUpdatedAt;
  render();
  queueNativeAlarmSync(true);
  setSync("saved",message);
  return true;
}
function handleRemoteRow(row){
  if(pendingScheduleConflict||!row||!currentUser||row.user_id!==currentUser.id||saveInFlight||!remoteRowIsNewer(row))return;
  if(isDrawerVisible()){
    if(pendingRemoteRow&&pendingRemoteRow.user_id===row.user_id){
      const incoming=Date.parse(textValue(row.updated_at)),queued=Date.parse(textValue(pendingRemoteRow.updated_at));
      if(Number.isFinite(incoming)&&Number.isFinite(queued)&&incoming<queued)return;
    }
    pendingRemoteRow=row;
    setSync("saving","تحديث جديد ينتظر");
    return;
  }
  applyRemoteRow(row,"تم التحديث من جهاز آخر");
}
function flushPendingRemote(){
  if(pendingScheduleConflict||saveInFlight||!pendingRemoteRow||isDrawerVisible())return;
  const row=pendingRemoteRow;
  pendingRemoteRow=null;
  if(!applyRemoteRow(row,"تم التحديث من جهاز آخر"))setSync("saved","البيانات محدّثة");
}
function stopRealtime(){
  if(realtimeChannel&&cloud)cloud.removeChannel(realtimeChannel);
  realtimeChannel=null;
  pendingRemoteRow=null;
}
function startRealtime(user){
  stopRealtime();
  if(!cloud||!user)return;
  realtimeChannel=cloud
    .channel(`mawaeidi-sync-${user.id}`)
    .on("postgres_changes",{
      event:"*",schema:"public",table:"mawaeidi_data",filter:`user_id=eq.${user.id}`
    },payload=>{
      if(payload.eventType==="DELETE"){
        refreshFromCloud(true);
        return;
      }
      handleRemoteRow(payload.new);
    })
    .on("postgres_changes",{
      event:"*",schema:"public",table:WORLD_CLOCK_SETTINGS_TABLE,filter:`user_id=eq.${user.id}`
    },payload=>{
      if(payload.eventType==="DELETE"){refreshWorldClockFromCloud();return}
      if(currentUser?.id===user.id&&cloudReady&&!worldClockBusy){
        try{setWorldClockServerRow(payload.new,user.id)}catch(error){console.warn("World clock sync payload rejected.",error)}
      }
    })
    .subscribe(status=>{
      if(status==="SUBSCRIBED"&&cloudReady&&!saveInFlight&&!refreshInFlight&&!pendingRemoteRow&&!pendingScheduleConflict)setSync("saved","متزامن سحابيًا");
      if((status==="CHANNEL_ERROR"||status==="TIMED_OUT")&&currentUser?.id===user.id)setSync("error","اضغط للتحديث");
    });
}
async function refreshFromCloud(silent=false){
  if(pendingScheduleConflict){if(!silent)showScheduleConflict();return false}
  if(currentSection==="world"&&currentUser&&cloudReady)return refreshWorldClockFromCloud();
  if(currentSection==="students"&&currentUser&&cloudReady)return studentsWorkspace.refresh();
  if(!cloud||!currentUser||!cloudReady){
    if(!silent)alert("لم يكتمل الاتصال بحسابك بعد.");
    return false;
  }
  if(refreshInFlight||saveInFlight||backupInFlight)return false;
  if(isDrawerVisible()){
    if(!silent)alert("احفظ التعديل المفتوح أو أغلقه أولًا، ثم حدّث المواعيد.");
    return false;
  }
  if(!navigator.onLine){
    setSync("error","غير متصل بالإنترنت");
    if(!silent)alert("لا يوجد اتصال بالإنترنت حاليًا.");
    return false;
  }
  const ownerId=currentUser.id,sequence=sessionSequence;
  refreshInFlight=true;
  setSync("saving","جارٍ التحديث");
  try{
    const {data,error}=await cloud.from("mawaeidi_data")
      .select("user_id,lessons,updated_at")
      .eq("user_id",ownerId)
      .maybeSingle();
    if(sequence!==sessionSequence||currentUser?.id!==ownerId||!cloudReady||saveInFlight||backupInFlight||pendingScheduleConflict)return false;
    if(error)throw error;
    if(data&&isDrawerVisible()&&data.user_id===ownerId&&Array.isArray(data.lessons)&&remoteRowIsNewer(data)){
      handleRemoteRow(data);
      return true;
    }
    if(data&&applyRemoteRow(data,"تم تحديث المواعيد"))return true;
    if(currentSection==="attendance")attendanceWorkspace?.refresh();
    setSync("saved","البيانات محدّثة");
    return true;
  }catch(error){
    if(sequence!==sessionSequence||currentUser?.id!==ownerId||!cloudReady||saveInFlight||backupInFlight||pendingScheduleConflict)return false;
    console.error("تعذّر تحديث مواعيدي من السحابة.",error);
    setSync("error","تعذّر التحديث");
    if(!silent)alert("تعذّر تحديث المواعيد. تحقق من الإنترنت وحاول مرة أخرى.");
    return false;
  }finally{
    refreshInFlight=false;
  }
}
function syncOneTimeEvents(){
  if(document.visibilityState==="visible"&&navigator.onLine)void eventsWorkspace?.refresh();
}
function requestAutoRefresh(){
  if(document.visibilityState!=="visible"||backupInFlight||!currentUser||!cloudReady||!navigator.onLine)return;
  const now=Date.now();
  if(now-lastAutoRefreshAt<AUTO_REFRESH_THROTTLE_MS)return;
  lastAutoRefreshAt=now;
  window.MawaeidiV2?.refreshStudents?.();
  if(currentSection==="world"){
    refreshWorldClockFromCloud();
  }else{
    refreshFromCloud(true);
    refreshWorldClockFromCloud();
  }
}
function finishAuthBootstrap(){document.body.classList.remove("auth-pending")}
function showAuth(){
  document.getElementById("authGate").classList.remove("hidden");
  document.body.classList.remove("checking-view");
  finishAuthBootstrap();
  const target=authMode==="update"?document.getElementById("authPassword"):document.getElementById("authEmail");
  target.focus();
}
function hideAuth(){
  document.getElementById("nativeSessionRetry")?.remove();
  document.getElementById("authGate").classList.add("hidden");
  finishAuthBootstrap();
}
function setAuthMode(mode){
  document.getElementById("nativeSessionRetry")?.remove();
  authMode=["signin","recover","update"].includes(mode)?mode:"signin";
  const signin=authMode==="signin",recover=authMode==="recover",update=authMode==="update";
  const title=signin?"تسجيل الدخول":recover?"استعادة كلمة المرور":"تعيين كلمة مرور جديدة";
  const intro=signin?"ادخل إلى جدولك المحفوظ وافتحه من أي جهاز.":recover?"اكتب بريد حسابك، وسنرسل إليك رابطًا آمنًا لتغيير كلمة المرور.":"اكتب كلمة مرور جديدة لحسابك، ثم أكّدها.";
  document.getElementById("authTitle").textContent=title;
  document.getElementById("authIntro").textContent=intro;
  document.getElementById("authEmailField").hidden=update;
  document.getElementById("authPasswordField").hidden=recover;
  document.getElementById("authConfirmField").hidden=!update;
  document.getElementById("authForgot").hidden=!signin;
  document.getElementById("authSwitch").hidden=!recover;
  document.getElementById("authPasswordLabel").textContent=update?"كلمة المرور الجديدة":"كلمة المرور";
  document.getElementById("authPassword").autocomplete=signin?"current-password":"new-password";
  document.getElementById("authSubmit").textContent=signin?"تسجيل الدخول":recover?"إرسال رابط الاستعادة":"حفظ كلمة المرور الجديدة";
  document.getElementById("authSwitch").textContent="العودة إلى تسجيل الدخول";
  document.getElementById("authPassword").value="";
  document.getElementById("authConfirm").value="";
  setAuthMessage("");
}
function handleAuthSwitch(){setAuthMode("signin");showAuth()}
let resetMailReady=null;
async function passwordResetMailReady(){
  if(resetMailReady!==null)return resetMailReady;
  try{
    const meta=cloud&&typeof cloud.meta==="function"?await cloud.meta():null;
    resetMailReady=Boolean(meta&&meta.mail_ready);
  }catch{
    resetMailReady=false;
  }
  return resetMailReady;
}
const resetMailUnavailable="استعادة كلمة المرور بالإيميل غير مفعّلة على السيرفر حاليًا. اطلب من المعلم إعادة تعيين كلمة المرور من لوحة الحسابات ثم سجّل الدخول بالكلمة الجديدة.";
function startPasswordRecovery(){
  setAuthMode("recover");
  showAuth();
  passwordResetMailReady().then(ready=>{
    if(ready||authMode!=="recover")return;
    document.getElementById("authIntro").textContent=resetMailUnavailable;
  });
}
function enterPasswordUpdate(user){
  recoveryUser=user||null;
  recoveryLinkDetected=false;
  setAuthMode("update");
  showAuth();
  setAuthMessage("تم التحقق من رابط الاستعادة. اختر كلمة مرور جديدة.");
  const cleanUrl=authRedirectUrl();
  if(cleanUrl&&history.replaceState)history.replaceState({},document.title,cleanUrl);
}
function setAuthBusy(busy){
  ["authSubmit","authSwitch","authForgot"].forEach(id=>{document.getElementById(id).disabled=busy});
}
function authRedirectUrl(){
  return location.protocol==="http:"||location.protocol==="https:"
    ?location.href.split(/[?#]/)[0]
    :undefined;
}
function signInLockedText(error){
  const minutes=Math.max(1,Math.min(60,Number(error?.details?.retry_minutes)||15));
  return "محاولات دخول خاطئة كثيرة لهذا البريد. انتظر "+minutes+" دقيقة ثم حاول مرة أخرى، أو استخدم «نسيت كلمة المرور؟» لتعيين كلمة جديدة.";
}
async function submitAuth(){
  if(!cloud){setAuthMessage("تعذّر تحميل خدمة الحساب. تحقق من اتصال الإنترنت ثم حدّث الصفحة.",true);return}
  const mode=authMode;
  const email=document.getElementById("authEmail").value.trim();
  const password=document.getElementById("authPassword").value;
  const confirmPassword=document.getElementById("authConfirm").value;
  if(mode!=="update"&&(!email||!email.includes("@"))){setAuthMessage("اكتب بريدًا إلكترونيًا صحيحًا.",true);return}
  if(mode!=="recover"&&password.length<6){setAuthMessage("يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.",true);return}
  if(mode==="update"&&password!==confirmPassword){setAuthMessage("كلمتا المرور غير متطابقتين.",true);return}
  setAuthBusy(true);
  setAuthMessage(mode==="signin"?"جارٍ تسجيل الدخول…":mode==="recover"?"جارٍ إرسال رابط الاستعادة…":"جارٍ حفظ كلمة المرور الجديدة…");
  try{
    if(mode==="signin"){
      const {data,error}=await cloud.auth.signInWithPassword({email,password});
      if(error)throw error;
      await activateSession(data.user);
    }else if(mode==="recover"){
      if(!await passwordResetMailReady()){
        setAuthMessage(resetMailUnavailable,true);
        return;
      }
      const redirect=authRedirectUrl();
      const options=redirect?{redirectTo:redirect}:undefined;
      const {error}=await cloud.auth.resetPasswordForEmail(email,options);
      if(error)throw error;
      setAuthMessage("إن كان هذا البريد مسجّلًا، فستصلك رسالة الاستعادة خلال دقائق. افحص البريد غير المرغوب أيضًا.");
    }else{
      const {data,error}=await cloud.auth.updateUser({password});
      if(error)throw error;
      setAuthMessage("تم تغيير كلمة المرور بنجاح. جارٍ فتح جدولك…");
      await new Promise(resolve=>setTimeout(resolve,650));
      await activateSession(data.user||recoveryUser);
      recoveryUser=null;
      if(cloudReady)setSync("saved","تم تحديث كلمة المرور");
    }
  }catch(error){
    console.error("تعذّر إكمال عملية الحساب.",error);
    const locked=mode==="signin"&&(error?.status===429||error?.code==="too_many_attempts");
    const errorMessage=locked?signInLockedText(error):mode==="signin"?"البريد أو كلمة المرور غير صحيحين.":mode==="recover"?"تعذّر إرسال رابط الاستعادة الآن. انتظر قليلًا ثم حاول مرة أخرى.":"تعذّر تغيير كلمة المرور. اطلب رابط استعادة جديدًا ثم حاول مرة أخرى.";
    setAuthMessage(errorMessage,true);
  }finally{
    setAuthBusy(false);
  }
}
async function activateSession(user){
  if(!user||!cloud)return;
  if(loadingUserId===user.id)return;
  if(currentUser?.id===user.id&&cloudReady){if(!realtimeChannel)startRealtime(user);hideAuth();refreshNotificationMenuStatus();offerPushRenewal(user.id);if(!worldClockSettings)initializeWorldClockForUser(user,sessionSequence).catch(error=>console.warn("Clock sync retry failed.",error));if(currentSection==="students")studentsWorkspace.activate(user);return}
  stopRealtime();
  resetScheduleConflict();
  lastCloudUpdatedAt=null;
  lastCloudLessons=null;
  loadingUserId=user.id;
  const sequence=++sessionSequence;
  resetStudentWorkspace();
  resetWorldClockSync();
  currentUser=user;
  cloudReady=false;
  window.MawaeidiV2?.prepareSession();
  setAuthMessage("جارٍ تحميل جدولك…");
  setSync("saving","جارٍ التحميل");
  try{
    const {data,error}=await cloud.from("mawaeidi_data")
      .select("lessons,updated_at")
      .eq("user_id",user.id)
      .maybeSingle();
    if(error)throw error;
    if(sequence!==sessionSequence)return;
    if(data&&!Array.isArray(data.lessons))throw new Error("invalid_remote_schedule");
    lessons=normalizeLessons(data?.lessons||[]);
    lastCloudLessons=data?cloneBackupValue(data.lessons):null;
    lastCloudUpdatedAt=textValue(data?.updated_at)||null;
    // «ادخل حسابه» من لوحة الإدارة: للقراية بس، فمفيش حفظ أول مرة ولا نقل حصص من الجهاز.
    const viewOnly=!!window.MawaeidiBackend?.view;
    let needsInitialSave=!data&&!viewOnly;

    const migrationKey=MIGRATION_KEY_PREFIX+user.id;
    const localLessons=viewOnly?null:loadLocalLessons();
    if(!lessons.length&&localLessons?.length&&!localStorage.getItem(migrationKey)){
      const importLocal=confirm(`وجدت ${localLessons.length} حصة محفوظة على هذا الجهاز، وقد تشمل بيانات تجريبية. هل تريد نقلها إلى حسابك؟`);
      localStorage.setItem(migrationKey,importLocal?"imported":"skipped");
      if(importLocal){lessons=localLessons;needsInitialSave=true}
    }

    cloudReady=true;
    if(needsInitialSave){
      const saved=await persist(true);
      if(!saved&&!pendingScheduleConflict)throw new Error("initial cloud save failed");
    }
    try{await initializeWorldClockForUser(user,sequence)}
    catch(error){console.warn("World clock settings could not be loaded.",error)}
    if(sequence!==sessionSequence||currentUser?.id!==user.id)return;
    render();
    hideAuth();
    if(pendingScheduleConflict)showScheduleConflict();
    else setSync("saved","محفوظ سحابيًا");
    startRealtime(user);
    void eventsWorkspace?.refresh(true);
    queueNativeAlarmSync(true);
    refreshNotificationMenuStatus();
    offerPushRenewal(user.id);
    if(currentSection==="students")await studentsWorkspace.activate(user);
  }catch(error){
    console.error("تعذّر تحميل جدول مواعيدي.",error);
    cloudReady=false;
    stopRealtime();
    showAuth();
    if(window.MawaeidiNative?.isNative) showNativeSessionRetry("تعذّر تحميل جدولك. سنعيد الاتصال بحسابك دون إدخال كلمة المرور.");
    else setAuthMessage("تعذّر تحميل جدولك. تحقق من الإنترنت ثم أعد المحاولة.",true);
    setSync("error","تعذّر الاتصال");
  }finally{
    if(sequence===sessionSequence)loadingUserId=null;
  }
}
async function logout(){
  if(!cloud)return;
  if(backupInFlight){alert("انتظر انتهاء عملية النسخ الاحتياطي أو الاستعادة قبل تسجيل الخروج.");return}
  if(saveInFlight){alert("انتظر انتهاء حفظ الجدول قبل تسجيل الخروج.");return}
  if(pendingScheduleConflict&&!pendingScheduleConflict.downloaded){showScheduleConflict();return}
  closeDataMenu();
  await disableNotifications(true);
  const {error}=await cloud.auth.signOut();
  if(error){alert("تعذّر تسجيل الخروج. حاول مرة أخرى.");return}
  stopRealtime();
  resetScheduleConflict();
  sessionSequence++;
  resetStudentWorkspace();
  resetWorldClockSync();
  loadingUserId=null;currentUser=null;cloudReady=false;lessons=[];editingId=null;lastCloudUpdatedAt=null;lastCloudLessons=null;
  closeDrawer();closeToolDialog();render();showAuth();
  setAuthMessage("تم تسجيل الخروج.");
}
async function persist(silent=false,attendanceChange=null){
  if(!cloud||!currentUser||!cloudReady){
    if(!silent)alert("لم يكتمل الاتصال بحسابك بعد.");
    return false;
  }
  if(pendingScheduleConflict){showScheduleConflict();return false}
  if(saveInFlight){
    if(!silent)alert("هناك عملية حفظ جارية. انتظر اكتمالها قبل أي تعديل آخر.");
    return false;
  }
  const ownerId=currentUser.id,sequence=sessionSequence;
  const draft=cloneBackupValue(lessons);
  const expected=lastCloudLessons===null?null:cloneBackupValue(lastCloudLessons);
  saveInFlight=true;
  setSync("saving","جارٍ الحفظ");
  try{
    if(!window.MawaeidiScheduleSync)throw new Error("schedule_guard_unavailable");
    const client=attendanceChange?{
      rpc:(_name,args)=>cloud.rpc("mawaeidi_save_schedule_with_attendance",{
        ...args,p_lesson_id:attendanceChange.lessonId,p_name:attendanceChange.name,
        p_enabled:attendanceChange.enabled,p_existing_lesson:attendanceChange.existing
      })
    }:cloud;
    const result=await window.MawaeidiScheduleSync.save(client,expected,draft);
    if(sequence!==sessionSequence||currentUser?.id!==ownerId)return false;
    if(result.status==="conflict"){
      pendingScheduleConflict={userId:ownerId,draft,downloaded:false};
      showScheduleConflict();
      return false;
    }
    lastCloudLessons=cloneBackupValue(draft);
    lastCloudUpdatedAt=result.updatedAt;
    setSync("saved","تم الحفظ دون تعارض");
    queueNativeAlarmSync(true);
    return true;
  }catch(error){
    console.error("تعذّر الحفظ المحمي لمواعيدي.",error);
    const missing=/schedule_guard_unavailable|PGRST202|42883|function .* does not exist/i.test(
      String(error?.code||"")+" "+String(error?.message||""));
    if(sequence!==sessionSequence||currentUser?.id!==ownerId)return false;
    pendingScheduleConflict={userId:ownerId,draft,downloaded:false,reason:missing?"guard_unavailable":"unconfirmed"};
    showScheduleConflict();
    return false;
  }finally{saveInFlight=false}
}
