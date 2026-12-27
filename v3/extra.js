// ملاحظات اليوم، دخول حساب عضو، حساب الطالب على الموقع، أدوات الطلاب، وعرض الجدول.
{
const {esc,icon,face,lface,tintKey,seg,chip,sw,shead,A,IN,toast,sound,openSheet,closeSheet,paintSheet,confirm}=UI;
const st=()=>UI.top().st,re=()=>paintSheet();
// رسومات مواعيدي الخطية، بلون الشاشة
UI.ill=(f,cls)=>`<div class="ill ${cls||""}" style="--m:url(assets/${f})" aria-hidden="true"></div>`;

/* ================= تحت حصص اليوم ================= */
const dueFollow=()=>D.students().flatMap(s=>s.follow.filter(f=>!f.done&&(f.date||"")<=D.today()).map(f=>({s,f})));
UI.todayExtras=()=>{
  const t=D.today(),mine=D.s.notes.filter(n=>n.date===t),late=D.lateNotes(),fo=dueFollow(),fin=D.packages().filter(p=>p.finished),tm=D.addDays(t,1),nx=D.occ(tm).filter(o=>o.state!=="miss");
  return `${fin.map(p=>`<div class="nudge pkn">${lface(p.lesson)}<span><b>باقة ${esc(D.shortTitle(p.lesson))} خلصت</b><small>آخرها ${D.dateLabel(p.end)}</small></span><button class="btn sm" data-a="renew" data-v="${p.lesson.id}">جدّد</button></div>`).join("")}
  <section class="notes"><h2>افتكر النهارده</h2><ul>${fo.map(({s,f})=>`<li><button class="ck" data-a="fdone" data-v="${s.id}|${f.id}" aria-label="تمت: ${esc(f.text)}"></button><a href="#student-${s.id}">${face(s.face,"s36")}<span>${esc(f.text)}</span></a></li>`).join("")}${mine.map(n=>`<li class="${n.done?"dn":""}"><button class="ck" role="checkbox" aria-checked="${n.done}" data-a="ndone" data-v="${n.id}" aria-label="${esc(n.text)}">${n.done?icon("check",18):""}</button><span>${esc(n.text)}</span><button class="nx" data-a="ndel" data-v="${n.id}" aria-label="امسح الملاحظة">${icon("x",16)}</button></li>`).join("")}</ul>
  ${late.length?`<button class="link" data-a="ncarry">${late.length===1?"ملاحظة فاضلة":`${late.length} ملاحظات فاضلين`} من قبل كده، هاتهم هنا</button>`:""}
  <form class="inl" data-submit="nadd"><input id="nnew" placeholder="اكتب حاجة تفتكرها" aria-label="ملاحظة جديدة" autocomplete="off"><button class="btn" aria-label="ضيف الملاحظة">${icon("plus")}</button></form></section>
  ${nx.length?`<button class="tmr" data-a="tomorrow"><span class="fs">${nx.slice(0,5).map(o=>lface(o.lesson,"s40")).join("")}</span><span><b>بكرة ${D.lessonsN(nx.length)}</b><small>أولها ${D.fmt(nx[0].time)}، ${esc(D.shortTitle(nx[0].lesson))}</small></span>${icon("next",18)}</button>`:""}`;
};
A.nadd=(v,f)=>{const i=f.querySelector("input"),t=i.value.trim();if(!t)return;D.mutate("",S=>{S.notes.push({id:D.makeId("n"),date:D.today(),text:t,done:false})});sound("save");const n=document.getElementById("nnew");if(n)n.focus({preventScroll:true})};
A.ndone=id=>{const n=D.s.notes.find(n=>n.id===id);D.mutate("",()=>{n.done=!n.done});if(n.done)sound("present")};
A.ndel=id=>{D.mutate("",S=>{S.notes=S.notes.filter(n=>n.id!==id)});toast("الملاحظة اتمسحت",{undo:1})};
A.ncarry=()=>{D.mutate("",()=>D.lateNotes().forEach(n=>{n.date=D.today()}));toast("اتنقلت للنهارده",{undo:1})};
A.tomorrow=()=>UI.showDay(D.addDays(D.today(),1));

/* ================= ادخل حسابه (للقراية بس) ================= */
A.enterm=id=>{const m=D.s.members.find(m=>m.id===id);closeSheet(true);D.enter(m);UI.refocus();UI.theme();UI.go("today")};
A.leavem=()=>{closeSheet(true);D.leave();UI.moving=null;UI.refocus();UI.theme();UI.go("admin")};
UI.roMsg=()=>toast(`إنت جوه حساب ${D.viewing?D.viewing.name:""}، للقراية بس`);

/* ================= حساب الطالب على الموقع ================= */
let shown=null,tm=0;
UI.acctBox=s=>{const a=s.acct;if(D.viewing)return "";if(!a||!a.user)return `<h2>حسابه على الموقع</h2><button class="btn ghost" data-a="acct" data-v="${s.id}">${icon("plus",20)}ضيف اسم المستخدم والكلمة</button>`;
  const on=shown===s.id;return `<div class="line"><h2>حسابه على الموقع</h2><button class="ib" data-a="acct" data-v="${s.id}" aria-label="تعديل حسابه">${icon("edit",20)}</button></div><div class="acct"><div><small>اسم المستخدم</small><b dir="ltr">${esc(a.user)}</b><button data-a="acopy" data-v="${s.id}|user">نسخ</button></div><div><small>كلمة السر</small><b dir="ltr">${on?esc(a.pass||"—"):"••••••••"}</b><button data-a="ashow" data-v="${s.id}">${on?"خبّيها":"ورّيها"}</button><button data-a="acopy" data-v="${s.id}|pass">نسخ</button></div></div><p class="hint">${on?"هتستخبى لوحدها بعد 30 ثانية.":"ما تبعتهاش في جروب."}</p>`};
A.ashow=id=>{clearTimeout(tm);shown=shown===id?null:id;if(shown)tm=setTimeout(()=>{shown=null;if(!UI.stack.length)UI.render()},30000);UI.render()};
UI.hidePass=()=>{shown=null;clearTimeout(tm)};
A.acopy=v=>{const[i,k]=v.split("|");UI.copy(D.student(i).acct[k]||"")};
A.acct=id=>{const a=D.student(id).acct||{};openSheet(s=>`${shead("حسابه على الموقع",esc(D.student(id).name))}<form class="sbody" data-submit="acctsave" data-id="${id}"><label class="fld"><span>اسم المستخدم</span><input id="acu" dir="ltr" autocomplete="off" value="${esc(a.user||"")}"></label><label class="fld"><span>كلمة السر</span><input id="acp" dir="ltr" autocomplete="off" value="${esc(a.pass||"")}"></label><button class="btn big wide">احفظ</button>${a.user?`<button type="button" class="btn ghost wide badt" data-a="acctdel" data-v="${id}">شيل الحساب من ملفه</button>`:""}</form>`,{},{label:"حساب الطالب"})};
A.acctsave=(v,f)=>{const u=document.getElementById("acu").value.trim(),p=document.getElementById("acp").value;if(!u){toast("اكتب اسم المستخدم");return}closeSheet(true);D.mutate("حساب طالب اتعدل",()=>{D.student(f.dataset.id).acct={user:u,pass:p}});sound("save");toast("بيانات حسابه اتحفظت",{undo:1})};
A.acctdel=id=>{closeSheet(true);D.mutate("حساب طالب اتشال",()=>{delete D.student(id).acct});toast("اتشال من ملفه",{undo:1})};

/* ================= أدوات الطلاب ================= */
const row=(a,i,t,s)=>`<button class="mrow" data-a="${a}">${icon(i,24)}<span><b>${t}</b><small>${s}</small></span>${icon("next",18)}</button>`;
A.sttools=()=>openSheet(()=>`${shead("أدوات الطلاب")}<div class="sbody">${D.viewing?"":row("pickmode","check","حدّد أكتر من طالب","وقّفهم أو غيّر مستواهم مرة واحدة")}${row("stsum","people","ملخص طلابك","المستويات والبلاد والساعة عندهم")}${D.viewing?"":row("importst","up","هات طلاب من ملف","CSV من Excel")}${row("stexport","save","نزّل قايمة الطلاب","ملف بيفتح في Excel")}</div>`,{},{label:"أدوات الطلاب"});
const by=(l,f)=>Object.entries(l.reduce((m,x)=>{const k=f(x)||"غير محدد";(m[k]=m[k]||[]).push(x);return m},{})).sort((a,b)=>b[1].length-a[1].length);
A.stsum=()=>{closeSheet(true);const l=D.students(),bars=g=>{const mx=g[0]?g[0][1].length:1;return g.map(([k,v])=>`<div class="sb"><b>${esc(k)}</b><span><i style="width:${v.length/mx*100}%"></i></span><em>${v.length}</em></div>`).join("")};
  openSheet(()=>`${shead(D.studentsN(l.length))}<div class="sbody"><h3>المستوى</h3>${bars(by(l,s=>s.level))}<h3>بيدرسوا</h3>${bars(by(l,s=>s.source==="center"?s.center||"مركز":"خاص"))}<h3>البلد، والساعة هناك دلوقتي</h3>${by(l,s=>s.country).map(([k,v])=>`<div class="sc"><span class="fs">${v.slice(0,4).map(s=>face(s.face,"s40")).join("")}</span><span><b>${esc(k)}</b><small>${D.studentsN(v.length)}</small></span><strong>${D.fmt(D.zoneParts(D.nowAt(),v[0].tz).min)}</strong></div>`).join("")}</div>`,{},{label:"ملخص الطلاب"})};
const csv=rows=>"\ufeff"+rows.map(r=>r.map(c=>{c=String(c??"");if(/^[=+\-@]/.test(c))c="'"+c;return `"${c.replace(/"/g,'""')}"`}).join(",")).join("\r\n");UI.csv=csv;
const exportOf=l=>UI.saveFile("mawaeidi-students.csv",csv([["الاسم","البلد","المستوى","واتساب","الإيميل","الكتاب","بيدرس","معاك من","ملاحظات"],...l.map(s=>[s.name,s.country,s.level,s.phone,s.email,s.book,s.source==="center"?s.center||"مركز":"خاص",s.joined||"",s.notes])]),"text/csv").then(ok=>toast(ok?"القايمة نزلت":"الملف ما نزلش"));
A.stexport=()=>{closeSheet(true);exportOf(D.students())};
UI.picked=null;
A.pickmode=()=>{closeSheet(true);UI.picked=new Set();UI.render()};A.pickend=()=>{UI.picked=null;UI.render()};
A.pick1=id=>{const p=UI.picked;p.has(id)?p.delete(id):p.add(id);UI.render()};A.pickall=()=>{D.students().forEach(s=>UI.picked.add(s.id));UI.render()};
UI.pickBar=()=>{const n=UI.picked.size;return `<div class="mvbar pbar" role="status"><span><b>${n?`حدّدت ${D.studentsN(n)}`:"دوس على اللي عايزهم"}</b></span><button class="btn sm gold" data-a="pickdo" ${n?"":"disabled"}>اعمل إيه؟</button><button class="btn sm ghost" data-a="pickall">الكل</button><button class="btn sm ghost" data-a="pickend">إلغاء</button></div>`};
const sel=()=>[...UI.picked].map(D.student).filter(Boolean);
A.pickdo=()=>openSheet(()=>`${shead(D.studentsN(UI.picked.size))}<div class="sbody"><h3>خلّي مستواهم</h3><div class="chips">${["مبتدئ","متوسط","متقدم"].map(x=>chip("plevel",x,x)).join("")}</div><div class="btns col" style="margin-top:22px"><button class="btn ghost" data-a="ppause">يوقفوا فترة</button><button class="btn ghost" data-a="presume">يرجعوا يدرسوا</button>${UI.picked.size>1?`<button class="btn ghost" data-a="pgroup">اعمل لهم حصة مجموعة</button>`:""}<button class="btn ghost" data-a="pexport">نزّلهم في ملف</button></div></div>`,{},{label:"المحددين"});
const bulk=(msg,fn)=>{const l=sel();closeSheet(true);UI.picked=null;D.mutate(msg,()=>l.forEach(fn));sound("save");toast(`${D.studentsN(l.length)}: ${msg}`,{undo:1})};
A.plevel=v=>bulk(`المستوى بقى ${v}`,s=>{s.level=v});A.ppause=()=>bulk("واقفين من النهارده",s=>{s.pausedFrom=D.today()});A.presume=()=>bulk("رجعوا يدرسوا",s=>{delete s.pausedFrom;delete s.finished});
A.pexport=()=>{const l=sel();closeSheet(true);UI.picked=null;UI.render();exportOf(l)};
A.pgroup=()=>{const ids=sel().map(s=>s.id);closeSheet(true);UI.picked=null;UI.render();UI.openAdd({students:ids})};

/* ================= عرض الجدول ================= */
const flip=(k)=>{D.mutate("",S=>{S.settings[k]=!S.settings[k]})};
A.wopts=()=>openSheet(()=>{const s=D.s.settings;return `${shead("عرض الجدول")}<div class="sbody"><div class="line"><span><b>الحصص اللي ماحصلتش</b><small>بتبان باهتة ومشطوبة</small></span>${sw("omiss",!s.hideMiss,"الحصص اللي ماحصلتش")}</div><div class="line"><span><b>مواعيدك الشخصية</b><small>جنب الحصص</small></span>${sw("oev",!s.hideEv,"مواعيدك الشخصية")}</div><h3>شكل الساعة في الموقع كله</h3>${seg("oh24",[["0","5:30 م"],["1","17:30"]],s.h24?"1":"0")}</div>`},{},{label:"عرض الجدول"});
A.omiss=()=>flip("hideMiss");A.oev=()=>flip("hideEv");A.oh24=v=>D.mutate("",S=>{S.settings.h24=v==="1"});
}
