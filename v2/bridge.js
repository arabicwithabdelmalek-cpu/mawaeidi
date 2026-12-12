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
  document.head.appendChild(css);
  function fit(){
    if(typeof document==="undefined"||!document||!document.querySelector)return;
    const root=document.querySelector('div[style*="width: 390px"],div[style*="width:390px"],div[style*="width: 1440px"],div[style*="width:1440px"]');
    if(root&&root.id!=="v2root"){root.id="v2root";if(/overflow:\s*hidden/.test(root.getAttribute("style")||""))root.classList.add("v2fixed")}
  }
  new MutationObserver(fit).observe(document.documentElement,{childList:true,subtree:true});

  // التنقل: أي رابط لشاشة تانية بيروح عن طريق التطبيق (موبايل/كمبيوتر حسب الجهاز)
  document.addEventListener("click",e=>{
    const a=e.target.closest&&e.target.closest('a[href^="D-"]');
    if(!a||!host)return;
    e.preventDefault();
    host.go(a.getAttribute("href"));
  },true);

  // محولات الشاشات
  const A=window.V2A=window.V2A||{};
  window.V2X=function(c,d){
    const fn=A[screen];
    if(!host||!fn)return d;
    if(!c.__v2sub){c.__v2sub=true;host.subscribe(()=>{try{c.setState({__v2:Date.now()})}catch{}})}
    try{const o=fn(c,d,host);if(!o)return d;const chrome=window.V2C?window.V2C(host):{};return Object.assign({},d,chrome,o)}
    catch(error){console.error("[v2]",screen,error);return d}
  };
  document.write('<script src="./screens.js?v=2"><\/script>');
})();
