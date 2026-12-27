// أدوات مشتركة: الرسم، النوافذ، الرسايل، الأصوات، والتنقل.
(function(){
"use strict";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const I={
  today:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',week:'<rect x="3" y="4.500" width="18" height="16.500" rx="3"/><path d="M3 10h18M8 2.500v4M16 2.500v4"/>',
  check:'<path d="m5 12.500 4.500 4.500L19 7.500"/>',roll:'<rect x="4" y="3.500" width="16" height="17.500" rx="3"/><path d="m8.500 12.500 2.500 2.500 4.500-5"/>',
  people:'<circle cx="9" cy="8" r="3.700"/><path d="M2.500 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M16 4.600a3.700 3.700 0 0 1 0 6.900M18 14.600c2.200.8 3.300 2.600 3.500 5.400"/>',
  pack:'<path d="m12 3 9 4.800-9 4.800-9-4.800L12 3ZM3 12.300l9 4.800 9-4.800M3 16.800l9 4.200 9-4.200"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.600 6 3.600 9S15 18 12 21c-3-3-3.600-6-3.600-9S9 6 12 3Z"/>',
  bell:'<path d="M6 9.500a6 6 0 0 1 12 0c0 5.500 2 7 2 7H4s2-1.500 2-7M10 20a2.200 2.200 0 0 0 4 0"/>',plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  next:'<path d="m14.500 5-7 7 7 7"/>',prev:'<path d="m9.500 5 7 7-7 7"/>',down:'<path d="m5 9 7 7 7-7"/>',video:'<rect x="2.500" y="6.500" width="12.500" height="11" rx="2.500"/><path d="m15 11 6.500-3.500v9L15 13"/>',
  pin:'<path d="M12 21.500s7-6.300 7-12a7 7 0 0 0-14 0c0 5.700 7 12 7 12Z"/><circle cx="12" cy="9.500" r="2.500"/>',move:'<path d="M4 8h14l-4-4M20 16H6l4 4"/>',edit:'<path d="M4 20h4L19.500 8.500a2.800 2.800 0 0 0-4-4L4 16v4Z"/>',
  trash:'<path d="M4 7h16M9.500 7V4h5v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',tune:'<path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.6"/><circle cx="9" cy="16" r="2.6"/>',gear:'<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>',
  chat:'<path d="M4 20.500 5.300 16A8.500 8.500 0 1 1 8.500 19L4 20.500Z"/>',note:'<path d="M5 3.500h14v11l-6 6H5v-17ZM13 20.500v-6h6M8.500 8.500h7M8.500 12h4"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',shield:'<path d="M12 3 4.500 6v5.500c0 4.600 3.200 8 7.500 9.500 4.300-1.500 7.500-4.900 7.500-9.500V6L12 3Z"/>',
  save:'<path d="M12 3.500v11m-4.500-4L12 15l4.500-4.500M4 16.500V20h16v-3.500"/>',up:'<path d="M12 15V4m-4.500 4L12 3.500 16.500 8M4 16.500V20h16v-3.500"/>',palette:'<path d="M12 3a9 9 0 1 0 0 18c1.600 0 2-1 1.600-2.200-.5-1.600.3-2.800 2-2.800H18c1.900 0 3-1.300 3-3.300C21 7 17 3 12 3Z"/><circle cx="8" cy="10" r=".8"/><circle cx="12.500" cy="7.500" r=".8"/><circle cx="16.500" cy="10" r=".8"/>',
  sound:'<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500H4ZM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',play:'<path d="M7 4.500v15l12-7.500-12-7.500Z"/>',out:'<path d="M14 4h6v16h-6M4 12h11m-3.500-4 4 4-4 4" transform="matrix(-1 0 0 1 24 0)"/>',copy:'<rect x="8" y="8" width="12" height="12.500" rx="2.500"/><path d="M16 8V4H4v12h4"/>',camera:'<path d="M3 8h4l1.500-3h7L17 8h4v12H3V8Z"/><circle cx="12" cy="13.500" r="3.500"/>',
  cal2:'<rect x="3" y="4.500" width="18" height="16.500" rx="3"/><path d="M8 2.500v4M16 2.500v4M12 10v6M9 13h6"/>',undo:'<path d="M9 7 4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2"/>',more:'<circle cx="5" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="19" cy="12" r="1.200"/>'
};
const icon=(n,s)=>`<svg class="ic" viewBox="0 0 24 24" width="${s||22}" height="${s||22}" aria-hidden="true">${I[n]||""}</svg>`;
const LOGO='<svg class="logo" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 4a18 18 0 1 0 18 18"/><path d="M22 12v10l7 4"/><path stroke="var(--gold2)" d="m29 10 3.500 3.500L40 6"/><circle cx="22" cy="22" r="2.400" fill="var(--gold2)" stroke="none"/></svg>';
const art=f=>f&&f.photo?`<img class="bust photo" src="${esc(f.photo)}" alt="">`:Faces.svg(f||{});
const tint=f=>`--c:${Faces.color(f)[0]};--c2:${Faces.color(f)[1]}`;
const tintKey=k=>`--c:${Faces.color({color:k})[0]};--c2:${Faces.color({color:k})[1]}`;
const face=(f,cls)=>`<span class="face ${cls||""}" style="${tint(f)}">${art(f)}</span>`;
// وش الحصة: طالب واحد، أو لحد 3 وشوش للمجموعة
function lface(l,cls){const fs=D.lessonFaces(l);return fs.length<2?face(fs[0],cls):`<span class="face multi m${Math.min(3,fs.length)} ${cls||""}" style="${tintKey(D.lessonColor(l))}">${fs.slice(0,3).map(art).join("")}</span>`}
const seg=(name,opts,val,extra)=>`<div class="seg" role="radiogroup" ${extra||""}>${opts.map(([v,t])=>`<button type="button" role="radio" aria-checked="${String(v)===String(val)}" data-a="${name}" data-v="${esc(v)}">${t}</button>`).join("")}</div>`;
const chip=(a,v,t,on,cls)=>`<button type="button" class="chip ${cls||""}" aria-pressed="${!!on}" data-a="${a}" data-v="${esc(v)}">${t}</button>`;
const sw=(a,on,label)=>`<button type="button" class="switch" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" data-a="${a}"><i></i></button>`;

/* ---------- الأصوات: للحظات المهمة بس ---------- */
const AU={};
function sound(n){if(!D.s.settings.sounds)return;try{const a=AU[n]||(AU[n]=new Audio("assets/sounds/"+n+".mp3"));a.currentTime=0;a.volume=.6;a.play().catch(()=>{})}catch(e){}}
let ring=null;
function alarm(n){try{if(ring)ring.pause();ring=new Audio("assets/alarms/"+n+".mp3");ring.play().catch(()=>{})}catch(e){}}

/* ---------- رسالة تحت، ومعاها تراجع ---------- */
let tt=0;
function toast(text,opt){
  const o=opt||{},el=document.getElementById("toast");
  el.innerHTML=`<span>${esc(text)}</span>${o.act?`<button data-a="toastact">${esc(o.act)}</button>`:""}${o.undo?`<button data-a="undo">تراجع</button>`:""}`;
  UI.toastFn=o.fn||null;el.classList.remove("on");void el.offsetWidth;el.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>el.classList.remove("on"),o.act||o.undo?7000:3500);
}

/* ---------- النوافذ ---------- */
const stack=[];
let lastFocus=null;
function openSheet(render,st,opt){document.getElementById("toast").classList.remove("on");
  if(!stack.length)lastFocus=document.activeElement;
  stack.push({render,st:st||{},opt:opt||{}});paintSheet(true);
}
const top=()=>stack[stack.length-1];
function paintSheet(fresh){
  const host=document.getElementById("sheet"),t=top();
  if(!t){host.className="";document.documentElement.classList.remove("locked");
    const old=host.firstElementChild;if(old){host.className="closing";setTimeout(()=>{if(!stack.length){host.innerHTML="";host.className=""}},220)}
    if(lastFocus&&lastFocus.isConnected)lastFocus.focus({preventScroll:true});return}
  const body=host.querySelector(".sbody"),y=!fresh&&body?body.scrollTop:0;
  const ae=!fresh&&document.activeElement&&host.contains(document.activeElement)?document.activeElement:null,aid=ae&&ae.id,pos=aid&&ae.selectionStart,key=ae&&ae.dataset.a?`[data-a="${ae.dataset.a}"]${ae.dataset.v!==undefined?`[data-v="${CSS.escape(ae.dataset.v)}"]`:""}`:"";
  host.innerHTML=`<div class="veil" data-a="close"></div><section class="sheet ${t.opt.cls||""}" role="dialog" aria-modal="true" aria-label="${esc(t.opt.label||"نافذة")}" tabindex="-1">${t.render(t.st)}</section>`;
  host.className="on"+(fresh?" fresh":"");document.documentElement.classList.add("locked");
  const nb=host.querySelector(".sbody");if(nb)nb.scrollTop=y;
  let foc=aid?document.getElementById(aid):key?host.querySelector(key):null;
  if(foc){foc.focus({preventScroll:true});if(pos!=null&&foc.setSelectionRange)try{foc.setSelectionRange(pos,pos)}catch(e){}}
  else if(fresh)host.querySelector(".sheet").focus({preventScroll:true});
  if(t.opt.after)t.opt.after(host,t.st,fresh);
}
function closeSheet(all){if(all)stack.length=0;else stack.pop();paintSheet(!!stack.length)}
const shead=(t,sub)=>`<header class="shead"><button class="ib" data-a="close" aria-label="إغلاق">${icon("x")}</button><div><h2>${t}</h2>${sub?`<p>${sub}</p>`:""}</div></header>`;

function confirm(title,text,yes,fn,danger){
  openSheet(()=>`<div class="ask"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btns"><button class="btn ${danger?"bad":""}" data-a="yes">${esc(yes)}</button><button class="btn ghost" data-a="close">رجوع</button></div></div>`,{},{cls:"small",label:title});
  UI.yes=()=>{closeSheet();fn()};
}

/* ---------- الملفات ---------- */
let dl=null;try{window.claude&&window.claude.use("downloads").then(x=>dl=x).catch(()=>{})}catch(e){}
async function saveFile(name,data,type){
  const blob=new Blob([data],{type:type||"text/plain"});
  if(dl){try{await dl.save({filename:name,data:blob});return true}catch(e){return false}}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);return true;
}
async function copy(t){try{await navigator.clipboard.writeText(t);toast("اتنسخت")}catch(e){toast("المتصفح منع النسخ. حدّد النص وانسخه بإيدك.")}}

