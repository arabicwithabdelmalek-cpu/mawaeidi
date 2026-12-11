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
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',chevR:'<path d="m9 6 6 6-6 6"/>',chevL:'<path d="m15 6-6 6 6 6"/>'
};
const svg=(name,size=22,sw=2)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
const two=n=>String(n).padStart(2,"0");
const SHORT={"الاثنين":"اثنين","الثلاثاء":"ثلاثاء","الأربعاء":"أربعاء","الخميس":"خميس","الجمعة":"جمعة","السبت":"سبت","الأحد":"أحد"};

const IMG=new URL("./redesign/img/",document.baseURI).href;
function typeKey(o){const l=o.lesson;if(l.type==="learn")return"self";if(l.lessonSource==="center")return"center";if(l.studentType==="group")return"group";return"individual"}
const TYPE_LABEL={individual:"فردي",group:"مجموعة",center:"جهة / معهد",self:"أدرس أنا"};
function typeIcon(o,size=34){const k=typeKey(o);return `<span class="rd-ticon is-${k}" aria-hidden="true" style="--s:${size}px"><i style="--m:url(${IMG}icon-${k}.webp)"></i></span>`}
function periodOf(min){const h=min/60;return h>=4&&h<10?"dawn":h>=10&&h<16?"noon":h>=16&&h<19?"sunset":"night"}
function countWord(c){return c===1?"حصة":c===2?"حصتين":c<=10?"حصص":"حصة"}
let monthOffset=0,monthPick="",monthView="grid",weekDay="",weekMode="compact",weekKind="all";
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
  if(on){mount();draw()}else restoreEventHome();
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
  host.innerHTML='<div id="rdToday" class="rd-screen"></div><div id="rdWeek" class="rd-screen" hidden></div><div id="rdMonth" class="rd-screen" hidden></div>';
  workspace.prepend(host);
  const nav=document.createElement("nav");
  nav.id="rdNav";nav.className="rd-nav";nav.setAttribute("aria-label","التنقل الرئيسي");
  nav.innerHTML=`
    <button type="button" data-go="today">${svg("today")}<span>اليوم</span></button>
    <button type="button" data-go="week">${svg("week")}<span>الجدول</span></button>
    <button type="button" class="rd-fab" data-go="add" aria-label="إضافة">${svg("plus",24,2.4)}<span class="rd-fab-label">إضافة</span></button>
    <button type="button" data-go="attendance">${svg("att")}<span>الحضور</span><b class="rd-badge" hidden></b></button>
    <button type="button" data-go="students">${svg("students")}<span>الطلاب</span></button>
    <button type="button" data-go="world" class="rd-nav-world">${svg("world")}<span>الساعة العالمية</span></button>
    <button type="button" data-go="account" class="rd-nav-world">${svg("user")}<span>الحساب والأدوات</span></button>`;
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
  mounted=true;hookDrawer();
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
    screen="month";if(currentSection!=="schedule")setSection("schedule");if(currentView!=="today"){const tab=document.querySelector('.tab[aria-controls="todayView"]');if(tab)setView("today",tab)}draw();window.scrollTo({top:0});return;
  }
  const map={attendance:"attendance",students:"students",world:"world",account:"account"};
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


/* ===== المواعيد اللي لمرة واحدة (مؤتمر، اجتماع…) — نفس كروت التطبيق ===== */
let evHomeSpot=null;
function eventsFor(date){try{return (typeof eventsWorkspace!=="undefined"&&eventsWorkspace)?eventsWorkspace.forDate(date)||[]:[]}catch{return []}}
function appendEvents(container,date,title){
  const list=eventsFor(date);if(!list.length||!container)return;
  const sec=document.createElement("section");sec.className="rd-section rd-events rd-rise rd-d5";sec.setAttribute("aria-label",title);
  sec.innerHTML=`<div class="rd-section-head"><h2>${esc(title)}</h2><span>${list.length===1?"موعد واحد":list.length===2?"موعدين":list.length+" مواعيد"}</span></div><div class="rd-evlist"></div>`;
  const box=sec.querySelector(".rd-evlist");list.forEach(e=>box.appendChild(eventsWorkspace.card(e)));
  container.appendChild(sec);
}
function placeEventHome(root){
  const home=document.getElementById("eventHome");if(!home||!root)return;
  if(!evHomeSpot&&home.parentNode&&!home.closest("#rdSchedule"))evHomeSpot={parent:home.parentNode,next:home.nextSibling};
  const head=root.querySelector(".rd-strip");if(head)head.after(home);
}
function restoreEventHome(){
  const home=document.getElementById("eventHome");
  if(home&&evHomeSpot&&home.closest("#rdSchedule")){evHomeSpot.parent.insertBefore(home,evHomeSpot.next&&evHomeSpot.next.parentNode===evHomeSpot.parent?evHomeSpot.next:null)}
}

