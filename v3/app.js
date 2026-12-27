// تشغيل التطبيق: التنقل، الشريط، وربط الدوسات بالأوامر.
{
const {esc,icon,LOGO,face,A,IN,V,toast,closeSheet,openSheet,sound}=UI;
const NAV=[["today","اليوم","today"],["schedule","الجدول","week"],["attendance","الحضور","roll"],["students","الطلاب","people"],["packages","الباقات","pack"],["world","العالم","globe"],["events","شخصي","bell"]];
const PARENT={student:"students",admin:"account",trash:"account",backup:"account"};
let cur="",param="";
const me=()=>({kind:"glasses",color:"slate",skin:"b",hair:"k",cloth:"#e7c984",clothDark:"#c9a55a",...(D.s.settings.photo?{photo:D.s.settings.photo}:{})});
UI.me=me;
const badge=r=>r==="attendance"?D.pending().length:r==="packages"?D.packages().filter(p=>p.finished).length:0;
function parse(){const h=location.hash.slice(1)||"today",i=h.indexOf("-");return i>0?[h.slice(0,i),h.slice(i+1)]:[h,""]}
function chrome(){
  const on=PARENT[cur]||cur;
  document.getElementById("rail").innerHTML=`<a class="mark" href="#today" aria-label="مواعيدي، اليوم">${LOGO}<b>مواعيدي</b></a><button class="radd" data-a="add">${icon("plus",24)}<span>حصة</span></button><div class="links">${NAV.map(([r,t,i])=>{const b=badge(r);return `<a href="#${r}" ${on===r?'aria-current="page"':""}>${icon(i,24)}<span>${t}</span>${b?`<i>${b}</i>`:""}</a>`}).join("")}</div><button class="rs" data-a="search" aria-label="بحث">${icon("search",22)}</button><a class="acc" href="#account" ${on==="account"?'aria-current="page"':""} aria-label="الحساب والإعدادات">${face(me(),"s40")}</a>`;
  document.getElementById("bar").innerHTML=[NAV[0],NAV[1],null,NAV[2],NAV[3]].map(n=>n?`<a href="#${n[0]}" ${on===n[0]?'aria-current="page"':""}>${icon(n[2],24)}<span>${n[1]}</span>${badge(n[0])?`<i>${badge(n[0])}</i>`:""}</a>`:`<button data-a="add" aria-label="إضافة حصة">${icon("plus",28)}</button>`).join("");
  const el=document.getElementById("demo");
  const vw=D.viewing;document.documentElement.classList.toggle("ro",!!vw);
  el.innerHTML=vw?`<span><b>جوه حساب ${esc(vw.name)}</b> · للقراية بس، ومفيش حاجة بتتغيّر عنده</span><button data-a="leavem">اخرج</button>`:`<span><b>${D.fmt(D.s.clock)}</b> · نسخة تجربة بأسماء تجريبية</span><button data-a="clock" data-v="30">+ نص ساعة</button><button data-a="clock" data-v="reset">من الأول</button>`;
}
UI.phoneTop=(t,extra)=>`<header class="ptop"><h1>${t}</h1>${extra||""}<button class="ib only-p" data-a="menu" aria-label="باقي الصفحات">${icon("menu")}</button></header>`;
function render(enter){
  if(enter){UI.hidePass();if(location.hash!=="#students")UI.picked=null}
  [cur,param]=parse();
  if(!V[cur]){cur="today";param=""}
  const bare=cur==="login"||cur==="welcome";
  document.documentElement.classList.toggle("bare",bare);document.documentElement.dataset.page=cur;
  chrome();
  const main=document.getElementById("main"),x=main.scrollLeft;
  main.innerHTML=V[cur](param)||"";main.classList.toggle("enter",!!enter);
  if(enter){scrollTo(0,0);document.title=(NAV.find(n=>n[0]===(PARENT[cur]||cur))||[0,"مواعيدي"])[1]+" · مواعيدي الجديد"}
  if(V[cur].after)V[cur].after(main,!!enter,param);
}
UI.render=render;UI.go=h=>{if(location.hash==="#"+h)render(true);else location.hash=h};
addEventListener("hashchange",()=>{closeSheet(true);render(true)});
D.on(()=>{UI.theme();render();if(UI.stack.length)UI.paintSheet()});

// جوه حساب عضو: أي حاجة بتكتب بتقف هنا، والبيانات نفسها بترفض كمان
const RO=/^(add|addAt|addtoday|addon|addtime|addfor|addrow|done|miss|sdone|lmode|saveroll|savenote|clearst|mark|editlesson|copylesson|dellesson|editl|editst|editpk|renew|stopl|pause|resume|finishst|delst|fdone|fback|newevent|event|alldone|mode|theme|alerts|snd|lead|tone|empty|purge|purgeall|restoreit|backup|restorefile|password|acct|omiss|oev|oh24|addzone|delzone|mename|mephoto|tz|lnote|nadd|ndone|ndel|ncarry)$/;
function fire(ev,attr,map){
  const el=ev.target.closest(`[${attr}]`);if(!el||el.disabled)return;
  const n=el.getAttribute(attr),f=map[n];if(f&&D.viewing&&RO.test(n)){UI.roMsg();return true}if(f){f(attr==="data-in"?el.value:el.dataset.v,el,ev);return true}
}
document.addEventListener("click",ev=>{if(fire(ev,"data-a",A)&&ev.target.closest("a[data-a]"))ev.preventDefault()});
document.addEventListener("input",ev=>fire(ev,"data-in",IN));
document.addEventListener("change",ev=>{const el=ev.target.closest("[data-ch]");if(el&&IN[el.dataset.ch])IN[el.dataset.ch](el.value,el,ev)});
document.addEventListener("submit",ev=>{ev.preventDefault();const n=ev.target.dataset.submit,f=A[n];if(f&&D.viewing){UI.roMsg();return}if(f)f(null,ev.target,ev)});
document.addEventListener("keydown",ev=>{
  if(ev.key==="Escape"){if(UI.stack.length){closeSheet();ev.preventDefault()}else if(UI.moving){UI.moving=null;render()}}
  if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==="k"){ev.preventDefault();if(!UI.stack.length)A.search()}
  if(ev.key==="Tab"&&UI.stack.length){
    const f=[...document.querySelectorAll("#sheet .sheet :is(button,a[href],input,select,textarea):not([disabled])")].filter(e=>e.offsetParent);if(!f.length)return;
    const a=f[0],z=f[f.length-1],h=document.activeElement;
    if(ev.shiftKey&&(h===a||!f.includes(h))){z.focus();ev.preventDefault()}else if(!ev.shiftKey&&(h===z||!document.querySelector("#sheet").contains(h))){a.focus();ev.preventDefault()}
  }
});
A.clock=v=>{UI.refocus();if(v==="reset"){D.reset();toast("رجّعنا التجربة لأولها");UI.go("today")}else{if(D.s.clock+30>1439){toast("اليوم خلص. دوس «من الأول».");return}D.setClock(D.s.clock+ +v)}};
A.menu=()=>openSheet(()=>`${UI.shead("مواعيدي")}<div class="sbody menu"><button class="find" data-a="search">${icon("search")}دوّر على طالب أو مجموعة</button>${[["packages","الباقات","pack","فاضل كام ومين محتاج يجدد"],["events","مواعيد شخصية","bell","دكتور، اجتماع، مشوار"],["world","الساعة العالمية","globe","الساعة كام عند طلابك"],["account","الحساب والإعدادات","gear","الشكل والتنبيهات وبياناتك"],["trash","سلة المحذوفات","trash","ترجّع أي حاجة مسحتها"]].map(([r,t,i,s])=>`<a class="mrow" href="#${r}">${icon(i,24)}<span><b>${t}</b><small>${s}</small></span>${badge(r)?`<i>${badge(r)}</i>`:icon("next",18)}</a>`).join("")}</div>`,{},{label:"باقي الصفحات"});
function results(q){
  const r=D.search(q),row=(h,f,t,s)=>`<button class="lrow" data-a="${h[0]}" data-v="${h[1]}">${f}<span><b>${esc(t)}</b><small>${esc(s)}</small></span>${icon("next",18)}</button>`;
  const ss=(q?r.students:D.students().slice(0,6)).map(s=>{const n=D.nextOf(D.lessonsOf(s.id));return row(["gostudent",s.id],face(s.face),s.name,n?`${D.dayLabel(n.date)} ${D.fmt(n.time)}`:"مالوش ميعاد جاي")}).join("");
  const gs=r.lessons.map(l=>{const n=D.nextOf([l]);return n?row(["lesson",n.key],UI.lface(l),D.title(l),`${D.dayLabel(n.date)} ${D.fmt(n.time)}`):""}).join("");
  return ss+gs||`<p class="none">مفيش حد بالاسم ده. <button class="link" data-a="add">ضيف حصة لطالب جديد</button></p>`;
}
A.search=()=>openSheet(st=>`<div class="sfind">${icon("search")}<input id="q" data-in="q" placeholder="اسم الطالب أو المجموعة" autocomplete="off" value="${esc(st.q||"")}"><button class="ib" data-a="close" aria-label="إغلاق">${icon("x")}</button></div><div class="sbody" id="qres">${results(st.q||"")}</div>`,{},{label:"بحث",after:(h,s,f)=>{if(f)document.getElementById("q").focus()}});
IN.q=v=>{UI.top().st.q=v;document.getElementById("qres").innerHTML=results(v)};
A.gostudent=id=>{closeSheet(true);UI.go("student-"+id)};
A.go=v=>{closeSheet(true);UI.go(v)};

D.load();UI.theme();render(true);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",UI.theme);
new MutationObserver(()=>UI.theme()).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
let wasDesk=UI.desk();addEventListener("resize",()=>{if(UI.desk()!==wasDesk){wasDesk=UI.desk();render()}});
const sp=document.getElementById("splash");let seen=false;try{seen=sessionStorage.getItem("mw3s");sessionStorage.setItem("mw3s","1")}catch(e){}
if(seen||matchMedia("(prefers-reduced-motion: reduce)").matches)sp.remove();else{setTimeout(()=>sp.classList.add("off"),1900);setTimeout(()=>sp.remove(),2500);sp.onclick=()=>sp.remove()}
}
