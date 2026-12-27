// الجدول: جدول الأسبوع (أيام × مواعيد، وعلامة + في كل خانة فاضية)، والشهر.
{
const {esc,icon,art,lface,tintKey,seg,A,V,toast,sound,desk}=UI;
let ws=null,view="week",ym=null,pickd=null,extra=[],dirn=0;
const base=()=>ws||(ws=D.weekStart(D.today()));
const rangeText=a=>{const b=D.addDays(a,6);return a.slice(0,7)===b.slice(0,7)?`${D.dayNum(a)} – ${D.dateLabel(b)}`:`${D.dateLabel(a)} – ${D.dateLabel(b)}`};
function cell(o,mv){
  const l=o.lesson,fs=D.lessonFaces(l).slice(0,3);
  return `<button class="cl ${o.state} ${mv&&mv.key===o.key?"lift":""} ${UI.flash===l.id?"flash":""}" draggable="true" data-dk="${esc(o.key)}" data-a="lesson" data-v="${esc(o.key)}" style="${tintKey(D.lessonColor(l))}" aria-label="${esc(D.title(l))}، ${D.DAYS[D.dow(o.date)]} ${D.range(o)}"><span class="people n${fs.length}">${fs.map(art).join("")}</span><b>${esc(desk()?D.shortTitle(l):D.shortTitle(l).replace(/^(المستوى|مجموعة|حلقة|فصل) (?=.)/,""))}</b><small>${D.durLabel(o.dur)}</small>${o.state==="done"||o.state==="auto"?`<i>${icon("check",15)}</i>`:o.state==="pending"?`<i class="q">؟</i>`:""}</button>`;
}
function week(){
  const a=base(),days=Array.from({length:7},(_,i)=>D.addDays(a,i)),t=D.today(),mv=UI.moving,by={};
  const hm=D.s.settings.hideMiss,he=D.s.settings.hideEv;for(const d of days)for(const o of D.occ(d))if(!(hm&&o.state==="miss"))(by[d+"|"+o.time]=by[d+"|"+o.time]||[]).push(o);
  const evs=he?[]:days.flatMap(D.eventsOn);for(const e of evs)(by[e.date+"|"+e.time]=by[e.date+"|"+e.time]||[]).push({ev:e});
  let times=[...new Set([...Object.keys(by).filter(k=>k.includes("|")).map(k=>k.split("|")[1]),...evs.map(e=>e.time),...extra])].sort();if(!times.length)times=["16:00","17:00","18:00"];
  const nm=D.now().min,nowRow=times.findIndex(x=>D.toMin(x)>nm);
  return `<div class="wk ${mv?"moving":""} ${dirn>0?"fromn":dirn<0?"fromp":""}" role="table" aria-label="جدول الأسبوع"><div class="wr hd" role="row"><span role="columnheader"></span>${days.map(d=>`<button role="columnheader" class="${d===t?"now":""} ${d<t?"old":""}" data-a="wday" data-v="${d}"><small>${desk()?D.DAYS[D.dow(d)]:D.DAYS_S[D.dow(d)]}</small><b>${D.dayNum(d)}</b></button>`).join("")}</div>
  ${times.map((x,i)=>`${days.includes(t)&&i===nowRow?`<div class="nowl" aria-hidden="true"><span>${D.fmt(nm)}</span></div>`:""}<div class="wr" role="row"><span class="wt" role="rowheader"><b>${D.fmt(x,true)}</b><small>${D.ap(x)}</small></span>${days.map(d=>{const c=by[d+"|"+x]||[];return `<div class="wc ${d===t?"now":""}" role="cell" data-drop="${d}|${x}">${c.map(o=>o.ev?`<button class="cl evc" data-a="event" data-v="${o.ev.id}">${icon("bell",18)}<b>${esc(o.ev.title)}</b></button>`:cell(o,mv)).join("")}${c.length?"":`<button class="emp" data-a="${mv?"dropat":"addAt"}" data-v="${d}|${x}" aria-label="${mv?"انقل هنا":"إضافة حصة"}، ${D.DAYS[D.dow(d)]} ${D.fmt(x)}">${icon("plus",18)}</button>`}</div>`}).join("")}</div>`).join("")}
  <button class="addt" data-a="addtime">${icon("plus",18)}ساعة مش في الجدول</button></div>`;
}
function month(){
  const m=ym||(ym=D.today().slice(0,7)),a=m+"-01",s=D.monthStats(m),t=D.today(),first=D.weekStart(a),by={};
  for(const o of s.list)(by[o.date]=by[o.date]||[]).push(o);
  const cells=[];for(let d=first;d<=s.b||D.dow(d)!==0;d=D.addDays(d,1))cells.push(d);
  if(!pickd||pickd.slice(0,7)!==m)pickd=t.slice(0,7)===m?t:a;
  const L=D.occ(pickd),ev=D.eventsOn(pickd);
  return `<div class="mo"><div class="mg"><div class="mh">${D.DAYS_S.map(x=>`<span>${x}</span>`).join("")}</div><div class="mc">${cells.map(d=>{const l=by[d]||[],out=d.slice(0,7)!==m;return `<button class="${out?"out":""} ${d===t?"now":""} ${d<t?"old":""}" aria-pressed="${d===pickd}" ${out?"disabled":""} data-a="mpick" data-v="${d}" aria-label="${D.DAYS[D.dow(d)]} ${D.dateLabel(d)}، ${D.lessonsN(l.length)}"><b>${D.dayNum(d)}</b>${out?"":`<span class="mf">${l.slice(0,3).map(o=>lface(o.lesson,"s24 "+o.state)).join("")}${l.length>3?`<em>+${l.length-3}</em>`:""}</span>`}</button>`}).join("")}</div></div>
  <aside class="md"><h2>${D.dayLabel(pickd)}${Math.abs(D.diffDays(t,pickd))<2?"":`، ${D.dateLabel(pickd)}`}</h2>${L.length||ev.length?`<ol class="rows">${L.map(o=>UI.row(o)).join("")}${ev.map(UI.evRow).join("")}</ol>`:`<p class="none">مفيش حصص.</p>`}<button class="addrow" data-a="addon" data-v="${pickd}">${icon("plus",20)}حصة في اليوم ده</button><p class="msum">${s.held.length?`${D.MONTHS[+m.slice(5)-1]}: ${D.lessonsN(s.held.length)} اتدرست (${D.durLabel(s.minutes)})${s.miss.length?`، و${s.miss.length} ماحصلتش`:""}`:""}</p></aside></div>`;
}
V.schedule=()=>{
  const w=view==="week",t=D.today(),mv=UI.moving&&D.find(UI.moving.key);if(UI.moving&&!mv)UI.moving=null;
  const m=ym||t.slice(0,7),isNow=w?base()===D.weekStart(t):m===t.slice(0,7);
  return `<header class="ptop sch"><div><h1>${w?rangeText(base()):`${D.MONTHS[+m.slice(5)-1]} ${m.slice(0,4)}`}</h1></div><div class="tools">${isNow?"":`<button class="btn sm ghost" data-a="wnow">${w?"الأسبوع ده":"الشهر ده"}</button>`}<button class="ib" data-a="wopts" aria-label="عرض الجدول">${icon("tune")}</button><button class="ib" data-a="wgo" data-v="-1" aria-label="اللي قبله">${icon("prev")}</button><button class="ib" data-a="wgo" data-v="1" aria-label="اللي بعده">${icon("next")}</button>${seg("wview",[["week","أسبوع"],["month","شهر"]],view)}</div><button class="ib only-p" data-a="menu" aria-label="باقي الصفحات">${icon("menu")}</button></header>
  ${w?week():month()}${mv?`<div class="mvbar" role="status"><span><b>${esc(D.shortTitle(mv.lesson))}</b> دوس على المكان الجديد</span>${mv.lesson.once?"":seg("mvweek",[["0","المرة دي"],["1","كل أسبوع"]],UI.moving.weekly)}<button class="btn sm ghost" data-a="mvstop">إلغاء</button></div>`:""}`;
};
V.schedule.after=(m,enter)=>{
  if(dirn)dirn=0;
  if(UI.flash){const f=m.querySelector(".flash");if(f)f.scrollIntoView({block:"center",behavior:"smooth"});const id=UI.flash;setTimeout(()=>{if(UI.flash===id)UI.flash=null},1800)}
  // على الكمبيوتر: اسحب الحصة وحطها في أي خانة فاضية
  m.querySelectorAll("[data-dk]").forEach(e=>{e.addEventListener("dragstart",v=>{v.dataTransfer.setData("text/plain",e.dataset.dk);v.dataTransfer.effectAllowed="move";setTimeout(()=>m.querySelector(".wk").classList.add("moving"),0)});e.addEventListener("dragend",()=>{const w=m.querySelector(".wk");if(w&&!UI.moving)w.classList.remove("moving")})});
  m.querySelectorAll("[data-drop]").forEach(c=>{if(!c.querySelector(".emp"))return;c.addEventListener("dragover",v=>{v.preventDefault();c.classList.add("over")});c.addEventListener("dragleave",()=>c.classList.remove("over"));c.addEventListener("drop",v=>{v.preventDefault();const k=v.dataTransfer.getData("text/plain");if(k&&D.find(k))place(k,c.dataset.drop,"0",true)})});
  const w=m.querySelector(".wk");if(w&&!desk()){let x=0,y=0;w.addEventListener("touchstart",e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});w.addEventListener("touchend",e=>{const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*2)A.wgo(dx>0?"1":"-1")},{passive:true})}
};
function place(key,to,weekly,drag){
  const [d,t]=to.split("|"),o=D.find(key);if(!o)return;
  UI.moving=null;D.move(key,d,t,weekly==="1");sound("save");UI.refocus();
  toast(`${D.shortTitle(o.lesson)} بقت ${D.DAYS[D.dow(d)]} ${D.fmt(t)}${weekly==="1"?" كل أسبوع":" المرة دي بس"}`,{undo:1,...(drag&&!o.lesson.once&&!o.moved?{act:"خليها كل أسبوع",fn:()=>{D.undoLast();D.move(key,d,t,true)}}:{})});
}
A.dropat=v=>place(UI.moving.key,v,UI.moving.weekly);
A.mvweek=v=>{UI.moving.weekly=v;UI.render()};A.mvstop=()=>{UI.moving=null;UI.render()};
A.wgo=v=>{dirn=+v;if(view==="week")ws=D.addDays(base(),7*v);else{const m=ym||D.today().slice(0,7);ym=D.addDays(m+"-01",v>0?32:-1).slice(0,7)}UI.render()};
A.wnow=()=>{ws=null;ym=null;UI.render()};A.wview=v=>{once=false;view=v;if(v==="month")ym=D.addDays(base(),3).slice(0,7);UI.render()};
A.wday=v=>{view="month";ym=v.slice(0,7);pickd=v;UI.render()};A.mpick=v=>{pickd=v;UI.render();if(!desk())document.querySelector(".md").scrollIntoView({behavior:"smooth",block:"nearest"})};
let once=false;addEventListener("hashchange",()=>{if(once&&location.hash!=="#schedule"){once=false;view="week";ws=null}});
UI.showDay=v=>{once=true;view="month";ym=v.slice(0,7);pickd=v;if(location.hash==="#schedule")UI.render();else UI.go("schedule")};
A.addon=v=>UI.openAdd({date:v});
A.addtime=()=>UI.openAdd({date:base()>D.today()?base():D.today()});
UI.showWeek=(d,id)=>{view="week";ws=D.weekStart(d);UI.flash=id;if(location.hash==="#schedule")UI.render();else UI.go("schedule")};
}
