// مواعيدي — إشعارات الويب: الإذن، الاشتراك، الحفظ، والاختبار.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function urlBase64ToUint8Array(value){
  const padding="=".repeat((4-value.length%4)%4);
  const base64=(value+padding).replace(/-/g,"+").replace(/_/g,"/");
  const raw=atob(base64);
  return Uint8Array.from([...raw].map(char=>char.charCodeAt(0)));
}
function notificationSupport(){
  if(nativeAlarmAvailable())return true;
  return "Notification" in window&&"serviceWorker" in navigator&&"PushManager" in window;
}
async function getAppWorker(){
  if(!("serviceWorker" in navigator))return null;
  if(!serviceWorkerRegistration)await registerAppWorker();
  try{
    const ready=await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_,reject)=>setTimeout(()=>reject(new Error("service_worker_timeout")),8000))
    ]);
    serviceWorkerRegistration=ready;
    return ready;
  }catch{
    return serviceWorkerRegistration?.active?serviceWorkerRegistration:null;
  }
}
function updateNotificationMenuStatus(enabled){
  const status=document.getElementById("notificationMenuStatus");
  if(!status)return;
  status.textContent=enabled?"مفعّلة":"غير مفعّلة";
  status.classList.toggle("on",Boolean(enabled));
}
async function refreshNotificationMenuStatus(){
  if(nativeAlarmAvailable()){
    const state=await window.MawaeidiNative.getAlarmState();
    const enabled=Boolean(state.available&&state.enabled&&state.notificationsAllowed);
    updateNotificationMenuStatus(enabled);
    return enabled;
  }
  if(!currentUser||!notificationSupport()){updateNotificationMenuStatus(false);return false}
  try{
    const registration=await getAppWorker();
    const subscription=await registration?.pushManager.getSubscription();
    let enabled=Notification.permission==="granted"&&Boolean(subscription);
    if(enabled&&cloud&&currentUser){
      const {data,error}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE)
        .select("id")
        .eq("user_id",currentUser.id)
        .eq("endpoint",subscription.endpoint)
        .maybeSingle();
      if(error)throw error;
      enabled=Boolean(data);
    }
    updateNotificationMenuStatus(enabled);
    return enabled;
  }catch{
    updateNotificationMenuStatus(false);
    return false;
  }
}
function notificationSettingsMarkup({supported,configured,requiresInstall=false,permission,enabled,leads=DEFAULT_NOTIFICATION_LEADS,error=""}){
  if(requiresInstall)return '<div class="tool-status">لتفعيل إشعارات الحصص على الآيفون: افتح مواعيدي في Safari ← مشاركة ← إضافة إلى الشاشة الرئيسية، ثم افتح مواعيدي من الأيقونة واضغط «تفعيل التنبيهات».</div><div class="tool-actions"><button type="button" class="tool-primary" onclick="installApp()">عرض طريقة التثبيت</button></div>';
  if(!supported)return '<div class="tool-status error">جهازك لا يدعم إشعارات الويب في هذا الوضع. على iPhone تحتاج iOS 16.4 أو أحدث، وأن تفتح مواعيدي من أيقونة الشاشة الرئيسية.</div>';
  if(!configured)return '<div class="tool-status">الميزة مجهّزة في النسخة المحلية، وستصبح قابلة للتفعيل بعد اعتماد التحديث وإضافة مفتاح التنبيهات الآمن.</div><div class="tool-card"><h3>كيف ستعمل؟</h3><p>بعد النشر ستضغط «تفعيل التنبيهات» مرة واحدة على كل جهاز، وستصلك الرسالة قبل الحصة حتى إن كان التطبيق مغلقًا.</p></div>';
  const leadValues=normalizeNotificationLeads(leads);
  const statusClass=error?"error":enabled?"on":"";
  const statusText=error|| (enabled?"التنبيهات مفعّلة على هذا الجهاز.":permission==="denied"?"المتصفح حظر التنبيهات. اسمح بها من إعدادات الموقع ثم أعد المحاولة.":"التنبيهات غير مفعّلة على هذا الجهاز.");
  return `<div class="tool-status ${statusClass}">${esc(statusText)}</div>
    <div class="tool-card">
      <h3>مواعيد التنبيه الافتراضية</h3>
      <p>اختر من تنبيه إلى خمسة لكل حصة. ويمكنك تخصيص أي حصة من نافذة تعديلها.</p>
      <div class="notification-leads" id="notificationLeadChoices" data-enabled="${enabled?"true":"false"}">${notificationLeadChoices(leadValues)}</div>
      <div class="notification-features" aria-label="خصائص التنبيه">
        <span class="notification-feature">صوت النظام</span>
        <span class="notification-feature">اهتزاز عند دعمه</span>
        <span class="notification-feature">يعمل والتطبيق مغلق</span>
      </div>
      <div class="tool-actions">
        <button type="button" class="${enabled?"tool-danger":"tool-primary"}" id="notificationToggle" onclick="${enabled?"disableNotifications()":"enableNotifications()"}">${enabled?"إيقاف التنبيهات":"تفعيل التنبيهات"}</button>
        ${enabled?'<button type="button" class="tool-secondary" id="notificationTest" onclick="testNotificationNow()">اختبار إشعار على الجهاز</button><button type="button" class="tool-secondary" id="notificationServerTest" onclick="testNotificationFromServer()">اختبار إشعار من الخادم</button>':""}
      </div>
      <p class="install-help">اختبار الجهاز يُظهر إشعارًا محليًا؛ واختبار الخادم يرسل تنبيهًا فعليًا عبر الإنترنت إلى نفس الجهاز. على iPhone يجب استخدام مواعيدي المُثبت من الشاشة الرئيسية (iOS 16.4 أو أحدث). الصوت هو صوت إشعارات الجهاز، وقد يمنعه الوضع الصامت أو «التركيز»؛ وليس منبّهًا مستمر الرنين.</p>
    </div>`;
}
function nativePermissionCard(label,description,allowed,action=""){
  const stateClass=allowed?"ok":"warn",stateText=allowed?"جاهز":"يحتاج إذنًا";
  return `<div class="native-alarm-check ${stateClass}"><strong>${esc(label)} · ${stateText}</strong><span>${esc(description)}</span>${!allowed&&action?`<button type="button" class="tool-secondary" onclick="${action}">فتح الإعداد</button>`:""}</div>`;
}
function nativeNotificationSettingsMarkup(state){
  const enabled=Boolean(state?.enabled),available=state?.available!==false,leads=savedNotificationLeads();
  if(!available)return '<div class="tool-status error">تعذّر الاتصال بخدمة المنبّه داخل التطبيق. أغلق التطبيق وافتحه ثم حاول مرة أخرى.</div>';
  const ready=Boolean(state.notificationsAllowed&&state.exactAlarmAllowed);
  const summary=enabled&&ready
    ?`المنبّه الحقيقي مفعّل، ويوجد ${Number(state.pendingCount||0)} تنبيهًا مجدولًا على هذا الهاتف.`
    :enabled?"تم تشغيل المنبّه، لكن يلزم إكمال أذونات النظام ليعمل في موعده بدقة.":"المنبّه الحقيقي غير مفعّل على هذا الهاتف.";
  return `<div class="native-alarm-status">
    <div class="tool-status ${enabled&&ready?"on":enabled?"":""}">${esc(summary)}</div>
    <div class="tool-card">
      <h3>مواعيد المنبّه الافتراضية</h3>
      <p>اختر من منبّه إلى خمسة لكل حصة. ويمكنك تخصيص أي حصة من نافذة تعديلها.</p>
      <div class="notification-leads" id="notificationLeadChoices" data-enabled="${enabled?"true":"false"}">${notificationLeadChoices(leads)}</div>
      <div class="notification-features" aria-label="خصائص المنبّه">
        <span class="notification-feature">صوت منبّه متكرر</span>
        <span class="notification-feature">يوقظ الشاشة</span>
        <span class="notification-feature">إيقاف أو غفوة</span>
      </div>
    </div>
    <section class="native-alarm-tone" aria-label="نغمة منبّه الحصص">
      <h3>صوت المنبّه على هذا الهاتف</h3>
      <div class="native-alarm-tone-name" aria-live="polite">${esc(state.soundTitle||"نغمة المنبّه الافتراضية")}</div>
      ${state.alarmVolumeMuted?'<p class="tool-status error">صوت المنبّه على الهاتف مضبوط على صفر. ارفعه من إعدادات الصوت.</p>':""}
      <button type="button" id="chooseNativeAlarmTone" onclick="chooseNativeAlarmTone(this)">اختيار نغمة من الهاتف</button>
      <p>اختر نغمة من أصوات المنبّه الموجودة على جهازك. سيتم استخدامها في كل الحصص، حتى عند غلق التطبيق. ويمكن اختبارها من الزر أسفل الصفحة.</p>
    </section>
    <div class="native-alarm-grid">
      ${nativePermissionCard("الإشعارات","لعرض المنبّه وأزرار الإيقاف والغفوة.",Boolean(state.notificationsAllowed),"openNativeNotificationSettings()")}
      ${nativePermissionCard("المنبّه الدقيق","ليعمل في الدقيقة المحددة حتى أثناء وضع توفير البطارية.",Boolean(state.exactAlarmAllowed),"openNativeExactAlarmSettings()")}
      ${nativePermissionCard("شاشة القفل","لإظهار شاشة المنبّه كاملة عند قفل الهاتف.",Boolean(state.fullScreenAllowed),"openNativeFullScreenSettings()")}
      ${nativePermissionCard("البطارية","اختياري؛ يقلل احتمال تأخير المنبّه في بعض الهواتف.",Boolean(state.batteryOptimizationIgnored),"openNativeBatterySettings()")}
    </div>
    <div class="native-alarm-actions">
      <button type="button" class="${enabled?"tool-danger":"tool-primary"}" id="notificationToggle" onclick="${enabled?"disableNotifications()":"enableNotifications()"}">${enabled?"إيقاف المنبّه":"تفعيل المنبّه"}</button>
      <button type="button" class="tool-secondary" id="notificationTest" onclick="testNotificationNow()">اختبار بعد 10 ثوانٍ</button>
    </div>
    <p class="install-help">بعد التفعيل تُحفظ المنبّهات على الهاتف نفسه، لذلك تعمل دون إنترنت. ويُعاد ترتيبها تلقائيًا عند فتح التطبيق أو وصول تعديل أثناء تشغيله.</p>
  </div>`;
}
async function renderNativeNotificationSettings(){
  const body=document.getElementById("toolBody");if(!body)return;
  const state=await window.MawaeidiNative.getAlarmState();
  if(document.getElementById("toolBackdrop").classList.contains("show"))body.innerHTML=nativeNotificationSettingsMarkup(state);
  updateNotificationMenuStatus(Boolean(state.available&&state.enabled&&state.notificationsAllowed));
}
async function chooseNativeAlarmTone(button){
  if(!window.MawaeidiNative?.isNative)return;
  if(button){button.disabled=true;button.textContent="جارٍ فتح نغمات الهاتف…"}
  try{
    const result=await window.MawaeidiNative.chooseAlarmTone();
    if(result?.changed)window.MawaeidiAlarm?.setMain("phone");
    if(result?.changed&&document.getElementById("toolBackdrop")?.classList.contains("show")){
      await renderNativeNotificationSettings();
    }else if(button){
      button.disabled=false;button.textContent="اختيار نغمة من الهاتف";
    }
  }catch(error){
    console.error("تعذّر تغيير نغمة منبّه مواعيدي",error);
    if(button){button.disabled=false;button.textContent="اختيار نغمة من الهاتف"}
    const area=document.querySelector(".native-alarm-tone p");
    if(area)area.textContent="تعذّر اختيار النغمة. جرّب مرة أخرى، وتأكد من توفر تطبيق نغمات على الهاتف.";
  }
}
async function openNativeExactAlarmSettings(){await window.MawaeidiNative.openExactAlarmSettings()}
async function openNativeFullScreenSettings(){await window.MawaeidiNative.openFullScreenSettings()}
async function openNativeNotificationSettings(){await window.MawaeidiNative.openNotificationSettings()}
async function openNativeBatterySettings(){await window.MawaeidiNative.openBatterySettings()}
async function readNotificationState(){
  const base={supported:notificationSupport(),configured:vapidKeyIsConfigured(),requiresInstall:isIOS()&&!isStandalone(),permission:"default",enabled:false,leads:savedNotificationLeads(),error:""};
  if(!base.supported||base.requiresInstall)return base;
  base.permission=Notification.permission;
  try{
    const registration=await getAppWorker();
    const subscription=await registration?.pushManager.getSubscription();
    base.enabled=false;
    if(base.permission==="granted"&&subscription&&cloud&&currentUser){
      const {data,error}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE)
        .select("lead_minutes,lead_minutes_list")
        .eq("user_id",currentUser.id)
        .eq("endpoint",subscription.endpoint)
        .maybeSingle();
      if(error)throw error;
      base.enabled=Boolean(data);
      if(base.enabled)base.leads=rememberNotificationLeads(data?.lead_minutes_list?.length?data.lead_minutes_list:data?.lead_minutes?[data.lead_minutes]:[]);
    }
  }catch(error){
    console.warn("تعذّر قراءة إعداد التنبيهات.",error);
    base.error="تعذّر قراءة إعداد التنبيهات. تحقق من الإنترنت ثم حاول مرة أخرى.";
  }
  return base;
}
async function openNotificationSettings(){
  closeDataMenu();
  if(!currentUser||!cloudReady){alert("انتظر حتى يكتمل تحميل حسابك ثم حاول مرة أخرى.");return}
  if(nativeAlarmAvailable()){
    openToolDialog("منبّه الحصص","منبّه حقيقي مستقل على هذا الهاتف.",'<div class="tool-status">جارٍ قراءة إعدادات الهاتف…</div>');
    await renderNativeNotificationSettings();
    return;
  }
  openToolDialog("تنبيهات الحصص","إعداد مستقل لكل هاتف أو كمبيوتر.",'<div class="tool-status">جارٍ قراءة إعداد هذا الجهاز…</div>');
  const state=await readNotificationState();
  if(!document.getElementById("toolBackdrop").classList.contains("show"))return;
  document.getElementById("toolBody").innerHTML=notificationSettingsMarkup(state);
  updateNotificationMenuStatus(state.enabled);
}
function notificationFailureMessage(error,stage){
  if(!navigator.onLine)return "الجهاز غير متصل بالإنترنت. اتصل بالإنترنت ثم أعد المحاولة.";
  if(error?.message==="permission_denied"||Notification.permission==="denied"||error?.name==="NotAllowedError"){
    return "المتصفح حظر الإشعارات. افتح إعدادات هذا الموقع واجعل الإشعارات «سماح»، ثم أعد المحاولة.";
  }
  if(error?.message==="permission_dismissed")return "لم يتم منح الإذن. اضغط تفعيل ثم اختر «سماح» في رسالة المتصفح.";
  if(stage==="worker")return "تعذّر تشغيل خدمة التنبيهات داخل التطبيق. أغلق التطبيق وافتحه ثم حاول مرة أخرى.";
  if(stage==="subscribe"){
    if(error?.name==="InvalidAccessError")return "مفتاح خدمة التنبيهات غير صالح. يحتاج إعداد الموقع إلى تصحيح.";
    if(error?.name==="AbortError")return "تعذّر الاتصال بخدمة إشعارات المتصفح. تأكد أن إشعارات المتصفح مسموحة في نظام الجهاز.";
    return "المتصفح لم يتمكن من إنشاء اشتراك التنبيهات على هذا الجهاز.";
  }
  if(stage==="cloud"){
    if(error?.code==="23505")return "اشتراك هذا الجهاز مرتبط مسبقًا بحساب آخر.";
    if(error?.code==="42501")return "تم السماح بالإشعارات، لكن قاعدة البيانات رفضت حفظ اشتراك الجهاز.";
    return "تم السماح بالإشعارات، لكن تعذّر ربط هذا الجهاز بحسابك السحابي.";
  }
  return "تعذّر تفعيل التنبيهات على هذا الجهاز.";
}
async function storePushSubscription(subscription,leads){
  const json=subscription.toJSON();
  const normalizedLeads=normalizeNotificationLeads(leads);
  const payload={
    user_id:currentUser.id,
    endpoint:subscription.endpoint,
    p256dh:json.keys?.p256dh||"",
    auth_key:json.keys?.auth||"",
    timezone:SCHEDULE_TIMEZONE,
    lead_minutes:Math.min(...normalizedLeads),
    lead_minutes_list:normalizedLeads,
    updated_at:new Date().toISOString()
  };
  const {data:existing,error:lookupError}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE)
    .select("id")
    .eq("user_id",currentUser.id)
    .eq("endpoint",subscription.endpoint)
    .maybeSingle();
  if(lookupError)throw lookupError;
  if(existing?.id){
    const {error}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE)
      .update({
        p256dh:payload.p256dh,
        auth_key:payload.auth_key,
        timezone:payload.timezone,
        lead_minutes:payload.lead_minutes,
        lead_minutes_list:payload.lead_minutes_list,
        updated_at:payload.updated_at
      })
      .eq("user_id",currentUser.id)
      .eq("id",existing.id);
    if(error)throw error;
    return existing.id;
  }
  const {error}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE).insert(payload);
  if(error)throw error;
  return true;
}
// A subscription created with an older VAPID key is useless: the push service
// rejects sends whose key does not match, so renew it instead of reusing it.
function subscriptionUsesCurrentKey(subscription){
  try{
    const raw=subscription&&subscription.options&&subscription.options.applicationServerKey;
    if(!raw)return true;
    const current=urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
    const existing=new Uint8Array(raw);
    if(existing.length!==current.length)return false;
    for(let i=0;i<current.length;i+=1)if(existing[i]!==current[i])return false;
    return true;
  }catch(error){
    return true;
  }
}

