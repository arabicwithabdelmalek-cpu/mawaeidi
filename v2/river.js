// Behaviours shared by the desktop rail and Today on both layouts.
(function(){
  const H=window.H;
  if(!H||/^(desk-)?(splash|login|onboarding)$/.test(window.V2_SCREEN))return;
  const root=document.documentElement;
  const q=(s,el=document)=>el.querySelector(s);
  const reduced=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches||q(".river-page")?.dataset.motion==="false";
  const railKey="mawaeidi.v2.compactNav";
  const labelRail=()=>{
    const toggle=q(".rail-toggle");
    if(!toggle)return;
    const folded=root.classList.contains("rail-small");
    toggle.setAttribute("aria-expanded",String(!folded));
    toggle.setAttribute("aria-label",folded?"توسيع القائمة":"تصغير القائمة");
    for(const link of document.querySelectorAll(".sidebar a")){
      if(!link.hasAttribute("aria-label")){
        const text=link.textContent.trim().replace(/\s*\d+$/,"");
        if(text)link.setAttribute("aria-label",text);
      }
    }
  };
  function syncRail(){
    try{
      const choice=localStorage.getItem(railKey);
      root.classList.toggle("rail-small",choice===null?innerWidth<1200:choice==="1");
      labelRail();
    }catch{}
  }
  syncRail();
  window.addEventListener("resize",syncRail);
  function element(tag,text,cls){
    const node=document.createElement(tag);
    if(text)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  }
  function finder(){
    if(q("dialog[open]")||!q(".open-finder")||!H.ready())return;
    const dialog=element("dialog","","river-dialog finder");
    dialog.dir="rtl";
    dialog.setAttribute("aria-label","بحث عن طالب أو حصة");
    const head=element("header"),close=element("button","×","river-close");
    close.setAttribute("aria-label","إغلاق");
    head.append(element("h2","بحث سريع"),close);
    const input=element("input"),list=element("div","","finder-results");
    input.type="search";
    input.placeholder="اسم الطالب أو الحصة أو المادة";
    input.setAttribute("aria-label",input.placeholder);
    input.autocomplete="off";
    const normalize=x=>String(x||"").toLowerCase().replace(/[أإآ]/g,"ا").replace(/[\u064b-\u065fـ]/g,"").trim();
    const render=()=>{
      if(!H.ready()){dialog.close();return}
      const term=normalize(input.value);
      list.replaceChildren();
      function result(name,meta,page,params){
        const btn=element("button");
        btn.append(element("bdi",name),element("small",meta));
        btn.onclick=()=>{dialog.close();H.go(page,params)};
        list.append(btn);
      }
      const students=H.students()||[];
      for(const s of students){
        const name=[s.first_name,s.last_name].filter(Boolean).join(" ");
        const sk=window.V2U&&window.V2U.skel,tk=sk?sk(term):"";
        if(name&&(normalize([name,s.username,s.study_group].join(" ")).includes(term)||(tk.length>=3&&(" "+sk(name)).includes(" "+tk))))
          result(name,["طالب",s.study_group||s.country].filter(Boolean).join(" · "),"student-profile",{id:s.id});
      }
      for(const L of H.lessons()){
        if(!normalize([L.name,L.subject,L.centerName].join(" ")).includes(term))continue;
        const first=L.singleSession||L.schedules?.[0];
        const time=first?[first.day||first.date,window.V2U.h12(window.V2U.toMin(first.time))].filter(Boolean).join(" "):"";
        result(window.V2U.lessonTitle(L),["حصة",time].filter(Boolean).join(" · "),"lesson-form",{l:L.id});
      }
      if(!list.childElementCount)list.append(element("p","مفيش نتائج مطابقة"));
    };
    input.oninput=render;
    dialog.onkeydown=e=>{
      const options=[input,...list.querySelectorAll("button")];
      const i=options.indexOf(document.activeElement);
      if(e.key==="Enter"&&i===0&&!e.isComposing){e.preventDefault();options[1]?.click()}
      if(["ArrowDown","ArrowUp"].includes(e.key)){
        e.preventDefault();
        options[(i+(e.key==="ArrowDown"?1:-1)+options.length)%options.length].focus();
      }
    };
    close.onclick=()=>dialog.close();
    dialog.onclick=e=>{
      const r=dialog.getBoundingClientRect();
      if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
    };
    dialog.append(head,input,list);
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
    render();
    const unsubscribe=H.subscribe?.(render);
    function dispose(){
      if(typeof unsubscribe==="function")unsubscribe();
      window.removeEventListener("pagehide",dispose);
      dialog.remove();
    }
    dialog.onclose=dispose;
    window.addEventListener("pagehide",dispose,{once:true});
  }
  document.addEventListener("keydown",e=>{
    if((e.ctrlKey||e.metaKey)&&e.code==="KeyK"&&q(".open-finder")){
      e.preventDefault();finder();
    }
  });
  let tip,timer;
  function dismiss(){clearTimeout(timer);tip?.remove();tip=null}
  document.addEventListener("pointerover",e=>{
    if(e.pointerType!=="mouse")return;
    const el=e.target.closest("button,.sidebar a");
    if(!el||el.contains(e.relatedTarget))return;
    dismiss();
    const label=el.getAttribute("aria-label");
    if(!label||el.title||el.matches(".student-open")||el.closest("dialog")||(el.textContent.trim()&&!(el.closest(".sidebar")&&root.classList.contains("rail-small"))))return;
    timer=setTimeout(()=>{
      if(!el.isConnected||!el.matches(":hover"))return;
      tip=element("div",label,"river-tip");
      tip.dir="rtl";tip.setAttribute("aria-hidden","true");document.body.append(tip);
      const r=el.getBoundingClientRect();
      tip.style.top=Math.max(4,r.bottom+40<innerHeight?r.bottom+4:r.top-tip.offsetHeight-4)+"px";
      tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-4,(r.left+r.right-tip.offsetWidth)/2))+"px";
    },450);
  });
  document.addEventListener("pointerout",e=>{if(!e.target.closest("button,a")?.contains(e.relatedTarget))dismiss()});
  let touch,suppress=0;
  document.addEventListener("touchstart",e=>{
    touch=e.target.closest(".day-strip")&&e.touches.length===1?e.touches[0]:null;
  },{passive:true});
  document.addEventListener("touchcancel",()=>{touch=null});
  document.addEventListener("touchend",e=>{
    if(!touch||!e.changedTouches.length)return;
    const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
    touch=null;
    if(Math.abs(dx)<45||Math.abs(dx)<Math.abs(dy)*1.6)return;
    // In RTL later dates are to the left, and move right into view.
    suppress=performance.now()+350;
    q(dx>0?".week-next":".week-prev")?.click();
  },{passive:true});
  document.addEventListener("click",e=>{
    dismiss();
    if(e.isTrusted&&performance.now()<suppress&&e.target.closest(".day-strip")){
      e.preventDefault();e.stopPropagation();return;
    }
    if(e.target.closest(".rail-toggle")){
      const small=root.classList.toggle("rail-small");
      try{localStorage.setItem(railKey,small?"1":"0")}catch{}
      labelRail();
    }
    if(e.target.closest(".open-finder"))finder();
    if(e.target.closest(".back-now"))q(".day-now")?.scrollIntoView({block:"center",behavior:reduced()?"instant":"smooth"});
  },true);
  function updateBack(){
    const back=q(".back-now"),now=q(".day-now");
    if(!back)return;
    const scroller=q(".scroll")||document.scrollingElement;
    // طول ما سطر «الآن» باين قدامك مالوش لازمة، وكان بيغطي الحصص
    back.hidden=!now||!scroller?.scrollTop||now.getBoundingClientRect().bottom>0;
  }
  document.addEventListener("scroll",()=>{dismiss();updateBack()},{capture:true,passive:true});
  window.addEventListener("resize",updateBack);
  let previous,date,queued=false;
  function sync(){
    queued=false;
    if(q(".rail-toggle:not([aria-expanded])"))labelRail();
    for(const img of document.querySelectorAll("img[data-portrait]")){
      const src=img.dataset.portrait;
      if(!src||src.includes("{{")||img.getAttribute("src")===src)continue;
      img.hidden=false;
      img.onerror=()=>{img.hidden=true};
      img.src=src;
    }
    updateBack();
    const metrics=q(".day-metrics");
    if(!metrics||reduced())return;
    const slots=new Map(Array.from(document.querySelectorAll(".today-slot"),el=>[el.dataset.item,el.getBoundingClientRect().top]));
    if(date&&date!==metrics.dataset.date){
      metrics.querySelectorAll("b").forEach((el,i)=>el.animate([{opacity:.35,translate:"0 5px"},{opacity:1,translate:"0 0"}],{duration:230,delay:i*35}));
    }else if(previous&&(previous.size!==slots.size||[...slots.keys()].some(k=>!previous.has(k)))){
      for(const el of document.querySelectorAll(".today-slot")){
        const id=el.dataset.item,delta=previous.get(id)-slots.get(id);
        if(!previous.has(id))el.animate([{opacity:0,translate:"0 -6px"},{opacity:1,translate:"0 0"}],{duration:220});
        else if(delta&&Math.abs(delta)<400)el.animate([{translate:"0 "+delta+"px"},{translate:"0 0"}],{duration:230,easing:"ease-out"});
      }
    }
    date=metrics.dataset.date;
    previous=slots;
  }
  const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(sync)}};
  new MutationObserver(schedule).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:["data-date","data-item","data-portrait"]});
  schedule();
})();
