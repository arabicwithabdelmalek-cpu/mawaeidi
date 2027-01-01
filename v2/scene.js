// خلفية الصفحات: أوضة المدرس وشباكها على النيل. نفس الأوضة في كل الصفحات، وعلى المكتب حاجة تخص الصفحة،
// والنور بيتغير مع وقت اليوم. الصورة الواحدة حوالي 30 كيلوبايت، وبتتحمل صورة الوقت ده بس.
(function(){
  const PLACE={students:"students",profile:"desk","student-profile":"desk","student-account":"packages","student-followups":"attendance",
    "att-groups":"attendance","att-group":"attendance",packages:"packages",money:"packages",reminders:"reminders",account:"desk","account-m":"desk",
    "account-security":"backup",trash:"trash",backup:"backup","att-report":"attendance",report:"attendance","att-export":"attendance"};
  const page=String(window.V2_SCREEN||"").replace(/^desk-/,""),place=PLACE[page];
  if(!place||!window.H||/[?&]sheet=1(&|$)/.test(location.search)||!document.documentElement?.classList)return;
  const root=document.documentElement;
  root.classList.add("has-scene");root.setAttribute("data-scene",page);

  const narrow=matchMedia("(max-width:1023px)");
  // حركة هادية فوق الصورة بنفس مقاساتها: نور الشباك بالنهار، ونور اللمبة بالليل، وبخار الشاي
  const live=()=>{
    const m=narrow.matches,[w,h]=m?[1664,719]:[1914,449],[sx,sy]=m?[1035,264]:[735,150],[lx,ly]=m?[350,500]:[760,300],[tx,ty]=m?[449,440]:[787,256];
    return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><radialGradient id="rm-s"><stop stop-color="#fff1d0" stop-opacity=".6"/><stop offset="1" stop-color="#fff1d0" stop-opacity="0"/></radialGradient><radialGradient id="rm-l"><stop stop-color="#ffcf7a" stop-opacity=".4"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient></defs>
<ellipse class="rm-sun" cx="${sx}" cy="${sy}" rx="330" ry="210" fill="url(#rm-s)"/><ellipse class="rm-lamp" cx="${lx}" cy="${ly}" rx="360" ry="220" fill="url(#rm-l)"/>
${place==="desk"?`<g transform="translate(${tx} ${ty})"><g class="rm-steam"><path d="M-7 0c-14-20 12-32 0-54s10-26 2-42"/><path class="b" d="M8 0c-12-18 12-30 2-50s9-24 1-38"/></g></g>`:""}</svg>`;
  };

  const scene=document.createElement("div");
  scene.className="scene";scene.dataset.place=place;scene.setAttribute("aria-hidden","true");
  scene.innerHTML=`<div class="room" data-place="${place}"><img alt="" decoding="async">${live()}</div>`;
  const img=scene.querySelector("img"),dark=()=>/color-scheme:\s*dark/.test(root.getAttribute("style")||"");
  let y=0;
  function paint(){
    const sky=dark()?"night":scene.dataset.sky,src="./assets/room/"+place+"-"+sky+(narrow.matches?"-m":"")+".webp?v=2";
    if(img.getAttribute("src")!==src)img.src=src;
    if(scene.dataset.room!==sky)scene.dataset.room=sky;
    // بالليل الحيطة غامقة، فالعنوان اللي عليها بيبقى فاتح
    root.classList.toggle("scene-night",sky==="night"&&y<60);
  }
  function light(){
    const d=new Date(),h=d.getHours()+d.getMinutes()/60;
    scene.dataset.sky=h<5||h>=19?"night":h<16?"day":"dusk";
  }
  narrow.addEventListener?.("change",()=>{scene.querySelector("svg").outerHTML=live();paint()});
  light();paint();setInterval(light,300000);
  const watch=new MutationObserver(paint);
  watch.observe(scene,{attributes:true,attributeFilter:["data-sky"]});watch.observe(root,{attributes:true,attributeFilter:["style"]});
  // الحركة ماشية بساعة واحدة، فلما الصفحة تتغير بتكمل من نفس المكان
  scene.style.setProperty("--clock",-(Math.floor(Date.now()/250)%400000)/4+"s");
  (document.body||root).append(scene);
  // الصفحة بتطلع فوق المنظر، والمنظر بيهدى معاها
  let queued=false,source=null;
  document.addEventListener("scroll",e=>{
    source=e.target;if(queued)return;queued=true;
    requestAnimationFrame(()=>{queued=false;
      const el=source===document?document.scrollingElement:source;
      if(!el||el.clientHeight<innerHeight*.5)return;
      y=Math.max(0,el.scrollTop);
      scene.style.transform=y?`translateY(${-Math.round(Math.min(y,400)*.5)}px)`:"";
      scene.style.opacity=Math.max(0,1-y/170);scene.classList.toggle("rest",y>=170);paint();
    });
  },{capture:true,passive:true});
})();
