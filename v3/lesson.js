// نافذة الحصة (تسجيل، ملاحظة، نقل، حذف) ونافذة الإضافة والتعديل.
{
const {esc,icon,art,face,lface,tintKey,seg,chip,sw,shead,A,IN,toast,sound,openSheet,closeSheet,paintSheet,confirm}=UI;
const st=()=>UI.top().st;
const re=()=>paintSheet();

/* ================= اختيار الوقت: ساعات اليوم، واللي مشغول باين بوش صاحبه ================= */
const HOURS=[["الصبح",[6,7,8,9,10,11]],["بعد الضهر",[12,13,14,15,16,17]],["بالليل",[18,19,20,21,22,23]]];
function busy(dates,skip){const m={};for(const d of dates)for(const o of D.occ(d))if(o.lesson.id!==skip&&o.state!=="miss")for(let h=Math.floor(o.start/60);h<Math.ceil(o.end/60);h++)(m[h]=m[h]||[]).push(o);return m}
function hours(s,dates,skip,cur){
  const b=busy(dates,skip),H=cur?+cur.slice(0,2):-1,M=cur?+cur.slice(3):0;
  const early=s.early||(H>=0&&H<6),sets=early?[["الفجر",[0,1,2,3,4,5]],...HOURS]:HOURS;
  return `<div class="hours">${sets.map(([n,hs])=>`<div class="hset"><span>${n}</span><div>${hs.map(h=>{const o=(b[h]||[])[0];return `<button type="button" class="hr ${o?"busy":""}" aria-pressed="${h===H}" data-a="hour" data-v="${h}" ${o?`aria-label="${h%12||12} ${h<12?"ص":"م"}، فيها ${esc(D.shortTitle(o.lesson))}"`:""} ${o?`style="${tintKey(D.lessonColor(o.lesson))}"`:""}>${o?`<em>${art(D.lessonFaces(o.lesson)[0])}</em>`:""}<b>${h%12||12}</b></button>`}).join("")}</div></div>`).join("")}</div>
  <div class="mins">${H>=0?[0,15,30,45].map(m=>chip("minute",m,D.fmt(H*60+m),m===M)).join("")+(M%15?chip("minute",M,D.fmt(cur),true):""):""}${early?"":`<button type="button" class="link" data-a="early">قبل 6 الصبح</button>`}</div>`;
}
const dayStrip=(a,sel,n)=>`<div class="strip" data-keep="strip">${Array.from({length:n||21},(_,i)=>D.addDays(D.today(),i)).map(d=>`<button type="button" aria-pressed="${d===sel}" data-a="${a}" data-v="${d}"><small>${D.dayLabel(d)}</small><b>${D.dayNum(d)}</b></button>`).join("")}</div>`;
const setHour=h=>{const s=st(),c=getT(s),m=c?c.slice(3):"00";setT(s,String(h).padStart(2,"0")+":"+m)};
const getT=s=>s.per?s.times[s.ad]:s.time;
const setT=(s,t)=>{if(s.per)s.times[s.ad]=t;else s.time=t};
A.hour=v=>{setHour(+v);re()};
A.minute=v=>{const s=st(),c=getT(s)||"12:00";setT(s,c.slice(0,3)+String(v).padStart(2,"0"));re()};
A.early=()=>{st().early=true;re()};

/* ================= نافذة الحصة ================= */
UI.openLesson=(key,mode)=>{const o=D.find(key);if(!o)return;
  openSheet(render,{key,mode:mode==="roll"?"":mode||"",roll:{...(o.rec.roll||{})},sn:{...(o.rec.sn||{})},snOpen:!!o.rec.sn,note:o.rec.note||""},{cls:"lsheet",label:D.title(o.lesson),after:(h,s,f)=>{if(f&&s.mode==="note"){const n=document.getElementById("lnote");if(n)n.focus()}}});
};
const REASONS=["الطالب اعتذر","الطالب ماجاش","أنا اعتذرت","إجازة"];
const MARK={p:["حاضر","p"],a:["غايب","a"],e:["بعذر","e"]};
function rollBox(o,s){
  const nt=s.snOpen?`<div class="snb">${D.members(o.lesson).map(m=>`<label class="fld"><span>${esc(D.firstName(m.name))}</span><input id="sn-${m.id}" data-in="snote" data-m="${m.id}" value="${esc(s.sn[m.id]||"")}" placeholder="ملاحظة عنه"></label>`).join("")}</div>`:`<button type="button" class="link" data-a="snopen">ملاحظة على طالب بعينه</button>`;
  const ms=D.members(o.lesson),n=ms.filter(m=>(s.roll[m.id]||"p")==="p").length;
  return `<div class="roll"><p class="hint">الكل حاضر. دوس على اللي غاب، ودوسة كمان لو بعذر.</p><div class="rgrid">${ms.map(m=>{const k=s.roll[m.id]||"p";return `<button type="button" class="rp ${k}" data-a="mark" data-v="${m.id}" aria-label="${esc(m.name)}: ${MARK[k][0]}">${face(m.face,"fill")}<b>${esc(D.firstName(m.name))}</b><small>${MARK[k][0]}</small></button>`}).join("")}</div>${nt}<button class="btn big" data-a="saveroll">${icon("check")}${o.state==="done"?"عدّل الحضور":"سجّل"}: ${n} من ${ms.length} حضروا</button></div>`;
}
function render(s){
  const o=D.find(s.key);if(!o)return `${shead("الحصة")}<div class="sbody"><p class="none">الحصة دي مابقتش موجودة.</p></div>`;
  const l=o.lesson,fs=D.lessonFaces(l).slice(0,3),grp=l.studentType==="group",learn=l.role==="learn",done=o.state==="done"||o.state==="auto",over=o.phase!=="future";
  const head=`<header class="lhead ${fs.length>1?"grp":""}" style="${tintKey(D.lessonColor(l))}"><div class="people n${fs.length}">${fs.map(art).join("")}</div><button class="ib" data-a="close" aria-label="إغلاق">${icon("x")}</button><div><h2>${esc(D.title(l))}</h2><p>${D.dayLabel(o.date)}${Math.abs(D.diffDays(D.today(),o.date))>1?" "+D.dateLabel(o.date):""}، ${D.range(o)}</p></div></header>`;
  if(s.mode==="miss")return head+missBox(o,s);
  if(s.mode==="move")return head+moveBox(o,s);
  let act="";
  if(learn)act=over?`<p class="state">درسك إنت، بيتحسب لوحده.</p>`:"";
  else if(o.state==="miss")act=`<p class="state bad"><b>ماحصلتش</b>${o.rec.reason?`، ${esc(o.rec.reason)}`:""}${l.billing&&l.billing.mode==="package"?(o.rec.status==="cancelled_counted"?" · اتحسبت من الباقة":" · ما اتحسبتش من الباقة"):""}<button class="link" data-a="clearst">رجّعها</button></p>`;
  else if(grp&&(over||s.rolling||s.mode==="roll"))act=rollBox(o,s)+(done?"":`<button class="btn ghost wide" data-a="lmode" data-v="miss">الحصة ماحصلتش</button>`);
  else if(done)act=`<p class="state ok">${icon("check")}<b>${o.state==="auto"?"اتحسبت لوحدها":"اتدرست"}</b><button class="link" data-a="${o.state==="auto"?"lmode":"clearst"}" data-v="miss">${o.state==="auto"?"ماحصلتش؟":"رجّعها"}</button></p>`;
  else if(over)act=`<div class="two"><button class="btn big" data-a="sdone">${icon("check")}اتدرست</button><button class="btn big ghost" data-a="lmode" data-v="miss">ماحصلتش</button></div>`;
  else act=`<div class="two">${l.link?`<a class="btn big" href="${esc(l.link)}" target="_blank" rel="noopener">${icon("video")}ادخل الحصة</a>`:""}<button class="btn big ghost" data-a="lmode" data-v="miss">مش هتحصل</button></div>`;
  const last=D.lastNote(l,s.key),p=D.pkg(l),sts=D.members(l);
  return `${head}<div class="sbody">${act}
  ${learn?"":`<label class="fld"><span>وقفتوا فين؟</span><textarea id="lnote" data-in="lnote" rows="2" placeholder="${last?"آخر مرة: "+esc(last):"مثلًا: خلصنا الوحدة الرابعة"}">${esc(s.note)}</textarea></label>${s.note!==(o.rec.note||"")?`<button class="btn sm" data-a="savenote">احفظ الملاحظة</button>`:""}`}
  <div class="facts">${p?`<div><span>الباقة</span><b>${p.finished?"خلصت":`فاضل ${p.left} من ${p.size}`}</b></div>`:""}${l.place?`<div><span>المكان</span><b>${esc(l.place)}</b></div>`:""}${l.subject?`<div><span>المادة</span><b>${esc(l.subject)}</b></div>`:""}${l.lessonSource==="center"?`<div><span>الجهة</span><b>${esc(l.centerName||"مركز")}</b></div>`:""}${learn&&l.teacher?`<div><span>مع</span><b>${esc(l.teacher)}</b></div>`:""}</div>
  ${sts.length?`<div class="mems">${sts.map(m=>`<button data-a="gostudent" data-v="${m.id}">${face(m.face)}<b>${esc(m.name)}</b>${icon("next",16)}</button>`).join("")}</div>`:""}</div>
  <footer class="acts"><button data-a="lmode" data-v="move">${icon("move")}نقل</button><button data-a="editlesson">${icon("edit")}تعديل</button><button data-a="copylesson">${icon("copy")}نسخ</button><button class="bad" data-a="dellesson">${icon("trash")}حذف</button></footer>`;
}
A.lmode=v=>{const s=st(),o=D.find(s.key);s.mode=v;if(v==="move"){s.date=o.date;s.time=o.time;s.weekly="0"}re()};
A.mark=id=>{const s=st(),k=s.roll[id]||"p";s.roll[id]=k==="p"?"a":k==="a"?"e":"p";if(s.roll[id]==="p")delete s.roll[id];sound(s.roll[id]?"absent":"present");re()};
A.snopen=()=>{st().snOpen=true;re()};IN.snote=(v,el)=>{st().sn[el.dataset.m]=v.trim()};
A.saveroll=()=>{const s=st(),o=D.find(s.key);UI.refocus();D.setStatus(s.key,"completed",{roll:{...s.roll},...(Object.values(s.sn).some(Boolean)?{sn:{...s.sn}}:{})});sound("save");closeSheet(true);toast(`${D.shortTitle(o.lesson)}: الحضور اتسجّل`,{undo:1})};
A.sdone=()=>{const s=st(),k=s.key,o=D.find(k),n=s.note.trim();UI.refocus();D.setStatus(k,"completed",n?{note:n}:{});sound("present");closeSheet(true);toast(`${D.shortTitle(o.lesson)}: اتدرست`,{undo:1})};
A.clearst=()=>{const s=st();UI.refocus();D.setStatus(s.key,null);toast("رجعت من غير تسجيل",{undo:1})};
IN.lnote=(v,el)=>{const s=st(),had=s.note!==(D.find(s.key).rec.note||"");s.note=v;const has=v!==(D.find(s.key).rec.note||"");if(had!==has)re()};
A.savenote=()=>{const s=st();D.setNote(s.key,s.note);sound("save");closeSheet(true);toast("الملاحظة اتحفظت، وهتلاقيها قدامك الحصة الجاية",{undo:1})};

function missBox(o,s){
  const pk=o.lesson.billing&&o.lesson.billing.mode==="package";
  return `<div class="sbody"><h3>إيه السبب؟</h3><div class="chips">${REASONS.map(r=>chip("reason",r,r,s.reason===r)).join("")}</div>
  ${pk?`<h3>تتحسب من الباقة؟</h3>${seg("mcount",[["0","لأ، تتعوض"],["1","أيوه، تتحسب"]],s.mcount||"0")}`:""}
  <button class="btn big wide" data-a="savemiss" ${s.reason?"":"disabled"}>سجّل إنها ماحصلتش</button><button class="btn ghost wide" data-a="lmode" data-v="move">${icon("move")}لأ، انقلها لميعاد تاني</button></div>`;
}
A.reason=v=>{st().reason=v;re()};A.mcount=v=>{st().mcount=v;re()};
A.savemiss=()=>{const s=st(),o=D.find(s.key);UI.refocus();D.setStatus(s.key,s.mcount==="1"?"cancelled_counted":"cancelled_unpaid",{reason:s.reason});sound("absent");closeSheet(true);toast(`${D.shortTitle(o.lesson)}: ماحصلتش`,{undo:1})};
function moveBox(o,s){
  const c=s.time&&!(s.date===o.date&&s.time===o.time)?D.clash(D.dow(s.date),s.time,o.dur,o.lesson.id,s.date):null,same=s.date===o.date&&s.time===o.time;
  return `<div class="sbody">${o.lesson.once?"":seg("mweek",[["0","المرة دي بس"],["1","كل أسبوع"]],s.weekly)}${dayStrip("mdate",s.date)}${hours(s,[s.date],o.lesson.id,s.time)}${c?`<p class="warn">الوقت ده فيه ${esc(D.shortTitle(c.lesson))} ${D.range(c)}. تقدر تكمل لو عايز.</p>`:""}</div><footer class="sfoot"><p><b>${D.dayLabel(s.date)} ${D.dateLabel(s.date)}</b><span>${D.fmt(s.time)}${tzNote(o.lesson.studentIds[0],s.date,s.time)}</span></p><button class="btn big" data-a="savemove" ${same?"disabled":""}>انقل الحصة</button></footer>`;
}
A.mweek=v=>{st().weekly=v;re()};A.mdate=v=>{st().date=v;re()};
A.savemove=()=>{const s=st(),o=D.find(s.key);UI.refocus();D.move(s.key,s.date,s.time,s.weekly==="1");sound("save");closeSheet(true);toast(`${D.shortTitle(o.lesson)} بقت ${D.dayLabel(s.date)} ${D.fmt(s.time)}`,{undo:1})};
A.dellesson=()=>{const s=st(),o=D.find(s.key),l=o.lesson;
  openSheet(()=>`<div class="ask"><h2>تحذف إيه؟</h2><p>${esc(D.title(l))}</p><div class="btns col">${l.once?"":`<button class="btn ghost" data-a="delone">حصة ${D.dayLabel(o.date)} بس</button>`}<button class="btn bad" data-a="delall">${l.once?"الحصة":"كل مواعيدها"}</button><button class="btn ghost" data-a="close">رجوع</button></div><p class="hint">بتروح سلة المحذوفات، وتقدر ترجّعها.</p></div>`,{key:s.key},{cls:"small",label:"حذف الحصة"})};
A.delone=()=>{const k=st().key;closeSheet(true);D.setStatus(k,"cancelled_unpaid",{reason:"اتلغت"});sound("remove");toast("الحصة دي اتلغت، والباقي زي ما هو",{undo:1})};
A.delall=()=>{const l=D.find(st().key).lesson;closeSheet(true);D.trash("lessons",l.id);sound("remove");toast("راحت سلة المحذوفات",{undo:1})};
A.editlesson=()=>{const o=D.find(st().key);closeSheet(true);UI.openAdd({edit:o.lesson.id})};
A.copylesson=()=>{const o=D.find(st().key);closeSheet(true);UI.openAdd({copy:o.lesson.id})};

/* ================= إضافة وتعديل ================= */
const tzOf=id=>{const s=id&&(D.student(id)||(st().newS||[]).find(n=>n.id===id));return s&&s.tz};
function tzNote(id,d,t){const z=tzOf(id);if(!z||z===D.s.settings.tz||!t)return "";const p=D.zoneParts(D.instant(d,D.toMin(t),D.s.settings.tz),z);return p.min===D.toMin(t)?"":` · عنده ${D.fmt(p.min)}`}
const BASE={dur:60,place:"Zoom",link:"",source:"private",centerName:"",attendance:true,bill:"none",size:8,bstart:"",leads:[15],subject:"",notes:"",name:"",role:"teach",teacher:""};
UI.openAdd=o=>{
  o=o||{};const s={...BASE,who:[],newS:[],q:"",weekly:"1",days:[],date:o.date||D.today(),time:o.time||"",per:false,times:{},ad:null,step:1,more:false,bstart:D.today()};
  if(o.date)s.days=[D.dow(o.date)];
  s.fixed=!!(o.date&&o.time);
  if(o.students){s.who=[...o.students];s.step=2;prefill(s)}
  if(o.student){s.who=[o.student];prefill(s);s.step=2}
  const src=o.edit||o.copy;
  if(src){const l=D.lesson(src),sl=D.liveSlots(l),b=l.billing;
    Object.assign(s,{id:o.edit||null,who:[...l.studentIds],role:l.role,name:l.name,teacher:l.teacher||"",subject:l.subject,place:l.place,link:l.link,source:l.lessonSource,centerName:l.centerName,attendance:l.attendance!=="off",bill:b?b.mode:"none",size:b&&b.size||8,bstart:b&&b.start||D.today(),leads:[...l.reminders],notes:l.notes,dur:sl[0]?sl[0].duration:60,step:2,weekly:l.once?"0":"1",date:l.once||s.date});
    if(o.edit){s.days=sl.map(x=>x.day);if(new Set(sl.map(x=>x.time)).size>1){s.per=true;s.ad=sl[0].day;sl.forEach(x=>s.times[x.day]=x.time)}else s.time=sl[0]?sl[0].time:""}
  }
  openSheet(addView,s,{cls:"add",label:o.edit?"تعديل الحصة":"حصة جديدة",after:(h,s,f)=>{const a=h.querySelector('.strip [aria-pressed="true"]');if(a&&f)a.scrollIntoView({inline:"center",block:"nearest"})}});
};
A.add=()=>{closeSheet(true);UI.openAdd()};
function prefill(s){
  const known=s.who.filter(i=>D.student(i));s.from="";if(!known.length)return;
  const l=D.lastLessonOf(known),st0=D.student(known[0]);
  if(l){const sl=D.liveSlots(l)[0];Object.assign(s,{dur:sl?sl.duration:s.dur,place:l.place,link:l.link,source:l.lessonSource,centerName:l.centerName,attendance:l.attendance!=="off",leads:[...l.reminders],subject:l.subject});s.from=D.firstName(st0.name)}
  else{s.source=st0.source||"private";s.centerName=st0.center||""}
}
const person=(s,id)=>D.student(id)||s.newS.find(n=>n.id===id);
function whoBox(s){
  const q=D.norm(s.q),all=[...s.newS,...D.students()].filter(x=>!q||D.norm(x.name).includes(q)),exact=all.some(x=>D.norm(x.name)===q);
  const groups=q?[]:D.lessons().filter(l=>l.studentType==="group");
  const nw=s.newS.filter(n=>s.who.includes(n.id)),last=nw[nw.length-1];
  if(s.role==="learn")return `<div class="who"><p class="hint">درس إنت اللي بتتعلمه.</p><label class="fld"><span>بتتعلم إيه؟</span><input id="lname" data-in="aname" value="${esc(s.name)}" placeholder="مثلًا: تلاوة"></label><label class="fld"><span>مع مين؟</span><input id="lteach" data-in="ateacher" value="${esc(s.teacher)}" placeholder="اسم الشيخ أو المدرس"></label><button type="button" class="link" data-a="role" data-v="teach">لأ، حصة لطلابي</button></div>`;
  return `<div class="who"><label class="srch">${icon("search",20)}<input id="aq" data-in="aq" value="${esc(s.q)}" placeholder="دوّر، أو اكتب اسم طالب جديد" autocomplete="off"></label>
  <div class="tiles">${q&&!exact?`<button type="button" class="tile new" data-a="newst"><span class="face plus">${icon("plus",28)}</span><b>ضيف «${esc(s.q.trim())}»</b></button>`:""}${groups.map(l=>`<button type="button" class="tile" aria-pressed="${s.gid===l.id}" data-a="pickgroup" data-v="${l.id}">${lface(l,"fill")}<b>${esc(D.title(l))}</b></button>`).join("")}${all.map(x=>`<button type="button" class="tile" aria-pressed="${s.who.includes(x.id)}" data-a="pickst" data-v="${x.id}">${face(x.face,"fill")}<b>${esc(D.firstName(x.name))}</b></button>`).join("")}</div>
  ${last?`<div class="shape"><p><b>${esc(last.name)}</b> طالب جديد. اختار شكله:</p><div class="strip faces">${Object.keys(Faces.KINDS).map(k=>`<button type="button" aria-pressed="${last.face.kind===k}" aria-label="${Faces.KINDS[k].name}" data-a="nkind" data-v="${k}">${face({...last.face,kind:k})}</button>`).join("")}</div><div class="strip cols">${Object.keys(Faces.COLORS).map(c=>`<button type="button" class="dot" aria-label="لون" aria-pressed="${last.face.color===c}" style="${tintKey(c)}" data-a="ncolor" data-v="${c}"></button>`).join("")}</div></div>`:""}
  ${s.who.length>1?`<label class="fld"><span>اسم المجموعة</span><input id="gname" data-in="aname" value="${esc(s.name)}" placeholder="مثلًا: المستوى التاني"></label>`:""}
  ${s.who.length||s.id?"":`<p class="alts"><button type="button" class="link" data-a="role" data-v="learn">درس أنا بتعلمه</button><button type="button" class="link" data-a="toevent">موعد مش حصة</button></p>`}</div>`;
}
const PLACES=["Zoom","Meet","حضوري"],LEADS=[[0,"وقتها"],[5,"5 د"],[15,"ربع ساعة"],[30,"نص ساعة"],[60,"ساعة"],[1440,"يوم"]];
function whenBox(s){
  const w=s.weekly==="1",days=[...s.days].sort(),dates=w?(s.per?[D.nextDate(s.ad)]:days.map(d=>D.nextDate(d))):[s.date];
  const bills={none:"من غير حساب",monthly:"شهري",package:`باقة ${s.size}`};
  const sum=[s.place,s.source==="center"?(s.centerName||"مركز"):"خاص",s.role==="learn"?"":s.attendance?"بتسجّل الحضور":"من غير حضور",s.role==="learn"?"":bills[s.bill],s.leads.length?"تنبيه":"من غير تنبيه"].filter(Boolean).join(" · ");
  return `<div class="whenb">${s.id&&!w?"":seg("aweek",[["1","كل أسبوع"],["0","مرة واحدة"]],s.weekly)}
  ${w?`<div class="wdays">${D.DAYS_S.map((n,i)=>`<button type="button" aria-pressed="${s.days.includes(i)}" data-a="aday" data-v="${i}">${n}</button>`).join("")}</div>`:dayStrip("adate",s.date,28)}
  ${w&&days.length>1?(s.per?`<div class="perd">${days.map(d=>chip("aactive",d,`${D.DAYS_S[d]} ${s.times[d]?D.fmt(s.times[d]):"؟"}`,d===s.ad)).join("")}<button type="button" class="link" data-a="aper">نفس الساعة كل يوم</button></div>`:`<button type="button" class="link" data-a="aper">الساعة بتختلف من يوم ليوم؟</button>`):""}
  ${hours(s,dates.length?dates:[D.today()],s.id,getT(s))}
  <h3>المدة</h3><div class="chips">${[30,45,60,90].map(m=>chip("adur",m,D.durLabel(m),s.dur===m)).join("")}<label class="num"><input id="adur" type="number" inputmode="numeric" min="10" max="300" step="5" data-ch="adurn" value="${s.dur}" aria-label="المدة بالدقايق"><span>دقيقة</span></label></div>
  <button type="button" class="more" data-a="amore" aria-expanded="${s.more}"><span><b>${s.from?`زي آخر حصة لـ${esc(s.from)}`:"التفاصيل"}</b><small>${esc(sum)}</small></span>${icon("down",20)}</button>
  ${s.more?`<div class="det">
    ${seg("asource",[["private","خاص"],["center","مركز"]],s.source)}${s.source==="center"?`<label class="fld"><span>اسم المركز</span><input id="acent" data-in="acenter" value="${esc(s.centerName)}"></label>`:""}
    <label class="fld"><span>المادة</span><input id="asub" data-in="asubject" value="${esc(s.subject)}" placeholder="اختياري"></label>
    <h3>المكان</h3>${seg("aplace",PLACES.map(p=>[p,p]),s.place)}${s.place!=="حضوري"?`<label class="fld"><span>رابط الحصة</span><input id="alink" dir="ltr" inputmode="url" data-in="alink" value="${esc(s.link)}" placeholder="https://"></label>`:""}
    ${s.role==="learn"?"":`<div class="line"><span><b>تسجيل الحضور</b><small>${s.attendance?"هنسألك بعد كل حصة":"الحصة بتتحسب لوحدها أول ما تخلص"}</small></span>${sw("aatt",s.attendance,"تسجيل الحضور")}</div>
    <h3>الحساب</h3>${seg("abill",[["none","من غير"],["monthly","شهري"],["package","باقة حصص"]],s.bill)}${s.bill==="package"?`<div class="chips">${[4,8,12,16].map(n=>chip("asize",n,n+" حصص".replace("حصص",n>10?"حصة":"حصص"),s.size===n)).join("")}<label class="num"><input id="asz" type="number" inputmode="numeric" min="1" max="100" data-ch="asizen" value="${s.size}" aria-label="عدد حصص الباقة"><span>حصة</span></label></div><label class="fld"><span>أول يوم في الباقة</span><input id="abs" type="date" data-ch="abstart" value="${s.bstart}"></label>`:""}`}
    <h3>نبّهني قبلها بـ</h3><div class="chips">${LEADS.map(([m,t])=>chip("alead",m,t,s.leads.includes(m))).join("")}${s.leads.filter(m=>!LEADS.some(l=>l[0]===m)).map(m=>chip("alead",m,D.durLabel(m),true)).join("")}<label class="num"><input id="aleadn" type="number" inputmode="numeric" min="1" max="10080" data-ch="aleadn" aria-label="وقت تاني بالدقايق"><span>دقيقة</span></label></div>
    ${!s.id&&w?`<h3>الحصة بدأت إمتى؟</h3>${seg("astart",[["now","من دلوقتي"],["old","بدأت قبل كده"]],s.start?"old":"now")}${s.start?`<label class="fld"><span>أول حصة كانت يوم</span><input id="astd" type="date" max="${D.today()}" data-ch="astd" value="${s.start}"></label><p class="hint">الحصص اللي فاتت من اليوم ده هتتسجل «اتدرست» لوحدها.</p>`:""}`:""}
    <label class="fld"><span>ملاحظات</span><textarea id="anotes" rows="2" data-in="anotes">${esc(s.notes)}</textarea></label></div>`:""}</div>`;
}
function check(s){
  const ok1=s.role==="learn"?!!s.name.trim():s.who.length>0,w=s.weekly==="1",ok2=w?s.days.length>0&&(s.per?s.days.every(d=>s.times[d]):!!s.time):!!s.time;
  let c=null;if(ok2){const slots=w?s.days.map(d=>[d,s.per?s.times[d]:s.time]):[[D.dow(s.date),s.time]];for(const[d,t]of slots){c=D.clash(d,t,s.dur,s.id,w?null:s.date);if(c)break}}
  return {ok1,ok2,c};
}
function whenText(s){const w=s.weekly==="1";if(!w)return s.time?`${D.dayLabel(s.date)} ${D.dateLabel(s.date)}، ${D.fmt(s.time)}`:"اختار الساعة";
  if(!s.days.length)return "اختار اليوم والساعة";const ds=[...s.days].sort();if(s.per)return ds.map(d=>`${D.DAYS_S[d]} ${s.times[d]?D.fmt(s.times[d]):"؟"}`).join("، ");return `كل ${ds.map(d=>D.DAYS_S[d]).join(" و")}${s.time?`، ${D.fmt(s.time)}`:"، اختار الساعة"}`}
function whoText(s){if(s.role==="learn")return s.name||"درس ليا";const n=s.who.map(i=>person(s,i)).filter(Boolean);return n.length===0?"اختار الطالب":n.length===1?n[0].name:(s.name||`مجموعة من ${n.length}`)}
function addView(s){
  const {ok1,ok2,c}=check(s),d=UI.desk(),fs=s.who.map(i=>person(s,i)).filter(Boolean).slice(0,4),ready=ok1&&ok2;
  const t0=s.per?s.times[s.ad]:s.time,tzl=s.who[0]&&t0?tzNote(s.who[0],s.weekly==="1"?D.nextDate(s.per?s.ad:(s.days[0]??0)):s.date,t0):"";
  const two=!d&&s.step===1;
  const foot=two?`<footer class="sfoot"><p class="mini">${fs.map(x=>face(x.face,"s36")).join("")}<b>${esc(whoText(s))}</b></p>${s.fixed&&ok1?`<button class="btn big" data-a="savelesson">احفظ ${D.fmt(s.time)}</button>`:""}<button class="btn big ${s.fixed&&ok1?"ghost":""}" data-a="astep" data-v="2" ${ok1?"":"disabled"}>${s.fixed&&ok1?"عدّل الوقت":"إمتى؟"}</button></footer>`
  :`<footer class="sfoot"><p>${c?`<b class="wtxt">فيه ${esc(D.shortTitle(c.lesson))} في نفس الوقت</b>`:`<b>${esc(whoText(s))}</b>`}<span>${whenText(s)}${tzl}</span></p><button class="btn big" data-a="savelesson" ${ready?"":"disabled"}>${s.id?"احفظ التعديل":c?"احفظ برضه":"احفظ الحصة"}</button></footer>`;
  const h=s.id?"تعديل الحصة":two?"مين الطالب؟":d?"حصة جديدة":"إمتى؟";
  return `<header class="shead"><button class="ib" data-a="${!d&&s.step===2&&!s.id?"astep":"close"}" data-v="1" aria-label="${!d&&s.step===2&&!s.id?"رجوع":"إغلاق"}">${icon(!d&&s.step===2&&!s.id?"prev":"x")}</button><div><h2>${h}</h2></div>${!d&&s.step===2?`<span class="hfaces">${fs.map(x=>face(x.face,"s40")).join("")}</span>`:""}</header>
  <div class="sbody ${d?"cols":""}">${d?`<div>${whoBox(s)}</div><div>${whenBox(s)}</div>`:s.step===1?whoBox(s):(s.id?`<details class="edw"><summary>${esc(whoText(s))}<span>غيّر الطلاب</span></summary>${whoBox(s)}</details>`:"")+whenBox(s)}</div>${foot}`;
}
A.astep=v=>{st().step=+v;paintSheet();const b=document.querySelector("#sheet .sbody");if(b)b.scrollTop=0};
IN.aq=v=>{st().q=v;re()};IN.aname=v=>{st().name=v;soft()};IN.ateacher=v=>st().teacher=v;IN.acenter=v=>st().centerName=v;IN.asubject=v=>st().subject=v;IN.alink=v=>st().link=v.trim();IN.anotes=v=>st().notes=v;IN.abstart=v=>{st().bstart=v||D.today()};
IN.adurn=v=>{st().dur=Math.max(10,Math.min(300,+v||60));re()};IN.asizen=v=>{st().size=Math.max(1,Math.min(100,+v||8));re()};
// تحديث الزرار من غير ما نعيد رسم الخانة اللي بيكتب فيها
function soft(){const s=st(),{ok1,ok2}=check(s),b=document.querySelector("#sheet .sfoot .btn:last-child");if(b)b.disabled=!(b.dataset.a==="astep"?ok1:ok1&&ok2);const t=document.querySelector("#sheet .sfoot b:not(.wtxt)");if(t)t.textContent=whoText(s)}
A.pickst=id=>{const s=st(),i=s.who.indexOf(id);if(i>=0)s.who.splice(i,1);else s.who.push(id);s.gid=null;if(!s.id)prefill(s);s.q="";re()};
A.pickgroup=id=>{const s=st(),l=D.lesson(id);if(s.gid===id){s.gid=null;s.who=[];s.name=""}else{s.gid=id;s.who=[...l.studentIds];s.name=l.name;if(!s.id)prefill(s);s.from=l.name}re()};
A.newst=()=>{const s=st(),name=s.q.trim().replace(/\s+/g," ");if(!name)return;const n={id:D.makeId("st"),name,face:Faces.suggest(name),level:"مبتدئ",country:"مصر",tz:"Africa/Cairo",phone:"",email:"",book:"",notes:"",source:"private",center:"",follow:[],joined:D.today()};s.newS.push(n);s.who.push(n.id);s.q="";re()};
const lastNew=()=>{const s=st();return s.newS.filter(n=>s.who.includes(n.id)).pop()};
A.nkind=k=>{const n=lastNew();n.face={...n.face,kind:k};re()};A.ncolor=c=>{const n=lastNew();n.face={...n.face,color:c};re()};
A.role=v=>{const s=st();s.role=v;s.name="";s.who=[];re()};
A.toevent=()=>{const s=st(),d=s.date,t=s.time;closeSheet(true);UI.openEvent(null,{date:d,time:t})};
A.aweek=v=>{const s=st();s.weekly=v;if(v==="0"&&s.days.length)s.date=D.nextDate(s.days[0],s.date);if(v==="1"&&!s.days.length)s.days=[D.dow(s.date)];s.per=false;re()};
A.aday=v=>{const s=st(),i=s.days.indexOf(+v);if(i>=0){s.days.splice(i,1);if(s.per&&s.ad===+v)s.ad=s.days[0]}else{s.days.push(+v);if(s.per)s.ad=+v}if(s.days.length<2&&s.per){s.time=s.times[s.days[0]]||"";s.per=false}s.fixed=false;re()};
A.adate=v=>{st().date=v;st().fixed=false;re()};
A.aper=()=>{const s=st();if(s.per){s.time=s.times[s.ad]||s.time;s.per=false}else{s.per=true;s.days.forEach(d=>s.times[d]=s.times[d]||s.time);s.ad=[...s.days].sort()[0]}re()};
A.aactive=v=>{st().ad=+v;re()};A.adur=v=>{st().dur=+v;re()};A.amore=()=>{const s=st();s.more=!s.more;re()};
A.asource=v=>{st().source=v;re()};A.aplace=v=>{st().place=v;re()};A.aatt=()=>{const s=st();s.attendance=!s.attendance;re()};A.abill=v=>{st().bill=v;re()};A.asize=v=>{st().size=+v;re()};
IN.aleadn=v=>{const s=st(),n=Math.round(+v);if(n>0&&n<=10080&&!s.leads.includes(n)&&s.leads.length<5)s.leads.push(n);re()};
A.astart=v=>{st().start=v==="old"?D.addDays(D.today(),-28):"";re()};IN.astd=v=>{const s=st();if(v&&v<=D.today())s.start=v;re()};
A.alead=v=>{const s=st(),n=+v,i=s.leads.indexOf(n);if(i>=0)s.leads.splice(i,1);else if(s.leads.length<5)s.leads.push(n);re()};
A.savelesson=()=>{
  const s=st(),w=s.weekly==="1",learn=s.role==="learn";
  if(s.link&&!/^https?:\/\//i.test(s.link))s.link="https://"+s.link;
  const old=s.id&&D.lesson(s.id);
  const bill=s.bill==="none"||learn?null:s.bill==="monthly"?{mode:"monthly"}:{mode:"package",size:s.size,start:s.bstart};
  const grp=!learn&&s.who.length>1,x={studentIds:learn?[]:s.who,studentType:grp?"group":"individual",name:grp||learn?s.name.trim()||(grp?"مجموعة "+s.who.map(i=>D.firstName(person(s,i).name)).slice(0,2).join(" و"):""):"",teacher:s.teacher,role:s.role,subject:s.subject.trim(),place:s.place,link:s.place==="حضوري"?"":s.link,lessonSource:s.source,centerName:s.source==="center"?s.centerName.trim():"",attendance:s.attendance?"on":"off",billing:bill,reminders:s.leads,notes:s.notes,
    schedules:w?s.days.map(d=>{const time=s.per?s.times[d]:s.time;/* ميعاد فات النهارده بيبدأ من الأسبوع الجاي */return {day:d,time,duration:s.dur,...(!s.id&&!s.start&&d===D.dow(D.today())&&D.toMin(time)<D.now().min?{from:D.addDays(D.today(),1)}:{})}}):[{day:D.dow(s.date),time:s.time,duration:s.dur}],...(!s.id&&w&&s.start?{start:s.start}:{}),...(w?(old&&old.once?{once:undefined}:{}):{once:s.date})};
  if(grp&&!(old&&old.color))x.color=person(s,s.who[0]).face.color;
  if(s.id)x.id=s.id;
  const first=w?s.days.map(d=>!s.id&&d===D.dow(D.today())&&D.toMin(s.per?s.times[d]:s.time)<D.now().min?D.addDays(D.today(),7):D.nextDate(d)).sort()[0]:s.date,label=whoText(s);
  closeSheet(true);UI.refocus();const id=D.saveLesson(x,s.newS.filter(n=>s.who.includes(n.id)));sound("save");
  if(UI.showWeek&&first)UI.flash=id;
  toast(s.id?`${label}: اتحفظ التعديل`:`${label}: اتضافت ${D.dayLabel(first)} ${D.fmt(s.per?s.times[D.dow(first)]:s.time)}`,{undo:1,...(document.documentElement.dataset.page==="schedule"?{}:{act:"شوفها في الجدول",fn:()=>{UI.showWeek(first,id)}})});
  if(document.documentElement.dataset.page==="schedule")UI.showWeek(first,id);
};
}