function accountInitial(){try{const n=(typeof currentUser!=="undefined"&&currentUser&&(currentUser.user_metadata?.full_name||currentUser.user_metadata?.name||currentUser.email))||"";const t=(document.querySelector(".account-menu-trigger")?.textContent||"").trim();return (t||n).trim().charAt(0)||"م"}catch{return "م"}}
/* ===== شاشة اليوم ===== */
function drawToday(){
  const root=document.getElementById("rdToday");if(!root)return;
  const n=nowParts(),date=pickedDay||n.date,isToday=date===n.date;
  const items=dayItems(date),model=dailyOverviewModel(items,isToday?n.min:-1);
  const weekStart=addDaysToDateKey(n.date,-days.indexOf(dayNameForDateKey(n.date)));
  const strip=days.map((day,i)=>{
    const key=addDaysToDateKey(weekStart,i),cnt=dayItems(key).filter(o=>!occurrenceIsInactive(o)).length;
    return `<button type="button" role="tab" class="rd-day${key===date?" is-on":""}${cnt?" is-busy":""}${key===n.date?" is-today":""}${key<n.date?" is-pastday":""}" aria-selected="${key===date}" aria-label="${esc(day)} ${Number(key.slice(8))}، ${cnt?cnt+" "+countWord(cnt):"مفيش حصص"}" data-day="${key}"><span>${SHORT[day]||day}</span><b>${Number(key.slice(8))}</b><i aria-hidden="true">${cnt||"–"}</i></button>`;
  }).join("");
  const teachMin=model.teachMinutes,learnMin=model.learnMinutes;
  let html=`
    <header class="rd-head rd-rise">
      <div><span class="rd-sub">${esc(dayNameForDateKey(date))} ${esc(dateLabel(date))}${isToday?` · <b id="rdClock">${esc(fmt(n.time))}</b>`:""}</span>
      <h1>${isToday?greeting(n.min):esc(dayNameForDateKey(date))}</h1></div>
      <button type="button" class="rd-avatar-btn" data-act="account" aria-label="حسابي">${esc(accountInitial())}</button>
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
  if(isToday)placeEventHome(root);
  appendEvents(root,date,isToday?"مواعيد النهارده":"مواعيد اليوم ده");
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
      <picture class="rd-hero-tex" aria-hidden="true"><source media="(max-width: 700px)" srcset="${IMG}time-${periodOf(n.min)}-m.webp"><img src="${IMG}time-${periodOf(n.min)}.webp" alt="" decoding="async"></picture>
      <span class="rd-pill"><i class="rd-ping"></i>${model.total?"خلصت حصص النهارده":"لا حصص اليوم"}</span>
      <strong class="rd-hero-name">${model.total?"يومك خلص":"يوم راحة"}</strong>
      ${upcoming?`<span class="rd-hero-meta">أقرب حصة: ${esc(upcoming.item.lesson.name||"بدون اسم")} · ${esc(dayNameForDateKey(upcoming.date))} ${esc(fmt(upcoming.item.time))}</span>`:""}
      <div class="rd-hero-actions"><button type="button" class="rd-gold" data-act="add-today">${svg("plus",18,2.4)}إضافة حصة</button><button type="button" class="rd-ghost" data-act="week">عرض الجدول</button></div>
    </section>`;
  }
  const state=nextLessonCardState(model.next,n.min),info=typeof studentTimeInfo==="function"?studentTimeInfo(next):null;
  const end=minToKey(mins(next.time)+duration(next));
  const per=periodOf(n.min);
  return `<section class="rd-hero rd-rise rd-d2${state?.ongoing?" is-live":""}" aria-label="${state?.ongoing?"الحصة الجارية":"الحصة القادمة"}" data-id="${esc(next.lesson.id)}">
    <picture class="rd-hero-tex" aria-hidden="true"><source media="(max-width: 700px)" srcset="${IMG}time-${per}-m.webp"><img src="${IMG}time-${per}.webp" alt="" decoding="async"></picture>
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
      <span class="rd-time">${esc(fmt(o.time))}</span>${typeIcon(o)}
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
    if(act==="account"){go("account");return}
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

/* ===== شاشة الجدول (الأسبوع): شريط الأيام + يوم واحد ===== */
function viewSeg(on){return `<div class="rd-seg rd-viewseg" role="tablist" aria-label="طريقة العرض">${[["today","اليوم"],["week","الأسبوع"],["month","الشهر"]].map(([k,l])=>`<button type="button" role="tab" aria-selected="${k===on}" class="${k===on?"is-on":""}" data-act="${k===on?"":"view-"+k}">${l}</button>`).join("")}</div>`}
function weekCard(o,n,isNext){
  const st=statusOf(o,o.date===n.date?n.min:-1),learn=o.lesson.type==="learn",past=o.date<n.date||(st&&st.key!=="live"&&st.key!=="next");
  const end=minToKey(mins(o.time)+duration(o)),info=typeof studentTimeInfo==="function"?studentTimeInfo(o):null;
  const chip=st?`<span class="rd-chip is-${st.key}">${st.text}</span>`:isNext?`<span class="rd-chip is-next">القادمة</span>`:"";
  return `<div class="rd-wcard${learn?" is-learn":""}${isNext?" is-next":""}${past&&!isNext?" is-past":""}" role="button" tabindex="0" data-act="status" data-key="${esc(occKey(o))}" aria-label="${esc((o.lesson.name||"بدون اسم")+" "+fmt(o.time))}">
    <div class="rd-wcard-top"><b dir="rtl">${esc(fmt(o.time))}–${esc(fmt(end))}</b><span class="rd-tag">${learn?"أدرس":"أدرّس"}</span></div>
    <div class="rd-wcard-mid">${typeIcon(o,30)}<div><strong>${esc(o.lesson.name||"بدون اسم")}</strong><small>${esc(durText(duration(o)))}${o.lesson.platform?" · "+esc(o.lesson.platform):""}${info?" · عنده "+esc(info.time):""}</small></div></div>
    <div class="rd-wcard-bot"><span>${esc(TYPE_LABEL[typeKey(o)])}${o.lesson.lessonSource==="center"&&o.lesson.centerName?" · "+esc(o.lesson.centerName):""}</span>${chip}</div>
  </div>`;
}
function drawWeek(){
  const root=document.getElementById("rdWeek");if(!root)return;
  const n=nowParts(),anchor=selectedWeekAnchor();
  const weekDays=days.map(day=>{const date=weekDateForDay(day,anchor);return {day,date,items:dayItems(date)}});
  if(!weekDays.some(d=>d.date===weekDay))weekDay=(weekDays.find(d=>d.date===n.date)||weekDays[0]).date;
  const kindOk=o=>weekKind==="all"||o.lesson.type===weekKind;
  const first=weekDays[0].date,last=weekDays[6].date;
  const strip=weekDays.map(d=>{const c=d.items.filter(o=>!occurrenceIsInactive(o)&&kindOk(o)).length;
    return `<button type="button" role="tab" class="rd-day${d.date===weekDay?" is-on":""}${c?" is-busy":""}${d.date===n.date?" is-today":""}${d.date<n.date?" is-pastday":""}" aria-selected="${d.date===weekDay}" aria-label="${esc(d.day)} ${Number(d.date.slice(8))}، ${c?c+" "+countWord(c):"مفيش حصص"}" data-wday="${d.date}"><span>${SHORT[d.day]||d.day}</span><b>${Number(d.date.slice(8))}</b><i aria-hidden="true">${c||"–"}</i></button>`}).join("");
  const sel=weekDays.find(d=>d.date===weekDay),items=sel.items.filter(kindOk),isToday=sel.date===n.date;
  const nextKey=isToday?(()=>{const x=items.find(o=>!occurrenceIsInactive(o)&&mins(o.time)+duration(o)>n.min);return x?occKey(x):""})():"";
  const mm=items.filter(o=>!occurrenceIsInactive(o)).reduce((s,o)=>s+duration(o),0);
  let body="";
  if(!items.length)body=`<div class="rd-empty-state"><i style="--m:url(${IMG}empty-rest-day.webp)" aria-hidden="true"></i><b>يوم راحة</b><span>مفيش حصص في اليوم ده</span><button type="button" class="rd-ghost-dark" data-act="add-date" data-date="${sel.date}">${svg("plus",16,2.4)}إضافة حصة</button></div>`;
  else if(weekMode==="full"){
    const H0=Math.min(8,...items.map(o=>Math.floor(mins(o.time)/60))),H1=Math.max(23,...items.map(o=>Math.ceil((mins(o.time)+duration(o))/60))),PX=64;
    const axis=Array.from({length:H1-H0},(_,k)=>`<span style="top:${k*PX}px">${esc(fmt(two(H0+k)+":00"))}</span>`).join("");
    const blocks=items.map(o=>`<div class="rd-wblock" style="top:${(mins(o.time)/60-H0)*PX+3}px;height:${Math.max(duration(o)/60*PX-6,50)}px">${weekCard(o,n,occKey(o)===nextKey)}</div>`).join("");
    const now=isToday&&n.min/60>=H0&&n.min/60<=H1?`<div class="rd-wnow" style="top:${(n.min/60-H0)*PX}px"><i></i></div>`:"";
    body=`<div class="rd-wfull" style="height:${(H1-H0)*PX}px"><div class="rd-waxis">${axis}</div><div class="rd-wlane">${blocks}${now}</div></div>`;
  }else{
    let nowPlaced=!isToday;
    items.forEach((o,k)=>{
      if(k){const p=items[k-1],g=Math.floor((mins(o.time)-(mins(p.time)+duration(p)))/60);if(g>=1)body+=`<div class="rd-wgap"><span>${g===1?"ساعة فاضية":g===2?"ساعتين فاضيين":g+" ساعات فاضية"}</span><button type="button" data-act="add-date" data-date="${sel.date}">+ إضافة</button></div>`}
      if(!nowPlaced&&mins(o.time)>=n.min){nowPlaced=true;body+=`<div class="rd-now" aria-label="الوقت الآن"><i></i><b>الآن ${esc(fmt(n.time))}</b><span class="rd-now-line"></span></div>`}
      body+=weekCard(o,n,occKey(o)===nextKey);
    });
  }
  const seg=(key,val,opts)=>`<div class="rd-seg rd-seg-sm" role="radiogroup">${opts.map(([k,l])=>`<button type="button" role="radio" aria-checked="${val===k}" class="${val===k?"is-on":""}" data-${key}="${k}">${l}</button>`).join("")}</div>`;
  root.innerHTML=`
    <header class="rd-head rd-rise"><div><span class="rd-sub">${esc(dateLabel(first,{day:"numeric",month:"short"}))} – ${esc(dateLabel(last,{day:"numeric",month:"short",year:"numeric"}))}</span><h1>الجدول</h1></div>
      <div class="rd-headbtns"><button type="button" class="rd-pillbtn" data-act="view-month">الشهر</button><button type="button" class="rd-iconbtn" data-act="prev" aria-label="الأسبوع اللي فات">${svg("chevR",18)}</button><button type="button" class="rd-iconbtn" data-act="next" aria-label="الأسبوع الجاي">${svg("chevL",18)}</button></div></header>
    <div class="rd-strip rd-rise rd-d1" role="tablist" aria-label="أيام الأسبوع">${strip}</div>
    <div class="rd-wfilters rd-rise rd-d2">${seg("wmode",weekMode,[["compact","الحصص فقط"],["full","اليوم كامل"]])}${seg("wkind",weekKind,[["all","الكل"],["teach","أدرّس"],["learn","أدرس"]])}</div>
    <div class="rd-section-head rd-rise rd-d2"><h2>${isToday?"النهارده، ":""}${esc(sel.day)} ${esc(dateLabel(sel.date))}</h2><span>${items.length?items.length+" "+countWord(items.length)+(mm?"، "+esc(durText(mm)):""):"راحة"}</span></div>
    <div class="rd-wbody rd-rise rd-d3">${body}</div>`;
  if(weekKind==="all")appendEvents(root,sel.date,"مواعيد لمرة واحدة");
  bindCommon(root,items);
  const base=root.onclick;
  root.onclick=event=>{
    const d=event.target.closest("[data-wday]");if(d){weekDay=d.dataset.wday;window.MawaeidiFeel&&MawaeidiFeel.play("tab");drawWeek();return}
    const m=event.target.closest("[data-wmode]");if(m){weekMode=m.dataset.wmode;drawWeek();return}
    const k=event.target.closest("[data-wkind]");if(k){weekKind=k.dataset.wkind;drawWeek();return}
    const el=event.target.closest("[data-act]");if(!el)return;
    const act=el.dataset.act;
    if(act==="prev"||act==="next"){selectedWeekOffset+=act==="next"?1:-1;weekDay="";window.MawaeidiFeel&&MawaeidiFeel.play("flip");render();return}
    if(act==="view-today"){selectedWeekOffset=0;go("today");return}
    if(act==="view-month"){go("month");return}
    if(act==="add-date"){openAddChooser(openQuickAddForToday,el.dataset.date);return}
    base(event);
  };
}

/* ===== شاشة الشهر: تقويم بالكثافة أو أسابيع ===== */
const MONTHS=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
function drawMonth(){
  const root=document.getElementById("rdMonth");if(!root)return;
  const n=nowParts(),[ty,tm]=n.date.split("-").map(Number);
  const base=new Date(Date.UTC(ty,tm-1+monthOffset,1)),Y=base.getUTCFullYear(),M=base.getUTCMonth();
  const dim=new Date(Date.UTC(Y,M+1,0)).getUTCDate(),key=d=>`${Y}-${two(M+1)}-${two(d)}`;
  const firstDay=dayNameForDateKey(key(1)),order=["السبت","الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة"],lead=order.indexOf(firstDay);
  const info={};let total=0,teach=0,cancelled=0;
  for(let d=1;d<=dim;d++){const it=dayItems(key(d)),act=it.filter(o=>!occurrenceIsInactive(o));info[d]={it,c:act.length,off:it.length-act.length};total+=act.length;teach+=act.filter(o=>o.lesson.type==="teach").reduce((s,o)=>s+duration(o),0);cancelled+=it.length-act.length}
  if(!monthPick||monthPick.slice(0,7)!==key(1).slice(0,7))monthPick=n.date.slice(0,7)===key(1).slice(0,7)?n.date:key(1);
  const max=Math.max(1,...Object.values(info).map(x=>x.c));
  let cells="";for(let i=0;i<lead;i++)cells+='<span class="rd-mcell is-blank"></span>';
  for(let d=1;d<=dim;d++){const k=key(d),x=info[d],lvl=x.c?Math.ceil(x.c/max*4):0;
    cells+=`<button type="button" class="rd-mcell lv${lvl}${k===monthPick?" is-on":""}${k===n.date?" is-today":""}${k<n.date?" is-pastday":""}" data-mday="${k}" aria-pressed="${k===monthPick}" aria-label="${d} ${MONTHS[M]}، ${x.c?x.c+" "+countWord(x.c):"مفيش حصص"}${x.off?"، "+x.off+" اتلغت":""}"><b>${d}</b>${x.off?'<i class="rd-moff"></i>':""}</button>`}
  const weeks=[];for(let w=0;w*7-lead<dim;w++){const ds=[];let tot=0,hasToday=false;for(let k=0;k<7;k++){const d=w*7+k-lead+1,ok=d>=1&&d<=dim,c=ok?info[d].c:0;tot+=c;if(ok&&key(d)===n.date)hasToday=true;ds.push({d:ok?d:"",c,k:ok?key(d):""})}
    const f=Math.max(1,w*7-lead+1),t=Math.min(dim,w*7-lead+7);weeks.push(`<div class="rd-mweek${hasToday?" is-today":""}"><div class="rd-section-head"><h2>${f}–${t} ${MONTHS[M]}</h2><span>${tot} ${countWord(tot)}</span></div><div class="rd-mbars">${ds.map(x=>`<button type="button" ${x.k?`data-mday="${x.k}" data-mgo="1"`:"disabled"} aria-label="${x.d?x.d+" "+MONTHS[M]+"، "+x.c+" "+countWord(x.c):""}"><i style="height:${x.c?8+x.c*9:3}px" class="${x.k===n.date?"is-today":x.c?"is-on":""}"></i><span>${x.d}</span></button>`).join("")}</div></div>`)}
  const pickD=Number(monthPick.slice(8)),pit=info[pickD]?info[pickD].it:[];
  const agenda=pit.length?pit.map(o=>{const st=statusOf(o,o.date===n.date?n.min:-1);return `<div class="rd-row${o.lesson.type==="learn"?" is-learn":""}${st&&st.key!=="live"?" is-past":""}" role="button" tabindex="0" data-act="status" data-key="${esc(occKey(o))}"><span class="rd-time">${esc(fmt(o.time))}</span>${typeIcon(o)}<div class="rd-row-text"><strong>${esc(o.lesson.name||"بدون اسم")}</strong><small>${esc(metaText(o))}</small></div>${st?`<span class="rd-chip is-${st.key}">${st.text}</span>`:""}</div>`}).join(""):`<div class="rd-empty-list">مفيش حصص في اليوم ده<button type="button" data-act="add-date" data-date="${monthPick}">إضافة حصة</button></div>`;
  root.innerHTML=`
    <header class="rd-head rd-rise"><div><span class="rd-sub">الجدول · الشهر</span><h1>${MONTHS[M]} ${Y}</h1></div>
      <div class="rd-headbtns"><button type="button" class="rd-pillbtn" data-act="view-week">الأسبوع</button><button type="button" class="rd-iconbtn" data-mnav="-1" aria-label="الشهر اللي فات">${svg("chevR",18)}</button><button type="button" class="rd-iconbtn" data-mnav="1" aria-label="الشهر الجاي">${svg("chevL",18)}</button></div></header>
    <div class="rd-mstats rd-rise rd-d1"><div><b>${total}</b><span>${countWord(total)} الشهر ده</span></div><div><b>${esc(durText(teach))}</b><span>تدريس</span></div><div><b class="is-warn">${cancelled}</b><span>اتلغت</span></div></div>
    <div class="rd-mtools rd-rise rd-d1"><span class="rd-mlegend" aria-hidden="true">أقل<i class="lv1"></i><i class="lv2"></i><i class="lv4"></i>أكتر</span>
      <div class="rd-seg rd-seg-sm" role="radiogroup" aria-label="شكل الشهر">${[["grid","تقويم"],["weeks","أسابيع"]].map(([k,l])=>`<button type="button" role="radio" aria-checked="${monthView===k}" class="${monthView===k?"is-on":""}" data-mview="${k}">${l}</button>`).join("")}</div></div>
    ${monthView==="grid"?`<section class="rd-mcal rd-rise rd-d2" aria-label="تقويم ${MONTHS[M]}"><div class="rd-mhead">${order.map(d=>`<span>${SHORT[d]||d}</span>`).join("")}</div><div class="rd-mgrid">${cells}</div></section>
    <section class="rd-section rd-rise rd-d3"><div class="rd-section-head"><h2>${monthPick===n.date?"النهارده، ":""}${esc(dayNameForDateKey(monthPick))} ${pickD} ${MONTHS[M]}</h2><span>${pit.length?pit.length+" "+countWord(pit.length):"راحة"}</span></div><div class="rd-list">${agenda}</div></section>`
    :`<div class="rd-mweeks rd-rise rd-d2">${weeks.join("")}</div>`}`;
  bindCommon(root,pit);
  const baseClick=root.onclick;
  root.onclick=event=>{
    const nv=event.target.closest("[data-mnav]");if(nv){monthOffset+=Number(nv.dataset.mnav);monthPick="";window.MawaeidiFeel&&MawaeidiFeel.play("flip");drawMonth();return}
    const mv=event.target.closest("[data-mview]");if(mv){monthView=mv.dataset.mview;drawMonth();return}
    const md=event.target.closest("[data-mday]");if(md){monthPick=md.dataset.mday;if(md.dataset.mgo)monthView="grid";window.MawaeidiFeel&&MawaeidiFeel.play("tab");drawMonth();return}
    const el=event.target.closest("[data-act]");if(!el)return;
    if(el.dataset.act==="view-today"){go("today");return}
    if(el.dataset.act==="view-week"){go("week");return}
    if(el.dataset.act==="add-date"){openAddChooser(openQuickAddForToday,el.dataset.date);return}
    baseClick(event);
  };
}

/* ===== نموذج الحصة: اختيار النوع بالصور ===== */
function typeFromForm(){
  const t=document.getElementById("type"),src=document.getElementById("lessonSource"),st=document.getElementById("studentType");
  if(!t)return"individual";if(t.value==="learn")return"self";if(src&&src.value==="center")return"center";if(st&&st.value==="group")return"group";return"individual";
}
function syncTypePicker(){
  const box=document.getElementById("rdTypePicker");if(!box)return;const cur=typeFromForm();
  box.querySelectorAll("[data-ltype]").forEach(b=>{const on=b.dataset.ltype===cur;b.classList.toggle("is-on",on);b.setAttribute("aria-checked",String(on))});
}
function setFormType(k){
  const set=(id,v)=>{const el=document.getElementById(id);if(el&&el.value!==v){el.value=v;el.dispatchEvent(new Event("change",{bubbles:true}))}};
  if(k==="self"){set("type","learn")}else{set("type","teach");set("lessonSource",k==="center"?"center":"private");set("studentType",k==="group"?"group":"individual")}
  if(typeof toggleFields==="function")toggleFields();
  syncTypePicker();window.MawaeidiFeel&&MawaeidiFeel.play("tab");
}
function mountTypePicker(){
  if(document.getElementById("rdTypePicker"))return;
  const sec=document.querySelector("#drawer .drawer-body .section");if(!sec)return;
  const box=document.createElement("div");box.id="rdTypePicker";box.className="rd-typepick";box.setAttribute("role","radiogroup");box.setAttribute("aria-label","نوع الحصة");
  box.innerHTML=[["individual","فردي","طالب واحد"],["group","مجموعة","كذا طالب"],["center","جهة / معهد","حصة لمركز"],["self","أدرس أنا","أنا الطالب"]].map(([k,n,d])=>`<button type="button" role="radio" data-ltype="${k}"><span class="rd-ticon is-${k}" style="--s:40px" aria-hidden="true"><i style="--m:url(${IMG}icon-${k}.webp)"></i></span><b>${n}</b><small>${d}</small></button>`).join("");
  box.addEventListener("click",e=>{const b=e.target.closest("[data-ltype]");if(b)setFormType(b.dataset.ltype)});
  const title=sec.querySelector(".section-title");(title||sec.firstChild).after(box);
  ["type","lessonSource","studentType"].forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener("change",syncTypePicker)});
}
function hookDrawer(){
  const fn=window.openDrawer;if(typeof fn!=="function"||fn.__rdPick)return;
  const w=function(...a){const r=fn.apply(this,a);if(document.documentElement.classList.contains("rd")){mountTypePicker();syncTypePicker()}return r};w.__rdPick=true;window.openDrawer=w;
}

/* ===== الرسم والتحديث كل ثانية ===== */
function draw(){
  if(!document.documentElement.classList.contains("rd"))return;
  mount();
  const onSchedule=currentSection==="schedule";
  if(onSchedule&&!["today","week","month"].includes(screen))screen="today";
  if(!onSchedule)screen=currentSection==="world"?"world":currentSection;
  document.documentElement.dataset.rdScreen=screen;
  const t=document.getElementById("rdToday"),w=document.getElementById("rdWeek"),mo=document.getElementById("rdMonth");
  if(t)t.hidden=screen!=="today";if(w)w.hidden=screen!=="week";if(mo)mo.hidden=screen!=="month";
  if(screen==="today")drawToday();
  if(screen==="week")drawWeek();
  if(screen==="month")drawMonth();
  const map={today:"today",week:"week",month:"week",attendance:"attendance",students:"students",world:"world",account:"account"};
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
