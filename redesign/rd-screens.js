/* مواعيدي — الواجهة الجديدة، المرحلة 3: الحساب والأدوات، الطلاب وملف الطالب، الساعة العالمية،
   النوافذ (التنبيهات والسجل والمحذوفات والنسخ)، شاشة البداية والدخول، والتثبيت.
   طبقة عرض فقط: كل زرار بينادي نفس دوال التطبيق القديمة، فمفيش أي تغيير في البيانات أو الحفظ. */
(function(){
"use strict";
const DEVICE_KEY="mawaeidi.rd.device",SPLASH_KEY="mawaeidi.rd.splash",THEME_KEY="mawaeidi.theme";
const IMG=new URL("./redesign/img/",document.baseURI).href;
const html=document.documentElement;
const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const isRd=()=>html.classList.contains("rd");
const call=(name,...args)=>{try{const fn=window[name];if(typeof fn==="function")return fn(...args)}catch(error){console.error(error)}};
const feel=n=>{if(window.MawaeidiFeel)window.MawaeidiFeel.play(n)};
const KUFI=`<svg class="rd-kufi" viewBox="94 311 892 137" role="img" aria-label="هذا الوقت سيمضي"><path d="M 961.76 381.48 L 949.07 381.48 L 949.07 368.79 L 961.76 368.79 Z M 961.76 414.71 L 949.07 414.71 L 949.07 402.02 L 961.76 402.02 Z M 949.07 348.25 L 928.53 348.25 L 928.53 414.71 L 915.83 414.71 L 915.83 348.25 L 862.07 348.25 L 862.07 381.48 L 828.83 381.48 L 828.83 402.02 L 882.60 402.02 L 882.60 368.79 L 895.30 368.79 L 895.30 414.71 L 828.83 414.71 L 828.83 435.25 L 982.30 435.25 L 982.30 348.25 Z M 949.07 348.25" /><path d="M 961.76 315.01 L 828.83 315.01 L 828.83 335.55 L 982.30 335.55 L 982.30 315.01 Z M 961.76 315.01" /><path d="M 795.60 335.55 L 795.60 414.71 L 762.36 414.71 L 762.36 435.25 L 816.14 435.25 L 816.14 315.01 L 795.60 315.01 Z M 795.60 335.55" /><path d="M 729.13 381.48 L 716.44 381.48 L 716.44 368.79 L 729.13 368.79 Z M 762.36 315.01 L 496.49 315.01 L 496.49 335.55 L 762.36 335.55 L 762.36 381.48 L 749.67 381.48 L 749.67 348.25 L 695.89 348.25 L 695.89 402.02 L 729.13 402.02 L 729.13 414.71 L 695.89 414.71 L 695.89 435.25 L 749.67 435.25 L 749.67 402.02 L 782.90 402.02 L 782.90 315.01 Z M 762.36 315.01" /><path d="M 662.66 381.48 L 649.97 381.48 L 649.97 368.79 L 662.66 368.79 Z M 649.97 348.25 L 629.43 348.25 L 629.43 402.02 L 662.66 402.02 L 662.66 414.71 L 583.50 414.71 L 583.50 348.25 L 562.96 348.25 L 562.96 414.71 L 517.03 414.71 L 517.03 348.25 L 496.49 348.25 L 496.49 435.25 L 683.20 435.25 L 683.20 348.25 Z M 649.97 348.25" /><path d="M 396.85 414.71 L 396.79 414.71 L 396.79 435.25 L 396.85 435.25 Z M 396.85 414.71" /><path d="M 330.32 348.25 L 317.63 348.25 L 317.63 335.55 L 330.32 335.55 Z M 263.85 348.25 L 263.85 381.48 L 184.69 381.48 L 184.69 368.79 L 251.16 368.79 L 251.16 335.55 L 263.85 335.55 Z M 463.26 335.55 L 463.26 381.48 L 450.56 381.48 L 450.56 315.01 L 430.02 315.01 L 430.02 381.48 L 417.33 381.48 L 417.33 315.01 L 396.79 315.01 L 396.79 348.25 L 384.10 348.25 L 384.10 315.01 L 363.56 315.01 L 363.56 381.48 L 350.86 381.48 L 350.86 315.01 L 297.09 315.01 L 297.09 381.48 L 284.39 381.48 L 284.39 315.01 L 230.62 315.01 L 230.62 348.25 L 184.69 348.25 L 184.69 315.01 L 164.15 315.01 L 164.15 381.48 L 151.46 381.48 L 151.46 315.01 L 97.69 315.01 L 97.69 435.25 L 351.05 435.25 L 351.05 414.71 L 118.23 414.71 L 118.23 335.55 L 130.92 335.55 L 130.92 402.02 L 317.63 402.02 L 317.63 368.79 L 330.32 368.79 L 330.32 402.02 L 384.10 402.02 L 384.10 368.79 L 396.79 368.79 L 396.79 402.02 L 483.80 402.02 L 483.80 315.01 L 463.26 315.01 Z M 463.26 335.55" /><path d="M 849.37 348.25 L 828.83 348.25 L 828.83 368.79 L 849.37 368.79 Z M 849.37 348.25" /><path d="M 616.73 348.25 L 596.19 348.25 L 596.19 368.79 L 616.73 368.79 Z M 616.73 348.25" /><path d="M 596.19 402.02 L 616.73 402.02 L 616.73 381.48 L 596.19 381.48 Z M 596.19 402.02" /><path d="M 217.92 315.01 L 197.39 315.01 L 197.39 335.55 L 217.92 335.55 Z M 217.92 315.01" /><path d="M 463.26 435.25 L 483.80 435.25 L 483.80 414.71 L 463.26 414.71 Z M 463.26 435.25" /><path d="M 430.02 435.25 L 450.56 435.25 L 450.56 414.71 L 430.02 414.71 Z M 430.02 435.25" /><path d="M 363.56 435.25 L 384.10 435.25 L 384.10 414.71 L 363.56 414.71 Z M 363.56 435.25" /><path d="M 417.39 414.71 L 417.33 414.71 L 417.33 435.25 L 417.39 435.25 Z M 417.39 414.71" /><path d="M 417.33 414.71 L 396.85 414.71 L 396.85 435.25 L 417.33 435.25 Z M 417.33 414.71" /><path d="M 550.26 348.25 L 529.73 348.25 L 529.73 368.79 L 550.26 368.79 Z M 550.26 348.25" /><path d="M 529.73 402.02 L 550.26 402.02 L 550.26 381.48 L 529.73 381.48 Z M 529.73 402.02" /><path d="M 384.10 436.64 L 396.79 436.64 L 396.79 435.25 L 384.10 435.25 Z M 384.10 436.64" /><path d="M 384.10 393.38 L 384.10 414.71 L 396.79 414.71 L 396.79 393.38 Z M 384.10 393.38" /><path d="M 384.10 435.25 L 396.79 435.25 L 396.79 414.71 L 384.10 414.71 Z M 384.10 435.25" /><path d="M 351.05 444.42 L 363.56 444.42 L 363.56 435.25 L 351.05 435.25 Z M 351.05 444.42" /><path d="M 363.56 405.95 L 351.05 405.95 L 351.05 414.71 L 363.56 414.71 Z M 363.56 405.95" /><path d="M 351.05 435.25 L 363.56 435.25 L 363.56 414.71 L 351.05 414.71 Z M 351.05 435.25" /></svg>`;
const ICON={
  palette:'<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2z"/>',
  sparkle:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  calendarBell:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 14v3"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.6 5.7 3.6 9s-1.1 6.3-3.6 9c-2.5-2.7-3.6-5.7-3.6-9S9.5 5.7 12 3z"/>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  upload:'<path d="M12 21V9m-5 5 5-5 5 5M4 7V3h16v4"/>',
  history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  android:'<path d="M6 10v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7z"/><path d="M6 10a6 6 0 0 1 12 0M9 6 7.5 3.5M15 6l1.5-2.5M3.5 11v5M20.5 11v5"/>',
  key:'<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  shield:'<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  refresh:'<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
  out:'<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11"/>',
  chev:'<path d="m15 6-6 6 6 6"/>',back:'<path d="m9 6 6 6-6 6"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',plus:'<path d="M12 5v14M5 12h14"/>',
  eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
};
const svg=(n,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]||""}</svg>`;

/* ===== الجهاز ده بيستخدم الشكل الجديد؟ (عشان شاشة البداية والدخول قبل ما نعرف الحساب) ===== */
function deviceFlag(){try{return localStorage.getItem(DEVICE_KEY)==="1"}catch{return false}}
function setDeviceFlag(on){try{localStorage.setItem(DEVICE_KEY,on?"1":"0")}catch{}}
function themeVars(){
  const list=window.MAWAEIDI_THEMES||[];if(!list.length)return null;
  let p={};try{p=JSON.parse(localStorage.getItem(THEME_KEY)||"{}")||{}}catch{}
  const t=list.find(x=>x.id===p.id)||list.find(x=>x.id==="slate")||list[0];
  const dark=p.mode==="dark"||(p.mode==="auto"&&window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches);
  return dark?t.D:t.L;
}
function setPre(on){if(html.classList.contains("rd-pre")!==on)html.classList.toggle("rd-pre",on)}
function applyPre(){
  const on=deviceFlag();setPre(on);if(!on)return;
  if(document.getElementById("rdPreVars"))return;
  const vars=themeVars();if(!vars)return;
  let el=document.getElementById("rdPreVars");if(!el){el=document.createElement("style");el.id="rdPreVars";document.head.append(el)}
  el.textContent="html.rd-pre{"+Object.entries(vars).map(([k,v])=>"--rd-"+k+":"+v).join(";")+"}";
  if(!document.getElementById("rdFonts")){const link=document.createElement("link");link.id="rdFonts";link.rel="stylesheet";link.href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Reem+Kufi:wght@500;600;700&display=swap";document.head.append(link)}
}

/* ===== شاشة البداية: الجملة الكوفي بتنكشف، وبعدها اسم التطبيق ===== */
function splash(){
  if(!deviceFlag())return;
  let seen=false;try{seen=sessionStorage.getItem(SPLASH_KEY)==="1";sessionStorage.setItem(SPLASH_KEY,"1")}catch{}
  if(seen)return;
  const el=document.createElement("div");el.id="rdSplash";el.className="rd-splash";el.setAttribute("role","presentation");
  el.innerHTML=`<img class="rd-splash-bg" src="${IMG}splash-mobile.webp" alt="" aria-hidden="true"><picture hidden></picture><div class="rd-splash-tint" aria-hidden="true"></div>
    <div class="rd-splash-mark">${KUFI}<div class="rd-splash-name rd-up">مواعيدي</div><div class="rd-splash-motto rd-up2">الوقت أمانة</div><div class="rd-splash-note rd-up2">مواعيد حصصك وحضور طلابك</div><div class="rd-splash-bar" aria-hidden="true"><i></i></div></div>`;
  if(window.matchMedia&&matchMedia("(min-width: 900px)").matches)el.querySelector(".rd-splash-bg").src=IMG+"splash-desktop.webp";
  document.body.append(el);
  let gone=false;const close=()=>{if(gone)return;gone=true;el.classList.add("is-out");setTimeout(()=>el.remove(),450)};
  el.addEventListener("click",close);
  const reduced=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(close,reduced?900:3300);
}

/* ===== شاشة الدخول ===== */
function login(){
  const card=document.querySelector("#authGate .auth-card");if(!card||card.dataset.rd)return;card.dataset.rd="1";
  const lockup=card.querySelector(".auth-brand-lockup");
  if(lockup)lockup.insertAdjacentHTML("beforeend",'<div class="rd-auth-motto">الوقت أمانة</div>');
  const pw=document.getElementById("authPassword");
  if(pw&&!document.getElementById("rdPwToggle")){
    const b=document.createElement("button");b.type="button";b.id="rdPwToggle";b.className="rd-pw-toggle";b.textContent="إظهار";b.setAttribute("aria-label","إظهار كلمة المرور");
    b.onclick=()=>{const show=pw.type==="password";pw.type=show?"text":"password";b.textContent=show?"إخفاء":"إظهار";b.setAttribute("aria-label",show?"إخفاء كلمة المرور":"إظهار كلمة المرور")};
    pw.parentElement.classList.add("rd-pw-field");pw.after(b);
  }
  const msg=document.getElementById("authMessage");
  if(msg&&!document.getElementById("rdAuthNote"))msg.insertAdjacentHTML("afterend",'<p class="rd-auth-note" id="rdAuthNote">الحسابات بتتعمل من الإدارة. محتاج حساب؟ كلّم المسؤول.</p>');
  const gate=document.getElementById("authGate");
  if(gate&&!gate.querySelector(".rd-auth-bg"))gate.insertAdjacentHTML("afterbegin",`<img class="rd-auth-bg" src="${IMG}login-bg.webp" alt="" aria-hidden="true">`);
}

/* ===== الهيدر: صورتك بس، والأدوات كلها بقت في «الحساب والأدوات» ===== */
function header(){
  const trigger=document.querySelector(".app>.header .account-menu-trigger");
  if(trigger&&!trigger.dataset.rd){trigger.dataset.rd="1";trigger.addEventListener("click",()=>{if(isRd())setTimeout(()=>{feel("page");drawAccount()},0)})}
}

/* ===== الحساب والأدوات ===== */
function monthStats(){
  const out={lessons:0,hours:0};
  try{
    const now=new Date(),y=now.getFullYear(),m=now.getMonth(),days=new Date(y,m+1,0).getDate();
    let minutes=0;
    for(let d=1;d<=days;d++){
      const key=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      for(const o of datedOccurrencesForDate(key,lessons)){
        if(occurrenceIsInactive(o))continue;out.lessons++;
        if(o.lesson.type!=="learn")minutes+=Math.max(0,Number(o.lesson.duration||60)||0);
      }
    }
    out.hours=Math.round(minutes/60);
  }catch{}
  return out;
}
function activeStudents(){
  const stat=document.getElementById("studentStatCurrent"),sum=document.getElementById("studentSummary");
  const v=stat&&stat.textContent.trim();if(sum&&!sum.hidden&&v&&/^\d+$/.test(v))return v;
  try{return String(new Set(lessons.filter(l=>l&&l.type!=="learn").map(l=>String(l.name||"").trim()).filter(Boolean)).size)}catch{return "—"}
}
function row(icon,title,sub,act,extra=""){return `<button type="button" class="rd-acc-row" data-acc="${act}"><span class="rd-acc-ico">${svg(icon)}</span><span class="rd-acc-text"><b>${esc(title)}</b>${sub?`<small>${esc(sub)}</small>`:""}</span>${extra||`<span class="rd-acc-chev">${svg("chev",18)}</span>`}</button>`}
function drawAccount(){
  const view=document.getElementById("accountView");if(!view||!isRd())return;
  let host=document.getElementById("rdAccount");
  if(!host){host=document.createElement("div");host.id="rdAccount";host.className="rd-account";view.prepend(host);
    host.addEventListener("click",onAccountClick)}
  const name=(document.getElementById("accountDisplayName")||{}).textContent||"حسابي";
  const email=(document.getElementById("accountDisplayEmail")||{}).textContent||"";
  const avatarSrc=document.getElementById("accountHeroAvatar");
  const avatar=avatarSrc?avatarSrc.innerHTML:esc(name.slice(0,1));
  const sync=(document.getElementById("syncStatusText")||{}).textContent||"";
  const notif=(document.getElementById("notificationMenuStatus")||{}).textContent||"";
  const st=monthStats();
  let base="";try{const z=savedWorldClockBase();base=(timeZoneEntry(z)||{}).label||z}catch{}
  const install=document.getElementById("installAction");const canInstall=install&&!install.hidden;
  const adminLink=document.getElementById("adminUsageLink");const isAdmin=!!adminLink&&!adminLink.hidden&&!adminLink.closest("[hidden]");
  const android=document.getElementById("mawaeidiDownloadLink"),androidVer=(document.getElementById("mawaeidiDownloadVersion")||{}).textContent||"";
  host.innerHTML=`
  <header class="rd-head rd-rise rd-acc-head"><button type="button" class="rd-pillbtn rd-acc-back" data-acc="back" aria-label="رجوع لليوم"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button><h1>الحساب والأدوات</h1></header>
  <section class="rd-acc-me rd-rise rd-d1"><span class="rd-acc-avatar">${avatar}</span><div><b>${esc(name)}</b><small>${esc(email)}</small>${sync?`<small class="rd-acc-sync"><i></i>${esc(sync)}</small>`:""}</div></section>
  <section class="rd-acc-stats rd-rise rd-d1"><div><span>حصص الشهر</span><b>${st.lessons}</b></div><div><span>ساعات تدريس</span><b>${st.hours}</b></div><div><span>طلاب حاليين</span><b>${esc(activeStudents())}</b></div></section>
  <section class="rd-acc-group rd-rise rd-d2"><h2>الإعدادات</h2><div class="rd-acc-list">
    ${row("palette","المظهر والأصوات","لون التطبيق، فاتح أو داكن، والأصوات","theme")}
    ${row("bell","تنبيهات الحصص",notif?`على الجهاز ده · ${notif}`:"على الجهاز ده","notify")}
    ${row("calendarBell","مركز التنبيهات","التنبيهات الجاية وجاهزية الجهاز","reminders")}
    ${row("globe","التوقيت الأساسي",base,"world")}
    ${row("sparkle","الشكل الجديد","بيظهر لحسابات الإدارة بس لحد ما نخلّص التجربة","toggle",`<span class="rd-switch" role="switch" aria-checked="true" aria-label="الشكل الجديد"><i></i></span>`)}
  </div></section>
  <section class="rd-acc-group rd-rise rd-d3"><h2>بياناتك</h2><div class="rd-acc-list">
    ${row("lock","نسخة احتياطية مشفّرة","الموصى بيها: كل البيانات والصور بكلمة سر","backup-enc")}
    ${row("download","نسخة احتياطية كاملة","ملف ZIP من غير تشفير","backup")}
    ${row("upload","استرجاع نسخة","من ملف على جهازك، من غير ما يمسح الموجود","restore")}
    ${row("history","سجل التعديلات","آخر التغييرات على حصصك","history")}
    ${row("trash","سلة المحذوفات","الطلاب والحصص والمدن، لمدة 30 يوم","trash")}
    ${row("refresh","تحديث المواعيد","هات آخر نسخة من السحابة","refresh")}
  </div></section>
  <section class="rd-acc-group rd-rise rd-d4"><h2>الحساب</h2><div class="rd-acc-list">
    ${row("user","الاسم والصورة","اللي بيظهروا في حسابك","profile")}
    ${row("key","تغيير كلمة المرور","","password")}
    ${row("mail","البريد الإلكتروني",email,"email")}
    ${canInstall?row("phone","تثبيت مواعيدي على الموبايل","أيقونة على الشاشة، ويفتح كتطبيق","install"):""}
    ${android?row("android","تطبيق Android",androidVer||"الإصدارات المتاحة","android"):""}
    ${isAdmin?row("shield","لوحة الإدارة","للمدير بس","admin",`<span class="rd-acc-open">فتح</span>`):""}
    ${row("out","تسجيل الخروج","","logout")}
  </div></section>
  <h2 class="rd-acc-cards-title" id="rdAccCards">الملف الشخصي والأمان</h2>`;
}
function focusCard(selector){if(window.MawaeidiRdViews&&window.MawaeidiRdViews.cardSheet)return window.MawaeidiRdViews.cardSheet(selector);const el=document.querySelector(selector);if(!el)return;el.scrollIntoView({behavior:"smooth",block:"center"});setTimeout(()=>el.focus({preventScroll:true}),350)}
function onAccountClick(e){
  const b=e.target.closest("[data-acc]");if(!b)return;
  if(b.dataset.acc==="back"){if(window.MawaeidiRedesign)MawaeidiRedesign.go("today");else setSection("schedule");return}
  const a=b.dataset.acc;
  if(a==="theme")return window.MawaeidiRedesign&&window.MawaeidiRedesign.openThemeSheet();
  if(a==="notify")return call("openNotificationSettings");
  if(a==="reminders")return call("openReminderCenter");
  if(a==="world")return window.MawaeidiRedesign&&window.MawaeidiRedesign.go("world");
  if(a==="toggle")return call("rdToggleDesign");
  if(a==="backup-enc")return call("exportBackup",true);
  if(a==="backup")return call("exportBackup");
  if(a==="restore")return call("chooseBackupFile");
  if(a==="history")return call("openHistory");
  if(a==="trash")return call("openUnifiedTrash");
  if(a==="refresh"){call("refreshFromCloud");return}
  if(a==="profile")return focusCard("#accountNameInput");
  if(a==="password")return focusCard("#accountNewPassword");
  if(a==="email")return focusCard("#accountEmailInput");
  if(a==="install")return call("installApp");
  if(a==="android"){const l=document.getElementById("mawaeidiDownloadLink");if(l)window.open(l.href,"_blank","noopener");return}
  if(a==="admin"){location.href="./admin.html";return}
  if(a==="logout")return call("logout");
}

/* ===== الطلاب: عنوان وعدد، وبحث، وأيقونة إضافة ===== */
function students(){
  const view=document.getElementById("studentsView");if(!view)return;
  const head=view.querySelector(".registry-head");
  if(head&&!head.dataset.rd){head.dataset.rd="1";
    const add=document.getElementById("addStudent");if(add){add.classList.add("rd-add-student");add.setAttribute("aria-label","إضافة طالب");add.title="إضافة طالب"}
  }
  const search=document.getElementById("search");
  if(search&&!search.dataset.rd){search.dataset.rd="1";search.placeholder="ابحث باسم الطالب أو الدولة…";search.parentElement.classList.add("rd-search")}
  const p=head&&head.querySelector("p");
  if(p&&!p.dataset.rd){p.dataset.rd="1";[...p.childNodes].forEach(n=>{if(n.nodeType===3)n.textContent=""})}
}

/* ===== ملف الطالب: شريط فيه الساعة عنده ومستواه وحصصه ===== */
function zoneForCountry(code){
  if(!code)return "";
  try{const e=timeZoneCatalog().find(x=>x.code===code);return e?e.zone:""}catch{return ""}
}
function profile(){
  const dlg=document.getElementById("studentProfile");if(!dlg||dlg.dataset.rdObs)return;dlg.dataset.rdObs="1";
  new MutationObserver(()=>{if(dlg.open&&isRd())decorateProfile(dlg)}).observe(dlg,{attributes:true,attributeFilter:["open"],childList:true,subtree:true});
}
function decorateProfile(dlg){
  const body=document.getElementById("profileContent");if(!body||body.querySelector(".rd-pstats"))return;
  const name=(document.getElementById("profileTitle")||{}).textContent||"";
  const country=body.querySelector(".profile-country span[title],.profile-country span");const code=country?(country.getAttribute("title")||country.textContent||"").trim().slice(0,2).toUpperCase():"";
  const zone=zoneForCountry(code);
  let local="—";if(zone){try{local=formattedTimeInZone(new Date(),zone)}catch{}}
  let weekly=0;try{const n=name.trim();weekly=lessons.filter(l=>l&&String(l.name||"").trim()===n).reduce((s,l)=>s+((l.schedules||[]).length||0),0)}catch{}
  const level=[...body.querySelectorAll(".detail-item")].find(d=>(d.querySelector("span")||{}).textContent==="المستوى الحالي");
  const levelText=level?(level.querySelector("strong")||{}).textContent:"";
  body.insertAdjacentHTML("afterbegin",`<div class="rd-pstats"><div><b>${esc(local)}</b><span>الساعة عنده</span></div><div><b>${esc(levelText&&levelText!=="—"?levelText:"—")}</b><span>المستوى</span></div><div><b>${weekly}</b><span>حصص أسبوعيًا</span></div></div>`);
}

/* ===== الساعة العالمية: أرقام عربية بخط رقّاص ===== */
const AR=["٠","١","٢","٣","٤","٥","٦","٧","٨","٩"];
const arDigits=s=>String(s).replace(/\d/g,d=>AR[d]);
function world(){
  if(typeof window.worldMiniClockMarkup==="function"&&!window.worldMiniClockMarkup.rd){
    const orig=window.worldMiniClockMarkup;
    const wrapped=function(){const out=orig.apply(this,arguments);return isRd()?out.replace(/(<span class="world-mini-number"[^>]*>)(\d+)(<\/span>)/g,(m,a,n,b)=>a+arDigits(n)+b):out};
    wrapped.rd=true;window.worldMiniClockMarkup=wrapped;
  }
  if(typeof window.openWorldClock==="function"&&!window.openWorldClock.rd){
    const orig=window.openWorldClock;
    const wrapped=function(){const r=orig.apply(this,arguments);try{decorateWorld()}catch(e){console.error(e)}return r};
    wrapped.rd=true;window.openWorldClock=wrapped;
  }
}
function decorateWorld(){
  if(!isRd())return;
  document.querySelectorAll("#worldAnalogClock .world-clock-number").forEach(n=>{n.textContent=arDigits(n.textContent)});
  const hero=document.querySelector(".world-clock-hero");
  if(hero&&!hero.querySelector(".rd-world-bg"))hero.insertAdjacentHTML("afterbegin",`<img class="rd-world-bg" src="${IMG}world-hero.webp" alt="" aria-hidden="true">`);
}

/* ===== النوافذ: صورة لما السلة أو السجل يبقوا فاضيين ===== */
function dialogs(){
  const body=document.getElementById("toolBody");if(!body||body.dataset.rdObs)return;body.dataset.rdObs="1";
  new MutationObserver(()=>{
    if(!isRd())return;
    const title=(document.getElementById("toolTitle")||{}).textContent||"";
    const backdrop=document.getElementById("toolBackdrop");
    if(backdrop)backdrop.dataset.rdTool=/المحذوفات/.test(title)?"trash":/السجل|سجل/.test(title)?"history":/تنبيه|التنبيهات/.test(title)?"notify":/نسخة|النسخ|استعادة/.test(title)?"backup":/تثبيت/.test(title)?"install":"";
    body.querySelectorAll(".empty,.empty-state,.trash-empty,.history-empty").forEach(e=>{
      if(e.querySelector(".rd-empty-art"))return;
      const img=backdrop&&backdrop.dataset.rdTool==="trash"?"trash-empty":backdrop&&backdrop.dataset.rdTool==="history"?"hist-edit":"state-success";
      e.insertAdjacentHTML("afterbegin",`<i class="rd-empty-art" style="--m:url(${IMG}${img}.webp)" aria-hidden="true"></i>`);
    });
  }).observe(body,{childList:true,subtree:true});
}

/* ===== التشغيل ===== */
function syncFlag(){
  if(isRd())setDeviceFlag(true);
  else if(window.MawaeidiRedesign){const s=window.MawaeidiRedesign.state();if(s.admin===false){setDeviceFlag(false);setPre(false)}}
}
function tick(){
  syncFlag();
  if(isRd()){setPre(false);header();students();profile();dialogs();
    if(typeof currentSection!=="undefined"&&currentSection==="account"){drawAccount();document.querySelectorAll("#rdNav button[data-go]").forEach(b=>{b.classList.remove("is-on");b.removeAttribute("aria-current")});html.dataset.rdScreen="account"}
    else{const h=document.getElementById("rdAccount");if(h)h.remove()}}
  else applyPre();
}
const toggleOrig=window.rdToggleDesign;
if(typeof toggleOrig==="function")window.rdToggleDesign=function(){const was=isRd();const r=toggleOrig.apply(this,arguments);setDeviceFlag(!was);if(was){const h=document.getElementById("rdAccount");if(h)h.remove();applyPre()}else tick();return r};
applyPre();login();splash();world();
const renderOrig=window.render;
if(typeof renderOrig==="function")window.render=function(){const r=renderOrig.apply(this,arguments);try{tick()}catch(e){console.error("المرحلة 3 من الشكل الجديد توقفت.",e)}return r};
if(typeof window.setSection==="function"){const s=window.setSection;window.setSection=function(){const r=s.apply(this,arguments);try{tick()}catch(e){console.error(e)}return r}}
let wasRd=isRd();const obs=new MutationObserver(()=>{const now=isRd();if(now!==wasRd){wasRd=now;tick()}});obs.observe(html,{attributes:true,attributeFilter:["class"]});
window.MawaeidiRedesignScreens={drawAccount,tick};
})();
