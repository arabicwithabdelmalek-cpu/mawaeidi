/* مواعيدي — الشاشات المبنية من التصميم من الأول (الطلاب، الحضور، الحساب).
   كل شاشة هنا بترسم واجهتها بنفسها وتخفي الشاشة القديمة تحتها، وبتستخدم نفس البيانات ونفس دوال الحفظ القديمة. */
(function(){
"use strict";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const rdOn=()=>document.documentElement.classList.contains("rd");
const I={
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  addUser:'<circle cx="10" cy="8" r="3.5"/><path d="M4 20a6 6 0 0 1 12 0M19 8v6M16 11h6"/>',
  more:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  chev:'<path d="m15 6-6 6 6 6"/>',
  back:'<path d="m9 6 6 6-6 6"/>',
  check:'<path d="m5 12 5 5 9-10"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>',
  plus:'<path d="M12 5v14M5 12h14"/>'
};
const svg=(n,s=20,w=2)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const feel=n=>{try{window.MawaeidiFeel&&window.MawaeidiFeel.play(n)}catch{}};
const norm=s=>String(s||"").replace(/[ً-ْـ]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").trim().toLowerCase();
function addDays(key,n){const d=new Date(key+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function fmtTime(t){try{return fmt(t)}catch{return t}}
function dayWord(key,today){
  if(key===today)return "اليوم";
  if(key===addDays(today,1))return "بكرة";
  try{return dayNameForDateKey(key)}catch{return key}
}

/* ================= الطلاب ================= */
let stFilter="all",stQuery="",stOpenGroup="",nudgeOff=false;
function lessonsList(){try{return Array.isArray(lessons)?lessons:[]}catch{return []}}
function studentKind(s){
  if(/مجموع/.test(s.study_type||"")&&s.study_group)return "grp";
  if(s.institute)return "ctr";
  return "ind";
}
function matchLessons(entry){
  const all=lessonsList().filter(l=>l.type!=="learn");
  if(entry.kind==="grp"){const g=norm(entry.group);return all.filter(l=>l.studentType==="group"&&norm(l.name).includes(g))}
  const first=norm(entry.first),full=norm(entry.name);
  return all.filter(l=>{
    if(l.studentType==="group")return false;
    const n=norm(l.name);
    if(entry.kind==="ctr"&&l.lessonSource==="center"&&entry.institute&&norm(l.centerName).includes(norm(entry.institute))&&(n.includes(first)||!first))return true;
    return n===full||(first&&(n===first||n.startsWith(first+" ")||n.includes(full)));
  });
}
function lessonStats(list){
  const today=currentDateKey();let next=null,held=0,missed=0,cancelledMonth=0,lastCancel="";
  if(!list.length)return {next,pct:null,cancelledMonth,lastCancel};
  for(let i=0;i<15&&!next;i++){
    const key=addDays(today,i);
    const occ=datedOccurrencesForDate(key,list).filter(o=>!occurrenceIsInactive(o)&&!(i===0&&occurrenceHasEnded(o)));
    if(occ.length)next={date:key,time:occ[0].time};
  }
  const month=today.slice(0,7);
  for(let i=1;i<=31;i++){
    const key=addDays(today,-i+1);
    datedOccurrencesForDate(key,list).forEach(o=>{
      if(!occurrenceHasEnded(o))return;
      const st=occurrenceStatus(o);
      if(st==="completed"||st==="free")held++;
      else if(st==="cancelled_counted"||st==="cancelled_unpaid"){missed++;if(key.startsWith(month)){cancelledMonth++;if(!lastCancel||key>lastCancel)lastCancel=key}}
    });
  }
  const total=held+missed;
  return {next,pct:total?Math.round(held/total*100):null,cancelledMonth,lastCancel};
}
function studentEntries(){
  const ws=typeof studentsWorkspace!=="undefined"?studentsWorkspace:null;
  const raw=ws&&ws.list?ws.list():[];
  const groups=new Map(),entries=[];
  raw.forEach(s=>{
    const kind=studentKind(s);
    const former=/سابق/.test(s.status||""),paused=/متوقف/.test(s.status||"");
    if(kind==="grp"){
      const key=norm(s.study_group);
      if(!groups.has(key)){const g={kind:"grp",id:"g:"+key,name:"مجموعة «"+s.study_group+"»",group:s.study_group,members:[],country:new Set()};groups.set(key,g);entries.push(g)}
      const g=groups.get(key);g.members.push(s);if(s.countryName&&s.country)g.country.add(s.countryName);
      return;
    }
    entries.push({kind,id:s.id,name:s.name,first:s.first_name||"",institute:s.institute||"",student:s,former,paused});
  });
  entries.forEach(e=>{
    if(e.kind==="grp"){
      const active=e.members.filter(m=>!/سابق/.test(m.status||""));
      e.former=!active.length;e.paused=false;
      e.meta=["مجموعة",active.length+" "+(active.length===1?"طالب":active.length===2?"طالبين":"طلاب"),...[...e.country].slice(0,2)].join(" · ");
      e.initial=String(active.length||e.members.length);
    }else{
      const s=e.student;
      e.meta=[e.kind==="ctr"?(s.institute||"جهة"):"فردي",s.country?s.countryName:"",s.current_level||""].filter(Boolean).join(" · ");
      e.initial=(s.first_name||s.name||"؟").trim().charAt(0);
      e.photo=s.photo_url||"";
    }
    e.stats=lessonStats(matchLessons(e));
  });
  const today=currentDateKey();
  const rank=e=>e.former?3:e.paused?2:e.stats.next?0:1;
  entries.sort((a,b)=>rank(a)-rank(b)||(a.stats.next&&b.stats.next?(a.stats.next.date+a.stats.next.time).localeCompare(b.stats.next.date+b.stats.next.time):0)||a.name.localeCompare(b.name,"ar"));
  entries.today=today;
  return entries;
}
function nextText(e,today){
  if(e.former)return {t:"طالب سابق",c:"var(--rd-muted)"};
  if(e.paused)return {t:"متوقف مؤقتًا",c:"var(--rd-bad)"};
  if(!e.stats.next)return {t:"مفيش حصة الأسبوعين الجايين",c:"var(--rd-muted)"};
  const n=e.stats.next;
  return {t:"الحصة القادمة: "+dayWord(n.date,today)+" "+fmtTime(n.time),c:n.date===today?"var(--rd-brand)":"var(--rd-muted)"};
}
function drawStudents(){
  const view=document.getElementById("studentsView");if(!view)return;
  let host=document.getElementById("rdStudents");
  if(!host){host=document.createElement("div");host.id="rdStudents";host.className="rd-v";view.prepend(host);bindStudents(host)}
  const ws=typeof studentsWorkspace!=="undefined"?studentsWorkspace:null;
  const loaded=ws&&ws.isLoaded?ws.isLoaded():true;
  const all=studentEntries(),today=all.today;
  const q=norm(stQuery);
  const counts={all:all.length,ind:0,grp:0,ctr:0};all.forEach(e=>counts[e.kind]++);
  const shown=all.filter(e=>(stFilter==="all"||e.kind===stFilter)&&(!q||norm(e.name).includes(q)||norm(e.meta).includes(q)||(e.members||[]).some(m=>norm(m.name).includes(q))));
  const people=all.reduce((s,e)=>s+(e.kind==="grp"?e.members.length:1),0);
  const labels={all:"الكل",ind:"فردي",grp:"مجموعات",ctr:"مراكز"};
  const nudge=!nudgeOff&&(stFilter==="all"||stFilter==="ind")?all.filter(e=>!e.former&&e.stats.cancelledMonth>=2).sort((a,b)=>b.stats.cancelledMonth-a.stats.cancelledMonth)[0]:null;
  const rows=shown.map(e=>{
    const nx=nextText(e,today),pct=e.stats.pct;
    const pc=pct==null?"var(--rd-muted)":pct>=90?"var(--rd-brand)":pct>=80?"#8A6420":"var(--rd-bad)";
    const av=e.photo?`<img src="${esc(e.photo)}" alt="" loading="lazy">`:esc(e.initial);
    const open=e.kind==="grp"&&stOpenGroup===e.id;
    const members=open?`<div class="rd-st-members">${e.members.map(m=>`<button type="button" data-st-open="${esc(m.id)}"><span class="rd-st-mav">${esc((m.first_name||m.name||"؟").charAt(0))}</span><span>${esc(m.name)}</span><small>${esc(m.status||"")}</small>${svg("chev",16)}</button>`).join("")}</div>`:"";
    return `<div class="rd-st-item${e.former?" is-former":e.paused?" is-paused":""}"><button type="button" class="rd-st-row" ${e.kind==="grp"?`data-st-group="${esc(e.id)}" aria-expanded="${open}"`:`data-st-open="${esc(e.id)}"`}>
      <span class="rd-st-av is-${e.kind}">${av}</span>
      <span class="rd-st-main"><b>${esc(e.name)}</b><small>${esc(e.meta)}</small><em style="color:${nx.c}">${esc(nx.t)}</em></span>
      <span class="rd-st-pct"><b style="color:${pc}">${pct==null?"—":pct+"%"}</b><i aria-hidden="true"><span style="width:${pct||0}%;background:${pc}"></span></i><small>حضور</small></span>
    </button>${members}</div>`;
  }).join("");
  const empty=!loaded?`<div class="rd-v-empty"><p>جاري تحميل الطلاب…</p></div>`:!all.length?`<div class="rd-v-empty"><img src="./redesign/img/empty-students.webp" alt="" onerror="this.remove()"><b>لسه مفيش طلاب</b><p>ضيف أول طالب، وهيظهر هنا مع حصته الجاية ونسبة حضوره.</p><button type="button" class="rd-v-primary" data-st-act="add">${svg("addUser",18)} إضافة طالب</button></div>`:!shown.length?`<div class="rd-v-empty"><b>مفيش نتايج</b><p>جرّب اسم تاني أو امسح البحث.</p></div>`:"";
  const searchHad=host.querySelector("#rdStSearch"),focused=searchHad&&document.activeElement===searchHad,caret=focused?searchHad.selectionStart:0;
  host.innerHTML=`
    <header class="rd-v-head rd-rise"><div><span class="rd-v-sub">${people} ${people===1?"طالب":people===2?"طالبين":people<=10?"طلاب":"طالبًا"}${counts.grp?" · "+counts.grp+" "+(counts.grp===1?"مجموعة":counts.grp===2?"مجموعتين":"مجموعات"):""}</span><h1>الطلاب</h1></div>
      <div class="rd-v-headbtns"><button type="button" class="rd-v-icon" data-st-act="more" aria-label="أدوات الطلاب" aria-haspopup="menu">${svg("more")}</button><button type="button" class="rd-v-icon" data-st-act="add" aria-label="إضافة طالب">${svg("addUser")}</button></div>
      <div class="rd-v-menu" id="rdStMenu" role="menu" hidden>
        <button type="button" role="menuitem" data-st-act="export">تصدير الطلاب (CSV)</button>
        <button type="button" role="menuitem" data-st-act="import">استيراد من ملف</button>
        <button type="button" role="menuitem" data-st-act="refresh">تحديث البيانات</button>
      </div></header>
    <label class="rd-v-search rd-rise rd-d1">${svg("search",18)}<input id="rdStSearch" type="search" placeholder="ابحث باسم الطالب أو الدولة…" value="${esc(stQuery)}" autocomplete="off"></label>
    <div class="rd-v-chips rd-rise rd-d1" role="tablist" aria-label="تصفية">${Object.keys(labels).map(k=>`<button type="button" role="tab" aria-selected="${stFilter===k}" class="${stFilter===k?"is-on":""}" data-st-filter="${k}">${labels[k]} ${counts[k]}</button>`).join("")}</div>
    ${nudge?`<section class="rd-st-nudge rd-rise rd-d2" aria-label="تنبيه"><span class="rd-st-nav">${esc(nudge.initial)}</span><div><b>${esc(nudge.name)} اتلغتله ${nudge.stats.cancelledMonth} ${nudge.stats.cancelledMonth===2?"حصتين":"حصص"} الشهر ده</b><small>${esc(nudge.meta)}${nudge.stats.lastCancel?" · آخر مرة "+esc(dayWord(nudge.stats.lastCancel,today)+" "+Number(nudge.stats.lastCancel.slice(8))):""}</small></div><button type="button" data-st-act="nudge">تمام</button></section>`:""}
    ${rows?`<section class="rd-st-list rd-rise rd-d3" aria-label="قائمة الطلاب">${rows}</section><p class="rd-v-foot">${shown.length} من ${all.length} · مرتبين بالحصة الأقرب</p>`:empty}`;
  if(focused){const s=host.querySelector("#rdStSearch");s.focus();try{s.setSelectionRange(caret,caret)}catch{}}
}
function bindStudents(host){
  host.addEventListener("input",e=>{if(e.target.id==="rdStSearch"){stQuery=e.target.value;drawStudents()}});
  host.addEventListener("click",e=>{
    const ws=typeof studentsWorkspace!=="undefined"?studentsWorkspace:null;
    const f=e.target.closest("[data-st-filter]");if(f){stFilter=f.dataset.stFilter;feel("tab");drawStudents();return}
    const g=e.target.closest("[data-st-group]");if(g){stOpenGroup=stOpenGroup===g.dataset.stGroup?"":g.dataset.stGroup;feel("tab");drawStudents();return}
    const o=e.target.closest("[data-st-open]");if(o){if(!openProfileView(o.dataset.stOpen))ws&&ws.openProfile&&ws.openProfile(o.dataset.stOpen);return}
    const a=e.target.closest("[data-st-act]");if(!a)return;
    const act=a.dataset.stAct,menu=host.querySelector("#rdStMenu");
    if(act==="more"){menu.hidden=!menu.hidden;return}
    if(menu)menu.hidden=true;
    if(act==="add"){ws&&ws.openEditor?ws.openEditor():document.getElementById("addStudent")?.click();return}
    if(act==="nudge"){nudgeOff=true;drawStudents();return}
    const map={export:"exportCsv",import:"importCsv",refresh:"refreshData"};
    if(map[act])document.getElementById(map[act])?.click();
  });
  document.addEventListener("click",e=>{const m=document.getElementById("rdStMenu");if(m&&!m.hidden&&!e.target.closest(".rd-v-headbtns,#rdStMenu"))m.hidden=true});
}

/* ================= ملف الطالب ================= */
let pfId="",pfTab="info";
function zoneFor(code){try{const e=timeZoneCatalog().find(x=>x.code===code);return e?e.zone:""}catch{return ""}}
function localTime(zone){if(!zone)return "";try{return new Intl.DateTimeFormat("ar-EG",{hour:"numeric",minute:"2-digit",timeZone:zone,numberingSystem:"latn"}).format(new Date())}catch{return ""}}
function openProfileView(id){
  const ws=typeof studentsWorkspace!=="undefined"?studentsWorkspace:null;
  const st=ws&&ws.list?ws.list().find(x=>x.id===id):null;if(!st)return false;
  pfId=id;pfTab="info";drawProfile();feel("sheetup");return true;
}
function closeProfileView(){const el=document.getElementById("rdProfile");if(el){el.classList.add("is-out");setTimeout(()=>el.remove(),180)}pfId="";document.documentElement.classList.remove("rd-noscroll");feel("back")}
function drawProfile(){
  const ws=typeof studentsWorkspace!=="undefined"?studentsWorkspace:null;
  const st=ws&&ws.list?ws.list().find(x=>x.id===pfId):null;if(!st){closeProfileView();return}
  const kind=studentKind(st);
  const entry={kind,name:st.name,first:st.first_name||"",institute:st.institute||"",group:st.study_group||""};
  const list=matchLessons(entry),stats=lessonStats(list);
  const weekly=list.reduce((n,l)=>n+(l.schedules||[]).length,0);
  const zone=st.student_time_zone||zoneFor(st.country);
  let host=document.getElementById("rdProfile");
  if(!host){host=document.createElement("div");host.id="rdProfile";host.className="rd-v rd-pf";host.setAttribute("role","dialog");host.setAttribute("aria-modal","true");document.body.append(host);bindProfile(host)}
  document.documentElement.classList.add("rd-noscroll");
  const chips=[st.country?st.countryName:"",st.current_level||"",st.status||""].filter(Boolean);
  const chipCls=i=>i===1?"is-learn":i===2?"is-ok":"";
  const info=[["البريد",st.email],["واتساب",st.whatsapp],["تيليجرام",st.telegram],["طريقة الدراسة",st.study_type],["المجموعة",st.study_group],["الجهة",st.institute],["الكتاب",st.course_book],["لغة التواصل",st.communication_language],["تاريخ الانضمام",st.joined_on],["علامة مميزة",st.distinguishing_mark],["ملاحظات",st.educational_notes]].filter(r=>r[1]);
  const fmtD=k=>{try{return formatSessionDate(k)}catch{return k}};
  const lessonRows=[];list.forEach(l=>(l.schedules||[]).forEach(sc=>lessonRows.push([sc.day,fmtTime(sc.time)+" · "+(l.duration||60)+" د"+(list.length>1?" · "+l.name:"")])));
  const attRows=[];
  for(let i=0;i<45&&attRows.length<8;i++){const key=addDays(currentDateKey(),-i);datedOccurrencesForDate(key,list).filter(o=>occurrenceHasEnded(o)).reverse().forEach(o=>{let label="تمت";try{label=sessionStatusInfo(occurrenceStatus(o)).full}catch{}attRows.push([dayNameForDateKey(key)+" "+fmtD(key),label])})}
  const rows=pfTab==="info"?info:pfTab==="lessons"?lessonRows:attRows;
  const emptyText=pfTab==="info"?"مفيش بيانات إضافية. اضغط «تعديل» عشان تضيف.":pfTab==="lessons"?"مفيش مواعيد ثابتة متسجلة للطالب ده.":"مفيش حصص خلصت في آخر 45 يوم.";
  const wa=String(st.whatsapp||"").replace(/[^\d]/g,"");
  const av=st.photo_url?`<img src="${esc(st.photo_url)}" alt="">`:`<span>${esc((st.first_name||st.name||"؟").charAt(0))}</span>`;
  host.innerHTML=`<div class="rd-pf-scroll">
    <div class="rd-pf-band"><i aria-hidden="true"></i><button type="button" class="rd-pf-top is-back" data-pf="close" aria-label="رجوع">${svg("back",20)}</button><button type="button" class="rd-pf-top is-edit" data-pf="edit">تعديل</button></div>
    <div class="rd-pf-id rd-rise"><button type="button" class="rd-pf-av" data-pf="edit" aria-label="تغيير صورة الطالب">${av}<b aria-hidden="true">✎</b></button>
      <h1>${esc(st.name)}</h1><div class="rd-pf-chips">${chips.map((c,i)=>`<span class="${chipCls(i)}">${esc(c)}</span>`).join("")}</div></div>
    <div class="rd-pf-stats rd-rise rd-d1"><div><b>${esc(localTime(zone)||"—")}</b><span>الساعة عنده</span></div><div><b>${stats.pct==null?"—":stats.pct+"%"}</b><span>حضور الشهر</span></div><div><b>${weekly}</b><span>${weekly===1?"حصة أسبوعيًا":"حصص أسبوعيًا"}</span></div></div>
    ${wa?`<div class="rd-pf-actions rd-rise rd-d1"><a class="rd-v-ghost" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">واتساب</a>${st.email?`<a class="rd-v-ghost" href="mailto:${esc(st.email)}">بريد</a>`:""}</div>`:""}
    <div class="rd-pf-tabs rd-rise rd-d2" role="tablist">${[["info","البيانات"],["lessons","المواعيد"],["att","الحضور"]].map(([k,l])=>`<button type="button" role="tab" aria-selected="${pfTab===k}" class="${pfTab===k?"is-on":""}" data-pf-tab="${k}">${l}</button>`).join("")}</div>
    <div class="rd-pf-rows rd-rise rd-d3">${rows.length?rows.map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join(""):`<p class="rd-pf-empty">${emptyText}</p>`}</div>
  </div>`;
}
function bindProfile(host){
  host.addEventListener("click",e=>{
    const t=e.target.closest("[data-pf-tab]");if(t){pfTab=t.dataset.pfTab;feel("tab");drawProfile();return}
    const a=e.target.closest("[data-pf]");if(!a)return;
    if(a.dataset.pf==="close"){closeProfileView();return}
    if(a.dataset.pf==="edit"){const id=pfId;closeProfileView();const ws=typeof studentsWorkspace!=="undefined"?studentsWorkspace:null;ws&&ws.openEditor&&ws.openEditor(id)}
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.getElementById("rdProfile"))closeProfileView()});
}
/* أي فتح لملف الطالب القديم وإحنا في الشكل الجديد بيتحوّل للملف الجديد */
(function(){const dlg=document.getElementById("studentProfile");if(!dlg)return;
  new MutationObserver(()=>{if(!dlg.open||!rdOn())return;const name=(document.getElementById("profileTitle")||{}).textContent||"";const ws=typeof studentsWorkspace!=="undefined"?studentsWorkspace:null;const st=ws&&ws.list?ws.list().find(x=>x.name.trim()===name.trim()):null;if(st){try{dlg.close()}catch{}openProfileView(st.id)}}).observe(dlg,{attributes:true,attributeFilter:["open"]});
})();

/* ================= الحضور والغياب ================= */
let atMonth="",atData=null,atLoading=false,atError=false,atOpen="",atSeq=0;
const AT=()=>typeof attendanceWorkspace!=="undefined"&&attendanceWorkspace&&attendanceWorkspace.rd?attendanceWorkspace.rd:null;
function monthKeys(){const t=currentDateKey();const y=+t.slice(0,4),m=+t.slice(5,7);return [0,1,2,3].map(i=>{const d=new Date(Date.UTC(y,m-1-i,1));return d.toISOString().slice(0,7)})}
function mLabel(k){try{return monthLabel(k)}catch{return k}}
async function loadAttendance(force){
  const api=AT();if(!api)return;
  if(!atMonth)atMonth=currentDateKey().slice(0,7);
  if(atLoading||(atData&&atData.month===atMonth&&!force))return;
  const seq=++atSeq;atLoading=true;atError=false;
  try{const reports=await api.month(atMonth);if(seq!==atSeq)return;atData={month:atMonth,reports:reports||[]}}
  catch(error){if(seq!==atSeq)return;console.error("تعذّر تحميل الحضور.",error);atError=true}
  finally{if(seq===atSeq){atLoading=false;drawAttendance()}}
}
function individualRows(){
  const seen=new Set(),rows=[];
  lessonsList().filter(l=>l.type!=="learn"&&l.studentType!=="group").forEach(l=>{
    const k=norm(l.name);if(seen.has(k))return;seen.add(k);
    const list=lessonsList().filter(x=>x.type!=="learn"&&x.studentType!=="group"&&norm(x.name)===k);
    let held=0,total=0;const [y,m]=atMonth.split("-").map(Number);const days=new Date(Date.UTC(y,m,0)).getUTCDate();
    for(let d=1;d<=days;d++){const key=atMonth+"-"+String(d).padStart(2,"0");datedOccurrencesForDate(key,list).forEach(o=>{if(!occurrenceHasEnded(o))return;const st=occurrenceStatus(o);if(st==="rescheduled")return;total++;if(st==="completed"||st==="free")held++})}
    if(total)rows.push({name:l.name,held,total,pct:Math.round(held/total*100),cancelled:total-held});
  });
  return rows;
}
function drawAttendance(){
  const view=document.getElementById("attendanceView");if(!view)return;
  let host=document.getElementById("rdAttendance");
  if(!host){host=document.createElement("div");host.id="rdAttendance";host.className="rd-v";view.prepend(host);bindAttendance(host)}
  if(!atMonth)atMonth=currentDateKey().slice(0,7);
  if(!atData||atData.month!==atMonth){loadAttendance()}
  const api=AT(),reports=atData&&atData.month===atMonth?atData.reports:[];
  const day=currentDateKey();
  const pending=[];let held=0,absent=0,cancelled=0;
  reports.forEach(r=>{
    r.sessions.forEach(se=>{
      if(se.cancelled){cancelled++;return}
      const c=api?api.counts(se):{present:0,absent:0};
      if(se.students.length&&!c.unrecorded)held++;
      absent+=c.absent;
      if(api&&api.needsRecording(se,r.day,r.time))pending.push({r,se});
    });
  });
  const indiv=individualRows();
  indiv.forEach(i=>{held+=i.held;cancelled+=i.cancelled});
  const groupRows=reports.map(r=>{
    const marked=r.totals.present+r.totals.absent+r.totals.excused;
    const pct=marked?Math.round(r.totals.present/marked*100):null;
    return {r,pct,marked};
  });
  const pc=p=>p==null?"var(--rd-muted)":p>=90?"var(--rd-brand)":p>=80?"#8A6420":"var(--rd-bad)";
  const bar=(p)=>`<i class="rd-at-bar" aria-hidden="true"><span style="width:${p||0}%;background:${pc(p)}"></span></i>`;
  const dLabel=(se)=>{try{return formatSessionDate(se.date)+" · "+fmt(se.time)}catch{return se.date+" "+se.time}};
  const stateChip=se=>{if(!api)return "";const [v,l]=api.sessionState(se);return `<span class="rd-at-chip is-${v}">${esc(l)}</span>`};
  const groupsHtml=groupRows.map(({r,pct,marked})=>{
    const open=atOpen===r.group.lesson_id;
    const sessions=open?`<div class="rd-at-sessions">${r.sessions.length?r.sessions.map(se=>`<button type="button" class="rd-at-srow" data-at-session="${esc(se.id)}" data-at-group="${esc(r.group.lesson_id)}"${se.cancelled?" disabled":""}><span>${esc(dLabel(se))}</span>${stateChip(se)}</button>`).join(""):`<p class="rd-at-none">مفيش حصص للمجموعة دي في الشهر ده.</p>`}<div class="rd-at-gactions"><button type="button" class="rd-v-ghost" data-at-export="${esc(r.group.lesson_id)}">تصدير تقرير الشهر</button></div></div>`:"";
    return `<div class="rd-at-item"><button type="button" class="rd-at-row" data-at-toggle="${esc(r.group.lesson_id)}" aria-expanded="${open}">
      <span class="rd-st-av is-grp">${esc(String((r.lesson?.groupStudents||[]).length||r.totals.students.length||"م"))}</span>
      <span class="rd-at-main"><b>${esc(r.name)}</b>${bar(pct)}</span>
      <span class="rd-at-pct"><b style="color:${pc(pct)}">${pct==null?"—":pct+"%"}</b><small>${marked?r.totals.present+" من "+marked:"لسه متسجّلش"}</small></span>
    </button>${sessions}</div>`;
  }).join("");
  const indivHtml=indiv.map(i=>`<div class="rd-at-item"><div class="rd-at-row is-static">
      <span class="rd-st-av">${esc(i.name.trim().charAt(0))}</span>
      <span class="rd-at-main"><b>${esc(i.name)}</b>${bar(i.pct)}</span>
      <span class="rd-at-pct"><b style="color:${pc(i.pct)}">${i.pct}%</b><small>${i.held} من ${i.total}</small></span></div></div>`).join("");
  const pendingHtml=pending.length?`<section class="rd-at-pending rd-rise rd-d1" aria-label="محتاج تسجيل"><div class="rd-at-ph"><b>محتاج تسجّل الحضور</b><span>${pending.length}</span></div>${pending.slice(0,6).map(({r,se})=>`<button type="button" class="rd-at-prow" data-at-session="${esc(se.id)}" data-at-group="${esc(r.group.lesson_id)}"><span class="rd-st-av is-grp">${esc(String(se.students.length||""))}</span><span class="rd-at-main"><b>${esc(r.name)}</b><small>${esc(dLabel(se))}</small></span><span class="rd-at-go">سجّل ${svg("chev",16,2.4)}</span></button>`).join("")}</section>`:"";
  const body=atError?`<div class="rd-v-empty"><b>تعذّر تحميل الحضور</b><p>اتأكد من الاتصال وجرّب تاني.</p><button type="button" class="rd-v-primary" data-at-retry>إعادة المحاولة</button></div>`
    :(!atData&&atLoading)||!api?`<div class="rd-v-empty"><p>جاري تحميل الحضور…</p></div>`
    :!groupRows.length&&!indiv.length?`<div class="rd-v-empty"><b>لسه مفيش حضور الشهر ده</b><p>فعّل الحضور والغياب من نموذج أي حصة مجموعة، وهتلاقي كشفها هنا.</p></div>`
    :`${pendingHtml}
      <div class="rd-at-stats rd-rise rd-d2"><div><b>${held}</b><span>حصة تمت</span></div><div><b style="color:var(--rd-bad)">${absent}</b><span>غياب</span></div><div><b style="color:var(--rd-learn)">${cancelled}</b><span>اتلغت</span></div></div>
      ${groupsHtml?`<section class="rd-at-list rd-rise rd-d3" aria-label="المجموعات"><h2>المجموعات</h2>${groupsHtml}</section>`:""}
      ${indivHtml?`<section class="rd-at-list rd-rise rd-d4" aria-label="الطلاب الفردي"><h2>فردي</h2>${indivHtml}</section>`:""}`;
  host.innerHTML=`<header class="rd-v-head rd-rise"><div><span class="rd-v-sub">الحضور</span><h1>تقرير الحضور</h1></div></header>
    <div class="rd-v-chips rd-rise rd-d1" role="tablist" aria-label="الشهر">${monthKeys().map(k=>`<button type="button" role="tab" aria-selected="${k===atMonth}" class="${k===atMonth?"is-on":""}" data-at-month="${k}">${esc(mLabel(k))}</button>`).join("")}</div>
    ${body}`;
}
function bindAttendance(host){
  host.addEventListener("click",async e=>{
    const api=AT();
    const m=e.target.closest("[data-at-month]");if(m){atMonth=m.dataset.atMonth;atOpen="";feel("tab");drawAttendance();return}
    if(e.target.closest("[data-at-retry]")){loadAttendance(true);drawAttendance();return}
    const ex=e.target.closest("[data-at-export]");if(ex&&api){api.exportGroup(ex.dataset.atExport,atMonth);return}
    const t=e.target.closest("[data-at-toggle]");if(t){atOpen=atOpen===t.dataset.atToggle?"":t.dataset.atToggle;feel("tab");drawAttendance();return}
    const s=e.target.closest("[data-at-session]");if(s&&api){s.disabled=true;const ok=await api.openSession(s.dataset.atGroup,s.dataset.atSession,atMonth);s.disabled=false;if(!ok)loadAttendance(true);return}
  });
}
/* كشف التسجيل: نفس نموذج الحفظ القديم، بواجهة التصميم (حاضر / غائب / بعذر بضغطة) */
function enhanceRoster(form){
  if(!rdOn()||!form||form.dataset.rd)return;form.dataset.rd="1";
  const dialog=form.closest("#toolDialog")||form.parentElement;
  dialog&&dialog.classList.add("rd-roster-dialog");
  const rows=[...form.querySelectorAll(".attendance-editor-row")];
  const fresh=rows.every(r=>!r.querySelector("select").value);
  if(fresh)rows.forEach(r=>{const sel=r.querySelector("select");sel.value="present";sel.dataset.level="present"});
  const ui=document.createElement("div");ui.className="rd-roster";
  const C=2*Math.PI*24;
  ui.innerHTML=`<section class="rd-ro-sum"><div class="rd-ro-top"><div class="rd-ro-ring" role="img"><svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true"><circle cx="29" cy="29" r="24" fill="none" stroke="var(--rd-soft)" stroke-width="7"/><circle class="rd-ro-arc" cx="29" cy="29" r="24" fill="none" stroke="var(--rd-brand)" stroke-width="7" stroke-linecap="round" transform="rotate(-90 29 29)"/></svg><span class="rd-ro-frac"></span></div>
    <div class="rd-ro-counts"><div class="is-p"><b data-c="present"></b><span>حاضر</span></div><div class="is-a"><b data-c="absent"></b><span>غائب</span></div><div class="is-e"><b data-c="excused"></b><span>بعذر</span></div></div></div>
    <div class="rd-ro-hint">${svg("info",16)}<span>${fresh?"الكل حاضر مبدئيًا. غيّر الغائب بس.":"غيّر حالة أي طالب بضغطة."}</span><button type="button" data-ro-all>الكل حاضر</button></div></section>
    <section class="rd-ro-list">${rows.map((r,i)=>{const name=r.querySelector("label").textContent;return `<div class="rd-ro-row" data-ro-i="${i}"><span class="rd-ro-av">${esc(name.trim().charAt(0))}</span><div class="rd-ro-name"><b>${esc(name)}</b><button type="button" class="rd-ro-notebtn" data-ro-note="${i}"${r.querySelector("[data-student-note]").value?" hidden":""}>+ ملاحظة</button><span class="rd-ro-noteslot"></span></div><div class="rd-ro-seg" role="radiogroup" aria-label="حضور ${esc(name)}"><button type="button" role="radio" data-ro-set="present">حاضر</button><button type="button" role="radio" data-ro-set="absent">غائب</button><button type="button" role="radio" data-ro-set="excused">بعذر</button></div></div>`}).join("")}</section>`;
  const topic=form.querySelector("#attendanceTopic");
  const topicWrap=document.createElement("label");topicWrap.className="rd-ro-topic";topicWrap.innerHTML='<span>ماذا شرحت اليوم؟ <small>(اختياري)</small></span>';
  topic.placeholder="اكتب ملاحظة قصيرة…";topic.rows=2;topicWrap.append(topic);ui.append(topicWrap);
  const status=form.querySelector(".attendance-save-status");if(status)ui.append(status);
  const foot=document.createElement("div");foot.className="rd-ro-foot";foot.innerHTML='<span class="rd-ro-away"></span>';
  const submit=form.querySelector('[type="submit"]');submit.className="rd-v-primary";submit.textContent="حفظ الحضور";foot.append(submit);ui.append(foot);
  form.prepend(ui);
  rows.forEach((r,i)=>{const inp=r.querySelector("[data-student-note]");inp.classList.add("rd-ro-note");if(!inp.value)inp.hidden=true;ui.querySelector(`[data-ro-i="${i}"] .rd-ro-noteslot`).replaceWith(inp)});
  const paint=()=>{
    const c={present:0,absent:0,excused:0},away=[];
    rows.forEach((r,i)=>{const v=r.querySelector("select").value;if(c[v]!=null)c[v]++;const row=ui.querySelector(`[data-ro-i="${i}"]`);row.dataset.v=v||"none";row.querySelectorAll("[data-ro-set]").forEach(b=>b.setAttribute("aria-checked",String(b.dataset.roSet===v)));if(v&&v!=="present")away.push(r.querySelector("label").textContent)});
    Object.keys(c).forEach(k=>ui.querySelector(`[data-c="${k}"]`).textContent=c[k]);
    ui.querySelector(".rd-ro-frac").textContent=c.present+"/"+rows.length;
    ui.querySelector(".rd-ro-ring").setAttribute("aria-label","حضر "+c.present+" من "+rows.length);
    ui.querySelector(".rd-ro-arc").setAttribute("stroke-dasharray",(rows.length?C*c.present/rows.length:0).toFixed(1)+" "+C.toFixed(1));
    ui.querySelector(".rd-ro-away").textContent=away.length?"غياب: "+away.join("، "):"كل الطلاب حاضرين";
  };
  ui.addEventListener("click",e=>{
    const set=e.target.closest("[data-ro-set]");
    if(set){const i=+set.closest("[data-ro-i]").dataset.roI,sel=rows[i].querySelector("select");sel.value=set.dataset.roSet;sel.dataset.level=sel.value;feel(sel.value==="present"?"present":sel.value==="absent"?"absent":"excused");paint();return}
    if(e.target.closest("[data-ro-all]")){rows.forEach(r=>{const sel=r.querySelector("select");sel.value="present";sel.dataset.level="present"});paint();return}
    const nb=e.target.closest("[data-ro-note]");
    if(nb){nb.hidden=true;const inp=nb.parentElement.querySelector("[data-student-note]");inp.hidden=false;inp.focus()}
  });
  paint();
}
let hadRoster=false;
new MutationObserver(()=>{const f=document.getElementById("attendanceEditor");if(f&&!f.dataset.rd)enhanceRoster(f);if(hadRoster&&!f&&rdOn()){atData=null;if(currentSection==="attendance")loadAttendance(true)}hadRoster=!!f}).observe(document.body,{childList:true,subtree:true});
window.MawaeidiRdAttendance={draw:drawAttendance,reload:()=>{atData=null;loadAttendance(true)}};

/* ================= نوافذ الحساب (الاسم، كلمة المرور، البريد) ================= */
function cardSheet(selector){
  const field=document.querySelector(selector),card=field&&field.closest(".account-card");if(!card)return;
  const home=card.parentElement,next=card.nextSibling;
  const wrap=document.createElement("div");wrap.className="rd-v rd-sheetwrap";wrap.setAttribute("role","dialog");wrap.setAttribute("aria-modal","true");
  wrap.innerHTML=`<div class="rd-sheetwrap-bg" data-cs-close></div><div class="rd-sheetwrap-card"><div class="rd-sheetwrap-head"><b>${esc(card.querySelector("h3")?.textContent||"")}</b><button type="button" class="rd-v-icon" data-cs-close aria-label="إغلاق">×</button></div><div class="rd-sheetwrap-body"></div></div>`;
  const msg=document.getElementById("accountMessage");
  wrap.querySelector(".rd-sheetwrap-body").append(card);if(msg){wrap._msgHome=msg.parentElement;wrap._msgNext=msg.nextSibling;wrap.querySelector(".rd-sheetwrap-body").append(msg)}
  document.body.append(wrap);feel("sheetup");
  const close=()=>{home.insertBefore(card,next);if(msg&&wrap._msgHome)wrap._msgHome.insertBefore(msg,wrap._msgNext);wrap.remove();feel("sheetdown")};
  wrap.addEventListener("click",e=>{if(e.target.closest("[data-cs-close]"))close()});
  document.addEventListener("keydown",function k(e){if(e.key==="Escape"&&wrap.isConnected){close();document.removeEventListener("keydown",k)}});
  setTimeout(()=>field.focus({preventScroll:true}),250);
}

/* ================= إضافة حصة (من التصميم) ================= */
const DAYS_FULL=["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
const DAYS_SHORT=["أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"];
let ad=null;
function m2t(m){m=((m%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")}
function t2m(t){const [h,m]=String(t).split(":").map(Number);return h*60+(m||0)}
function recentPeople(){
  const seen=new Map();
  lessonsList().slice().reverse().forEach(l=>{const k=norm(l.name);if(k&&!seen.has(k))seen.set(k,l)});
  return [...seen.values()].slice(0,8);
}
function openAddView(day,time){
  const today=(()=>{try{return todayName()}catch{return DAYS_FULL[new Date().getDay()]}})();
  const d=DAYS_FULL.includes(day)?day:today;
  ad={type:"teach",name:"",base:null,days:new Set([DAYS_FULL.indexOf(d)]),time:t2m(/^\d\d:\d\d$/.test(time||"")?time:"18:00"),dur:60,place:"",alert:DEFAULT_NOTIFICATION_LEAD,saving:false};
  drawAdd();feel("sheetup");setTimeout(()=>document.getElementById("rdAddName")?.focus(),250);
}
function pickPerson(l){
  ad.base=l;ad.name=l?l.name:"";
  if(l){ad.type=l.type==="learn"?"learn":"teach";ad.dur=Number(l.duration||60);ad.place=l.platform||(l.lessonSource==="center"?"حضوري":"");if(l.reminderMode==="off")ad.alert=0;else if(l.reminderLeads&&l.reminderLeads[0])ad.alert=l.reminderLeads[0]}
}
function addCandidate(){
  const b=ad.base,schedules=[...ad.days].sort().map(i=>({day:DAYS_FULL[i],time:m2t(ad.time)}));
  const keep=b?{studentType:b.studentType,lessonSource:b.lessonSource,centerName:b.centerName,groupStudents:b.groupStudents,studentTimeZone:b.studentTimeZone,meetingUrl:b.meetingUrl,subject:b.subject,notes:""}:{studentType:"individual",lessonSource:"private"};
  return normalizeLesson({...keep,id:"rd-add-preview",type:ad.type,name:ad.name.trim()||"حصة جديدة",duration:ad.dur,platform:ad.place,repeat:"أسبوعيًا",reminderMode:ad.alert?"custom":"off",reminderLeads:[ad.alert||DEFAULT_NOTIFICATION_LEAD],sessionRecords:[],schedules});
}
function addClashes(){
  if(!ad.days.size)return [];
  const start=ad.time,end=start+ad.dur,out=[];
  lessonsList().forEach(l=>(l.schedules||[]).forEach(sc=>{const i=DAYS_FULL.indexOf(sc.day);if(!ad.days.has(i))return;const s=t2m(sc.time),e=s+Number(l.duration||60);if(start<e&&end>s)out.push(l.name+" يوم "+sc.day+" "+fmtTime(sc.time))}));
  return out;
}
function theirTime(){
  const z=ad.base&&ad.base.studentTimeZone;if(!z||!ad.days.size)return "";
  try{const day=DAYS_FULL[[...ad.days][0]];const date=weekDateForDay(day);const info=studentTimeInfo({lesson:{studentTimeZone:z},date,time:m2t(ad.time)});return info?"عند "+ad.name+" الساعة "+info.time+info.shift+" ("+info.label+")":""}catch{return ""}
}
function drawAdd(){
  if(!ad)return;
  let host=document.getElementById("rdAdd");
  if(!host){host=document.createElement("div");host.id="rdAdd";host.className="rd-v rd-pf rd-add";host.setAttribute("role","dialog");host.setAttribute("aria-modal","true");host.setAttribute("aria-label","حصة جديدة");document.body.append(host);bindAdd(host)}
  document.documentElement.classList.add("rd-noscroll");
  const durTxt=d=>d===60?"ساعة":d===90?"ساعة ونصف":d===120?"ساعتين":d+" د";
  const chip=(on,attr,label,extra="")=>`<button type="button" class="rd-ad-chip${on?" is-on":""}${extra}" ${attr} aria-pressed="${on}">${esc(label)}</button>`;
  const q=norm(ad.name);
  const people=recentPeople().filter(l=>(l.type==="learn")===(ad.type==="learn")&&(!q||norm(l.name).includes(q))).slice(0,6);
  const clashes=addClashes(),ready=ad.days.size>0&&ad.name.trim();
  const chosen=[...ad.days].sort();
  const daysTxt=chosen.length===1?"كل "+DAYS_FULL[chosen[0]]:chosen.map(i=>DAYS_FULL[i]).join(" و");
  const their=theirTime();
  const b=ad.base;
  const filled=b?`ملأنا المدة والمكان من آخر حصة: ${durTxt(Number(b.duration||60))}${b.platform?" على "+b.platform:b.lessonSource==="center"&&b.centerName?"، "+b.centerName:""}.`:"";
  const scroll=host.querySelector(".rd-ad-scroll"),top=scroll?scroll.scrollTop:0;
  const nameEl=host.querySelector("#rdAddName"),focusName=nameEl&&document.activeElement===nameEl,caret=focusName?nameEl.selectionStart:0;
  host.innerHTML=`<div class="rd-ad-scroll">
    <header class="rd-v-head"><div><span class="rd-v-sub">الجدول</span><h1>حصة جديدة</h1></div><button type="button" class="rd-v-icon" data-ad="close" aria-label="إغلاق">×</button></header>
    <div class="rd-ad-seg" role="radiogroup">${[["teach","أُدرِّس"],["learn","أدرس"]].map(([k,l])=>`<button type="button" role="radio" aria-checked="${ad.type===k}" class="${ad.type===k?"is-on is-"+k:""}" data-ad-type="${k}">${l}</button>`).join("")}</div>
    <label class="rd-ad-label" for="rdAddName">${ad.type==="learn"?"اسم الدرس":"مع مين؟"}</label>
    <label class="rd-v-search rd-ad-name">${svg("search",18)}<input id="rdAddName" type="text" maxlength="160" autocomplete="off" placeholder="${ad.type==="learn"?"مثلاً: درس النحو":"اسم الطالب أو المجموعة"}" value="${esc(ad.name)}"></label>
    ${people.length?`<div class="rd-ad-chips">${people.map(l=>chip(b&&b.id===l.id,`data-ad-person="${esc(l.id)}"`,l.name)).join("")}${b?chip(false,'data-ad-person=""',"+ "+(ad.type==="learn"?"درس جديد":"طالب جديد")," is-new"):""}</div>`:""}
    ${filled?`<div class="rd-ad-note">${svg("info",16)}<span>${esc(filled)}</span></div>`:""}
    <div class="rd-ad-row"><span class="rd-ad-label">الأيام</span><small>${chosen.length?(chosen.length===1?"كل أسبوع":chosen.length+" أيام في الأسبوع"):"اختار يوم على الأقل"}</small></div>
    <div class="rd-ad-chips is-days">${DAYS_SHORT.map((l,i)=>chip(ad.days.has(i),`data-ad-day="${i}"`,l)).join("")}</div>
    <span class="rd-ad-label">الساعة</span>
    <div class="rd-ad-time"><button type="button" data-ad-step="-15" aria-label="ربع ساعة قبل">−</button><div><b>${esc(fmtTime(m2t(ad.time)))}</b><small>تنتهي ${esc(fmtTime(m2t(ad.time+ad.dur)))}</small></div><button type="button" data-ad-step="15" aria-label="ربع ساعة بعد">+</button></div>
    <div class="rd-ad-chips">${[600,780,960,1140,1200].map(m=>chip(ad.time===m,`data-ad-time="${m}"`,fmtTime(m2t(m)))).join("")}</div>
    ${their?`<div class="rd-ad-their">${svg("info",16)}<span>${esc(their)}</span></div>`:""}
    ${clashes.length?`<div class="rd-ad-clash" role="alert">بتتعارض مع ${esc(clashes.slice(0,3).join("، "))}. غيّر الساعة أو اليوم.</div>`:""}
    <span class="rd-ad-label">المدة</span>
    <div class="rd-ad-chips">${[30,45,60,90,120].map(d=>chip(ad.dur===d,`data-ad-dur="${d}"`,durTxt(d))).join("")}</div>
    <span class="rd-ad-label">المكان</span>
    <div class="rd-ad-chips">${["Zoom","Meet","حضوري"].map(p=>chip(ad.place===p,`data-ad-place="${esc(p)}"`,p)).join("")}${ad.place&&!["Zoom","Meet","حضوري"].includes(ad.place)?chip(true,`data-ad-place="${esc(ad.place)}"`,ad.place):""}</div>
    <span class="rd-ad-label">التنبيه قبلها</span>
    <div class="rd-ad-chips">${[[0,"بدون"],[5,"5 د"],[10,"10 د"],[15,"15 د"],[30,"30 د"]].map(([v,l])=>chip(ad.alert===v,`data-ad-alert="${v}"`,l)).join("")}</div>
    <button type="button" class="rd-ad-more" data-ad="more">كل التفاصيل (المركز، الرابط، المنطقة الزمنية…)</button>
  </div>
  <footer class="rd-ad-foot"><div><b>${ready?esc(daysTxt+" · "+fmtTime(m2t(ad.time))):ad.name.trim()?"اختار الأيام":(ad.type==="learn"?"اكتب اسم الدرس":"اكتب اسم الطالب")}</b><small>${esc([ad.name.trim()||"—",durTxt(ad.dur),ad.place].filter(Boolean).join(" · "))}</small></div>
    <button type="button" class="rd-v-primary${clashes.length?" is-warn":""}" data-ad="save"${ready&&!ad.saving?"":" disabled"}>${ad.saving?"جاري الحفظ…":clashes.length?"حفظ رغم التعارض":"حفظ الحصة"}</button></footer>`;
  const sc=host.querySelector(".rd-ad-scroll");if(sc)sc.scrollTop=top;
  if(focusName){const n=host.querySelector("#rdAddName");n.focus();try{n.setSelectionRange(caret,caret)}catch{}}
}
function closeAdd(){const el=document.getElementById("rdAdd");if(el){el.classList.add("is-out");setTimeout(()=>el.remove(),180)}ad=null;document.documentElement.classList.remove("rd-noscroll")}
async function saveAdd(){
  if(!ad||ad.saving)return;
  if(typeof scheduleWriteAllowed==="function"&&!scheduleWriteAllowed())return;
  const name=ad.name.trim();if(!name||!ad.days.size)return;
  const lesson=normalizeLesson({...addCandidate(),id:makeId(),name});
  const previous=lessons;ad.saving=true;drawAdd();
  lessons=[...lessons,lesson];
  if(!await persist()){lessons=previous;if(ad){ad.saving=false;drawAdd()}return}
  feel("save");closeAdd();render();
}
function bindAdd(host){
  host.addEventListener("input",e=>{if(e.target.id==="rdAddName"){ad.name=e.target.value;if(ad.base&&norm(ad.base.name)!==norm(ad.name))ad.base=null;drawAdd()}});
  host.addEventListener("click",e=>{
    if(!ad)return;const t=e.target.closest("button");if(!t)return;const d=t.dataset;
    if(d.ad==="close"){closeAdd();feel("back");return}
    if(d.ad==="save"){saveAdd();return}
    if(d.ad==="more"){const c=addCandidate(),name=ad.name;closeAdd();openNew();document.getElementById("name").value=name;document.getElementById("type").value=c.type;document.getElementById("duration").value=c.duration;setScheduleRows(c.schedules.length?c.schedules:[{day:"الاثنين",time:"18:00"}]);try{toggleFields()}catch{}return}
    if(d.adType){ad.type=d.adType;if(ad.base&&(ad.base.type==="learn")!==(ad.type==="learn"))ad.base=null}
    else if(d.adPerson!==undefined){const l=lessonsList().find(x=>x.id===d.adPerson);if(l)pickPerson(l);else{ad.base=null;ad.name="";setTimeout(()=>host.querySelector("#rdAddName")?.focus(),0)}}
    else if(d.adDay!==undefined){const i=+d.adDay;ad.days.has(i)?ad.days.delete(i):ad.days.add(i)}
    else if(d.adStep){ad.time=Math.max(0,Math.min(1425,ad.time+Number(d.adStep)))}
    else if(d.adTime){ad.time=+d.adTime}
    else if(d.adDur){ad.dur=+d.adDur}
    else if(d.adPlace!==undefined){ad.place=ad.place===d.adPlace?"":d.adPlace}
    else if(d.adAlert!==undefined){ad.alert=+d.adAlert}
    else return;
    feel("tab");drawAdd();
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.getElementById("rdAdd"))closeAdd()});
}
/* في الشكل الجديد، الإضافة السريعة بتفتح شاشة التصميم */
(function(){
  const q=window.openQuickAdd,qt=window.openQuickAddForToday;
  if(typeof q==="function")window.openQuickAdd=function(day,time){if(rdOn())return openAddView(day,time);return q.apply(this,arguments)};
  if(typeof qt==="function")window.openQuickAddForToday=function(){if(rdOn()){const n=nowParts2();return openAddView(n.day,n.time)}return qt.apply(this,arguments)};
  function nowParts2(){try{const minutes=mins(currentTimeKey()),next=Math.ceil((minutes+1)/30)*30%1440;return {day:todayName(),time:m2t(next)}}catch{return {day:"",time:"18:00"}}}
})();

/* ================= حالة الحصة (من التصميم) ================= */
function enhanceStatus(form){
  if(!rdOn()||!form||form.dataset.rd)return;form.dataset.rd="1";
  const dialog=form.closest("#toolDialog");dialog&&dialog.classList.add("rd-status-dialog");
  const current=form.querySelector(".session-status-current");
  const opts=[["completed","تمت","تتحسب في الحضور"],["cancelled_counted","اتلغت مدفوعة","غياب أو اعتذار متأخر"],["cancelled_unpaid","اتلغت من غير دفع","اعتذار مقبول"],["rescheduled","اتأجلت","اختار ميعاد جديد"],["free","مجانية","حصة تجربة أو هدية"],["automatic","تلقائي","حسب الموعد"]];
  const grid=document.createElement("div");grid.className="rd-stat-grid";grid.setAttribute("role","radiogroup");
  grid.innerHTML=opts.map(([v,t,s])=>`<button type="button" role="radio" data-st-v="${v}"><b>${t}</b><small>${s}</small></button>`).join("");
  const head=document.createElement("div");head.className="rd-stat-head";
  if(current){const strong=current.querySelector("strong");const name=strong?strong.textContent:"";const rest=current.textContent.replace(name,"").trim();head.innerHTML=`<b>حصة ${esc(name)}</b><small>${esc(rest.split("الحالة الحالية")[0].trim())}</small>`}
  const options=form.querySelector(".session-status-options");
  options.before(head);options.before(grid);
  const paint=()=>{const v=form.querySelector('input[name="sessionStatusChoice"]:checked')?.value;grid.querySelectorAll("[data-st-v]").forEach(b=>b.setAttribute("aria-checked",String(b.dataset.stV===v)))};
  grid.addEventListener("click",e=>{const b=e.target.closest("[data-st-v]");if(!b)return;const r=form.querySelector(`input[name="sessionStatusChoice"][value="${b.dataset.stV}"]`);if(r){r.checked=true;r.dispatchEvent(new Event("change",{bubbles:true}));try{toggleSessionRescheduleFields()}catch{}}feel("tab");paint()});
  const save=form.querySelector(".session-status-actions .save"),cancel=form.querySelector(".session-status-actions .cancel");
  if(save){save.className="save rd-v-primary";}
  if(cancel){cancel.textContent="إلغاء"}
  const note=form.querySelector("#sessionNote");if(note){note.rows=2;note.placeholder="مثلًا: الطالبة اعتذرت قبلها بساعة"}
  paint();
}
new MutationObserver(()=>{const td=document.getElementById("toolDialog");const f=document.querySelector("#toolDialog .session-status-form");if(f&&!f.dataset.rd)enhanceStatus(f);if(td){if(!f)td.classList.remove("rd-status-dialog");if(!document.getElementById("attendanceEditor"))td.classList.remove("rd-roster-dialog")}}).observe(document.body,{childList:true,subtree:true});

/* ================= تحديث الشاشات ================= */
function redraw(){
  if(!rdOn())return;
  const sec=typeof currentSection!=="undefined"?currentSection:"";
  if(sec==="students")drawStudents();
  if(sec==="attendance"&&window.MawaeidiRdAttendance)window.MawaeidiRdAttendance.draw();
}
let pending=0;
function soon(){if(pending)return;pending=requestAnimationFrame(()=>{pending=0;try{redraw()}catch(error){console.error("الواجهة الجديدة: تعذّر رسم الشاشة.",error)}})}
const prevRender=window.render;
if(typeof prevRender==="function")window.render=function(){const r=prevRender.apply(this,arguments);soon();return r};
const prevSection=window.setSection;
if(typeof prevSection==="function")window.setSection=function(){const r=prevSection.apply(this,arguments);soon();return r};
new MutationObserver(soon).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
const rowsEl=document.getElementById("studentRows");
if(rowsEl)new MutationObserver(()=>{if(rdOn()&&currentSection==="students")soon()}).observe(rowsEl,{childList:true});
window.MawaeidiRdViews={redraw,drawStudents,cardSheet,openProfile:openProfileView};
soon();
})();
