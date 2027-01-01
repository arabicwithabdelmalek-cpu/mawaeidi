// خلفية الصفحات: أوضة المدرس وشباكها على النيل. نفس الأوضة في كل الصفحات، وعلى المكتب حاجة تخص الصفحة،
// والنور بيتغير مع وقت اليوم. الصورة الواحدة حوالي 25 كيلوبايت، وبتتحمل صورة الوقت ده بس.
(function(){
  const PLACE={students:"students",profile:"desk","student-profile":"desk","student-account":"packages","student-followups":"attendance",
    "att-groups":"attendance","att-group":"attendance",packages:"packages",reminders:"reminders",account:"desk","account-m":"desk",
    "account-security":"backup",trash:"trash",backup:"backup","att-report":"attendance",report:"attendance","att-export":"attendance"};
  const page=String(window.V2_SCREEN||"").replace(/^desk-/,""),place=PLACE[page];
  if(!place||!window.H||/[?&]sheet=1(&|$)/.test(location.search)||!document.documentElement?.classList)return;
  const root=document.documentElement;
  root.classList.add("has-scene");root.setAttribute("data-scene",page);

  const narrow=matchMedia("(max-width:1023px)");
  // الحركة مرسومة فوق الصورة بنفس مقاساتها
  const bird=(x,y,i)=>`<path class="rm-wing" style="animation-delay:${-i*.25}s" d="M${x} ${y}q14-17 26 0q14-17 26 0"/>`;
  const live=`<svg viewBox="${narrow.matches?"0 -230 1920 830":"0 0 2560 600"}" aria-hidden="true"><defs><radialGradient id="rm-l"><stop stop-color="#ffcf7a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient></defs>
<g class="rm-birds">${bird(330,70,0)}${bird(410,38,1)}${bird(440,100,2)}</g>
<g class="rm-water"><path d="M600 232h110M560 292h84M690 268h70"/><path class="b" d="M640 250h60M740 300h60M560 330h54"/></g>
<g class="rm-stars">${[[330,40],[400,92],[560,30],[640,84],[720,46],[780,104]].map(([x,y],i)=>`<circle style="animation-delay:${-i*.75}s" cx="${x}" cy="${y}" r="${3+i%3}"/>`).join("")}</g>
${place==="desk"?'<g class="rm-steam"><path d="M430 322c-20-28 18-46 0-78s16-38 4-62"/><path class="b" d="M468 322c-18-26 18-42 2-72s14-34 2-56"/></g>':""}
<ellipse class="rm-lamp" cx="${place==="desk"?155:775}" cy="${place==="desk"?235:380}" rx="250" ry="180" fill="url(#rm-l)"/></svg>`;

  const scene=document.createElement("div");
  scene.className="scene";scene.setAttribute("aria-hidden","true");
  scene.innerHTML=`<div class="room" data-place="${place}"><img alt="" decoding="async">${live}</div>`;
  const img=scene.querySelector("img"),dark=()=>/color-scheme:\s*dark/.test(root.getAttribute("style")||"");
  let y=0;
  function paint(){
    const sky=dark()?"night":scene.dataset.sky,src="./assets/room/"+place+"-"+sky+(narrow.matches?"-m":"")+".webp";
    if(img.getAttribute("src")!==src)img.src=src;
    if(scene.dataset.room!==sky)scene.dataset.room=sky;
    // بالليل الحيطة غامقة، فالعنوان اللي عليها بيبقى فاتح
    root.classList.toggle("scene-night",sky==="night"&&y<60);
  }
  function light(){
    const d=new Date(),h=d.getHours()+d.getMinutes()/60;
    scene.dataset.sky=h<5||h>=19?"night":h<16?"day":"dusk";
  }
  narrow.addEventListener?.("change",()=>{scene.querySelector("svg").setAttribute("viewBox",narrow.matches?"0 -230 1920 830":"0 0 2560 600");paint()});
  light();paint();setInterval(light,300000);
  const watch=new MutationObserver(paint);
  watch.observe(scene,{attributes:true,attributeFilter:["data-sky"]});watch.observe(root,{attributes:true,attributeFilter:["style"]});
  // الطيور ماشية بساعة واحدة، فلما الصفحة تتغير بتكمل من نفس المكان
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
