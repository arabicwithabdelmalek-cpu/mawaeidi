// حركة الصفحات: دخول العناصر، الأرقام اللي بتعد، والقوايم لما حاجة تتشال أو تتحرك.
// القاعدة: الصفحة القديمة بتمشي مرة واحدة والجديدة بتطلع مكانها، من غير ما صفحتين يبانوا فوق بعض.
(function(){
  const H=window.H,root=document.documentElement;
  if(!H||!window.matchMedia||/[?&]sheet=1(&|$)/.test(location.search)||!Element.prototype.animate)return;
  const calm=window.matchMedia("(prefers-reduced-motion: reduce)");
  const off=()=>calm.matches||document.querySelector(".river-page")?.dataset.motion==="false";
  const EASE="cubic-bezier(.22,1,.36,1)";
  const desk=()=>innerWidth>=1024;

  /* مكان الصفحة في الشريط بيحدد الحركة جاية منين على الموبايل */
  const ORDER={home:0,week:1,month:1,add:2,"att-groups":3,packages:3.5,money:3.7,students:4};
  const page=String(window.V2_SCREEN||"").replace(/^desk-/,"").replace(/^desktop$/,"home");
  let from=null;
  try{from=window.parent.__mwPage||null;window.parent.__mwPage=page}catch{}
  const tabs=from in ORDER&&page in ORDER&&from!==page;
  const side=tabs?(ORDER[page]>ORDER[from]?-1:1):0;

  const box=el=>el.getBoundingClientRect();
  const onScreen=el=>{const r=box(el);return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight};
  const skip=el=>/^(STYLE|SCRIPT|ASIDE|NAV)$/.test(el.tagName)&&!(el.tagName==="ASIDE"&&!el.matches(".sidebar"))||/^(fixed)$/.test(getComputedStyle(el).position)||el.matches("[role=dialog],[role=alertdialog],dialog");
  // القطع اللي هتدخل ورا بعض: كروت الصفحة، ولو القطعة كبيرة بنفتحها ونحرّك اللي جواها
  function pieces(){
    const start=document.querySelector("main")||document.getElementById("v2root");
    if(!start)return [];
    const out=[];
    (function walk(el,depth){
      for(const ch of el.children){
        if(out.length>=18)return;
        if(skip(ch)||!onScreen(ch))continue;
        const kids=[...ch.children].filter(k=>!skip(k)&&onScreen(k)),s=getComputedStyle(ch);
        const bare=s.backgroundColor==="rgba(0, 0, 0, 0)"&&s.borderTopWidth==="0px";
        if(depth<5&&kids.length&&bare&&box(ch).height>innerHeight*.28){walk(ch,depth+1);continue}
        out.push(ch);
      }
    })(start,0);
    return out;
  }

  /* الأرقام بتعد لحد قيمتها */
  const NUMS=".pg-stats b,.day-metrics b,.pf-stats b,.pf-num,.acc div>b,.roster-scope b,.side-badge,[aria-label='الملف الشخصي'] div>b,.pg-seg b,.pkg-left,[data-count]";
  const digits=/^(\D{0,3})(\d{1,4})(\D{0,2})$/;
  const running=new WeakMap();
  function textOf(el){
    const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n,hit=null;
    while(n=w.nextNode())if(n.data.trim()){if(hit)return null;hit=n}
    return hit;
  }
  function count(node,a,b,ms,delay=0){
    const m=digits.exec(node.data.trim());if(!m||a===b)return;
    const last=node.data,put=v=>{node.data=last.replace(/\d+/,v)};
    running.get(node)?.stop();
    const t0=performance.now()+delay,job={mine:null,stop(){this.dead=true}};
    running.set(node,job);
    put(a);job.mine=node.data;
    requestAnimationFrame(function step(t){
      if(job.dead||!node.isConnected)return;
      // البيانات اتغيرت في النص: نسيب القيمة الجديدة زي ما هي
      if(node.data!==job.mine){running.delete(node);return}
      const p=Math.min(1,Math.max(0,(t-t0)/ms)),v=Math.round(a+(b-a)*(1-(1-p)**3));
      if(p<1){put(v);job.mine=node.data;requestAnimationFrame(step)}
      else{node.data=last;known.set(node,b);running.delete(node)}
    });
  }
  const known=new WeakMap();
  function numbers(first){
    for(const el of document.querySelectorAll(NUMS)){
      const node=textOf(el);if(!node||running.has(node))continue;
      const m=digits.exec(node.data.trim());if(!m)continue;
      const now=+m[2],old=known.get(node);
      known.set(node,now);
      if(off()||!onScreen(el))continue;
      if(first){if(now>1&&!el.matches(".side-badge"))count(node,0,now,Math.min(900,420+now*8),120)}
      else if(old!==undefined&&old!==now){
        count(node,old,now,420);
        el.animate([{translate:"0 0"},{translate:"0 -3px"},{translate:"0 0"}],{duration:300,easing:"ease-out"});
      }
    }
  }

  /* القوايم: لما حصة تتسجل أو طالب يتشال، اللي تحته بيطلع مكانه بهدوء */
  const ROWS=".at-task,.pg-row:not(.cols),.student-card,.solo-entry,.pkg-sections section>div>div";
  const nameOf=el=>el.querySelector("b,bdi")?.textContent.trim()||"";
  let seats=null;
  function seat(){
    const map=new Map(),seen={};
    for(const el of document.querySelectorAll(ROWS)){const n=nameOf(el);seen[n]=(seen[n]||0)+1;const r=box(el);map.set(n+"#"+seen[n],{el,x:r.left,y:r.top+scrollY})}
    return map;
  }
  function settle(){
    const now=seat(),old=seats;seats=now;
    if(!old||off()||!old.size||!now.size)return;
    if(now.size===old.size&&[...now.keys()].every(k=>old.has(k)))return;
    for(const [k,s] of now){
      if(!onScreen(s.el))continue;
      const o=old.get(k);
      if(!o){s.el.animate([{opacity:0,translate:"0 8px"},{opacity:1,translate:"0 0"}],{duration:260,easing:EASE});continue}
      const dx=o.x-s.x,dy=o.y-s.y;
      if((dx||dy)&&Math.abs(dy)<700)s.el.animate([{translate:dx+"px "+dy+"px"},{translate:"0 0"}],{duration:320,easing:EASE});
    }
  }

  /* الاختيار بيتزحلق من زرار للتاني بدل ما ينط */
  const GROUPS="[role=tablist],.pg-seg,.roster-scope,[role=radiogroup]";
  const ON="[aria-selected=true],[aria-pressed=true],[aria-checked=true]";
  document.addEventListener("click",e=>{
    const btn=e.target.closest?.("button,[role=tab],[role=radio]"),group=btn?.parentElement;
    if(!group||off()||!group.matches(GROUPS)||btn.matches(ON))return;
    const was=[...group.children].filter(c=>c.matches(ON));if(was.length!==1)return;
    const a=box(was[0]);
    setTimeout(()=>{
      if(!btn.isConnected||!btn.matches(ON))return;
      const b=box(btn),s=getComputedStyle(btn);if(!b.width||s.backgroundColor==="rgba(0, 0, 0, 0)"||Math.abs(a.top-b.top)>4)return;
      const g=box(group),pill=document.createElement("i");
      pill.setAttribute("aria-hidden","true");
      pill.style.cssText=`position:absolute;z-index:-1;pointer-events:none;margin:0;left:${b.left-g.left-group.clientLeft+group.scrollLeft}px;top:${b.top-g.top-group.clientTop}px;width:${b.width}px;height:${b.height}px;border-radius:${s.borderRadius};background:${s.backgroundColor}`;
      const had=[group.style.position,group.style.isolation];
      if(getComputedStyle(group).position==="static")group.style.position="relative";
      group.style.isolation="isolate";group.append(pill);
      const opt={duration:260,easing:EASE};
      btn.animate([{backgroundColor:"transparent",boxShadow:"none"},{backgroundColor:"transparent",boxShadow:"none"}],opt);
      pill.animate([{translate:(a.left-b.left)+"px 0",width:a.width+"px"},{translate:"0 0",width:b.width+"px"}],opt).finished.catch(()=>{}).then(()=>{pill.remove();[group.style.position,group.style.isolation]=had});
    },30);
  },true);

  function enter(){
    numbers(true);seats=seat();
    if(off()||!from)return;
    const list=pieces(),phone=!desk();
    const far=side&&phone?`${side*28}px 0`:"0 14px";
    list.forEach((el,i)=>{
      const head=el.tagName==="HEADER";
      el.animate([{opacity:0,translate:head&&!phone?"0 0":far},{opacity:1,offset:.55},{opacity:1,translate:"0 0"}],{duration:head?240:400,delay:Math.min(i,9)*32,easing:EASE,fill:"backwards"});
    });
    // المعلم بيطلع من ورا الشط
    document.querySelector(".sc-place")?.animate([{opacity:0,transform:"translateY(26px)"},{opacity:1,transform:"none"}],{duration:620,delay:60,easing:EASE,fill:"backwards"});
    // أشرطة النِسَب بتتملي
    for(const bar of document.querySelectorAll(".rate-track i,.pg-meter .track i,.progress-line i"))
      if(onScreen(bar))bar.animate([{clipPath:"inset(0 0 0 100%)"},{clipPath:"inset(0)"}],{duration:700,delay:220,easing:EASE,fill:"backwards"});
    // العلامة الدهبي في شريط الموبايل بتمشي من التبويب القديم للجديد
    const now=document.querySelector('#v2root>nav>a[aria-current=page]');
    if(phone&&now&&tabs){
      const TAB={home:"D-home",week:"D-week",month:"D-week","att-groups":"D-att",packages:"D-att",money:"D-att",students:"D-students"}[from];
      const old=TAB&&document.querySelector(`#v2root>nav>a[href^="${TAB}"]`);
      if(old&&old!==now){const d=box(old).left+box(old).width/2-box(now).left-box(now).width/2;
        now.animate([{translate:d+"px 0"},{translate:"0 0"}],{duration:340,easing:EASE,pseudoElement:"::before"})}
    }
  }
  window.V2Enter=()=>{try{enter()}catch(error){console.error("[motion]",error)}open=true};
  let open=false,queued=false;
  new MutationObserver(list=>{
    if(!open||queued||!list.some(m=>m.type==="childList"||!running.has(m.target)))return;
    queued=true;requestAnimationFrame(()=>{queued=false;numbers(false);settle()});
  }).observe(root,{subtree:true,childList:true,characterData:true});
})();
