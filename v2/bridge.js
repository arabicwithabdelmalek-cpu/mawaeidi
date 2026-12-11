// يربط شاشات التصميم ببيانات التطبيق الحقيقية. الشاشة نفسها هي ملف التصميم كما هو.
(function(){
  let host=null;
  try{if(window.parent!==window)host=window.parent.MawaeidiV2||null}catch{}
  window.H=host;
  const css=document.createElement("style");
  css.textContent='div[style*="width: 390px"][style*="height: 844px"]{width:100%!important;height:100vh!important;height:100dvh!important}';
  document.head.appendChild(css);
})();
