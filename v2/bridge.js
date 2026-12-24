// التطبيق بيشتغل من غير نت كمان: React من نسخة محلية بدل الـ CDN (نفس الملف ونفس البصمة)
window.__resources=Object.assign(window.__resources||{},{"https://cdn.jsdelivr.net/npm/react@18.3.1/umd/react.production.min.js":"./vendor/react.production.min.js","https://cdn.jsdelivr.net/npm/react-dom@18.3.1/umd/react-dom.production.min.js":"./vendor/react-dom.production.min.js"});
// يربط شاشات التصميم ببيانات التطبيق الحقيقية. الشاشة نفسها هي ملف التصميم كما هو.
// كل شاشة فيها سطر واحد زيادة: renderVals بيعدّي قيم التصميم على V2X عشان يبدّلها بالبيانات الحقيقية.
// الأصوات القديمة جوه كل شاشة بتتقفل هنا، والأصوات كلها بقت من ملف واحد (sfx.js)
window.__mwSfx=1;
(function(){const s=document.createElement("script");s.src="./sfx.js?v=2";(document.head||document.documentElement).appendChild(s)})();
(function(){
  let host=null;
  try{if(window.parent!==window)host=window.parent.MawaeidiV2||null}catch{}
  const asSheet=/[?&]sheet=1(&|$)/.test(location.search);
  // النافذة ليها بيانات فتح لوحدها، والصفحة اللي وراها بتفضل ببياناتها
  if(asSheet&&host?.sheetParams){const page=host;host=Object.create(page,{params:{value:()=>page.sheetParams()}})}
  window.H=host;
  const screen=(location.pathname.split("/").pop()||"").replace(/^D-/,"").replace(/\.dc\.html$/,"");
  window.V2_SCREEN=screen;
  if(document.documentElement)document.documentElement.dataset.screen=screen;
  const splash=/^(desk-)?splash$/.test(screen);
  const opening=host&&(splash||!!window.parent.document.getElementById("v2Splash"));
  if(opening)document.documentElement.classList.add("preparing");

  // الشاشة تملا الجهاز بدل المقاس الثابت بتاع اللوحة (390×844 أو 1440×900 ...)
  const css=document.createElement("style");
  css.textContent='html,body{margin:0;height:100%}'+
    '#v2root{width:100%!important;min-height:100vh!important;min-height:100dvh!important;height:auto!important;max-width:none!important}'+
    '#v2root.v2fixed{height:100vh!important;height:100dvh!important}';
  css.textContent+=`
html.preparing{background:#f5f3f5}
html.preparing body{opacity:0;pointer-events:none}
html.preparing body *{animation-play-state:paused!important}
.sidebar{
  position:sticky;top:0;align-self:flex-start;flex:0 0 232px;min-width:0;
  box-sizing:border-box;height:100vh;height:100dvh;overflow-y:auto;overscroll-behavior:contain;
  padding:24px 18px;display:flex;flex-direction:column;gap:20px;
  background:var(--card);border-inline-end:1px solid var(--line)
}
.sidebar>:not([aria-hidden]){position:relative;flex-shrink:0}
.sidebar a.sidebar-brand{
  display:flex;align-items:center;justify-content:center;gap:12px;text-align:center;
  padding:4px 0 6px;color:var(--brand);text-decoration:none;border-radius:12px;
  font:700 28px/1.3 "Reem Kufi",sans-serif
}
.sidebar-brand small{
  display:block;margin-top:3px;color:var(--learn);font:600 13px/1.4 "IBM Plex Sans Arabic",sans-serif
}
.sidebar-brand svg{color:var(--ink)}
.sidebar a.sidebar-brand:hover{background:var(--paper)}
.sidebar a.sidebar-add{
  display:flex;justify-content:center;align-items:center;gap:8px;
  height:46px;box-sizing:border-box;border-radius:12px;text-decoration:none;
  color:var(--brand);font-size:15px;font-weight:700;
  background:color-mix(in srgb,var(--gold2) 22%,var(--card));
  border:1px solid color-mix(in srgb,var(--gold) 42%,var(--card))
}
.sidebar-add svg{color:var(--learn)}
.sidebar .sidebar-tool{
  display:flex;align-items:center;gap:10px;padding:0 12px;min-height:44px;
  border-radius:12px;font-size:14.5px;text-decoration:none;color:var(--text)
}
.sidebar .sidebar-tool[aria-current]{background:var(--ink);color:var(--on-ink);font-weight:600}
.sidebar nav a:not([aria-current]),.sidebar a[href="D-admin.dc.html"]:not([aria-current]){color:var(--text)!important}
.sidebar a.sidebar-add:hover{background:color-mix(in srgb,var(--gold2) 36%,var(--card))}
.sidebar a[href="D-account.dc.html"] span{min-width:0;overflow-wrap:anywhere}
.sidebar a[href="D-account.dc.html"]>span:first-child{flex-shrink:0}
@media(max-height:720px){
  .sidebar{padding-block:16px;gap:14px}
}
@media(max-height:680px){
  .sidebar{padding-block:10px;gap:8px}
  .sidebar nav a,.sidebar a[href="D-admin.dc.html"]{min-height:38px!important}
  .sidebar>div:last-child{padding-top:6px!important}
  .sidebar a.sidebar-brand{font-size:24px;padding-block:0}
  .sidebar a.sidebar-add{height:40px}
}
@media(max-height:565px){
  .sidebar{gap:6px;padding-block:8px}
  .sidebar nav{gap:1px!important}
  .sidebar nav a,.sidebar a[href="D-admin.dc.html"]{min-height:35px!important}
}
.week-slot>div:first-child{flex-wrap:wrap;row-gap:2px!important}
.week-slot>div:first-child>span{white-space:nowrap;overflow-wrap:normal}
@media(max-width:1279px){.week-slot{padding:8px 4px!important;align-items:stretch}.week-slot>div{flex-direction:column;align-items:start!important;gap:3px!important}.week-slot>div:first-child span:last-child{font-size:11px!important;direction:ltr;line-height:1.4}.week-slot>span{display:none}.week-slot>b{font-size:13px!important;white-space:normal!important}}

@media(max-width:365px){
  .roll-row{display:grid!important;grid-template-columns:38px minmax(0,1fr);gap:6px 10px!important}
  .roll-row [role=radiogroup]{grid-column:1/-1;justify-content:space-evenly}
  .roll-row [role=radio]{flex:1;min-height:44px}
  .add-durs{grid-template-columns:repeat(2,minmax(0,1fr))!important}
  .add-times{grid-template-columns:repeat(3,minmax(0,1fr))!important}
}
@media(min-width:1024px) and (max-width:1240px){
  .student-pane{flex-direction:column!important;align-items:stretch!important}
  .student-pane aside{width:100%!important;flex:auto!important;box-sizing:border-box}
  [aria-label="قائمة الطلاب"] [role=button]{overflow-wrap:anywhere}
}
`;
  // On narrow phones the weekly row (day, time, duration, remove) cuts the day
  // and duration labels. Give the day its own line and keep the rest beside it.
  if(screen==="lesson-form"){
    css.textContent+=`
@media(max-width:379px){
  #v2root div:has(>select[aria-label="اليوم"]+.mw-time){grid-template-columns:minmax(0,1fr) minmax(0,1fr) 36px!important}
  #v2root div:has(>select[aria-label="اليوم"]+.mw-time)>select:first-child{grid-column:1/-1}
}
`;
  }
  // These mobile templates have no inner scroll area. Keep the footer in view
  // and let the root scroll, including when the on-screen keyboard opens.
  if(["month","lesson-form","student-profile","att-report","reminders","trash","backup"].includes(screen)){
    css.textContent+=`
#v2root.v2fixed{overflow-y:auto!important;scroll-padding-bottom:104px}
#v2root.v2fixed>nav,#v2root .lesson-save{position:fixed!important;z-index:5}
`;
  }
  if(screen==="backup"||screen==="install"){
    css.textContent+=`
#v2root .sheetup[role=dialog]{position:fixed!important;max-height:96vh;max-height:96dvh;overflow-y:auto;box-sizing:border-box}
#v2root .sheetup[role=dialog]>*{flex-shrink:0}
#v2root:has(.sheetup[role=dialog]){overflow-y:hidden!important}
#v2root div:has(+.sheetup[role=dialog]){position:fixed!important}
`;
  }
  document.head.appendChild(css);
  // Keyboard order follows the RTL week, including across Sunday/Monday.
  if(screen==="desktop"||screen==="home"){
    // Let the browser manage focus containment and make the backdrop inert.
    let trigger=null;
    if(typeof MutationObserver!=="undefined"){
      new MutationObserver(()=>{
        const dialog=document.querySelector("dialog.quick-dialog,dialog.river-dialog:not(.finder):not(.day-dialog)");
        if(dialog&&!dialog.matches(":modal")){
          // The template runtime may set open before the dialog joins the top layer.
          dialog.removeAttribute("open");
          trigger=document.activeElement;
          const close=()=>dialog.querySelector(".quick-close,.river-close")?.click();
          dialog.addEventListener("cancel",e=>{e.preventDefault();close()});
          dialog.addEventListener("click",e=>{
            if(e.target!==dialog)return;
            const r=dialog.getBoundingClientRect();
            if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
          });
          dialog.showModal();
          if(!window.matchMedia("(pointer:coarse)").matches)dialog.querySelector(".quick-name")?.focus();
        }else if(!dialog&&trigger){
          trigger.focus?.({preventScroll:true});trigger=null;
        }
      }).observe(document.documentElement,{subtree:true,childList:true});
    }
    document.addEventListener("keydown",e=>{
      if(e.key==="Enter"&&e.target.closest?.("dialog.quick-dialog input")&&!e.isComposing){
        e.preventDefault();document.querySelector(".quick-submit")?.click();return;
      }
      const tab=e.target.closest?.(".day-strip [role=tab]");
      if(!tab||e.altKey||e.ctrlKey||e.metaKey)return;
      const buttons=[...tab.parentElement.querySelectorAll("[role=tab]")];
      const index=buttons.indexOf(tab),n=buttons.length;
      const next={ArrowLeft:index+1,ArrowRight:index-1,Home:0,End:n-1}[e.key];
      if(next===undefined)return;
      e.preventDefault();
      const select=i=>{buttons[i].focus();buttons[i].click()};
      if(next>=0&&next<n){select(next);return}
      document.querySelector(next<0?".week-prev":".week-next")?.click();
      requestAnimationFrame(()=>select(next<0?n-1:0));
    });
  }
  const paint=()=>new Promise(done=>requestAnimationFrame(done));
  const wait=ms=>new Promise(done=>setTimeout(done,ms));
  async function reveal(){
    // Wait for the live model and mounted DOM, not the template's sample values.
    await paint();await paint();
    const image=document.querySelector("img.bgin");
    const assets=[document.fonts?.ready,image?.decode?.()];
    await Promise.race([Promise.allSettled(assets),wait(2500)]);
    await paint();
    document.documentElement.classList.remove("preparing");
    host.screenReady(window,screen);
    if(!splash)return;
    await paint();
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animations=(document.getAnimations?.()||[]).filter(a=>
      a.animationName&&Number.isFinite(a.effect?.getComputedTiming().endTime));
    if(reduced)await wait(500);
    else if(animations.length)await Promise.allSettled(animations.map(a=>a.finished));
    else await wait(3600); // Older browsers without the Web Animations API.
    await paint();
    host.afterSplash(window);
  }
  let revealing=false;
  function fit(){
    if(typeof document==="undefined"||!document||!document.querySelector)return;
    const root=document.querySelector('div[style*="width: 390px"],div[style*="width:390px"],div[style*="width: 1440px"],div[style*="width:1440px"]');
    if(root&&root.id!=="v2root"){root.id="v2root";if(/overflow:\s*hidden/.test(root.getAttribute("style")||""))root.classList.add("v2fixed")}
  }
  new MutationObserver(fit).observe(document.documentElement,{childList:true,subtree:true});

  // نافذة فوق الصفحة: نخفي الصفحة التجريبية اللي ورا النافذة في ملف التصميم، ونسيب التعتيم والنافذة بس
  if(asSheet){
    document.documentElement.classList.add("v2-sheet");
    const st=document.createElement("style");
    // إطار بنظام ألوان غير الصفحة اللي وراه المتصفح بيرسمه معتم، فالوضع الداكن بيتحط على المحتوى بس
    st.textContent=`html.v2-sheet{color-scheme:normal!important}
html.v2-sheet[style*="color-scheme: dark"] body{color-scheme:dark}
html.v2-sheet,html.v2-sheet body,html.v2-sheet #v2root{background:transparent!important}
html.v2-sheet [data-v2hide]{visibility:hidden!important}
html.v2-sheet #v2root:has(> [role=dialog]){background:color-mix(in srgb,#0b1220 42%,transparent)!important}
html.v2-sheet [role=dialog],html.v2-sheet [role=alertdialog]{animation:v2SheetUp .28s cubic-bezier(.2,.8,.2,1)}
@keyframes v2SheetUp{from{transform:translateY(40px);opacity:0}}
@media (min-width:1024px){
  html.v2-sheet [role=dialog][style*="bottom: 0"]{left:50%!important;right:auto!important;bottom:auto!important;top:50%!important;width:540px!important;max-width:calc(100vw - 48px);border-radius:22px!important;transform:translate(-50%,-50%);animation:none}
  html.v2-sheet [role=dialog][style*="bottom: 0"]>span[aria-hidden]:first-child{display:none}
}`;
    document.head.appendChild(st);
    const keep=el=>el.matches("[role=dialog],[role=alertdialog],[role=region]")||
      (/inset:\s*0/.test(el.getAttribute("style")||"")&&/position:\s*(absolute|fixed)/.test(el.getAttribute("style")||""));
    const prune=el=>{for(const ch of el.children){
      if(ch.tagName==="STYLE"||ch.tagName==="SCRIPT")continue;
      if(keep(ch)){ch.removeAttribute("data-v2hide");continue}
      if(ch.querySelector("[role=dialog],[role=alertdialog],[role=region]")){ch.removeAttribute("data-v2hide");ch.style.background="transparent";prune(ch);continue}
      if(!ch.hasAttribute("data-v2hide"))ch.setAttribute("data-v2hide","");
    }};
    const run=()=>{const r=document.getElementById("v2root")||document.querySelector('div[dir="rtl"]');if(r){if(r.style.background!=="transparent")r.style.background="transparent";prune(r)}};
    new MutationObserver(run).observe(document.documentElement,{childList:true,subtree:true});
    // أي نافذة من تحت لازم تتقفل بـEsc أو بالضغط على التعتيم اللي وراها
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&host){e.preventDefault();host.back()}});
    document.addEventListener("click",e=>{
      const el=e.target;if(!host||!el||el.nodeType!==1||el.closest("[role=dialog],[role=alertdialog],[role=region],button,a,input,select,textarea"))return;
      const st=el.getAttribute("style")||"";
      if(/inset:\s*0/.test(st)&&/position:\s*(absolute|fixed)/.test(st))host.back();
    });
  }

  // صفحات الفورم الكاملة (إضافة حصة، استيراد…): Esc بيدوس زرار «إغلاق» اللي في راسها،
  // فبيعدي على نفس التحذير لو فيه تعديلات ما اتحفظتش.
  if(!asSheet&&typeof document!=="undefined"&&document.addEventListener){
    document.addEventListener("keydown",e=>{
      if(e.key!=="Escape"||e.defaultPrevented||e.isComposing)return;
      const btn=[...document.querySelectorAll('header [aria-label="إغلاق"],h1 ~ [aria-label="إغلاق"]')].find(b=>b.offsetParent!==null);
      if(!btn)return;
      // لو فيه نافذة تانية مفتوحة فوق الفورم (تأكيد مثلًا) نسيبها هي تتعامل مع Esc
      const other=[...document.querySelectorAll("[role=dialog],[role=alertdialog]")].some(d=>d.offsetParent!==null&&!d.contains(btn));
      if(other)return;
      e.preventDefault();btn.click();
    });
  }

  // النوافذ اللي من تحت: سحب الشرطة اللي فوق لتحت بيقفلها زي أي تطبيق موبايل
  let swipe=null;
  document.addEventListener("touchstart",e=>{
    const d=e.target.closest?.(".sheetup[role=dialog]");if(!d||!host)return;
    const t=e.touches[0],r=d.getBoundingClientRect();
    swipe=t.clientY-r.top<48&&d.scrollTop<=0?{y:t.clientY,d}:null;
  },{passive:true});
  document.addEventListener("touchmove",e=>{if(!swipe)return;const dy=e.touches[0].clientY-swipe.y;if(dy>0)swipe.d.style.transform="translateY("+dy+"px)"},{passive:true});
  document.addEventListener("touchend",e=>{
    if(!swipe)return;const dy=(e.changedTouches[0]?.clientY||0)-swipe.y,d=swipe.d;swipe=null;
    if(dy>70){host.back();return}
    d.style.transform="";
  });

  // عناصر مرسومة كزرار (كروت الحصص): Enter أو مسافة بيفتحوها زي الضغط
  document.addEventListener("keydown",e=>{
    const t=e.target;if(!t||!t.matches?.('[role="button"][tabindex]')||/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(t.tagName))return;
    if(e.key==="Enter"||e.key===" "){e.preventDefault();t.click()}
  });
  // التنقل: أي رابط لشاشة تانية بيروح عن طريق التطبيق (موبايل/كمبيوتر حسب الجهاز)
  let addDate=null;
  document.addEventListener("click",e=>{
    const a=e.target.closest&&e.target.closest('a[href^="D-"]');
    if(!a||!host)return;
    e.preventDefault();
    const href=a.getAttribute("href");
    host.go(href,addDate&&/^D-(desk-)?add\.dc\.html$/.test(href)?{d:addDate}:undefined);
  },true);

  // المحولات بتبعت حالة الزرار كنص "true"/"false"، والمتصفح بيعتبر disabled="false" زرار واقف.
  // نحوّل مفاتيح الأزرار دي لقيمة صح/غلط حقيقية عشان الزرار يشتغل لما يكون جاهز.
  const FLAG_KEYS=["saveDisabled","savedAlready","runOff","saveOff","disabled","dlBusy","busy","testOff","nextOff","noRemove","importOff","noSaved","reloadOff","bulkDisabled"];
  window.V2Flags=function(o){
    if(!o||typeof o!=="object")return o;
    for(const k of FLAG_KEYS){if(o[k]==="true")o[k]=true;else if(o[k]==="false")o[k]=false}
    return o;
  };
  // محولات الشاشات
  const A=window.V2A=window.V2A||{};
  window.V2X=function(c,d){
    if(!host)return d;
    if(!c.__v2sub){
      const restored=host.takeViewState?.(screen);
      if(restored)queueMicrotask(()=>c.setState(restored));
      window.v2Snapshot=drafts=>{
        const cursor=/^(v2day|v2wk|v2d|v2m|mode|kind|v2src|v2cancel|v2extra)$/;
        const editable=/^(quick|quickDays|a_(?!busy$|fail$|err$|joinErr$)\w+|lf|lfAtt|lfMem|lfAdd|v2s|v2note|v2scope|v2time|v2date|v2marks)$/;
        const entries=Object.entries(c.state||{}).filter(([k])=>cursor.test(k)||(drafts&&editable.test(k)));
        return entries.length?JSON.parse(JSON.stringify(Object.fromEntries(entries))):null;
      };
      c.__v2sub=host.subscribe(()=>{c.__roster=null;try{c.setState({__v2:Date.now()})}catch{}});
      window.addEventListener("pagehide",()=>{c.__v2sub?.();c.__v2sub=null},{once:true});
    }
    const fn=A[screen];
    // أول رسم ممكن يحصل قبل ما screens.js يخلص؛ نستنى المحول ونرسم تاني بدل ما الشاشة تفضل ببيانات التصميم
    if(!fn){if(!c.__v2wait){c.__v2wait=true;let n=0;const t=setInterval(()=>{if(A[screen]||++n>100){clearInterval(t);c.__v2wait=false;try{c.setState({__v2:Date.now()})}catch{}}},50)}return d}
    try{
      const o=fn(c,d,host);if(!o)return d;
      addDate=o.addDate||null;
      const chrome=window.V2C?window.V2C(host):{};
      if(opening&&!revealing){revealing=true;reveal()}
      return window.V2Flags(Object.assign({},d,chrome,o));
    }
    catch(error){console.error("[v2]",screen,error);return d}
  };
  // Only the current screen's adapter needs to run after the shared model.
  const page=screen.replace(/^desk-/,"");
  let extra="";
  if(/^(packages|att-(groups?|session|export))$/.test(page))extra="./att.js?v=14";
  else if(/^admin(?:-|$)/.test(page))extra="./admin.js?v=7";
  else if(/^(profile|student-(profile|form|account|followups|import)|students-(filter|summary))$/.test(page))extra="./students2.js?v=7";
  else if(/^(notif-settings|event-editor|week-settings|sync-conflict|backup-export|restore-flow|account-security)$/.test(page))extra="./rest.js?v=7";
  document.write('<link rel="stylesheet" href="./type.css?v=1"><link rel="stylesheet" href="./river.css?v=6"><script src="./time-picker.js?v=1"><\/script><script src="./river.js?v=5"><\/script><script src="./screens.js?v=55"><\/script>'+
    (extra?'<script src="'+extra+'"><\/script>':''));
})();
