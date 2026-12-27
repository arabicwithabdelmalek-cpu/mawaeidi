// شاشة اليوم: حصة واحدة كبيرة قدامك، والسؤال بتاعها، وتحتها باقي يومك.
{
const {esc,icon,art,tint,tintKey,face,lface,A,V,toast,sound,desk}=UI;
let sel=null,auto=true,shown=null,lock=0;
const scene=m=>m<11*60?"dawn":m<16*60?"noon":m<18.5*60?"sunset":"night";
// الحصة اللي محتاجاك دلوقتي: الشغالة، وبعدين اللي خلصت من غير تسجيل، وبعدين الجاية
function focus(list){return list.find(o=>o.state==="live")||list.find(o=>o.state==="pending")||list.find(o=>o.state==="soon")||null}
UI.record=(key,quiet)=>{
  const o=D.find(key);if(!o)return;
  if(o.lesson.studentType==="group"){UI.openLesson(key,"roll");return}
  auto=true;D.setStatus(key,"completed");sound("present");
  const t=D.occ(D.today()).filter(x=>x.lesson.role!=="learn");
  if(o.date===D.today()&&t.length&&!focus(t)){sound("alldone")}
  toast(`${D.shortTitle(o.lesson)}: اتدرست`,{undo:1,act:"وقفتوا فين؟",fn:()=>UI.openLesson(key,"note")});
};
A.done=v=>UI.record(v);
A.miss=v=>UI.openLesson(v,"miss");
A.lesson=v=>UI.openLesson(v);
A.pick=v=>{if(desk()){sel=v;auto=false;slideTo(v,true)}else UI.openLesson(v)};
A.step=v=>{const s=[...document.querySelectorAll(".slide")],i=s.findIndex(x=>x.dataset.k===sel);const n=s[i+ +v];if(n){auto=false;sel=n.dataset.k;slideTo(sel,true)}};
A.addAt=v=>{const[d,t]=v.split("|");UI.openAdd({date:d,time:t})};
function status(o){
  const n=D.now().min;
  if(o.state==="live")return `شغالة، فاضل ${D.durLabel(o.end-n)}`;
  if(o.state==="pending")return o.lesson.studentType==="group"?"خلصت. مين حضر؟":"خلصت. اتدرست؟";
  if(o.state==="soon")return D.inWords(o.start-n);
  if(o.state==="miss")return "ماحصلتش"+(o.rec.reason?`، ${o.rec.reason}`:"");
  return "اتدرست";
}
function buttons(o){
  const l=o.lesson,det=`<button class="hb" data-a="lesson" data-v="${o.key}">التفاصيل</button>`;
  if(o.state==="pending")return l.studentType==="group"?`<button class="hb main" data-a="lesson" data-v="${o.key}">${icon("roll")}سجّل الحضور</button><button class="hb" data-a="miss" data-v="${o.key}">ماحصلتش</button>`:`<button class="hb main" data-a="done" data-v="${o.key}">${icon("check")}اتدرست</button><button class="hb" data-a="miss" data-v="${o.key}">ماحصلتش</button>`;
  if((o.state==="live"||o.state==="soon")&&l.link)return `<a class="hb main" href="${esc(l.link)}" target="_blank" rel="noopener">${icon("video")}ادخل الحصة</a>${det}`;
  if(o.state==="live"||o.state==="soon")return `<button class="hb main" data-a="lesson" data-v="${o.key}">${l.place==="حضوري"||D.viewing?"تفاصيل الحصة":"ضيف رابط الحصة"}</button>`;
  return `${det}`;
}
function slide(o){
  const l=o.lesson,fs=D.lessonFaces(l).slice(0,4),note=D.lastNote(l,o.key),mine=o.rec.note;
  return `<article class="slide ${o.state} ${fs.length>1?"grp":""}" data-k="${esc(o.key)}" style="${tintKey(D.lessonColor(l))};--scene:url(assets/time-${scene(o.start)}-m.webp)">
  <div class="people n${fs.length}">${fs.map(art).join("")}</div>
  <div class="say"><p class="when"><span>${status(o)}</span></p><h2>${esc(D.title(l))}</h2><p class="meta">${D.range(o)}${l.place?` · ${esc(l.place==="حضوري"?"حضوري":l.place)}`:""}${l.studentType==="group"?` · ${D.studentsN(l.studentIds.length)}`:""}</p>
  ${mine?`<p class="last">${esc(mine)}</p>`:note&&(o.state==="soon"||o.state==="live")?`<p class="last"><b>آخر مرة</b> ${esc(note)}</p>`:""}</div>
  <div class="hbs">${buttons(o)}</div>${o.state==="done"||o.state==="auto"?`<span class="stamp">${icon("check",40)}</span>`:""}</article>`;
}
function finish(list){
  const t=list.filter(o=>o.lesson.role!=="learn"),held=t.filter(o=>o.state==="done"||o.state==="auto"),fs=[...new Map(t.flatMap(o=>D.members(o.lesson)).map(s=>[s.id,s])).values()].slice(0,desk()?7:5),nx=D.nextOf(D.lessons());
  if(!D.lessons().length)return `<article class="slide fin grp" data-k="fin" style="--c:var(--ink);--c2:var(--ink2);--scene:url(assets/time-dawn-m.webp)"><div class="people n3">${["hijab","short","cap"].map((k,i)=>art(Faces.make(k,["pine","slate","ochre"][i],i+3))).join("")}</div><div class="say"><p class="when"><span>أهلًا ${esc(D.s.settings.name)}</span></p><h2>ضيف أول حصة</h2><p class="meta">اكتب اسم الطالب واختار الميعاد، والباقي علينا.</p></div><div class="hbs"><button class="hb main" data-a="add">${icon("plus")}أول حصة</button></div></article>`;
  const h=held.reduce((m,o)=>m+o.dur,0);
  return `<article class="slide fin grp" data-k="fin" style="--c:var(--ink);--c2:var(--ink2);--scene:url(assets/time-night-m.webp)"><div class="people all n${fs.length}">${fs.map(s=>art(s.face)).join("")}</div><div class="say"><p class="when"><span>${t.length?"خلصت يومك":"النهارده فاضي"}</span></p><h2>${t.length?(held.length?`${D.lessonsN(held.length)}`:"مفيش حصص اتدرست"):"مفيش حصص"}</h2><p class="meta">${held.length?D.durLabel(h)+" تدريس. ":""}${nx?`الجاية ${D.dayLabel(nx.date)} ${D.fmt(nx.time)}، ${esc(D.shortTitle(nx.lesson))}`:"مفيش حصص جاية"}</p></div><div class="hbs"><button class="hb main" data-a="go" data-v="schedule">شوف الجدول</button><button class="hb" data-a="add">+ حصة</button></div></article>`;
}
UI.timeCell=o=>`<time><b>${D.fmt(o.time,true)}</b><small>${D.ap(o.time)}</small></time>`;
UI.trail=o=>{
  if(o.state==="pending")return `<button class="tick" data-a="done" data-v="${esc(o.key)}" aria-label="${esc(D.title(o.lesson))}: ${o.lesson.studentType==="group"?"سجّل الحضور":"اتدرست"}">${icon(o.lesson.studentType==="group"?"roll":"check",24)}</button>`;
  if(o.state==="done"||o.state==="auto")return `<span class="tick on" title="اتدرست">${icon("check",22)}</span>`;
  if(o.state==="miss")return `<span class="tag bad">ماحصلتش</span>`;
  if(o.state==="live")return `<span class="tag live">شغالة</span>`;
  return "";
};
UI.row=(o,opt)=>{const x=opt||{},l=o.lesson,sub=[x.date?D.dayLabel(o.date)+" "+D.dateLabel(o.date):"",D.durLabel(o.dur),l.place,o.moved?"متنقلة":""].filter(Boolean).join(" · ");
  return `<li class="row ${o.state} ${x.on?"on":""}" data-rk="${esc(o.key)}" style="${tintKey(D.lessonColor(l))}"><button class="rmain" data-a="${x.a||"lesson"}" data-v="${esc(o.key)}">${UI.timeCell(o)}${lface(l)}<span class="rt"><b>${esc(D.title(l))}</b><small>${esc(sub)}</small></span></button>${UI.trail(o)}</li>`};
function slideTo(k,smooth){
  const tr=document.querySelector(".track"),s=tr&&[...tr.children].find(x=>x.dataset.k===k);if(!s)return;
  tr.scrollTo({left:s.offsetLeft-tr.offsetLeft,behavior:smooth?"smooth":"instant"});mark(k);
}
function mark(k){document.querySelectorAll("[data-rk]").forEach(r=>r.classList.toggle("on",r.dataset.rk===k));
  document.querySelectorAll(".pips i").forEach(p=>p.classList.toggle("on",p.dataset.p===k))}
V.today=()=>{
  const t=D.today(),list=D.occ(t),ev=D.eventsOn(t),old=D.pending().filter(o=>o.date!==t);
  const f=focus(list),end=!f,keys=[...list.map(o=>o.key),...(end?["fin"]:[])];
  if(auto||!keys.includes(sel))sel=end?"fin":f.key;
  const items=[...list.map(o=>[D.toMin(o.time),UI.row(o,{a:"pick",on:o.key===sel})]),...ev.map(e=>[D.toMin(e.time),`<li class="row ev"><button class="rmain" data-a="event" data-v="${e.id}">${UI.timeCell(e)}<span class="face evf">${icon("bell",24)}</span><span class="rt"><b>${esc(e.title)}</b><small>${esc(["موعد شخصي",e.place].filter(Boolean).join(" · "))}</small></span></button></li>`])].sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join("");
  return `<div class="today"><section class="stage" aria-label="الحصة اللي قدامك"><header class="stop"><span>${D.DAYS[D.dow(t)]} ${D.dateLabel(t)}</span><button class="ib" data-a="search" aria-label="بحث">${icon("search")}</button><button class="ib only-p" data-a="menu" aria-label="باقي الصفحات">${icon("menu")}</button></header>
  <div class="track" tabindex="0" aria-label="حصص اليوم، اسحب أو استخدم الأسهم">${list.map(slide).join("")}${end?finish(list):""}</div>
  ${keys.length>1?`<div class="pips" aria-hidden="true">${keys.map(k=>`<i data-p="${esc(k)}" class="${k===sel?"on":""}"></i>`).join("")}</div><button class="arr prev only-d" data-a="step" data-v="-1" aria-label="الحصة اللي قبلها">${icon("prev",26)}</button><button class="arr next only-d" data-a="step" data-v="1" aria-label="الحصة اللي بعدها">${icon("next",26)}</button>`:""}</section>
  <section class="day"><header class="dh"><h1>${list.length?D.lessonsN(list.length)+" النهارده":"النهارده"}</h1></header>${items?`<ol class="rows">${items}</ol>`:`${UI.ill("all-done.webp")}<p class="none">يومك فاضي. ارتاح، أو ضيف حصة.</p>`}
  <button class="addrow" data-a="addtoday">${icon("plus",20)}حصة أو موعد النهارده</button>
  ${old.length?`<button class="nudge" data-a="go" data-v="attendance"><b>${D.lessonsN(old.length)} من الأيام اللي فاتت</b><span>لسه متسجلتش</span>${icon("next",18)}</button>`:""}${D.lessons().length?UI.todayExtras():""}</section></div>`;
};
A.addtoday=()=>UI.openAdd({date:D.today()});
V.today.after=(m,enter)=>{
  if(enter){auto=true}
  const tr=m.querySelector(".track");let tm;
  // بعد التسجيل: الختم يبان على الحصة، وبعدين نتحرك للي بعدها
  const from=!enter&&shown!==sel&&[...tr.children].find(x=>x.dataset.k===shown);
  clearTimeout(lock);lock=0;
  if(from){slideTo(shown,false);mark(sel);from.classList.add("just");lock=setTimeout(()=>{lock=0;slideTo(sel,!matchMedia("(prefers-reduced-motion: reduce)").matches)},750)}
  else{slideTo(sel,false);requestAnimationFrame(()=>{if(!lock)slideTo(sel,false)})}
  shown=sel;
  tr.addEventListener("scroll",()=>{clearTimeout(tm);tm=setTimeout(()=>{if(lock)return;const r=tr.getBoundingClientRect(),c=[...tr.children].sort((a,b)=>Math.abs(a.getBoundingClientRect().left-r.left)-Math.abs(b.getBoundingClientRect().left-r.left))[0];if(c&&c.dataset.k!==sel){sel=shown=c.dataset.k;auto=false;mark(sel)}},90)},{passive:true});
  tr.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"){A.step(1);e.preventDefault()}if(e.key==="ArrowRight"){A.step(-1);e.preventDefault()}});
};
// بعد أي تسجيل بنرجع نقف على الحصة اللي محتاجاك
UI.refocus=()=>{auto=true};
}
