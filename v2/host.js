// مواعيدي — الشكل الجديد: شاشات التصميم (ملفات v2/D-*.dc.html كما هي) فوق التطبيق الحالي.
// التفعيل لحساب المدير فقط. اختيار الجهاز لا يمنح التفعيل لحساب آخر.
// كل الحفظ بيمر على نفس دوال التطبيق القديمة (lessons + persist)، فالبيانات هي هي.
// الشاشة اللي لسه ما اتربطتش بالبيانات الحقيقية مش بتظهر بالبيانات التجريبية بتاعة التصميم:
// التطبيق بيفتح مكانها نفس الشاشة القديمة (LEGACY)، وزرار «الشكل الجديد» بيرجّعك. كده مفيش ميزة بتضيع.
(function(){
  const FLAG="mawaeidi.v2";
  try{
    const q=new URLSearchParams(location.search).get("v2");
    if(q==="1")localStorage.setItem(FLAG,"1");
    if(q==="0")localStorage.setItem(FLAG,"0");
  }catch{}
  const forced=()=>{try{return localStorage.getItem(FLAG)}catch{return null}};
  let adminFor=null,isAdmin=false,checking=false,checkVersion=0,roleRetry=null;
  // Start the role check alongside the schedule request. A device preference
  // never identifies the current account, even on a warm refresh.
  function prepareSession(){
    if(adminFor!==currentUser?.id)unmount();
    if(roleRetry)adminFor=null;
    checkAdmin();
  }
  async function checkAdmin(){
    const id=currentUser?.id||null;
    if(id===adminFor)return;
    const version=++checkVersion;
    roleRetry?.remove();roleRetry=null;
    adminFor=id;isAdmin=false;checking=false;
    document.body.classList.remove("classic-start");
    if(!id||typeof cloud==="undefined"||!cloud)return;
    checking=true;
    if(forced()!=="0")document.body.classList.add("checking-view");
    const controller=typeof AbortController==="function"?new AbortController():null;
    const timer=controller&&window.setTimeout(()=>controller.abort(),12000);
    try{
      const query=cloud.from("mawaeidi_usage_admins").select("user_id").eq("user_id",id);
      if(controller&&query.abortSignal)query.abortSignal(controller.signal);
      const {data,error}=await query.maybeSingle();
      if(version!==checkVersion||currentUser?.id!==id)return;
      if(error)throw error;
      isAdmin=data?.user_id===id;
    }catch{
      if(version!==checkVersion||currentUser?.id!==id)return;
      // A lost connection isn't a negative role result. For a returning V2
      // account, offer a retry without using the onboarding key as access.
      const gate=document.getElementById?.("startupGate");
      if(gate&&forced()!=="0"&&onboarded()){
        roleRetry=document.createElement("button");
        roleRetry.type="button";roleRetry.className="view-retry";
        roleRetry.textContent="تعذّر التحقق من الحساب. أعد المحاولة";
        roleRetry.onclick=()=>{if(version===checkVersion)prepareSession()};
        gate.appendChild(roleRetry);
        return;
      }
    }
    finally{if(timer)clearTimeout(timer)}
    checking=false;
    if(!enabled())document.body.classList.add("classic-start");
    if(cloudReady){sync();Promise.resolve().then(maybeLinkStudents)}
    else document.body.classList.remove("checking-view");
  }
  const enabled=()=>{
    const fixture=!cloud&&currentUser?.id==="preview-only"&&/\/tests\/v2-preview\/(index\.html)?$/.test(location.pathname);
    // «ادخل حسابه» بيعرض الحساب بالشكل الجديد دايمًا (للقراية بس)
    return fixture||(VIEWING&&!!currentUser)||(isAdmin&&adminFor===currentUser?.id&&forced()!=="0");
  };

  // فلتر قائمة الطلاب: الحالي بيفضل طول الجلسة، والمحفوظ على الجهاز ده لكل حساب
  const SF_EMPTY={status:"all",src:"all",kind:"all",group:"",inst:"",level:"",sort:"",view:""};
  const SF_KEYS=Object.keys(SF_EMPTY);
  const cleanFilter=f=>{const o={...SF_EMPTY};if(f&&typeof f==="object")SF_KEYS.forEach(k=>{if(typeof f[k]==="string")o[k]=f[k].slice(0,160)});return o};
  const sfKey=saved=>"mawaeidi.v2.sfilter"+(saved?".saved.":".")+(currentUser?.id||"anon");
  function studentFilter(){try{return cleanFilter(JSON.parse(sessionStorage.getItem(sfKey(false))||"null"))}catch{return cleanFilter(null)}}
  function setStudentFilter(f){const v=cleanFilter(f);try{sessionStorage.setItem(sfKey(false),JSON.stringify(v))}catch{}return v}
  function savedStudentFilter(){try{const raw=localStorage.getItem(sfKey(true));return raw?cleanFilter(JSON.parse(raw)):null}catch{return null}}
  function saveStudentFilter(f){try{localStorage.setItem(sfKey(true),JSON.stringify(cleanFilter(f)));return true}catch{return false}}
  const listeners=new Set();
  function notify(){listeners.forEach(fn=>{try{fn()}catch(error){console.warn(error)}})}

  // كل شاشة موبايل وقرينتها على الكمبيوتر
  const PAIRS={splash:"desk-splash",onboarding:"desk-onboarding",login:"desk-login",home:"desktop",empty:"desk-empty",
    week:"desk-week",month:"desk-month",add:"desk-add","lesson-form":"desk-lesson",status:"desk-status",
    attendance:"desk-attendance","att-report":"desk-report",students:"desk-students","student-profile":"desk-profile",
    world:"desk-world",reminders:"desk-reminders",trash:"desk-trash",backup:"desk-backup",install:"desk-install",
    "account-m":"account","admin-m":"admin",states:"desk-states",
    packages:"desk-packages",money:"desk-money","att-groups":"desk-att-groups","att-group":"desk-att-group","att-session":"desk-att-session","att-export":"desk-att-export",
    "admin-member":"desk-admin-member","admin-password":"desk-admin-password","admin-stats":"desk-admin-stats",
    "student-form":"desk-student-form","student-import":"desk-student-import","student-followups":"desk-student-followups",
    "students-filter":"desk-students-filter","students-summary":"desk-students-summary","student-account":"desk-student-account",
    "notif-settings":"desk-notif-settings","event-editor":"desk-event-editor","sync-conflict":"desk-sync-conflict",
    "backup-export":"desk-backup-export","restore-flow":"desk-restore-flow","account-security":"desk-account-security","admin-activity":"desk-admin-activity"};
  const TO_MOBILE=Object.fromEntries(Object.entries(PAIRS).map(([m,d])=>[d,m]));
  TO_MOBILE["admin-tools"]="admin-m";TO_MOBILE.admin="admin-m";
  const isDesk=()=>window.innerWidth>=1024;
  function variant(name){
    name=String(name||"home").replace(/^D-/,"").replace(/\.dc\.html.*$/,"");
    if(isDesk())return PAIRS[name]||name;
    return TO_MOBILE[name]||name;
  }

  // الشاشات اللي بقت بالبيانات الحقيقية
  const WIRED=new Set(["home","desktop","week","desk-week","status","desk-status","attendance","desk-attendance","students","desk-students","student-profile","desk-profile","add","desk-add","lesson-form","desk-lesson","world","desk-world","reminders","desk-reminders","trash","desk-trash","backup","desk-backup","install","desk-install","account","account-m","month","desk-month","att-report","desk-report","admin","admin-m","splash","desk-splash","onboarding","desk-onboarding",
    "packages","desk-packages","money","desk-money","att-groups","desk-att-groups","att-group","desk-att-group","att-session","desk-att-session","att-export","desk-att-export",
    "admin-member","desk-admin-member","admin-password","desk-admin-password","admin-stats","desk-admin-stats",
    "student-form","desk-student-form","student-import","desk-student-import","student-followups","desk-student-followups",
    "students-filter","desk-students-filter","students-summary","desk-students-summary","student-account","desk-student-account",
    "notif-settings","desk-notif-settings","event-editor","desk-event-editor","week-settings","sync-conflict","desk-sync-conflict",
    "backup-export","desk-backup-export","restore-flow","desk-restore-flow","account-security","desk-account-security","admin-activity","desk-admin-activity"]);
  // الباقي بيفتح الشاشة القديمة المقابلة لحد ما يتربط
  const tab=view=>document.querySelector('.tab[onclick*="\''+view+'\'"]');
  const openSchedule=view=>{setSection("schedule");const b=tab(view);if(b)setView(view,b)};
  const LEGACY={
    add:p=>{setSection("schedule");openAddChooser(openNew,p.d,p.t)},
    "lesson-form":p=>{setSection("schedule");if(p.l&&lessons.some(l=>l.id===p.l))openEdit(p.l);else openNew()},
    status:p=>{setSection("schedule");if(p.l)openSessionStatus(p.l,p.d,p.t,p.kind||"base",p.recordId||"");else openSchedule("today")},
    attendance:()=>setSection("attendance"),
    "att-report":()=>setSection("attendance"),
    students:()=>setSection("students"),
    "student-profile":()=>setSection("students"),
    "event-new":()=>{setSection("schedule");eventsWorkspace&&eventsWorkspace.editor(null)},
    "event-edit":p=>{setSection("schedule");const ev=eventsWorkspace&&eventsWorkspace.list().find(e=>e.id===p.id);if(ev)eventsWorkspace.editor(ev)},
    "notif-settings":()=>{setSection("schedule");openNotificationSettings()},
    conflict:()=>{setSection("schedule");try{showScheduleConflict()}catch{}},
    "install-help":()=>{setSection("schedule");installApp()},
    "student-new":()=>{setSection("students");studentsWorkspace.openNew()},
    "student-edit":p=>{setSection("students");studentsWorkspace.openEdit(p.id)},
    "student-old":p=>{setSection("students");studentsWorkspace.openProfile(p.id)},
    world:()=>setSection("world"),clocks:()=>setSection("world"),
    week:()=>openSchedule("week"),month:()=>openSchedule("month"),empty:()=>openSchedule("today"),
    reminders:()=>{setSection("schedule");openReminderCenter()},
    trash:()=>{setSection("schedule");openUnifiedTrash()},
    backup:()=>{setSection("schedule");const m=document.getElementById("dataMenu");if(m)m.open=true},
    install:()=>installApp(),
    "account-m":()=>setSection("account"),"account-old":()=>setSection("account"),
    "admin-m":()=>{location.href="./admin.html"},"admin-tools":()=>{location.href="./admin.html"},
    sounds:()=>setSection("account"),states:()=>openSchedule("today")
  };
  const MOBILE_NAME=name=>TO_MOBILE[name]||name;

  let frame=null,current=null,params={},pill=null,inLegacy=false,autoReturn=false,closedTicks=0;
  // الصفحة اللي ظاهرة بتفضل ظاهرة (cover) لحد ما الصفحة الجديدة تجهز تحتها كاملة: البيانات والخط والصور.
  let cover=null,shown=false,retry=null,retryTimer=null,slowTimer=null;
  // نافذة قديمة مفتوحة (نموذج الحصة، حالة الحصة، التنبيهات، السلة...)؛ لما تتقفل بنرجع للشكل الجديد لوحدنا
  function modalOpen(){
    const byId=id=>document.getElementById(id);
    return !!(byId("toolBackdrop")?.classList.contains("show")||byId("drawer")?.classList.contains("show")||
      (byId("scheduleConflictLayer")&&!byId("scheduleConflictLayer").hidden)||byId("backupPasswordDialog")?.open||byId("dataMenu")?.open||!!document.querySelector("dialog[open]"));
  }
  const stack=[];
  // «ادخل حسابه» من لوحة الإدارة (للقراية بس)؛ تفاصيلها تحت جنب previewStart
  // الصفحة دي نفسها مفتوحة جوّه «ادخل حسابه» (index.html?view=…): كل الحفظ مقفول من pb-compat.js
  const VIEWING=!!(window.MawaeidiBackend&&window.MawaeidiBackend.view);
  // Preserve only form values across a breakpoint, never user data on disk.
  let restoring=null;
  function snapshot(drafts=false){
    try{
      const view=frame?.contentWindow;
      if(view?.V2_SCREEN===current&&view.v2Snapshot)return view.v2Snapshot(drafts);
    }catch{}
    return restoring;
  }
  function load(name,state=null){
    restoring=state;
    closeSheet(true);
    current=name;
    if(!frame)return;
    clearRetry();
    if(shown)keepCover("v2Leaving");
    else if(frame.src){const hidden=frame;frame=createFrame();hidden.remove()}
    shown=false;
    frame.src="./v2/D-"+name+".dc.html?v=84";
    if(cover||/splash$/.test(name)){
      // الشبكة بطيئة: خط رفيع فوق يقول إن الصفحة جاية
      if(cover)slowTimer=window.setTimeout?.(()=>cover?.contentDocument?.documentElement.classList.add("still-loading"),450);
      retryTimer=window.setTimeout?.(()=>{
        retry=document.createElement("button");
        retry.id="v2Retry";retry.type="button";
        retry.textContent="تعذّر فتح الصفحة، حاول مرة أخرى";
        retry.onclick=()=>load(current);
        document.body.appendChild(retry);
      },15000);
    }
  }
  function keepCover(id){
    cover?.remove();
    cover=frame;cover.id=id;cover.inert=true;cover.style.zIndex="2147483001";
    frame=createFrame();
  }
  // الصفحة اللي ماشية بتثبت على آخر رسمة ليها، فما تترسمش ببيانات الصفحة الجديدة
  const leaving=view=>!!cover&&cover.contentWindow===view;
  function clearRetry(){
    if(slowTimer)clearTimeout(slowTimer);
    slowTimer=null;
    if(retryTimer)clearTimeout(retryTimer);
    retryTimer=null;retry?.remove();retry=null;
  }
  function screenReady(source,name){
    if(!frame||source!==frame.contentWindow||name!==current)return;
    clearRetry();
    shown=true;
    const focused=!!cover&&document.activeElement===cover;
    cover?.remove();cover=null;
    if(focused&&!sheet)frame.contentWindow.focus();
    if(asked)runAsked();
  }
  function showPill(on){
    if(on&&!pill){
      pill=document.createElement("button");
      pill.type="button";pill.id="v2Return";pill.textContent="↩ الشكل الجديد";
      pill.setAttribute("aria-label","الرجوع للشكل الجديد");
      pill.style.cssText="position:fixed;left:16px;bottom:16px;z-index:2147482999;min-height:44px;padding:0 16px;border:0;border-radius:999px;background:#334155;color:#fff;font:700 14px 'IBM Plex Sans Arabic',system-ui,sans-serif;box-shadow:0 8px 20px rgba(0,0,0,.25);cursor:pointer";
      pill.onclick=returnToNew;
      document.body.appendChild(pill);
    }
    if(pill)pill.hidden=!on;
  }
  function legacy(name,p){
    // Native file picker cancel does not reliably send an event. Leave the
    // backup screen mounted under the password and preview dialogs.
    if(name==="backup-restore"){chooseBackupFile();return}
    const fn=LEGACY[MOBILE_NAME(name)];
    inLegacy=true;
    cover?.remove();cover=null;
    if(frame)frame.style.display="none";
    document.documentElement.style.overflow="";
    showPill(true);
    try{if(fn)fn(p||{});else setSection("schedule")}catch(error){console.error("[v2] legacy",name,error)}
    autoReturn=modalOpen();closedTicks=0;
  }
  function watchLegacy(){
    if(!inLegacy||!autoReturn)return;
    if(modalOpen()){closedTicks=0;return}
    if(++closedTicks>=2)returnToNew();
  }
  function returnToNew(){
    inLegacy=false;autoReturn=false;showPill(false);
    try{if(typeof closeToolDialog==="function")closeToolDialog()}catch{}
    try{if(typeof closeDrawer==="function")closeDrawer()}catch{}
    try{const m=document.getElementById("dataMenu");if(m)m.open=false}catch{}
    try{if(typeof setSection==="function"&&currentSection!=="schedule")setSection("schedule")}catch{}
    if(frame){frame.style.display="";document.documentElement.style.overflow="hidden";load(current&&WIRED.has(current)?current:variant("home"))}
  }
  // الشاشات اللي هي نافذة من تحت (الفلتر، التثبيت، عرض الجدول، تعارض الحفظ) بتتفتح فوق الصفحة الحالية
  // في إطار شفاف، فالصفحة الحقيقية تفضل باينة وراها بدل المربعات الرمادي اللي في ملف التصميم.
  const SHEETS=new Set(["install","desk-install","students-filter","desk-students-filter","sync-conflict","desk-sync-conflict","week-settings","student-import","desk-student-import"]);
  // ودي نوافذ بتشتغل على حاجة بعينها (حصة أو يوم)، فليها بيانات فتح خاصة بيها غير بيانات الصفحة اللي وراها
  const FORM_SHEETS=new Set(["status","desk-status","desk-add"]);
  let sheet=null,sheetName=null,sheetParams=null,sheetState=null;
  function openSheet(name,p=null,state=null){
    closeSheet(true);sheetName=name;sheetParams=p;sheetState=state;
    sheet=document.createElement("iframe");
    sheet.id="v2Sheet";sheet.title="مواعيدي";
    sheet.style.cssText="position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483002;background:transparent;color-scheme:normal";
    sheet.src="./v2/D-"+name+".dc.html?v=84&sheet=1";
    // لوحة المفاتيح (Esc وTab) تشتغل جوه النافذة على طول
    sheet.onload=function(){if(sheet===this)this.contentWindow?.focus()};
    document.body.appendChild(sheet);
    try{history.pushState({v2:name},"")}catch{}
  }
  // القفل العادي بيقفل النافذة بنعومة؛ لو رايحين صفحة تانية النافذة بتتشال على طول
  function dropSheet(old,now){
    let page=null;
    try{page=old.contentDocument?.documentElement}catch{}
    if(now||!page?.classList||!window.setTimeout){old.remove();return}
    old.id="v2SheetOut";old.inert=true;old.style.pointerEvents="none";
    page.classList.add("closing");
    setTimeout(()=>old.remove(),190);
  }
  function closeSheet(silent){
    if(!sheet)return false;
    dropSheet(sheet,silent);sheet=null;sheetName=null;sheetParams=null;sheetState=null;
    if(!silent)frame?.contentWindow?.focus?.();
    if(!silent)notify();
    return true;
  }
  // النافذة المفتوحة دلوقتي بكل اللي اتكتب فيها، علشان نرجّعها زي ما كانت
  function sheetDraft(){
    if(!sheet||!FORM_SHEETS.has(sheetName))return null;
    let state=sheetState;
    try{const w=sheet.contentWindow;if(w?.V2_SCREEN===sheetName&&w.v2Snapshot)state=w.v2Snapshot(true)}catch{}
    return {name:sheetName,params:sheetParams,state};
  }
  function reopenSheet(d){
    if(!d)return;
    const name=variant(d.name);
    if(FORM_SHEETS.has(name)){openSheet(name,d.params,d.state);return}
    // نفس الشاشة على المقاس التاني صفحة كاملة مش نافذة
    stack.push({name:current,params,state:snapshot()});params=d.params||{};load(name,d.state);
  }
  function go(name,p){
    if(sheet&&!p?.keepDraft&&!leaveOk(sheet))return;
    const draft=p?.keepDraft?sheetDraft():null,fromSheet=closeSheet(true),has=!!(p&&Object.keys(p).length);
    let next=variant(name);
    if(fromSheet&&next===current&&!has){notify();return}
    if(SHEETS.has(next)&&frame&&current&&WIRED.has(next)&&!TRANSIENT.has(current)&&!SHEETS.has(current)&&!has){openSheet(next);return}
    if(FORM_SHEETS.has(next)&&frame&&current&&!TRANSIENT.has(current)&&!FORM_SHEETS.has(current)){openSheet(next,p||{});return}
    // تبويب «الحضور» من غير حصة محددة بيفتح قائمة المجموعات؛ الكشف السريع لحصة بعينها زي ما هو
    if((next==="attendance"||next==="desk-attendance")&&!(p&&p.l))next=variant("att-groups");
    if(next==="student-new"){window.MawaeidiV2.studentTool("new");return}
    // حصة جديدة ليها طريقة واحدة بس: شاشة الإضافة. صفحة الحصة للتعديل والنسخ بس
    if((next==="lesson-form"||next==="desk-lesson")&&!(p&&(p.l||p.copy))){const q={};if(p&&p.d)q.d=p.d;if(p&&p.t)q.t=p.t;return go("add",q)}
    if(next!==current&&!SHEETS.has(next)&&!leaveOk())return;
    if(!WIRED.has(next)){legacy(next,p||{});return}
    if(!(p?.fromStatus&&/status$/.test(current||""))&&current&&current!==next&&!TRANSIENT.has(current)&&!(current==="attendance"&&next==="att-report"&&p?.skipEmpty)){stack.push({name:current,params,state:snapshot(!!p?.keepDraft),sheet:draft});try{history.pushState({v2:next},"")}catch{}}
    params=p||{};load(next);
  }
  // شاشة البداية والترحيب مش بيدخلوا في سجل الرجوع
  const TRANSIENT=new Set(["splash","desk-splash","onboarding","desk-onboarding"]);
  const ONBOARD="mawaeidi.v2.onboarded.";
  const onboarded=()=>{try{return !!currentUser&&localStorage.getItem(ONBOARD+currentUser.id)==="1"}catch{return true}};
  function markOnboarded(){try{if(currentUser)localStorage.setItem(ONBOARD+currentUser.id,"1")}catch{}}
  function afterSplash(source){
    if(!frame||source!==frame.contentWindow||!/splash$/.test(current)||!enabled())return;
    // Keep the final frame of the animation on top while the next page renders.
    keepCover("v2Splash");shown=false;params={};
    // الحساب اللي فيه حصص مش جديد: مفيش داعي للترحيب على كل جهاز جديد
    const known=onboarded()||(Array.isArray(lessons)&&lessons.length>0);
    if(known)markOnboarded();
    load(variant(known?"home":"onboarding"));
    if(known)adminReturn();
  }
  // «ضيف أول حصة» بتفتح شاشة الإضافة فوق «اليوم»، والقفل بيرجّع له
  function finishOnboarding(next){markOnboarded();stack.length=0;params={};load(variant("home"));if(next)go(next)}
  // الشاشة اللي فيها تعديلات ما اتحفظتش بتسأل قبل ما نسيبها
  function leaveOk(from=frame){
    try{const w=from?.contentWindow;if(w&&typeof w.v2Dirty==="function"&&w.v2Dirty())return window.confirm("عندك تعديلات ما اتحفظتش. تخرج من غير حفظ؟")}catch{}
    return true;
  }
  function back(){
    if(sheet){if(leaveOk(sheet))closeSheet();return}
    if(!leaveOk())return;
    const prev=stack.pop();
    params=prev?.params||{};
    load(variant(prev?.name||"home"),prev?.state);
    reopenSheet(prev?.sheet);
  }
  // رسالة نجاح قصيرة فوق الصفحة، بتختفي لوحدها
  let flashTimer=0,flashNote="";
  function flash(text,action,failed){
    if(flashNote){text+=" "+flashNote;flashNote=""}
    clearTimeout(flashTimer);document.getElementById("v2Flash")?.remove();
    const box=document.createElement("div");
    box.id="v2Flash";box.dir="rtl";box.setAttribute("role","status");
    box.appendChild(document.createElement("span")).textContent=(failed?"":"✓ ")+text;
    box.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:"+(isDesk()?"32px":"calc(104px + env(safe-area-inset-bottom))")+";z-index:2147483001;width:max-content;max-width:min(520px,calc(100vw - 32px));box-sizing:border-box;padding:14px 20px;border-radius:16px;background:#1d2b3e;color:#fff;border:1px solid rgba(231,201,132,.55);box-shadow:0 14px 34px rgba(15,23,42,.32);font:600 15px/1.7 'IBM Plex Sans Arabic','Cairo',sans-serif;text-align:center;pointer-events:none";
    if(action){
      const b=document.createElement("button");
      b.type="button";b.textContent=action.label;
      b.style.cssText="flex:none;pointer-events:auto;min-height:44px;padding:0 10px;border:0;background:none;color:#e7c984;font:inherit;font-weight:700;text-decoration:underline;text-underline-offset:4px;cursor:pointer";
      b.onclick=async()=>{if(b.disabled)return;b.disabled=true;let ok=false;try{ok=await action.run()}catch(error){console.error("[v2] undo",error)}flash(ok?action.done:action.fail,null,!ok)};
      // الكلام على اليمين و«تراجع» قدامه في نفس السطر، حتى لو الكلام اتقسم على سطرين
      Object.assign(box.style,{display:"flex",alignItems:"center",justifyContent:"space-between",gap:"10px",textAlign:"start",padding:"6px 20px 6px 10px"});box.appendChild(b);
    }
    document.body.appendChild(box);
    flashTimer=setTimeout(()=>box.remove(),action?10000:4500);
  }
  // لو المستخدم ساب الشاشة وهي بتحفظ، منرجعوش من المكان اللي راحه
  function savedAndClose(text,screens,action,failed){if(sheet&&screens.includes(sheetName))closeSheet();else if(screens.includes(current))back();else notify();flash(text,action,failed)}
  // نافذة بتحفظ وهي بتتقفل (v2Close) بتقفل نفسها
  const shutSheet=()=>{let own=null;try{own=sheet.contentWindow?.v2Close}catch{}if(own)own();else closeSheet()};
  window.addEventListener("popstate",()=>{if(sheet){if(leaveOk(sheet))shutSheet();else try{history.pushState({v2:sheetName},"")}catch{}return}if(frame&&!inLegacy&&stack.length)back()});
  let lastDesk=isDesk();
  window.addEventListener("resize",()=>{const d=isDesk();if(frame&&d!==lastDesk){lastDesk=d;const open=sheetDraft();load(variant(current),snapshot(true));reopenSheet(open)}});

  function userName(){
    const meta=currentUser?.user_metadata||{};
    const name=[meta.full_name,meta.name,meta.display_name].find(v=>typeof v==="string"&&v.trim());
    return name?name.trim():"";
  }
  // كل حفظ للجدول بيستنى اللي قبله، فإجابة حصة لسه بتتحفظ ما بتوقّفش تعديل تاني ولا بتضيع معاه.
  let turn=Promise.resolve();
  const inTurn=work=>{const run=turn.then(work);turn=run.then(()=>{},()=>{});return run};
  // التعديل اتعمل على نسخة، والجدول اتغيّر وهو مستني دوره: اللي التعديل ما لمسهوش بيتاخد من النسخة الجديدة
  function onto(now,from,next){
    if(now===from)return next;
    const was=new Map(from.map(l=>[l.id,l])),is=new Map(now.map(l=>[l.id,l])),kept=new Set(next.map(l=>l.id));
    return next.map(l=>was.get(l.id)===l?is.get(l.id):l).filter(Boolean).concat(now.filter(l=>!was.has(l.id)&&!kept.has(l.id)));
  }
  // make(الجدول دلوقتي) بيرجّع الجدول الجديد، أو null لو مينفعش. لو ما اتحفظش بيرجع زي ما كان
  function write(make,attendanceChange=null){
    return inTurn(async()=>{
      if(!scheduleWriteAllowed())return false;
      const previous=lessons,next=make(previous);
      if(!next)return false;
      lessons=next;
      let ok=false;
      try{ok=await persist(false,attendanceChange)}catch(error){console.error("[v2] save",error)}
      if(ok)return true;
      if(lessons===next)lessons=previous;else if(asks.size)rebase(previous);
      notify();return false;
    });
  }
  async function commit(nextLessons){
    const from=lessons;
    if(!await write(now=>onto(now,from,nextLessons)))return false;
    render();return true;
  }
  // Validate every slot against the current calendar before saving a single snapshot.
  async function setStatuses(contexts,status,note){
    if(!Array.isArray(contexts)||!contexts.length)return false;
    const seen=new Set(),next=lessons.slice();
    for(const context of contexts){
      const index=lessons.findIndex(item=>item.id===context.lessonId);if(index<0)return false;
      const current=findSessionOccurrence(context.lessonId,context.date,context.time,context.kind,context.recordId);
      if(!current||current.date!==context.date||current.time!==context.time)return false;
      const key=JSON.stringify([context.lessonId,context.date,context.time,context.kind,context.recordId]);
      if(seen.has(key))return false;
      seen.add(key);
      if(contexts.length>1&&(current.lesson.type!=="teach"||current.lesson.studentType==="group"||!occurrenceHasEnded(current)))return false;
      if(context.kind==="base"&&!current.lesson.singleSession&&!current.lesson.schedules.some(x=>x.day===current.day&&x.time===context.time))return false;
      if(context.expectedStatus&&((current.record?.status||"default")!==context.expectedStatus||
         (current.record?.attendanceKind||"")!==(context.expectedKind||"")))return false;
      try{next[index]=settled(lessonWithSessionStatus(next[index],context,status,"","",note??current.record?.note??"",status==="cancelled_unpaid"?"excused":""))}
      catch(error){console.error(error);return false}
    }
    return commit(next);
  }
  function setStatus(context,status,note){return setStatuses([context],status,note)}

  // حالة الحصة ونقلها: نفس قواعد نافذة «حالة الحصة» و«نقل الموعد» في التطبيق
  function findOccurrence(p){
    if(!p||!p.l)return null;
    try{return findSessionOccurrence(p.l,p.d,p.t,p.kind||"base",p.recordId||"")}catch{return null}
  }
  function moveProblem(o,date,time,scope){
    if(!o)return "الحصة مش موجودة.";
    if(!validDateKey(date)||!TIME_RE.test(time))return "اختار يوم ووقت صحيحين.";
    const context={lessonId:o.lesson.id,date:o.date,time:o.time,kind:o.kind,recordId:o.recordId||"",day:o.day||dayNameForDateKey(o.date)};
    if(scope==="weekly"){
      if(o.lesson.singleSession)return "الحصة دي لمرة واحدة.";
      if(o.kind==="replacement")return "الموعد البديل ينفع يتنقل للمرة دي بس.";
      const day=dayNameForDateKey(date);
      if(day===context.day&&time===context.time)return "ده نفس الميعاد الأسبوعي الحالي.";
      const candidate=weeklyMoveCandidate(context,day,time,date);if(!candidate)return "مش لاقي الميعاد الأسبوعي الأصلي.";
      if(duplicateTime(candidate))return "الميعاد مكرر في نفس الحصة.";
      const weekly=conflicts(candidate)[0];if(weekly)return "هيتداخل "+(weekly.date||"كل أسبوع")+" مع "+(weekly.name||"حصة تانية")+" "+fmt(weekly.exTime);
      return null;
    }
    if(date===o.date&&time===o.time)return "ده نفس الميعاد الحالي.";
    const c=rescheduleConflict(context,date,time);
    return c?"عندك حصة مع "+(c.lesson.name||"حد تاني")+" "+fmt(c.time)+"، المواعيد هتتداخل":null;
  }
  // أقرب وقت فاضي للميعاد المطلوب في نفس اليوم (قبله أو بعده)
  function nearestFree(o,date,time,scope){
    if(!o||!validDateKey(date)||!TIME_RE.test(time))return "";
    const want=mins(time),length=Number(o.duration||o.lesson.duration||60),soonest=date===currentDateKey()?mins(currentTimeKey()):0;
    for(let step=15;step<=720;step+=15)for(const at of [want+step,want-step]){
      if(at<Math.max(8*60,soonest)||at+length>23*60)continue;
      const clock=String(Math.floor(at/60)).padStart(2,"0")+":"+String(at%60).padStart(2,"0");
      if(!moveProblem(o,date,clock,scope))return clock;
    }
    return "";
  }
  async function saveOccurrence(o,status,{date="",time="",note="",scope="once",attendanceKind=""}={}){
    if(!o)return false;
    const context={lessonId:o.lesson.id,date:o.date,time:o.time,kind:o.kind,recordId:o.recordId||"",day:o.day||dayNameForDateKey(o.date)};
    const index=lessons.findIndex(item=>item.id===context.lessonId);if(index<0)return false;
    let updated;
    try{
      if(status==="rescheduled"&&scope==="weekly"){
        if(lessons[index].singleSession)return false;
        updated=weeklyMoveCandidate(context,dayNameForDateKey(date),time,date);if(!updated||duplicateTime(updated))return false;
      }else updated=settled(lessonWithSessionStatus(lessons[index],context,status,date,time,note,attendanceKind));
    }catch(error){console.error(error);return false}
    return commit(lessons.map((item,i)=>i===index?updated:item));
  }

  // كشف حضور المجموعات: نفس جداول ونموذج شاشة «الحضور والغياب» في التطبيق
  const ATT_GROUPS="mawaeidi_attendance_groups",ATT_SESSIONS="mawaeidi_attendance_sessions";
  async function attendanceLoad(lessonId,date,time){
    const userId=cloudReady?currentUser?.id:null;
    const model=window.MawaeidiAttendanceModel;
    if(!userId||typeof cloud==="undefined"||!cloud||!model)return {state:"error"};
    const lesson=lessons.find(item=>item.id===lessonId);
    if(!lesson)return {state:"missing"};
    try{
      const {data:group,error}=await cloud.from(ATT_GROUPS).select("lesson_id,name,active_since").eq("user_id",userId).eq("lesson_id",lessonId).maybeSingle();
      if(error)throw error;
      if(!group?.active_since)return {state:"disabled",lesson};
      const {start,end}=monthBounds(date.slice(0,7));
      const {data:records,error:e2}=await cloud.from(ATT_SESSIONS)
        .select("source_date,source_time,session_date,session_time,topic,students,revision")
        .eq("user_id",userId).eq("lesson_id",lessonId)
        .or(`and(source_date.gte.${start},source_date.lte.${end}),and(session_date.gte.${start},session_date.lte.${end})`)
        .order("source_date").order("source_time").range(0,399);
      if(e2)throw e2;
      const sessions=model.monthlySessions({group,lesson,records:records||[],start,end,hidden:"all",held:true,autoDone});
      const session=sessions.find(item=>item.date===date&&item.time===time)||sessions.find(item=>item.sourceDate===date&&item.sourceTime===time)||null;
      const {data:prev}=await cloud.from(ATT_SESSIONS).select("topic,source_date").eq("user_id",userId).eq("lesson_id",lessonId)
        .lt("source_date",date).neq("topic","").order("source_date",{ascending:false}).limit(1);
      return {state:session?"ok":"nosession",lesson,group,session,sessions,prevTopic:(prev&&prev[0]&&prev[0].topic)||"",userId};
    }catch(error){console.error("[v2] attendance load",error);return {state:"error"}}
  }
  // كل سطر في الكشف بياخد رقم الطالب (من طلاب الحصة المربوطين بيها) عشان يظهر في ملفه
  function withStudentIds(lessonId,students){
    try{
      const L=lessons.find(x=>x.id===lessonId),S=SL();
      if(!S||!L||!Array.isArray(L.studentIds)||!L.studentIds.length||!Array.isArray(students))return students;
      const linked=studentsList().filter(s=>L.studentIds.includes(s.id)),resolve=S.resolver(linked);
      return students.map(x=>{if(!x||x.student_id)return x;const r=resolve(x.name);return r&&r.student?Object.assign({},x,{student_id:r.student.id}):x});
    }catch{return students}
  }
  const attendanceReset=()=>{rollCache.clear();rollStamp++;attendanceWorkspace?.reset()};
  async function attendanceSave(ctx,students,topic){
    const userId=cloudReady?currentUser?.id:null;
    if(!ctx||!ctx.session||userId!==ctx.userId)return {ok:false,reason:"account"};
    const session=ctx.session;
    students=withStudentIds(ctx.lesson.id,students);
    try{
      const result=await inTurn(()=>saveAttendanceRoll(userId,ctx.lesson.id,session,students,topic,{settle:settled}));
      if(result.ok){attendanceReset();notify()}
      return result;
    }catch(error){console.error("[v2] attendance save",error);return {ok:false,reason:"network"}}
  }

  // إخفاء يوم من كشف الشهر. الحصة نفسها بتاخد حالتها في الجدول (اتلغت / اتدرست) في نفس الحفظ.
  async function hideSession(lessonId,session,reason){
    const lesson=lessons.find(x=>x.id===lessonId),o=session&&session.schedule;
    if(!lesson||!session)return false;
    let next=lesson;
    try{
      const status=occurrenceRawStatus({record:session.schedule?.record});
      const want=reason==="cancelled"?(session.cancelled?"":"cancelled_unpaid"):status==="default"?"completed":"";
      if(o&&want)next=settled(lessonWithSessionStatus(lesson,{lessonId,date:o.date,time:o.time,kind:o.kind||"base",recordId:o.recordId||""},want,"","",o.record?.note||""));
    }catch(error){console.error("[v2] hide session",error);return false}
    const same=h=>h.date===session.sourceDate&&h.time===session.sourceTime;
    next={...next,hiddenSessions:(lesson.hiddenSessions||[]).filter(h=>!same(h)).concat({date:session.sourceDate,time:session.sourceTime,reason})};
    const ok=await commit(lessons.map(x=>x.id===lessonId?next:x));
    if(ok)attendanceReset();
    return ok;
  }
  async function unhideSession(lessonId,session){
    const lesson=lessons.find(x=>x.id===lessonId);if(!lesson||!session)return false;
    const next={...lesson},left=(lesson.hiddenSessions||[]).filter(h=>h.date!==session.sourceDate||h.time!==session.sourceTime);
    if(left.length)next.hiddenSessions=left;else delete next.hiddenSessions;
    const ok=await commit(lessons.map(x=>x.id===lessonId?next:x));
    if(ok)attendanceReset();
    return ok;
  }
  // حذف الأرشيف والكشوف معًا بعد التأكد أن المجموعة لم تُفعّل من جديد
  async function attendanceGroupDelete(lessonId){
    const userId=cloudReady?currentUser?.id:null;
    if(!userId||typeof cloud==="undefined"||!cloud||!lessonId)return false;
    try{
      const {data,error}=await cloud.rpc("mawaeidi_delete_attendance_archive",{p_lesson_id:lessonId});
      if(error||!data?.ok)return false;
      try{attendanceReset()}catch{}
      return true;
    }catch(error){console.error("[v2] attendance group delete",error);return false}
  }
  // الطلاب: نفس سجل الطلاب بتاع التطبيق القديم (جدول mawaeidi_students)
  let studentsLoading=null,studentsLoadedFor=null;
  function studentsList(){
    if(!currentUser||!cloudReady||typeof studentsWorkspace==="undefined")return [];
    if(studentsLoadedFor!==currentUser.id&&!studentsLoading){
      const uid=currentUser.id;
      studentsLoading=Promise.resolve().then(()=>studentsWorkspace.activate(currentUser))
        .catch(error=>console.error("[v2] students",error))
        .finally(()=>{studentsLoading=null;studentsLoadedFor=uid;notify();Promise.resolve().then(maybeLinkStudents)});
    }
    try{return studentsWorkspace.list().filter(s=>s&&!s.deleted_at)}catch{return []}
  }
  async function refreshStudents(){
    if(!currentUser||studentsLoadedFor!==currentUser.id||studentsLoading)return false;
    const changed=await studentsWorkspace.refreshQuietly();
    if(changed)notify();
    return changed;
  }
  const FOLLOWUPS="mawaeidi_student_followups";
  async function followups(studentId){
    const {data,error}=await cloud.from(FOLLOWUPS).select("id,student_id,kind,body,due_on,done_at,created_at")
      .eq("user_id",currentUser.id).eq("student_id",studentId).order("created_at",{ascending:false}).limit(120);
    if(error)throw error;
    return data||[];
  }
  async function followupAdd(studentId,kind,body,due){
    const text=String(body||"").trim().slice(0,2000);
    if(!text||!currentUser)return false;
    const {error}=await cloud.from(FOLLOWUPS).insert({user_id:currentUser.id,student_id:studentId,
      kind:["note","contact","reminder"].includes(kind)?kind:"note",body:text,due_on:/^\d{4}-\d{2}-\d{2}$/.test(due||"")?due:null});
    if(error)throw error;
    return true;
  }

  async function followupChange(studentId,id,change){
    if(!currentUser)return false;
    const table=cloud.from(FOLLOWUPS);
    const query=change==="delete"?table.delete():table.update({done_at:change==="done"?new Date().toISOString():null});
    const {error}=await query.eq("id",id).eq("student_id",studentId).eq("user_id",currentUser.id);
    if(error)throw error;
    notify();return true;
  }
  // نموذج الطالب والاستيراد والسجل: نفس سجل الطلاب القديم وقواعده (من غير نوافذه)
  const registry=()=>typeof studentsWorkspace!=="undefined"&&studentsWorkspace&&studentsWorkspace.saveDraft?studentsWorkspace:null;
  // ملفات الطلاب بتتحفظ واحد ورا التاني، عشان صورة ملف ما تروحش لملف تاني بيتحفظ معاه
  let fileTurn=Promise.resolve();
  const saveFile=(id,draft,options)=>{
    const run=fileTurn.then(()=>registry()?registry().saveDraft(id||null,draft,options||{}):{ok:false,message:"سجل الطلاب مش جاهز، حدّث الصفحة."});
    fileTurn=run.then(()=>{},()=>{});return run;
  };
  // options.groups: أرقام حصص المجموعات اللي اختارها المعلم في ملف الطالب، فبيدخل كشفها ويطلع من الباقي
  async function studentSave(id,draft,{groups,...options}={}){
    const result=await saveFile(id,draft,options);
    if(result?.ok&&Array.isArray(groups)&&!await studentGroups([{id:result.student.id,lessons:groups}]))result.groupFailed=true;
    // الطالب رجع «بيدرس»: حصصه اللي كانت واقفة معاه بترجع زي ما كانت
    try{
      if(result&&result.ok&&id&&draft&&typeof draft.status==="string"&&!["متوقف مؤقتًا","سابق"].includes(draft.status)){
        const mine=lessons.filter(L=>L.studentType!=="group"&&Array.isArray(L.studentIds)&&L.studentIds.includes(id)&&lessonPaused(L)).map(L=>L.id);
        if(mine.length)await pauseLessons(mine,false);
      }
    }catch(error){console.warn("[v2] resume lessons",error)}
    notify();return result;
  }
  async function studentTrash(id){const r=registry();if(!r)return false;const ok=await r.trash(id);notify();return ok}
  // ربط الحصص بالطلاب بالرقم: مرة واحدة على حسابك بس (مش وانت جوه حساب حد).
  // الأسامي اللي مالهاش طالب بتتعمل طلاب جداد، وبعدين كل حصة بتاخد أرقام طلابها في حفظة واحدة
  // (السجل بيحتفظ بالنسخة اللي قبلها، ونسخة كمان على الجهاز ده).
  const SL=()=>window.MawaeidiStudentLink||null;
  let linking=null,linkError="";
  // السيرفر بيطلب اسم مستخدم لكل طالب (ومايتكررش). الطالب اللي بيتعمل من شاشة الحصة أو الربط
  // بياخد اسمه نفسه، ولو موجود بنزوّد رقم: «كريم»، «كريم 2»…
  async function createStudent(draft,options){
    if(!registry())return {ok:false,message:"سجل الطلاب مش جاهز، حدّث الصفحة."};
    const base=String(draft.first_name||"").trim().slice(0,100)||"طالب";
    const taken=new Set(studentsList().map(s=>String(s.username||"").trim().toLowerCase()));
    let n=1,res=null;
    for(let tries=0;tries<8;tries++){
      let name=n===1?base:base+" "+n;
      while(taken.has(name.toLowerCase())){n++;name=base+" "+n}
      res=await saveFile(null,Object.assign({},draft,{username:name}),options);
      if(res&&res.ok)return res;
      if(!/اسم المستخدم/.test(String(res&&res.message||"")))return res;
      taken.add(name.toLowerCase());n++;
    }
    return res||{ok:false};
  }
  function maybeLinkStudents(){
    const uid=currentUser?.id;
    if(linking||VIEWING||!SL()||!uid||!isAdmin||adminFor!==uid||!cloudReady||studentsLoadedFor!==uid||!registry())return;
    if(!lessons.some(L=>SL().pending(L)))return;
    // من غير أي رسالة: لو فيه تعارض أو حفظ شغال بنستنى المرة الجاية
    const busy=()=>{try{return !!pendingScheduleConflict||!!saveInFlight}catch{return true}};
    if(busy())return;
    linking=(async()=>{
      try{
        const before=lessons;
        try{localStorage.setItem("mawaeidi.v2.prelink."+uid,JSON.stringify({at:new Date().toISOString(),lessons:before}))}catch{}
        for(const draft of SL().plan(lessons,studentsList())){
          const res=await createStudent(draft);
          if(!res||!res.ok){linkError=String(res&&res.message||"مقدرناش نضيف طالب.");console.warn("[v2] link: student",linkError);return}
          if(currentUser?.id!==uid)return;
        }
        if(currentUser?.id!==uid)return;
        for(let i=0;i<20&&busy();i++)await new Promise(ok=>setTimeout(ok,500));
        if(busy())return;
        // الحصص ممكن تكون اتغيّرت وإحنا بنعمل الطلاب: بنربط آخر نسخة
        const fresh=SL().link(lessons,studentsList());
        if(fresh.changed&&!await commit(fresh.lessons))linkError="مقدرناش نحفظ الحصص بعد الربط.";
        else linkError="";
      }catch(error){linkError="حصل خطأ وإحنا بنربط.";console.error("[v2] link students",error)}
      finally{linking=null;notify()}
    })();
  }
  function linkStatus(){return {error:linkError,running:!!linking}}
  function linkRetry(){linkError="";maybeLinkStudents();notify();return true}
  // الأسامي اللي محتاجة تختار هي مين (اسم مكرر عند أكتر من طالب)
  const SKIP_KEY=()=>"mawaeidi.v2.linkskip."+(currentUser?.id||"");
  const linkSkips=()=>{try{const v=JSON.parse(localStorage.getItem(SKIP_KEY())||"[]");return Array.isArray(v)?v:[]}catch{return []}};
  function linkReview(){
    if(VIEWING||!SL()||!currentUser||studentsLoadedFor!==currentUser.id)return [];
    try{const skip=linkSkips(),list=studentsList();return SL().review(lessons,list,skip).concat(SL().offRoll(lessons,list,skip,currentDateKey()))}catch{return []}
  }
  // ===== المجموعات: اللي في ملف الطالب هي اللي في الجدول وفي كشف الحضور (قواعدها في student-link.js) =====
  const groups=()=>SL()?SL().groupList(lessons,studentsList(),currentDateKey()):[];
  // picks: [{id,lessons}]: الطالب بيدخل كشف الحصص دي، ويطلع من باقي حصص المجموعات
  async function studentGroups(picks){
    if(VIEWING||!SL())return false;
    const list=studentsList(),today=currentDateKey(),put=now=>SL().setGroups(now,list,picks,today);
    return put(lessons)===lessons||write(put);
  }
  // «يوسف في مجموعة 11؟» (واحد أو أكتر): on بيحطهم في كشفها، وoff بيشيلهم منها ومن ملفاتهم
  async function groupMember(who,key,on){
    const list=studentsList(),g=groups().find(x=>x.key===key),mates=[].concat(who).map(id=>list.find(x=>x.id===id)).filter(Boolean);
    if(!g||!mates.length)return false;
    const ids=g.lessons.map(l=>l.id),rest=lessons.filter(l=>isGroupLesson(l)&&!ids.includes(l.id)).map(l=>({id:l.id,who:SL().membersOf(l,list)}));
    if(!await studentGroups(mates.map(s=>({id:s.id,lessons:rest.filter(l=>l.who.includes(s.id)).map(l=>l.id).concat(on?ids:[])}))))return false;
    let ok=true;
    for(const s of mates){
      const names=SL().groupsIn(s.study_group,x=>x===g.id),next=names.filter(n=>SL().groupId(n)!==g.id);
      if((next.length<names.length)===!!on)continue;
      if(!(await saveFile(s.id,SL().filed(s,on?next.concat(g.name):next)))?.ok)ok=false;
    }
    notify();return ok;
  }
  // حصة المجموعة اتحفظت: ملفات طلابها بتتعدّل وراها. الحصة هي الأساس، فلو ملف اتعطل مفيش حاجة بتضيع
  async function groupFiles(before,lessonId,shown){
    try{
      const changes=!VIEWING&&SL()&&registry()?SL().fileChanges(before,lessons,studentsList(),lessonId,shown):[];
      for(const {id,...draft} of changes)await saveFile(id,draft);
      if(changes.length)notify();
    }catch(error){console.warn("[v2] group files",error)}
  }
  // «مش طالب»: الاسم ده مايتسألش عنه تاني على الجهاز ده
  function linkSkip(lessonId,name){
    try{localStorage.setItem(SKIP_KEY(),JSON.stringify(linkSkips().concat(lessonId+"|"+name).slice(-300)))}catch{}
    notify();return true;
  }
  async function linkPick(lessonId,name,studentId){
    if(VIEWING)return false;
    const L=lessons.find(x=>x.id===lessonId);if(!L||!Array.isArray(L.studentIds))return false;
    let id=studentId;
    if(id==="new"){
      const res=await createStudent({first_name:String(name||"").trim(),status:"حالي",study_type:L.studentType==="group"?"مجموعة":"فردي"});notify();
      if(!res||!res.ok)return false;
      id=res.student.id;
    }
    if(!id)return false;
    const cur=lessons.find(x=>x.id===lessonId);if(!cur)return false;
    const ids=(cur.studentIds||[]).includes(id)?cur.studentIds:(cur.studentIds||[]).concat(id);
    return saveLesson(Object.assign({},cur,{studentIds:ids}));
  }
  // الصورة اللي اتختارت للطالب الجديد وانت بتضيف الحصة بتتحفظ في ملفه: المرفوعة على السيرفر، والشكل الجاهز على الجهاز
  const photoFileOf=pic=>{
    const m=/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(pic||"");if(!m)return null;
    return new File([Uint8Array.from(atob(m[2]),ch=>ch.charCodeAt(0))],"student."+m[1].slice(6),{type:m[1]});
  };
  function keepPic(id,pic,uploaded){
    try{if(/^avatar-/.test(pic||""))localStorage.setItem("mawaeidi.v2.avatar."+id,pic);
      else if(pic&&!uploaded)localStorage.setItem("mawaeidi.v2.photo."+id,pic)}catch{}
  }
  // طلاب الحصة من شاشة الإضافة/التعديل: [{id} أو {name,pic}] -> أرقام، والجديد بيتعمل طالب
  async function studentsFor(list,ctx){
    const ids=[],extra=ctx||{};
    for(const item of list||[]){
      let id=item&&item.id;
      if(!id){
        const name=String(item&&item.name||"").trim();if(!name)continue;
        const draft={first_name:name,status:"حالي",study_type:extra.group?"مجموعة":"فردي"};
        if(extra.group&&extra.groupName)draft.study_group=String(extra.groupName).trim();
        if(extra.center)draft.institute=String(extra.center).trim();
        const res=await createStudent(draft,{photoFile:photoFileOf(item.pic)});
        if(!res||!res.ok){notify();return null}
        id=res.student.id;keepPic(id,item.pic,!res.photoFailed);notify();
      }
      if(!ids.includes(id))ids.push(id);
    }
    return ids;
  }
  async function studentCommitImport(){
    const r=registry();if(!r)return {ok:false,message:"سجل الطلاب مش جاهز، حدّث الصفحة."};
    const had=new Set(studentsList().map(s=>s.id)),res=await r.commitImport();
    // الطلاب الجداد اللي مجموعتهم ليها حصص في الجدول بيدخلوا كشفها على طول
    if(res?.ok&&SL()&&!VIEWING){
      const teams=groups(),picks=studentsList().filter(s=>!had.has(s.id)&&!["سابق","متوقف مؤقتًا"].includes(s.status))
        .map(s=>({id:s.id,lessons:SL().teamsOf(s,teams).flatMap(g=>g.lessons.map(l=>l.id))})).filter(p=>p.lessons.length);
      if(picks.length)await studentGroups(picks);
    }
    notify();return res;
  }

  // إضافة حصة جديدة: نفس شكل الحصة اللي بيعملها محرر الحصص القديم
  function buildLesson(raw){
    const lesson=window.MawaeidiLessonModel.reviseSchedule(null,{...raw,id:makeId()});
    const single=lesson.singleSession;
    if(single)lesson.id="once-"+single.date+"-"+single.time.replace(":","")+"-"+lesson.id;
    return lesson;
  }
  function lessonConflicts(candidate){try{return conflicts(candidate)}catch(error){console.warn("[v2] conflicts",error);return []}}
  function duplicateTime(lesson){
    const times=lesson.schedules.map(s=>s.day+"|"+s.time);
    return new Set(times).size!==times.length;
  }
  // الأيام اللي فاتت قبل ما الحصة تتضاف: حصة في يوم بره المواعيد (extra)، وحالة كل يوم (marks)، كله في حفظة واحدة مع الحصة
  function withPast(lesson,past,startOn=""){
    const M=window.MawaeidiLessonModel;let next=startOn?M.withLessonStart(lesson,startOn):lesson;
    for(const x of past?.extra||[])next=M.withExtraDay(next,x.date,x.time,x);
    for(const m of past?.marks||[])next=lessonWithSessionStatus(next,{lessonId:next.id,date:m.date,time:m.time,kind:m.kind||"base",recordId:m.recordId||""},m.status,"","",m.note||"",m.why||"");
    return next;
  }
  async function addLesson(raw,startOn="",track=true,past=null,shown=[]){
    const lesson=buildLesson(raw);
    if((!lesson.schedules.length&&!lesson.singleSession)||!lesson.name||duplicateTime(lesson))return null;
    // المجموعة الجديدة: تسجيل الحضور بيتفعّل معاها، إلا لو المعلم اختار من غيره وهو بيضيفها
    if(track&&lesson.type==="teach"&&lesson.studentType==="group")
      return await saveLesson(lesson,{lessonId:lesson.id,name:lesson.name,enabled:true,existing:false},false,startOn,past,shown)?lesson:null;
    const before=lessons;
    if(!await commit([...lessons,withPast(lesson,past,startOn)]))return null;
    if(isGroupLesson(lesson))groupFiles(before,lesson.id,shown);
    return lesson;
  }

  // تعديل حصة: نفس مسار الحفظ بتاع المحرر القديم (ومعاه إعداد الحضور للمجموعات)
  async function attendanceConfig(lessonId){
    try{return currentUser&&attendanceWorkspace?!!await attendanceWorkspace.configuration(currentUser.id,lessonId):false}
    catch(error){console.warn("[v2] attendance config",error);return null}
  }
  async function saveLesson(lesson,attendanceChange,resume=false,startOn="",past=null,shown=[]){
    if(duplicateTime(lesson))return false;
    if(resume){lesson=changePause(lesson,false);if(conflicts(lesson).length)return false}
    let before=lessons;
    if(!await write(now=>{
      before=now;lesson=withPast(window.MawaeidiLessonModel.reviseSchedule(now.find(l=>l.id===lesson.id),lesson),past,startOn);
      const next=now.some(l=>l.id===lesson.id)?now.map(l=>l.id===lesson.id?lesson:l):[...now,lesson];
      return isGroupLesson(lesson)&&SL()?.spread?SL().spread(now,next,lesson.id,studentsList(),currentDateKey()):next;
    },attendanceChange||null))return false;
    if(isGroupLesson(lesson)||isGroupLesson(before.find(l=>l.id===lesson.id)))groupFiles(before,lesson.id,shown);
    // تشغيل الحضور لمجموعة قديمة: من أول حصة متسجلة أو أول الباقة، وإلا من النهارده (مش من أول الشهر)
    if(!startOn&&attendanceChange?.fresh&&!await attendanceSince(lesson.id,rollsFrom(lesson,attendanceChange.since)))flashNote="بس كشف الحضور ممكن يبدأ من أول الشهر.";
    if(startOn&&isGroupLesson(lesson)&&!await attendanceSince(lesson.id,startOn))flashNote="بس كشف الحضور لسه من تاريخه القديم، حدّد بداية الحصة تاني من التعديل.";
    render();return true;
  }
  // الكشف والباقة لازم يعدّوا نفس الحصص، فالكشف بيبدأ مع الأقدم فيهم
  function rollsFrom(lesson,since=""){
    const b=lesson.billing,packs=b?.mode==="package"?[b.start]:[],P=window.MawaeidiPackage;
    return [since,P?.firstRecorded(lesson,(b?.history||[]).map(h=>h.end).sort().pop()||"")||"",...packs,currentDateKey()].filter(Boolean).sort()[0];
  }
  // كشف المجموعة بيبدأ من يوم بداية الحصة، عشان الأسابيع اللي فاتت تظهر وتتسجل
  async function attendanceSince(lessonId,start){
    try{
      const {error}=await cloud.from(ATT_GROUPS).update({active_since:start}).eq("user_id",currentUser.id).eq("lesson_id",lessonId).neq("active_since","");
      if(error)throw error;
      attendanceReset();return true;
    }catch(error){console.error("[v2] attendance start",error);return false}
  }
  // الحصة اللي عدّت ولسه ما اتسجلتش «مستنية تسجيل» لمدة يومين من آخرها،
  // وبعدها بتتحسب «اتدرست» لوحدها (في الباقة والأرقام) وبتختفي من «محتاج تسجّله».
  const AUTO_DONE_MS=48*3600000;
  function autoDone(o){
    if(!o||occurrenceRawStatus(o)!=="default"||!occurrenceHasEnded(o))return false;
    // حصة من غير تسجيل حضور: بتتحسب أول ما تخلص
    if(o.lesson?.attendance==="off")return true;
    let start=null;try{start=wallTimeToInstant(o.date,o.time,SCHEDULE_TIMEZONE)}catch{}
    if(!start)return o.date<=addDaysToDateKey(currentDateKey(),-2);
    return start.getTime()+(Number(o.duration||o.lesson?.duration)||60)*60000+AUTO_DONE_MS<=Date.now();
  }
  function awaiting(o){return !!o&&occurrenceRawStatus(o)==="default"&&occurrenceHasEnded(o)&&!autoDone(o)}
  // كشف المجموعة: الحضور بتاعها متخزن في كشوف لوحدها، فبنحمّل كشوف الشهر مرة ونعرف منها مين لسه من غير كشف
  const rollCache=new Map();
  let rollStamp=0;
  function rollMonth(ym){
    const key=(currentUser?.id||"")+":"+ym,old=rollCache.get(key);
    if(old&&(old.loading||Date.now()-old.at<5*60000))return old.rows;
    const entry={loading:true,at:Date.now(),rows:old?old.rows:null,later:[]};rollCache.set(key,entry);
    entry.done=Promise.resolve().then(()=>attendanceMonth(ym)).then(rows=>{entry.rows=entry.later.reduce((list,keep)=>keep(list),rows);entry.failed=false},()=>{entry.failed=true}).then(()=>{entry.loading=false;entry.at=Date.now();if(rollCache.get(key)===entry)notify()});
    return entry.rows;
  }
  const rollFailed=ym=>!!rollCache.get((currentUser?.id||"")+":"+ym)?.failed;
  // الكشوف اللي ما اتحمّلتش: محاولة تانية دلوقتي
  function rollRetry(ym){const key=(currentUser?.id||"")+":"+ym;if(!rollCache.get(key)?.loading)rollCache.delete(key);rollMonth(ym);notify()}
  // الباقة: «فاضل كام حصة» وآخر حصة (بتتحسب مرة لكل نسخة من الحصة، وبتتجدد كل دقيقة)
  const pkgCache=new WeakMap();
  function pkg(lesson){
    const P=window.MawaeidiPackage;
    if(!P||!lesson||!lesson.billing||lesson.billing.mode!=="package")return null;
    const today=currentDateKey(),slot=today+"|"+Math.floor(Date.now()/60000),hit=pkgCache.get(lesson);
    if(hit&&hit.slot===slot)return hit.info;
    const info=P.packageInfo(lesson,today,{occurrences:(d,list)=>datedOccurrencesForDate(d,list),ended:o=>autoDone(o),waiting:o=>awaiting(o)});
    pkgCache.set(lesson,{slot,info});return info;
  }
  // كل باقات الحصة بالترتيب، القديمة وبعدها الحالية، وحصص كل واحدة. عشان كشف الحضور يتقسم عليها
  const packCache=new WeakMap();
  function packs(lesson){
    const P=window.MawaeidiPackage,b=lesson?.billing;
    if(!P||!b)return [];
    const today=currentDateKey(),slot=today+"|"+Math.floor(Date.now()/60000),hit=packCache.get(lesson);
    if(hit&&hit.slot===slot)return hit.list;
    const on=(d,list)=>datedOccurrencesForDate(d,list),key=o=>o.date+"|"+o.time,list=(b.history||[]).map(h=>{
      const sessions=P.packageSessions(lesson,h,on).sessions.filter(o=>o.date<=h.end);
      return {start:h.start,end:h.end,size:h.size,current:false,used:sessions.length,keys:sessions.map(key)};
    });
    const info=pkg(lesson);
    if(info)list.push({start:info.start,end:info.end,size:info.size,current:true,used:info.used,left:info.left,waiting:info.waiting,finished:info.finished,keys:info.sessions.map(key)});
    packCache.set(lesson,{slot,list});return list;
  }
  // أول كشف محفوظ فيه حضور للمجموعة: الكشوف القديمة بتتحسب من الباقة حتى لو الحصة نفسها ما اتعلّمتش
  async function attendanceFirst(lessonId){
    try{
      const userId=cloudReady?currentUser?.id:null,model=window.MawaeidiAttendanceModel;if(!userId||!model)return "";
      const {data,error}=await cloud.from(ATT_SESSIONS).select("session_date,students").eq("user_id",userId).eq("lesson_id",lessonId).order("session_date").range(0,9);
      if(error)throw error;
      return (data||[]).find(r=>(r.students||[]).some(s=>Object.hasOwn(model.statuses,s.status)))?.session_date||"";
    }catch(error){console.warn("[v2] first roll",error);return ""}
  }
  // أول يوم في الباقة تلقائي: ميعاد أول حصة جاية للحصة دي (ولو مفيش مواعيد: النهارده)
  function firstUpcoming(raw){
    const t=currentDateKey();
    let L;try{L=normalizeLesson(Object.assign({},raw,{id:raw&&raw.id&&raw.id!=="new"?raw.id:"v2-probe",name:raw&&raw.name||"x",pauses:[]}))}catch{return t}
    if(!L.schedules.length&&!L.singleSession)return t;
    for(let i=0;i<120;i++){const d=addDaysToDateKey(t,i);if(datedOccurrencesForDate(d,[L]).some(o=>!occurrenceHasEnded(o)&&occurrenceRawStatus(o)==="default"))return d}
    return t;
  }
  const lessonPaused=L=>!!L?.pauses?.some(p=>!p.to);
  function changePause(L,on){
    if(on===lessonPaused(L))return L;
    const date=currentDateKey(),time=currentTimeKey();
    const pauses=(L.pauses||[]).map(p=>({...p}));
    if(on)pauses.push({from:date,fromTime:time,to:""});
    else Object.assign(pauses[pauses.length-1],{to:date,toTime:time});
    return normalizeLesson({...L,pauses});
  }
  async function pauseLessons(ids,on){
    if(!Array.isArray(ids)||!ids.length)return true;
    const next=lessons.map(L=>ids.includes(L.id)?changePause(L,on):L);
    if(!on&&next.some((L,i)=>L!==lessons[i]&&conflicts(L).length))return false;
    return next.every((L,i)=>L===lessons[i])||commit(next);
  }
  // تجديد الباقة أو توقيف الحصص، ومعاهم رسالة وزرار «تراجع» بيرجّع الحصة زي ما كانت
  async function packageAction(id,kind,size){
    const before=lessons.find(l=>l.id===id);if(!before)return false;
    const ok=await (kind==="renew"?pkgRenew(id,size):pauseLessons([id],kind==="pause"));
    if(!ok)return false;
    const after=lessons.find(l=>l.id===id),snap=JSON.stringify(after),name=String(before.name||"").trim();
    flash(kind==="renew"?"اتجددت باقة "+name:kind==="pause"?"وقفت حصص "+name:"رجعت حصص "+name,{label:"تراجع",done:"رجعت زي ما كانت",fail:"ما قدرناش نرجّعها. راجع الاتصال وجرّب تاني.",
      run:()=>{const now=lessons.find(l=>l.id===id);return now&&JSON.stringify(now)===snap?commit(lessons.map(l=>l.id===id?before:l)):false}});
    return true;
  }
  // مجموعة قديمة من غير كشف: بنفعّل الحضور من نفس المكان، ويبدأ من يوم الحصة
  async function attendanceEnable(id,since=""){
    const L=lessons.find(l=>l.id===id);
    if(!L||!isGroupLesson(L)||L.type!=="teach")return false;
    if(!await saveLesson(L,{lessonId:L.id,name:L.name,enabled:true,existing:true}))return false;
    // من غير كده السيرفر بيبدأ الكشف من أول الشهر، فتظهر حصص قديمة مستنية تسجيل
    if(!await attendanceSince(id,rollsFrom(L,since)))return false;
    attendanceReset();notify();return true;
  }
  async function pkgRenew(id,size){
    const cur=lessons.find(l=>l.id===id),P=window.MawaeidiPackage;
    if(!cur||!P||!pkg(cur)?.finished)return false;
    const active=changePause(cur,false);
    if(active!==cur&&conflicts(active).length)return false;
    return saveLesson({...active,billing:P.renewBilling(active,pkg(cur),size,currentDateKey())});
  }
  // ===== «الحصة دي اتاخدت؟» =====
  // الإجابة بتظهر على طول في كل الصفحات وبتتحفظ وراها. لو المعلم غيّر رأيه قبل ما تتحفظ، آخر إجابة هي اللي بتتحفظ.
  // كل إجابة بتتخزن كتعديل على حصة بعينها، فلو الجدول اتغيّر من جهاز تاني بتتحط على النسخة الجديدة.
  const asks=new Map();
  // base آخر جدول محفوظ، و mine نفس الجدول وعليه الإجابات اللي لسه بتتحفظ
  let base=null,mine=null,flushing=null;
  const AM=()=>window.MawaeidiAttendanceModel,AW=()=>window.MawaeidiAnswer;
  const askOf=o=>({lessonId:o.lesson.id,date:o.date,time:o.time,kind:o.kind||"base",recordId:o.kind==="replacement"?o.recordId||"":""});
  const askKey=c=>JSON.stringify([c.lessonId,c.kind,c.kind==="replacement"?c.recordId:c.date+" "+c.time]);
  // أي حصة اتسجلت: الباقة الجديدة بتبدأ لوحدها لو اللي قبلها خلصت، وبتتشال لو اتراجع عنها
  function settled(L){
    const P=window.MawaeidiPackage;
    return P&&L.billing?.mode==="package"?P.settle(L,currentDateKey(),{occurrences:(d,list)=>datedOccurrencesForDate(d,list),ended:o=>autoDone(o),waiting:o=>awaiting(o)}):L;
  }
  function applyAsk(list,ask){
    const i=list.findIndex(l=>l.id===ask.lessonId),L=list[i];if(!L)return list;
    const rec=ask.kind==="replacement"?replacementSessionRecord(L,ask.recordId):baseSessionRecord(L,ask.date,ask.time);
    const raw=rec?.status||"default",note=String(ask.note??rec?.note??"").trim();
    let next=null;
    if(ask.status){
      if(ask.kind==="replacement"&&!rec)return list;
      // ميعاد بديل اتنقل وبعدها الإجابة اتغيّرت: بيرجع لمكانه الأول وبعدين ياخد حالته
      const home=ask.kind==="replacement"&&ask.status!=="rescheduled"&&!!ask.toDate&&(rec.date!==ask.toDate||rec.time!==ask.toTime);
      if(!home&&ask.status!=="rescheduled"&&(ask.status==="automatic"?"default":ask.status)===raw&&(ask.why||"")===(rec?.attendanceKind||"")&&note===(rec?.note||"")&&!rec?.viaRoll)return list;
      next=settled(lessonWithSessionStatus(home?lessonWithSessionStatus(L,ask,"rescheduled",ask.toDate,ask.toTime,note):L,ask,ask.status,ask.toDate||"",ask.toTime||"",note,ask.why||""));
    }else{
      if(note===(rec?.note||""))return list;
      if(rec)next=normalizeLesson({...L,sessionRecords:L.sessionRecords.map(r=>r===rec?{...r,note,updatedAt:new Date().toISOString()}:r)});
      else if(ask.kind!=="replacement")next=lessonWithSessionStatus(L,ask,"automatic","","",note);
    }
    return next?list.map((l,k)=>k===i?next:l):list;
  }
  function rebase(list){base=list;lessons=mine=[...asks.values()].reduce(applyAsk,list)}
  // كشف الحصة دي من كشوف الشهر: بميعادها الأصلي، أو بميعادها دلوقتي
  function rollRecord(group,o){
    const hm=t=>String(t||"").slice(0,5),from=o.sourceDate||o.date,at=o.sourceTime||o.time,list=group?.records||[];
    return list.find(r=>r.source_date===from&&hm(r.source_time)===at)||list.find(r=>r.session_date===o.date&&hm(r.session_time)===o.time)||null;
  }
  const marksOn=(students,want)=>{const by=new Map(want.map(s=>[s.id||s.name,s.status]));return students.map(s=>({...s,status:by.get(s.id||s.name)??s.status}))};
  function rollWith(students,roll){
    if(roll.clear)return students.map(s=>({...s,status:""}));
    return AW().assume(roll.students?marksOn(students,roll.students):students,"completed");
  }
  // كشف المجموعة للعرض: off = الحضور واقف فيها أو مالهاش طلاب، loading/failed = الكشوف لسه ما اتحمّلتش
  function rollOf(o){
    if(!o||!isGroupLesson(o.lesson))return {state:"off",students:[]};
    const ym=o.date.slice(0,7),from=(o.sourceDate||o.date).slice(0,7),rows=rollMonth(ym),find=list=>list?.find(g=>g.lessonId===o.lesson.id);
    if(!rows)return {state:rollFailed(ym)?"failed":"loading",students:[]};
    const group=find(rows);if(!group?.active)return {state:"off",students:[]};
    const saved=rollRecord(group,o)||(from!==ym?rollRecord(find(rollMonth(from)),o):null),ask=asks.get(askKey(askOf(o)));
    const students=saved?.students?.length?saved.students:AM().roster(o.lesson.groupStudents);
    return {state:students.length?"ok":"off",students:ask?.roll?rollWith(students,ask.roll):students,topic:saved?.topic||""};
  }
  // اللي هيتكتب في الكشف مع الإجابة. {} = مفيش كشف يتكتب
  async function rollPlan(ask,fresh){
    const L=lessons.find(l=>l.id===ask.lessonId);if(!L||!isGroupLesson(L))return {};
    const rec=ask.kind==="replacement"?replacementSessionRecord(L,ask.recordId):null;
    const o={date:rec?.date||ask.date,time:rec?.time||ask.time,sourceDate:rec?.sourceDate||ask.date,sourceTime:rec?.sourceTime||ask.time};
    const ym=o.date.slice(0,7),key=(currentUser?.id||"")+":"+ym;
    if(!rollMonth(ym))await rollCache.get(key)?.done;
    const rows=rollMonth(ym);if(!rows)return null;
    const group=rows.find(g=>g.lessonId===L.id);if(!group?.active)return {};
    let saved=rollRecord(group,o);
    if(fresh||!saved&&rec){
      const {data,error}=await cloud.from(ATT_SESSIONS).select(ATT_FIELDS).eq("user_id",currentUser.id).eq("lesson_id",L.id).eq("source_date",o.sourceDate).in("source_time",[o.sourceTime,o.sourceTime+":00"]).maybeSingle();
      if(error)throw error;
      saved=data||null;if(saved)keepRoll(currentUser.id,saved);
    }
    const before=saved?.students?.length?saved.students:AM().roster(L.groupStudents),students=rollWith(before,ask.roll);
    if(!students.length||before.every((s,i)=>(s.status||"")===students[i].status)&&(saved||ask.roll.clear))return {};
    return {session:{...o,revision:Number(saved?.revision)||0},students,topic:saved?.topic||""};
  }
  // الكشف المحفوظ بيدخل في كشوف الشهر المتحمّلة
  function keepRoll(user,roll){
    const hm=t=>String(t||"").slice(0,5),row={...roll,source_time:hm(roll.source_time),session_time:hm(roll.session_time)};
    const at={date:row.session_date,time:row.session_time,sourceDate:row.source_date,sourceTime:row.source_time};
    const keep=rows=>rows.map(g=>g.lessonId===row.lesson_id?{...g,records:g.records.filter(r=>r!==rollRecord(g,at)).concat(row)}:g);
    const entry=rollCache.get(user+":"+at.date.slice(0,7));
    if(entry?.loading)entry.later.push(keep);
    if(entry?.rows)entry.rows=keep(entry.rows);
    rollStamp++;attendanceWorkspace?.reset();
  }
  async function rollSave(user,ask,plan,next){
    const students=withStudentIds(ask.lessonId,plan.students),s=plan.session;
    let res=null;
    try{res=await saveAttendanceRoll(user,ask.lessonId,s,students,plan.topic,{plan:next})}catch(error){console.error("[v2] roll",error);return "unknown"}
    if(!res?.ok)return res?.reason==="conflict"||res?.reason==="changed"?res.reason:false;
    keepRoll(user,{lesson_id:ask.lessonId,source_date:s.sourceDate,source_time:s.sourceTime,session_date:s.date,session_time:s.time,topic:plan.topic,students,revision:s.revision});
    return true;
  }
  const nap=ms=>new Promise(done=>setTimeout(done,ms));
  const inFlight=async()=>{while(saveInFlight)await nap(60)};
  async function flushAsks(){
    let good=true,tries=0;
    while(asks.size){
      const jobs=[...asks.values()],user=currentUser?.id,rolls=[];
      let res=cloudReady&&!!user&&!pendingScheduleConflict;
      for(const ask of jobs)if(res&&ask.roll){
        const plan=await rollPlan(ask,tries>0).catch(error=>{console.error("[v2] roll",error);return null});
        if(!plan)res=false;else if(plan.students)rolls.push([ask,plan]);
      }
      if(res)await inFlight();
      if(res&&(currentUser?.id!==user||!cloudReady||pendingScheduleConflict))res=false;
      if(res){
        // نسخة أحدث وصلت في السكة: الإجابات بتتحط عليها
        if(lessons!==mine)rebase(lessons);
        const sent=lessons,changed=sent!==base;
        if(!rolls.length)res=changed?await persist(true,null,true):true;
        for(const [i,[ask,plan]] of rolls.entries()){
          res=await rollSave(user,ask,plan,!i&&changed?sent:null);
          if(res!==true)break;
          base=sent;
        }
        if(res===true)base=sent;
        // نسخة أحدث على السيرفر، أو النت فصل قبل الرد: بنجيب آخر جدول، والإجابة بتتحط عليه لو مش فيه
        if(res!==true&&res!==false&&++tries<3&&(res==="changed"||await refreshFromCloud(true)||res==="conflict"))continue;
      }
      if(res===true){
        tries=0;
        // «لأ» في مجموعة بتغيّر أرقام الحضور من غير ما تكتب كشف
        if(!rolls.length&&jobs.some(ask=>isGroupLesson(lessons.find(l=>l.id===ask.lessonId))))rollStamp++;
        for(const ask of jobs)if(asks.get(ask.key)===ask){asks.delete(ask.key);ask.waiters.forEach(done=>done(true))}
        continue;
      }
      good=false;
      const lost=[...asks.values()];asks.clear();
      if(lessons===mine)lessons=base;
      lost.forEach(ask=>ask.waiters.forEach(done=>done(false)));
    }
    base=mine=null;flushing=null;
    if(good){render();tidyQuestions()}
    else{notify();if(!pendingScheduleConflict)flash("ما اتحفظش. راجع الاتصال وجرّب تاني.",null,true)}
  }
  // list = [{o, a, students?, date?, time?, note?}]
  // a = الإجابة (lesson-answer.js)، null = تراجع والحصة ترجع «لسه ما اتسجلتش»، undefined = الملاحظة بس
  // students = مين غاب. من غيرها كل اللي مش متعلّم حاضر. date/time = الميعاد الجديد لو «أديها في يوم تاني»
  function answerAll(list){
    if(pendingScheduleConflict){showScheduleConflict();return Promise.resolve(false)}
    if(!cloudReady||!currentUser||!list.length)return Promise.resolve(false);
    const next=[];
    for(const {o,a,students,date,time,note} of list){
      const L=o&&lessons.find(l=>l.id===o.lesson.id);if(!L)return Promise.resolve(false);
      const ask=askOf(o);ask.key=askKey(ask);
      if(note!==undefined)ask.note=String(note);
      if(a!==undefined){
        const put=a?AW().write(a,L):{status:"automatic",kind:""};
        if(!put||put.status==="rescheduled"&&(!validDateKey(date)||!TIME_RE.test(time||"")))return Promise.resolve(false);
        Object.assign(ask,{status:put.status,why:put.kind,toDate:date||"",toTime:time||""});
        ask.roll=!isGroupLesson(L)||a?.held==="no"?null:a?{students}:{clear:true};
      }
      next.push(ask);
    }
    if(!asks.size)base=mine=lessons;else if(lessons!==mine)rebase(lessons);
    return new Promise(done=>{
      let left=next.length,all=true;const one=ok=>{all=all&&ok;if(!--left)done(all)};
      for(const ask of next){
        const old=asks.get(ask.key);
        if(ask.roll&&!ask.roll.clear&&!ask.roll.students&&old?.roll?.students)ask.roll=old.roll;
        const now={...old,...ask,waiters:(old?.waiters||[]).concat(one)};
        asks.set(ask.key,now);
        try{lessons=mine=applyAsk(lessons,now)}catch(error){console.error("[v2] answer",error);asks.delete(ask.key);now.waiters.forEach(tell=>tell(false))}
      }
      if(asks.size&&!flushing)flushing=inTurn(flushAsks).catch(error=>{
        console.error("[v2] answers",error);
        const lost=[...asks.values()];asks.clear();flushing=null;
        lost.forEach(ask=>ask.waiters.forEach(tell=>tell(false)));notify();
      });
      notify();
    });
  }
  const answer=(o,a,more)=>answerAll([{...more,o,a}]);
  // الحصة دي فين في باقتها وفي حساب شهرها، عشان الإجابة تقول أثرها على طول:
  // pack {where,size,left,number,end,renewed,next}، month {left,total} للشهري، money {period,index,value,price,currency}
  function lessonSpot(o){
    const L=o&&lessons.find(l=>l.id===o.lesson.id),P=window.MawaeidiPackage,out={pack:null,month:null,money:null};
    if(!L||!P)return out;
    const mode=L.billing?.mode,ym=o.date.slice(0,7),at=s=>s.date===o.date&&s.time===o.time,on=(d,list)=>datedOccurrencesForDate(d,list),info=pkg(L);
    if(info){
      const where=P.sessionPlace(L.billing,info,o.date,o.time);
      // يوم آخر حصة في باقة ممكن يبقى أول يوم في اللي بعدها، فبنختار اللي الحصة دي منها
      const old=where==="old"?L.billing.history.filter(h=>o.date>=h.start&&o.date<=h.end).map(h=>({size:h.size,end:h.end,number:P.packageSessions(L,h,on).sessions.findIndex(at)+1})):[];
      out.pack=old.length?{where,...(old.find(h=>h.number)||old[0])}:
        {where,size:info.size,left:info.left,end:info.end,number:P.sessionNumber(info,o.date,o.time),renewed:!!L.billing.history?.length,next:""};
      if(where==="after")for(let i=0,d=o.date;i<120&&!out.pack.next;i++,d=addDaysToDateKey(d,1))
        if(on(d,[L]).some(x=>(d>o.date||x.time>o.time)&&P.counts(x)))out.pack.next=d;
    }else if(mode==="monthly"){
      let total=0,done=0;
      for(let d=ym+"-01";d.slice(0,7)===ym;d=addDaysToDateKey(d,1))for(const x of on(d,[L])){
        const raw=occurrenceRawStatus(x);if(raw==="rescheduled")continue;
        total++;if(raw!=="default"||autoDone(x))done++;
      }
      out.month={total,left:total-done};
    }
    if((mode==="package"||mode==="monthly")&&money().state==="ready"){
      const list=moneyAccount(L).periods,part=MM().sessionPart(list,o.date,o.time);
      const period=part?.period||list.filter(p=>p.month?p.month===ym:mode==="package"&&p.start<=o.date).pop()||null;
      if(period)out.money={period,index:part?part.index:-1,value:part?part.value:0,price:period.price,currency:period.currency};
    }
    return out;
  }
  // أقرب الأيام اللي الساعة دي فاضية فيها، لو الحصة هتتدّى في يوم تاني
  function freeDays(o,count=4){
    const L=o&&lessons.find(l=>l.id===o.lesson.id),today=currentDateKey(),out=[];if(!L)return out;
    for(let i=0,d=o.date<today?today:addDaysToDateKey(o.date,1);i<21&&out.length<count;i++,d=addDaysToDateKey(d,1)){
      if(d===today&&mins(o.time)<=mins(currentTimeKey())||datedOccurrencesForDate(d,[L]).length||moveProblem(o,d,o.time,"once"))continue;
      out.push(d);
    }
    return out;
  }
  // ===== حساب الشهر =====
  // الأسعار والفلوس اللي دخلت في جدول لوحده مش جوه الحصة: نسخة قديمة من البرنامج بتمسح من الحصة أي خانة ما تعرفهاش،
  // ومسح الحصة ما يغيّرش اللي دخل في شهر فات. وما بيظهرش لحد غير صاحبه (ولا في «ادخل حسابه»).
  const MONEY="mawaeidi_money",MONEY_COLS="id,lesson_id,kind,per,on_date,amount,currency,title,detail,note,created_at";
  const MM=()=>window.MawaeidiMoney||null;
  let moneyBox={user:"",state:"idle",rows:[],at:0},moneyMemo={key:null,map:new Map()};
  function money(){
    if(VIEWING||!MM())return {state:"hidden",rows:[]};
    const user=cloudReady&&currentUser?.id||"";
    if(moneyBox.user!==user)moneyBox={user,state:"idle",rows:[],at:0};
    if(user&&moneyBox.state==="idle")moneyLoad();
    return moneyBox;
  }
  async function moneyLoad(){
    const box=moneyBox;if(!box.user||box.busy)return;
    box.busy=true;if(box.state!=="ready")box.state="loading";
    let data=null,error=null;
    try{({data,error}=await cloud.from(MONEY).select(MONEY_COLS).eq("user_id",box.user).order("on_date").order("created_at"))}catch(e){error=e}
    box.busy=false;if(moneyBox!==box)return;
    if(error){console.warn("[v2] money",error);if(box.state!=="ready")box.state="error"}
    else{const old=JSON.stringify(box.rows);box.rows=MM().cleanRows(data);box.state="ready";box.at=Date.now();if(old===JSON.stringify(box.rows)&&box.told)return;box.told=true}
    notify();
  }
  // فتح الصفحة بيجيب اللي اتسجّل من جهاز تاني (مرة كل دقيقة بالكتير)
  const moneyRefresh=()=>{const box=money();if(box.state==="error"||box.state==="ready"&&Date.now()-box.at>60000)moneyLoad()};
  // كل صف رقمه بيتعمل هنا، فلو الرد ضاع في السكة وجرّبنا تاني الفلوس ما بتتسجلش مرتين
  async function moneyWrite({insert=[],update=[],remove=[]}){
    const box=money();if(box.state!=="ready")return false;
    const mine=()=>moneyBox===box&&currentUser?.id===box.user,keep=rows=>{box.rows=MM().cleanRows(rows)};
    try{
      for(const r of insert){
        const row={per:"",title:"",detail:"",note:"",...r,id:r.id||makeId(),user_id:box.user};
        let {data,error}=await cloud.from(MONEY).insert(row).select(MONEY_COLS).single();
        if(error){const again=await cloud.from(MONEY).select(MONEY_COLS).eq("user_id",box.user).eq("id",row.id).maybeSingle();if(again.error||!again.data)throw error;data=again.data}
        if(!mine())return false;
        keep(box.rows.filter(x=>x.id!==data.id).concat(data));
      }
      for(const {id,...values} of update){
        const {data,error}=await cloud.from(MONEY).update(values).eq("user_id",box.user).eq("id",id).select(MONEY_COLS).maybeSingle();
        if(error||!data)throw error||new Error("money_row_missing");
        if(!mine())return false;
        keep(box.rows.map(x=>x.id===id?data:x));
      }
      for(const id of remove){
        const {error}=await cloud.from(MONEY).delete().eq("user_id",box.user).eq("id",id);
        if(error)throw error;
        if(!mine())return false;
        keep(box.rows.filter(x=>x.id!==id));
      }
      notify();return true;
    }catch(error){console.error("[v2] money save",error);if(mine())moneyLoad();notify();return false}
  }
  // دفعة بتتكتب من نافذة الحصة: كل لمسة بتغيّر المطلوب، وآخر مبلغ هو اللي بيتحفظ (من غير مبلغ = الدفعة تتشال)
  const payJobs=new Map();
  function paySet(id,row){
    const job=payJobs.get(id)||{};job.want=row;payJobs.set(id,job);
    return job.run||=(async()=>{
      try{
        for(;;){
          const want=job.want,now=money().rows.find(r=>r.id===id);
          const plan=!want?.amount?now&&{remove:[id]}:!now?{insert:[{...want,id}]}:now.amount!==want.amount||now.currency!==want.currency?{update:[{id,amount:want.amount,currency:want.currency}]}:null;
          if(plan&&!await moneyWrite(plan))return false;
          if(job.want===want)return true;
        }
      }finally{payJobs.delete(id)}
    })();
  }
  const moneyEnv=()=>({today:currentDateKey(),occurrences:(d,list)=>datedOccurrencesForDate(d,list),ended:o=>autoDone(o)});
  function moneyCached(name,make){
    const key=[lessons,money().rows,Math.floor(Date.now()/60000)];
    if(!moneyMemo.key||key.some((x,i)=>x!==moneyMemo.key[i]))moneyMemo={key,map:new Map()};
    if(!moneyMemo.map.has(name))moneyMemo.map.set(name,make());
    return moneyMemo.map.get(name);
  }
  const moneyReport=ym=>moneyCached("r"+ym,()=>MM().monthReport(lessons,money().rows,ym,moneyEnv()));
  const moneyAccount=lesson=>moneyCached("a"+lesson.id,()=>MM().account(lesson,money().rows,moneyEnv()));
  const moneyPriceOf=(lesson,period)=>money().state==="ready"&&lesson?MM().priceFor(lesson,money().rows,moneyEnv(),period):null;
  // {kind:"package"|"month",start,amount,currency}
  async function moneyPrice(lesson,change){
    if(money().state!=="ready")return false;
    const plan=MM().planPrice(lesson,money().rows,moneyEnv(),change);
    return !plan.insert.length&&!plan.update.length||moneyWrite(plan);
  }
  // {kind:"package"|"month",start,when:"late"|"end"}: متأخر، أو بيدفع في الآخر
  async function moneyWhen(lesson,change){
    if(money().state!=="ready")return false;
    const plan=MM().planWhen(lesson,money().rows,moneyEnv(),change);
    return !plan.insert.length&&!plan.update.length||moneyWrite(plan);
  }
  // بعد حفظ الحصة: السعر الجديد، ولو الحساب ما بقاش شهري الشهور القديمة بتفضل بسعرها
  async function moneyAfterLesson(id,price){
    const box=money(),L=lessons.find(l=>l.id===id);
    if(!L||box.state!=="ready")return !price;
    const mode=L.billing?.mode||"none",monthly=box.rows.filter(r=>r.lesson_id===id&&r.kind==="price"&&r.per==="month");
    if(mode==="none"&&monthly.length&&monthly[monthly.length-1].amount){
      const ym=MM().monthOf(currentDateKey()),used=moneyEnv();let held=false;
      for(let d=ym+"-01";d<=used.today&&!held;d=addDaysToDateKey(d,1))held=used.occurrences(d,[L]).some(o=>window.MawaeidiPackage.isUsed(o,used.ended));
      if(!await moneyWrite({insert:[{lesson_id:id,kind:"price",per:"month",on_date:(held?MM().nextMonth(ym):ym)+"-01",amount:0,currency:monthly[monthly.length-1].currency}]}))return false;
    }
    if(!price||mode==="none")return true;
    return moneyPrice(L,{kind:mode==="package"?"package":"month",start:mode==="package"?L.billing.start:MM().monthOf(currentDateKey())+"-01",...price});
  }
  async function trashLesson(id){
    if(!await write(now=>now.some(l=>l.id===id)?now.filter(l=>l.id!==id):null))return false;
    render();return true;
  }
  let zoneCache=null;
  function zones(){
    if(!zoneCache){try{zoneCache=timeZoneCatalog().map(e=>({v:e.zone,l:e.label}))}catch{zoneCache=[]}}
    return zoneCache;
  }

  // الساعة العالمية: نفس إعدادات الساعة المحفوظة في الحساب
  function worldInfo(){
    let base="Africa/Cairo",saved=[];
    try{base=savedWorldClockBase()||base}catch{}
    try{saved=(savedWorldClockZones()||[]).slice()}catch{}
    return {base,saved};
  }
  // التذكيرات: المواعيد الفردية (mawaeidi_events) + التنبيهات المتوقعة + حالة الجهاز
  let notifCache=null,notifAt=0,notifLoading=false,askTried=false;
  function notifState(){
    if(!notifLoading&&Date.now()-notifAt>30000){
      notifLoading=true;
      const native=Boolean(window.MawaeidiNative?.isNative);
      Promise.resolve().then(()=>native?window.MawaeidiNative.getAlarmState():readNotificationState()).then(st=>{
        const ready=native?Boolean(st.available&&st.enabled&&st.notificationsAllowed&&st.exactAlarmAllowed):Boolean(st.enabled&&st.permission==="granted"&&!st.error);
        notifCache={native,ready,ask:native?"":st.ask||"",enabled:!!st.enabled,permission:st.permission||"",requiresInstall:!!st.requiresInstall,supported:st.supported!==false,leads:normalizeNotificationLeads(st.leads||savedNotificationLeads())};
        // السؤال بعد الحصة شغال من الأول على أي جهاز تنبيهاته شغالة، والمدرس يقدر يقفله من الإعدادات
        if(ready&&!native&&!st.ask&&!askTried){askTried=true;notifAsk(true)}
      }).catch(()=>{notifCache={native:false,ready:false,enabled:false,error:true,leads:savedNotificationLeads()}})
        .finally(()=>{notifLoading=false;notifAt=Date.now();notify()});
    }
    return notifCache;
  }
  // لوحة الإدارة: نفس قراءة admin.html (دالة محمية للمدير فقط)، للقراءة بس
  let adminCache=null,adminAt=0,adminLoading=false;
  function adminUsage(force){
    if(!currentUser||!isAdmin)return null;
    if(adminCache&&adminCache.uid!==currentUser.id){adminCache=null;adminAt=0}
    if(!adminLoading&&(force||Date.now()-adminAt>120000)){
      adminLoading=true;const uid=currentUser.id;
      Promise.resolve().then(()=>cloud.rpc("mawaeidi_admin_usage",{p_days:90})).then(({data,error})=>{
        if(error){adminCache={uid,ok:false,at:Date.now(),denied:error.code==="42501"||/admin_only/i.test(error.message||"")};return}
        adminCache={uid,ok:true,at:Date.now(),users:Array.isArray(data?.users)?data.users:[],sessions:Array.isArray(data?.sessions)?data.sessions:[]};
      }).catch(()=>{adminCache={uid,ok:false,at:Date.now()}})
        .finally(()=>{adminLoading=false;adminAt=Date.now();notify()});
    }
    return adminCache;
  }
  // شاشات الإدارة الجديدة: نفس خدمات admin.html (قائمة الحسابات، كلمة المرور، المعاينة، الأجهزة)
  async function adminAccounts(payload){
    if(!currentUser||!isAdmin||typeof cloud==="undefined"||!cloud)throw new Error("admin_only");
    const {data,error}=await cloud.functions.invoke("mawaeidi-admin-accounts",{body:payload});
    if(error){let detail=null;try{detail=await error.context?.json?.()}catch{}throw new Error(detail?.error||data?.error||"service_unavailable")}
    if(!data||data.error)throw new Error(data?.error||"service_unavailable");
    return data;
  }
  const ADMIN_RPC=new Set(["mawaeidi_admin_usage_versions","mawaeidi_admin_support_preview","mawaeidi_admin_support_history","mawaeidi_admin_credentials","mawaeidi_admin_board"]);
  async function adminRpc(name,args){
    if(!currentUser||!isAdmin||!ADMIN_RPC.has(name))throw new Error("admin_only");
    const {data,error}=await cloud.rpc(name,args||{});
    if(error)throw Object.assign(new Error(error.message||"rpc_failed"),{code:error.code});
    return data;
  }
  // ذاكرة مؤقتة لكل حساب مدير: بتتمسح لو الحساب اتغيّر
  const adminStore={uid:null,items:{}};
  function adminCached(key,loader,maxAge){
    if(!currentUser||!isAdmin)return null;
    if(adminStore.uid!==currentUser.id){adminStore.uid=currentUser.id;adminStore.items={}}
    const box=adminStore.items[key]||(adminStore.items[key]={at:0,loading:false,val:null});
    if(!box.loading&&(!box.at||Date.now()-box.at>(maxAge||120000))){
      box.loading=true;const uid=currentUser.id;
      Promise.resolve().then(loader).then(val=>{if(adminStore.uid===uid)box.val={ok:true,data:val}})
        .catch(error=>{if(adminStore.uid===uid)box.val={ok:false,code:String(error&&(error.code||error.message)||"")}})
        .finally(()=>{box.loading=false;box.at=Date.now();notify()});
    }
    return box.val;
  }
  function adminForget(...keys){keys.forEach(k=>{delete adminStore.items[k]});if(keys.includes("usage")){adminAt=0}}
  const adminList=()=>adminCached("list",()=>adminAccounts({action:"list"}).then(d=>Array.isArray(d.users)?d.users:[]));
  const adminVersions=()=>adminCached("versions",()=>adminRpc("mawaeidi_admin_usage_versions").then(d=>Array.isArray(d)?d:[]));
  const adminSaved=()=>adminCached("saved",()=>adminRpc("mawaeidi_admin_credentials",{p_action:"list",p_user_id:null,p_password:null,p_website:null,p_note:null}).then(d=>Array.isArray(d)?d:[]));
  const adminHistory=()=>adminCached("history",()=>adminRpc("mawaeidi_admin_support_history",{p_limit:100}).then(d=>Array.isArray(d)?d:[]),60000);
  const adminPasswordChanges=()=>adminCached("pwchanges",async()=>{
    const {data,error}=await cloud.from("mawaeidi_password_change_events").select("user_id,changed_at");
    if(error)throw error;return data||[];
  });
  const ADMIN_AUDIT="معاينة إدارية من لوحة إدارة الحسابات";
  // «ادخل حسابه» بيتسجل بسبب مختلف عن فتحة صفحة الحساب (اللي بتجيب عدد الحصص والطلاب بس)
  const ADMIN_ENTER="دخول المدير لحساب العضو للقراية بس";
  async function adminPreview(userId,reason){
    const data=await adminRpc("mawaeidi_admin_support_preview",{p_target:userId,p_reason:reason===ADMIN_ENTER?ADMIN_ENTER:ADMIN_AUDIT});
    if(!data||data.readonly!==true||data.user?.id!==userId)throw new Error("invalid_preview_response");
    adminForget("history");
    return data;
  }
  async function adminSavePassword(userId,password,note){
    await adminRpc("mawaeidi_admin_credentials",{p_action:"save",p_user_id:userId,p_password:password,p_website:"مواعيدي",p_note:note||""});
    adminForget("saved");notify();return true;
  }
  // ترتيب الحسابات والمفضلة: بيبان على طول من الجهاز، وبيتحفظ في حساب المدير علشان يظهر على كل أجهزته
  const BOARD_SORTS=["manual","recent","visits","name","new"];
  const boardIds=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==="string"&&x))]:[];
  const boardClean=v=>({order:boardIds(v&&v.order),fav:boardIds(v&&(v.fav||v.favorites)),sort:BOARD_SORTS.includes(v&&v.sort)?v.sort:"recent"});
  const board={uid:null,val:null,dirty:false,busy:false,at:0};
  const boardKey=()=>"mawaeidi.adminBoard."+board.uid;
  function boardStore(){try{localStorage.setItem(boardKey(),JSON.stringify({...board.val,dirty:board.dirty}))}catch{}}
  async function boardSync(){
    if(board.busy)return true;
    const uid=board.uid,sent=board.dirty?board.val:null;board.busy=true;
    let ok=true;
    try{
      const d=await adminRpc("mawaeidi_admin_board",sent?{p_action:"save",p_order:sent.order,p_favorites:sent.fav,p_sort:sent.sort}:{p_action:"get"});
      if(board.uid===uid){
        if(sent){if(board.val===sent)board.dirty=false}
        else if(!board.dirty)board.val=boardClean(d);
        boardStore();
      }
    }catch{ok=false}
    board.busy=false;board.at=Date.now();
    if(board.uid!==uid)return ok;
    notify();
    // اتغيّر حاجة وإحنا بنحفظ: نبعت آخر نسخة
    return ok&&board.dirty?boardSync():ok;
  }
  function adminBoard(){
    if(!currentUser||!isAdmin)return boardClean(null);
    if(board.uid!==currentUser.id){
      Object.assign(board,{uid:currentUser.id,dirty:false,at:0});
      let saved=null;try{saved=JSON.parse(localStorage.getItem(boardKey())||"null")}catch{}
      board.val=boardClean(saved);board.dirty=!!(saved&&saved.dirty);
    }
    if(!board.busy&&Date.now()-board.at>120000)boardSync();
    return board.val;
  }
  // بترجع false لو اتحفظ على الجهاز بس، وهيتبعت لوحده بعدين
  function adminBoardSet(patch){
    adminBoard();if(!board.uid||!currentUser||!isAdmin)return Promise.resolve(false);
    board.val=boardClean({...board.val,...patch});board.dirty=true;boardStore();notify();
    return boardSync();
  }
  let reportLoad=null;
  function loadReport(){
    if(window.MawaeidiDeviceReport)return Promise.resolve(window.MawaeidiDeviceReport);
    if(!reportLoad)reportLoad=new Promise((ok,fail)=>{const t=document.createElement("script");t.src="./admin-device-report.js?v=1";
      t.onload=()=>{ok(window.MawaeidiDeviceReport);notify()};t.onerror=()=>{reportLoad=null;fail(new Error("report_unavailable"))};document.head.appendChild(t)});
    return reportLoad;
  }
  function deviceReport(){if(!window.MawaeidiDeviceReport)loadReport().catch(()=>{});return window.MawaeidiDeviceReport||null}
  let latestApk={at:0,val:null,loading:null};
  function checkLatestApk(){
    if(latestApk.loading)return latestApk.loading;
    latestApk.loading=loadReport().then(()=>fetch("https://api.github.com/repos/arabicwithabdelmalek-cpu/mawaeidi/releases?per_page=30",{credentials:"omit",referrerPolicy:"no-referrer"}))
      .then(r=>{if(!r.ok)throw new Error("release_unavailable");return r.json()})
      .then(list=>{const v=window.MawaeidiDeviceReport?.latestRelease(list);if(!v)throw new Error("release_unavailable");latestApk={at:Date.now(),val:v,loading:null};notify();return v})
      .catch(error=>{latestApk={at:Date.now(),val:latestApk.val,loading:null};notify();throw error});
    return latestApk.loading;
  }
  async function copyText(text){
    try{await navigator.clipboard.writeText(String(text));return true}catch{}
    try{const t=document.createElement("textarea");t.value=String(text);t.setAttribute("readonly","");t.style.cssText="position:fixed;opacity:0";document.body.appendChild(t);t.select();const ok=document.execCommand("copy");t.remove();return ok}catch{return false}
  }
  function upcomingAlerts(){
    const now=Date.now();
    let model={alerts:[],tight:[]};
    try{model=reminderCenterModel(now,currentDateKey(),date=>datedOccurrencesForDate(date,lessons),normalizeNotificationLeads((notifCache&&notifCache.leads)||savedNotificationLeads()))}catch(error){console.warn("[v2] alerts",error)}
    let events=[];
    try{events=(eventsWorkspace&&eventsWorkspace.alarms(now,now+7*86400000)||[]).map(a=>({fire:a.fireAt,at:a.startsAt,name:a.lessonName,lead:a.leadMinutes,time:a.occurrenceTime,lessonId:a.lessonId,event:true}))}catch{}
    return model.alerts.map(a=>Object.assign({event:false},a)).concat(events).sort((a,b)=>a.fire-b.fire);
  }
  function eventsList(){
    try{if(eventsWorkspace&&!eventsWorkspace.ready())eventsWorkspace.refresh().then(ok=>{if(ok)notify()})}catch{}
    try{return eventsWorkspace?eventsWorkspace.list():[]}catch{return []}
  }
  async function testNotification(){
    if(VIEWING)return "denied";
    const native=Boolean(window.MawaeidiNative?.isNative);
    if(native){window.MawaeidiV2.notificationSettings();return "native"}
    if(typeof Notification==="undefined"||Notification.permission!=="granted")return "denied";
    try{return await testNotificationNow()?"ok":"error"}catch{return "error"}
  }
  // المنبه على الجهاز ده: شغال لو إشعاراته شغالة، أو لو المدرس شغّله والمتصفح مانع الإشعارات (بيرن والموقع مفتوح بس)
  const RING_KEY="mawaeidi.v2.alarmOn";
  const ringSaved=()=>{try{return localStorage.getItem(RING_KEY)==="1"}catch{return false}};
  function alarmOn(){const st=notifState();return !!(st&&st.ready)||!window.MawaeidiNative?.isNative&&ringSaved()}
  // ok=اتنفّذ، full=هيوصل والموقع مقفول كمان، text=السبب لو لأ
  async function alarmSwitch(on,leads){
    if(VIEWING)return {ok:false,text:PV_RO};
    if(!on){
      const st=notifState();
      if(!st||st.ready){const r=await notifDisable();if(!r.ok)return r}
      try{localStorage.removeItem(RING_KEY)}catch{}
      notify();return {ok:true};
    }
    const r=await notifEnable(leads);
    try{localStorage.setItem(RING_KEY,"1")}catch{if(!r.ok)return r}
    notify();
    return {ok:true,full:!!r.ok,text:r.ok?"":r.text};
  }
  // الرنّ وانت فاتح الموقع: نفس مواعيد التنبيهات، وبس لو المنبه شغال على الجهاز ده
  function ringAlerts(){
    if(VIEWING||!frame||!cloudReady||window.MawaeidiNative?.isNative)return null;
    if(!alarmOn())return null;
    return upcomingAlerts().map(a=>{
      const left=a.lead===0?"":a.lead===1440?" بكرة":" بعد "+notificationLeadText(a.lead);
      const name=a.event?a.name:/^(مجموع|حصة|درس)/.test(a.name)?a.name:"حصة "+a.name;
      return {...a,title:name+(left||" بدأت"),detail:[a.time?fmt(a.time):"",a.subject,a.teacher?"مع "+a.teacher:""].filter(Boolean).join(" · ")};
    });
  }
  // إعدادات التنبيهات على الويب: نفس خطوات الإعداد القديم من غير النافذة (الموبايل الأصلي بيفتح شاشته)
  const notifReset=()=>{notifAt=0;notifCache=null;notify()};
  async function notifEnable(leads){
    if(VIEWING){pvViewOnly();return {ok:false,text:PV_RO}}
    if(!currentUser||!cloudReady)return {ok:false,text:"استنى لحد ما حسابك يحمّل وجرّب تاني."};
    if(!notificationSupport()||!vapidKeyIsConfigured())return {ok:false,text:"المتصفح ده مش بيدعم التنبيهات."};
    if(isIOS()&&!isStandalone())return {ok:false,text:"على iPhone لازم تفتح مواعيدي من أيقونته على الشاشة الرئيسية الأول."};
    if(notificationBusy)return {ok:false,text:"فيه عملية شغالة، استنى ثانية."};
    notificationBusy=true;
    const chosen=rememberNotificationLeads(leads&&leads.length?leads:savedNotificationLeads());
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
      if(subscription&&!subscriptionUsesCurrentKey(subscription)){try{await subscription.unsubscribe()}catch{}subscription=null}
      if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
      stage="cloud";
      await storePushSubscription(subscription,chosen);
      updateNotificationMenuStatus(true);askTried=false;
      return {ok:true};
    }catch(error){
      console.error("[v2] enable notifications",{stage,name:error?.name,message:error?.message});
      return {ok:false,text:notificationFailureMessage(error,stage)};
    }finally{notificationBusy=false;notifReset()}
  }
  async function notifDisable(){
    if(VIEWING){pvViewOnly();return {ok:false,text:PV_RO}}
    if(notificationBusy)return {ok:false,text:"فيه عملية شغالة، استنى ثانية."};
    const ok=await disableNotifications(true);notifReset();
    return ok?{ok:true}:{ok:false,text:"مقدرناش نوقف التنبيهات، جرّب تاني."};
  }
  // إعداد الجهاز ده بس: سطر الاشتراك بتاعه. false = الجهاز مش مشترك
  async function notifDevice(change){
    const registration=await getAppWorker();
    const subscription=await registration?.pushManager.getSubscription();
    if(!subscription||Notification.permission!=="granted"||!cloud||!currentUser)return false;
    const {data:existing,error:lookupError}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE).select("id").eq("user_id",currentUser.id).eq("endpoint",subscription.endpoint).maybeSingle();
    if(lookupError)throw lookupError;
    if(!existing?.id)return false;
    const {error}=await cloud.from(PUSH_SUBSCRIPTIONS_TABLE)
      .update({...change,timezone:SCHEDULE_TIMEZONE,updated_at:new Date().toISOString()})
      .eq("user_id",currentUser.id).eq("id",existing.id);
    if(error)throw error;
    return true;
  }
  async function notifSaveLeads(leads){
    const list=normalizeNotificationLeads(leads);
    if(!list.length||list.length>MAX_NOTIFICATION_LEADS)return {ok:false,text:"اختار من تنبيه لـ "+MAX_NOTIFICATION_LEADS+"."};
    rememberNotificationLeads(list);
    try{return {ok:true,saved:await notifDevice({lead_minutes:Math.min(...list),lead_minutes_list:list})}}
    catch(error){console.error("[v2] save leads",error);return {ok:false,text:"مقدرناش نحفظ مواعيد التنبيه، اتأكد من النت."}}
    finally{notifReset()}
  }
  // «اتاخدت؟» بعد كل حصة، ومرة بالليل للي ما اتسجلش (السيرفر بيبعتها للأجهزة اللي طلبتها بس)
  async function notifAsk(on){
    if(VIEWING)return {ok:false,text:PV_RO};
    try{return {ok:await notifDevice({ask_mode:on?"on":"off"}),text:"شغّل التنبيهات على الجهاز ده الأول."}}
    catch(error){console.error("[v2] question switch",error);return {ok:false,text:"مقدرناش نحفظ الإعداد، اتأكد من النت."}}
    finally{notifReset()}
  }
  async function notifTestServer(){
    if(VIEWING)return {ok:false,text:PV_RO};
    try{
      if(!notificationSupport()||Notification.permission!=="granted")return {ok:false,text:"اسمح بإشعارات مواعيدي من إعدادات الجهاز الأول."};
      const registration=await getAppWorker();
      const subscription=await registration?.pushManager.getSubscription();
      if(!subscription)return {ok:false,text:"الجهاز ده مش متسجّل. اقفل التنبيهات وشغّلها تاني وجرّب."};
      const {data:{session},error:authError}=await cloud.auth.getSession();
      if(authError||!session?.access_token)return {ok:false,text:"الدخول انتهى. ادخل تاني وجرّب."};
      const response=await fetch(SUPABASE_URL+"/functions/v1/mawaeidi-push-test",{method:"POST",
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token,"apikey":SUPABASE_PUBLISHABLE_KEY},
        body:JSON.stringify({endpoint:subscription.endpoint}),cache:"no-store"});
      if(response.status===429)return {ok:false,text:"لسه مجرّب من شوية. استنى دقيقة وجرّب تاني."};
      if(response.status===404||response.status===410)return {ok:false,text:"الجهاز ده مش متسجّل. اقفل التنبيهات وشغّلها تاني وجرّب."};
      if(!response.ok)return {ok:false,text:"الاختبار ما وصلش من السيرفر. اتأكد من النت وجرّب تاني."};
      return {ok:true};
    }catch(error){console.error("[v2] server test",error);return {ok:false,text:"الاختبار ما وصلش من السيرفر. اتأكد من النت وجرّب تاني."}}
  }
  // المواعيد الشخصية من غير نافذة
  const eventFind=id=>{try{return id?(eventsWorkspace?.list()||[]).find(e=>e.id===id)||null:null}catch{return null}};
  async function eventSave(id,input){
    if(!eventsWorkspace?.save)return {ok:false,text:"المواعيد مش جاهزة، حدّث الصفحة."};
    const existing=id?eventFind(id):null;
    if(id&&!existing)return {ok:false,text:"الموعد مش موجود. حدّث الصفحة وجرّب تاني."};
    const r=await eventsWorkspace.save(existing,input);notify();return r;
  }
  async function eventRemove(id){
    const existing=eventFind(id);
    if(!existing||!eventsWorkspace?.remove)return {ok:false,text:"الموعد مش موجود."};
    const r=await eventsWorkspace.remove(existing);notify();return r;
  }
  // تعارض حفظ الجدول: نفس حالة التطبيق القديم (pendingScheduleConflict)
  function conflictInfo(){
    const p=typeof pendingScheduleConflict!=="undefined"?pendingScheduleConflict:null;
    if(!p||p.userId!==currentUser?.id)return null;
    return {failure:p.reason||"",downloaded:!!p.downloaded,count:Array.isArray(p.draft)?p.draft.length:0};
  }
  function conflictDownload(){downloadScheduleConflictDraft();notify();return !!conflictInfo()?.downloaded}
  async function conflictReload(){await reloadScheduleAfterConflict();notify();return !conflictInfo()}
  function conflictLater(){try{dismissScheduleConflict()}catch{}}
  // إعدادات عرض الجدول (على الجهاز ده)
  const WK_KEY="mawaeidi.v2.weekPrefs";
  function weekPrefs(){let v={};try{v=JSON.parse(localStorage.getItem(WK_KEY)||"{}")||{}}catch{}
    return {kind:["all","t","l"].includes(v.kind)?v.kind:"all",time:v.time==="compact"?"compact":"full",canc:v.canc!==false}}
  function setWeekPrefs(p){const v={...weekPrefs(),...(p||{})};try{localStorage.setItem(WK_KEY,JSON.stringify(v))}catch{}notify();return v}
  // السجل والمحذوفات: نفس السلة الموحدة وسجل التعديلات بتوع التطبيق القديم
  async function trashLoad(){await loadUnifiedTrash();return unifiedTrashItems.slice()}
  async function trashRestore(token){
    const before=unifiedTrashItems.length;
    await restoreUnifiedTrash(token,null);
    return unifiedTrashItems.length<before||!unifiedTrashItems.some(i=>i.token===token);
  }
  async function trashPurge(token){
    const before=unifiedTrashItems.length;
    await permanentlyDeleteUnifiedTrash(token,null);
    return unifiedTrashItems.length<before||!unifiedTrashItems.some(i=>i.token===token);
  }
  // حذف نهائي لمجموعة من المحذوفات مرة واحدة. بيتنفذ على دفعات، وبيرجّع اللي اتحذف واللي لسه.
  async function trashPurgeMany(tokens){
    const userId=cloudReady?currentUser?.id:null,wanted=new Set(tokens);
    const items=unifiedTrashItems.filter(i=>wanted.has(i.token));
    if(!userId||VIEWING||!items.length)return {done:0,failed:items.length};
    let done=0;
    for(const [table,list] of [[STUDENTS_TABLE,items.filter(i=>i.kind==="student")],["mawaeidi_trash",items.filter(i=>i.kind!=="student")]]){
      for(let i=0;i<list.length;i+=40){
        try{
          let query=cloud.from(table).delete().in("id",list.slice(i,i+40).map(x=>x.recordId)).eq("user_id",userId);
          if(table===STUDENTS_TABLE)query=query.not("deleted_at","is",null);
          const {data,error}=await query.select("id");
          if(error)throw error;
          done+=(data||[]).length;
        }catch(error){console.error("[v2] empty trash",error)}
        if(currentUser?.id!==userId)return {done,failed:items.length-done};
      }
    }
    // العدد النهائي من السلة نفسها بعد الحذف، عشان دفعة وقفت في النص ما تتحسبش غلط
    try{
      if(items.some(i=>i.kind==="student"))await studentsWorkspace.refresh();
      await loadUnifiedTrash();
      const failed=unifiedTrashItems.filter(i=>wanted.has(i.token)).length;
      return {done:items.length-failed,failed};
    }catch{return {done,failed:items.length-done}}
  }
  async function historyLoad(){
    const {data,error}=await cloud.from(HISTORY_TABLE).select("id,before_lessons,after_lessons,created_at")
      .eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(30);
    if(error)throw error;
    historySnapshots=new Map((data||[]).map(row=>[String(row.id),row]));
    return (data||[]).map(row=>Object.assign({id:String(row.id),at:row.created_at},historyChangeSummary(row)));
  }
  async function historyRestore(id){
    if(!scheduleWriteAllowed())return false;
    const snap=historySnapshots.get(String(id));
    if(!snap||!Array.isArray(snap.before_lessons))return false;
    const previous=lessons;lessons=normalizeLessons(snap.before_lessons);
    try{if(!await persist()){lessons=previous;notify();return false}}catch(error){lessons=previous;notify();return false}
    render();return true;
  }
  // النسخ والمزامنة
  function syncInfo(){
    const box=document.getElementById("syncStatus"),text=document.getElementById("syncStatusText");
    const cls=box?box.className:"";
    return {state:/error/.test(cls)?"error":/saving/.test(cls)?"saving":"saved",text:text?text.textContent.trim():"",
      conflict:typeof pendingScheduleConflict!=="undefined"&&!!pendingScheduleConflict};
  }
  async function encryptedBackup(password){
    if(!cloudReady||!currentUser||backupInFlight)return {ok:false,reason:"busy"};
    backupInFlight=true;
    try{
      setSync("saving","جارٍ تجهيز النسخة الكاملة");
      const result=await createAndDownloadFullBackup("mawaeidi-full-backup",password);
      setSync("saved",result.warnings.length?"تم تنزيل النسخة مع تنبيه صور":"تم تنزيل النسخة الكاملة");
      try{localStorage.setItem("mawaeidi.v2.lastBackup."+currentUser.id,new Date().toISOString())}catch{}
      return {ok:true,warnings:result.warnings.length};
    }catch(error){
      console.error("[v2] backup",error);setSync("error","تعذّر إنشاء النسخة");
      return {ok:false,reason:error?.code==="crypto_unavailable"?"crypto":"network"};
    }finally{backupInFlight=false}
  }
  // استرجاع نسخة من غير نوافذ: نفس فحص ودمج التطبيق القديم، وكلمات السر بتيجي من الشاشة الجديدة
  async function withPrompts(password,fn){
    const saved={ask:window.requestBackupPassword,confirm:window.confirm,alert:window.alert},said=[];
    window.requestBackupPassword=async()=>password;window.confirm=()=>true;window.alert=m=>{said.push(String(m||""))};
    try{return {value:await fn(),said}}finally{window.requestBackupPassword=saved.ask;window.confirm=saved.confirm;window.alert=saved.alert}
  }
  async function restoreIsEncrypted(file){
    try{return window.MawaeidiBackup.isEncryptedBackup(new Uint8Array(await file.slice(0,8).arrayBuffer()))}catch{return false}
  }
  async function restoreInspect(file,password){
    if(!cloudReady||!currentUser)return {ok:false,text:"استنى لحد ما حسابك يحمّل."};
    if(!file||file.size>MAX_BACKUP_BYTES)return {ok:false,text:"الملف أكبر من المسموح."};
    if(backupInFlight)return {ok:false,text:"فيه عملية نسخ شغالة، استنى."};
    const encrypted=await restoreIsEncrypted(file);
    if(encrypted&&!password)return {ok:false,needPassword:true};
    const owner=currentUser.id,sequence=sessionSequence;
    backupInFlight=true;
    try{
      const {value:plan}=await withPrompts(password||null,()=>parseFullBackupFile(file));
      if(currentUser?.id!==owner||sessionSequence!==sequence)return {ok:false,text:"الحساب اتغيّر."};
      pendingBackupRestorePlan={...plan,owner,sequence};
      return {ok:true,encrypted,contents:{related:plan.related?Object.fromEntries(Object.entries(plan.related).map(([k,v])=>[k,v.length])):null,legacyFull:plan.source==="full"&&!plan.related,schedule:plan.scheduleLessons?plan.scheduleLessons.length:null,students:plan.studentPlan?plan.studentPlan.studentCount:null,
        photos:plan.studentPlan?plan.studentPlan.photoCount:null,missingPhotos:plan.studentPlan?plan.studentPlan.missingPhotoCount||0:0,settings:!!plan.settings,trash:plan.trashItems?plan.trashItems.length:null}};
    }catch(error){
      pendingBackupRestorePlan=null;
      return {ok:false,badPassword:error?.code==="backup_authentication_failed",
        text:error?.code==="backup_authentication_failed"?"كلمة السر غلط أو الملف بايظ. ما اتغيّرش حاجة.":error?.code==="crypto_unavailable"?"المتصفح ده مش بيدعم فك التشفير.":"الملف ده مش نسخة سليمة من مواعيدي، وما اتغيّرش حاجة."};
    }finally{backupInFlight=false}
  }
  async function restoreRun(safetyPassword){
    if(!pendingBackupRestorePlan)return {ok:false,text:"افتح النسخة الأول."};
    if(String(safetyPassword||"").length<12)return {ok:false,text:"كلمة سر نسخة الأمان لازم 12 حرف على الأقل."};
    const plan=pendingBackupRestorePlan;
    const {said}=await withPrompts(safetyPassword,()=>confirmBackupRestore());
    notify();
    const done=pendingBackupRestorePlan!==plan;
    const text=said.join("\n").replace(/^تمت الاستعادة والدمج بنجاح\.\n?/,"");
    if(done)try{localStorage.setItem("mawaeidi.v2.lastBackup."+currentUser.id,new Date().toISOString())}catch{}
    return {ok:done,text:text||(done?"":"ما اتغيّرش حاجة.")};
  }
  function restoreCancel(){pendingBackupRestorePlan=null}
  // الأمان والدخول: نفس خطوات صفحة الحساب القديمة
  async function changePassword(current,pass){
    if(!cloud||!currentUser)return {ok:false,text:"ادخل الأول."};
    current=String(current||"");pass=String(pass||"");
    if(!current)return {ok:false,text:"اكتب كلمة المرور الحالية الأول."};
    if(pass.length<10||pass.length>128)return {ok:false,text:"اختار كلمة مرور من 10 لـ 128 حرف."};
    const userId=currentUser.id;
    try{
      const {data:check,error:checkError}=await cloud.functions.invoke("mawaeidi-admin-accounts",{body:{action:"check_password",password:pass}});
      if(currentUser?.id!==userId)return {ok:false,text:"الحساب اتغيّر."};
      if(checkError||check?.error||check?.ok!==true){
        let code=check?.error||"password_check_unavailable";
        if(checkError){try{const d=await checkError.context?.json?.();code=d?.error||code}catch{}}
        return {ok:false,text:code==="compromised_password"?"الكلمة دي ظهرت في تسريبات قديمة. اختار كلمة تانية.":code==="weak_password"?"اختار كلمة مرور من 10 لـ 128 حرف.":"مقدرناش نتأكد من أمان الكلمة، ما اتغيّرش حاجة. جرّب تاني."};
      }
      const {error}=await cloud.auth.updateUser({password:pass,current_password:current});
      if(error)throw error;
      try{await cloud.from("mawaeidi_password_change_events").upsert({user_id:userId},{onConflict:"user_id"})}catch{}
      return {ok:true};
    }catch(error){
      const code=error?.code;
      return {ok:false,text:code==="wrong_current_password"||code==="current_password_required"?"كلمة المرور الحالية مش صح. ما اتغيّرش حاجة."
        :code==="too_many_attempts"?"محاولات غلط كتير. استنى ربع ساعة وجرّب تاني."
        :code==="weak_password"?"الكلمة ضعيفة، اختار كلمة أقوى.":"مقدرناش نغيّر كلمة المرور. ممكن تحتاج تدخل تاني."};
    }
  }
  async function changeEmail(email){
    if(!cloud||!currentUser)return {ok:false,text:"ادخل الأول."};
    email=String(email||"").trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return {ok:false,text:"اكتب بريد إلكتروني صحيح."};
    if(email===(currentUser.email||"").toLowerCase())return {ok:false,text:"ده بريدك الحالي بالفعل."};
    try{const {error}=await cloud.auth.updateUser({email});if(error)throw error;return {ok:true}}
    catch{return {ok:false,text:"مقدرناش نغيّر البريد. اتأكد إنه مش مستخدم في حساب تاني."}}
  }
  function apkInfo(){
    const link=document.getElementById("mawaeidiDownloadLink"),ver=document.getElementById("mawaeidiDownloadVersion");
    return {href:link&&/^https:\/\/github\.com\/arabicwithabdelmalek-cpu\/mawaeidi\/releases\//.test(link.href)?link.href:"https://github.com/arabicwithabdelmalek-cpu/mawaeidi/releases/latest",
      version:ver&&/^\d/.test(ver.textContent.trim())?ver.textContent.trim():"",native:Boolean(window.MawaeidiNative?.isNative||window.Capacitor?.isNativePlatform?.()),standalone:typeof isStandalone==="function"&&isStandalone()};
  }
  // الحساب: نفس دوال صفحة الحساب القديمة (Supabase Auth + صورة في Storage)
  async function saveName(name){
    const input=document.getElementById("accountNameInput");if(!input)return {ok:false,text:"صفحة الحساب مش جاهزة"};
    input.value=String(name||"");
    await accountSaveName();
    const msg=document.getElementById("accountMessage");
    return {ok:!(msg&&/error/.test(msg.className)),text:msg?msg.textContent.trim():""};
  }
  // Read every page in a stable order, including historical rows of disabled groups.
  async function attendanceMonth(ym){
    const userId=cloudReady?currentUser?.id:null, sequence=sessionSequence;
    if(!userId||!/^\d{4}-\d{2}$/.test(ym))throw new Error("attendance_unavailable");
    const {start,end}=monthBounds(ym);
    async function pages(query){
      const rows=[],size=500;
      for(;;){
        const {data,error}=await query().range(rows.length,rows.length+size-1);
        if(error)throw error;
        if(sequence!==sessionSequence||currentUser?.id!==userId||!cloudReady||!Array.isArray(data))throw new Error("attendance_unavailable");
        rows.push(...data);
        if(data.length<size)return rows;
      }
    }
    const groups=await pages(()=>cloud.from(ATT_GROUPS).select("lesson_id,name,active_since").eq("user_id",userId).order("lesson_id"));
    const records=await pages(()=>cloud.from(ATT_SESSIONS).select(ATT_FIELDS)
      .eq("user_id",userId).gte("session_date",start).lte("session_date",end)
      .order("session_date").order("session_time").order("lesson_id").order("source_date").order("source_time"));
    const byId=new Map(groups.map(g=>[g.lesson_id,{lessonId:g.lesson_id,name:g.name,active:!!g.active_since,records:[]}]));
    const hiddenOf=new Map(),attModel=window.MawaeidiAttendanceModel;
    for(const record of records){
      if(!hiddenOf.has(record.lesson_id))hiddenOf.set(record.lesson_id,attModel.hiddenKeys(lessons.find(l=>l.id===record.lesson_id)));
      if(hiddenOf.get(record.lesson_id).has(attModel.recordKey(record)))continue;
      if(!byId.has(record.lesson_id))byId.set(record.lesson_id,{lessonId:record.lesson_id,name:"مجموعة سابقة",records:[]});
      byId.get(record.lesson_id).records.push(record);
    }
    return [...byId.values()].filter(g=>g.active||g.records.length);
  }
  // شاشات الحضور الجديدة: كل المجموعات (شغالة وأرشيف)، ومجموعة واحدة في أي فترة
  function attendancePager(userId,sequence){
    return async function(query){
      const rows=[],size=500;
      for(;;){
        const {data,error}=await query().range(rows.length,rows.length+size-1);
        if(error)throw error;
        if(sequence!==sessionSequence||currentUser?.id!==userId||!cloudReady||!Array.isArray(data))throw new Error("attendance_unavailable");
        rows.push(...data);
        if(data.length<size)return rows;
      }
    };
  }
  const ATT_FIELDS="lesson_id,source_date,source_time,session_date,session_time,topic,students,revision";
  const isGroupLesson=lesson=>!!lesson&&lesson.studentType==="group"&&lesson.type==="teach";
  // الكشف كله على بعضه: من أول يوم تسجيل أو أول كشف محفوظ (وبحد أقصى 3 سنين)
  function sheetStart(group,records,today){
    const first=[group?.active_since||"",...records.map(r=>r.session_date),...records.map(r=>r.source_date)].filter(Boolean).sort()[0]||today,limit=addDaysToDateKey(today,-1096);
    return first<limit?limit:first>today?today:first;
  }
  async function attendanceGroups(){
    const userId=cloudReady?currentUser?.id:null,model=window.MawaeidiAttendanceModel;
    if(!userId||!model)throw new Error("attendance_unavailable");
    const pages=attendancePager(userId,sessionSequence);
    const groups=await pages(()=>cloud.from(ATT_GROUPS).select("lesson_id,name,active_since").eq("user_id",userId).order("lesson_id"));
    const records=await pages(()=>cloud.from(ATT_SESSIONS).select(ATT_FIELDS).eq("user_id",userId)
      .order("source_date").order("source_time").order("lesson_id"));
    const today=currentDateKey(),time=currentTimeKey();
    const byLesson=new Map();
    for(const record of records){if(!byLesson.has(record.lesson_id))byLesson.set(record.lesson_id,[]);byLesson.get(record.lesson_id).push(record)}
    const ids=[...new Set(groups.map(g=>g.lesson_id).concat([...byLesson.keys()]))];
    return ids.map(id=>{
      const group=groups.find(g=>g.lesson_id===id)||{lesson_id:id,name:"",active_since:null};
      const lesson=lessons.find(item=>item.id===id)||null;
      const saved=byLesson.get(id)||[];
      const active=!!group.active_since&&isGroupLesson(lesson);
      const sessions=model.monthlySessions({group,lesson,records:saved,start:sheetStart(group,saved,today),end:today,held:true,autoDone});
      const summary=model.summarize(sessions,today,active?lesson.groupStudents:[],time);
      const overall={present:0,excused:0,absent:0,unrecorded:0};
      const hidden=model.hiddenKeys(lesson);
      const recorded=saved.filter(r=>!hidden.has(model.recordKey(r))&&Array.isArray(r.students)&&r.students.some(x=>Object.hasOwn(model.statuses,x.status)));
      recorded.forEach(r=>{const counts=model.sessionCounts({students:r.students});for(const k in overall)overall[k]+=counts[k]});
      const recent=recorded.slice(-8).map(r=>{const counts=model.sessionCounts({students:r.students});return {date:r.session_date,rate:model.attendanceRate(counts)}});
      const last=saved[saved.length-1];
      const roster=active?model.studentNames(lesson.groupStudents).length:(last&&Array.isArray(last.students)?last.students.length:0);
      return {lessonId:id,name:(active&&lesson.name)||group.name||lesson?.name||"",lesson,group,active,sessions,summary,
        saved:saved.length,recorded:recorded.length,overallRate:model.attendanceRate(overall),recent,lastDate:last?last.session_date:"",roster};
    }).filter(g=>g.active||g.saved);
  }
  // من غير start: الكشف كله من أوله، لحد أول حصة جاية
  async function attendanceGroup(lessonId,start="",end=""){
    const userId=cloudReady?currentUser?.id:null,model=window.MawaeidiAttendanceModel;
    if(!userId||!model||!lessonId)return {state:"error"};
    try{
      const pages=attendancePager(userId,sessionSequence);
      const {data:group,error}=await cloud.from(ATT_GROUPS).select("lesson_id,name,active_since").eq("user_id",userId).eq("lesson_id",lessonId).maybeSingle();
      if(error)throw error;
      const lesson=lessons.find(item=>item.id===lessonId)||null;
      const origins=[...new Set((lesson?.sessionRecords||[]).filter(r=>r.kind==="replacement"&&r.date>=start&&r.date<=end).map(r=>r.sourceDate))];
      const filters=[`and(source_date.gte.${start},source_date.lte.${end})`,`and(session_date.gte.${start},session_date.lte.${end})`];
      if(origins.length)filters.push(`source_date.in.(${origins.join(",")})`);
      const records=await pages(()=>{const q=cloud.from(ATT_SESSIONS).select(ATT_FIELDS).eq("user_id",userId).eq("lesson_id",lessonId);
        return (start?q.or(filters.join(",")):q).order("source_date").order("source_time")});
      if(!start){start=sheetStart(group,records,currentDateKey());end=addDaysToDateKey(currentDateKey(),31)}
      if(!group&&!records.length)return {state:"missing"};
      const row=group||{lesson_id:lessonId,name:"",active_since:null};
      const active=!!row.active_since&&isGroupLesson(lesson);
      const sessions=model.monthlySessions({group:row,lesson,records,start,end,held:true,autoDone});
      const hiddenSessions=model.monthlySessions({group:row,lesson,records,start,end,hidden:true,held:true,autoDone});
      const today=currentDateKey(),time=currentTimeKey();
      return {state:"ok",userId,group:row,lesson,active,name:(active&&lesson.name)||row.name||lesson?.name||"",sessions,hiddenSessions,
        summary:model.summarize(sessions,today,active?lesson.groupStudents:[],time),today,time};
    }catch(error){console.error("[v2] attendance group",error);return {state:"error"}}
  }
  function attendanceSaveSession(lessonId,session,students,topic){
    const userId=cloudReady?currentUser?.id:null;
    return attendanceSave({session,lesson:{id:lessonId},userId},students,topic);
  }
  const attState={};
  function downloadFile(text,name,type){
    try{window.MawaeidiBackup.download(new Blob([text],{type}),name);return true}catch(error){console.error("[v2] download",error);return false}
  }
  // ===== «ادخل حسابه» (للمدير بس) =====
  // من لوحة الإدارة بنسجّل الفتحة على السيرفر، وبعدين نفتح الموقع كله بحساب الشخص ده في نفس التبويب (index.html?view=<id>):
  // نفس الشاشات والقوايم بالظبط ببياناته، وكل الحفظ مقفول من pb-compat.js، ومفيش حاجة من حسابه بتتحفظ على جهازك.
  // فوق شريط فيه اسمه وزرار خروج بيرجّعك لصفحته في لوحة الإدارة.
  const PV_RO="إنت جوّه الحساب ده للقراية بس، ومفيش حاجة بتتحفظ.";
  const PV_ERR={preview_expired:"فتحة الحساب خلصت. افتحه تاني من لوحة الإدارة.",other_admin_protected:"حسابات المديرين التانيين مقفولة.",
    user_not_found:"الحساب ده مش موجود.",storage:"المتصفح ده مش بيسمح بفتح الحساب للقراية بس.",admin_only:"الحاجة دي للمدير بس."};
  const pvFont="'IBM Plex Sans Arabic',system-ui,sans-serif";
  let pvNote=null,pvNoteT=null,pvBar=null,pvName="",pvParts=null;
  function pvToast(text){
    if(!pvNote){
      pvNote=document.createElement("div");pvNote.id="v2PreviewNote";pvNote.setAttribute("role","status");
      pvNote.style.cssText="position:fixed;left:50%;bottom:110px;transform:translateX(-50%);z-index:2147483004;max-width:calc(100% - 32px);box-sizing:border-box;padding:12px 18px;border-radius:16px;background:#1d2b3e;color:#fff;font:700 14px "+pvFont+";text-align:center;direction:rtl;box-shadow:0 12px 28px rgba(0,0,0,.25)";
      document.body.appendChild(pvNote);
    }
    pvNote.textContent=text;pvNote.hidden=false;
    clearTimeout(pvNoteT);pvNoteT=setTimeout(()=>{if(pvNote)pvNote.hidden=true},3200);
  }
  function pvViewOnly(){pvToast(PV_RO)}
  const viewId=()=>window.MawaeidiBackend?.view?.id||"";
  function pvLeave(){location.href="./index.html?admin="+encodeURIComponent(viewId())}
  function pvPaintBar(name){
    if(!VIEWING)return;
    if(!pvBar){
      const css=document.createElement("style");
      css.textContent="body.v2-viewing #v2Frame,body.v2-viewing #v2Splash,body.v2-viewing #v2Leaving{top:52px!important;height:calc(100% - 52px)!important}";
      document.head.appendChild(css);
      document.body.classList.add("v2-viewing");
      pvBar=document.createElement("div");pvBar.id="v2PreviewBar";
      pvBar.style.cssText="position:fixed;top:0;left:0;right:0;height:52px;z-index:2147483003;display:flex;align-items:center;gap:10px;padding:0 14px;box-sizing:border-box;background:#1f2a3a;color:#fff;font:600 14px "+pvFont+";direction:rtl";
      const face=document.createElement("span");face.setAttribute("aria-hidden","true");
      face.style.cssText="flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#C99A3B;color:#1f2a3a;font:800 15px "+pvFont;
      const text=document.createElement("span");text.setAttribute("role","status");
      text.style.cssText="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
      const out=document.createElement("button");out.type="button";out.setAttribute("aria-label","خروج من الحساب والرجوع للوحة الإدارة");
      out.style.cssText="flex:none;min-height:36px;padding:0 14px;border:0;border-radius:10px;background:#fff;color:#1f2a3a;font:700 13px "+pvFont+";cursor:pointer";
      out.onclick=pvLeave;
      pvBar.append(face,text,out);document.body.appendChild(pvBar);pvParts={face,text,out};
    }
    if(name)pvName=String(name).trim();
    const narrow=(window.innerWidth||1024)<600,label=pvName||"الحساب";
    pvParts.face.textContent=label.charAt(0);
    pvParts.text.textContent=(narrow?"":"إنت جوّه حساب ")+label+" · للقراية بس";
    pvParts.out.textContent=narrow?"خروج":"خروج من الحساب";
  }
  function pvFail(code){
    pvPaintBar("");
    const box=document.createElement("div");box.id="v2ViewError";box.setAttribute("role","alert");
    box.style.cssText="position:fixed;inset:52px 0 0 0;z-index:2147483002;display:grid;place-content:center;gap:16px;padding:24px;text-align:center;background:#f4f5f8;color:#1f2a3a;font:700 16px "+pvFont+";direction:rtl";
    const msg=document.createElement("p");msg.style.margin="0";msg.textContent=PV_ERR[code]||"مقدرناش نفتح الحساب ده دلوقتي. جرّب تاني.";
    const back=document.createElement("button");back.type="button";back.textContent="رجوع للوحة الإدارة";
    back.style.cssText="justify-self:center;min-height:44px;padding:0 20px;border:0;border-radius:12px;background:#1f2a3a;color:#fff;font:700 15px "+pvFont+";cursor:pointer";
    back.onclick=pvLeave;
    box.append(msg,back);document.body.appendChild(box);
  }
  if(VIEWING){
    window.addEventListener("mawaeidi-view",event=>{
      const d=event.detail||{};
      if(d.type==="readonly")pvToast(PV_RO);
      else if(d.type==="exit")pvLeave();
      else if(d.type==="error")pvFail(d.detail);
      else if(d.type==="ready")pvPaintBar(d.detail);
    });
    const early=()=>pvPaintBar("");
    if(document.body)early();else document.addEventListener("DOMContentLoaded",early,{once:true});
  }
  // من لوحة الإدارة: نسجّل الفتحة الأول، وبعدها ننقل التبويب للحساب
  async function previewStart(id){
    const api=window.MawaeidiV2;
    if(VIEWING||!id||!api.isAdmin())throw new Error("admin_only");
    await api.adminPreview(id,"دخول المدير لحساب العضو للقراية بس");
    location.href="./index.html?view="+encodeURIComponent(id)+"&v2=1";
    return true;
  }
  function previewEnd(){if(VIEWING)pvLeave()}
  // راجعين من «ادخل حسابه»: نفتح صفحة الحساب ده في لوحة الإدارة
  let backToAdmin=(()=>{try{const id=new URLSearchParams(location.search).get("admin")||"";return /^[A-Za-z0-9_-]{6,64}$/.test(id)?id:""}catch{return ""}})();
  // ===== الإشعار بيسأل «اتاخدت؟»، والدوسة عليه بتجاوب =====
  // بتوصل من رابط الفتح (الموقع كان مقفول)، أو برسالة من sw.js (الموقع مفتوح)، وبتتنفذ أول ما الصفحة تظهر
  function askLink(search){
    const p=new URLSearchParams(search),q=Object.fromEntries(["ask","u","l","d","t"].map(key=>[key,p.get(key)||""]));
    return /^(?:yes|no|open|all|list)$/.test(q.ask)&&validDateKey(q.d)&&TIME_RE.test(q.t)&&/^[\w-]{1,64}$/.test(q.u)&&/^[\w-]{0,120}$/.test(q.l)?q:null;
  }
  let asked=null;
  try{
    asked=VIEWING?null:askLink(location.search);
    // الرابط بيتنضف على طول، فتحديث الصفحة ما يجاوبش تاني
    if(/[?&]ask=/.test(location.search))history.replaceState(null,"",location.pathname);
    if(!VIEWING&&typeof navigator!=="undefined")navigator.serviceWorker?.addEventListener?.("message",event=>{
      const q=event.data?.type==="mawaeidi-ask"?askLink(event.data.search):null;
      if(!q)return;
      event.ports?.[0]?.postMessage("ok");
      asked=q;runAsked();
    });
  }catch(error){console.warn("[v2] question link",error)}
  function runAsked(){
    const q=asked,U=q&&shown&&frame&&!inLegacy&&cloudReady&&enabled()&&!TRANSIENT.has(current)?frame.contentWindow?.V2U:null;
    if(!U?.recordTaught)return;
    asked=null;
    if(q.u!==currentUser?.id)return;
    if(q.ask==="list"){go("attendance");return}
    const H=window.MawaeidiV2,mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),rows=datedOccurrencesForDate(q.d,lessons);
    if(q.ask==="all"){
      const left=rows.filter(o=>U.waits(H,o)&&mins(o.time)+(Number(o.duration||o.lesson.duration)||60)<=mins(q.t));
      if(left.length)U.recordTaught(H,left);else flash("الحصص دي متسجلة");
      return;
    }
    const same=rows.filter(o=>o.lesson.id===q.l&&o.time===q.t),o=same.find(x=>U.waits(H,x))||same[0];
    if(!o){flash("الحصة دي ما بقتش في الجدول.",null,true);return}
    if(q.ask==="yes"&&U.waits(H,o))U.recordTaught(H,[o]);
    else if(q.ask==="yes"&&/^(?:completed|free)$/.test(occurrenceRawStatus(o)))flash(U.answerText(H,o));
    else if(q.ask==="no"&&U.waits(H,o))U.openMiss(H,o);
    else U.openStatus(H,o)();
  }
  // اللي اتجاوب عليه من جوه الموقع، إشعاره بيتشال من الجهاز ده
  async function tidyQuestions(){
    if(VIEWING||!currentUser)return;
    try{
      const registration=serviceWorkerRegistration||await navigator.serviceWorker?.getRegistration?.();
      for(const note of await registration?.getNotifications?.()||[]){
        const q=note.data?.ask;if(!q||q.u!==currentUser?.id)continue;
        if(!datedOccurrencesForDate(q.d,lessons).some(o=>o.lesson.type==="teach"&&awaiting(o)&&(q.k==="day"||o.lesson.id===q.l&&o.time===q.t)))note.close();
      }
    }catch(error){console.warn("[v2] notifications",error)}
  }
  function adminReturn(){
    if(!backToAdmin||!isAdmin||!frame)return false;
    const id=backToAdmin;backToAdmin="";
    try{history.replaceState(null,"",location.pathname)}catch{}
    go("admin-member",{id});
    return true;
  }

  window.MawaeidiV2={
    get recaps(){return typeof lessonRecaps!=="undefined"&&!VIEWING?lessonRecaps:null},
    attendanceMonth,downloadFile,savedAndClose,refresh:notify,
    attendanceGroups,attendanceGroup,attendanceSaveSession,attendanceGroupDelete,attState,attModel:()=>window.MawaeidiAttendanceModel,
    saveName,
    pickAvatar:()=>{const i=document.getElementById("accountImageInput");if(i)i.click()},
    removeAvatar:()=>accountRemoveAvatar(),
    avatarUrl:()=>{try{return accountImageUrl||""}catch{return ""}},
    accountMessage:()=>{const m=document.getElementById("accountMessage");return m?{text:m.textContent.trim(),error:/error/.test(m.className)}:{text:"",error:false}},
    syncInfo,encryptedBackup,apkInfo,restoreIsEncrypted,restoreInspect,restoreRun,restoreCancel,changePassword,changeEmail,userEmail:()=>currentUser?.email||"",refreshCloud:()=>refreshFromCloud(false),
    lastBackup:()=>{try{return currentUser?localStorage.getItem("mawaeidi.v2.lastBackup."+currentUser.id):null}catch{return null}},
    trashLoad,trashRestore,trashPurge,trashPurgeMany,historyLoad,historyRestore,
    eventFind,eventSave,eventRemove,conflictInfo,conflictDownload,conflictReload,conflictLater,weekPrefs,setWeekPrefs,
    notifState,alarmOn,alarmSwitch,upcomingAlerts,eventsList,testNotification,notifEnable,notifDisable,notifSaveLeads,notifAsk,notifTestServer,scheduleZone:()=>SCHEDULE_TIMEZONE,
    leadOptions:()=>NOTIFICATION_LEAD_OPTIONS.slice(),maxLeads:()=>MAX_NOTIFICATION_LEADS,detailsForSlot:(l,s)=>detailsForSlot(l,s),
    defaultLeads:()=>(notifCache&&notifCache.leads)||savedNotificationLeads(),alarm:window.MawaeidiAlarm||null,
    worldInfo,
    instant:(date,time)=>{try{const i=wallTimeToInstant(date,time,SCHEDULE_TIMEZONE);return i?i.getTime():null}catch{return null}},
    zoneEntry:z=>{try{return timeZoneEntry(z)}catch{return null}},
    zoneOffset:(z,d)=>{try{return zoneOffsetMinutes(d||new Date(),z)}catch{return 0}},
    attendanceConfig,saveLesson,withPast,trashLesson,zones,
    money,moneyLoad,moneyRefresh,moneyWrite,moneyReport,moneyAccount,moneyPriceOf,moneyPrice,moneyWhen,paySet,moneyAfterLesson,newId:()=>makeId(),normalizeLesson:l=>normalizeLesson(l),
    reviseSchedule:(previous,draft)=>window.MawaeidiLessonModel.reviseSchedule(previous,draft),buildLesson,lessonConflicts,addLesson,weekDays:()=>days.slice(),
    students:studentsList,
    refreshStudents,
    studentsReady:()=>!!currentUser&&studentsLoadedFor===currentUser.id,
    hideSession,unhideSession,lessonStart:l=>window.MawaeidiLessonModel.lessonStart(l),followups,followupAdd,followupChange,studentSave,studentTrash,studentCommitImport,linkReview,linkPick,linkSkip,linkStatus,linkRetry,studentsFor,groups,groupMember,studentGroups,linking:()=>!!linking,
    studentHistory:id=>registry()?registry().history(id):Promise.reject(new Error("unavailable")),
    studentPlanImport:file=>registry()?registry().planImport(file):Promise.resolve({ok:false,message:"سجل الطلاب مش جاهز، حدّث الصفحة."}),
    studentCsvTemplate:()=>registry()?registry().csvTemplate():"",
    studentOptions:()=>registry()?registry().options():null,
    studentFilter,setStudentFilter,savedStudentFilter,saveStudentFilter,emptyStudentFilter:()=>({...SF_EMPTY}),
    attendanceLoad,attendanceSave,
    findOccurrence,moveProblem,nearestFree,saveOccurrence,flash,
    dateLabel:d=>formatSessionDate(d),
    ready:()=>!!currentUser&&cloudReady,
    user:()=>currentUser,
    userName,
    isAdmin:()=>isAdmin,
    prepareSession,screenReady,leaving,afterSplash,finishOnboarding,markOnboarded,
    adminUsage,openAdminOld:()=>{location.href="./admin.html"},
    adminAccounts,adminList,adminVersions,adminSaved,adminHistory,adminPasswordChanges,adminPreview,adminSavePassword,adminForget,adminBoard,adminBoardSet,
    latestApk:()=>latestApk.val,checkLatestApk,copyText,deviceReport,
    previewStart,previewEnd:()=>previewEnd(),previewing:()=>VIEWING?{id:viewId()}:null,
    lessons:()=>lessons,
    pkg,packs,attendanceFirst,pkgRenew,packageAction,attendanceEnable,viewing:()=>VIEWING,autoDone,awaiting,rollMonth,rollFailed,rollRetry,firstUpcoming,pauseLessons,lessonPaused,
    occurrences:date=>datedOccurrencesForDate(date,lessons),occurrencesOf:(date,lesson)=>datedOccurrencesForDate(date,[lesson]),
    status:o=>occurrenceStatus(o),
    rawStatus:o=>occurrenceRawStatus(o),
    inactive:o=>occurrenceIsInactive(o),
    ended:o=>occurrenceHasEnded(o),
    started:o=>occurrenceHasStarted(o),
    studentTime:o=>studentTimeInfo(o),
    today:()=>currentDateKey(),
    nowTime:()=>currentTimeKey(),
    addDays:(date,n)=>addDaysToDateKey(date,n),
    dayName:date=>dayNameForDateKey(date),
    fmt:t=>fmt(t),
    setStatus,setStatuses,answer,answerAll,lessonSpot,freeDays,rollOf,rollStamp:()=>rollStamp,answering:()=>asks.size>0,
    commit,
    takeViewState(name){
      if(name===sheetName&&sheetState){const state=sheetState;sheetState=null;return state}
      if(name!==current)return null;
      const state=restoring;restoring=null;return state;
    },
    go,back,rememberDay:selectedDay=>{params={...params,selectedDay}},params:()=>params,sheetParams:()=>sheetParams||params,screen:()=>sheetName||current,isDesk,wired:name=>WIRED.has(variant(name)),
    logout:()=>logout(),
    oldUI:()=>{try{localStorage.setItem(FLAG,"0")}catch{};unmount()},
    login:async(email,password)=>{
      const e=document.getElementById("authEmail"),p=document.getElementById("authPassword");
      if(!e||!p)return {ok:false,text:"صفحة الدخول مش جاهزة، حدّث الصفحة"};
      if(typeof authMode!=="undefined"&&authMode!=="signin")setAuthMode("signin");
      e.value=String(email||"").trim();p.value=String(password||"");
      await submitAuth();
      p.value="";
      const m=document.getElementById("authMessage");
      // «مش صح» تتقال بس لما السيرفر يفحص البيانات فعلًا؛ غير كده بنعرض السبب نفسه (قفل مؤقت، أو السيرفر ما ردّش).
      const checked=signInFailure!=="locked"&&signInFailure!=="unreachable";
      return {ok:!!currentUser,text:m?m.textContent.trim():"",error:checked&&!!(m&&m.classList.contains("error"))};
    },
    forgot:()=>{loginSkip=true;unmount();startPasswordRecovery()},
    legacy,
    subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},
    notify
  };
  window.MawaeidiV2Ext=window.MawaeidiV2Ext||{};
  // جوّه «ادخل حسابه»: أي حفظ بيترفض هنا قبل ما يوصل للسيرفر، برسالة واضحة بدل رسالة «مقدرناش نحفظ».
  if(VIEWING){
    const api=window.MawaeidiV2;
    const no=()=>{pvViewOnly();return Promise.resolve(false)};
    const noObj=()=>{pvViewOnly();return Promise.resolve({ok:false,text:PV_RO,message:PV_RO,reason:"view"})};
    ["commit","answer","answerAll","setStatus","setStatuses","saveOccurrence","addLesson","saveLesson","trashLesson","studentTrash",
      "historyRestore","trashRestore","trashPurge","trashPurgeMany","hideSession","unhideSession","followupAdd","followupChange","notifSaveLeads","restoreRun","linkPick","studentsFor","groupMember","studentGroups","pkgRenew","pauseLessons","packageAction","attendanceEnable","attendanceGroupDelete","moneyWrite","moneyPrice","moneyWhen","paySet","moneyAfterLesson"].forEach(k=>{if(typeof api[k]==="function")api[k]=no});
    ["studentSave","studentCommitImport","eventSave","eventRemove","attendanceSave","attendanceSaveSession","saveName",
      "changePassword","changeEmail","notifEnable","notifDisable","notifAsk","notifTestServer"].forEach(k=>{if(typeof api[k]==="function")api[k]=noObj});
    api.pickAvatar=()=>pvViewOnly();api.removeAvatar=()=>pvViewOnly();
    if(typeof persist==="function")persist=async()=>{pvViewOnly();return false};
  }

  const baseRender=render;
  render=function(...args){const out=baseRender.apply(this,args);notify();return out};

  function createFrame(){
    const el=document.createElement("iframe");
    el.id="v2Frame";el.title="مواعيدي";
    el.style.cssText="position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#f5f3f5";
    document.body.appendChild(el);
    return el;
  }
  // نافذة التعارض القديمة بتتفتح تحت الإطار؛ في الشكل الجديد بنفتح شاشتها بدالها
  let conflictHooked=false;
  function hookConflict(){
    if(conflictHooked||typeof window.showScheduleConflict!=="function")return;
    conflictHooked=true;
    const original=window.showScheduleConflict;
    window.showScheduleConflict=function(){
      original.apply(this,arguments);
      if(!frame||inLegacy||!conflictInfo())return;
      const layer=document.getElementById("scheduleConflictLayer");if(layer)layer.hidden=true;
      if(!/sync-conflict$/.test(current||""))go("sync-conflict");
    };
  }
  function mount(){
    if(frame||!currentUser||!cloudReady||!enabled())return;
    try{localStorage.setItem(SEEN,"1")}catch{}
    hookConflict();
    document.body.classList.add("v2-active");
    frame=createFrame();
    window.MawaeidiAlarm?.start(ringAlerts);
    document.documentElement.style.overflow="hidden";
    stack.length=0;params={};inLegacy=false;
    // الحركة في كل فتحة وتحديث، وخطوات التعريف مرة واحدة لكل حساب على الجهاز.
    // اللي فاتح من سؤال في إشعار بيدخل على طول
    const quick=!!asked&&Array.isArray(lessons)&&lessons.length>0;
    if(quick)markOnboarded();
    load(variant(quick?"home":"splash"));
    window.setTimeout?.(tidyQuestions,4000);
  }
  // تسجيل الدخول مشترك بين الحسابات، فلا نعتمد على آخر مستخدم للجهاز.
  try{localStorage.removeItem("mawaeidi.v2.device")}catch{}
  function unmount(){
    if(!frame)return;
    clearRetry();cover?.remove();cover=null;shown=false;
    document.body.classList.remove("v2-active");
    if(frame.inert)closeToolDialog();
    studentsLoadedFor=null;params={};restoring=null;stack.length=0;
    closeSheet(true);
    frame.remove();frame=null;current=null;inLegacy=false;showPill(false);document.documentElement.style.overflow="";
  }
  // شاشة الدخول الجديدة بتظهر بس على الأجهزة اللي اتفتح عليها الشكل الجديد قبل كده (حساب المدير) أو مع ?v2=1.
  // قبل الدخول مش عارفين مين الحساب، فبنعتمد على علامة الجهاز دي. باقي الناس يشوفوا شاشة الدخول القديمة.
  // بتظهر فوق شاشة الدخول القديمة وبتستخدم نفس الفورم من ورا.
  // «نسيت كلمة المرور» بيرجّع للصفحة القديمة عشان خطوات الاستعادة هناك.
  let loginSkip=false;
  const SEEN="mawaeidi.v2.seen";
  const onLogin=()=>/^(desk-)?login$/.test(current||"");
  function wantLogin(){
    if(currentUser||loginSkip||forced()==="0")return false;
    let seen=false;try{seen=forced()==="1"||localStorage.getItem(SEEN)==="1"}catch{}
    if(!seen)return false;
    const gate=document.getElementById("authGate");
    return !!gate&&!gate.classList.contains("hidden")&&(typeof authMode==="undefined"||authMode==="signin");
  }
  function mountLogin(){
    if(frame&&onLogin())return;
    unmount();
    frame=createFrame();
    document.documentElement.style.overflow="hidden";
    stack.length=0;params={};inLegacy=false;
    try{document.activeElement?.blur?.()}catch{}
    load(variant("login"));
  }
  function sync(){
    if(currentUser)loginSkip=false;
    if(currentUser&&onLogin())unmount();
    if(currentUser&&cloudReady){
      checkAdmin();
      if(enabled())mount();else unmount();
      if(!checking)document.body.classList.remove("checking-view");
    }else if(!currentUser&&wantLogin()){
      mountLogin();
    }else{
      unmount();
      if(!currentUser){
        roleRetry?.remove();roleRetry=null;
        ++checkVersion;adminFor=null;isAdmin=false;checking=false;
        document.body.classList.remove("checking-view","classic-start");
      }
    }
  }
  listeners.add(sync);
  setInterval(()=>{sync();watchLegacy();if(asked)runAsked()},1000);
  setInterval(watchLegacy,400);
})();