// Every teacher who subscribed before the PocketBase cutover still has a
// browser subscription tied to the retired VAPID key, so nothing can ever be
// delivered to that device again. The server-side table is empty, so the only
// place the leftover shows up is the browser itself — detect it and ask for a
// one-tap renewal instead of letting the reminders die silently.
const PUSH_RENEWAL_PROMPT_KEY="mawaeidi.pushRenewalPromptAt";
const PUSH_RENEWAL_PROMPT_EVERY=3*24*60*60*1000;
async function stalePushSubscription(){
  if(!notificationSupport()||!vapidKeyIsConfigured())return null;
  if(isIOS()&&!isStandalone())return null;
  if(Notification.permission!=="granted")return null;
  try{
    const registration=await getAppWorker();
    const subscription=await registration?.pushManager.getSubscription();
    if(!subscription||subscriptionUsesCurrentKey(subscription))return null;
    return subscription;
  }catch(error){
    return null;
  }
}
async function offerPushRenewal(userId){
  if(window.MawaeidiBackend?.view)return;
  if(!currentUser||!cloudReady||userId!==currentUser.id)return;
  if(document.getElementById("toolBackdrop")?.classList.contains("show"))return;
  let last=0;
  try{last=Number(localStorage.getItem(PUSH_RENEWAL_PROMPT_KEY)||0)}catch{}
  if(last&&Date.now()-last<PUSH_RENEWAL_PROMPT_EVERY)return;
  if(!await stalePushSubscription())return;
  if(!currentUser||!cloudReady)return;
  try{localStorage.setItem(PUSH_RENEWAL_PROMPT_KEY,String(Date.now()))}catch{}
  openToolDialog("تفعيل التنبيهات من جديد","جهازك كان مرتبطًا بتنبيهات الحصص قبل تحديث خادم مواعيدي.",'<div class="tool-status error">تنبيهات الحصص متوقفة على هذا الجهاز حاليًا.</div><div class="tool-card"><h3>ليه ظهرت الرسالة؟</h3><p>تغيّر مفتاح خدمة التنبيهات عندما انتقلت مواعيدي إلى خادمها الجديد، فأصبح اشتراك هذا الجهاز القديم غير صالح، ومعناه أن التذكيرات لن تصلك حتى تفعّلها من جديد.</p><p>التفعيل يستغرق ثوانٍ، ويبقى محفوظًا بعد ذلك دون أي خطوة إضافية.</p></div><div class="tool-actions"><button type="button" class="tool-primary" id="notificationRenew" onclick="renewNotifications()">تفعيل التنبيهات الآن</button><button type="button" class="tool-secondary" onclick="closeToolDialog()">لاحقًا</button></div><p class="install-help">إن رفضت المتصفح طلب الإذن، اسمح بالإشعارات لمواعيدي من إعدادات الموقع ثم أعد المحاولة.</p>');
}
async function renewNotifications(){
  await enableNotifications();
}

