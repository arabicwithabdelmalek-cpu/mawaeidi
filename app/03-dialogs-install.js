// مواعيدي — نوافذ الأدوات، وتثبيت التطبيق (PWA) وتسجيل الـ service worker.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function openToolDialog(title,intro,content){
  const backdrop=document.getElementById("toolBackdrop");
  const previousFocus=document.activeElement;
  if(!backdrop.classList.contains("show")){
    // A tool opened from the collapsing <details> menu should return to its summary.
    const menu=document.getElementById("dataMenu");
    toolReturnFocus=menu?.contains(previousFocus)?menu.querySelector("summary"):previousFocus;
  }
  closeDataMenu();
  document.getElementById("toolTitle").textContent=title;
  document.getElementById("toolIntro").textContent=intro||"";
  document.getElementById("toolBody").innerHTML=content||"";
  backdrop.classList.add("show");
  backdrop.setAttribute("aria-hidden","false");
  document.body.classList.add("drawer-open");
  requestAnimationFrame(()=>{
    if(backdrop.classList.contains("show"))document.getElementById("toolDialog").focus({preventScroll:true});
  });
}
function closeToolDialog(event){
  const backdrop=document.getElementById("toolBackdrop");
  if(event&&event.target!==backdrop)return;
  if(!backdrop.classList.contains("show"))return;
  backdrop.classList.remove("show");
  backdrop.setAttribute("aria-hidden","true");
  document.body.classList.remove("drawer-open");
  activeSessionContext=null;
  activeWeekMoveContext=null;
  pendingBackupRestorePlan=null;
  syncWorldClockTimer();
  const requestedFocus=toolReturnFocus;
  toolReturnFocus=null;
  const toolsSummary=document.querySelector("#dataMenu > summary");
  const returnTarget=requestedFocus?.isConnected
      &&!requestedFocus.closest("[hidden],details:not([open])")
      &&!requestedFocus.hidden
    ?requestedFocus:toolsSummary;
  requestAnimationFrame(()=>{
    if(!backdrop.classList.contains("show"))returnTarget?.focus({preventScroll:true});
  });
  setTimeout(flushPendingRemote,0);
}
function refreshInstallAction(){
  const action=document.getElementById("installAction");
  if(action)action.hidden=nativeAlarmAvailable()||isStandalone();
}
async function registerAppWorker(){
  if(nativeAlarmAvailable())return null;
  if(!("serviceWorker" in navigator))return null;
  const safeOrigin=location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1";
  if(!safeOrigin)return null;
  try{
    serviceWorkerRegistration=await navigator.serviceWorker.register("./sw.js",{scope:"./"});
    return serviceWorkerRegistration;
  }catch(error){
    console.warn("تعذّر تسجيل خدمة تطبيق مواعيدي.",error);
    return null;
  }
}
async function installApp(){
  closeDataMenu();
  if(isStandalone()){
    openToolDialog("مواعيدي مُثبّت","التطبيق يعمل الآن في وضع الشاشة الكاملة.",'<div class="tool-card"><h3>التثبيت مكتمل</h3><p>ستجد أيقونة مواعيدي بين تطبيقات الهاتف، ويمكنك فتحه مباشرة منها.</p></div>');
    return;
  }
  if(deferredInstallPrompt){
    const prompt=deferredInstallPrompt;
    deferredInstallPrompt=null;
    await prompt.prompt();
    const choice=await prompt.userChoice;
    if(choice?.outcome==="accepted")refreshInstallAction();
    else refreshInstallAction();
    return;
  }
  const help=isIOS()
    ?'<div class="tool-card"><h3>على iPhone أو iPad</h3><p>افتح الموقع في Safari، واضغط زر المشاركة، ثم اختر «إضافة إلى الشاشة الرئيسية» وبعدها «إضافة».</p><div class="install-help">بعد الإضافة افتح مواعيدي من أيقونته. تنبيهات الويب تحتاج تفعيل خدمة الإشعارات على الخادم؛ راجع حالة الخدمة من «الأدوات ← التنبيهات».</div></div>'
    :'<div class="tool-card"><h3>تثبيت التطبيق</h3><p>افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». إن لم يظهر الخيار، حدّث الصفحة مرة واحدة ثم افتح القائمة مجددًا.</p></div>';
  openToolDialog("تثبيت مواعيدي","خطوة واحدة تضع أيقونة التطبيق على هاتفك.",help);
}
