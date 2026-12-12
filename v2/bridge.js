// التطبيق بيشتغل من غير نت كمان: React من نسخة محلية بدل الـ CDN (نفس الملف ونفس البصمة)
window.__resources=Object.assign(window.__resources||{},{"https://cdn.jsdelivr.net/npm/react@18.3.1/umd/react.production.min.js":"./vendor/react.production.min.js","https://cdn.jsdelivr.net/npm/react-dom@18.3.1/umd/react-dom.production.min.js":"./vendor/react-dom.production.min.js"});
// يربط شاشات التصميم ببيانات التطبيق الحقيقية. الشاشة نفسها هي ملف التصميم كما هو.
// كل شاشة فيها سطر واحد زيادة: renderVals بيعدّي قيم التصميم على V2X عشان يبدّلها بالبيانات الحقيقية.
(function(){
  let host=null;
  try{if(window.parent!==window)host=window.parent.MawaeidiV2||null}catch{}
  window.H=host;
  const screen=(location.pathname.split("/").pop()||"").replace(/^D-/,"").replace(/\.dc\.html$/,"");
  window.V2_SCREEN=screen;

  // الشاشة تملا الجهاز بدل المقاس الثابت بتاع اللوحة (390×844 أو 1440×900 ...)
  const css=document.createElement("style");
  css.textContent='html,body{margin:0;height:100%}'+
    '#v2root{width:100%!important;min-height:100vh!important;min-height:100dvh!important;height:auto!important;max-width:none!important}'+
    '#v2root.v2fixed{height:100vh!important;height:100dvh!important}';
  css.textContent+=`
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
  function fit(){
    if(typeof document==="undefined"||!document||!document.querySelector)return;
    const root=document.querySelector('div[style*="width: 390px"],div[style*="width:390px"],div[style*="width: 1440px"],div[style*="width:1440px"]');
    if(root&&root.id!=="v2root"){root.id="v2root";if(/overflow:\s*hidden/.test(root.getAttribute("style")||""))root.classList.add("v2fixed")}
  }
  new MutationObserver(fit).observe(document.documentElement,{childList:true,subtree:true});

  // التنقل: أي رابط لشاشة تانية بيروح عن طريق التطبيق (موبايل/كمبيوتر حسب الجهاز)
  let addDate=null;
  document.addEventListener("click",e=>{
    const a=e.target.closest&&e.target.closest('a[href^="D-"]');
    if(!a||!host)return;
    e.preventDefault();
    const href=a.getAttribute("href");
    host.go(href,addDate&&/^D-(desk-)?add\.dc\.html$/.test(href)?{d:addDate}:undefined);
  },true);

  // محولات الشاشات
  const A=window.V2A=window.V2A||{};
  window.V2X=function(c,d){
    if(!host)return d;
    if(!c.__v2sub){
      const restored=host.takeViewState?.(screen);
      if(restored)queueMicrotask(()=>c.setState(restored));
      window.v2Snapshot=drafts=>{
        const cursor=/^(v2day|v2wk|v2d|v2m|mode|kind|v2src|v2cancel|v2extra)$/;
        const editable=/^(quick|quickDays|a_(type|who|name|days|time|dur|link|place|alert|filled)|lf|lfAtt|lfMem|lfAdd|v2s|v2note|v2scope|v2time|v2date|v2marks)$/;
        const entries=Object.entries(c.state||{}).filter(([k])=>cursor.test(k)||(drafts&&editable.test(k)));
        return entries.length?JSON.parse(JSON.stringify(Object.fromEntries(entries))):null;
      };
      c.__v2sub=host.subscribe(()=>{try{c.setState({__v2:Date.now()})}catch{}});
      window.addEventListener("pagehide",()=>{c.__v2sub?.();c.__v2sub=null},{once:true});
    }
    const fn=A[screen];
    // أول رسم ممكن يحصل قبل ما screens.js يخلص؛ نستنى المحول ونرسم تاني بدل ما الشاشة تفضل ببيانات التصميم
    if(!fn){if(!c.__v2wait){c.__v2wait=true;let n=0;const t=setInterval(()=>{if(A[screen]||++n>100){clearInterval(t);c.__v2wait=false;try{c.setState({__v2:Date.now()})}catch{}}},50)}return d}
    try{const o=fn(c,d,host);if(!o)return d;addDate=o.addDate||null;const chrome=window.V2C?window.V2C(host):{};return Object.assign({},d,chrome,o)}
    catch(error){console.error("[v2]",screen,error);return d}
  };
  document.write('<script src="./screens.js?v=10"><\/script>');
})();