async function enableNotifications(){
  if(window.MawaeidiBackend?.view)return;
  if(notificationBusy||!currentUser||!cloudReady)return;
  if(nativeAlarmAvailable()){
    notificationBusy=true;
    const button=document.getElementById("notificationToggle");if(button)button.disabled=true;
    const selected=checkedNotificationLeads("#notificationLeadChoices .notification-lead");
    rememberNotificationLeads(selected.length?selected:savedNotificationLeads());
    try{
      await window.MawaeidiNative.enableAlarms(nativeAlarmPayload());
      await renderNativeNotificationSettings();
    }catch(error){
      console.error("تعذّر تفعيل منبّه التطبيق.",error);
      const status=document.querySelector(".tool-status");
      if(status){status.className="tool-status error";status.textContent="تعذّر تفعيل المنبّه. اسمح بإشعارات التطبيق ثم حاول مرة أخرى."}
    }finally{notificationBusy=false;if(button)button.disabled=false}
    return;
  }
  if(!notificationSupport()||!vapidKeyIsConfigured()){await openNotificationSettings();return}
  notificationBusy=true;
  const button=document.getElementById("notificationToggle");if(button)button.disabled=true;
  const selected=checkedNotificationLeads("#notificationLeadChoices .notification-lead");
  const leads=rememberNotificationLeads(selected.length?selected:savedNotificationLeads());
  let stage="permission";
  try{
    const permission=await Notification.requestPermission();
    if(permission==="denied")throw new Error("permission_denied");
    if(permission!=="granted")throw new Error("permission_dismissed");
    stage="worker";
    const registration=await getAppWorker();
    if(!registration)throw new Error("service_worker_unavailable");
    stage="subscribe";
    let subscription=await registration.pushManager.getSubscription();
    if(subscription&&!subscriptionUsesCurrentKey(subscription)){
      try{await subscription.unsubscribe();}catch(error){}
      subscription=null;
    }
    if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
    stage="cloud";
    await storePushSubscription(subscription,leads);
    updateNotificationMenuStatus(true);
    await openNotificationSettings();
  }catch(error){
    console.error("تعذّر تفعيل التنبيهات.",{stage,name:error?.name,code:error?.code,message:error?.message});
    const state=await readNotificationState();
    state.leads=leads;
    state.error=notificationFailureMessage(error,stage);
    document.getElementById("toolBody").innerHTML=notificationSettingsMarkup(state);
  }finally{
    notificationBusy=false;
  }
}
async function saveNotificationLeads(changedInput){
  if(notificationBusy||!currentUser||!cloudReady)return;
  const choices=document.getElementById("notificationLeadChoices");
  let leads=checkedNotificationLeads("#notificationLeadChoices .notification-lead");
  const status=document.querySelector(".tool-status");
  if(!leads.length){
    if(changedInput)changedInput.checked=true;
    leads=checkedNotificationLeads("#notificationLeadChoices .notification-lead");
    if(status){status.className="tool-status error";status.textContent="اختر موعد تنبيه واحدًا على الأقل."}
    return;
  }
  if(leads.length>MAX_NOTIFICATION_LEADS){
    if(changedInput)changedInput.checked=false;
    leads=checkedNotificationLeads("#notificationLeadChoices .notification-lead");
    if(status){status.className="tool-status error";status.textContent="يمكن اختيار خمسة تنبيهات بحد أقصى."}
    return;
  }
  leads=rememberNotificationLeads(leads);
  if(nativeAlarmAvailable()){
    if(status){status.className="tool-status";status.textContent=`جارٍ حفظ المنبّه قبل ${notificationLeadsText(leads)}…`}
    await syncNativeAlarms(true);
    if(status){status.className="tool-status on";status.textContent=`تم الحفظ: المنبّه قبل ${notificationLeadsText(leads)}.`}
    return;
  }
  if(choices?.dataset.enabled!=="true"){
    if(status){status.className="tool-status";status.textContent=`سيتم التنبيه قبل ${notificationLeadsText(leads)} عند التفعيل.`}
    return;
  }
  notificationBusy=true;
  try{
    const registration=await getAppWorker();
    const subscription=await registration?.pushManager.getSubscription();
    if(!subscription||Notification.permission!=="granted"){
      if(status){status.className="tool-status";status.textContent=`سيتم التنبيه قبل ${notificationLeadsText(leads)} عند التفعيل.`}
      return;
    }
    const {data:existing,error:lookupError}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE)
      .select("id")
      .eq("user_id",currentUser.id)
      .eq("endpoint",subscription.endpoint)
      .maybeSingle();
    if(lookupError)throw lookupError;
    if(!existing?.id){
      if(status){status.className="tool-status";status.textContent=`تم اختيار ${notificationLeadsText(leads)}. اضغط «تفعيل التنبيهات» لحفظها.`}
      return;
    }
    const {error}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE)
      .update({lead_minutes:Math.min(...leads),lead_minutes_list:leads,timezone:SCHEDULE_TIMEZONE,updated_at:new Date().toISOString()})
      .eq("user_id",currentUser.id)
      .eq("id",existing.id);
    if(error)throw error;
    if(status){status.className="tool-status on";status.textContent=`تم الحفظ: التنبيه قبل ${notificationLeadsText(leads)}.`}
  }catch(error){
    console.error("تعذّر حفظ مواعيد التنبيه.",error);
    if(status){status.className="tool-status error";status.textContent="تعذّر حفظ مواعيد التنبيه في حسابك. تحقق من الإنترنت وحاول مرة أخرى."}
  }finally{notificationBusy=false}
}
async function testNotificationNow(){
  if(notificationBusy)return false;
  if(nativeAlarmAvailable()){
    notificationBusy=true;
    const button=document.getElementById("notificationTest");if(button)button.disabled=true;
    const status=document.querySelector(".tool-status");
    try{
      const result=await window.MawaeidiNative.testAlarm(nativeAlarmSound(""));
      if(!result?.scheduled)throw new Error("test_alarm_not_scheduled");
      if(status){
        status.className=result.alarmVolumeMuted?"tool-status error":"tool-status on";
        status.textContent=result.alarmVolumeMuted
          ?"تمت جدولة الاختبار، لكن صوت المنبّه مضبوط على صفر. ارفعه من إعدادات الصوت وأعد الاختبار."
          :"تمت جدولة الاختبار بعد 10 ثوانٍ. اقفل الشاشة الآن لاختبار الرنين وهي مقفلة.";
      }
    }catch(error){
      console.error("تعذّر اختبار منبّه التطبيق.",error);
      if(status){
        status.className="tool-status error";
        status.textContent=error?.code==="exact_alarm_required"?"اسمح بالمنبّه الدقيق من الإعدادات أدناه ثم أعد الاختبار."
          :error?.code==="alarm_notifications_required"?"اسمح بالإشعارات من الإعدادات أدناه لتتمكّن من إيقاف المنبّه التجريبي."
          :"تعذّرت جدولة المنبّه التجريبي. حاول مرة أخرى.";
      }
    }finally{notificationBusy=false;if(button)button.disabled=false}
    return;
  }
  notificationBusy=true;
  const button=document.getElementById("notificationTest");if(button)button.disabled=true;
  const status=document.querySelector(".tool-status");
  try{
    if(Notification.permission!=="granted")throw new Error("permission_denied");
    const registration=await getAppWorker();
    if(!registration)throw new Error("service_worker_unavailable");
    await registration.showNotification("اختبار تنبيهات مواعيدي",{
      body:"إذا سمعت الصوت أو شعرت بالاهتزاز، فإعداد الجهاز يعمل.",
      icon:"./icons/icon-192.png",
      badge:"./icons/icon-192.png",
      lang:"ar",
      dir:"rtl",
      tag:`mawaeidi-test-${Date.now()}`,
      renotify:true,
      silent:false,
      vibrate:[200,120,200],
      requireInteraction:true,
      timestamp:Date.now(),
      data:{url:"./"}
    });
    if(status){status.className="tool-status on";status.textContent="تم إرسال الاختبار. إن ظهر بلا صوت، ارفع صوت الإشعارات وأوقف «عدم الإزعاج» ثم اختبر مرة أخرى."}
    return true;
  }catch(error){
    console.error("تعذّر اختبار التنبيه.",error);
    if(status){status.className="tool-status error";status.textContent=notificationFailureMessage(error,error?.message==="service_worker_unavailable"?"worker":"permission")}
    return false;
  }finally{
    notificationBusy=false;
    if(button)button.disabled=false;
  }
}
async function testNotificationFromServer(){
  if(notificationBusy||!currentUser||!cloudReady)return;
  notificationBusy=true;
  const button=document.getElementById("notificationServerTest");
  if(button){button.disabled=true;button.textContent="جارٍ إرسال الاختبار…"}
  const status=document.querySelector(".tool-status");
  try{
    if(!notificationSupport()||Notification.permission!=="granted")throw new Error("permission_denied");
    const registration=await getAppWorker();
    const subscription=await registration?.pushManager.getSubscription();
    if(!subscription)throw new Error("not_subscribed");
    const {data:{session},error:authError}=await cloud.auth.getSession();
    if(authError||!session?.access_token)throw new Error("session_expired");
    const response=await fetch(SUPABASE_URL+"/functions/v1/mawaeidi-push-test",{
      method:"POST",
      headers:{
        "Content-Type":"application/json",
        "Authorization":"Bearer "+session.access_token,
        "apikey":SUPABASE_PUBLISHABLE_KEY
      },
      body:JSON.stringify({endpoint:subscription.endpoint}),
      cache:"no-store"
    });
    if(!response.ok){
      if(response.status===429)throw new Error("test_rate_limited");
      if(response.status===404||response.status===410)throw new Error("not_subscribed");
      throw new Error("push_delivery_failed");
    }
    if(status){
      status.className="tool-status on";
      status.textContent="قبل خادم الإشعارات الطلب وأرسله إلى خدمة هاتفك. راجع الإشعارات خلال لحظات؛ وإذا لم يصلك شيء، افحص إعدادات الإشعارات والتركيز.";
    }
  }catch(error){
    console.error("اختبار Web Push من خادم مواعيدي لم يكتمل",error);
    let message="تعذّر وصول الاختبار من الخادم. تحقق من الإنترنت وأعد المحاولة.";
    if(error?.message==="test_rate_limited")message="اختبرت الإشعار للتو. انتظر دقيقة ثم جرّب مرة أخرى.";
    else if(error?.message==="not_subscribed")message="هذا الجهاز غير مسجّل حاليًا. أوقف التنبيهات وأعد تفعيلها ثم اختبر.";
    else if(error?.message==="session_expired")message="انتهت جلسة الدخول. أعد تسجيل الدخول ثم اختبر.";
    else if(error?.message==="permission_denied")message="اسمح بإشعارات مواعيدي في إعدادات الجهاز أولًا.";
    if(status){status.className="tool-status error";status.textContent=message}
  }finally{
    notificationBusy=false;
    if(button){button.disabled=false;button.textContent="اختبار إشعار من الخادم"}
  }
}

