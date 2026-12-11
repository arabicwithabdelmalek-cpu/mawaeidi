/* مواعيدي — الواجهة الجديدة (هوية «المدمج»).
   طبقة منفصلة فوق التطبيق: لا تغيّر البيانات ولا منطق الحفظ، وتعمل فقط لحسابات الإدارة
   (من جدول mawaeidi_usage_admins الذي يقرأ منه المستخدم صفّه فقط). أي خطأ فيها يعيد الواجهة القديمة. */
(function(){
"use strict";
const RD_KEY="mawaeidi.redesign";
const ICON={
  today:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  week:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  att:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="m9 13 2 2 4-4"/>',
  students:'<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0M16 4a3.5 3.5 0 0 1 0 7M21 20a6 6 0 0 0-4-5.6"/>',
  world:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.6 5.7 3.6 9s-1.1 6.3-3.6 9c-2.5-2.7-3.6-5.7-3.6-9S9.5 5.7 12 3z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  bulb:'<path d="M12 3v2M5.6 5.6 7 7M3 12h2M17 7l1.4-1.4M19 12h2"/><path d="M8 16a4 4 0 1 1 8 0v2H8z"/>',
  moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  video:'<rect x="3" y="7" width="12" height="10" rx="2"/><path d="m15 11 6-3v8l-6-3"/>',
  chevR:'<path d="m9 6 6 6-6 6"/>',chevL:'<path d="m15 6-6 6 6 6"/>'
};
const svg=(name,size=22,sw=2)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
const two=n=>String(n).padStart(2,"0");
const SHORT={"الاثنين":"اثنين","الثلاثاء":"ثلاثاء","الأربعاء":"أربعاء","الخميس":"خميس","الجمعة":"جمعة","السبت":"سبت","الأحد":"أحد"};

let admin=null,checkingFor="",screen="today",pickedDay="",mounted=false,askHandled=new Set(),askDone=null,tick=0;

function enabled(){
  if(window.__rdForce===true)return true;
  let off=false;try{off=localStorage.getItem(RD_KEY)==="off"}catch{}
  return admin===true&&!off;
}
async function checkAdmin(){
  try{
    if(typeof currentUser==="undefined"||!currentUser||typeof cloud==="undefined"||!cloud)return;
    if(checkingFor===currentUser.id)return;
    checkingFor=currentUser.id;
    const {data,error}=await cloud.from("mawaeidi_usage_admins").select("user_id").eq("user_id",currentUser.id).maybeSingle();
    admin=!error&&!!data;
  }catch{admin=false}
  apply();
}
function apply(){
  const on=enabled();
  document.documentElement.classList.toggle("rd",on);
  if(on)applyTheme();else document.documentElement.classList.remove("rd-dark");
  if(on){mount();draw()}
  syncToggle();
}
function syncToggle(){
  const item=document.getElementById("rdToggleAction");
  if(!item)return;
  item.hidden=!(admin===true||window.__rdForce===true);
  const themeItem=document.getElementById("rdThemeAction");if(themeItem)themeItem.hidden=!document.documentElement.classList.contains("rd");
  const label=item.querySelector("strong");
  if(label)label.textContent=document.documentElement.classList.contains("rd")?"الرجوع للشكل القديم":"تشغيل الشكل الجديد";
}
window.rdToggleDesign=function(){
  const on=document.documentElement.classList.contains("rd");
  try{localStorage.setItem(RD_KEY,on?"off":"on")}catch{}
  window.__rdForce=window.__rdForce===true&&!on?true:(on?false:window.__rdForce);
  const menu=document.getElementById("dataMenu");if(menu)menu.open=false;
  apply();if(!on)render();
};


/* ===== المظهر: لون التطبيق + فاتح/داكن/زي الجهاز ===== */
const THEME_KEY="mawaeidi.theme";
function themePrefs(){let p={};try{p=JSON.parse(localStorage.getItem(THEME_KEY)||"{}")||{}}catch{}
  const list=window.MAWAEIDI_THEMES||[];return{id:list.some(t=>t.id===p.id)?p.id:"slate",mode:["light","dark","auto"].includes(p.mode)?p.mode:"light"}}
const darkQuery=window.matchMedia?window.matchMedia("(prefers-color-scheme: dark)"):null;
function applyTheme(){
  const list=window.MAWAEIDI_THEMES||[];if(!list.length)return;
  const pref=themePrefs(),t=list.find(x=>x.id===pref.id)||list[0];
  const dark=pref.mode==="dark"||(pref.mode==="auto"&&!!darkQuery&&darkQuery.matches);
  const vars=dark?t.D:t.L;
  let el=document.getElementById("rdThemeVars");
  if(!el){el=document.createElement("style");el.id="rdThemeVars";document.head.append(el)}
  el.textContent="html.rd{"+Object.entries(vars).map(([k,v])=>"--rd-"+k+":"+v).join(";")+"}";
  document.documentElement.classList.toggle("rd-dark",dark);
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta&&document.documentElement.classList.contains("rd"))meta.setAttribute("content",vars.paper);
}
function saveTheme(patch){const p={...themePrefs(),...patch};try{localStorage.setItem(THEME_KEY,JSON.stringify(p))}catch{}applyTheme();drawThemeSheet()}
if(darkQuery&&darkQuery.addEventListener)darkQuery.addEventListener("change",()=>{if(themePrefs().mode==="auto")applyTheme()});
function openThemeSheet(){
  let dlg=document.getElementById("rdThemeSheet");
  if(!dlg){dlg=document.createElement("dialog");dlg.id="rdThemeSheet";dlg.className="rd-sheet";dlg.setAttribute("aria-labelledby","rdThemeTitle");
    dlg.addEventListener("click",e=>{if(e.target===dlg){dlg.close();return}
      if(window.MawaeidiFeel&&window.MawaeidiFeel.handleSheetClick(e)){drawThemeSheet();return}
      const sw=e.target.closest("[data-theme-id]");if(sw){saveTheme({id:sw.dataset.themeId});return}
      const md=e.target.closest("[data-theme-mode]");if(md){saveTheme({mode:md.dataset.themeMode});return}
      if(e.target.closest("[data-close]"))dlg.close()});
    document.body.append(dlg)}
  drawThemeSheet();
  const menu=document.getElementById("dataMenu");if(menu)menu.open=false;
  if(!dlg.open)dlg.showModal();
}
function drawThemeSheet(){
  const dlg=document.getElementById("rdThemeSheet");if(!dlg)return;
  const list=window.MAWAEIDI_THEMES||[],pref=themePrefs(),cur=list.find(t=>t.id===pref.id)||list[0];
  const group=(g,title)=>`<div class="rd-sheet-group"><span>${title}</span><div class="rd-swatches" role="radiogroup" aria-label="${title}">${list.filter(t=>t.group===g).map(t=>`<button type="button" role="radio" aria-checked="${t.id===pref.id}" aria-label="${esc(t.name)}" title="${esc(t.name)}" data-theme-id="${t.id}" style="--a:${t.swatch[0]};--b:${t.swatch[1]}"></button>`).join("")}</div></div>`;
  dlg.innerHTML=`<div class="rd-sheet-card">
    <div class="rd-sheet-head"><h2 id="rdThemeTitle">المظهر</h2><button type="button" class="rd-iconbtn" data-close aria-label="إغلاق">✕</button></div>
    <div class="rd-sheet-row"><b>لون التطبيق</b><span>${esc(cur?cur.name:"")}</span></div>
    ${group("strong","ألوان قوية")}${group("calm","ألوان هادية")}
    <div class="rd-sheet-row"><b>الوضع</b></div>
    <div class="rd-seg" role="radiogroup" aria-label="الوضع">${[["light","فاتح"],["dark","داكن"],["auto","زي الجهاز"]].map(([k,l])=>`<button type="button" role="radio" aria-checked="${pref.mode===k}" data-theme-mode="${k}">${l}</button>`).join("")}</div>
    ${window.MawaeidiFeel?window.MawaeidiFeel.settingsHtml():""}
    <div class="rd-sheet-preview"><div><small>الحصة القادمة</small><b>فاطمة · 1:00 م</b></div><span>دخول الحصة</span></div>
  </div>`;
}

/* ===== الهيكل: الشاشة وشريط التنقل ===== */
function mount(){
  if(mounted)return;
  if(!document.getElementById("rdFonts")){const link=document.createElement("link");link.id="rdFonts";link.rel="stylesheet";link.href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Reem+Kufi:wght@500;600;700&display=swap";document.head.append(link)}
  const workspace=document.getElementById("scheduleWorkspace");
  if(!workspace)return;
  const host=document.createElement("div");
  host.id="rdSchedule";host.className="rd-schedule";
  host.innerHTML='<div id="rdToday" class="rd-screen"></div><div id="rdWeek" class="rd-screen" hidden></div>';
  workspace.prepend(host);
  const nav=document.createElement("nav");
  nav.id="rdNav";nav.className="rd-nav";nav.setAttribute("aria-label","التنقل الرئيسي");
  nav.innerHTML=`
    <button type="button" data-go="today">${svg("today")}<span>اليوم</span></button>
    <button type="button" data-go="week">${svg("week")}<span>الجدول</span></button>
    <button type="button" class="rd-fab" data-go="add" aria-label="إضافة">${svg("plus",24,2.4)}<span class="rd-fab-label">إضافة</span></button>
    <button type="button" data-go="attendance">${svg("att")}<span>الحضور</span><b class="rd-badge" hidden></b></button>
    <button type="button" data-go="students">${svg("students")}<span>الطلاب</span></button>
    <button type="button" data-go="world" class="rd-nav-world">${svg("world")}<span>الساعة العالمية</span></button>`;
  nav.addEventListener("click",event=>{
    const button=event.target.closest("button[data-go]");if(!button)return;
    go(button.dataset.go);
  });
  document.body.append(nav);
  const menu=document.querySelector("#dataMenu .data-popover");
  if(menu&&!document.getElementById("rdToggleAction")){
    const item=document.createElement("button");
    item.type="button";item.className="data-action";item.id="rdToggleAction";item.hidden=true;
    item.innerHTML="<strong>الرجوع للشكل القديم</strong><small>يظهر لحسابات الإدارة فقط</small>";
    item.onclick=window.rdToggleDesign;
    menu.prepend(item);
    const themeItem=document.createElement("button");
    themeItem.type="button";themeItem.className="data-action";themeItem.id="rdThemeAction";
    themeItem.innerHTML="<strong>المظهر والأصوات</strong><small>لون التطبيق، فاتح أو داكن، وأصوات التطبيق</small>";
    themeItem.onclick=openThemeSheet;
    item.after(themeItem);
  }
  mounted=true;
  setInterval(()=>{if(document.documentElement.classList.contains("rd")&&!document.hidden)liveTick()},1000);
}
const feel=n=>{if(window.MawaeidiFeel)window.MawaeidiFeel.play(n)};
function go(target){
  if(target!==screen&&target!=="add")feel("page");
  if(target==="add"){if(typeof handlePrimaryAction==="function"){if(currentSection!=="schedule")setSection("schedule");openAddChooser(openQuickAddForToday,currentDateKey())}return}
  if(target==="today"||target==="week"){
    screen=target;pickedDay="";
    if(currentSection!=="schedule")setSection("schedule");
    if(currentView!=="today"){const tab=document.querySelector('.tab[aria-controls="todayView"]');if(tab)setView("today",tab)}
    draw();window.scrollTo({top:0,behavior:"smooth"});return;
  }
  if(target==="month"){
    screen="month";const tab=document.querySelector('.tab[aria-controls="monthView"]');if(tab)setView("month",tab);draw();return;
  }
  const map={attendance:"attendance",students:"students",world:"world"};
  if(map[target]){screen=target;setSection(map[target]);draw();window.scrollTo({top:0})}
}

/* ===== بيانات ===== */
function nowParts(){const d=new Date();return {date:currentDateKey(d),time:currentTimeKey(d),min:mins(currentTimeKey(d))+d.getUTCSeconds()/60,sec:d.getUTCSeconds()}}
function duration(o){return Math.max(0,Number(o.lesson.duration||60)||0)}
function durText(m){return m===60?"ساعة":m===90?"ساعة ونصف":m===120?"ساعتان":m===30?"نصف ساعة":(typeof dailyDurationText==="function"?dailyDurationText(m):m+" د")}
function kindText(o){return o.lesson.type==="learn"?"أدرس":"أدرِّس"}
function metaText(o){
  const parts=[durText(duration(o))];
  if(o.lesson.lessonSource==="center"&&o.lesson.centerName)parts.push(o.lesson.centerName);
  else if(o.lesson.platform)parts.push(o.lesson.platform);
  const info=typeof studentTimeInfo==="function"?studentTimeInfo(o):null;
  if(info)parts.push("عنده "+info.time+(info.shift||""));
  return parts.join(" · ");
}
function statusOf(o,now){
  const s=occurrenceStatus(o);
  if(["cancelled_unpaid","cancelled_counted"].includes(s))return {key:"off",text:"اتلغت"};
  if(s==="rescheduled")return {key:"off",text:"اتأجلت"};
  if(s==="free")return {key:"done",text:"مجانية"};
  if(s==="ongoing")return {key:"live",text:"الآن"};
  if(s==="completed")return {key:"done",text:"تمت"};
  return null;
}
function dayItems(date){return datedOccurrencesForDate(date,filtered()).sort((a,b)=>mins(a.time)-mins(b.time))}
function nextUpcoming(fromDate,limit=14){
  for(let i=1;i<=limit;i++){
    const date=addDaysToDateKey(fromDate,i),items=dayItems(date).filter(o=>!occurrenceIsInactive(o));
    if(items.length)return {date,item:items[0]};
  }
  return null;
}
function dateLabel(date,opts={day:"numeric",month:"long"}){return new Date(date+"T12:00:00Z").toLocaleDateString("ar-EG-u-nu-latn",{...opts,timeZone:"UTC"})}

/* ===== شاشة اليوم ===== */
function drawToday(){
  const root=document.getElementById("rdToday");if(!root)return;
  const n=nowParts(),date=pickedDay||n.date,isToday=date===n.date;
  const items=dayItems(date),model=dailyOverviewModel(items,isToday?n.min:-1);
  const weekStart=addDaysToDateKey(n.date,-days.indexOf(dayNameForDateKey(n.date)));
  const strip=days.map((day,i)=>{
    const key=addDaysToDateKey(weekStart,i),busy=dayItems(key).some(o=>!occurrenceIsInactive(o));
    return `<button type="button" role="tab" class="rd-day${key===date?" is-on":""}${busy?" is-busy":""}" aria-selected="${key===date}" data-day="${key}"><span>${SHORT[day]||day}</span><b>${Number(key.slice(8))}</b><i aria-hidden="true"></i></button>`;
  }).join("");
  const teachMin=model.teachMinutes,learnMin=model.learnMinutes;
  let html=`
    <header class="rd-head rd-rise">
      <div><span class="rd-sub">${esc(dayNameForDateKey(date))} ${esc(dateLabel(date))}${isToday?` · <b id="rdClock">${esc(fmt(n.time))}</b>`:""}</span>
      <h1>${isToday?greeting(n.min):esc(dayNameForDateKey(date))}</h1></div>
    </header>
    <div class="rd-strip rd-rise rd-d1" role="tablist" aria-label="أيام الأسبوع">${strip}</div>`;
  if(isToday)html+=heroMarkup(model,n);
  if(isToday)html+=askMarkup(items);
  html+=`<section class="rd-section rd-rise rd-d4" aria-label="جدول اليوم">
    <div class="rd-section-head"><h2>${isToday?"جدول اليوم":"جدول "+esc(dayNameForDateKey(date))}</h2><span>${model.total?model.total+" "+(model.total===1?"حصة":model.total===2?"حصتان":model.total<=10?"حصص":"حصة")+(teachMin?" · تدريس "+esc(durText(teachMin)):"")+(learnMin?" · دراسة "+esc(durText(learnMin)):""):""}</span></div>
    ${listMarkup(items,isToday,n,model)}
  </section>`;
  if(isToday&&model.gap&&model.gap.minutes>=60)html+=`<section class="rd-hint rd-rise rd-d5">${svg("bulb",18)}<span>عندك فراغ من <b>${esc(fmt(minToKey(model.gap.start)))}</b> لـ <b>${esc(fmt(minToKey(model.gap.end)))}</b>. تحب تضيف حصة فيه؟</span><button type="button" data-act="add-today">إضافة</button></section>`;
  root.innerHTML=html;
  root.querySelectorAll(".rd-day").forEach(b=>b.onclick=()=>{pickedDay=b.dataset.day===n.date?"":b.dataset.day;draw()});
  bindCommon(root,items);
}
function greeting(min){const h=Math.floor(min/60);return h<12?"صباح الخير":h<17?"نهارك سعيد":"مساء الخير"}
function minToKey(m){m=Math.max(0,Math.min(1439,Math.round(m)));return two(Math.floor(m/60))+":"+two(m%60)}
function heroMarkup(model,n){
  const next=model.next?.item;
  if(!next){
    const upcoming=nextUpcoming(n.date);
    return `<section class="rd-hero rd-hero-empty rd-rise rd-d2" aria-label="الحصة القادمة">
      <span class="rd-pill"><i class="rd-ping"></i>${model.total?"خلصت حصص النهارده":"لا حصص اليوم"}</span>
      <strong class="rd-hero-name">${model.total?"يومك خلص":"يوم راحة"}</strong>
      ${upcoming?`<span class="rd-hero-meta">أقرب حصة: ${esc(upcoming.item.lesson.name||"بدون اسم")} · ${esc(dayNameForDateKey(upcoming.date))} ${esc(fmt(upcoming.item.time))}</span>`:""}
      <div class="rd-hero-actions"><button type="button" class="rd-gold" data-act="add-today">${svg("plus",18,2.4)}إضافة حصة</button><button type="button" class="rd-ghost" data-act="week">عرض الجدول</button></div>
    </section>`;
  }
  const state=nextLessonCardState(model.next,n.min),info=typeof studentTimeInfo==="function"?studentTimeInfo(next):null;
  const end=minToKey(mins(next.time)+duration(next));
  return `<section class="rd-hero rd-rise rd-d2${state?.ongoing?" is-live":""}" aria-label="${state?.ongoing?"الحصة الجارية":"الحصة القادمة"}" data-id="${esc(next.lesson.id)}">
    <div class="rd-hero-top"><span class="rd-pill"><i class="rd-ping"></i>${state?.ongoing?"الحصة الجارية":"الحصة القادمة"} · ${kindText(next)}</span><span class="rd-hero-label">${state?.ongoing?"تنتهي بعد":"تبدأ بعد"}</span></div>
    <div class="rd-hero-row">
      <div class="rd-hero-text"><strong class="rd-hero-name">${esc(next.lesson.name||"بدون اسم")}</strong>
        <span class="rd-hero-meta">${esc(fmt(next.time))} – ${esc(fmt(end))}${next.lesson.platform?" · "+esc(next.lesson.platform):""}</span>
        ${info?`<span class="rd-hero-meta">عند الطالب ${esc(info.time)}${esc(info.shift||"")} · ${esc(info.label)}</span>`:""}</div>
      <span class="rd-count" id="rdCount" dir="ltr">--:--</span>
    </div>
    <div class="rd-bar" aria-hidden="true"><span id="rdBar"></span></div>
    <div class="rd-hero-actions">${next.lesson.meetingUrl?`<a class="rd-gold rd-shine" href="${esc(next.lesson.meetingUrl)}" target="_blank" rel="noopener noreferrer">${svg("video",18,2.2)}دخول الحصة</a><button type="button" class="rd-ghost" data-act="status" data-key="${esc(occKey(next))}">التفاصيل</button>`:`<button type="button" class="rd-gold rd-shine" data-act="status" data-key="${esc(occKey(next))}">${state?.ongoing?"حالة الحصة":"تفاصيل الحصة"}</button><button type="button" class="rd-ghost" data-act="edit" data-id="${esc(next.lesson.id)}">أضف رابط الحصة</button>`}</div>
  </section>`;
}
function occKey(o){return [o.lesson.id,o.date,o.time,o.kind||"",o.recordId||""].join("|")}
function askMarkup(items){
  const today=currentDateKey();
  if(askDone&&askDone.date===today)return `<div class="rd-done rd-swap" role="status"><span class="rd-check">✓</span><span>تم: حصة ${esc(askDone.name)} الساعة ${esc(fmt(askDone.time))} اتسجّلت «تمت».</span><button type="button" data-act="undo-ask">تراجع</button></div>`;
  const pending=items.filter(o=>o.lesson.type==="teach"&&!occurrenceIsInactive(o)&&occurrenceRawStatus(o)==="default"&&occurrenceHasEnded(o)&&!askHandled.has(occKey(o))).pop();
  if(!pending)return "";
  return `<section class="rd-ask rd-rise rd-d3" aria-label="تأكيد حصة انتهت">
    <div class="rd-ask-row"><span class="rd-ask-icon">${svg("att",19)}</span><div><strong>حصة ${esc(pending.lesson.name||"بدون اسم")} ${esc(fmt(pending.time))} اتعملت؟</strong><small>انتهت الحصة. أكّدها بضغطة، أو سجّل إلغاء أو تأجيل.</small></div></div>
    <div class="rd-ask-actions"><button type="button" class="rd-yes" data-act="ask-yes" data-key="${esc(occKey(pending))}">تمت ✓</button><button type="button" class="rd-other" data-act="status" data-key="${esc(occKey(pending))}">اتلغت / اتأجلت</button></div>
  </section>`;
}
function listMarkup(items,isToday,n,model){
  if(!items.length)return `<div class="rd-empty-list">لا حصص في هذا اليوم.<button type="button" data-act="add-day">إضافة حصة</button></div>`;
  const nextId=model.next?occKey(model.next.item):"";
  let nowPlaced=!isToday,html="";
  items.forEach(o=>{
    const start=mins(o.time);
    if(!nowPlaced&&start>n.min){
      nowPlaced=true;
      const gap=Math.round(start-n.min);
      html+=`<div class="rd-now" aria-label="الوقت الآن"><i></i><b id="rdNowText">الآن ${esc(fmt(n.time))}</b><span class="rd-now-line"></span><span>${gap>=30?"فراغ "+esc(durText(gap)):"الحصة الجاية قريب"}</span></div>`;
    }
    const st=statusOf(o,n.min),learn=o.lesson.type==="learn",isNext=occKey(o)===nextId;
    const past=st&&(st.key==="done"||st.key==="off");
    const group=o.lesson.studentType==="group";
    let chip="";
    const needsAsk=!learn&&occurrenceRawStatus(o)==="default"&&occurrenceHasEnded(o)&&!occurrenceIsInactive(o)&&!askHandled.has(occKey(o));
    if(needsAsk)chip=`<span class="rd-chip is-ask">بانتظار التأكيد</span>`;
    else if(isNext&&!st)chip=`<span class="rd-chip is-next">القادمة</span>`;
    else if(st)chip=`<span class="rd-chip is-${st.key}">${st.text}</span>`;
    else if(learn)chip=`<span class="rd-chip is-learn">أدرس</span>`;
    const att=group&&!learn&&(past||st?.key==="live")?`<button type="button" class="rd-att" data-act="attendance">${svg("att",15,2.2)}الحضور</button>`:"";
    html+=`<div class="rd-row${learn?" is-learn":""}${isNext?" is-next":""}${past?" is-past":""}" role="button" tabindex="0" data-act="status" data-key="${esc(occKey(o))}" aria-label="${esc((o.lesson.name||"بدون اسم")+" "+fmt(o.time))}">
      <span class="rd-time">${esc(fmt(o.time))}</span>
      <div class="rd-row-text"><strong>${esc(o.lesson.name||"بدون اسم")}</strong><small>${esc(metaText(o))}</small></div>
      ${att||chip}
    </div>`;
  });
  if(!nowPlaced)html+=`<div class="rd-now" aria-label="الوقت الآن"><i></i><b id="rdNowText">الآن ${esc(fmt(n.time))}</b><span class="rd-now-line"></span><span>خلصت حصص اليوم</span></div>`;
  return `<div class="rd-list">${html}</div>`;
}
function findOcc(items,key){return items.find(o=>occKey(o)===key)}
function bindCommon(root,items){
  root.onclick=async event=>{
    const el=event.target.closest("[data-act]");if(!el||!root.contains(el))return;
    const act=el.dataset.act,o=el.dataset.key?findOcc(items,el.dataset.key):null;
    if(act==="add-today"||act==="add-day"){openAddChooser(openQuickAddForToday,pickedDay||currentDateKey());return}
    if(act==="week"){go("week");return}
    if(act==="edit"){openEdit(el.dataset.id);return}
    if(act==="attendance"){go("attendance");return}
    if(act==="status"&&o){openSessionStatus(o.lesson.id,o.date,o.time,o.kind,o.recordId||"");return}
    if(act==="ask-yes"&&o){
      el.disabled=true;const key=occKey(o);askHandled.add(key);
      askDone={key,date:o.date,time:o.time,name:o.lesson.name||"بدون اسم",o};
      setTimeout(()=>{if(askDone?.key===key){askDone=null;draw()}},12000);
      if(!await quickStatus(o,"completed")){askDone=null;askHandled.delete(key);draw()}
      return;
    }
    if(act==="undo-ask"&&askDone){const d=askDone;askDone=null;askHandled.delete(d.key);if(!await quickStatus(d.o,"automatic"))draw();return}
  };
  root.onkeydown=event=>{if((event.key==="Enter"||event.key===" ")&&event.target.matches(".rd-row")){event.preventDefault();event.target.click()}};
}
async function quickStatus(o,status){
  if(typeof scheduleWriteAllowed==="function"&&!scheduleWriteAllowed())return false;
  const index=lessons.findIndex(item=>item.id===o.lesson.id);if(index<0)return false;
  const previous=lessons,context={lessonId:o.lesson.id,date:o.date,time:o.time,kind:o.kind,recordId:o.recordId||""};
  try{lessons=lessons.map((item,i)=>i===index?lessonWithSessionStatus(item,context,status,"","",o.record?.note||""):item)}
  catch(error){console.error("تعذّر تحديث حالة الحصة.",error);return false}
  if(!await persist()){lessons=previous;return false}
  render();return true;
}

/* ===== شاشة الجدول (الأسبوع) ===== */
function drawWeek(){
  const root=document.getElementById("rdWeek");if(!root)return;
  const n=nowParts(),anchor=selectedWeekAnchor();
  const weekDays=days.map(day=>{const date=weekDateForDay(day,anchor);return {day,date,items:dayItems(date)}});
  const active=weekDays.flatMap(d=>d.items.filter(o=>!occurrenceIsInactive(o)));
  const teach=active.filter(o=>o.lesson.type==="teach").reduce((s,o)=>s+duration(o),0),learn=active.filter(o=>o.lesson.type==="learn").reduce((s,o)=>s+duration(o),0);
  const maxMin=Math.max(60,...weekDays.map(d=>d.items.filter(o=>!occurrenceIsInactive(o)).reduce((s,o)=>s+duration(o),0)));
  const first=weekDays[0].date,last=weekDays[6].date;
  const bars=weekDays.map((d,i)=>{const m=d.items.filter(o=>!occurrenceIsInactive(o)).reduce((s,o)=>s+duration(o),0);const cls=d.date===n.date?"is-today":d.date<n.date?"is-past":"";
    return `<div class="rd-barcol ${cls}"><div class="rd-barbox"><i style="height:${m?Math.max(6,Math.round(m/maxMin*100)):3}%;animation-delay:${(.12+i*.05).toFixed(2)}s"></i></div><span>${SHORT[d.day]}</span></div>`}).join("");
  const sections=weekDays.map((d,i)=>{
    const isToday=d.date===n.date,isPast=d.date<n.date,count=d.items.filter(o=>!occurrenceIsInactive(o)).length;
    const head=`<div class="rd-wday-head"><span><b>${esc(d.day)} ${Number(d.date.slice(8))}</b>${isToday?'<em>اليوم</em>':""}</span><small>${count?count+" "+(count===1?"حصة":count===2?"حصتان":"حصص"):""}</small></div>`;
    if(!d.items.length)return `<section class="rd-wday rd-rise" style="animation-delay:${(.2+i*.04).toFixed(2)}s">${head}<div class="rd-rest">يوم راحة · لا حصص<button type="button" data-act="add-date" data-date="${d.date}">إضافة حصة</button></div></section>`;
    const rows=d.items.map(o=>{
      const st=statusOf(o,isToday?n.min:-1),learn=o.lesson.type==="learn";
      const chip=st?`<span class="rd-chip is-${st.key}">${st.text}</span>`:learn?`<span class="rd-chip is-learn">أدرس</span>`:"";
      return `<div class="rd-row${learn?" is-learn":""}${isPast||(st&&st.key!=="live")?" is-past":""}" role="button" tabindex="0" data-act="status" data-key="${esc(occKey(o))}"><span class="rd-time">${esc(fmt(o.time))}</span><div class="rd-row-text"><strong>${esc(o.lesson.name||"بدون اسم")}</strong><small>${esc(metaText(o))}</small></div>${chip}</div>`;
    }).join("");
    return `<section class="rd-wday rd-rise${isToday?" is-today":""}" style="animation-delay:${(.2+i*.04).toFixed(2)}s" aria-label="${esc(d.day)}">${head}<div class="rd-list">${rows}</div></section>`;
  }).join("");
  root.innerHTML=`
    <header class="rd-head rd-rise"><div><span class="rd-sub">${esc(dateLabel(first,{day:"numeric",month:"short"}))} – ${esc(dateLabel(last,{day:"numeric",month:"short"}))}</span><h1>الجدول</h1></div>
      <button type="button" class="rd-iconbtn" data-act="world" aria-label="الساعة العالمية">${svg("world",20)}</button></header>
    <div class="rd-weekbar rd-rise rd-d1">
      <div class="rd-seg" role="tablist" aria-label="طريقة العرض"><button type="button" role="tab" aria-selected="false" data-act="today">اليوم</button><button type="button" role="tab" aria-selected="true" class="is-on">الأسبوع</button><button type="button" role="tab" aria-selected="false" data-act="month">الشهر</button></div>
      <button type="button" class="rd-iconbtn" data-act="prev" aria-label="الأسبوع السابق">${svg("chevR",18)}</button>
      <button type="button" class="rd-iconbtn" data-act="next" aria-label="الأسبوع التالي">${svg("chevL",18)}</button>
    </div>
    <section class="rd-weeksum rd-rise rd-d2" aria-label="ملخص الأسبوع">
      <div class="rd-section-head"><h2>${active.length} ${active.length===1?"حصة":active.length===2?"حصتان":active.length<=10?"حصص":"حصة"} هذا الأسبوع</h2><span>${teach?"تدريس "+esc(durText(teach)):""}${teach&&learn?" · ":""}${learn?"دراسة "+esc(durText(learn)):""}</span></div>
      <div class="rd-bars" role="img" aria-label="ساعات كل يوم">${bars}</div>
    </section>
    <div class="rd-weekdays">${sections}</div>`;
  const all=weekDays.flatMap(d=>d.items);
  bindCommon(root,all);
  const base=root.onclick;
  root.onclick=event=>{
    const el=event.target.closest("[data-act]");if(!el)return;
    const act=el.dataset.act;
    if(act==="prev"||act==="next"){selectedWeekOffset+=act==="next"?1:-1;render();return}
    if(act==="today"){selectedWeekOffset=0;go("today");return}
    if(act==="month"){go("month");return}
    if(act==="world"){go("world");return}
    if(act==="add-date"){openAddChooser(openQuickAddForToday,el.dataset.date);return}
    base(event);
  };
}

/* ===== الرسم والتحديث كل ثانية ===== */
function draw(){
  if(!document.documentElement.classList.contains("rd"))return;
  mount();
  const onSchedule=currentSection==="schedule";
  if(onSchedule&&!["today","week","month"].includes(screen))screen="today";
  if(!onSchedule)screen=currentSection==="world"?"world":currentSection;
  document.documentElement.dataset.rdScreen=screen;
  const t=document.getElementById("rdToday"),w=document.getElementById("rdWeek");
  if(t)t.hidden=screen!=="today";if(w)w.hidden=screen!=="week";
  if(screen==="today")drawToday();
  if(screen==="week")drawWeek();
  const map={today:"today",week:"week",month:"week",attendance:"attendance",students:"students",world:"world"};
  document.querySelectorAll("#rdNav button[data-go]").forEach(b=>{const on=b.dataset.go===map[screen];b.classList.toggle("is-on",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
  const badge=document.querySelector("#rdNav .rd-badge");
  if(badge){const pending=dayItems(currentDateKey()).filter(o=>o.lesson.type==="teach"&&!occurrenceIsInactive(o)&&occurrenceRawStatus(o)==="default"&&occurrenceHasEnded(o)&&!askHandled.has(occKey(o))).length;badge.hidden=!pending;badge.textContent=pending}
  liveTick(true);
}
function liveTick(fromDraw){
  if(screen!=="today")return;
  const n=nowParts();
  const clock=document.getElementById("rdClock");if(clock)clock.textContent=fmt(n.time);
  const nowText=document.getElementById("rdNowText");if(nowText)nowText.textContent="الآن "+fmt(n.time);
  const hero=document.querySelector("#rdToday .rd-hero[data-id]"),count=document.getElementById("rdCount"),bar=document.getElementById("rdBar");
  if(!hero||!count)return;
  const items=dayItems(n.date),model=dailyOverviewModel(items,n.min),state=model.next?nextLessonCardState(model.next,n.min+(new Date().getUTCSeconds()/60)):null;
  if(!model.next||model.next.item.lesson.id!==hero.dataset.id){if(!fromDraw)draw();return}
  const seconds=Math.max(0,Math.round((state?state.remaining:0)*60)),h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
  count.textContent=h?h+":"+two(m)+":"+two(s):two(m)+":"+two(s);
  count.setAttribute("aria-label",(state?.ongoing?"تنتهي بعد ":"تبدأ بعد ")+(h?h+" ساعة و":"")+m+" دقيقة");
  if(bar){const pct=state?.ongoing?state.elapsed/state.duration*100:100-(state?state.remaining:0)/120*100;bar.style.width=Math.max(0,Math.min(100,pct)).toFixed(1)+"%"}
}

/* ===== الربط مع التطبيق ===== */
const originalRender=window.render;
window.render=function(){
  const result=originalRender.apply(this,arguments);
  try{
    if(admin===null||(typeof currentUser!=="undefined"&&currentUser&&checkingFor!==currentUser.id))checkAdmin();
    if(window.__rdForce===true&&!document.documentElement.classList.contains("rd"))apply();
    else if(document.documentElement.classList.contains("rd"))draw();
  }catch(error){
    console.error("الواجهة الجديدة توقفت، ورجعنا للواجهة القديمة.",error);
    document.documentElement.classList.remove("rd");
  }
  return result;
};
window.MawaeidiRedesign={apply,draw,go,applyTheme,openThemeSheet,setTheme:saveTheme,state:()=>({admin,screen,theme:themePrefs()})};
})();
