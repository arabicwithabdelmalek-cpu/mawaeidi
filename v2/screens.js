// محولات الشاشات: لكل شاشة دالة بتاخد قيم التصميم وترجّع نفس المفاتيح بالبيانات الحقيقية.
// V2A[اسم الشاشة] = (component, designValues, H) => ({...})
(function(){
const A=window.V2A=window.V2A||{};
const pad=n=>String(n).padStart(2,'0');
const toMin=t=>{const [h,m]=String(t).split(':').map(Number);return h*60+m};
const h12=(min,wp=true)=>{min=((min%1440)+1440)%1440;const h=Math.floor(min/60),m=min%60;return ((h+11)%12+1)+':'+pad(m)+(wp?(h<12?' ص':' م'):'')};
const durText=d=>d===60?'ساعة':d===90?'ساعة ونصف':d===120?'ساعتين':d===30?'نص ساعة':d===45?'45 د':d+' د';
const hm=min=>Math.floor(min/60)+':'+pad(min%60)+' س';
const lname=L=>L.studentType==='group'?'مجموعة «'+(L.name||'')+'»':(L.name||'بدون اسم');
const placeOf=L=>L.lessonSource==='center'&&L.centerName?L.centerName:(L.platform&&!/^https?:/i.test(L.platform)?L.platform:'');
const todOf=hour=>hour>=4&&hour<10?'dawn':hour<15?'noon':hour<19?'sunset':'night';
const S=c=>c.__s||(c.__s={day:null,mark:null});
const redraw=c=>{try{c.setState({__v2:Date.now()})}catch{}};
window.V2U={pad,toMin,h12,durText,hm,lname,placeOf,todOf,S,redraw};

// نموذج "اليوم" المشترك بين الموبايل والكمبيوتر
function today(c,H){
  const s=S(c);
  const td=H.today(), nowMin=toMin(H.nowTime()), sel=s.day||td, isToday=sel===td;
  const hour=Math.floor(nowMin/60), clock=h12(nowMin);
  const dt=new Date(td+'T12:00:00');
  const wd=new Intl.DateTimeFormat('ar-EG',{weekday:'long'}).format(dt);
  const mo=new Intl.DateTimeFormat('ar-EG',{month:'long'}).format(dt);
  const dateLabel=wd+' '+dt.getDate()+' '+mo;
  const name=H.userName();
  const greeting=(hour<12?'صباح الخير':'مساء الخير')+(name?'، '+name:'');
  const initial=name?name.trim().replace(/^عبد\s*/,'ع').charAt(0):'م';
  const names=['اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت','أحد'];
  const selDate=new Date(sel+'T12:00:00');
  const monday=H.addDays(sel,-((selDate.getDay()+6)%7));
  const days=names.map((label,i)=>{
    const key=H.addDays(monday,i);
    const busy=H.occurrences(key).some(o=>!H.inactive(o));
    const picked=key===sel,isT=key===td,past=key<td;
    return {name:label,num:String(Number(key.slice(8))),selected:String(picked),
      labelStyle:isT?'color:var(--brand);font-weight:700':'color:var(--muted)',
      style:picked?'background:var(--ink);color:var(--on-ink)':(!busy||past?'color:var(--muted)':'color:var(--text)')+(isT&&!picked?';box-shadow:inset 0 0 0 1.5px var(--ink)':''),
      dot:busy?(past?'#C3C9D3':'var(--gold)'):'transparent',
      pick:()=>{s.day=key;s.mark=null;redraw(c)}};
  });
  const occ=H.occurrences(sel), active=occ.filter(o=>!H.inactive(o));
  let next=null,ongoing=false;
  if(isToday){next=active.find(o=>H.status(o)==='ongoing');if(next)ongoing=true;else next=active.find(o=>H.status(o)==='upcoming')}
  const openO=o=>()=>H.go('status',{l:o.lesson.id,d:o.date,t:o.time});
  let nv={hasNext:false};
  if(next){
    const L=next.lesson,start=toMin(next.time),end=start+(L.duration||60);
    const secNow=nowMin*60+new Date().getSeconds();
    let left=ongoing?end*60-secNow:start*60-secNow;if(left<0)left=0;
    const h=Math.floor(left/3600),m=Math.floor(left%3600/60),sx=left%60;
    const st=H.studentTime(next),place=placeOf(L);
    nv={hasNext:true,next,
      nextLabel:(ongoing?'الحصة الحالية · ':'الحصة القادمة · ')+(L.type==='learn'?'أدرس':'أدرِّس'),
      nextWhen:ongoing?'تنتهي بعد':'تبدأ بعد',nextName:lname(L),
      nextMeta:h12(start,false)+' – '+h12(end)+(place?' · '+place:''),
      nextTime:h12(start,false)+' – '+h12(end),nextPlace:place,
      hasNextZone:!!st,nextZone:st?'عنده '+st.time+' · '+st.label:'',
      countdown:pad(h)+':'+pad(m)+':'+pad(sx),
      countAria:(ongoing?'تنتهي بعد ':'تبدأ بعد ')+h+' ساعة و'+m+' دقيقة',
      waitPct:Math.max(0,Math.min(100,100-left/10800*100)).toFixed(2)+'%',
      enter:()=>{if(/^https?:/i.test(L.platform||''))window.open(L.platform,'_blank','noopener');else openO(next)()},
      details:openO(next)};
  }
  const needs=o=>H.ended(o)&&H.rawStatus(o)==='default'&&o.lesson.type==='teach'&&o.lesson.studentType!=='group';
  const pending=isToday?occ.filter(needs):[];
  const ask=pending.length?pending[pending.length-1]:null;
  const ctx=o=>({lessonId:o.lesson.id,date:o.date,time:o.time,kind:o.kind,recordId:o.recordId});
  const labels={completed:'حضر',cancelled_counted:'غاب',cancelled_unpaid:'غاب بعذر'};
  const doMark=status=>async()=>{if(!ask)return;const cx=ctx(ask),who=ask.lesson.name,t=h12(toMin(ask.time),false);
    if(await H.setStatus(cx,status)){s.mark={c:cx,text:'تم: '+who+' '+labels[status]+' حصة '+t};redraw(c)}};
  const undo=async()=>{const m=s.mark;if(m&&await H.setStatus(m.c,'automatic')){s.mark=null;redraw(c)}};
  const chipFor=o=>{const raw=H.rawStatus(o);
    if(raw==='completed')return['background:var(--soft);color:var(--brand)',o.lesson.studentType==='group'?'تمت':'حضر'];
    if(raw==='cancelled_counted')return['background:#FDE7E5;color:var(--bad)','غاب'];
    if(raw==='cancelled_unpaid')return['background:var(--learn-bg);color:var(--learn)','غاب بعذر'];
    if(raw==='free')return['background:var(--soft);color:var(--brand)','مجانية'];
    if(raw==='rescheduled')return['background:var(--line2);color:var(--muted)','اتأجلت'];
    if(needs(o))return['background:var(--learn-bg);color:var(--learn)','سجّل الحضور'];
    return['background:var(--soft);color:var(--brand)','تمت']};
  const rows=[];let nowIn=!isToday;
  const firstFuture=isToday?occ.findIndex(o=>!H.ended(o)):-1;
  occ.forEach((o,i)=>{
    const L=o.lesson,last=i===occ.length-1;
    if(!nowIn&&i===firstFuture){const g=toMin(o.time)-nowMin;rows.push({isNow:true,isRow:false,border:'border-bottom: 1px solid var(--soft)',gap:g>0?'فراغ '+hm(g):''});nowIn=true}
    const ended=isToday?H.ended(o):sel<td, isNext=next&&o===next, learn=L.type==='learn';
    const sep=last?'':'border-bottom: 1px solid var(--soft); ';
    const people=L.studentType==='group'?((L.groupStudents||[]).length?(L.groupStudents||[]).length+' طلاب':'مجموعة'):'فردي';
    const meta=[durText(L.duration||60),learn?null:people,placeOf(L)].filter(Boolean).join(' · ');
    const [chip,chipText]=chipFor(o);
    const row={o,isNow:false,isRow:true,time:h12(toMin(o.time)),timeShort:h12(toMin(o.time),false),name:lname(L),meta,
      showChip:false,showNext:false,showAtt:false,showLearn:false,chip:'',chipText:'',ended,learn,isNext:!!isNext,open:openO(o),
      att:()=>H.go('attendance',{l:L.id,d:o.date,t:o.time})};
    if(learn)Object.assign(row,{box:sep+'background: var(--learn-bg)',timeStyle:'font-weight: 600; color: var(--learn)',nameStyle:'font-weight: 600',metaStyle:'color: var(--learn)',showLearn:true});
    else if(isNext)Object.assign(row,{box:sep+'background: var(--line2); box-shadow: inset -3px 0 0 var(--ink)',timeStyle:'font-weight: 700; color: var(--brand)',nameStyle:'font-weight: 700',metaStyle:'color: var(--muted)',showNext:true});
    else if(ended||H.inactive(o))Object.assign(row,{box:sep+'color: var(--muted)',timeStyle:'font-weight: 600',nameStyle:'font-weight: 600',metaStyle:'',showChip:true,chip,chipText});
    else Object.assign(row,{box:sep,timeStyle:'font-weight: 600',nameStyle:'font-weight: 600',metaStyle:'color: var(--muted)',showAtt:L.studentType==='group'});
    rows.push(row);
  });
  if(isToday&&!nowIn&&occ.length)rows.push({isNow:true,isRow:false,border:'',gap:''});
  if(isToday&&nowIn&&rows.length&&rows[rows.length-1].isNow)rows[rows.length-1].border='';
  const n=active.length;
  const teachMin=active.filter(o=>o.lesson.type==='teach').reduce((a,o)=>a+(o.lesson.duration||60),0);
  const countText=n===0?'مفيش حصص':n===1?'حصة واحدة':n===2?'حصتين':n<=10?n+' حصص':n+' حصة';
  const summary=countText+(teachMin?' · تدريس '+hm(teachMin):'');
  const dayName=new Intl.DateTimeFormat('ar-EG',{weekday:'long'}).format(selDate);
  const listTitle=isToday?'جدول اليوم':'جدول '+dayName;
  let gap=null;
  if(isToday){const fut=active.filter(o=>!H.ended(o));
    for(let i=0;i+1<fut.length;i++){const a=toMin(fut[i].time)+(fut[i].lesson.duration||60),b=toMin(fut[i+1].time);if(b-a>=90&&a>=nowMin){gap=[a,b];break}}}
  // حصص ورا بعض (أقل من 10 دقايق بينهم)
  let b2b=null;
  for(let i=0;i+1<active.length&&!b2b;i++){const A1=active[i],B1=active[i+1];const e=toMin(A1.time)+(A1.lesson.duration||60),st=toMin(B1.time);
    if(st-e>=0&&st-e<10)b2b={a:A1,b:B1,gap:st-e,e}}
  const endedTeach=isToday?occ.filter(o=>H.ended(o)&&o.lesson.type==='teach'&&o.lesson.studentType!=='group').length:0;
  return {s,td,sel,isToday,nowMin,clock,dateLabel,greeting,initial,days,occ,active,rows,summary,listTitle,dayName,
    tod:todOf(hour),...nv,
    askOpen:!!ask&&!s.mark,askDone:!!s.mark,
    askText:ask?'هل حضر '+ask.lesson.name+' حصة '+h12(toMin(ask.time),false)+'؟':'',
    doneText:s.mark?s.mark.text:'',
    markPresent:doMark('completed'),markAbsent:doMark('cancelled_counted'),markExcused:doMark('cancelled_unpaid'),undo,
    allDone:isToday&&!ask&&endedTeach>0,
    hasGap:!!gap,gapFrom:gap?h12(gap[0],false):'',gapTo:gap?h12(gap[1]):'',
    addInGap:()=>H.go('add',gap?{t:pad(Math.floor(gap[0]/60))+':'+pad(gap[0]%60),d:sel}:{d:sel}),
    hasB2B:!!b2b,
    b2bTitle:b2b?'حصص ورا بعض '+(isToday?'النهارده':'يوم '+dayName)+':':'',
    b2bText:b2b?b2b.a.lesson.name+' '+h12(toMin(b2b.a.time),false)+' – '+h12(b2b.e)+'، وبعدها '+b2b.b.lesson.name+' '+h12(toMin(b2b.b.time))+'. '+(b2b.gap?b2b.gap+' دقايق بس بينهم.':'مفيش وقت بينهم.'):'',
    hasPending:pending.length>0,pendingCount:String(pending.length),pendingAria:pending.length+' حضور لم يُسجَّل'};
}
window.V2Today=today;
A.home=(c,d,H)=>{const m=today(c,H);delete m.s;delete m.occ;delete m.active;delete m.next;return m};
})();