async function disableNotifications(silent=false){
  // «ادخل حسابه» من لوحة الإدارة: الجهاز ده بتاع المدير، فمنلمسش اشتراك التنبيهات بتاعه.
  if(window.MawaeidiBackend?.view)return false;
  if(notificationBusy)return false;
  if(nativeAlarmAvailable()){
    notificationBusy=true;
    const button=document.getElementById("notificationToggle");if(button)button.disabled=true;
    try{
      await window.MawaeidiNative.disableAlarms();
      updateNotificationMenuStatus(false);
      if(!silent)await renderNativeNotificationSettings();
      return true;
    }catch(error){
      console.error("تعذّر إيقاف منبّه التطبيق.",error);
      if(!silent){const status=document.querySelector(".tool-status");if(status){status.className="tool-status error";status.textContent="تعذّر إيقاف المنبّه. حاول مرة أخرى."}}
      return false;
    }finally{notificationBusy=false;if(button)button.disabled=false}
  }
  notificationBusy=true;
  const button=document.getElementById("notificationToggle");if(button)button.disabled=true;
  try{
    // Logging out needs only an existing subscription, never a new registration.
    const registration=silent?(serviceWorkerRegistration||await navigator.serviceWorker?.getRegistration?.()):await getAppWorker();
    const subscription=await registration?.pushManager?.getSubscription();
    if(subscription&&cloud&&currentUser){
      const {error}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE).delete().eq("user_id",currentUser.id).eq("endpoint",subscription.endpoint);
      if(error&&!silent)throw error;
      await subscription.unsubscribe();
    }
    updateNotificationMenuStatus(false);
    if(!silent)await openNotificationSettings();
    return true;
  }catch(error){
    console.error("تعذّر إيقاف التنبيهات.",error);
    if(!silent){const status=document.querySelector(".tool-status");if(status){status.className="tool-status error";status.textContent="تعذّر إيقاف التنبيهات. حاول مرة أخرى."}}
    return false;
  }finally{notificationBusy=false}
}
