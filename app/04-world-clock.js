// مواعيدي — الساعة العالمية: المزامنة مع الحساب، العرض، والتحويل بين المناطق.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function legacyWorldClockSnapshot(){
 try{
  const savedBase=localStorage.getItem(WORLD_CLOCK_BASE_KEY),savedZones=localStorage.getItem(WORLD_CLOCK_ZONES_KEY);
  if(savedBase===null&&savedZones===null)return null;
  const base=validTimeZone(savedBase)?savedBase:SCHEDULE_TIMEZONE;
  const parsed=savedZones===null?["Asia/Baku"]:JSON.parse(savedZones);
  return {base,zones:[...new Set((Array.isArray(parsed)?parsed:[]).filter(validTimeZone).filter(zone=>zone!==base))].slice(0,9)};
 }catch{return null}
}
function savedWorldClockBase(){
 return worldClockSettings?.userId===currentUser?.id?worldClockSettings.base:SCHEDULE_TIMEZONE;
}
function savedWorldClockZones(){
 const base=savedWorldClockBase();
 return [base,...(worldClockSettings?.userId===currentUser?.id?worldClockSettings.zones:["Asia/Baku"].filter(zone=>zone!==base))];
}
function setWorldClockServerRow(row,userId){
 if(!row||currentUser?.id!==userId)return false;
 const base=textValue(row.base_zone),version=Number(row.version),zones=Array.isArray(row.zones)?row.zones:[];
 if(!validTimeZone(base)||!Number.isSafeInteger(version)||version<1||zones.length>9
 ||zones.some(z=>!validTimeZone(z)||z===base)||new Set(zones).size!==zones.length)
   throw new Error("invalid_world_clock_settings");
 if(worldClockSettings?.userId===userId&&version<worldClockSettings.version)return false;
 if(worldClockSettings?.userId===userId&&version===worldClockSettings.version
 &&worldClockSettings.base===base&&JSON.stringify(worldClockSettings.zones)===JSON.stringify(zones))return false;
 worldClockSettings={userId,base,zones:[...zones],version};
 if(currentSection==="world"&&!document.getElementById("worldClockView").hidden)openWorldClock();
 return true;
}
function resetWorldClockSync(){worldClockLoadSequence++;worldClockSettings=null;worldClockBusy=false}
async function refreshWorldClockFromCloud(){
 if(!cloud||!currentUser||!cloudReady||worldClockBusy)return false;
 const userId=currentUser.id,seq=worldClockLoadSequence;
 if(worldClockRefreshRequest?.userId===userId&&worldClockRefreshRequest.seq===seq)return worldClockRefreshRequest.promise;
 const request={userId,seq,promise:null};
 worldClockRefreshRequest=request;
 request.promise=Promise.resolve().then(async()=>{
  try{
   if(worldClockRefreshRequest!==request||seq!==worldClockLoadSequence||currentUser?.id!==userId||!cloudReady||worldClockBusy)return false;
   const {data,error}=await cloud.from(WORLD_CLOCK_SETTINGS_TABLE)
    .select("user_id,base_zone,zones,version").eq("user_id",userId).maybeSingle();
   if(error)throw error;
   if(worldClockRefreshRequest!==request||seq!==worldClockLoadSequence||currentUser?.id!==userId||!cloudReady||worldClockBusy||!data)return false;
   return setWorldClockServerRow(data,userId);
  }catch(error){console.warn("World clock refresh failed.",error);return false}
  finally{if(worldClockRefreshRequest===request)worldClockRefreshRequest=null}
 });
 return request.promise;
}
async function initializeWorldClockForUser(user,sequence){
 const userId=user.id,load=++worldClockLoadSequence;
 const {data,error}=await cloud.from(WORLD_CLOCK_SETTINGS_TABLE)
  .select("user_id,base_zone,zones,version").eq("user_id",userId).maybeSingle();
 if(error)throw error;
 if(sequence!==sessionSequence||load!==worldClockLoadSequence||currentUser?.id!==userId)return;
 // «ادخل حسابه» من لوحة الإدارة: نعرض ساعة الحساب زي ما هي (أو الافتراضي)، من غير حفظ ولا دمج مدن الجهاز.
 if(window.MawaeidiBackend?.view){
  setWorldClockServerRow(data||{user_id:userId,base_zone:SCHEDULE_TIMEZONE,zones:["Asia/Baku"],version:1},userId);
  return;
 }
 const legacy=legacyWorldClockSnapshot();
 let legacyOwner="";
 try{legacyOwner=localStorage.getItem(WORLD_CLOCK_LEGACY_OWNER_KEY)||""}catch{}
 let row=data;
 if(!row){
  const canClaim=Boolean(legacy)&&(!legacyOwner||legacyOwner===userId);
  if(!legacyOwner){try{localStorage.setItem(WORLD_CLOCK_LEGACY_OWNER_KEY,userId)}catch{}}
  let base=SCHEDULE_TIMEZONE,zones=["Asia/Baku"];
  if(canClaim&&confirm("وجدنا مدنًا محفوظة في الساعة العالمية على هذا الجهاز. هل تريد نقلها إلى حسابك لمزامنتها بين الأجهزة؟")){
   base=legacy.base;zones=legacy.zones;
  }
  const initialized=await cloud.rpc("mawaeidi_world_clock_initialize",{p_base:base,p_zones:zones});
  if(initialized.error)throw initialized.error;
  row=initialized.data;
 }else if(legacy&&!legacyOwner){
  try{localStorage.setItem(WORLD_CLOCK_LEGACY_OWNER_KEY,userId)}catch{}
  const additions=[...new Set([legacy.base,...legacy.zones])].filter(zone=>zone!==row.base_zone&&!row.zones.includes(zone));
  if(additions.length&&confirm(`هناك ${additions.length} مدينة قديمة على هذا الجهاز ليست في حسابك. هل تريد إضافتها إلى الساعة السحابية؟`)){
   const merged=await cloud.rpc("mawaeidi_world_clock_change",{p_action:"merge",p_zones:additions});
   if(merged.error){console.warn("Legacy clock merge skipped.",merged.error);alert("تعذّر دمج المدن القديمة. لم تُحذف بيانات الجهاز ويمكنك إضافتها لاحقًا.")}
   else row=merged.data;
  }
 }
 if(sequence!==sessionSequence||load!==worldClockLoadSequence||currentUser?.id!==userId)return;
 setWorldClockServerRow(row,userId);
}
async function mutateWorldClock(action,zone=null,extra={}){
 if(!currentUser||!cloudReady||!worldClockSettings||worldClockSettings.userId!==currentUser.id){
  alert("لم تكتمل مزامنة الساعة. تحقق من الاتصال وحدّث الصفحة.");return false;
 }
 if(worldClockBusy){alert("جارٍ حفظ تعديل للساعة. أعد المحاولة بعد اكتماله.");return false}
 if(!navigator.onLine){alert("يجب الاتصال بالإنترنت لتعديل الساعة العالمية وحفظها في الحساب.");return false}
 const userId=currentUser.id;
 worldClockRefreshRequest=null;
 worldClockBusy=true;
 try{
  const args={p_action:action,...extra};if(zone!==null)args.p_zone=zone;
  const {data,error}=await cloud.rpc("mawaeidi_world_clock_change",args);
  if(error)throw error;
  if(currentUser?.id!==userId)return false;
  setWorldClockServerRow(data,userId);
  return true;
 }catch(error){
  console.error("World clock synchronization failed.",error);
  const msg=textValue(error?.message);
  alert(msg.includes("clock_zone_limit")?"يمكن حفظ تسع مدن بجانب التوقيت الأساسي. احذف مدينة أولًا.":
    msg.includes("zone_exists")?"هذه المدينة موجودة بالفعل في الساعة.":
    msg.includes("trash_item_expired")?"انتهت مدة استعادة هذه المدينة.":
    "تعذّر حفظ التغيير في حسابك. لم تتغير إعدادات الساعة؛ حاول مجددًا بعد التحقق من الاتصال.");
  return false;
 }finally{
  worldClockBusy=false;
  if(currentUser?.id===userId)refreshWorldClockFromCloud();
 }
}
function worldClockState(...args){return window.MawaeidiWorldClockModel.worldClockState(...args)}
function utcOffsetText(...args){return window.MawaeidiWorldClockModel.utcOffsetText(...args)}
function worldTimelineReferenceInstant(){
  const date=document.getElementById("worldConvertDate")?.value,time=document.getElementById("worldConvertTime")?.value,from=resolvedZoneFromInput(document.getElementById("worldFromZone"));
  if(validDateKey(date)&&TIME_RE.test(String(time))&&from.entry){const instant=wallTimeToInstant(date,time,from.entry.zone);if(instant)return instant}
  return new Date();
}
function selectWorldTimelineHour(time){
  const date=document.getElementById("worldConvertDate"),clock=document.getElementById("worldConvertTime"),from=document.getElementById("worldFromZone");
  if(!date||!clock||!from)return;const base=savedWorldClockBase(),reference=worldTimelineReferenceInstant();date.value=dateKeyInZone(reference,base);clock.value=time;setTimeZoneInput(from,base);convertWorldTime();
}
function renderWorldTimeline(){
  const box=document.getElementById("worldTimeline");if(!box)return;
  const base=savedWorldClockBase(),reference=worldTimelineReferenceInstant(),baseDate=dateKeyInZone(reference,base),selectedHour=zonedParts(reference,base).hour,zones=savedWorldClockZones();
  const key=JSON.stringify([base,baseDate,selectedHour,zones,zones.map(zone=>zoneOffsetMinutes(reference,zone))]);
  if(worldTimelineRenderKeys.get(box)===key)return;
  const baseHours=Array.from({length:24},(_,hour)=>{
    const time=`${String(hour).padStart(2,"0")}:00`;
    return {time,instant:wallTimeToInstant(baseDate,time,base)};
  });
  const baseLabel=timeZoneShortLabel(base)||base;
  const header=`<div class="world-timeline-row world-timeline-axis"><div class="world-timeline-label"><strong>الوقت</strong><small>نظام 12 ساعة</small></div>${Array.from({length:24},(_,hour)=>`<button type="button" class="world-hour-cell" tabindex="-1">${esc(worldHour12Label(hour))}</button>`).join("")}</div>`;
  const rows=zones.map(zone=>{
    const entry=timeZoneEntry(zone),label=entry?.label||zone;
    const cells=baseHours.map(({time:baseTime,instant},hour)=>{
      if(!instant)return "";
      const p=zonedParts(instant,zone),state=worldClockState(p.hour),selected=hour===selectedHour?" selected":"";
      return `<button type="button" class="world-hour-cell ${state.className}${selected}" title="${esc(label)} · ${esc(worldHour12Label(p.hour))}" onclick="selectWorldTimelineHour('${baseTime}')">${esc(worldHour12Label(p.hour))}</button>`;
    }).join("");
    return `<div class="world-timeline-row"><div class="world-timeline-label"><strong>${esc(zone===base?baseLabel:label)}</strong><small>${zone===base?"التوقيت الأساسي":esc(worldOffsetText(reference,zone,base))}</small></div>${cells}</div>`;
  }).join("");
  box.innerHTML=header+rows;
  worldTimelineRenderKeys.set(box,key);
}
function renderWorldClockCards(){
  const box=document.getElementById("worldClockCards");if(!box)return;
  const now=new Date(),base=savedWorldClockBase(),zones=savedWorldClockZones(),homeParts=zonedParts(now,base),homeState=worldClockState(homeParts.hour),baseLabel=timeZoneShortLabel(base)||base;
  const heroTime=document.getElementById("worldHomeTime"),heroMeta=document.getElementById("worldHomeMeta"),clock=document.getElementById("worldAnalogClock"),kicker=document.getElementById("worldHeroKicker");
  if(kicker)kicker.textContent=`التوقيت الأساسي · ${baseLabel}`;
  if(heroTime)heroTime.textContent=formattedTimeInZone(now,base);
  if(heroMeta){const dateKey=dateKeyInZone(now,base),dateText=new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("ar-EG",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"});heroMeta.innerHTML=`${esc(dateText)}<br>${esc(utcOffsetText(now,base))} · ${esc(homeState.label)}`}
  if(clock){const minute=homeParts.minute,hour=(homeParts.hour%12)+minute/60;clock.style.setProperty("--minute-angle",`${minute*6}deg`);clock.style.setProperty("--hour-angle",`${hour*30}deg`);clock.setAttribute("aria-label",`ساعة ${baseLabel} الآن`)}
  const otherZones=zones.filter(zone=>zone!==base);
  box.innerHTML=otherZones.length?otherZones.map(zone=>{
    const entry=timeZoneEntry(zone),parts=zonedParts(now,zone),state=worldClockState(parts.hour),dateKey=dateKeyInZone(now,zone),dateText=new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("ar-EG",{weekday:"long",day:"numeric",month:"short",timeZone:"UTC"});
    const country=entry?.country||timeZoneShortLabel(zone)||zone,rawCity=entry?.city&&normalizeZoneSearch(entry.city)!==normalizeZoneSearch(country)?entry.city:"",city=worldCityArabicName(rawCity,zone),flag=worldFlagMarkup(entry?.code,country),clockLabel=city?`${country}، ${city}`:country;
    return `<article class="world-clock-card world-city-clock-card"><button type="button" class="world-remove" aria-label="إزالة ${esc(entry?.label||zone)}" onclick="removeWorldClockZone('${esc(zone)}')">×</button><div class="world-city-clock-layout">${worldMiniClockMarkup(now,zone,clockLabel)}<div class="world-city-clock-info"><div class="world-city-title"><span class="world-country-flag">${flag}</span><div><strong>${esc(country)}</strong>${city?`<small>${esc(city)}</small>`:""}</div></div><div class="world-clock-time">${esc(formattedTimeInZone(now,zone))}</div><div class="world-clock-date">${esc(dateText)}</div><div class="world-city-clock-meta"><span class="world-zone-state ${state.className}">${esc(state.label)}</span><span class="world-offset-chip">${esc(worldOffsetText(now,zone,base))}</span></div></div></div></article>`;
  }).join(""):`<div class="world-clock-empty">أضف بلد الطالب أو مدينته، وسيظهر هنا بساعة مستقلة ووقت رقمي مقارنة بالتوقيت الأساسي.</div>`;
  renderWorldTimeline();
}
function worldBaseInputChanged(input){if(input.value!==input.dataset.zoneLabel){input.dataset.zone="";input.dataset.zoneLabel=""}}
async function changeWorldClockBase(){
  const input=document.getElementById("worldBaseZone"),hint=document.getElementById("worldBaseHint"),result=resolvedZoneFromInput(input);if(!input)return;
  if(!result.entry){if(hint)hint.textContent=result.ambiguous?"هذه الدولة لها أكثر من منطقة زمنية؛ اختر المدينة أو المنطقة من القائمة.":"اختر دولة أو مدينة واضحة من الاقتراحات.";return}
  if(result.entry.zone===savedWorldClockBase())return;
  const saved=await mutateWorldClock("base",result.entry.zone);
  if(currentUser?.id===worldClockSettings?.userId&&currentSection==="world")openWorldClock();
  if(!saved&&hint)hint.textContent="لم يُحفظ تغيير التوقيت الأساسي.";
}
function setWorldConverterNow(){
  const fromResult=resolvedZoneFromInput(document.getElementById("worldFromZone")),zone=fromResult.entry?.zone||savedWorldClockBase(),now=new Date(),date=document.getElementById("worldConvertDate"),time=document.getElementById("worldConvertTime");
  if(date)date.value=dateKeyInZone(now,zone);if(time)time.value=timeKeyInZone(now,zone);convertWorldTime();
}
async function addWorldClockZone(){
  const input=document.getElementById("worldZoneSearch"),result=resolvedZoneFromInput(input);if(!input||!input.value.trim())return;
  if(!result.entry){const hint=document.getElementById("worldZoneSearchHint");if(hint)hint.textContent=result.ambiguous?"هذه الدولة فيها أكثر من منطقة زمنية؛ اختر المدينة/المنطقة من الاقتراحات.":"لم أتعرف على المنطقة. اختر نتيجة من القائمة.";return}
  if(savedWorldClockZones().includes(result.entry.zone))return;
  const saved=await mutateWorldClock("add",result.entry.zone);
  if(saved){const field=document.getElementById("worldZoneSearch");if(field){field.value="";field.dataset.zone="";field.dataset.zoneLabel=""}}
}
async function removeWorldClockZone(zone){
 if(!validTimeZone(zone)||zone===savedWorldClockBase()||!savedWorldClockZones().includes(zone))return;
 if(!confirm(`إزالة ${timeZoneEntry(zone)?.label||zone} ونقلها إلى سلة المحذوفات لمدة 30 يومًا؟`))return;
 await mutateWorldClock("remove",zone);
}
function worldZoneInputChanged(input){if(input.value!==input.dataset.zoneLabel){input.dataset.zone="";input.dataset.zoneLabel=""}}
function convertWorldTime(){
  const date=document.getElementById("worldConvertDate")?.value,time=document.getElementById("worldConvertTime")?.value,fromResult=resolvedZoneFromInput(document.getElementById("worldFromZone")),toResult=resolvedZoneFromInput(document.getElementById("worldToZone")),box=document.getElementById("worldConvertResult");if(!box)return;
  if(!validDateKey(date)||!TIME_RE.test(time)){box.className="world-convert-result error";box.textContent="اختر تاريخًا ووقتًا صحيحين.";return}
  if(!fromResult.entry||!toResult.entry){box.className="world-convert-result error";box.textContent="اختر منطقتين زمنيتين واضحتين من الاقتراحات؛ الدول متعددة التوقيت تحتاج تحديد المدينة أو المنطقة.";return}
  const instant=wallTimeToInstant(date,time,fromResult.entry.zone);if(!instant){box.className="world-convert-result error";box.textContent="تعذّر تحويل هذا الموعد.";return}
  const targetDate=dateKeyInZone(instant,toResult.entry.zone),targetRaw=timeKeyInZone(instant,toResult.entry.zone),sourceLabel=timeZoneShortLabel(fromResult.entry.zone)||fromResult.entry.label,targetLabel=timeZoneShortLabel(toResult.entry.zone)||toResult.entry.label;
  const sourceDateText=new Date(`${date}T12:00:00Z`).toLocaleDateString("ar-EG",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}),targetDateText=new Date(`${targetDate}T12:00:00Z`).toLocaleDateString("ar-EG",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}),targetHour=Number(targetRaw.slice(0,2)),warning=targetHour<6||targetHour>=23;
  box.className="world-convert-result";box.innerHTML=`<div class="world-result-head"><span>النتيجة</span><small>${esc(worldDifferenceText(instant,fromResult.entry.zone,toResult.entry.zone))}</small></div><div class="world-result-times"><div class="world-result-time-card"><small>${esc(sourceLabel)}</small><strong>${esc(fmt(time))}</strong></div><div class="world-result-arrow">←</div><div class="world-result-time-card"><small>${esc(targetLabel)}</small><strong>${esc(fmt(targetRaw))}</strong></div></div><div class="world-result-meta">${esc(sourceDateText)} ← ${esc(targetDateText)}${esc(dayShiftLabel(date,targetDate))}</div>${warning?'<div class="world-result-warning">هذا الموعد يقع في وقت متأخر جدًا أو مبكر جدًا في المنطقة الثانية.</div>':""}`;
  renderWorldTimeline();
}
function swapWorldConverter(){
  const from=document.getElementById("worldFromZone"),to=document.getElementById("worldToZone");if(!from||!to)return;
  const a={value:from.value,zone:from.dataset.zone,label:from.dataset.zoneLabel};from.value=to.value;from.dataset.zone=to.dataset.zone||"";from.dataset.zoneLabel=to.dataset.zoneLabel||"";to.value=a.value;to.dataset.zone=a.zone||"";to.dataset.zoneLabel=a.label||"";convertWorldTime();
}
function syncWorldClockSectionOrder(){
  const tool=document.querySelector("#worldClockView .world-clock-tool-v2");if(!tool)return;
  const timeline=[...tool.children].find(element=>element.classList.contains("world-timeline-featured"));
  const dashboard=[...tool.children].find(element=>element.classList.contains("world-dashboard-grid-v2"));
  if(!timeline||!dashboard)return;
  if(window.matchMedia("(max-width:760px)").matches){
    if(timeline.previousElementSibling!==dashboard)tool.insertBefore(dashboard,timeline);
  }else if(dashboard.previousElementSibling!==timeline)tool.insertBefore(timeline,dashboard);
}
function ensureWorldClockOrderListener(){
  if(ensureWorldClockOrderListener.bound)return;
  const query=window.matchMedia("(max-width:760px)"),apply=()=>syncWorldClockSectionOrder();
  if(query.addEventListener)query.addEventListener("change",apply);else query.addListener?.(apply);
  ensureWorldClockOrderListener.bound=true;
}
function syncWorldClockTimer(refresh=false){
  const view=document.getElementById("worldClockView"),cards=document.getElementById("worldClockCards");
  const visible=Boolean(currentUser&&cloudReady&&currentSection==="world"&&document.visibilityState==="visible"&&view&&!view.hidden&&cards);
  if(!visible){
    if(worldClockInterval!==null)clearInterval(worldClockInterval);
    worldClockInterval=null;
    return;
  }
  if(refresh)renderWorldClockCards();
  if(worldClockInterval===null)worldClockInterval=setInterval(()=>syncWorldClockTimer(true),30000);
}
function openWorldClock(){
  closeDataMenu();currentSection="world";updateSectionChrome();
  const ticks=Array.from({length:60},(_,index)=>{const angle=index*6*Math.PI/180,r=index%5===0?45.5:46.5,x=50+r*Math.sin(angle),y=50-r*Math.cos(angle);return `<i class="world-clock-tick${index%5===0?" major":""}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%"></i>`}).join("");
  const numbers=Array.from({length:12},(_,index)=>{const number=index+1,angle=number*30*Math.PI/180,r=37.5,x=50+r*Math.sin(angle),y=50-r*Math.cos(angle);return `<span class="world-clock-number" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%">${number}</span>`}).join("");
  const content=`<div class="world-clock-tool world-clock-tool-v2">
    <section class="world-clock-hero world-clock-hero-v2">
      <div class="world-hero-content world-hero-content-v2">
        <div class="world-hero-copy world-hero-copy-v2">
          <div class="world-hero-topline"><span class="world-hero-kicker" id="worldHeroKicker">التوقيت الأساسي · مصر</span><button type="button" class="world-base-change" onclick="document.getElementById('worldBaseZone')?.focus()">تغيير</button></div>
          <h3>الساعة العالمية</h3>
          <p>اعرف وقت طلابك، وقارن بين البلدان، وحوّل مواعيد الدروس بدون حساب فرق الساعات يدويًا.</p>
          <div class="world-base-control world-base-control-v2"><label for="worldBaseZone">التوقيت الأساسي</label><input id="worldBaseZone" list="worldTimeZoneOptions" autocomplete="off" placeholder="مصر — القاهرة" oninput="worldBaseInputChanged(this)" onchange="changeWorldClockBase()"><div class="world-base-hint" id="worldBaseHint"></div></div>
        </div>
        <div class="world-hero-now">
          <div class="world-analog-clock" id="worldAnalogClock" aria-label="الساعة الآن">${ticks}${numbers}<span class="world-clock-center"></span></div>
          <div class="world-now-copy"><span class="world-now-label">الوقت الآن</span><div class="world-home-time" id="worldHomeTime">—</div><div class="world-home-meta" id="worldHomeMeta">—</div></div>
        </div>
      </div>
    </section>

    <section class="world-clock-section world-timeline-section world-timeline-featured">
      <div class="world-timeline-head"><div><div class="world-timeline-title-row"><span class="world-feature-tag">نظرة سريعة</span><h3>مقارنة اليوم بصريًا</h3></div><p>شاهد نفس اللحظة عند كل بلد بنظام 12 ساعة، واضغط أي ساعة لاستخدامها مباشرة في المحول.</p></div><div class="world-timeline-tools"><span class="world-format-badge">12 ساعة</span><div class="world-timeline-legend"><span><i></i>ليل</span><span class="work"><i></i>وقت مناسب</span><span class="evening"><i></i>مساء</span></div></div></div>
      <div class="world-timeline-scroll"><div class="world-timeline" id="worldTimeline"></div></div>
      <div class="world-timeline-note"><b>ملاحظة:</b> الألوان للمساعدة البصرية فقط؛ التحويل يعتمد على المنطقة الزمنية الحقيقية وتاريخ الموعد.</div>
    </section>

    <div class="world-dashboard-grid world-dashboard-grid-v2">
      <section class="world-clock-section"><header><div><h3>بلاد الطلاب</h3><p>احفظ المناطق التي تتعامل معها لتراها دائمًا مقارنة بالتوقيت الأساسي.</p></div><span class="world-section-badge">يتحدث تلقائيًا</span></header><div class="world-zone-add"><input id="worldZoneSearch" list="worldTimeZoneOptions" placeholder="ابحث باسم الدولة أو المدينة" autocomplete="off" oninput="worldZoneInputChanged(this)"><button type="button" onclick="addWorldClockZone()">＋ إضافة بلد</button></div><div class="world-search-hint" id="worldZoneSearchHint">إذا كانت الدولة متعددة التوقيت فاختر المدينة أو المنطقة المناسبة من القائمة.</div><datalist id="worldTimeZoneOptions"></datalist><div class="world-clock-cards" id="worldClockCards"></div></section>
      <section class="world-clock-section world-converter-section"><header><div><h3>تحويل موعد</h3><p>حدّد الموعد أولًا، ثم اختر التوقيتين وشاهد النتيجة بوضوح.</p></div><span class="world-section-badge">DST تلقائي</span></header><div class="world-convert-shell"><div class="world-convert-when"><div class="field"><label for="worldConvertDate">التاريخ</label><input id="worldConvertDate" type="date" onchange="convertWorldTime()"></div><div class="field"><label for="worldConvertTime">الساعة</label><input id="worldConvertTime" type="time" oninput="convertWorldTime()"></div></div><div class="world-convert-route"><div class="world-zone-picker"><div class="field"><label for="worldFromZone">من توقيت</label><input id="worldFromZone" list="worldTimeZoneOptions" autocomplete="off" oninput="worldZoneInputChanged(this)" onchange="convertWorldTime()"></div></div><button type="button" class="world-swap-zone" onclick="swapWorldConverter()" title="عكس الاتجاه" aria-label="عكس اتجاه التحويل">⇄</button><div class="world-zone-picker"><div class="field"><label for="worldToZone">إلى توقيت</label><input id="worldToZone" list="worldTimeZoneOptions" autocomplete="off" oninput="worldZoneInputChanged(this)" onchange="convertWorldTime()"></div></div></div><div class="world-convert-actions"><button type="button" onclick="convertWorldTime()">تحويل الموعد</button><button type="button" class="secondary" onclick="setWorldConverterNow()">الآن</button></div><div class="world-convert-result" id="worldConvertResult" aria-live="polite"></div></div></section>
    </div>
  </div>`;
  const mount=document.getElementById("worldClockPageMount");if(!mount)return;mount.innerHTML=content;syncWorldClockSectionOrder();ensureWorldClockOrderListener();populateTimeZoneDatalist("worldTimeZoneOptions");
  const base=savedWorldClockBase();setTimeZoneInput(document.getElementById("worldBaseZone"),base);setTimeZoneInput(document.getElementById("worldFromZone"),base);const target=savedWorldClockZones().find(zone=>zone!==base)||SCHEDULE_TIMEZONE;setTimeZoneInput(document.getElementById("worldToZone"),validTimeZone(target)?target:base);
  const now=new Date();document.getElementById("worldConvertDate").value=dateKeyInZone(now,base);document.getElementById("worldConvertTime").value=timeKeyInZone(now,base);renderWorldClockCards();convertWorldTime();
  syncWorldClockTimer();
}
function lessonTimeZoneInputChanged(){const input=document.getElementById("studentTimeZoneInput");if(input&&input.value!==input.dataset.zoneLabel){input.dataset.zone="";input.dataset.zoneLabel=""}updateStudentTimeZoneHint()}
function readLessonTimeZone(){const input=document.getElementById("studentTimeZoneInput");if(!input||!input.value.trim())return "";return resolvedZoneFromInput(input).entry?.zone||""}
function setLessonTimeZoneField(zone=""){
  populateTimeZoneDatalist("lessonTimeZoneOptions");const input=document.getElementById("studentTimeZoneInput");if(!input)return;
  if(validTimeZone(zone))setTimeZoneInput(input,zone);else{input.value="";input.dataset.zone="";input.dataset.zoneLabel=""}updateStudentTimeZoneHint();
}
function updateStudentTimeZoneHint(){
  const input=document.getElementById("studentTimeZoneInput"),hint=document.getElementById("studentTimeZoneHint");if(!input||!hint)return;
  hint.classList.remove("warn","error");if(!input.value.trim()){hint.textContent="اختياري — سيظهر وقت الطالب بجانب موعد مصر، ويتغير تلقائيًا مع التوقيت الصيفي.";return}
  const result=resolveTimeZoneText(input.value);if(!result.entry){hint.classList.add(result.ambiguous?"warn":"error");hint.textContent=result.ambiguous?"هذه الدولة فيها أكثر من منطقة زمنية؛ اختر المدينة أو المنطقة من الاقتراحات.":"اختر منطقة زمنية صحيحة من الاقتراحات.";return}
  input.dataset.zone=result.entry.zone;input.dataset.zoneLabel=result.entry.label;
  const schedules=readSchedules();if(!schedules.length){hint.textContent=`تم اختيار ${result.entry.label}.`;return}
  const first=schedules[0];let date=weekDateForDay(first.day,currentDateKey());if(date<currentDateKey()||(date===currentDateKey()&&mins(first.time)<mins(currentTimeKey())))date=addDaysToDateKey(date,7);
  const info=studentTimeInfo({lesson:{studentTimeZone:result.entry.zone},date,time:first.time});if(!info){hint.textContent=`تم اختيار ${result.entry.label}.`;return}
  hint.classList.toggle("warn",info.odd);hint.textContent=`${first.day} ${fmt(first.time)} في مصر = ${info.time} لدى الطالب (${info.label})${info.shift}.${info.odd?" هذا وقت متأخر/مبكر لدى الطالب.":""}`;
}
