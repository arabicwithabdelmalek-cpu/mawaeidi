// اختيار الساعة في كل الموقع: نافذة صغيرة فيها الساعات والدقايق قدامك، تدوس وخلاص.
// على الكمبيوتر بتفتح جنب الخانة، وعلى الموبايل من تحت. من غير قوايم بتتلف.
// - الشاشات الجديدة: زرار بيفتحها بـV2Time.open(زرار,{value,onPick}).
// - الشاشات القديمة: أي <input type="time"> بيتبدّل بزرار لوحده (V2Time.enhance).
(function(){
  if(window.V2Time)return;
  const RE=/^([01]\d|2[0-3]):([0-5]\d)$/;
  const pad=n=>String(n).padStart(2,"0");
  const label=v=>{const m=RE.exec(String(v||""));if(!m)return "اختار الساعة";const h=Number(m[1]);return (h%12||12)+":"+m[2]+" "+(h<12?"ص":"م")};
  const CLOCK='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const CSS=`
.mw-time{display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;font-variant-numeric:tabular-nums;white-space:nowrap}
.mw-time svg{flex:none;opacity:.6}
.mwt{--bg:var(--card,#fff);--fg:var(--text,#1b1b1d);--ac:var(--ink,#334155);--on:var(--on-ink,#fff);--ln:var(--line,#c5c6cd);--sf:var(--soft,#dee2ee);--mt:var(--muted,#44474c);--gd:var(--gold,#B7862F);
  position:fixed;right:auto;bottom:auto;margin:0;border:0;padding:16px;box-sizing:border-box;width:348px;max-width:calc(100vw - 16px);max-height:calc(100dvh - 16px);overflow:auto;border-radius:20px;background:var(--bg);color:var(--fg);
  box-shadow:0 24px 60px rgba(15,23,42,.28),0 0 0 1px var(--ln);font-family:'IBM Plex Sans Arabic','Cairo',sans-serif;text-align:start}
.mwt.mwt-old{--bg:var(--surface,#fff);--fg:var(--ink,#1C2E3A);--ac:var(--primary,#2F5D7C);--on:#fff;--sf:var(--primary-soft,#E9F1F6);--gd:var(--accent,#A98558)}
.mwt::backdrop{background:transparent}
.mwt button,.mwt input{font-family:inherit;color:inherit;box-sizing:border-box}
.mwt button{cursor:pointer;margin:0;box-shadow:none;min-width:0}
.mwt :focus-visible{outline:2px solid var(--gd);outline-offset:2px}
.mwt-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.mwt-now{display:flex;align-items:center;gap:2px;direction:ltr}
.mwt-now b{font-size:30px;line-height:1;padding-bottom:4px}
.mwt-now input{width:58px;height:54px;min-height:0;padding:0;margin:0;border:1.5px solid transparent;border-radius:13px;background:var(--sf);text-align:center;font-size:30px;font-weight:700;font-variant-numeric:tabular-nums;outline:0}
.mwt-now input:focus{border-color:var(--ac);background:var(--bg)}
.mwt-ap{display:grid;grid-template-columns:1fr 1fr;padding:4px;border-radius:13px;background:var(--sf);flex:1;max-width:148px}
.mwt-ap button{height:46px;min-height:0;padding:0;border:0;border-radius:10px;background:transparent;font-size:14px;font-weight:700}
.mwt [aria-pressed=true]{background:var(--ac)!important;color:var(--on)!important;border-color:var(--ac)!important}
.mwt h3{margin:14px 0 6px;font-size:12.5px;font-weight:700;color:var(--mt);display:flex;align-items:center;justify-content:space-between;line-height:1.4}
.mwt-g{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}
.mwt-g button{height:42px;min-height:0;padding:0;border:1px solid var(--ln);border-radius:11px;background:var(--bg);font-size:16px;font-weight:600;font-variant-numeric:tabular-nums}
.mwt-step{display:flex;gap:6px;direction:ltr}
.mwt-step button{height:32px;min-height:0;padding:0 10px;border:1px solid var(--ln);border-radius:9px;background:transparent;font-size:12.5px;font-weight:700}
.mwt-end{display:flex;gap:8px;margin-top:16px}
.mwt-end button{height:48px;min-height:0;border-radius:13px;font-size:15px;font-weight:700;border:1px solid var(--ln);background:transparent;padding:0 18px}
.mwt-end .mwt-ok{flex:1;border-color:var(--ac);background:var(--ac);color:var(--on)}
@media(hover:hover){.mwt-g button:hover,.mwt-step button:hover{background:var(--sf)}}
.mwt.mwt-sheet{left:0;right:0;top:auto;bottom:0;width:100%;max-width:none;border-radius:24px 24px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom));animation:mwtUp .24s cubic-bezier(.2,.8,.2,1)}
.mwt.mwt-sheet::backdrop{background:rgba(15,23,42,.45)}
.mwt-sheet .mwt-g button{height:48px}
.mwt-sheet .mwt-step button{height:40px;padding:0 14px}
@keyframes mwtUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
@media(prefers-reduced-motion:reduce){.mwt.mwt-sheet{animation:none}}
input+.mw-time-field{min-height:48px;padding:0 14px;box-sizing:border-box;border:1px solid var(--line,#c5c6cd);border-radius:12px;background:var(--card,var(--surface,#fff));color:var(--text,var(--ink,#1b1b1d));font-family:inherit;font-size:15px;font-weight:600;width:100%;justify-content:space-between}
.mwt-native{position:absolute!important;width:1px!important;height:1px!important;min-height:0!important;padding:0!important;border:0!important;opacity:0!important;pointer-events:none!important}
`;
  function styles(){
    if(document.getElementById("mwtCss"))return;
    const s=document.createElement("style");s.id="mwtCss";s.textContent=CSS;document.head.appendChild(s);
  }
  let live=null;
  function open(anchor,{value="",onPick,title="اختار الساعة"}={}){
    if(live)live.close(false);
    styles();
    const m=RE.exec(value),d=document.createElement("dialog");
    // من غير وقت محفوظ بنبدأ من الساعة 1 الظهر، ومش بنحفظ إلا لما تختار
    let h24=m?Number(m[1]):13,min=m?Number(m[2]):0,touched=false;
    const v2=!!getComputedStyle(document.documentElement).getPropertyValue("--on-ink").trim();
    const small=window.innerWidth<640;
    d.className="mwt"+(v2?"":" mwt-old")+(small?" mwt-sheet":"");
    d.dir="rtl";d.setAttribute("aria-label",title);
    const tiles=(name,list)=>list.map(n=>`<button type="button" data-${name}="${n}" aria-label="${name==="h"?"الساعة "+n:n+" دقيقة"}">${name==="h"?n:pad(n)}</button>`).join("");
    d.innerHTML=`<div class="mwt-top"><div class="mwt-now"><input data-in="h" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="الساعة"><b aria-hidden="true">:</b><input data-in="m" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="الدقيقة"></div>
<div class="mwt-ap" role="group" aria-label="صباحًا أو مساءً"><button type="button" data-ap="0">صباحًا</button><button type="button" data-ap="1">مساءً</button></div></div>
<h3>الساعة</h3><div class="mwt-g">${tiles("h",[1,2,3,4,5,6,7,8,9,10,11,12])}</div>
<h3><span>الدقايق</span><span class="mwt-step"><button type="button" data-step="-1" aria-label="دقيقة أقل">−1</button><button type="button" data-step="1" aria-label="دقيقة أكتر">+1</button></span></h3><div class="mwt-g">${tiles("m",[0,5,10,15,20,25,30,35,40,45,50,55])}</div>
<div class="mwt-end"><button type="button" class="mwt-ok">تمام</button><button type="button" class="mwt-no">إلغاء</button></div>`;
    const $=s=>d.querySelector(s),hi=$('[data-in="h"]'),mi=$('[data-in="m"]'),ok=$(".mwt-ok");
    function paint(skip){
      if(skip!==hi)hi.value=String(h24%12||12);
      if(skip!==mi)mi.value=pad(min);
      d.querySelectorAll("[data-h]").forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.h)===(h24%12||12))));
      d.querySelectorAll("[data-m]").forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.m)===min)));
      d.querySelectorAll("[data-ap]").forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.ap)===(h24>=12?1:0))));
      ok.textContent="تمام · "+label(pad(h24)+":"+pad(min));
    }
    const set=(h,mm,skip)=>{h24=h;min=mm;touched=true;paint(skip)};
    const inHalf=h=>(h%12)+(h24>=12?12:0);
    function close(save){
      if(live!==api)return;
      live=null;const out=pad(h24)+":"+pad(min);
      window.removeEventListener("resize",place);
      try{d.close()}catch{}
      d.remove();
      if(anchor&&anchor.isConnected)try{anchor.focus({preventScroll:true})}catch{}
      if(save&&out!==value&&onPick)onPick(out);
    }
    function place(){
      if(small||!anchor||!anchor.isConnected)return;
      const r=anchor.getBoundingClientRect(),w=d.offsetWidth,h=d.offsetHeight,vw=window.innerWidth,vh=window.innerHeight;
      d.style.left=Math.max(8,Math.min(r.right-w,vw-w-8))+"px";
      const below=r.bottom+6;
      d.style.top=Math.max(8,below+h<=vh-8?below:r.top-h-6>=8?r.top-h-6:vh-h-8)+"px";
    }
    d.addEventListener("click",e=>{
      // الضغط بره النافذة: بنحفظ اللي اخترته، ولو ما اخترتش حاجة بتتقفل بس
      if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close(touched);return}
      const b=e.target.closest("button");if(!b)return;
      if(b.dataset.h)set(inHalf(Number(b.dataset.h)),min);
      else if(b.dataset.m)set(h24,Number(b.dataset.m));
      else if(b.dataset.ap)set(h24%12+(b.dataset.ap==="1"?12:0),min);
      else if(b.dataset.step){const t=(h24*60+min+Number(b.dataset.step)+1440)%1440;set(Math.floor(t/60),t%60)}
      else close(b===ok);
    });
    // الكتابة بالإيد: 1–12 زي ما هي، و13–23 بتتحول لوحدها
    const digits=el=>el.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/\D/g,"").slice(0,2);
    hi.addEventListener("input",()=>{const t=digits(hi);hi.value=t;if(!t)return;const n=Number(t);if(n>23)return;
      if(n===0||n>12)set(n,min,hi);else set(inHalf(n),min,hi);
      if(t.length===2||n>2){mi.focus();mi.select()}});
    mi.addEventListener("input",()=>{const t=digits(mi);mi.value=t;if(t&&Number(t)<60)set(h24,Number(t),mi)});
    [hi,mi].forEach(el=>{el.addEventListener("focus",()=>el.select());el.addEventListener("blur",()=>paint())});
    d.addEventListener("keydown",e=>{
      e.stopPropagation();
      if(e.key==="Escape"){e.preventDefault();close(false)}
      else if(e.key==="Enter"&&e.target.tagName==="INPUT"){e.preventDefault();close(true)}
      else if((e.key==="ArrowUp"||e.key==="ArrowDown")&&e.target.tagName==="INPUT"){
        e.preventDefault();const k=(e.key==="ArrowUp"?1:-1)*(e.target===hi?60:1),t=(h24*60+min+k+1440)%1440;set(Math.floor(t/60),t%60);e.target.select();
      }
    });
    d.addEventListener("cancel",e=>{e.preventDefault();close(false)});
    const api={close};live=api;
    paint();document.body.appendChild(d);d.showModal();place();
    window.addEventListener("resize",place);
    // على الموبايل ما نفتحش الكيبورد لوحده
    if(small)$('[data-h][aria-pressed="true"]').focus({preventScroll:true});else hi.focus({preventScroll:true});
    return api;
  }
  // خانة الوقت العادية: بتفضل موجودة (مخفية) بنفس قيمتها وأحداثها، وفوقها زرار بيفتح النافذة
  const native=typeof HTMLInputElement!=="undefined"?Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value"):null;
  function enhance(input){
    if(!native||input.dataset.mwt||input.closest(".mwt"))return;
    input.dataset.mwt="1";styles();
    const b=document.createElement("button");
    b.type="button";b.className="mw-time mw-time-field";b.setAttribute("aria-haspopup","dialog");
    b.style.cssText=input.style.cssText;
    const name=input.getAttribute("aria-label")||input.closest("label")?.firstChild?.textContent?.trim()||(input.id&&document.querySelector(`label[for="${CSS_ESC(input.id)}"]`)?.textContent)||"الساعة";
    const paint=()=>{const v=native.get.call(input);b.innerHTML="<span></span>"+CLOCK;b.firstChild.textContent=label(v);b.disabled=input.disabled;b.setAttribute("aria-label",name+": "+label(v))};
    // أي كود بيكتب في الخانة أو بيقفلها بيحدّث الزرار معاها
    Object.defineProperty(input,"value",{configurable:true,get(){return native.get.call(this)},set(v){native.set.call(this,v);paint()}});
    new MutationObserver(paint).observe(input,{attributes:true,attributeFilter:["disabled","value"]});
    b.onclick=e=>{e.preventDefault();open(b,{value:input.value,title:name,onPick:v=>{input.value=v;
      input.dispatchEvent(new Event("input",{bubbles:true}));input.dispatchEvent(new Event("change",{bubbles:true}))}})};
    input.classList.add("mwt-native");input.tabIndex=-1;input.setAttribute("aria-hidden","true");
    input.addEventListener("focus",()=>b.focus());
    input.after(b);paint();
  }
  const CSS_ESC=s=>window.CSS&&window.CSS.escape?window.CSS.escape(s):s;
  function watch(root){
    if(typeof MutationObserver==="undefined")return;
    const run=n=>{if(n.nodeType!==1)return;if(n.matches('input[type="time"]'))enhance(n);n.querySelectorAll('input[type="time"]').forEach(enhance)};
    run(root);new MutationObserver(list=>list.forEach(m=>m.addedNodes.forEach(run))).observe(root,{childList:true,subtree:true});
  }
  window.V2Time={open,label,enhance,watch,icon:CLOCK};
  const start=()=>{styles();watch(document.body)};
  if(typeof document!=="undefined"&&document.addEventListener){if(document.body)start();else document.addEventListener("DOMContentLoaded",start)}
})();