/* ---------- المظهر ---------- */
function theme(){
  const st=D.s.settings,t=MW_THEMES.find(x=>x.id===st.theme)||MW_THEMES[0],r=document.documentElement;
  const forced=r.dataset.theme,dark=st.mode==="dark"||(st.mode==="auto"&&(forced?forced==="dark":matchMedia("(prefers-color-scheme: dark)").matches));
  const v=dark?t.D:t.L;for(const k in v)r.style.setProperty("--"+k,v[k]);
  r.style.setProperty("--ink2",t.L.ink2);if(dark)r.style.setProperty("--card",`color-mix(in srgb,${t.L.ink2} 42%,#0c0f14)`);r.dataset.mode=dark?"dark":"light";r.style.colorScheme=dark?"dark":"light";
}

const A={close:()=>closeSheet(),yes:()=>UI.yes&&UI.yes(),undo:()=>{if(D.undoLast()){sound("undo");toast("رجعت زي ما كانت")}},toastact:()=>{const f=UI.toastFn;document.getElementById("toast").classList.remove("on");if(f)f()}};
const IN={},V={};
const desk=()=>matchMedia("(min-width:1000px)").matches;
window.UI={esc,icon,LOGO,art,tint,tintKey,face,lface,seg,chip,sw,sound,alarm,toast,openSheet,closeSheet,paintSheet,top,stack,shead,confirm,saveFile,copy,theme,A,IN,V,desk,yes:null,toastFn:null};
})();
