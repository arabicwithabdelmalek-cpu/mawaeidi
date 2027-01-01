// محولات الشاشات: لكل شاشة دالة بتاخد قيم التصميم وترجّع نفس المفاتيح بالبيانات الحقيقية.
// V2A[اسم الشاشة] = (component, designValues, H) => ({...})
// الشاشة اللي مالهاش محول هنا لسه ما اتربطتش، والتطبيق بيفتح مكانها الشاشة القديمة (host.js → LEGACY).
(function(){
  const A=window.V2A=window.V2A||{};
  const pad=n=>String(n).padStart(2,"0");
  const toMin=t=>{const [h,m]=String(t||"0:0").split(":").map(Number);return h*60+(m||0)};
  // زرار الساعة: بيفتح نافذة الاختيار، وبيدّي النتيجة لنفس الدالة كأنها خانة عادية
  const timeOpener=(value,set,title)=>e=>{if(e&&e.preventDefault)e.preventDefault();window.V2Time?.open(e&&e.currentTarget,{value,title,onPick:v=>set({target:{value:v}})})};
  const timeLabel=v=>/^\d\d:\d\d$/.test(v||"")?h12(toMin(v)):"اختار الساعة";
  // مادة وشيخ الحصة دي بالذات (كل ميعاد ممكن يبقى ليه مادة)
  const detailsText=o=>[o&&o.subject,o&&o.teacher?"مع "+o.teacher:""].filter(Boolean).join(" · ");
  // المادة بتتكتب بس لو بيدرّس أكتر من مادة. لو كلها مادة واحدة فتكرارها على كل حصة زحمة من غير معنى
  const manySubjects=H=>{
    const names=new Set();
    for(const L of H.lessons?.()||[]){
      if(L.type==="learn")continue;
      const perDay=(L.schedules||[]).map(s=>s.subject).filter(Boolean);
      for(const x of perDay.length?perDay:[L.subject]){const v=String(x||"").trim();if(v)names.add(v)}
    }
    return names.size>1;
  };
  const briefDetails=(H,o)=>detailsText(o&&o.lesson?.type!=="learn"&&!manySubjects(H)?{...o,subject:""}:o);
  const h12=(min,withPeriod=true)=>{min=((min%1440)+1440)%1440;const h=Math.floor(min/60),m=min%60;return ((h+11)%12+1)+":"+pad(m)+(withPeriod?(h<12?" ص":" م"):"")};
  const durText=d=>d===60?"ساعة":d===90?"ساعة ونص":d===120?"ساعتين":d===30?"نص ساعة":d+" د";
  const hm=min=>Math.floor(min/60)+":"+pad(min%60)+" س";
  const hmLong=min=>{const h=Math.floor(min/60),m=min%60;return ((h?h+" س":"")+(h&&m?" ":"")+(m?m+" د":""))||"0 د"};
  // الحصة اللي عدّت ولسه ما اتسجلتش: اسمها واحد في كل الموقع
  // اسم فيه حروف إنجليزي قبل « · الساعة»: بنعزله عشان ترتيب السطر ما يتلخبطش
  const iso=n=>/[A-Za-zÀ-ʯ]/.test(n)?"\u2068"+n+"\u2069":n;
  // اسم المجموعة لوحده في الأماكن الضيقة، من غير كلمة «مجموعة»
  const shortTitle=L=>{const n=lessonTitle(L);return L.studentType==="group"?n.replace(/["«»“”]/g,"").replace(/^\s*مجموعة\s+/,"").trim()||n:n};
  // «اتحسبت لوحدها» معناها إن فيه تسجيل ناقص. مجموعة مالهاش كشف ناقص حصتها «تمت» وبس
  const autoCounted=(H,o)=>!!H.autoDone?.(o)&&!(o.lesson.studentType==="group"&&H.rollWaiting&&!H.rollWaiting(o));
  const waitAr=n=>countAr(n)+(n===2?" مستنيين تسجيل":" مستنية تسجيل");
  const countAr=n=>n===0?"مفيش حصص":n===1?"حصة واحدة":n===2?"حصتين":n<=10?n+" حصص":n+" حصة";
  const fmtDay=(key,opts)=>new Intl.DateTimeFormat("ar-EG-u-nu-latn",opts).format(new Date(key+"T12:00:00"));
  // لو اسم المجموعة فيه علامات تنصيص أصلًا ما نحطش «» حواليه، عشان ما يطلعش «درس "تقي"»
  const lessonTitle=L=>(L.studentType==="group"&&!/^(?:ال)?مجموع/.test(L.name||"")?(/["«»“”]/.test(L.name||"")?"مجموعة "+L.name:"مجموعة «"+(L.name||"")+"»"):(L.name||"بدون اسم"));
  const placeOf=L=>L.lessonSource==="center"&&L.centerName?L.centerName:(L.platform&&!/^https?:/i.test(L.platform)?L.platform:"");
  // «Zoom · 9:00» كانوا بيتقلبوا جنب بعض: كل جزء إنجليزي بيتعزل عن اللي حواليه
  const apart=x=>/[A-Za-z]/.test(x)?"\u2068"+x+"\u2069":x;
  const ctxOf=o=>({lessonId:o.lesson.id,date:o.date,time:o.time,kind:o.kind,recordId:o.recordId});
  const openStatus=(H,o)=>()=>H.go("status",{l:o.lesson.id,d:o.date,t:o.time,kind:o.kind,recordId:o.recordId||""});
  const stop=e=>{if(e&&e.stopPropagation)e.stopPropagation()};
  // الحضور بييجي من علامة متسجلة، مش من مجرد إن الوقت عدّى. «غاب» و«غاب بعذر» غياب حتى لو ما اتحسبتش من الباقة،
  // و«إنت لغيتها» و«الطلاب لغوا» إلغاء مش غياب. التسجيل القديم من غير سبب بيفضل بكلامه القديم.
  function attendance(H,o){
    const raw=H.rawStatus(o),kind=o.record?.attendanceKind||"";
    const teach=o.lesson.type==="teach",individual=teach&&o.lesson.studentType!=="group";
    if(raw==="rescheduled")return "rescheduled";
    const counted=raw==="cancelled_counted";
    if(counted||raw==="cancelled_unpaid"){
      if(teach&&(kind==="teacher"||kind==="students"))return kind;
      if(!individual)return !counted?"unpaid":teach?"students":"paid";
      if(counted?kind==="paid":kind!=="excused"&&kind!=="absent")return counted?"paid":"unpaid";
      return !H.ended(o)?"":kind==="excused"?"excused":"absent";
    }
    return individual&&H.ended(o)&&raw==="completed"?"present":"";
  }
  const outcomeText={present:"اتدرست",absent:"غاب",excused:"غاب بعذر",teacher:"إنت لغيتها",students:"الطلاب لغوا",paid:"اتلغت مدفوعة",unpaid:"اتلغت من غير دفع",rescheduled:"اتنقلت"};
  const countedOutcome=s=>s==="present"||s==="absent"||s==="excused";
  const calledOff=s=>s==="teacher"||s==="students"||s==="paid"||s==="unpaid";
  const labelFor=(H,o)=>o.lesson.type==="learn"?H.rawStatus(o)==="cancelled_counted"?"فاتتك":"اتلغت":
    outcomeText[attendance(H,o)]||outcomeText[o.record?.attendanceKind]||(H.rawStatus(o)==="cancelled_counted"?"غاب":"اتلغت");
  function attendanceHistory(H,date,current=H.occurrences(date)){
    const result=current.slice();
    const seen=new Set(current.map(o=>JSON.stringify([o.lesson.id,o.kind,o.time])));
    for(const lesson of H.lessons()){
      for(const record of lesson.sessionRecords||[]){
        if(record.kind!=="base"||record.date!==date||record.status==="default")continue;
        const key=JSON.stringify([lesson.id,"base",record.time]);
        if(seen.has(key))continue;
        seen.add(key);
        result.push({lesson,date,day:H.dayName(date),time:record.time,kind:"base",recordId:record.id,record});
      }
    }
    return result.sort((a,b)=>a.time.localeCompare(b.time));
  }
  // Personal appointments share the calendar, never the lesson counters.
  function appointments(H,dates,events=H.eventsList?.()||[]){
    const keys=new Set(dates);
    const rows=events.filter(e=>keys.has(e.date)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
      .map(e=>({title:e.title||"موعد",when:(dates.length>1?fmtDay(e.date,{weekday:"long"})+" · ":"")+h12(toMin(e.time)),
        open:()=>e.id?H.eventEditor(e.id):H.go("reminders")}));
    return {hasAppointments:!!rows.length,appointments:rows};
  }
  window.V2U={timeOpener,timeLabel,detailsText,briefDetails,appointments,attendanceHistory,attendance,countedOutcome,calledOff,outcomeText,labelFor,pad,toMin,h12,durText,hm,hmLong,countAr,waitAr,fmtDay,lessonTitle,placeOf,ctxOf,openStatus,stop,iso,shortTitle,autoCounted};

  // صورة جاهزة اختارها المعلم للطالب أو للحصة (محفوظة على الجهاز)
  function pickedAvatar(key){try{const v=key&&localStorage.getItem("mawaeidi.v2.avatar."+key);return /^avatar-(\d|1[0-2])$/.test(v||"")?v:""}catch{return ""}}
  function pickedPhoto(key){try{const v=key&&localStorage.getItem("mawaeidi.v2.photo."+key);return /^data:image\/(?:png|jpeg|webp);base64,/.test(v||"")?v:""}catch{return ""}}
  function face(name,key,photo,group=false){
    const value=String(key||name||"");
    let hash=0;
    for(const letter of value)hash=(hash*31+letter.codePointAt(0))>>>0;
    const real=!group&&/^(?:https:\/\/|blob:|data:image\/(?:png|jpeg|webp);base64,|\/[^/])/.test(photo||"")?photo:"";
    const up=!real?pickedPhoto(key):"";
    const av=!group&&!real&&!up?pickedAvatar(key):"";
    return {isGroup:group,group:String(group),letter:group||av||up?"":Array.from(String(name||"").trim())[0]||"؟",
      photo:real||up||(av?"assets/"+av+".webp":""),avatar:av,
      color:String(hash%6)};
  }
  window.V2U.face=face;
  // سعر الباقة أو الشهر الحالي، واتدفع ولا لسه. فاضي لو مفيش سعر متسجل
  window.V2U.payState=(H,L)=>{
    let M=null;try{M=window.parent.MawaeidiMoney}catch{}
    if(!M||H.money?.().state!=="ready")return null;
    const list=H.moneyAccount(L).periods,p=list.find(x=>x.current&&x.price),name=p&&M.currencyName(p.currency);
    if(!p)return null;
    return {paid:!(p.left>0),text:M.formatAmount(p.price)+" "+name+" · "+(!(p.left>0)?"اتدفعت":p.paid>0?"لسه "+M.formatAmount(p.left)+" "+name:"لسه ما اتدفعتش")};
  };
  // الكلام تحت زرار «تسجيل الحضور والغياب»، واحد في الإضافة والتعديل
  function attNote(group,on){
    return group?on?"بتسجّل كل طالب: حاضر، غايب أو بعذر.":"مش بتسجّل مين حضر ومين غاب في المجموعة دي."
      :on?"بعد كل حصة بتسجّل: اتدرست ولا ماحصلتش.":"الحصة بتتحسب «اتدرست» لوحدها أول ما تخلص.";
  }
  window.V2U.attNote=attNote;
  // وش الطالب من ملفه هو بس، بنفس الشكل في كل خانات شاشة الحصة
  function studentFace(s){const f=face(s.first_name||s.last_name||s.username,s.id,s.photo_url);return {src:f.avatar?"":f.photo,hasSrc:!!f.photo&&!f.avatar,av:f.avatar,letter:f.photo?"":f.letter}}
  window.V2U.studentFace=studentFace;window.V2U.pickedPhoto=pickedPhoto;

  // الشهري: «الشهر ده: X اتدرست · Y اتلغت» لكل حصة (من أول الشهر لحد النهارده، من غير فلوس)
  const tallyCache=new WeakMap();
  function monthTally(H){
    const list=H.lessons()||[],today=H.today(),slot=today+"|"+Math.floor(Date.now()/60000);
    const hit=tallyCache.get(list);if(hit&&hit.slot===slot)return hit.map;
    const map=new Map(),get=id=>{if(!map.has(id))map.set(id,{done:0,cancelled:0,total:0});return map.get(id)};
    const last=today.slice(0,8)+String(new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).getUTCDate()).padStart(2,"0");
    for(let d=today.slice(0,8)+"01";d<=last;d=H.addDays(d,1)){
      for(const o of H.occurrences(d)){
        const raw=H.rawStatus(o);if(raw==="rescheduled")continue;
        const t=get(o.lesson.id);t.total++;
        if(d>today)continue;
        if(raw==="completed"||raw==="free"||(raw==="default"&&H.autoDone&&H.autoDone(o)))t.done++;
        else if(raw==="cancelled_counted"||raw==="cancelled_unpaid")t.cancelled++;
      }
    }
    tallyCache.set(list,{slot,map});return map;
  }
  // الحساب اختياري: الحصة اللي ما اتحددش ليها «شهري» ما بيظهرش عليها أي عدّ
  const isMonthly=L=>!!L&&L.type==="teach"&&L.billing?.mode==="monthly";
  function monthLine(H,lessons){
    const map=monthTally(H);let done=0,cancelled=0,total=0,any=false;
    for(const L of lessons||[]){if(!isMonthly(L))continue;any=true;const t=map.get(L.id);if(t){done+=t.done;cancelled+=t.cancelled;total+=t.total}}
    if(!any)return null;
    return {done,cancelled,total,text:"الشهر ده: "+(done===1?"حصة واحدة":done===2?"حصتين":done+(done>=3&&done<=10?" حصص":" حصة"))+" اتدرست · "+cancelled+" اتلغت"};
  }
  window.V2U.monthLine=monthLine;window.V2U.isMonthly=isMonthly;
  // صورة الحصة: المجموعة، أو الطالب من ملفه
  function faceOf(H,L,studentFor=window.V2U.studentResolver(H.students?.()||[])){
    const group=L.studentType==="group";
    const student=!group&&L.type==="teach"&&studentFor(L);
    if(group)window.V2U.refreshGroupPhoto?.(H,L);
    // ملف الطالب الأول، وصورة الحصة القديمة بس لو ملفه من غير صورة
    const own=student&&(student.photo_url||pickedAvatar(student.id)||pickedPhoto(student.id));
    const key=!own&&(pickedAvatar(L.id)||pickedPhoto(L.id))?L.id:student?.id||L.student_id||L.id;
    return face(student?.first_name||L.name,key,student?.photo_url,group);
  }
  window.V2U.faceOf=faceOf;
  // ===== اليوم (موبايل: home، كمبيوتر: desktop) — نفس البيانات للاتنين =====
  function countdownAt(timer,seconds){
    const left=Math.max(0,timer.atMinute-seconds);
    const h=Math.floor(left/3600),m=Math.floor(left%3600/60),sec=left%60;
    return {
      // أكتر من ساعة: «14 س 20 د» من غير ثواني. آخر ساعة بس هي اللي بتعد بالثانية
      countLong:timer.atMinute>3600,countShort:timer.atMinute<=3600,
      hoursLeft:String(Math.floor(timer.atMinute/3600)),minutesLeft:String(Math.floor(timer.atMinute%3600/60)),hasMinutesLeft:timer.atMinute%3600>=60,
      countdown:pad(Math.floor(left/60))+":"+pad(sec),
      countAria:(timer.ongoing?"تنتهي بعد ":"تبدأ بعد ")+(h?h+" ساعة و":"")+m+" دقيقة و"+sec+" ثانية",
      waitPct:Math.max(0,Math.min(100,100-left/timer.total*100)).toFixed(2)+"%"
    };
  }

  // Rebuild the agenda on minute changes, events or resume. Ticking seconds
  // only touch the countdown text and progress, or the three hands.
  window.V2U.mountClock=function(c,world){
    let minute=Math.floor(Date.now()/60000),timer;
    function tick(){
      clearTimeout(timer);
      if(document.hidden)return;
      const now=new Date(),current=Math.floor(now.getTime()/60000);
      if(current!==minute){
        minute=current;
        c.setState({clockMinute:minute});
      }
      if(world&&c.__baseOffset!=null){
        const sec=(now.getUTCHours()*60+now.getUTCMinutes()+c.__baseOffset)*60+now.getUTCSeconds();
        for(const [hand,deg] of [["h",sec/120],["m",sec/10],["s",sec*6]]){
          const el=document.querySelector(".wclk-"+hand);
          if(el)el.style.transform="rotate("+deg%360+"deg)";
        }
      }else if(c.__countdown){
        const clock=document.querySelector(".upcoming .count-value");
        if(clock){
          const value=countdownAt(c.__countdown,now.getSeconds());
          const text=value.countShort&&(clock.querySelector("bdi .sc-interp")||clock.querySelector("bdi"));
          if(text&&text.textContent!==value.countdown)text.textContent=value.countdown;
          clock.setAttribute("aria-label",value.countAria);
          const fill=document.querySelector(".upcoming .wait-track>div");
          if(fill)fill.style.width=value.waitPct;
        }
      }
      // A sync or a return to Today may introduce a countdown mid-minute.
      timer=setTimeout(tick,1012-Date.now()%1000);
    }
    function resume(){minute=-1;tick()}
    document.addEventListener("visibilitychange",resume);
    tick();
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",resume)};
  };
  function todayModel(c,H){
    const st=c.state||{};
    const today=H.today();
    const nowMin=toMin(H.nowTime());
    const sel=st.v2day||H.params()?.selectedDay||today;
    const isToday=sel===today;
    const events=H.eventsList?.()||[];
    const appts=appointments(H,[sel],events);
    const hasEvent=(start,end)=>events.some(e=>e.date===sel&&start<=toMin(e.time)&&toMin(e.time)<end);
    const teachingMinutes=list=>list.reduce((sum,o)=>sum+(o.lesson.type==="teach"?(o.duration||o.lesson.duration||60):0),0);
    function intervalText(minutes){
      const h=Math.floor(minutes/60),m=minutes%60;
      const hours=!h?"":h===1?"ساعة":h===2?"ساعتين":h+(h<=10?" ساعات":" ساعة");
      const mins=!m?"":m===1?"دقيقة":m===2?"دقيقتين":m+(m<=10?" دقايق":" دقيقة");
      return [hours,mins].filter(Boolean).join(" و");
    }
    const clock=h12(nowMin);
    const hour=Math.floor(nowMin/60);
    const name=H.userName();
    const dateLabel=fmtDay(sel,{weekday:"long"})+" "+Number(sel.slice(8))+" "+fmtDay(sel,{month:"long"});
    const parts=(name||"").trim().split(/\s+/);
    const shortName=parts.slice(0,parts[0]==="عبد"?2:1).join(" ");
    const greeting=(isToday&&new Date(today+"T12:00:00").getDay()===5?"جمعة مباركة":hour<12?"صباح الخير":"مساء الخير")+(shortName?"،":"");
    const initial=name?name.trim().replace(/^عبد\s*/,"ع").charAt(0):"م";

    // شريط الأسبوع (اثنين ← أحد)
    const names=["اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت","أحد"];
    const selDate=new Date(sel+"T12:00:00");
    const monday=H.addDays(sel,-((selDate.getDay()+6)%7));
    // All date controls share draft preservation, including dates across weeks.
    const reduced=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches||
      document.querySelector(".river-page")?.dataset.motion==="false";
    function pickDay(key,fromAgenda=false){
      if(c.__savingQuick||c.__marking)return;
      if(key!==sel){
        const quickDays={...st.quickDays};
        if(st.quick)quickDays[sel]=st.quick;else delete quickDays[sel];
        const quick=quickDays[key]||null;
        delete quickDays[key];
        H.rememberDay(key);
        if(typeof document!=="undefined"&&!reduced()){
          requestAnimationFrame(()=>document.querySelector(".day-table")?.animate?.(
            [{opacity:.65,transform:"translateY(5px)"},{opacity:1,transform:"none"}],{duration:200,easing:"ease-out"}));
        }
        c.setState({v2day:key,v2mark:null,metric:"",past:false,bulk:null,quick,quickDays,quickError:"",markError:"",quickNotice:""});
      }
      if(fromAgenda&&typeof document!=="undefined"){
        const scroller=document.querySelector(".scroll")||document.scrollingElement;
        scroller?.scrollTo({top:0,behavior:reduced()?"instant":"smooth"});
        requestAnimationFrame(()=>document.querySelector('.day-strip [aria-selected="true"]')?.focus({preventScroll:true}));
      }
    }
    const days=names.map((label,i)=>{
      const key=H.addDays(monday,i);
      const classes=H.occurrences(key).filter(o=>!H.inactive(o));
      const other=events.filter(e=>e.date===key).length;
      const busy=classes.length+other;
      const hint=[countAr(classes.length),classes.length?hmLong(teachingMinutes(classes))+" تدريس":"",other?"مواعيد شخصية "+other:""].filter(Boolean).join(" · ");
      const picked=key===sel,isT=key===today,past=key<today;
      return {key,count:classes.length||"–",weight:classes.length>=5?"busy":classes.length>0?"light":"rest",name:label,num:String(Number(key.slice(8))),selected:String(picked),
        aria:fmtDay(key,{weekday:"long",day:"numeric",month:"long"})+(isT?"، اليوم":"")+"، "+hint,
        load:String(Math.min(busy,3)),hint,
        current:isT?"date":"false",tabIndex:picked?0:-1,
        dot:busy?(picked?"var(--gold2)":past?"var(--line)":"var(--gold)"):"transparent",
        pick:()=>pickDay(key)};
    });

    const studentFor=window.V2U.studentResolver(H.students?.()||[]);
    const faceFor=L=>faceOf(H,L,studentFor);
    const occ=H.occurrences(sel);
    const active=occ.filter(o=>!H.inactive(o));
    // الباقة على الحصة: «آخر حصة في الباقة» علشان تفكّر الطالب بالتجديد، و«بعد الباقة» لحد ما تجدّد
    const pkgTag=o=>{
      const L=o.lesson;if(L.type!=="teach"||!H.pkg)return "";
      const i=H.pkg(L);if(!i||!i.end)return "";
      if(o.date===i.end&&o.time===i.endTime)return "آخر حصة في الباقة";
      return (o.date+" "+o.time)>(i.end+" "+i.endTime)?"بعد الباقة":"";
    };

    // الحصة الحالية أو القادمة (لليوم الحالي بس)
    let next=null,nextOngoing=false;
    if(isToday){
      next=active.find(o=>H.status(o)==="ongoing");
      if(next)nextOngoing=true;else next=active.find(o=>H.status(o)==="upcoming");
    }
    // Mount the shared card only after the current lesson has been committed.
    if(H.recaps&&typeof requestAnimationFrame==="function"){
      cancelAnimationFrame(c.__recapFrame);
      c.__recapFrame=requestAnimationFrame(()=>H.recaps?.mount(document.querySelector(".rc-target"),next));
    }
    const tod=hour>=4&&hour<10?"dawn":hour<15?"noon":hour<19?"sunset":"night";
    c.__countdown=null;
    const nextVals={hasNext:!!next,noNext:!next&&!!occ.length};
    if(next){
      const L=next.lesson,start=toMin(next.time),end=start+(next.duration||L.duration||60);
      c.__countdown={ongoing:nextOngoing,atMinute:((nextOngoing?end:start)-nowMin)*60,
        total:nextOngoing?(end-start)*60:10800};
      const zone=H.studentTime(next);
      const place=placeOf(L);
      let link="";
      try{const u=new URL(L.platform);if(["https:","http:"].includes(u.protocol))link=u.href}catch{}
      Object.assign(nextVals,{
        heroImg:"url(assets/time-"+tod+"-m.webp)",heroImgDesk:"url(assets/time-"+tod+".webp)",
        nextLabel:(nextOngoing?"الحصة الحالية · ":"الحصة القادمة · ")+(L.type==="learn"?"أتعلّم":"أدرِّس"),
        nextWhen:nextOngoing?"تنتهي بعد":"تبدأ بعد",
        nextName:lessonTitle(L),
        nextRange:h12(start,false)+" – "+h12(end),
        nextMeta:h12(start,false)+" – "+h12(end)+(briefDetails(H,next)?" · "+briefDetails(H,next):"")+(place?" · "+place:"")+(pkgTag(next)?" · "+pkgTag(next):""),
        nextMetaDesk:[briefDetails(H,next),place,durText(next.duration||L.duration||60),zone?zone.time+" في "+zone.label:"",pkgTag(next)].filter(Boolean).join(" · "),
        hasNextZone:!!zone,nextZone:zone?zone.time+" في "+zone.label:"",
        ...countdownAt(c.__countdown,new Date().getSeconds()),
        enterLabel:link?"دخول الحصة":L.platform==="حضوري"?"حالة الحصة":"إضافة رابط",
        enter:()=>{if(link)window.open(link,"_blank","noopener");else if(L.platform==="حضوري")openStatus(H,next)();else H.go("lesson-form",{l:L.id,focus:"link"})},
        details:openStatus(H,next)
      });
    }else{
      Object.assign(nextVals,{
        noNextTitle:isToday?(active.length?"خلصت حصص النهارده":occ.length?"سجل اليوم":"يوم راحة"):fmtDay(sel,{weekday:"long",day:"numeric",month:"long"}),
        noNextText:isToday?(active.length?"كل حصص اليوم انتهت. شغل جميل.":occ.length?"مفيش حصص متبقية النهارده.":""):(occ.length?countAr(occ.length)+" في اليوم ده.":"مفيش حصص في اليوم ده.")});
    }

    // An empty date still has a rolling seven-day outlook.
    const empty={};
    if(!occ.length){
      let closest=null;
      const start=sel<today?today:sel;
      for(let i=0;i<=35&&!closest;i++){
        const key=H.addDays(start,i);
        closest=H.occurrences(key).find(o=>!H.inactive(o)&&!H.started(o));
      }
      Object.assign(empty,{
        emptyAdvice:appts.hasAppointments?"مواعيدك الشخصية ظاهرة فوق، ومش محسوبة ضمن ساعات التدريس.":sel<today?"مفيش حصص مسجّلة في التاريخ ده.":isToday?"خد وقتك النهارده، ولو عندك حصة تقدر تضيفها هنا.":"اليوم ده فاضي، تقدر تضيف حصة فيه.",
        emptyTitle:isToday&&!appts.hasAppointments?"يوم راحة":sel<today?"مفيش حصص":"مفيش حصص "+(isToday?"النهارده":fmtDay(sel,{weekday:"long"})),
        addEmptyLabel:isToday?"إضافة حصة اليوم":"إضافة حصة يوم "+H.dayName(sel),
        addEmpty:()=>H.go("add",{d:sel}),
        hasClosest:!!closest,closestName:closest?lessonTitle(closest.lesson):"",
        closestMeta:closest?[fmtDay(closest.date,{weekday:"long",day:"numeric",month:"long"}),h12(toMin(closest.time)),placeOf(closest.lesson)].filter(Boolean).join(" · "):"",
        showClosest:closest?openStatus(H,closest):()=>{}
      });
    }

    // حضور لم يُسجَّل
    // الحصة الفردية اللي عدّت ومستنية تسجيل (يومين بس، وبعدها بتتحسب «اتدرست» لوحدها)
    const needs=o=>(H.awaiting?H.awaiting(o):H.ended(o)&&H.rawStatus(o)==="default")&&o.lesson.type==="teach"&&o.lesson.studentType!=="group";
    const pending=isToday?occ.filter(needs):[];
    const ask=pending.length?pending[pending.length-1]:null;
    const labels={completed:"«اتدرست»",cancelled_counted:"«ماحصلتش»",cancelled_unpaid:"«ماحصلتش»"};
    const last=st.v2mark;
    const matches=(cx,o)=>cx.lessonId===o.lesson.id&&cx.date===o.date&&cx.time===o.time&&cx.kind===o.kind&&
      (o.kind!=="replacement"||cx.recordId===o.recordId)&&H.rawStatus(o)===cx.expectedStatus&&(o.record?.attendanceKind||"")===(cx.expectedKind||"");
    const mark=last&&(last.contexts||[last.c]).every(cx=>H.occurrences(cx.date).some(o=>matches(cx,o)))?last:null;
    async function markStatus(cx,status,done){
      if(c.__marking)return;
      c.__marking=true;
      c.setState({markError:""});
      try{
        if(await (Array.isArray(cx)?H.setStatuses(cx,status):H.setStatus(cx,status))){
          c.setState({v2mark:done,bulk:null,markError:"",quickNotice:""});
          if(typeof document!=="undefined"){
            clearTimeout(c.__undoExpiry);
            if(done)c.__undoExpiry=setTimeout(()=>{
              if(c.state.v2mark===done&&!document.querySelector(".day-notice:focus-within"))c.setState({v2mark:null});
            },12000);
          }
          return;
        }
      }catch{}finally{c.__marking=false}
      if(!H.viewing?.())c.setState({markError:status==="automatic"?"تعذّر التراجع. راجع حالة الحصة وحاول تاني.":"تعذّر حفظ الحضور. راجع الاتصال وحاول تاني."});
    }
    const doMark=(o,status)=>async e=>{
      stop(e);
      if(!o)return;
      const cx={...ctxOf(o),expectedStatus:"default"};
      await markStatus(cx,status,{c:{...cx,expectedStatus:status,expectedKind:status==="cancelled_unpaid"?"excused":""},text:"اتسجلت "+labels[status]+" · "+o.lesson.name+" · "+(o.date===today?"":fmtDay(o.date,{day:"numeric",month:"short"})+" ")+h12(toMin(o.time)).replace(" ","\u00a0")});
    };
    const undo=async e=>{
      stop(e);
      if(mark)await markStatus(mark.contexts||mark.c,"automatic",null);
    };

    const attendanceActions=o=>({
      present:doMark(o,"completed"),absent:doMark(o,"cancelled_counted"),excused:doMark(o,"cancelled_unpaid"),
      // «ماحصلتش»: بتفتح الأسباب على طول، وانت بتقرر هي تتحسب من الباقة ولا لأ
      miss:e=>{stop(e);if(o)H.go("status",{l:o.lesson.id,d:o.date,t:o.time,kind:o.kind,recordId:o.recordId||"",initialAction:"miss"})},
      actionLabel:"تسجيل حصة "+lessonTitle(o.lesson)+"، "+fmtDay(o.date,{day:"numeric",month:"long"})+" "+h12(toMin(o.time))
    });

    // صفوف الجدول
    const chipFor=o=>{
      const raw=H.rawStatus(o);
      if(raw==="completed")return["background:var(--soft);color:var(--brand)",o.lesson.studentType==="group"||o.lesson.type==="learn"?"تمت":"اتدرست"];
      if(raw==="cancelled_counted")return["background:color-mix(in srgb,var(--bad) 10%,var(--card));color:var(--bad)",labelFor(H,o)];
      if(raw==="cancelled_unpaid")return["background:var(--learn-bg);color:var(--learn)",labelFor(H,o)];
      if(raw==="free")return["background:var(--soft);color:var(--brand)","مجانية"];
      if(raw==="rescheduled")return["background:var(--line2);color:var(--muted)","اتنقلت"];
      if(needs(o))return["background:var(--learn-bg);color:var(--learn)","مستنية تسجيل"];
      if(autoCounted(H,o))return["background:var(--soft);color:var(--brand)","اتحسبت لوحدها"];
      return["background:var(--soft);color:var(--brand)","تمت"];
    };
    const uid=o=>JSON.stringify([o.date,o.time,o.lesson.id,o.kind,o.kind==="replacement"?o.recordId:""]);
    const hhmm=n=>pad(Math.floor(n/60))+":"+pad(n%60);
    const quickInGap=(start,until)=>()=>{
      if(c.__savingQuick)return;
      c.setState({quick:{date:sel,once:true,name:"",type:"teach",time:hhmm(start),duration:Math.min(60,until-start),start,until},quickError:""});
    };
    const pastGroups=active.filter(o=>o.lesson.type==="teach"&&o.lesson.studentType==="group"&&H.ended(o));
    const ledger=pastGroups.length&&H.attendanceMonth?window.V2U.groupMonth(c,H,sel.slice(0,7)):null;
    const rolls=new Map();
    for(const o of pastGroups){
      const records=ledger?.rows.find(g=>g.lessonId===o.lesson.id)?.records||[];
      const saved=records.find(r=>r.session_date===sel&&String(r.session_time).slice(0,5)===o.time);
      if(saved?.students?.length)rolls.set(uid(o),saved.students);
    }
    const rows=[];
    let busyUntil=isToday?nowMin:0;
    let nowInserted=!isToday;
    const firstFuture=isToday?occ.findIndex(o=>!H.ended(o)&&!H.inactive(o)&&H.rawStatus(o)!=="completed"):-1;
    occ.forEach((o,i)=>{
      const L=o.lesson,last=i===occ.length-1;
      if(!nowInserted&&i===firstFuture){
        const gapMin=toMin(o.time)-nowMin;
        const available=gapMin>0&&!hasEvent(nowMin,nowMin+gapMin)&&busyUntil<=nowMin;
        const canAdd=available&&gapMin>=15;
        rows.push({isNow:true,isRow:false,border:"border-bottom: 1px solid var(--soft)",canAdd,short:!canAdd,
          dropTime:hhmm(nowMin),add:quickInGap(nowMin,nowMin+gapMin),addLabel:"متاح "+hmLong(gapMin),gap:available?"عندك "+intervalText(gapMin)+" قبل الحصة القادمة":""});
        nowInserted=true;
      }
      const ended=H.rawStatus(o)==="completed"||(isToday?H.ended(o):sel<today);
      const isNext=next&&o===next;
      const learn=L.type==="learn";
      const sep=last?"":"border-bottom: 1px solid var(--soft); ";
      const people=L.studentType==="group"?(L.groupStudents&&L.groupStudents.length?L.groupStudents.length+(L.groupStudents.length<=10?" طلاب":" طالب"):"مجموعة"):"فردي";
      const place=placeOf(L);
      const zone=H.studentTime(o);
      const pkTag=pkgTag(o);
      const meta=[detailsText(o),durText(o.duration||L.duration||60),learn?null:people,place,pkTag].filter(Boolean).map(apart).join(" · ");
      // السطر ده للي بيفرق بين حصة وحصة بس، وباقي التفاصيل جوه الحصة نفسها
      const metaDesk=[briefDetails(H,o),durText(o.duration||L.duration||60),learn||L.studentType!=="group"?null:people,place,zone?(zone.time+" في "+zone.label).replace(/ /g,"\u00a0"):"",pkTag].filter(Boolean).map(apart).join(" · ");
      const row={face:faceFor(L),isNow:false,isRow:true,time:h12(toMin(o.time)),name:lessonTitle(L),meta,metaDesk,
        showChip:false,showChipDesk:false,showNext:false,showAtt:false,showLearn:false,showAsk:false,canUndo:false,chip:"",chipText:"",
        open:openStatus(H,o),
        att:e=>{stop(e);H.go("attendance",{l:L.id,d:o.date,t:o.time})},
        phase:H.inactive(o)?"inactive":ended?"ended":H.status(o)==="ongoing"?"live":isNext?"next":"future",
        ...attendanceActions(o)};
      if(learn&&!H.inactive(o)){
        Object.assign(row,{box:sep+"background: var(--learn-bg)",boxDesk:"background: var(--learn-bg)",timeStyle:"font-weight: 600; color: var(--learn)",nameStyle:"font-weight: 600",metaStyle:"color: var(--learn)",showLearn:true});
      }else if(isNext){
        Object.assign(row,{box:sep+"background: var(--line2); box-shadow: inset -3px 0 0 var(--ink)",boxDesk:"background: var(--line2); box-shadow: inset -3px 0 0 var(--ink)",timeStyle:"font-weight: 700; color: var(--brand)",nameStyle:"font-weight: 700",metaStyle:"color: var(--muted)",showNext:!nextOngoing});
      }else if(ended||H.inactive(o)){
        const [chip,txt]=chipFor(o);
        const asking=needs(o);
        const justMarked=mark&&(mark.contexts||[mark.c]).some(cx=>matches(cx,o));
        Object.assign(row,{box:sep+"color: var(--muted)",boxDesk:"color: var(--muted)",timeStyle:"font-weight: 600",nameStyle:"font-weight: 600",metaStyle:"",
          showChip:true,showChipDesk:!asking,showAsk:asking,chip,chipText:txt,canUndo:!!justMarked});
      }else{
        Object.assign(row,{box:sep,boxDesk:"",timeStyle:"font-weight: 600",nameStyle:"font-weight: 600",metaStyle:"color: var(--muted)",showAtt:L.studentType==="group"});
      }
      if(!learn&&L.studentType==="group"&&!H.inactive(o)){
        // Keep the roster accessible even after the lesson has been confirmed.
        row.showAtt=true;
        if(H.rawStatus(o)==="default")row.showChip=row.showChipDesk=false;
        row.showNext=false;
      }
      // الفردي زي المجموعة: زرار «الحضور» من قبل الميعاد، وبيفتح نافذة الحصة. بعد ما تخلص بيبقى مكانه «اتدرست / ماحصلتش»
      if(!learn&&L.studentType!=="group"&&L.attendance!=="off"&&!ended&&!H.inactive(o)&&H.rawStatus(o)==="default"){
        row.showAtt=true;row.showNext=false;
        row.att=e=>{stop(e);openStatus(H,o)()};
      }
      row.attLabel="الحضور";
      row.nextText="القادمة";
      const roster=rolls.get(uid(o));
      const fullRoll=roster&&roster.every(x=>countedOutcome(x.status))&&roster.length>=(L.groupStudents?.length||0);
      Object.assign(row,{uid:uid(o),actionsTitle:"خيارات "+row.name,actions:openStatus(H,o),
        previous:H.ended(o)&&(countedOutcome(attendance(H,o))||!!fullRoll),
        active:!H.inactive(o),teaching:!learn,done:H.ended(o)||H.rawStatus(o)==="completed"});
      if(row.active&&sel>=today){
        busyUntil=Math.max(busyUntil,toMin(o.time)+(o.duration||L.duration||60));
        const following=occ.slice(i+1).find(x=>!H.inactive(x));
        const until=following?toMin(following.time):0;
        if((!isToday||busyUntil>nowMin)&&until-busyUntil>=15&&!hasEvent(busyUntil,until)){
          row.free=true;row.dropTime=hhmm(busyUntil);
          row.freeText=intervalText(until-busyUntil)+" فراغ";row.freeHours=h12(busyUntil,Math.floor(busyUntil/720)!==Math.floor(until/720))+" – "+h12(until);
          row.window=row.freeText+" · "+row.freeHours;
          row.add=quickInGap(busyUntil,until);
        }
      }
      rows.push(row);
    });
    if(isToday&&!nowInserted&&occ.length)rows.push({isNow:true,isRow:false,border:"",gap:""});
    if(isToday&&nowInserted&&rows.length&&rows[rows.length-1].isNow)rows[rows.length-1].border="";

    // الملخص
    const allMin=active.reduce((a,o)=>a+(o.duration||o.lesson.duration||60),0);
    const summary=countAr(occ.length)+(allMin?" · إجمالي "+hmLong(allMin):"");
    const teaching=teachingMinutes(active);
    // Ended slots count toward daily progress, never toward marked attendance.
    const doneCount=active.filter(o=>H.rawStatus(o)==="completed"||H.ended(o)).length;
    const metrics={slotCount:active.length,teachingTime:hmLong(teaching),doneCount,
      leftCount:active.length-doneCount,hasStudy:allMin>teaching,totalTime:hmLong(allMin)};
    const listTitle=isToday?"جدول اليوم":"جدول "+fmtDay(sel,{weekday:"long"});

    const filters={All:["كل الحصص",()=>true],Teach:["حصص التدريس",r=>r.teaching],
      Done:["الحصص المنتهية",r=>r.done],Left:["الحصص المتبقية",r=>!r.done]};
    const metric=Object.hasOwn(filters,st.metric)?st.metric:"";
    const previous=rows.filter(r=>r.previous);
    const clearFilter=()=>c.setState({metric:""});
    const filteredRows=metric?rows.filter(r=>r.active&&filters[metric][1](r)).map(r=>({...r,free:false})):null;
    const view={
      visibleRows:filteredRows||[...(st.past?previous:[]),...rows.filter(r=>!r.previous)],
      hasPrevious:!metric&&!!previous.length,previousCount:previous.length,expanded:String(!!st.past),togglePast:()=>c.setState({past:!st.past}),
      progress:active.length?Math.round(100*doneCount/active.length):0,clearFilter,filtered:!!metric,
      filterText:metric?filters[metric][0]+" · "+filteredRows.length:"",noMatch:!!metric&&!filteredRows.length,
      filterEmptyText:metric==="Left"?"مفيش حصص متبقية في اليوم ده.":"مفيش حصص مطابقة في اليوم ده."
    };
    for(const key of Object.keys(filters)){
      view["filter"+key+"On"]=String(metric===key);
      view["filter"+key]=()=>{
        c.setState({metric:metric===key?"":key});
        if(typeof document!=="undefined")requestAnimationFrame(()=>{
          const table=document.querySelector(".day-table");
          if(table&&table.getBoundingClientRect().top>window.innerHeight*.60)table.scrollIntoView({block:"start"});
        });
      };
    }
    const markedLesson=mark?.c?.expectedStatus==="completed"&&H.recaps?
      H.occurrences(mark.c.date).find(o=>matches(mark.c,o)):null;
    const actions={
      markHasRecap:!!H.recaps?.eligible(markedLesson),
      markRecap:()=>{c.setState({v2mark:null});H.recaps.open(markedLesson,document.body)},
      closeDayPanel:()=>{if(!c.__marking)c.setState({bulk:null,markError:""})}
    };

    // فراغ مقترح
    let gap=null;
    if(isToday){
      const fut=active.filter(o=>!H.ended(o));
      // Nested lessons must not shorten a longer busy interval.
      let busyUntil=nowMin;
      for(let i=0;i+1<fut.length;i++){
        busyUntil=Math.max(busyUntil,toMin(fut[i].time)+(fut[i].duration||fut[i].lesson.duration||60));
        const startB=toMin(fut[i+1].time);
        if(startB-busyUntil>=90&&!hasEvent(busyUntil,startB)){gap=[busyUntil,startB];break}
      }
    }

    // حصص ورا بعض (أقل من 10 دقايق بينهم) في اليوم المختار
    let tight=null;
    for(let i=0;i+1<active.length;i++){
      const a=active[i],b=active[i+1];
      const endA=toMin(a.time)+(a.duration||a.lesson.duration||60),between=toMin(b.time)-endA;
      if(between>=0&&between<10){tight={a,b,endA,between};break}
    }

    // Group by linked student or recurring lesson. Names alone are not unique.
    const byStudent=new Map(),unmarked=[];
    let hasRecorded=false;
    for(let back=0;back<7;back++){
      const key=H.addDays(today,-back);
      const history=H.occurrences(key);
      if(history.some(o=>o.lesson.type==="teach"&&o.lesson.studentType!=="group"&&H.ended(o)&&countedOutcome(attendance(H,o))))hasRecorded=true;
      const items=history.filter(o=>needs(o)||H.rollWaiting?.(o)).reverse();
      if(!items.length)continue;
      const date=back===0?"اليوم":back===1?"أمس":fmtDay(key,{weekday:"long",day:"numeric",month:"long"});
      const age=back===0?"النهارده":back===1?"من إمبارح":back===2?"من يومين":"من "+back+(back<=10?" أيام":" يوم");
      items.forEach(o=>unmarked.push({o,age,when:date+" · "+h12(toMin(o.time))}));
    }
    const pendingCount=unmarked.length;
    for(const {o,when,age} of unmarked){
      const L=o.lesson,isRoll=L.studentType==="group",studentId=isRoll?"":L.student_id||studentFor(L)?.id;
      // كل حصة مجموعة محتاجة كشفها هي، فبتظهر لوحدها
      const id=isRoll?"roll:"+uid(o):studentId?"student:"+studentId:"lesson:"+L.id;
      if(!byStudent.has(id))byStudent.set(id,{id,isRoll,isSolo:!isRoll,roll:e=>{stop(e);H.go("attendance",{l:L.id,d:o.date,t:o.time})},face:faceFor(L),name:lessonTitle(L),sessions:[]});
      const group=byStudent.get(id);
      group.sessions.push({...attendanceActions(o),age,cx:ctxOf(o),uid:uid(o),name:L.name,when,aria:"تسجيل حصة "+group.name+"، "+when,go:openStatus(H,o)});
    }
    // حصص اليوم المفتوح ليها زرايرها في الجدول نفسه، فهنا بيظهر اللي فات من أيام تانية بس
    const elsewhere=Array.from(byStudent.values(),g=>({...g,sessions:metric?g.sessions:g.sessions.filter(s=>s.cx.date!==sel)})).filter(g=>g.sessions.length);
    const elsewhereCount=elsewhere.reduce((n,g)=>n+g.sessions.length,0);
    const pendingList=elsewhere.map(g=>({
      ...g,...g.sessions[0],initial:Array.from(g.name.trim())[0]||"•",single:g.sessions.length===1,multiple:g.sessions.length>1,
      oldest:countAr(g.sessions.length)+" · أقدمها "+g.sessions.at(-1).age,
      ago:g.sessions[0].age+" · "+h12(toMin(g.sessions[0].cx.time)),
      beginBatch:()=>c.setState({bulk:{id:g.id,selected:[]},markError:""}),
      count:countAr(g.sessions.length)
    }));

    const bulk=byStudent.get(st.bulk?.id);
    const choices=bulk?.sessions||[];
    const selected=new Set(st.bulk?.selected||[]);
    const checked=choices.filter(b=>selected.has(b.uid));
    const allSelected=checked.length===choices.length;
    const selectBatch=ids=>{if(bulk&&!c.__marking)c.setState({bulk:{id:bulk.id,selected:ids},markError:""})};
    const batch={
      showBulk:!!bulk,bulkName:bulk?.name||"",bulkError:st.markError||"",
      bulkRows:choices.map(b=>({...b,checked:String(selected.has(b.uid)),toggle:()=>selectBatch(
        selected.has(b.uid)?[...selected].filter(x=>x!==b.uid):[...selected,b.uid])})),
      selectAllText:allSelected?"إلغاء تحديد الكل":"تحديد الكل",toggleAll:()=>selectBatch(allSelected?[]:choices.map(b=>b.uid)),
      bulkDisabled:String(!checked.length||!!c.__marking),bulkButton:c.__marking?"جارٍ الحفظ…":"اتدرسوا ("+checked.length+")",
      saveBulk:async()=>{
        if(!checked.length||c.__marking)return;
        const contexts=checked.map(b=>({...b.cx,expectedStatus:"default"}));
        await markStatus(contexts,"completed",{contexts:contexts.map(cx=>({...cx,expectedStatus:"completed",expectedKind:""})),
          text:"اتسجلت «اتدرست» · "+bulk.name+" · "+countAr(contexts.length)});
      }
    };

    // «كلهم حضروا»: يسجّل كل الحصص الفردية المستنية حضور مرة واحدة، وفيه تراجع زي التسجيل العادي
    // «كلهم اتدرسوا» للحصص الفردية بس، والمجموعة ليها كشفها
    const soloWaiting=unmarked.filter(x=>x.o.lesson.studentType!=="group");
    const allPresent=async e=>{
      stop(e);
      if(!soloWaiting.length||c.__marking)return;
      const contexts=soloWaiting.map(u=>({...ctxOf(u.o),expectedStatus:"default"}));
      await markStatus(contexts,"completed",{contexts:contexts.map(cx=>({...cx,expectedStatus:"completed",expectedKind:""})),
        text:"اتسجلت «اتدرست» · "+countAr(contexts.length)});
    };

    // Tomorrow through seven days from today, including across month boundaries.
    const restWeek=[];
    let weekCount=0,weekMinutes=0,weekTeaching=0;
    for(let i=1;i<=7;i++){
      const key=H.addDays(today,i);
      const list=H.occurrences(key).filter(o=>!H.inactive(o));
      weekCount+=list.length;
      weekTeaching+=teachingMinutes(list);
      weekMinutes+=list.reduce((sum,o)=>sum+(o.duration||o.lesson.duration||60),0);
      const first=list[0];
      const personal=events.filter(e=>e.date===key).sort((a,b)=>a.time.localeCompare(b.time));
      const busy=first||personal.length;
      const more=list.length+personal.length-1;
      const day=fmtDay(key,{weekday:"long"}),date=fmtDay(key,{day:"numeric",month:"long"});
      const appointment=personal[0]&&(!first||personal[0].time<first.time);
      const item=appointment?personal[0]:first;
      const title=item?(appointment?item.title||"موعد":iso(lessonTitle(item.lesson)))+" · "+h12(toMin(item.time)).replace(" ","\u00a0"):"يوم راحة";
      restWeek.push({key,tomorrow:String(i===1),rest:!busy,day:i===1?"بكرة":day,busy:String(more>=2),num:Number(key.slice(8)),title,idle:String(!busy),selected:String(key===sel),
        hasMore:more>0,more:"+"+more,aria:day+" "+date+"، "+title+(more>0?"، ومواعيد أخرى "+more:""),
        pick:()=>pickDay(key,true)});
    }

    // An explicitly registered absence is a session, even though it frees its time.
    const sessions=occ.filter(o=>!H.inactive(o)||countedOutcome(attendance(H,o)));
    const dayFinished=isToday&&sessions.length>0&&sessions.every(o=>H.ended(o));
    const stats=occ.map(o=>attendance(H,o)).concat([...rolls.values()].flatMap(roll=>roll.map(x=>x.status)));
    const num=status=>stats.filter(x=>x===status).length;
    const groupNote=ledger?.failed?" · تعذّر تحميل المجموعات":ledger?.loading?" · جارٍ تحميل المجموعات":
      pastGroups.some(o=>!rolls.has(uid(o)))?" · فيه مجموعات من غير كشف":"";
    const recap={
      dayFinished,recapHours:countAr(sessions.length)+" · "+hmLong(teaching)+" تدريس",
      recapRoll:"اتدرست "+occ.filter(o=>o.lesson.type==="teach"&&o.lesson.studentType!=="group"&&attendance(H,o)==="present").length+
        " · ماحصلتش "+occ.filter(o=>o.lesson.type==="teach"&&o.lesson.studentType!=="group"&&["absent","excused","paid","unpaid"].includes(attendance(H,o))).length+
        (pending.length?" · مستنية تسجيل "+pending.length:"")+
        // كشف المجموعة: حاضر / غائب / بعذر لكل طالب
        (rolls.size?" · المجموعات: حضور "+[...rolls.values()].flat().filter(x=>x.status==="present").length+" · غياب "+[...rolls.values()].flat().filter(x=>x.status==="absent").length+" · بعذر "+[...rolls.values()].flat().filter(x=>x.status==="excused").length:"")+groupNote,
      recapTomorrow:restWeek[0].rest?"بكرة يوم راحة":"أول موعد بكرة · "+restWeek[0].title,
      pickTomorrow:restWeek[0].pick
    };

    // نسبة الحضور هذا الشهر (الحصص الفردية اللي اتسجّل حضورها)
    let present=0,total=0;
    for(let key=today.slice(0,8)+"01";key<=today;key=H.addDays(key,1)){
      attendanceHistory(H,key).forEach(o=>{
        const mark=attendance(H,o);
        if(countedOutcome(mark))total++;
        if(mark==="present")present++;
      });
    }

    // Keep the selected weekday and the draft together until persistence succeeds.
    const quick=st.quick;
    const patchQuick=patch=>{if(!c.__savingQuick)c.setState({quick:{...quick,...patch},quickError:"",quickAlt:""})};
    const quickRaw=q=>({name:q.name.trim()||"حصة",type:q.type,duration:q.duration,...(q.once?
      {schedules:[],singleSession:{date:sel,time:q.time}}:{schedules:[{day:H.dayName(sel),time:q.time,from:sel}]})});
    const quickBusy=q=>{
      const start=toMin(q.time),hit=H.occurrences(sel).find(o=>!H.inactive(o)&&start<toMin(o.time)+(o.duration||o.lesson.duration||60)&&start+q.duration>toMin(o.time));
      if(hit)return {name:lessonTitle(hit.lesson),when:h12(toMin(hit.time))+" – "+h12(toMin(hit.time)+(hit.duration||hit.lesson.duration||60))};
      const other=H.lessonConflicts(H.buildLesson(quickRaw(q)))[0];
      return other?{name:other.name||"حصة تانية",when:(other.date?fmtDay(other.date,{day:"numeric",month:"long"})+" ":"")+(other.exTime?h12(toMin(other.exTime)):"")}:null;
    };
    // أول وقت فاضي بعد الوقت ده في نفس اليوم
    const quickFree=(q,from)=>{
      for(let m=from;m+q.duration<=1440;m+=30){const time=hhmm(m);if(!hasEvent(m,m+q.duration)&&!quickBusy({...q,time}))return time}
      return "";
    };
    const quickForm={
      xQaToggle:()=>{
        if(c.__savingQuick)return;
        const mins=isToday?Math.min(1425,Math.ceil((nowMin+1)/30)*30):1080;
        const fresh={date:sel,name:"",type:"teach",time:hhmm(mins),duration:60};
        if(!quick)fresh.time=quickFree(fresh,mins)||fresh.time;
        c.setState({quick:quick?null:fresh,quickError:"",quickAlt:""});
      },
      xQaOpen:!!quick,quickTitle:dateLabel,quickWeekly:!quick?.once,
      onceSelected:String(!!quick?.once),weeklySelected:String(!quick?.once),
      pickOnce:()=>patchQuick({once:true}),pickWeekly:()=>patchQuick({once:false}),
      quickHint:quick?.once?"الحصة دي يوم "+dateLabel+" بس.":"هتتكرر كل يوم "+H.dayName(sel)+".",
      quickName:quick?.name||"",quickTime:quick?.time||"",quickType:quick?.type||"teach",
      quickNameSet:e=>patchQuick({name:e.target.value}),quickTimeSet:e=>patchQuick({time:e.target.value}),quickTimeLabel:timeLabel(quick?.time),quickTimeOpen:timeOpener(quick?.time||"",e=>patchQuick({time:e.target.value}),"وقت الحصة"),quickTypeSet:e=>patchQuick({type:e.target.value}),
      xQaDurs:[...new Set([30,45,60,90,120,quick?.duration].filter(n=>n&&(!quick?.until||n<=quick.until-quick.start)))].sort((a,b)=>a-b).map(duration=>({l:durText(duration),sel:String(quick?.duration===duration),
        pick:()=>patchQuick({duration}),st:quick?.duration===duration?"background:var(--ink);color:var(--on-ink);border:1px solid var(--ink)":"background:var(--card);color:var(--text);border:1px solid var(--line)"})),
      quickDetails:()=>{if(quick&&!quick.once&&!c.__savingQuick)H.go("add",{d:sel,t:quick.time,quick})},
      quickError:st.quickError||"",hasQuickAlt:!!st.quickAlt&&!!st.quickError,quickAltLabel:st.quickAlt?"خليها "+h12(toMin(st.quickAlt)):"",quickAltPick:()=>patchQuick({time:st.quickAlt}),quickSubmit:c.__savingQuick?"جارٍ الحفظ…":quick?.once?"حفظ لمرة واحدة":"حفظ أسبوعي",
      xQaSave:async()=>{
        if(!quick||quick.date!==sel||c.__savingQuick)return;
        const fail=quickError=>c.setState({quickError,quickAlt:""});
        const {name,time,duration,type}=quick;
        if(!name.trim()||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return fail("اكتب الاسم واختار وقت صحيح.");
        const raw=quickRaw(quick);
        const start=toMin(time);
        if(quick.until&&(start<quick.start||start+duration>quick.until||hasEvent(start,start+duration)))
          return fail("اختار وقت ومدّة داخل الفراغ المتاح لحد "+h12(quick.until)+".");
        const busy=quickBusy(quick);
        if(busy){
          const alt=quickFree(quick,Math.ceil((start+1)/30)*30);
          c.setState({quickError:"الوقت ده فيه "+busy.name+" ("+busy.when+").",quickAlt:alt});return;
        }
        c.__savingQuick=true;c.setState({quickError:""});
        try{
          if(await H.addLesson(raw)){
            c.setState({quick:null,quickError:"",quickNotice:"اتضافت "+raw.name+" · "+(quick.once?dateLabel:"كل "+H.dayName(sel))+" · "+h12(start)});
            if(typeof document!=="undefined"){
              clearTimeout(c.__quickNotice);
              c.__quickNotice=setTimeout(()=>c.setState({quickNotice:""}),3200);
            }
          }
          else fail("الحصة ما اتحفظتش. راجع الاتصال وحاول تاني.");
        }catch{fail("تعذّر الحفظ. حاول تاني.")}
        finally{c.__savingQuick=false;c.setState({})}
      }
    };
    // رسالة واحدة لما باقة تخلص: «باقة ياسين خلصت: جدّد ولا وقّف الحصص؟»
    const pkgSeenKey=x=>"mawaeidi.v2.pkgdone."+x.L.id+"."+x.i.start;
    const pkgSeen=x=>{try{return localStorage.getItem(pkgSeenKey(x))==="1"}catch{return false}};
    const endedPkgs=(H.lessons()||[]).filter(L=>L.type==="teach"&&L.billing&&L.billing.mode==="package"&&!(H.lessonPaused&&H.lessonPaused(L)))
      .map(L=>({L,i:H.pkg?H.pkg(L):null})).filter(x=>x.i&&x.i.finished&&!pkgSeen(x));
    const pe=endedPkgs[0]||null;
    const peName=pe?(pe.L.studentType==="group"?lessonTitle(pe.L):String(pe.L.name||"").trim()):"";
    const peAct=(fn,errText)=>e=>{stop(e);if(!pe||c.__peBusy)return;c.__peBusy=true;c.setState({peErr:""});
      Promise.resolve(fn()).then(ok=>{c.__peBusy=false;c.setState(ok?{peErr:"",v2mark:null,quickNotice:""}:{peErr:H.viewing?.()?"":errText})}).catch(()=>{c.__peBusy=false;c.setState({peErr:errText})})};
    const pkgEnd={
      hasPkgEnd:!!pe,
      pkgEndTitle:pe?"باقة "+peName+" خلصت: جدّد ولا وقّف الحصص؟":"",
      pkgEndText:pe?"اتخصم "+pe.i.size+" من "+pe.i.size+(pe.i.end?"، وآخر حصة كانت "+fmtDay(pe.i.end,{weekday:"long",day:"numeric",month:"long"}):"")+
        (endedPkgs.length>1?". وفيه "+(endedPkgs.length===2?"باقة تانية خلصت":(endedPkgs.length-1)+" باقات تانية خلصت")+" في قسم الباقات.":"."):"",
      pkgEndRenewLabel:pe?"جدّد ("+countAr(pe.i.size).replace("مفيش حصص","0")+")":"",
      pkgEndRenew:peAct(()=>H.packageAction(pe.L.id,"renew",pe.i.size),"ما اتجددتش. اتأكد من النت وجرّب تاني."),
      pkgEndPause:peAct(()=>H.packageAction(pe.L.id,"pause"),"ما اتوقفتش. اتأكد من النت وجرّب تاني."),
      pkgEndLater:e=>{stop(e);if(!pe)return;try{localStorage.setItem(pkgSeenKey(pe),"1")}catch{}c.setState({peErr:""})},
      pkgEndErr:st.peErr||"",hasPkgEndErr:!!st.peErr
    };
    // حساب جديد فاضي: 3 خطوات بس (طالب ← مواعيده ← أول حضور)، ولحد ما يخلّصهم
    const allLessons=H.lessons()||[],allStudents=H.students?H.students()||[]:[];
    const firstRecord=allLessons.some(L=>L.type==="teach"&&(L.sessionRecords||[]).some(r=>r&&["completed","free"].includes(r.status)));
    const obKey="mawaeidi.v2.firststeps."+((H.user&&H.user()||{}).id||"");
    let obOn=false;try{
      if(!allLessons.length&&!allStudents.length&&H.studentsReady&&H.studentsReady())localStorage.setItem(obKey,"1");
      obOn=localStorage.getItem(obKey)==="1";
      // عنده أكتر من حصة = عارف طريقه، فمفيش داعي لكارت الترحيب
      if(obOn&&(firstRecord||allLessons.length>1)){localStorage.removeItem(obKey);obOn=false}
    }catch{obOn=!allLessons.length&&!allStudents.length}
    const s1=allStudents.length>0||allLessons.length>0,s2=allLessons.length>0,s3=firstRecord;
    const stepNow=!s1?1:!s2?2:3;
    const firstSteps={
      hasFirstSteps:obOn,firstSetup:obOn&&!allLessons.length,
      firstSteps:[["ضيف أول طالب",s1,()=>H.studentTool("new")],["حدد مواعيده",s2,()=>H.go("add",allStudents.length===1?{studentId:allStudents[0].id}:{})],["سجّل أول حضور",s3,()=>H.go("att-groups")]].map(([label,done,go],k)=>({
        n:done?"✓":String(k+1),label,done:String(done),current:String(stepNow===k+1&&!done),
        st:done?"background:var(--soft);color:var(--brand);border:1px solid transparent":stepNow===k+1?"background:var(--ink);color:var(--on-ink);border:1px solid var(--ink)":"background:var(--card);color:var(--muted);border:1px solid var(--line)",
        go:e=>{stop(e);go()}})),
      firstStepsText:!s1?"ابدأ بأول طالب، وبعدها مواعيده.":!s2?"دلوقتي حدد مواعيد طالبك.":"بعد أول حصة، سجّل «اتدرست» من هنا أو من صفحة الحضور."
    };
    const allDone=!pendingCount&&(hasRecorded||!!mark);
    const weekEnd=H.addDays(monday,6);
    const startOptions=monday.slice(0,7)===weekEnd.slice(0,7)?{day:"numeric"}:{day:"numeric",month:"long"};
    if(monday.slice(0,4)!==weekEnd.slice(0,4))startOptions.year="numeric";
    const weekRange=fmtDay(monday,startOptions)+" – "+fmtDay(weekEnd,{day:"numeric",month:"long",year:"numeric"});
    return {
      weekRange,prevWeek:()=>pickDay(H.addDays(sel,-7)),nextWeek:()=>pickDay(H.addDays(sel,7)),
      weekLessons:countAr(weekCount),weekHours:hmLong(weekTeaching),hasWeek:weekCount>0,
      dismissMark:()=>c.setState({v2mark:null,markError:""}),notice:st.quickNotice||"",hasNotice:!!st.quickNotice,
      showUndo:!!mark&&!st.quickNotice&&!st.markError,
      addDate:sel,...appts,...empty,...quickForm,days,clock,dateLabel,greeting,shortName,initial,userPhoto:H.avatarUrl?.()||"",userName:name||"حسابي",tod,...nextVals,
      riverSky:hour>=6&&hour<18?"day":"night",clockDigits:h12(nowMin,false),clockPeriod:hour<12?"صباحًا":"مساءً",
      isToday,otherDay:!isToday,returnToday:()=>pickDay(today),...metrics,
      askOpen:!!ask,askDone:!!mark,markError:st.markError||"",hasMarkError:!!st.markError,
      allDone,
      askText:ask?"تسجيل حصة "+ask.lesson.name+" · "+h12(toMin(ask.time)):"",
      doneText:mark?mark.text:"",
      markPresent:doMark(ask,"completed"),markAbsent:doMark(ask,"cancelled_counted"),markExcused:doMark(ask,"cancelled_unpaid"),undo,
      ...view,...actions,...batch,...recap,
      restDay:isToday&&!appts.hasAppointments,freshWeek:sel===monday&&sel>today,
      emptyCalendar:!(isToday&&!appts.hasAppointments)&&!(sel===monday&&sel>today),
      rows,noRows:!metric&&!occ.length,listTitle,summary,
      weekLeft:weekCount?countAr(weekCount)+" · "+hmLong(weekMinutes):"مفيش حصص",
      hasGap:!!gap,gapFrom:gap?h12(gap[0],(gap[0]<720)!==(gap[1]<720)):"",gapTo:gap?h12(gap[1]):"",
      addInGap:()=>H.go("add",gap?{d:today,t:pad(Math.floor(gap[0]/60))+":"+pad(gap[0]%60)}:{d:sel}),
      hasTight:false,
      tightTitle:tight?"حصص ورا بعض "+(isToday?"النهارده":"يوم "+fmtDay(sel,{weekday:"long"}))+":":"",
      tightText:tight?lessonTitle(tight.a.lesson)+" "+h12(toMin(tight.a.time),false)+" – "+h12(tight.endA)+"، وبعدها "+lessonTitle(tight.b.lesson)+" "+h12(toMin(tight.b.time))+". "+(tight.between?tight.between+(tight.between<=10?" دقايق":" دقيقة")+" بس بينهم.":"مفيش وقت بينهم."):"",
      pendingHeading:!pendingCount?"الحصص الفردية":isToday&&!metric?"من الأيام اللي فاتت":"حصص مستنية تسجيل",
      pendingList,pendingEmpty:!pendingCount&&!allDone,hasRate:total>0,rateText:total?"اتدرس من الحصص الفردية الشهر ده · "+Math.round(present/total*100)+"%":"",
      ...window.V2Day?.model({c,H,today,sel,nowMin,isToday,events,active,occ,uid,view,metrics,studentFor,days,monday,pickDay,dayFinished}),
      ...pkgEnd,...firstSteps,
      // كله مستني في جدول اليوم اللي فوق: القسم مالوش لازمة
      ...(pendingCount&&!elsewhereCount?{pendingVisible:"false"}:{}),
      // الحساب الفاضي (لسه مفيش ولا حصة): الخطوات بس، من غير شريط الأسبوع وأيام الراحة السبعة
      ...(obOn&&!allLessons.length?{weekVisible:"false",agendaVisible:"false",pendingVisible:"false",briefVisible:"false",
        emptyTitle:"جدولك لسه فاضي",emptyAdvice:"ابدأ بالخطوات اللي فوق، وحصصك هتظهر هنا.",hasClosest:false}:{}),
      restWeek,pendingCount,elsewhereCount,elsewhereAria:window.V2U.waitAr(elsewhereCount),hasPending:pendingCount>0,pendingAria:window.V2U.waitAr(pendingCount),
      hasManyPending:soloWaiting.length>1,manyPendingText:window.V2U.waitAr(soloWaiting.length),allPresent,allPresentLabel:"كلهم اتدرسوا",allPresentAria:"تسجيل «اتدرست» لكل الحصص المستنية، "+countAr(soloWaiting.length)
    };
  }
  A.home=(c,d,H)=>H.ready()?todayModel(c,H):null;
  A.desktop=A.home;

  // ===== شاشة البداية والترحيب (موبايل + كمبيوتر) =====
  A.splash=()=>({ink:"var(--ink)",themes:[],show:true,replay:()=>{}});
  A["desk-splash"]=A.splash;
  A.onboarding=(c,d,H)=>{
    if(!c.__obMark){c.__obMark=true;H.markOnboarded()}
    return {first:()=>H.finishOnboarding("add")};
  };
  A["desk-onboarding"]=A.onboarding;
})();

// ===== الجدول الأسبوعي (موبايل: week) =====
(function(){
  const A=window.V2A,U=window.V2U;
  const {pad,toMin,h12,fmtDay,lessonTitle,openStatus,timeOpener,timeLabel,detailsText,briefDetails,autoCounted}=U;
  const statusOf=(H,o,isNext)=>{
    const raw=H.rawStatus(o),L=o.lesson,group=L.studentType==="group";
    if(isNext)return["القادمة","var(--gold2)"];
    if(raw==="completed")return[group||L.type==="learn"?"تمت":"اتدرست","var(--brand)"];
    if(raw==="cancelled_counted"||raw==="cancelled_unpaid")return[U.labelFor(H,o),"var(--bad)"];
    if(raw==="free")return["مجانية","var(--brand)"];
    if(raw==="rescheduled")return["اتنقلت","var(--muted)"];
    if(autoCounted(H,o))return["اتحسبت لوحدها","var(--brand)"];
    if(H.ended(o))return L.type==="teach"&&!group||H.rollWaiting?.(o)?["مستنية تسجيل","var(--learn)"]:["تمت","var(--brand)"];
    if(H.status(o)==="ongoing")return["دلوقتي","var(--learn)"];
    return["قادمة","var(--muted)"];
  };
  function weekBase(c,H){
    const st=c.state||{};
    const today=H.today();
    const tDow=(new Date(today+"T12:00:00").getDay()+6)%7;
    const wk=st.v2wk||0;
    const monday=H.addDays(H.addDays(today,-tDow),wk*7);
    const keys=Array.from({length:7},(_,i)=>H.addDays(monday,i));
    const dayIdx=st.v2d==null?(wk===0?tDow:0):st.v2d;
    // إعدادات «عرض الجدول» المحفوظة على الجهاز هي البداية، وأي اختيار في الشاشة بيغلبها
    const prefs=H.weekPrefs?H.weekPrefs():{kind:"all",time:"full",canc:true};
    const kind=st.kind||"all";
    const hideCanc=prefs.canc===false;
    const vis=o=>(kind==="all"||(kind==="t"&&o.lesson.type==="teach")||(kind==="l"&&o.lesson.type==="learn"))
      &&!(hideCanc&&["cancelled_counted","cancelled_unpaid"].includes(H.rawStatus(o)));
    const m1=fmtDay(keys[0],{month:"long"}),m2=fmtDay(keys[6],{month:"long"});
    const range=Number(keys[0].slice(8))+(m1!==m2?" "+m1:"")+" – "+Number(keys[6].slice(8))+" "+m2+" "+keys[6].slice(0,4);
    return {st,today,tDow,wk,monday,keys,dayIdx,kind,vis,range,prefs};
  }
  A.week=(c,d,H)=>{
    if(!H.ready())return null;
    const {st,today,wk,keys,dayIdx,kind,vis,range,prefs}=weekBase(c,H);
    const sel=keys[dayIdx],isToday=sel===today;
    const nowMin=toMin(H.nowTime()),NOW=nowMin/60;
    const occAll=H.occurrences(sel).filter(vis);
    const nextOcc=isToday?occAll.find(o=>!H.inactive(o)&&H.status(o)==="upcoming"):null;
    // «أدرّس/أتعلّم» بتظهر بس لو عنده من النوعين، و«خاص» هو الطبيعي فبيتكتب اسم المركز بس
    const lessons=H.lessons?.()||[],learns=lessons.some(L=>L.type==="learn"),teaches=lessons.some(L=>L.type!=="learn");
    const mixedType=learns&&teaches;
    const cardOf=o=>{
      const L=o.lesson,start=toMin(o.time),dur=o.duration||L.duration||60,learn=L.type==="learn",next=o===nextOcc;
      const past=sel<today||(isToday&&H.ended(o));
      const [status,stColor]=statusOf(H,o,next);
      const zone=H.studentTime(o);
      const center=L.lessonSource==="center"&&L.centerName;
      const platform=L.platform&&!/^https?:/i.test(L.platform)?L.platform:(L.platform?"رابط":"");
      return {isLesson:true,isGap:false,isNow:false,
        time:prefs.time==="compact"?h12(start).replace(":00",""):h12(start).split(" ")[0]+"–"+h12(start+dur),name:lessonTitle(L),
        // المدة باينة من «من – إلى»، فبتتكتب بس لو الوقت معروض مختصر
        meta:[briefDetails(H,o),prefs.time==="compact"?U.durText(dur):"",platform,center?L.centerName:""].filter(Boolean).join(" · "),local:zone?zone.time+" · "+zone.label:"",hasLocal:!!zone,
        hasTag:mixedType,src:center?L.centerName:"خاص",srcColor:next?"var(--gold2)":center?"var(--brand)":"var(--learn)",status,stColor:next?"var(--gold2)":stColor,
        tag:learn?"أتعلّم":"أدرّس",tagBg:next?"color-mix(in srgb,var(--on-ink) 16%,transparent)":(learn?"color-mix(in srgb,var(--gold) 24%,var(--card))":"var(--soft)"),
        bg:next?"var(--ink)":learn?"var(--learn-bg)":past||H.inactive(o)?"color-mix(in srgb,var(--soft) 42%,var(--card))":"var(--soft)",fg:next?"var(--on-ink)":"var(--brand)",
        sub:next?"color-mix(in srgb,var(--on-ink) 80%,transparent)":(learn?"var(--learn)":"var(--muted)"),
        op:"1",ring:next?"0 10px 22px color-mix(in srgb,var(--ink) 22%,transparent)":"none",more:true,pos:"",
        open:openStatus(H,o),start,dur};
    };
    const addAt=(min)=>()=>H.go("add",{d:sel,t:pad(Math.floor(min/60)%24)+":"+pad(min%60)});
    const items=[];
    occAll.forEach((o,k)=>{
      const card=cardOf(o);
      if(k){
        const p=occAll[k-1],pEnd=toMin(p.time)+(p.duration||p.lesson.duration||60),g=Math.floor((card.start-pEnd)/60);
        if(g>=1)items.push({isGap:true,isNow:false,isLesson:false,gapText:(g===1?"ساعة فاضية":g===2?"ساعتين فاضيين":g+(g<=10?" ساعات فاضية":" ساعة فاضية"))+" · ",add:addAt(pEnd)});
      }
      if(isToday&&card.start>=nowMin&&!items.some(x=>x.isNow)&&(k===0||toMin(occAll[k-1].time)<nowMin))items.push({isNow:true,isGap:false,isLesson:false});
      items.push(card);
    });
    // اليوم كامل: من أول ساعة فيها حصة (أو 8 الصبح) لحد آخر حصة (أو 11 بالليل)
    let H0=8,H1=23;
    occAll.forEach(o=>{const s=toMin(o.time)/60,e=(toMin(o.time)+(o.duration||o.lesson.duration||60))/60;H0=Math.min(H0,Math.floor(s));H1=Math.max(H1,Math.ceil(e))});
    H1=Math.min(Math.max(H1,H0+1),24);
    const PX=64;
    const blocks=occAll.map(o=>{const cc=cardOf(o);cc.more=cc.dur>=60;cc.pos="position:absolute;right:6px;left:34px;top:"+((cc.start/60-H0)*PX+3)+"px;height:"+Math.max(cc.dur/60*PX-6,50)+"px;z-index:2;overflow:hidden";return cc});
    const shorts=["اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت","أحد"];
    const days=keys.map((key,i)=>{
      const n=H.occurrences(key).filter(o=>vis(o)&&!H.inactive(o)).length,picked=i===dayIdx,isT=key===today;
      return {short:shorts[i],num:String(Number(key.slice(8))),count:n?String(n):"–",selected:String(picked),pick:()=>c.setState({v2d:i}),countColor:n?"var(--learn)":"var(--muted)",
        labelStyle:isT?"color:var(--brand);font-weight:700":"color:var(--muted)",
        style:picked?"background:var(--ink);color:var(--on-ink)":(isT?"color:var(--brand);box-shadow:inset 0 0 0 1.5px var(--ink)":(key<today?"color:var(--muted)":"color:var(--text)"))};
    });
    const active=occAll.filter(o=>!H.inactive(o));
    const mins=active.reduce((s,o)=>s+(o.duration||o.lesson.duration||60),0);
    const weekEmpty=keys.every(k=>!H.occurrences(k).filter(vis).length);
    const lab=h=>((h+11)%12+1)+(h<12?" ص":" م");
    const appts=U.appointments(H,[sel]);
    return {addDate:sel,...appts,range,hasKinds:mixedType||kind!=="all",notToday:!isToday,goToday:()=>c.setState({v2wk:0,v2d:null}),openWkSettings:()=>H.go("week-settings"),prevW:()=>c.setState({v2wk:wk-1,v2d:0}),nextW:()=>c.setState({v2wk:wk+1,v2d:0}),
      emptyImg:weekEmpty?"state-week-rest":"rest-day-books",emptyT:appts.hasAppointments?"مواعيد شخصية فقط":weekEmpty?"أسبوع فاضي":"يوم راحة",emptyD:weekEmpty?"مفيش حصص الأسبوع ده.":"مفيش حصص في اليوم ده.",
      days,items,blocks,empty:!occAll.length,
      dayTitle:(isToday?"النهارده، ":"")+fmtDay(sel,{weekday:"long"})+" "+Number(sel.slice(8))+" "+fmtDay(sel,{month:"long"}),
      daySum:active.length?U.countAr(active.length)+"، "+Math.floor(mins/60)+" س"+(mins%60?" و"+(mins%60)+" د":""):appts.hasAppointments?"مواعيد شخصية":"راحة",
      axis:Array.from({length:H1-H0},(_,k)=>({label:lab(H0+k),top:(k*PX)+"px",color:isToday&&H0+k===Math.floor(NOW)?"var(--learn)":"var(--muted)",w:isToday&&H0+k===Math.floor(NOW)?"700":"400",add:addAt((H0+k)*60)})),
      slot:PX+"px",fullH:((H1-H0)*PX)+"px",nowOn:isToday&&NOW>=H0&&NOW<=H1,nowTop:((NOW-H0)*PX)+"px",nowClock:h12(nowMin),
      addDay:()=>H.go("add",{d:sel}),
      ...window.V2WeekRoom?.(c,H,{keys,today,dayIdx,wk,byDay:keys.map(k=>H.occurrences(k).filter(vis))})};
  };
  window.V2WeekBase=weekBase;window.V2WeekStatus=statusOf;
})();

// ===== الجدول الأسبوعي (كمبيوتر: desk-week) =====
(function(){
  const A=window.V2A,U=window.V2U;
  const {pad,toMin,h12,fmtDay,lessonTitle,openStatus,countAr,timeOpener,timeLabel,detailsText,briefDetails,durText,autoCounted}=U;
  const cancelled=(H,o)=>U.calledOff(U.attendance(H,o));
  A["desk-week"]=(c,d,H)=>{
    if(!H.ready())return null;
    const base=window.V2WeekBase(c,H);
    const {st,today,wk,keys,range}=base;
    const nowMin=toMin(H.nowTime()),NOW=nowMin/60;
    const onlyCancelled=!!st.v2cancel;
    const srcOn=st.v2src||{};
    const srcKey=o=>o.lesson.lessonSource==="center"&&o.lesson.centerName?o.lesson.centerName:"خاص";
    const kind=st.kind||"all";
    const vis=o=>(kind==="all"||(kind==="t"&&o.lesson.type==="teach")||(kind==="l"&&o.lesson.type==="learn"))&&srcOn[srcKey(o)]!==false&&(!onlyCancelled||cancelled(H,o));
    const byDay=keys.map(k=>H.occurrences(k));
    const shownByDay=byDay.map(list=>list.filter(vis));
    const full=st.mode==="full";
    const hoursWith=[...new Set(shownByDay.flat().map(o=>Math.floor(toMin(o.time)/60)))];
    const extra=(st.v2extra||[]);
    const shown=full?Array.from({length:16},(_,i)=>7+i).concat(hoursWith.filter(h=>h<7||h>22)).filter((v,i,a)=>a.indexOf(v)===i).sort((a,b)=>a-b)
      :[...new Set(hoursWith.concat(extra))].sort((a,b)=>a-b);
    const lab=h=>((h+11)%12+1)+":00"+(h<12?" ص":" م");
    const nextOcc=byDay.flat().find(o=>o.date===today&&!H.inactive(o)&&H.status(o)==="upcoming");
    // الكارت بيقول الاسم والميعاد والحالة. المدة والمكان وباقي الكلام بيظهروا بس لو مختلفين عن أغلب حصص الأسبوع
    const placeWord=L=>L.platform?(/^https?:/i.test(L.platform)?"رابط":L.platform):"";
    const usual=pick=>{const n=new Map();byDay.flat().forEach(o=>{const k=pick(o.lesson,o);n.set(k,(n.get(k)||0)+1)});return [...n].sort((a,b)=>b[1]-a[1])[0]?.[0]};
    const usualDur=usual((L,o)=>o.duration||L.duration||60),usualPlace=usual(placeWord),mixed=new Set(byDay.flat().map(o=>o.lesson.type)).size>1;
    const rows=[];
    const gapRow=h=>{if(h<0||h>23)return;rows.push({isGap:true,isHour:false,label:lab(h),open:()=>c.setState({v2extra:(c.state.v2extra||[]).concat(h)})})};
    if(!full&&shown.length)gapRow(shown[0]-1);
    shown.forEach((h,idx)=>{
      rows.push({isGap:false,isHour:true,label:lab(h),color:keys.includes(today)&&h===Math.floor(NOW)?"var(--learn)":"var(--brand)",
        cells:keys.map((key,i)=>{
          const here=shownByDay[i].filter(o=>Math.floor(toMin(o.time)/60)===h);
          const isT=key===today,past=key<today||(isT&&h+1<=NOW);
          const cards=here.map(o=>{
            const L=o.lesson;
            const next=o===nextOcc,learn=L.type==="learn";
            const raw=H.rawStatus(o);
            let status="",stColor="";
            if(next){status="القادمة";stColor="var(--gold2)"}
            else if(raw==="completed"){status=L.studentType==="group"||learn?"تمت":"اتدرست";stColor="var(--brand)"}
            else if(raw==="cancelled_counted"||raw==="cancelled_unpaid"){status=U.labelFor(H,o);stColor="var(--bad)"}
            else if(raw==="free"){status="مجانية";stColor="var(--brand)"}
            else if(raw==="rescheduled"){status="اتنقلت";stColor="var(--muted)"}
            else if(autoCounted(H,o)){status="اتحسبت";stColor="var(--muted)"}
            else if(H.ended(o)){status=L.type==="teach"&&L.studentType!=="group"||H.rollWaiting?.(o)?"مستنية تسجيل":"تمت";stColor=status==="تمت"?"var(--brand)":"var(--learn)"}
            else if(H.status(o)==="ongoing"){status="دلوقتي";stColor="var(--learn)"}
            else{status="قادمة";stColor="var(--muted)"}
            const zone=H.studentTime(o);
            const start=toMin(o.time),dur=o.duration||L.duration||60;
            const platform=placeWord(L);
            const meta=[briefDetails(H,o),dur===usualDur?"":durText(dur),platform&&platform!==usualPlace?platform:""].filter(Boolean).join("، ");
            return {name:lessonTitle(L),
              time:h12(start).split(" ")[0]+"–"+h12(start+dur),meta,
              local:zone?zone.time+" · "+zone.label:"",hasLocal:!!zone,src:srcKey(o),srcColor:next?"var(--gold2)":srcKey(o)==="خاص"?"var(--learn)":"var(--brand)",
              status,stColor,hasTag:learn&&mixed,hasSrc:srcKey(o)!=="خاص",hasMeta:!!meta,tag:"أتعلّم",tagBg:next?"color-mix(in srgb,var(--on-ink) 16%,transparent)":(learn?"color-mix(in srgb,var(--gold) 24%,var(--card))":"var(--soft)"),
              bg2:next?"var(--ink)":learn?"var(--learn-bg)":past||H.inactive(o)?"color-mix(in srgb,var(--soft) 42%,var(--card))":"var(--soft)",fg:next?"var(--on-ink)":"var(--brand)",
              sub:next?"color-mix(in srgb,var(--on-ink) 78%,transparent)":(learn?"var(--learn)":"var(--muted)"),
              op:"1",ring:next?"0 8px 20px color-mix(in srgb,var(--ink) 22%,transparent)":"none",
              open:openStatus(H,o)};
          });
          return {cards,empty:!cards.length,now:isT&&h===Math.floor(NOW),nowTop:((NOW-h)*100)+"%",
            bg:isT?"background:color-mix(in srgb,var(--ink) 4%,transparent)":"",
            add:()=>H.go("add",{d:key,t:pad(h)+":00"})};
        })});
      if(!full){const nx=shown[idx+1];if(nx===undefined||nx-h>1)gapRow(h+1)}
    });
    const days=keys.map((key,i)=>{const n=onlyCancelled?shownByDay[i].length:shownByDay[i].filter(o=>!H.inactive(o)).length,isT=key===today;
      return {name:fmtDay(key,{weekday:"long"}),date:Number(key.slice(8))+" "+fmtDay(key,{month:"long"}),count:String(n),
        style:isT?"background:var(--ink);color:var(--on-ink)":(key<today?"color:var(--muted)":"color:var(--text)"),
        badge:isT?"background:var(--gold2);color:#1d2b3e":"background:var(--soft);color:var(--brand)"}});
    const srcNames=[...new Set(byDay.flat().map(srcKey))];
    if(!srcNames.includes("خاص"))srcNames.unshift("خاص");
    const srcs=srcNames.map((k,i)=>({label:k,dot:k==="خاص"?"var(--gold)":"var(--ink)",sel:String(srcOn[k]!==false),
      pick:()=>c.setState({v2src:Object.assign({},c.state.v2src||{},{[k]:srcOn[k]===false})})}));
    const all=byDay.flat().filter(o=>!H.inactive(o));
    const teach=all.filter(o=>o.lesson.type==="teach").reduce((a,o)=>a+(o.duration||o.lesson.duration||60),0);
    const learnM=all.filter(o=>o.lesson.type==="learn").reduce((a,o)=>a+(o.duration||o.lesson.duration||60),0);
    const hrs=m=>m===60?"ساعة":m===120?"ساعتين":U.hmLong(m);
    const weekSummary=all.length?[countAr(all.length),teach?hrs(teach)+" تدريس":"",learnM?hrs(learnM)+" دراسة":""].filter(Boolean).join(" · "):"";
    const cancelCount=byDay.flat().filter(o=>cancelled(H,o)).length;
    const weekEmpty=!byDay.flat().length;
    const changed=srcNames.filter(k=>srcOn[k]===false).length+(onlyCancelled?1:0)+(full?1:0);
    const appts=U.appointments(H,keys);
    return {hasKinds:mixed||kind!=="all",hasSrcs:srcNames.length>1,hasCancelled:cancelCount>0||onlyCancelled,
      filterOpen:!!st.v2filter,filterAria:String(!!st.v2filter),filterToggle:()=>c.setState({v2filter:!c.state.v2filter}),filterClose:()=>c.setState({v2filter:false}),
      filterKey:e=>{if(e.key==="Escape"&&c.state.v2filter){e.preventDefault();c.setState({v2filter:false})}},
      filterOn:changed>0,filterCount:String(changed),filterReset:()=>c.setState({v2src:{},v2cancel:false,mode:"compact"}),
      addDate:keys[base.dayIdx],...appts,emptyWeekTitle:appts.hasAppointments?"مواعيد شخصية فقط":"أسبوع فاضي",
      emptyWeekText:appts.hasAppointments?"مفيش حصص الأسبوع ده. مواعيدك الشخصية ظاهرة فوق.":"مفيش حصص الأسبوع ده. استمتع بوقتك، أو ضيف حصة.",
      rows,days,srcs,xWkRange:range+(wk===0?" · هذا الأسبوع":wk===1?" · الأسبوع الجاي":wk===-1?" · الأسبوع اللي فات":""),
      wkPrev:()=>c.setState({v2wk:wk-1,v2extra:[]}),wkNext:()=>c.setState({v2wk:wk+1,v2extra:[]}),wkNow:()=>c.setState({v2wk:0,v2extra:[]}),
      otherWeek:wk!==0,xWkFull:!weekEmpty,xWkEmpty:weekEmpty,weekSummary,
      cancelCount:String(cancelCount),cancelSel:String(onlyCancelled),cancelToggle:()=>c.setState({v2cancel:!onlyCancelled}),
      full,compact:!full,...window.V2WeekRoom?.(c,H,{keys,today,dayIdx:base.dayIdx,wk,byDay:shownByDay})};
  };
})();

// ===== بيانات مشتركة في كل الشاشات: اسم الحساب وعدد الحضور اللي مستني التسجيل =====
(function(){
  let cache={at:0,val:null};
  window.V2C=function(H){
    if(!H||!H.ready())return {};
    const now=Date.now();
    const list=H.lessons?.(),minute=Math.floor(now/60000);
    const money=H.money?.(),paid=money?.state==="ready"?money.rows:null;
    if(cache.val&&cache.list===list&&cache.minute===minute&&cache.paid===paid&&now-cache.at<1500)return cache.val;
    const name=H.userName();
    const today=H.today();
    let pending=0;
    for(let back=0;back<7;back++){
      H.occurrences(H.addDays(today,-back)).forEach(o=>{
        if(o.lesson.type==="teach"&&o.lesson.studentType!=="group"&&(H.awaiting?H.awaiting(o):H.ended(o)&&H.rawStatus(o)==="default")||H.rollWaiting?.(o))pending++;
      });
    }
    // «الباقات» بتظهر في الشريط الجانبي بس لو فيه حصة عليها باقة
    const pk=(list||[]).filter(L=>L.type==="teach"&&L.billing?.mode==="package").map(L=>H.pkg?.(L)).filter(Boolean),due=pk.filter(i=>i.finished).length;
    const pkgNavText=(pk.length===1?"باقة واحدة":pk.length===2?"باقتين":pk.length+(pk.length<=10?" باقات":" باقة"))+(due?" · "+(due===1?"واحدة خلصت":due+" خلصوا"):"");
    // «حساب الشهر» لما يبقى فيه باقة أو حساب شهري، أو فلوس متسجلة من قبل كده
    const hasMoneyNav=!!money&&money.state!=="hidden"&&(!!paid?.length||(list||[]).some(L=>L.type==="teach"&&["package","monthly"].includes(L.billing?.mode)));
    cache={list,minute,paid,at:now,val:{hasPkgNav:pk.length>0,hasMoneyNav,pkgNavText,pkgNavAria:"الباقات، "+pkgNavText,hasPkgDue:due>0,pkgDueCount:String(due),userPhoto:H.avatarUrl?.()||"",userName:name||"حسابي",initial:name?name.trim().replace(/^عبد\s*/,"ع").charAt(0):"م",
      attNavAria:"الحضور"+(pending?"، "+window.V2U.waitAr(pending):""),hasPending:pending>0,pendingCount:String(Math.min(pending,99)),pendingAria:window.V2U.waitAr(pending),isAdmin:!!H.isAdmin()}};
    return cache.val;
  };
})();

// ===== حالة الحصة (موبايل: status، كمبيوتر: desk-status) =====
(function(){
  const A=window.V2A,U=window.V2U;
  const {toMin,h12,fmtDay,lessonTitle,timeOpener,timeLabel,detailsText}=U;
  // The fourth value is the existing billing status. Persist the distinct reason too.
  // اتدرست / ماحصلتش (وتحتها السبب)، والحصة اللي لسه ما جاتش بتسأل عن الإلغاء بس. النقل ليه زرار لوحده فوق
  const OPTS=[["done","اتدرست ✓","تتحسب حصة","completed"],["absent","غاب","تتحسب عليه","cancelled_counted"],
    ["excused","غاب بعذر","ما تتحسبش","cancelled_unpaid"],["paid","اتلغت وتتحسب","اعتذر متأخر مثلًا","cancelled_counted"],["unpaid","اتلغت وما تتحسبش","تتعوّض بعدين","cancelled_unpaid"],
    ["free","اتدرست مجانًا","تجربة أو هدية، ما تتحسبش","free"],["move","انقلها لوقت تاني","المرة دي أو كل أسبوع","rescheduled"]];
  const OPT=Object.fromEntries(OPTS.map(x=>[x[0],x]));
  // نفس الاختيارات بكلام يناسب الحالة: حصة لسه ما جاتش، أو درس أنا اللي بتعلّمه
  const SOON={excused:["الطالب اعتذر","ما تتحسبش عليه"],paid:["إلغاء وتتحسب","اعتذر متأخر مثلًا"],unpaid:["إلغاء وما تتحسبش","تتعوّض بعدين"]};
  const SOON_GROUP={paid:["إلغاء وتتحسب","تتخصم من الباقة"],unpaid:["إلغاء وما تتحسبش","تتعوّض بعدين"]};
  const LEARN={done:["حضرتها ✓","الدرس اتاخد"],absent:["فاتتني","ما حضرتش"],unpaid:["اتلغت","الدرس نفسه ما اتعملش"]};
  const LEARN_SOON={absent:["مش هحضرها","الدرس شغال من غيري"],unpaid:["هتتلغى","الدرس نفسه مش هيتعمل"]};
  const RAW_TO_KEY={completed:"done",cancelled_counted:"absent",cancelled_unpaid:"unpaid",free:"free",rescheduled:"move"};
  const NAMES={completed:"تمت",free:"مجانية",rescheduled:"اتأجلت",default:""};
  function statusModel(c,H){
    const p=H.params()||{};
    const o=H.findOccurrence(p);
    const st=c.state||{};
    const close=()=>H.back();
    if(!o)return {title:"الحصة مش موجودة",sub:"يمكن اتمسحت أو اتغيّر ميعادها.",opts:[],why:[],hasAsk:false,hasWhy:false,canEdit:false,canRoll:false,isMove:false,hasConflict:false,hasCurrent:false,hasNote:false,showFoot:true,face:{},
      statusHasRecap:false,note:"",setNote:()=>{},cancel:close,cancelLabel:"رجوع",footClass:"st-foot one",showSave:false,saveLabel:"",saveOff:"true",hasError:false,save:close};
    const L=o.lesson,start=toMin(o.time),end=start+(o.duration||L.duration||60),raw=H.rawStatus(o),teach=L.type==="teach",group=teach&&L.studentType==="group";
    const zone=H.studentTime(o),recorded=raw!=="default",kind=recorded?o.record?.attendanceKind||RAW_TO_KEY[raw]||"":"";
    const over=H.ended(o),soon=!over&&!(H.started&&H.started(o));
    const reasons=teach?(soon?(group?["paid","unpaid"]:["excused","paid","unpaid"]):group?["paid","unpaid"]:["absent","excused","paid","unpaid"]):["absent","unpaid"];
    // سبب متسجل من زمان ومش في القايمة دي (زي «غاب» على حصة اتنقلت لبكرة) بيفضل ظاهر
    if(kind&&OPT[kind]&&!["done","free","move"].includes(kind)&&!reasons.includes(kind))reasons.unshift(kind);
    const asked=p.initialAction==="move"?"move":p.initialAction==="miss"?"_miss":reasons.includes(p.initialAction)?p.initialAction:"";
    const base=(kind==="move"?"":kind)||(over&&!group?"done":"");
    const sel=st.v2s!=null?st.v2s:asked||base;
    const isMove=sel==="move",missOpen=!isMove&&(sel==="_miss"||reasons.includes(sel));
    const words=teach?(soon?(group?SOON_GROUP:SOON):{}):(soon?LEARN_SOON:LEARN);
    const mk=k=>{const t=words[k]||[OPT[k][1],OPT[k][2]];return {l:t[0],d:t[1],open:"false",sel:String(sel===k),pick:()=>c.setState({v2s:k,v2err:""})}};
    const why=reasons.map(mk);
    // قبل الميعاد: الأسباب نفسها هي الاختيارات. بعده: اتدرست ولا لأ، والسبب تحتها
    const opts=soon?why:[mk("done"),{l:teach?"ماحصلتش ✕":"ما حضرتهاش ✕",d:missOpen?"اختار السبب تحت":teach&&!group?"غياب أو إلغاء":teach?"اتلغت":"فاتتني أو اتلغت",sel:String(sel==="_miss"),open:String(missOpen),
      pick:()=>c.setState({v2s:missOpen?sel:"_miss",v2err:""})}].concat(teach?[mk("free")]:[]);
    const newDate=st.v2date||(o.date<H.today()?H.today():H.addDays(o.date,1));
    const newTime=st.v2time||o.time;
    const scope=L.singleSession?"once":st.v2scope||"once";
    const problem=isMove?H.moveProblem(o,newDate,newTime,scope):null;
    // الميعاد مشغول؟ نقترح أقرب وقت فاضي في نفس اليوم بدل ما يدوّر عليه بنفسه (بيتحسب مرة لكل ميعاد)
    const sameSlot=newDate===o.date&&newTime===o.time,freeKey=[newDate,newTime,scope,H.nowTime?.()].join("|");
    if(problem&&!sameSlot&&c.__freeKey!==freeKey){c.__freeKey=freeKey;c.__freeAt=H.nearestFree?.(o,newDate,newTime,scope)||""}
    const freeAt=problem&&!sameSlot?c.__freeAt||"":"";
    const note=st.v2note!=null?st.v2note:(o.record&&o.record.note)||"";
    const chosen=OPT[sel];
    const canSave=!!chosen&&!problem&&!st.v2busy;
    const doneText={done:"اتسجّلت ",free:"اتسجّلت مجانية ",move:"اتنقلت "}[sel]||"اتسجّل إلغاء ";
    const commit=async(status,text,extra)=>{
      if(st.v2busy)return;
      c.setState({v2busy:true,v2err:""});
      const ok=await H.saveOccurrence(o,status,Object.assign({date:newDate,time:newTime,note,scope},extra));
      if(ok)H.savedAndClose(text,["status","desk-status"]);else c.setState({v2busy:false,v2err:"ما اتحفظش. اتأكد من الاتصال وجرّب تاني."});
    };
    const what=(teach?"حصة ":"درس ")+lessonTitle(L);
    const save=()=>{
      if(!chosen||problem)return;
      const text=isMove?doneText+what+" "+(scope==="weekly"?"كل أسبوع يوم "+H.dayName(newDate):"ليوم "+fmtDay(newDate,{weekday:"long",day:"numeric",month:"long"}))+" الساعة "+h12(toMin(newTime)):
        (["absent","excused"].includes(sel)&&!soon?(teach?"اتسجّل غياب ":"اتسجّل غيابك عن "):doneText)+what;
      return commit(chosen[3],text,{attendanceKind:sel});
    };
    const scopes=[["once","المرة دي بس"],["weekly","كل أسبوع"]].map(([k,l])=>({l,sel:String(scope===k),pick:()=>c.setState({v2scope:k})}));
    const packageText=(()=>{const P=window.parent&&window.parent.MawaeidiPackage,i=H.pkg?H.pkg(L):null;if(!i)return "";
      const place=P?.sessionPlace?P.sessionPlace(L.billing,i,o.date,o.time):"";
      return {in:" · الحصة "+P?.sessionNumber(i,o.date,o.time)+" من "+i.size+" في الباقة",old:" · في باقة قديمة",before:" · قبل أول يوم في الباقة",after:" · بعد آخر حصة في الباقة",skipped:" · مش محسوبة من الباقة"}[place]||""})();
    return {
      title:what,canEdit:true,
      statusHasRecap:!soon&&!isMove&&!!H.recaps?.eligible(o),openRecap:()=>H.recaps.open(o,document.body),
      editSeries:()=>{if(!st.v2busy)H.go("lesson-form",{l:L.id,fromStatus:true})},
      // تلات زراير فوق: تعديل، نقل الميعاد، حذف (الحذف بدوستين، والحصة بتروح سلة المحذوفات)
      moveOn:String(isMove),moveTile:()=>{if(!st.v2busy)c.setState({v2s:isMove?base:"move",v2err:""})},
      moveOnce:()=>c.setState({v2s:"move",v2scope:"once"}),
      delNote:st.v2del?"":L.singleSession?"الحصة دي":"بكل مواعيدها",moveNote:L.singleSession?"ليوم أو ساعة تانية":"مرة أو كل أسبوع",
      face:U.faceOf(H,L),delLabel:st.v2del?(L.singleSession?"دوس تاني للحذف":"دوس تاني، هتتحذف بكل مواعيدها"):"حذف",delClass:st.v2del?"del sure":"del",
      delTile:()=>{if(st.v2busy)return;
        if(!st.v2del){c.setState({v2del:true});clearTimeout(c.__delT);c.__delT=setTimeout(()=>c.setState({v2del:false}),4000);return}
        clearTimeout(c.__delT);c.setState({v2busy:true});
        Promise.resolve(H.trashLesson(L.id)).then(ok=>{if(ok)H.savedAndClose("راحت "+what+" لسلة المحذوفات",["status","desk-status"]);else c.setState({v2busy:false,v2del:false,v2err:"مقدرناش نحذف الحصة، جرّب تاني"})})},
      sub:fmtDay(o.date,{weekday:"long"})+" "+Number(o.date.slice(8))+" "+fmtDay(o.date,{month:"long"})+" · "+h12(start,Math.floor(start/720)%2!==Math.floor(end/720)%2)+"–"+h12(end)+(detailsText(o)?" · "+detailsText(o):"")+(zone?" · "+zone.time+" في "+zone.label:"")+packageText,
      hasCurrent:recorded||!!H.autoDone?.(o),current:recorded?"الحالة دلوقتي: "+(raw.startsWith("cancelled_")?U.labelFor(H,o):teach?NAMES[raw]:raw==="completed"?"حضرتها":NAMES[raw]):H.autoDone?.(o)?"اتحسبت لوحدها بعد يومين من غير تسجيل":"",
      canReset:recorded,reset:()=>commit("automatic","رجعت "+what+" زي ما كانت"),
      canRoll:group&&!soon&&!isMove,rollLabel:"كشف حضور الطلاب",openRoll:()=>H.go("attendance",{l:L.id,d:o.date,t:o.time}),
      hasAsk:!isMove,ask:soon?(teach?"الحصة دي مش هتتعمل؟":"مش هتحضر الدرس ده؟"):teach?"الحصة دي اتعملت؟":"حضرت الدرس ده؟",
      opts,optsClass:opts.length===3?"st-opts three":"st-opts",why,hasWhy:!soon&&missOpen,
      isMove,canWeekly:!L.singleSession,newDate,newTime,setDate:e=>c.setState({v2date:e.target.value}),setTime:e=>c.setState({v2time:e.target.value}),newTimeLabel:timeLabel(newTime),openTime:timeOpener(newTime,e=>c.setState({v2time:e.target.value}),"الساعة الجديدة"),
      xMoveScopes:scopes,xMoveNote:L.singleSession?"اختار الموعد الجديد للحصة.":scope==="once"?"هتتنقل الحصة دي بس، والجدول الأسبوعي يفضل زي ما هو.":"الميعاد هيتغيّر في كل الأسابيع الجاية.",
      hasConflict:!!problem,conflictText:problem||"",
      hasFree:!!freeAt,freeLabel:freeAt?"أقرب وقت فاضي: "+h12(toMin(freeAt)):"",useFree:()=>c.setState({v2time:freeAt}),
      hasNote:!!chosen,notePh:isMove?"مثلًا: الطالب طلب يأجلها":missOpen||soon?"مثلًا: اعتذر قبلها بساعة":"أي حاجة تحب تفتكرها",
      note,setNote:e=>c.setState({v2note:e.target.value}),
      cancel:close,cancelLabel:chosen||sel==="_miss"?"رجوع":"إغلاق",
      showSave:!!chosen||sel==="_miss",showFoot:!!chosen||sel==="_miss",footClass:"st-foot",
      save,saveLabel:st.v2busy?"بيتحفظ…":isMove?"انقل الميعاد":sel==="_miss"?"اختار السبب الأول":soon?"إلغاء الحصة دي":"حفظ",saveOff:String(!canSave),
      hasError:!!st.v2err,errorText:st.v2err||""
    };
  }
  A.status=(c,d,H)=>H.ready()?statusModel(c,H):null;
  A["desk-status"]=A.status;
})();

// ===== كشف حضور المجموعة (موبايل: attendance، كمبيوتر: desk-attendance) =====
(function(){
  const A=window.V2A,U=window.V2U;
  const {pad,toMin,h12,hmLong,fmtDay,lessonTitle,openStatus,countAr,stop,timeOpener,timeLabel,detailsText,iso,shortTitle,autoCounted}=U;
  const K2S={p:"present",a:"absent",e:"excused"},S2K={present:"p",absent:"a",excused:"e"};
  const isGroup=o=>o.lesson.type==="teach"&&o.lesson.studentType==="group";
  // الحصة اللي يفتح عليها الكشف لو مفيش حصة محددة: آخر حصة مجموعة بدأت (آخر 7 أيام)، وإلا أقرب حصة جاية
  function pickTarget(H){
    const today=H.today();
    for(let back=0;back<7;back++){
      const key=H.addDays(today,-back);
      const list=H.occurrences(key).filter(o=>isGroup(o)&&!H.inactive(o)&&(back>0||H.started(o))).reverse();
      if(list[0])return list[0];
    }
    for(let f=0;f<7;f++){const o=H.occurrences(H.addDays(today,f)).find(o=>isGroup(o)&&!H.inactive(o));if(o)return o}
    return null;
  }
  function dayLabel(H,key){const t=H.today();return key===t?"اليوم":key===H.addDays(t,-1)?"امبارح":fmtDay(key,{weekday:"long",day:"numeric",month:"long"})}
  function rollModel(c,H,target){
    const st=c.state||{};
    const key=target?target.lesson.id+"|"+target.date+"|"+target.time:"";
    if(key&&c.__attKey!==key){
      c.__attKey=key;
      c.setState({v2att:{key,loading:true},v2marks:null,v2note:null,v2err:""});
      H.attendanceLoad(target.lesson.id,target.date,target.time).then(res=>{if(c.__attKey===key)c.setState({v2att:Object.assign({key,loading:false},res)})});
    }
    const att=st.v2att&&st.v2att.key===key?st.v2att:{loading:!!key};
    const L=target?target.lesson:null;
    const base={groupTitle:L?lessonTitle(L):"الحضور والغياب",
      whenText:target?fmtDay(target.date,{weekday:"long"})+" "+Number(target.date.slice(8))+" "+fmtDay(target.date,{month:"long"})+" · "+h12(toMin(target.time),false)+" – "+h12(toMin(target.time)+(target.duration||L.duration||60)):"",
      students:[],present:0,absent:0,excused:0,total:0,ringDash:"0 151",ringAria:"",note:"",setNote:()=>{},showSuggest:false,suggestText:"",useSuggest:()=>{},
      allPresent:()=>{},done:false,saved:false,summary:"",save:()=>{},undo:()=>{},saveLabel:"حفظ الحضور",hasNextUp:false,nextUp:"",
      hasBanner:false,bannerText:"",bannerBg:"var(--ink)"};
    if(!target)return Object.assign(base,{footer:"مفيش حصص مجموعات في الجدول.",hasRoll:false,noRoll:true,noRollTitle:"مفيش حصة مجموعة",noRollText:"الكشف بيظهر لحصص المجموعات اللي مفعّل لها الحضور."});
    if(att.loading)return Object.assign(base,{footer:"جاري تحميل الكشف…",hasRoll:false,noRoll:true,noRollTitle:"جاري تحميل الكشف…",noRollText:""});
    if(att.state==="disabled")return Object.assign(base,{footer:"الحضور مش متفعّل للمجموعة دي.",canActivate:true,hasRoll:false,noRoll:true,noRollTitle:"الحضور مش متفعّل للمجموعة دي",noRollText:st.v2err||"دوسة واحدة والكشف يبدأ من الحصة دي.",
      save:async()=>{if(c.__attOn)return;c.__attOn=true;c.setState({v2err:"",v2busy:true});const ok=await H.attendanceEnable(L.id,target.date);c.__attOn=false;if(ok)c.__attKey="";c.setState({v2busy:false,v2err:ok?"":"ما اتفعّلش. اتأكد من الاتصال وجرّب تاني."})},saveLabel:st.v2busy?"بيتفعّل…":"فعّل الحضور وابدأ الكشف"});
    if(att.state!=="ok")return Object.assign(base,{footer:att.state==="nosession"?"مفيش كشف للحصة دي (يمكن قبل تفعيل الحضور).":"ما قدرتش أحمّل الكشف. اتأكد من الاتصال.",hasRoll:false,noRoll:true,
      noRollTitle:att.state==="nosession"?"مفيش كشف للحصة دي":"ما قدرتش أحمّل الكشف",noRollText:att.state==="nosession"?"الكشف بيبدأ من يوم تفعيل الحضور للمجموعة.":"اتأكد من الاتصال وجرّب تاني."});
    const session=att.session;
    if(session.cancelled)return Object.assign(base,{footer:"الحصة دي متلغية، فمفيش كشف ليها.",hasRoll:false,noRoll:true,noRollTitle:"الحصة دي متلغية",noRollText:"غيّر حالتها الأول لو اتعملت."});
    if(!session.students.length)return Object.assign(base,{hasRoll:false,noRoll:true,noRollTitle:"المجموعة فاضية",noRollText:"ضيف الطلاب من تعديل الحصة الأول.",canActivate:true,save:()=>H.go("lesson-form",{l:L.id}),saveLabel:"إضافة طلاب"});
    const marks=st.v2marks||Object.fromEntries(session.students.map(s=>[s.id,S2K[s.status]||"p"]));
    const note=st.v2note!=null?st.v2note:session.topic||"";
    const on={p:"background:var(--ink);color:var(--on-ink);box-shadow:0 1px 3px rgba(0,0,0,.12)",a:"background:var(--bad);color:var(--on-ink);box-shadow:0 1px 3px rgba(0,0,0,.12)",e:"background:#8A6420;color:var(--on-ink);box-shadow:0 1px 3px rgba(0,0,0,.12)"};
    const off="background:transparent;color:var(--muted)";
    // نسبة كل طالب في الشهر من الكشوف المحفوظة
    const stat=id=>{let p=0,t=0,a=0;(att.sessions||[]).forEach(x=>{if(x.cancelled)return;const s=x.students.find(y=>y.id===id);if(!s||!S2K[s.status])return;t++;if(s.status==="present")p++;if(s.status==="absent")a++});return {p,t,a}};
    const studentFor=U.studentResolver(H.students?.()||[]);
    const students=session.students.map(s=>{
      const profile=studentFor(s,L);
      const v=marks[s.id]||"p",sx=stat(s.id),pct=sx.t?Math.round(sx.p*100/sx.t):null;
      const opt=k=>({on:String(v===k),style:v===k?on[k]:off,set:()=>c.setState({v2marks:Object.assign({},marks,{[s.id]:k}),v2last:s.id})});
      return {name:s.name,rollMark:v,face:U.face(s.name,profile?.id||s.student_id||s.id,profile?.photo_url),
        note:s.note||(sx.t?(sx.a>=2?"غاب "+(sx.a===2?"مرتين":sx.a+" مرات")+" هذا الشهر":pct===100?"حضر كل الحصص":"حضور "+pct+"% هذا الشهر"):"أول كشف الشهر ده"),
        noteColor:sx.a>=2?"var(--bad)":"var(--muted)",pct:pct==null?"—":pct+"%",
        anim:st.v2last===s.id?"pop":"",groupAria:"حضور "+s.name,
        rowBg:v==="a"?"#FDF3F1":v==="e"?"#FBF6EA":"var(--card)",p:opt("p"),a:opt("a"),e:opt("e")};
    });
    const vals=session.students.map(s=>marks[s.id]||"p");
    const present=vals.filter(v=>v==="p").length,absent=vals.filter(v=>v==="a").length,excused=vals.filter(v=>v==="e").length,total=vals.length;
    const names=k=>session.students.filter(s=>(marks[s.id]||"p")===k).map(s=>s.name);
    const away=session.students.filter(s=>(marks[s.id]||"p")!=="p").map(s=>s.name);
    const C=2*Math.PI*24;
    const doSave=async(studentsOut,topic,after)=>{
      c.setState({v2busy:true,v2err:""});
      const res=await H.attendanceSave(att,studentsOut,topic);
      if(res.ok){after();c.setState({v2busy:false})}
      else c.setState({v2busy:false,v2err:res.reason==="changed"?"الكشف اتغيّر من جهاز تاني. ارجع وافتحه تاني.":"ما اتحفظش. اتأكد من الاتصال وجرّب تاني."});
    };
    const save=()=>{
      if(st.v2busy||!total&&!note.trim())return;
      const out=session.students.map(s=>Object.assign({},s,{status:K2S[marks[s.id]||"p"]}));
      const away=names("a").length+names("e").length;
      doSave(out,note.trim(),()=>H.savedAndClose("اتحفظ حضور "+lessonTitle(L)+": حضر "+present+" من "+total+(away?" · غياب "+away:""),["attendance","desk-attendance"]));
    };
    // التالي النهارده
    const nowMin=toMin(H.nowTime());
    const next=H.occurrences(H.today()).find(o=>!H.inactive(o)&&toMin(o.time)>nowMin&&o!==target);
    const err=st.v2err||"";
    return Object.assign(base,{students,present,absent,excused,total,
      ringDash:(total?C*present/total:0).toFixed(1)+" "+C.toFixed(1),ringAria:"حضر "+present+" من "+total,
      footer:!total?"مفيش طلاب في المجموعة. ضيفهم من تعديل الحصة.":away.length?"غياب: "+away.join("، "):"كل الطلاب حاضرين",
      note,setNote:e=>c.setState({v2note:e.target.value}),
      showSuggest:!note&&!!att.prevTopic,suggestText:att.prevTopic,useSuggest:()=>c.setState({v2note:att.prevTopic}),
      allPresent:()=>c.setState({v2marks:Object.fromEntries(session.students.map(s=>[s.id,"p"])),v2last:null}),
      summary:"حضر "+present+" من "+total+(names("a").length?"، وغاب "+names("a").join(" و"):"")+(names("e").length?"، واعتذر "+names("e").join(" و"):"")+"."+(note.trim()?" وحفظنا ملاحظتك: «"+note.trim()+"».":""),
      save,saveLabel:st.v2busy?"بيتحفظ…":"حفظ الحضور",
      hasNextUp:!!next,nextUp:next?"التالي: "+iso(lessonTitle(next.lesson))+" · "+h12(toMin(next.time))+(next.lesson.type==="learn"?" (أتعلّم)":""):"",
      hasBanner:!!err,bannerText:err,bannerBg:"var(--bad)",hasRoll:true,noRoll:false});
  }
  function targetFor(H,c){
    const st=c.state||{};
    if(st.v2sel)return H.findOccurrence(st.v2sel);
    const p=H.params()||{};
    if(p.l)return H.findOccurrence({l:p.l,d:p.d,t:p.t,kind:p.kind||"base",recordId:p.recordId||""});
    return pickTarget(H);
  }
  A.attendance=(c,d,H)=>{
    if(!H.ready())return null;
    const target=targetFor(H,c);
    if(!target||!isGroup(target)){
      if(!c.__reportAsked){c.__reportAsked=true;setTimeout(()=>{if(H.screen()==="attendance")H.go("att-report",{skipEmpty:true})},0)}
      return rollModel(c,H,null);
    }
    return rollModel(c,H,target);
  };
  A["desk-attendance"]=(c,d,H)=>{
    if(!H.ready())return null;
    const today=H.today();
    const target=targetFor(H,c);
    const roll=rollModel(c,H,target&&isGroup(target)?target:null);
    const needs=[],recent=[];
    for(let back=0;back<7;back++){
      const key=H.addDays(today,-back);
      H.occurrences(key).filter(o=>o.lesson.type==="teach"&&!H.inactive(o)&&H.ended(o)).reverse().forEach(o=>{
        const raw=H.rawStatus(o),group=isGroup(o);
        if(group){
          if(needs.length<6)needs.push({name:lessonTitle(o.lesson),when:dayLabel(H,key)+" · "+h12(toMin(o.time)),kind:(o.lesson.groupStudents||[]).length+((o.lesson.groupStudents||[]).length<=10?" طلاب":" طالب"),
            go:()=>c.setState({v2sel:{l:o.lesson.id,d:o.date,t:o.time,kind:o.kind,recordId:o.recordId||""}})});
        }else if(raw==="default"&&!H.autoDone?.(o)){
          if(needs.length<6)needs.push({name:lessonTitle(o.lesson),when:dayLabel(H,key)+" · "+h12(toMin(o.time)),kind:"فردي · تسجيل الحضور",go:openStatus(H,o)});
        }else if(recent.length<5){
          recent.push({name:lessonTitle(o.lesson),when:dayLabel(H,key)+" · "+h12(toMin(o.time)),
            result:H.autoDone?.(o)?"اتحسبت لوحدها":raw==="completed"?"حضر":raw==="free"?"مجانية":"غاب"});
        }
      });
    }
    return Object.assign(roll,{needList:needs,needCount:String(needs.length),noNeeds:!needs.length,recent,noRecent:!recent.length,
      openReport:()=>H.go("att-report")});
  };

  // ===== الطلاب وملف الطالب =====
  const act=fn=>e=>{stop(e);fn()};
  // سجل الطلاب الحقيقي (H.students) + حصصهم في الجدول (بالاسم) عشان الحضور والحصة الجاية.
  const nrm=x=>String(x||"").normalize("NFKC").replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15)).replace(/[ً-ٰٟـ]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/^[\s\-–—•*·.]+/,"").replace(/\s+/g," ").trim().toLowerCase();
  // أسماء طلاب المجموعة اللي جاية من ملفات قديمة ساعات بتبدأ بشرطة «- أكبر»
  const cleanName=x=>String(x||"").replace(/^[\s\-–—•*·.]+/,"").trim();
  const fullName=s=>[s.first_name,s.last_name].map(x=>String(x||"").trim()).filter(Boolean).join(" ")||String(s.username||"").trim()||"بدون اسم";
  const initialOf=n=>(String(n||"").replace(/^مجموعة\s*«?/,"").trim()[0]||"؟");
  const studentsCount=n=>n===1?"طالب واحد":n===2?"طالبين":n>=3&&n<=10?n+" طلاب":n+" طالب";
  const groupsCount=n=>n===1?"مجموعة واحدة":n===2?"مجموعتين":n>=3&&n<=10?n+" مجموعات":n+" مجموعة";
  const known=v=>{v=String(v||"").trim();return v&&v!=="غير محدد"?v:""};
  const PAUSED=new Set(["متوقف مؤقتًا","سابق"]);
  const RAW_NAME={automatic:"اتحسبت لوحدها",completed:"حضر",cancelled_counted:"غاب",cancelled_unpaid:"غاب بعذر",free:"مجانية"};
  const AVS=12;
  const avatarFor=id=>{try{const v=localStorage.getItem("mawaeidi.v2.avatar."+id);if(/^avatar-(\d|1[0-2])$/.test(v||""))return v}catch{}
    let h=0;for(const ch of String(id))h=(h*31+ch.charCodeAt(0))>>>0;return "avatar-"+(h%AVS+1)};
  const zoneNow=zone=>{try{const parts=new Intl.DateTimeFormat("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
    const g=t=>Number((parts.find(x=>x.type===t)||{}).value||0);return h12(g("hour")%24*60+g("minute"))}catch{return ""}};
  function nextLabel(H,o){const t=H.today();const d=o.date===t?"النهارده":o.date===H.addDays(t,1)?"بكرة":fmtDay(o.date,{weekday:"long"});return d+" "+h12(toMin(o.time))}

  // إحصائيات كل حصة: الشهر الحالي (الحضور) والأسبوعين الجايين (الحصة الجاية)
  let statsCache=null;
  function lessonStats(H){
    const all=H.lessons(),stamp=Math.floor(Date.now()/5000);
    if(statsCache&&statsCache.all===all&&statsCache.stamp===stamp)return statsCache.map;
    const map=new Map(),get=id=>{if(!map.has(id))map.set(id,{held:0,counted:0,absent:0,hist:[],next:null});return map.get(id)};
    const today=H.today();
    for(let key=today.slice(0,8)+"01";key<=today;key=H.addDays(key,1)){
      U.attendanceHistory(H,key).forEach(o=>{
        if(o.lesson.type!=="teach"||!H.ended(o))return;
        const st=H.autoDone?.(o)?"automatic":H.rawStatus(o),mark=U.attendance(H,o),m=get(o.lesson.id);
        if(U.countedOutcome(mark)){
          m.counted++;
          if(mark==="present")m.held++;
          if(mark==="absent")m.absent++;
        }else if(st!=="free"&&st!=="automatic")return;
        if(RAW_NAME[st])m.hist.push({date:o.date,time:o.time,st});
      });
    }
    for(let ahead=0;ahead<14;ahead++){
      const key=H.addDays(today,ahead);
      H.occurrences(key).forEach(o=>{
        if(o.lesson.type!=="teach"||H.inactive(o)||H.ended(o))return;
        const m=get(o.lesson.id);if(!m.next)m.next=o;
      });
    }
    statsCache={all,stamp,map};
    return map;
  }
  function linkLessons(H,students,resolve){
    const out=new Map(students.map(s=>[s.id,[]]));
    for(const L of H.lessons()){
      if(L.type!=="teach")continue;
      // الحصة المربوطة بأرقام الطلاب: الأرقام هي الأساس
      if(Array.isArray(L.studentIds)&&L.studentIds.length){
        L.studentIds.forEach(id=>{const list=out.get(id);if(list&&!list.includes(L))list.push(L)});
        continue;
      }
      if(L.studentType!=="group"){
        const student=resolve({name:L.name,student_id:L.student_id});
        if(student)out.get(student.id).push(L);
        continue;
      }
      const members=new Set((L.groupStudents||[]).map(name=>resolve({name:cleanName(name)},L)?.id));
      const group=nrm(L.name),gk=groupKey(L.name);
      students.forEach(s=>{
        if(members.has(s.id)||(group&&nrm(s.study_group)===group)||sameGroup(gk,groupKey(s.study_group)))out.get(s.id).push(L);
      });
    }
    return out;
  }
  // «مجموعة تقي» في بيانات الطالب و«درس "تقي"» في الجدول هما نفس المجموعة:
  // بنشيل كلمات زي مجموعة/درس والعلامات، ونقارن الحروف الأساسية، ويكفي إن كلمات واحد منهم كلها موجودة في التاني
  const GROUP_WORDS=/(^|\s)(مجموعه|مجموعة|مجموعات|درس|دروس|حصه|حصة|حصص|كورس|جروب|group)(?=\s|$)/gi;
  function groupKey(name){
    const t=String(name||"").replace(/["«»“”'()\-–—]/g," ").replace(GROUP_WORDS," ");
    return skel(t).split(" ").filter(w=>w.length>1);
  }
  function sameGroup(a,b){
    if(!a.length||!b.length)return false;
    const [small,big]=a.length<=b.length?[a,b]:[b,a],set=new Set(big);
    return small.every(w=>set.has(w));
  }
  function sumStats(stats,list){
    const r={held:0,counted:0,absent:0,hist:[],next:null};
    list.forEach(L=>{const m=stats.get(L.id);if(!m)return;r.held+=m.held;r.counted+=m.counted;r.absent+=m.absent;r.hist=r.hist.concat(m.hist);
      if(m.next&&(!r.next||(m.next.date+m.next.time)<(r.next.date+r.next.time)))r.next=m.next});
    r.hist.sort((a,b)=>(a.date+a.time)<(b.date+b.time)?-1:1);
    r.pct=r.counted?Math.round(r.held*100/r.counted):null;
    return r;
  }
  const pctColor=p=>p==null?"var(--muted)":p>=90?"var(--brand)":p>=80?"var(--learn)":"var(--bad)";
  // The monthly ledger is fetched once per mounted view and month. A late
  // response (including an earlier request for the same month) cannot win.
  function groupMonth(c,H,ym){
    if(c.__attFor!==ym){
      c.__attFor=ym;
      const request=c.__attendanceRequest={};
      const finish=(rows,failed)=>{
        if(c.__attendanceRequest===request)c.setState({v2att:rows,v2attYm:ym,v2attFailed:failed});
      };
      Promise.resolve().then(()=>H.attendanceMonth(ym)).then(rows=>finish(rows,false),()=>finish([],true));
    }
    const ready=c.state.v2attYm===ym;
    return {rows:ready?c.state.v2att||[]:[],failed:ready&&!!c.state.v2attFailed,loading:!ready,
      retry:()=>{c.__attFor=null;c.setState({v2attYm:null,v2attFailed:false})}};
  }
  // هيكل الاسم بالحروف الساكنة بس، عشان «رسول» و«Rasul» و«أكبر» و«Akbar» يتطابقوا
  const SK_AR={"ب":"b","ت":"t","ط":"t","ث":"t","ج":"j","ح":"h","ه":"h","خ":"k","د":"d","ض":"d","ذ":"z","ز":"z","ظ":"z","ر":"r","س":"s","ص":"s","ش":"x","غ":"g","ف":"f","ق":"k","ك":"k","ل":"l","م":"m","ن":"n","پ":"b","چ":"x","گ":"j","ڤ":"f"};
  function skel(x){
    let t=String(x||"").normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u065f\u0670ـ]/g,"").toLowerCase();
    t=t.replace(/ة(?=\s|$)/g,"").replace(/(^|\s)ال/g,"$1");
    t=t.replace(/kh/g,"k").replace(/sh|ch/g,"x").replace(/gh/g,"g").replace(/th/g,"t").replace(/dh/g,"z").replace(/ph/g,"f").replace(/x(?![a-z])/g,"x");
    let out="";
    for(const ch of t){
      let c=SK_AR[ch];
      if(c===undefined){if("bdfhjklmnrstxz".includes(ch))c=ch;else if(ch==="p")c="b";else if(ch==="v")c="f";else if(ch==="q"||ch==="c")c="k";else if(ch==="g")c="j";else if(/\s/.test(ch))c=" ";else c=""}
      if(c&&c!==" "&&out.slice(-1)===c)continue;
      out+=c;
    }
    return out.replace(/\s+/g," ").trim();
  }
  // Roster IDs can be local to a lesson. Only fall back to a unique name,
  // and never assign an ambiguous historical mark to both profiles.
  function studentResolver(students){
    const ids=new Map(students.map(s=>[s.id,s])),names=new Map();
    for(const s of students)for(const key of new Set([nrm(fullName(s)),nrm(s.first_name)])){
      if(!key)continue;
      if(!names.has(key))names.set(key,[]);
      names.get(key).push(s);
    }
    return (x,g)=>{
      if(x.student_id)return ids.get(x.student_id);
      const key=nrm(x.name),exact=ids.get(x.id);
      if(exact&&(key===nrm(fullName(exact))||key===nrm(exact.first_name)))return exact;
      const matches=names.get(key)||[];
      if(matches.length===1)return matches[0];
      const scoped=g?matches.filter(s=>nrm(s.study_group)===nrm(g.name)):[];
      if(scoped.length===1)return scoped[0];
      if(matches.length)return null;
      // آخر محاولة: نفس الاسم بحروف تانية (عربي/إنجليزي)، بشرط يكون طالب واحد بس
      const k=skel(String(x.name||"").replace(/^\s*(درس|حصة|حصص|كورس|مجموعة)\s+/,"")),kf=k.split(" ")[0];
      if(kf.length<3)return null;
      const loose=students.filter(s=>{const a=skel(fullName(s)),f=skel(s.first_name);return a===k||(k===kf&&(f===kf||a.split(" ")[0]===kf))});
      return loose.length===1?loose[0]:null;
    };
  }
  window.V2U.studentResolver=studentResolver;
  window.V2U.skel=skel;
  window.V2U.sameGroup=(a,b)=>sameGroup(groupKey(a),groupKey(b));
  window.V2U.groupMonth=groupMonth;
  window.V2U.studentEntries=(H,c)=>studentEntries(H,c);
  const linked=L=>Array.isArray(L.studentIds)&&L.studentIds.length>0;
  window.V2U.linked=linked;
  const bareGroup=n=>String(n||"").replace(/["«»“”]/g,"").replace(/^\s*مجموعة\s+/,"").trim();
  function studentEntries(H,c){
    const month=groupMonth(c,H,H.today().slice(0,7));
    const students=H.students(),stats=lessonStats(H),resolve=studentResolver(students),links=linkLessons(H,students,resolve);
    const entries=students.map(s=>{
      const name=fullName(s),lessonsOf=links.get(s.id)||[],agg=sumStats(stats,lessonsOf);
      // خاص أو مركز، وجوّاه فردي أو مجموعة: من الحصص المربوطة بالطالب الأول، وبعدها من بياناته
      const src=lessonsOf.length?(lessonsOf.some(L=>L.lessonSource==="center")?"ctr":"prv"):(known(s.institute)?"ctr":"prv");
      const kind=lessonsOf.length?(lessonsOf.every(L=>L.studentType==="group")?"grp":"ind"):(s.study_type==="مجموعة"?"grp":"ind");
      const k=kind;
      const centerName=known(s.institute)||(lessonsOf.find(L=>L.centerName)||{}).centerName||"";
      const gName=bareGroup((lessonsOf.find(L=>L.studentType==="group")||{}).name||known(s.study_group));
      const typeText=[src==="ctr"?(centerName||"مركز"):"خاص",kind==="grp"?(gName?/^المجموع/.test(gName)?gName:"مجموعة «"+gName+"»":"مجموعة"):"فردي"].join(" · ");
      const paused=PAUSED.has(s.status);
      const zone=(lessonsOf.find(L=>L.studentTimeZone)||{}).studentTimeZone||"";
      return {id:s.id,student:s,k,src,kind,centerName,gName:kind==="grp"?gName:"",member:kind==="grp"&&lessonsOf.some(L=>L.studentType==="group"&&!linked(L)),name,i:initialOf(name),typeText,country:known(s.country),level:known(s.current_level),paused,status:known(s.status),
        agg,zone,lessons:lessonsOf,created:s.created_at||"",search:nrm([name,s.username,s.country,s.institute,s.study_group,s.current_level,s.course_book].join(" ")),skel:" "+skel(name)};
    });
    const byId=new Map(entries.map(e=>[e.id,e.agg]));
    const groupStats=new Map();
    const marks={present:"completed",absent:"cancelled_counted",excused:"cancelled_unpaid"};
    function addMark(agg,x,r){
      if(!agg)return;
      agg.counted++;
      if(x.status==="present")agg.held++;
      if(x.status==="absent")agg.absent++;
      agg.hist.push({date:r.session_date,time:r.session_time||"",st:marks[x.status]});
      agg.pct=Math.round(agg.held*100/agg.counted);
    }
    for(const g of month.rows){
      const agg=sumStats(stats,[]);
      groupStats.set(g.lessonId,agg);
      for(const r of g.records)for(const x of r.students||[]){
        if(!marks[x.status])continue;
        addMark(agg,x,r);
        addMark(byId.get(resolve(x,g)?.id),x,r);
      }
    }
    entries.forEach(e=>e.agg.hist.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)));
    // صفحة الطلاب = ناس بس. المجموعة بتظهر كصف لوحدها بس لو لسه ما اتربطتش بطلابها
    const groups=H.lessons().filter(L=>L.type==="teach"&&L.studentType==="group"&&!linked(L)).map(L=>{
      const agg=sumStats(stats,[L]),n=(L.groupStudents||[]).length;
      const roll=groupStats.get(L.id);if(roll)Object.assign(agg,{held:roll.held,counted:roll.counted,absent:roll.absent,pct:roll.pct});
      return {id:"lesson:"+L.id,lesson:L,k:"grp",src:L.lessonSource==="center"?"ctr":"prv",kind:"grp",gName:bareGroup(L.name),member:false,group:true,name:lessonTitle(L),i:String(n||initialOf(L.name)),
        typeText:[L.lessonSource==="center"?(L.centerName||"مركز"):"خاص","مجموعة"].join(" · "),count:n,
        country:"",level:"",paused:false,status:"",agg,zone:L.studentTimeZone||"",lessons:[L],created:"",search:nrm([L.name,L.centerName,(L.groupStudents||[]).join(" ")].join(" "))};
    });
    return {entries:entries.concat(groups),students:entries,groups,month};
  }
  function entryLook(H,e){
    const pct=e.agg.pct,next=e.agg.next;
    const names=e.group?(e.lesson.groupStudents||[]).map(cleanName).filter(Boolean):[];
    if(e.group)window.V2U.refreshGroupPhoto?.(H,e.lesson);
    const metaParts=e.group?[e.typeText,names.length?names.slice(0,3).join("، ")+(names.length>3?" +"+(names.length-3):""):""]:[e.typeText,e.country,e.level];
    return {face:window.V2U.face(e.name,e.lesson?.id||e.id,e.student?.photo_url,!!e.group),name:e.name,initial:e.i,meta:metaParts.filter(Boolean).join(" · "),
      kind:(e.group?[e.typeText,e.count?studentsCount(e.count):""]:[e.typeText,e.country]).filter(Boolean).join(" · "),
      level:e.level||"—",time:e.zone?zoneNow(e.zone):"—",
      next:e.paused?(e.status==="سابق"?"خلّص معاك":"واقف مؤقتًا")+((e.lessons||[]).some(L=>H.lessonPaused&&H.lessonPaused(L))?" · حصصه واقفة":""):next?nextLabel(H,next):"مفيش حصة في الجدول",
      today:!!next&&next.date===H.today()&&!e.paused,
      nextColor:next&&next.date===H.today()&&!e.paused?"var(--brand)":e.paused?"var(--bad)":"var(--muted)",
      radius:e.k==="grp"&&e.group?"12px":"50%",
      avatar:e.group?"background:var(--ink);color:var(--on-ink)":e.k==="ctr"?"background:var(--learn-bg);color:var(--learn)":"background:var(--soft);color:var(--brand)",
      pct:pct==null?"—":pct+"%",bar:(pct||0)+"%",pctColor:pctColor(pct),opacity:e.paused?"0.62":"1",
      hasRate:pct!=null,cardMeta:(e.group?[e.typeText,e.count?studentsCount(e.count):""]:[e.typeText.replace(/^خاص · /,""),e.country]).filter(Boolean).join(" · "),
      cardShadow:next&&next.date===H.today()&&!e.paused?"inset 0 3px 0 var(--gold)":"none",
      ...pkgPill(H,e),
      activeOn:String(!e.paused),activeLabel:e.paused?(e.status==="سابق"?"خلّص":"واقف"):"بيدرس",
      activeStyle:e.paused?"border:1px dashed var(--line);background:transparent;color:var(--muted)":"border:0;background:color-mix(in srgb,#159477 10%,var(--card));color:var(--brand)"};
  }
  // الباقة على كارت الطالب: أقرب باقة للخلاص من حصصه
  function pkgPill(H,e){
    const infos=(e.lessons||[]).map(L=>H.pkg?H.pkg(L):null).filter(Boolean).sort((a,b)=>a.left-b.left);
    const i=infos[0];
    if(e.paused)return {hasPkg:false,pkgPill:"",pkgStyle:""};
    if(!i){const m=e.lessons?.length&&window.V2U.monthLine(H,e.lessons);return m?{hasPkg:true,pkgPill:m.text,pkgStyle:"background:var(--line2);color:var(--muted)"}:{hasPkg:false,pkgPill:"",pkgStyle:""}}
    const low=i.finished||i.left<=2;
    return {hasPkg:true,pkgPill:i.finished?"الباقة خلصت · جدّدها":"فاضل "+sessWord(i.left)+" من "+i.size,
      pkgStyle:i.finished?"background:var(--bad-bg);color:var(--bad)":low?"background:color-mix(in srgb,var(--gold2) 40%,var(--card));color:var(--brand)":"background:var(--soft);color:var(--muted)"};
  }
  // «بيدرس / واقف» على الكارت: حالي ⇄ متوقف مؤقتًا (نفس حالة الطالب في ملفه)
  function activeBits(H,c,e,shown,i){
    const st=c.state||{};
    // حصص الطالب الفردية (المجموعة مش بتقف علشان طالب واحد)
    const own=(e.lessons||[]).filter(L=>L.type==="teach"&&L.studentType!=="group");
    const isPaused=L=>!!(H.lessonPaused&&H.lessonPaused(L));
    const fail=r=>c.setState({x_actErr:r&&r.message||"مقدرناش نغيّر الحالة، جرّب تاني"});
    // status للطالب، وبعدها توقيف/رجوع حصصه لو فيه
    const run=(status,ids,on)=>{
      if(c.__actBusy)return;c.__actBusy=true;c.setState({x_askPause:"",x_actErr:""});
      Promise.resolve(H.studentSave(e.id,{status})).catch(()=>null).then(r=>{
        if(!r||!r.ok){fail(r);return}
        if(ids&&ids.length&&H.pauseLessons)return Promise.resolve(H.pauseLessons(ids,on)).then(ok=>{if(!ok)fail({message:"الحالة اتغيّرت، بس الحصص ما اتحفظتش. جرّب تاني."})});
      }).finally(()=>{c.__actBusy=false;c.setState({})});
    };
    return {splitBefore:!!e.paused&&i>0&&!shown[i-1].paused,
      // «واقف»: لو ليه حصص شغالة بنسأل «توقف حصصه كمان؟». «بيدرس»: كل حصصه الواقفة بترجع زي ما كانت
      toggleActive:act(()=>{if(e.group||c.__actBusy)return;
        if(!e.paused&&own.some(L=>!isPaused(L))){c.setState({x_askPause:st.x_askPause===e.id?"":e.id});return}
        if(e.paused)run("حالي",own.filter(isPaused).map(L=>L.id),false);else run("متوقف مؤقتًا",null,false)}),
      askPause:st.x_askPause===e.id&&!e.paused,askStop:e=>stop(e),
      pauseYes:act(()=>run("متوقف مؤقتًا",own.filter(L=>!isPaused(L)).map(L=>L.id),true)),
      pauseNo:act(()=>run("متوقف مؤقتًا",null,false))};
  }
  function openEntry(H,e){return act(()=>{if(e.group)H.go("lesson-form",{l:e.lesson.id});else H.go("student-profile",{id:e.id})})}
  window.V2U.studentEntries=(H,c)=>studentEntries(H,c);
  function listModel(c,H,qKey){
    const st=c.state||{};
    // Reuse the joins for local selection and search. Host notifications clear
    // this component's snapshot, and a new attendance response replaces it.
    const slot=Math.floor(Date.now()/5000),cached=c.__roster;
    if(!c.__v2sub||!cached||cached.slot!==slot||cached.att!==st.v2att||cached.month!==st.v2attYm){
      c.__roster={slot,att:st.v2att,month:st.v2attYm,model:studentEntries(H,c)};
    }
    const {entries,students}=c.__roster.model;
    // خاص/مركز وفردي/مجموعة بقوا جوّا شاشة «فلترة» (زرار واحد)
    const F0=H.studentFilter?H.studentFilter():{};
    const fs=["prv","ctr"].includes(F0.src)?F0.src:"all",fk=["ind","grp"].includes(F0.kind)?F0.kind:"all";
    const top=entries.filter(e=>!e.member);
    const SEG=on=>on?"background:var(--card);color:var(--brand);box-shadow:0 1px 3px color-mix(in srgb,var(--ink) 15%,transparent)":"background:transparent;color:var(--muted)";
    const seg=(list,cur,key,count)=>list.map(([k,l])=>({label:l+" "+count(k),sel:String(cur===k),style:SEG(cur===k),pick:()=>c.setState({[key]:k,sel:0})}));
    const srcs=seg([["all","الكل"],["prv","خاص"],["ctr","مركز"]],fs,"fs",k=>top.filter(e=>(k==="all"||e.src===k)&&(fk==="all"||e.kind===fk)).length);
    const kinds=seg([["all","الكل"],["ind","فردي"],["grp","مجموعات"]],fk,"fk",k=>top.filter(e=>(fs==="all"||e.src===fs)&&(k==="all"||e.kind===k)).length);
    const filters=srcs;
    const q=nrm(st[qKey]||""),sounds=/[0-9]/.test(q)?"":skel(q);
    // الفلتر من شاشة «فلترة الطلاب» (H.studentFilter) بيتطبق على القائمة في الموبايل والكمبيوتر
    const F=H.studentFilter?H.studentFilter():{status:"all",group:"",inst:"",level:"",sort:"",view:"list"};
    const fo=F.sort||st.x_fo;
    const STATUS={cur:["حالي","جديد"],new:["جديد"],pause:["متوقف مؤقتًا"],old:["سابق"]};
    const filtered=!!(STATUS[F.status]||F.group||F.inst||F.level||fs!=="all"||fk!=="all");
    const fit=e=>{if(!filtered)return true;if(e.group)return !STATUS[F.status]&&!F.inst&&!F.level&&(!F.group||nrm(e.lesson.name)===nrm(F.group));
      const s=e.student||{};
      return (!STATUS[F.status]||STATUS[F.status].includes(e.status))&&(!F.group||nrm(s.study_group)===nrm(F.group))
        &&(!F.inst||nrm(s.institute)===nrm(F.inst))&&(!F.level||e.level===F.level)};
    // طلاب المجموعات بيظهروا جوّا مجموعتهم، ويطلعوا لوحدهم بس في البحث
    let shown=entries.filter(e=>(q||!e.member)&&(fs==="all"||e.src===fs)&&(fk==="all"||e.kind===fk)&&(!q||e.search.includes(q)||(sounds.length>=3&&(e.skel||"").includes(" "+sounds)))&&fit(e));
    const day=H.today(),quick=st.rosterScope||"all";
    const scopes=[
      ["all","الكل",()=>true],["today","النهارده",e=>!e.paused&&e.agg.next?.date===day],
      ["free","من غير ميعاد",e=>!e.paused&&!e.agg.next],["paused","واقفين",e=>e.paused]
    ];
    // الزرار اللي عدده صفر مالوش لازمة، إلا لو هو المتختار دلوقتي
    const totals=scopes.map(([key,label,match])=>({key,label,count:String(shown.filter(match).length),
      pressed:String(quick===key),pick:()=>c.setState({rosterScope:key})})).filter(x=>x.key==="all"||x.key===quick||x.count!=="0");
    const scope=scopes.find(([key])=>key===quick);
    if(scope&&quick!=="all")shown=shown.filter(scope[2]);
    const nextKey=e=>e.paused||!e.agg.next?"9":e.agg.next.date+e.agg.next.time;
    // الترتيب الأساسي ثابت ومش بيتغيّر مع المواعيد: كل مجموعة وطلابها جنب بعض، وبعدهم الفردي، وكله أبجدي
    const abc=(a,b)=>a.localeCompare(b,"ar"),named=new Set(shown.filter(e=>!e.group).map(e=>nrm(e.gName||"")));
    // المجموعة اللي كارتها لوحده مالهاش عنوان خاص بيها (كان بيكرر اسمها)؛ كلهم جنب بعض تحت «المجموعات»
    const lone=e=>!!e.group&&!named.has(nrm(e.gName||""));
    const secKey=e=>e.kind==="grp"?lone(e)?"lone":"g:"+nrm(e.gName):"i";
    const rank=e=>e.kind!=="grp"?3:lone(e)?1:e.gName?0:2;
    const sorters={groups:(a,b)=>rank(a)-rank(b)||abc(a.gName||"",b.gName||"")||abc(a.name,b.name)||abc(a.id,b.id),
      next:(a,b)=>nextKey(a)<nextKey(b)?-1:nextKey(a)>nextKey(b)?1:a.name.localeCompare(b.name,"ar"),
      new:(a,b)=>String(b.created).localeCompare(String(a.created)),abc:(a,b)=>a.name.localeCompare(b.name,"ar"),
      att:(a,b)=>(b.agg.pct==null?-1:b.agg.pct)-(a.agg.pct==null?-1:a.agg.pct)};
    shown=shown.slice().sort(sorters[fo]||sorters.groups);
    // اللي مش بيدرسوا دلوقتي دايمًا في الآخر
    shown=shown.filter(e=>!e.paused).concat(shown.filter(e=>e.paused));
    const sortText={new:"مرتبين بالأحدث",abc:"مرتبين أبجديًا",att:"مرتبين بالحضور",next:"مرتبين بالحصة الأقرب"}[fo]||"";
    // عنوان فوق أول طالب في كل مجموعة، وعنوان «فردي» بعدهم (لو مفيش مجموعات مفيش عناوين)
    const heads=new Map(),active=shown.filter(e=>!e.paused),grouped=!sorters[fo]&&active.some(e=>e.kind==="grp");
    if(grouped)active.forEach((e,i)=>{
      const key=secKey(e);if(i&&secKey(active[i-1])===key)return;
      const list=active.filter(x=>secKey(x)===key),people=list.filter(x=>!x.group).length;
      const next=e.kind==="grp"&&e.gName&&key!=="lone"?list.map(x=>x.agg.next).filter(Boolean).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]:null;
      heads.set(e.id,{secTitle:key==="lone"?"المجموعات":e.kind!=="grp"?"فردي":e.gName?/^المجموع/.test(e.gName)?e.gName:"مجموعة «"+e.gName+"»":"مجموعة من غير اسم",
        secMeta:[people?studentsCount(people):"",next?nextLabel(H,next):""].filter(Boolean).join(" · ")});
    });
    const ready=H.studentsReady();
    const none=ready&&!entries.length;
    // تنبيه: طالب فردي غاب أكتر من مرة في آخر 30 يوم
    const flagged=students.filter(e=>!e.paused&&e.agg.absent>=2).sort((a,b)=>b.agg.absent-a.agg.absent)[0];
    const lastAbs=flagged?flagged.agg.hist.filter(h=>h.st==="cancelled_counted").pop():null;
    // فلتر خاص/مركز بيستخبى لو كل الطلاب من نوع واحد (ومش متختار فيه حاجة)، عشان ما يبقاش فيه فلتر بصفر
    const showSrcs=fs!=="all"||(top.some(e=>e.src==="prv")&&top.some(e=>e.src==="ctr"));
    // تحت عنوان المجموعة مفيش داعي اسمها يتكرر على كل كارت
    const section=e=>({...(grouped&&!e.paused&&!e.group?{cardMeta:[e.src==="ctr"?(e.centerName||"مركز"):"",e.country].filter(Boolean).join(" · ")}:{}),
      secHead:heads.has(e.id),...(heads.get(e.id)||{secTitle:"",secMeta:""})});
    return {entries,shown,section,ready,none,flagged,filtered,F,srcs,kinds,showSrcs,totals,
      // سطر واحد: عدد الطلاب، والمجموعات اللي لسه من غير أسماء
      head:(()=>{const grp=top.filter(e=>e.group).length;
        return [students.length?studentsCount(students.length):"",grp?(grp===1?"مجموعة":grp===2?"مجموعتين":grp+" مجموعات")+" من غير أسماء طلاب":""].filter(Boolean)})(),
      filters,countText:[shown.length!==(q?entries:top).length?shown.length+" من "+(q?entries:top).length:"",sortText,filtered?"فيه فلتر":""].filter(Boolean).join(" · "),
      nudge:flagged?{nudgeI:flagged.i,nudgeTitle:flagged.name+" غاب "+(flagged.agg.absent===2?"مرتين":flagged.agg.absent+" مرات")+" آخر 30 يوم",
        nudgeSub:[flagged.typeText,lastAbs?"آخر غياب "+fmtDay(lastAbs.date,{weekday:"long",day:"numeric",month:"long"}):""].filter(Boolean).join(" · ")}:{}};
  }
  function selectionModel(c,H,shown,rows){
    const st=c.state||{},all=shown.filter(e=>!e.group).map(e=>e.id);
    const selected=new Set(st.pickedIds||[]);
    const update=ids=>c.setState({pickedIds:[...ids]});
    const batch=action=>act(()=>H.studentBatch(action,[...selected],()=>c.setState({x_sel:false,pickedIds:[]})));
    rows.forEach((row,i)=>{
      const e=shown[i];
      row.selectable=!e.group;
      // «بيدرس» هو الطبيعي فما بيتكتبش. الزرار بيظهر للواقف بس عشان يرجع، والوقف من ملف الطالب أو «اختيار أكتر من طالب»
      row.canResume=!e.group&&!!e.paused;
      row.checked=selected.has(e.id);
      row.stop=stop;
      row.toggle=event=>{
        if(event.target.checked)selected.add(e.id);else selected.delete(e.id);
        update(selected);
      };
    });
    return {
      xSelCount:String(selected.size),xSelToggle:act(()=>c.setState({x_sel:!st.x_sel,pickedIds:[]})),
      xImport:act(()=>H.studentTool("import")),xExport:act(()=>H.studentBatch("export",all)),
      xSelAll:act(()=>update(all)),xBulkMove:batch("study_group"),xBulkStatus:batch("status"),xBulkExport:batch("export")
    };
  }
  // «راجع الربط»: اسم في حصة بيطابق أكتر من طالب، فتختار هو مين
  // «لمين الحصة دي؟»: حصة مش عارفين هي لأنهي طالب. مقفول في سطر واحد، ويتفتح بدوسة.
  function linkQuestions(H,c,list){
    const st=c.state||{},busy=st.x_linkBusy;
    const run=fn=>act(()=>{if(busy)return;c.setState({x_linkBusy:true});
      Promise.resolve().then(fn).catch(()=>false).then(()=>c.setState({x_linkBusy:false}))});
    const describe=s=>[fullName(s),known(s.study_group),known(s.country)].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join(" · ");
    const Q=r=>r.lesson.studentType==="group"
      ?"في "+lessonTitle(r.lesson)+" فيه «"+r.name+"»: "+(r.kind==="none"?"مش لاقيينه في طلابك.":"مين فيهم؟")
      :"حصة «"+r.lesson.name+"»: "+(r.kind==="none"?"مش مربوطة بأي طالب.":r.kind==="many"?"لأنهي طالب فيهم؟":"هي لحد من دول؟");
    return list.map(r=>({q:Q(r),
      cands:r.candidates.slice(0,4).map(s=>({label:describe(s),pick:run(()=>H.linkPick(r.lessonId,r.name,s.id))})),
      fresh:run(()=>H.linkPick(r.lessonId,r.name,"new")),
      freshLabel:r.kind==="none"?"+ ضيف «"+r.name+"» لطلابي":r.kind==="many"?"+ طالب تالت بنفس الاسم":"+ لا، ده طالب جديد",
      canSkip:r.kind!=="many",skipLabel:r.kind==="none"?"دي مش لطالب":"سيبها",skip:run(()=>H.linkSkip&&H.linkSkip(r.lessonId,r.name))}));
  }
  function linkReviewModel(H,c){
    const list=H.linkReview?H.linkReview():[];
    const st=c.state||{};
    const run=fn=>act(()=>{c.setState({x_linkBusy:true});Promise.resolve().then(fn).catch(()=>false).then(()=>c.setState({x_linkBusy:false}))});
    const ls=H.linkStatus?H.linkStatus():{};
    if(ls.error)return {hasLinkRev:true,linkOpen:true,linkToggle:()=>{},linkArrow:"",linkRevTitle:"مقدرناش نربط حصصك بطلابك",linkRevSub:ls.error,
      linkRev:[{q:"حصصك زي ما هي، مفيش حاجة اتغيّرت فيها.",cands:[],fresh:run(()=>H.linkRetry()),freshLabel:"حاول تاني",canSkip:false,skip:()=>{},skipLabel:""}]};
    const n=list.length,open=!!st.x_linkOpen;
    return {hasLinkRev:n>0,linkOpen:open,linkArrow:open?"إخفاء":"اختار",linkToggle:act(()=>c.setState({x_linkOpen:!open})),
      linkRevTitle:n===1?"حصة مش عارفين هي لأنهي طالب":(n===2?"حصتين":n+" حصص")+" مش عارفين هي لأنهي طالب",
      linkRevSub:"اختار الطالب الصح عشان حضوره يروح لملفه.",
      linkRev:open?linkQuestions(H,c,list.slice(0,6)):[]};
  }
  // أزرار الفلترة والملخص وشكل العرض (قائمة/بطاقات) من الفلتر المحفوظ في الجلسة
  function listExtras(H,m,c){
    // الكروت هي الشكل الأساسي، والقايمة من «أدوات»
    const F=m.F,view=F.view==="rows"?"list":"cards";
    const SEGS=on=>on?"background:var(--card);color:var(--brand);box-shadow:0 1px 3px rgba(0,0,0,.12)":"background:transparent;color:var(--muted)";
    const resetSearch=()=>c.setState({q:"",x_q:"",rosterScope:"all"});
    return {rosterLoading:!m.ready&&!m.shown.length,rosterTabs:m.totals,showRosterTabs:m.ready&&!m.none&&m.totals.length>1,clearQ:resetSearch,xClearQ:resetSearch,xFiltToggle:act(()=>H.go("students-filter")),xFiltOpen:false,openSummary:act(()=>H.go("students-summary")),
      filtLabel:m.filtered?"فلترة ●":"فلترة",filtOn:String(!!m.filtered),
      xViews:[["list","قائمة"],["cards","بطاقات"]].map(([k,l])=>({l,sel:String(view===k),st:SEGS(view===k),pick:act(()=>{H.setStudentFilter({...H.studentFilter(),view:k==="list"?"rows":"cards"});c.setState({})})})),
      xCards:view==="cards",xList:view!=="cards"};
  }
  A.students=(c,d,H)=>{
    if(!H.ready())return null;
    const st=c.state||{};
    const m=listModel(c,H,"q");
    const rows=m.shown.map((e,i)=>Object.assign(entryLook(H,e),{open:openEntry(H,e)},m.section(e),activeBits(H,c,e,m.shown,i)));
    return Object.assign({
      headCount:m.head.join(" · ")||"الطلاب",filters:m.filters,countErr:st.x_actErr||"",showSrcs:m.showSrcs,srcs:m.srcs,kinds:m.kinds,rows,
      xToolsOpen:!!st.x_tools,xTools:()=>c.setState({x_tools:!st.x_tools}),xToolsLabel:st.x_tools?"إخفاء الأدوات":"أدوات",
      noStudents:m.none,noResults:!m.none&&m.ready&&!m.shown.length,hasRows:m.shown.length>0,
      showNudge:!!m.flagged&&st.nudge!==false,countText:st.x_actErr||m.countText,hasCount:!!(st.x_actErr||m.countText),
      ...selectionModel(c,H,m.shown,rows),...listExtras(H,m,c),...linkReviewModel(H,c)
    },m.nudge);
  };
  A["desk-students"]=(c,d,H)=>{
    if(!H.ready())return null;
    const st=c.state||{};
    const m=listModel(c,H,"x_q");
    // A student's position can change after a search, sort or a late sync.
    const sel=Math.max(0,m.shown.findIndex(e=>e.id===st.selectedStudentId));
    const rows=m.shown.map((e,i)=>Object.assign(entryLook(H,e),m.section(e),activeBits(H,c,e,m.shown,i),{selected:String(sel===i)},{rowStyle:sel===i?"background:var(--line2);box-shadow:inset -3px 0 0 var(--ink)":(e.paused?"opacity:.7":""),
      pick:()=>c.setState({selectedStudentId:e.id})}));
    const e=m.shown[sel];
    let selVals={name:"",initial:"",kind:"",level:"",pct:"—",time:"—",next:"",kindLine:"",recent:[],hasRecent:false,noRecent:false,hasTiles:false,hasZone:false,hasRate:false,book:"",hasBook:false,note:"",hasNote:false,open:()=>{},edit:()=>{},radius:"50%",avatar:"",pctColor:"var(--muted)"};
    if(e){
      const look=entryLook(H,e),s=e.student||{};
      // آخر الحصص مكتوبة بالكلام: اليوم وجنبه حصل إيه
      const recent=e.agg.hist.slice(-4).reverse().map(h=>({d:fmtDay(h.date,{weekday:"long",day:"numeric",month:"long"}),t:RAW_NAME[h.st],
        c:h.st==="cancelled_counted"?"var(--bad)":h.st==="completed"?"var(--brand)":h.st==="automatic"?"var(--muted)":"var(--learn)"}));
      const note=e.group?(e.lesson.notes||""):(known(s.educational_notes)||"");
      const book=e.group?(e.lesson.subject||""):known(s.course_book);
      selVals=Object.assign(look,{recent,hasRecent:recent.length>0,noRecent:!recent.length,book,hasBook:!!book,hasZone:!!e.zone,hasTiles:!!e.zone||look.hasRate,
        kindLine:[look.kind,e.level].filter(Boolean).join(" · "),
        note:note?"متابعة: "+note.slice(0,140):"",hasNote:!!note,
        open:openEntry(H,e),edit:act(()=>{if(e.group)H.go("lesson-form",{l:e.lesson.id});else H.studentTool("edit",e.id)})});
    }
    const notFound=!m.none&&m.ready&&!m.shown.length;
    return {headCount:m.head.join(" · ")||"الطلاب",filters:m.filters,showSrcs:m.showSrcs,srcs:m.srcs,kinds:m.kinds,rows,sel:selVals,
      xToolsOpen:!!st.x_tools,xTools:()=>c.setState({x_tools:!st.x_tools}),xToolsLabel:st.x_tools?"إخفاء الأدوات":"أدوات",
      xEmpty:m.none,xNoRes:notFound,xHasList:m.shown.length>0,countText:m.countText,
      newStudent:act(()=>H.studentTool("new")),...selectionModel(c,H,m.shown,rows),...listExtras(H,m,c),...linkReviewModel(H,c)};
  };

  // ملف الطالب
  const FUP_KIND={note:"ملاحظة",contact:"تواصل",reminder:"تذكير"};
  function loadFups(c,H,id){
    if(c.__fupFor===id)return;
    c.__fupFor=id;
    H.followups(id).then(list=>{if(c.__fupFor===id)c.setState({v2fups:list,v2fupErr:""})})
      .catch(()=>{if(c.__fupFor===id)c.setState({v2fups:[],v2fupErr:"مقدرناش نجيب المتابعات دلوقتي"})});
  }
  function msgFor(key,first,next){
    const when=next?" حصتنا الجاية "+next+".":"";
    return {hi:"أهلًا "+first+" 👋 سعيد إنك معانا."+when+" لو محتاج أي حاجة قبلها كلمني.",
      follow:"إزيك يا "+first+"؟ حبيت أطمّن على المراجعة."+" لو في أي سؤال ابعته وأنا أرد عليك قبل الحصة.",
      back:"أهلًا "+first+"، وحشتنا! تحب نرجع للحصص الأسبوع ده؟ قولّي المواعيد اللي تناسبك."}[key];
  }
  // حضور الطالب في كشوف مجموعاته في آخر شهرين: «حصة|يوم|ساعة» ← حالته، أو "" لو اسمه مش في الكشف
  function studentRolls(H,e,month){
    const groups=new Set(e.lessons.filter(L=>L.studentType==="group").map(L=>L.id)),now=H.today().slice(0,7),out={marks:new Map(),months:new Map(),key:[]};
    if(!groups.size)return out;
    const resolve=studentResolver(H.students()),marks={present:"completed",absent:"cancelled_counted",excused:"cancelled_unpaid"};
    for(let k=61;k>=0;k--){
      const ym=H.addDays(H.today(),-k).slice(0,7);if(out.months.has(ym))continue;
      const rows=ym===now?month.loading||month.failed?null:month.rows:H.rollMonth?.(ym)||null;
      out.months.set(ym,rows?"ready":(ym===now?month.failed:H.rollFailed?.(ym))?"failed":"loading");out.key.push(rows);
      for(const g of rows||[])if(groups.has(g.lessonId))for(const r of g.records){
        const mine=(r.students||[]).find(x=>resolve(x,g)?.id===e.id);
        out.marks.set(g.lessonId+"|"+r.session_date+"|"+String(r.session_time||"").slice(0,5),mine?marks[mine.status]||"wait":"");
      }
    }
    return out;
  }
  // كل حصص الطالب اللي عدّت في آخر شهرين، الأحدث الأول. المجموعة بتاخد حضوره هو من الكشف
  function profileHistory(c,H,e,month){
    const all=H.lessons(),stamp=Math.floor(Date.now()/5000),hit=c.__past,rolls=studentRolls(H,e,month);
    if(hit&&hit.all===all&&hit.stamp===stamp&&hit.id===e.id&&hit.rolls.length===rolls.key.length&&hit.rolls.every((x,i)=>x===rolls.key[i]))return hit.list;
    const mine=new Set(e.lessons.map(L=>L.id)),today=H.today(),list=[];
    for(let k=0;k<62;k++){
      const date=H.addDays(today,-k);
      U.attendanceHistory(H,date).filter(o=>mine.has(o.lesson.id)&&H.ended(o)).sort((a,b)=>b.time.localeCompare(a.time)).forEach(o=>{
        const raw=H.rawStatus(o),auto=!!H.autoDone?.(o),group=o.lesson.studentType==="group",mark=group&&!String(raw).startsWith("cancelled_")?rolls.marks.get(o.lesson.id+"|"+o.date+"|"+o.time):undefined;
        const roll=mark&&mark!=="wait"?{st:mark}:null,st=roll?roll.st:raw;
        if(st==="rescheduled")return;
        const open=group?()=>H.go("attendance",{l:o.lesson.id,d:o.date,t:o.time}):U.openStatus(H,o),sub=[h12(toMin(o.time)),e.lessons.length>1?lessonTitle(o.lesson):"",detailsText(o),o.record?.note||""].filter(Boolean).join(" · ");
        // كشف الشهر ده لسه ما وصلش، أو وصل واسمه مش فيه: ما نقولش «اتدرست» وإحنا مش عارفين
        const load=group&&!roll&&!String(raw).startsWith("cancelled_")?rolls.months.get(date.slice(0,7)):"";
        if(load==="loading"||load==="failed"||mark===""){list.push({date,key:"auto",auto:false,label:load==="loading"?"…":load==="failed"?"الكشف ما اتحمّلش":"مش في الكشف",sub,open});return}
        const gone=st==="cancelled_counted"||st==="cancelled_unpaid",wait=st==="default"&&!auto;
        list.push({date,key:gone?"miss":wait||mark==="wait"?"wait":"done",auto:!roll&&auto&&mark!=="wait",label:roll?RAW_NAME[st]:mark==="wait"?"مستنية تسجيل":gone?U.labelFor(H,o):wait?(group&&!H.rollWaiting?.(o)?"من غير كشف":"مستنية تسجيل"):auto?"اتحسبت لوحدها":st==="free"?"اتدرست مجانًا":"اتدرست",
          sub,open});
      });
    }
    list.forEach(x=>{if(x.key==="miss")x.key="bad"});
    c.__past={all,stamp,id:e.id,rolls:rolls.key,list};
    return list;
  }
  function profileModel(c,H){
    const p=H.params()||{},st=c.state||{};
    const list=H.students();
    const s=list.find(x=>x.id===p.id);
    if(!s){
      if(H.studentsReady()&&!c.__gone){c.__gone=true;setTimeout(()=>H.go("students"),0)}
      return {pName:"",hasLevel:false,pTime:"—",pPct:"—",rows:[],lessonRows:[],histRows:[],fups:[],noFups:true,fupsEmpty:""};
    }
    const {students,month}=studentEntries(H,c);
    const e=students.find(x=>x.id===s.id);
    const name=fullName(s),fw=String(s.first_name||name).trim().split(/\s+/),first=fw.slice(0,/^عبد$/.test(fw[0]||"")?2:1).join(" ");
    const av=st.v2av||avatarFor(s.id);
    let customPortrait=!!st.v2av;
    try{customPortrait=customPortrait||!!localStorage.getItem("mawaeidi.v2.avatar."+s.id)}catch{}
    const weekly=e.lessons.reduce((n,L)=>n+(L.schedules||[]).length,0);
    const nextText=e.agg.next?nextLabel(H,e.agg.next):"";
    // اسم المستخدم بيتعمل لوحده من الاسم، فبيظهر بس لو حد كتبه بإيده
    const ltr=v=>{v=String(v||"").trim();return v?"\u2066"+v+"\u2069":""},auto=nrm(s.username).replace(/\s*\d+$/,"")===nrm(name)||nrm(s.username).replace(/\s*\d+$/,"")===nrm(s.first_name);
    const rows=[["واتساب",ltr(s.whatsapp)],["البريد",ltr(s.email)],["تيليجرام",ltr(s.telegram)],["المعهد",known(s.institute)],
      ["المجموعة",known(s.study_group)],["الكتاب",known(s.course_book)],["لغة التواصل",known(s.communication_language)],
      ["تاريخ الانضمام",s.joined_on?fmtDay(String(s.joined_on).slice(0,10),{day:"numeric",month:"long",year:"numeric"}):""],["اسم المستخدم",s.username&&!auto?ltr("@"+s.username):""],["ملاحظات",known(s.educational_notes)]]
      .filter(r=>String(r[1]||"").trim());
    const past=profileHistory(c,H,e,month),limit=st.x_hist?past.length:8;
    const thisMonth=past.filter(x=>x.date.slice(0,7)===H.today().slice(0,7)),count=f=>thisMonth.filter(f).length;
    const held=count(x=>x.key==="done"),missed=count(x=>x.key==="bad"),waiting=count(x=>x.key==="wait"),automatic=count(x=>x.auto);
    const packs=e.lessons.map(L=>({L,i:H.pkg?.(L)})).filter(x=>x.i),packAt=packs.find(x=>!x.i.finished)||packs[0]||null,pack=packAt&&packAt.i;
    const paused=PAUSED.has(s.status),stopped=e.lessons.some(L=>H.lessonPaused?.(L));
    // سعر باقته أو شهره واتدفع ولا لسه. المجموعة حسابها واحد للكل، فمش بيظهر عند طالب منها
    const solo=e.lessons.filter(L=>L.studentType!=="group"),packPay=packAt&&solo.includes(packAt.L)?U.payState(H,packAt.L):null,monthPays=solo.filter(L=>L.billing?.mode==="monthly").map(L=>U.payState(H,L)).filter(Boolean),monthPay=monthPays.find(x=>!x.paid)||monthPays[0]||null;
    loadFups(c,H,s.id);
    const fups=(st.v2fups||[]).filter(f=>!f.done_at).slice(0,6).map(f=>({kind:FUP_KIND[f.kind]||"متابعة",body:f.body||"",
      when:f.due_on?fmtDay(String(f.due_on).slice(0,10),{day:"numeric",month:"long"}):(f.created_at?fmtDay(String(f.created_at).slice(0,10),{day:"numeric",month:"long"}):"")}));
    const wa=String(s.whatsapp||"").replace(/[^\d]/g,"");
    const msgKey=st.x_msg||"hi",msg=msgFor(msgKey,first,nextText);
    const toast=t=>{c.setState({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>c.setState({x_toast:""}),2400)};
    return {
      face:window.V2U.face(name,s.id,s.photo_url),customPortrait,usePortrait:!customPortrait,
      backStudents:()=>H.go("students"),addSlot:()=>H.go("add",{studentId:s.id}),slotLabel:e.lessons.length?"ضيف ميعاد":"حدّد أول ميعاد",
      pWho:[e.lessons.length?e.typeText:"",known(s.country)].filter(Boolean).join(" · "),hasWho:!!(e.lessons.length||known(s.country)),
      stateText:paused?(s.status==="سابق"?"خلّص":"واقف"):"بيدرس",stateClass:paused?"pf-tag bad":"pf-tag",
      nextText:nextText||(e.lessons.length&&(paused||stopped)?"الحصص واقفة":e.lessons.length?"مفيش قريب":"مفيش ميعاد"),
      nextSub:e.agg.next?[lessonTitle(e.agg.next.lesson)!==name&&e.lessons.length>1?lessonTitle(e.agg.next.lesson):"",detailsText(e.agg.next),hmLong(e.agg.next.duration||e.agg.next.lesson.duration||60)].filter(Boolean).join(" · "):e.lessons.length?"في الأسبوعين الجايين":"ضيف ميعاد ويظهر هنا",
      hasPack:!!pack,packText:pack?pack.finished?"خلصت ("+pack.size+" من "+pack.size+")":"فاضل "+pack.left+" من "+pack.size:"",packPct:pack?Math.min(100,Math.round(pack.used*100/pack.size))+"%":"0%",
      packSub:pack?pack.finished?st.packErr||(packAt.L.studentType==="group"?"باقة "+lessonTitle(packAt.L):"كل حصص الباقة اتحسبت"):pack.end?"آخر حصة "+fmtDay(pack.end,{weekday:"long",day:"numeric",month:"long"}):"":"",
      packTrack:pack&&pack.finished?"background:var(--bad)":"",packEnd:!!pack&&pack.finished,
      packRenewLabel:!pack?"":st.packBusy?"بيتحفظ…":(H.lessonPaused?.(packAt.L)?"جدّد واستأنف (":packAt.L.studentType==="group"?"جدّد باقة المجموعة (":"جدّد (")+countAr(pack.size)+")",
      packRenew:()=>{if((c.state||{}).packBusy)return;c.setState({packBusy:true,packErr:""});
        Promise.resolve(H.packageAction(packAt.L.id,"renew",pack.size)).catch(()=>false).then(ok=>c.setState({packBusy:false,packErr:ok?"":"ما اتجددتش. راجع تعارض المواعيد والاتصال، وجرّب تاني."}))},
      hasPackPay:!!packPay,packPay:packPay?.text||"",packPayOn:String(!!packPay?.paid),hasMonthPay:!!monthPay,monthPay:monthPay?.text||"",monthPayOn:String(!!monthPay?.paid),openMoney:()=>H.go("money"),
      monthText:held||missed?[countAr(held)+" اتدرست",missed?missed+" ما اتدرستش":""].filter(Boolean).join(" · "):month.loading?"جاري التحميل…":"لسه مفيش حصص",
      monthSub:[waiting?U.waitAr(waiting):"",automatic?automatic+" منهم اتحسبوا لوحدهم":"",e.agg.pct!=null?"حضوره "+e.agg.pct+"%":""].filter(Boolean).join(" · "),
      hasZone:!!e.zone,zoneText:e.zone?(H.zones?.().find(z=>z.v===e.zone)||{}).l||known(s.country):"",
      weekText:weekly?weekly===1?"مرة في الأسبوع":weekly===2?"مرتين في الأسبوع":weekly+" مرات في الأسبوع":"",noLessons:!e.lessons.length,
      lessonRows:e.lessons.map(L=>({title:L.studentType==="group"?lessonTitle(L):L.subject||(e.lessons.length>1?lessonTitle(L):"حصة فردية"),
        meta:[ownDurations(L)?"":hmLong(L.duration||60),L.lessonSource==="center"?(L.centerName||"مركز"):"",/^https?:/i.test(L.platform||"")?"برابط":L.platform||"",H.lessonPaused?.(L)?"واقفة مؤقتًا":""].filter(Boolean).join(" · "),
        slots:(L.schedules||[]).map(x=>({t:x.day+" "+h12(toMin(x.time))+(ownDurations(L)?" · "+hmLong(x.duration||L.duration||60):"")+(x.subject&&x.subject!==L.subject?" · "+x.subject:"")})).concat(L.singleSession?[{t:fmtDay(L.singleSession.date,{weekday:"long",day:"numeric",month:"long"})+" "+h12(toMin(L.singleSession.time))}]:[]),
        open:()=>H.go("lesson-form",{l:L.id})})),
      histRows:past.slice(0,limit).map(x=>({day:fmtDay(x.date,{weekday:"long",day:"numeric",month:"long"}),sub:x.sub,st:x.label,cls:"pf-state "+(x.auto?"auto":x.key),open:x.open})),
      histNote:past.length?"آخر شهرين":"",noHist:!past.length,histEmpty:month.failed?"مقدرناش نحمّل كشف المجموعة. اتأكد من النت.":month.loading?"جاري تحميل الكشف…":"لسه مفيش حصص فاتت. أول ما حصة تخلص هتظهر هنا.",
      moreHist:past.length>limit,moreText:"عرض الباقي ("+(past.length-limit)+")",showHist:()=>c.setState({x_hist:true}),
      openReport:()=>H.go("att-report"),noRows:!rows.length,
      pName:name,pPlace:[known(s.country),known(s.institute)].filter(Boolean).join(" · "),hasPlace:!!(known(s.country)||known(s.institute)),
      pLevel:known(s.current_level),hasLevel:!!known(s.current_level),pStatus:known(s.status),hasStatus:!!known(s.status),
      pTime:e.zone?zoneNow(e.zone):"—",pPct:month.failed?"تعذّر التحميل":e.agg.pct==null?"—":e.agg.pct+"%",
      pWeekly:String(weekly),pWeeklyLabel:weekly===1?"حصة أسبوعيًا":weekly===2?"حصتين أسبوعيًا":"حصص أسبوعيًا",
      av,picking:!!st.p,togglePick:()=>c.setState({p:!st.p}),
      avs:Array.from({length:AVS},(_,i)=>{const id="avatar-"+(i+1);return {id,sel:String(av===id),
        pick:()=>{try{localStorage.setItem("mawaeidi.v2.avatar."+s.id,id);localStorage.removeItem("mawaeidi.v2.photo."+s.id)}catch{}c.setState({v2av:id,p:false})},
        st:av===id?"border:2px solid var(--fab);background:var(--learn-bg)":"border:1px solid var(--line);background:var(--paper)"}}),
      uploadPhoto:act(()=>H.studentTool("edit",s.id)),
      editStudent:act(()=>H.studentTool("edit",s.id)),
      rows:rows.map(([k,v])=>({k,v:String(v)})),
      xMsgText:msg,
      xMsgCopy:()=>{try{navigator.clipboard.writeText(msg)}catch{}toast("✓ اتنسخت الرسالة")},
      hasWa:!!wa,noWa:!wa,hasMail:!!s.email,waHref:wa?"https://wa.me/"+wa+"?text="+encodeURIComponent(msg):"#",
      waClick:ev=>{if(!wa){if(ev&&ev.preventDefault)ev.preventDefault();toast("مفيش رقم واتساب متسجل للطالب")}},
      mailHref:s.email?"mailto:"+String(s.email).trim():"#",
      mailClick:ev=>{if(!s.email){if(ev&&ev.preventDefault)ev.preventDefault();toast("مفيش إيميل متسجل للطالب")}},
      fups,noFups:!fups.length,fupsEmpty:st.v2fupErr||(st.v2fups?"مفيش متابعات مفتوحة":"بنحمّل المتابعات…"),
      fKind:st.v2fk||"note",fKindSet:ev=>c.setState({v2fk:ev.target.value}),
      fBody:st.v2fb||"",fBodySet:ev=>c.setState({v2fb:ev.target.value}),
      fDue:st.v2fd||"",fDueSet:ev=>c.setState({v2fd:ev.target.value}),
      xFupSave:()=>{
        if(c.__fupBusy)return;
        if(!String(st.v2fb||"").trim()){toast("اكتب تفاصيل المتابعة الأول");return}
        c.__fupBusy=true;
        H.followupAdd(s.id,st.v2fk||"note",st.v2fb,st.v2fd).then(()=>{c.__fupFor=null;c.setState({x_fu:false,v2fb:"",v2fd:"",v2fups:null});toast("✓ اتحفظت المتابعة")})
          .catch(()=>toast("مقدرناش نحفظ المتابعة، جرّب تاني"))
          .finally(()=>{c.__fupBusy=false});
      }
    };
  }
  A["student-profile"]=(c,d,H)=>H.ready()?profileModel(c,H):null;
  A["desk-profile"]=A["student-profile"];

  // ===== إضافة حصة (موبايل + كمبيوتر) =====
  const FULL_DAYS=["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];
  const SHORT_DAYS=["أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"];
  const ON="background:var(--ink);color:var(--on-ink);border:1px solid var(--ink)",OFF="background:var(--card);color:var(--text);border:1px solid var(--line)";
  const durWord=d=>d===60?"ساعة":d===90?"ساعة ونصف":d===30?"نص ساعة":d+" دقيقة";
  const hhmm=m=>pad(Math.floor(m/60)%24)+":"+pad(m%60);
  const isUrl=v=>/^https?:\/\//i.test(String(v||"").trim());
  function nextDateFor(H,dayName){const t=H.today();for(let k=0;k<7;k++){const d=H.addDays(t,k);if(H.dayName(d)===dayName)return d}return t}
  const SEG_ON="background:var(--card);color:var(--brand);box-shadow:0 1px 3px color-mix(in srgb,var(--ink) 15%,transparent)",SEG_OFF="background:transparent;color:var(--muted)";
  // ===== التنبيهات والصوت: نفس القسم في الإضافة والتعديل وإعدادات التنبيهات =====
  const leadWords=m=>{
    if(m===0)return "وقت الحصة";if(m===30)return "نص ساعة";if(m===15)return "ربع ساعة";if(m===1440)return "يوم";
    const h=Math.floor(m/60),r=m%60,mins=r===30&&h?"نص":r===15&&h?"ربع":r?r+(r>=3&&r<=10?" دقايق":" دقيقة"):"";
    return [h===1?"ساعة":h===2?"ساعتين":h?h+(h<=10?" ساعات":" ساعة"):"",mins].filter(Boolean).join(" و");
  };
  const byLead=m=>{const w=leadWords(m);return "قبلها "+(/^\d/.test(w)?"بـ":"ب")+w};
  const leadPhrase=m=>m===0?"في ميعادها":byLead(m);
  const leadsText=list=>{const L=(list||[]).slice().sort((a,b)=>b-a),before=L.filter(m=>m>0);
    return [before.length?[byLead(before[0]),...before.slice(1).map(leadWords)].join(" و"):"",L.includes(0)?"في ميعادها":""].filter(Boolean).join("، و")};
  const RM_QUICK=[1440,60,30,15,10,5,0];
  // v={mode,leads,sound}؛ mode=null يعني إعدادات الجهاز نفسها (من غير «زي إعداداتي»)
  function remindUI(c,H,v,put){
    const st=c.state||{},ui=st.rmx||{},al=H.alarm,max=H.maxLeads?H.maxLeads():5;
    const setUI=o=>c.setState({rmx:Object.assign({},(c.state||{}).rmx,o)});
    const base=v.mode===null,custom=base||v.mode==="custom",leads=(v.leads||[]).slice().sort((a,b)=>b-a);
    const err=t=>setUI({err:t});
    const toggle=m=>{
      const has=leads.includes(m);
      if(has&&leads.length===1)return err(base?"لازم يفضل تنبيه واحد على الأقل.":"لازم تنبيه واحد على الأقل. لو مش عايز تنبيه اختار «من غير تنبيه».");
      if(!has&&leads.length>=max)return err("5 تنبيهات بالكتير للحصة. شيل واحد الأول.");
      setUI({err:""});put({leads:has?leads.filter(x=>x!==m):leads.concat(m).sort((a,b)=>b-a)});
    };
    const unit=ui.unit||"m",n=ui.n==null?"":String(ui.n);
    const add=()=>{
      const x=Number(n)*(unit==="h"?60:1);
      if(!n.trim()||!Number.isInteger(x)||x<0||x>1440)return err(unit==="h"?"اكتب عدد ساعات من 1 لـ 24.":"اكتب عدد دقايق من 0 لـ 1440 (يوم كامل).");
      if(leads.includes(x))return err("التنبيه ده موجود فعلًا.");
      if(leads.length>=max)return err("5 تنبيهات بالكتير للحصة. شيل واحد الأول.");
      setUI({adding:false,n:"",err:""});put({leads:leads.concat(x).sort((a,b)=>b-a)});
    };
    const mainName=al?al.nameOf(al.main()):"",cur=v.sound||"";
    const hear=(id,row)=>{if(!al)return;if(ui.playing===row){al.stop();setUI({playing:""});return}
      setUI({playing:row});clearTimeout(c.__rmT);c.__rmT=setTimeout(()=>{try{setUI({playing:""})}catch{}},5000);
      Promise.resolve(al.play(id)).then(ok=>{if(!ok)setUI({playing:"",err:"المتصفح منع الصوت. دوس تاني."})})};
    const toneRow=(id,name,row)=>({name,on:String(cur===id),st:cur===id?"border-color:var(--ink);background:var(--line2)":"border-color:var(--line);background:var(--card)",
      dot:cur===id?"border:5px solid var(--ink)":"border:2px solid var(--line)",
      pick:()=>{put({sound:id});hear(id||(al&&al.main()),row)},play:()=>hear(id||(al&&al.main()),row),playLabel:(ui.playing===row?"إيقاف ":"اسمع ")+name,playing:ui.playing===row,still:ui.playing!==row});
    return {
      rmModes:base?[]:[["default","زي إعداداتي"],["custom","أحددها أنا"],["off","من غير تنبيه"]].map(([k,l])=>({l,on:String(v.mode===k),st:v.mode===k?SEG_ON:SEG_OFF,
        pick:()=>{setUI({err:"",adding:false});put(k==="custom"&&!leads.length?{mode:k,leads:(H.defaultLeads?H.defaultLeads():[15]).slice()}:{mode:k})}})),
      rmDefault:v.mode==="default",rmDefText:"هنفكّرك "+leadsText(H.defaultLeads?H.defaultLeads():[])+". دي إعدادات التنبيهات على الجهاز ده.",
      rmCustom:custom,rmHasSound:v.mode!=="off"&&!!al,
      rmChips:[...new Set(RM_QUICK.concat(leads))].sort((a,b)=>b-a).map(m=>{const on=leads.includes(m);return {l:(on?"✓ ":"")+leadPhrase(m),on:String(on),st:on?ON:OFF,pick:()=>toggle(m)}}),
      rmCount:leads.length===1?"تنبيه واحد":leads.length===2?"تنبيهين":leads.length+" تنبيهات",
      rmAdding:!!ui.adding,rmClosed:!ui.adding,rmOpen:()=>{setUI({adding:true,err:""});setTimeout(()=>{if(typeof document!=="undefined")document.getElementById("rmN")?.focus()},60)},
      rmN:n,rmNSet:e=>setUI({n:e.target.value,err:""}),rmNKey:e=>{if(e.key==="Enter"){e.preventDefault();add()}},
      rmUnits:[["m","دقيقة"],["h","ساعة"]].map(([k,l])=>({l,on:String(unit===k),st:unit===k?SEG_ON:SEG_OFF,pick:()=>setUI({unit:k,err:""})})),rmAdd:add,
      rmHasErr:!!ui.err,rmErr:ui.err||"",
      rmSoundTitle:base?"صوت المنبه الأساسي":"صوت المنبه للحصة دي",
      rmSoundName:cur&&al?al.nameOf(cur):base?mainName:"الأساسي ("+mainName+")",
      rmSoundsOpen:!!ui.sounds,rmSoundsStr:String(!!ui.sounds),rmSoundsFlip:()=>{if(al)al.stop();setUI({sounds:!ui.sounds,playing:""})},rmSoundsWord:ui.sounds?"قفل":"تغيير",
      rmTones:!al?[]:(base?[]:[toneRow("","الصوت الأساسي ("+mainName+")","main")]).concat(al.tones.map(t=>toneRow(t.id,t.name,t.id))),
      rmSoundNote:"بيرن بالصوت ده وانت فاتح مواعيدي. لو الموقع مقفول، الإشعار بيوصل بصوت الجهاز نفسه."
    };
  }
  window.V2U.remindUI=remindUI;
  // ===== مادة (وشيخ) لكل يوم =====
  const joinUnique=list=>[...new Set(list.map(x=>String(x||"").trim()).filter(Boolean))].join("، ");
  // اللي كتبته قبل كده من مواد أو مشايخ، الأكتر استخدامًا الأول
  function usedDetails(H,key,type){
    const n={};H.lessons().forEach(L=>{if(type&&L.type!==type)return;
      const own=(L.schedules||[]).map(x=>x[key]).filter(Boolean);(own.length?own:[L[key]]).forEach(v=>{v=String(v||"").trim();if(v&&v.length<=60)n[v]=(n[v]||0)+1})});
    return Object.keys(n).sort((a,b)=>n[b]-n[a]).slice(0,6);
  }
  // الاقتراحات بتكتب في الخانة اللي واقف فيها
  const detailChips=(H,type,focus,value,put)=>usedDetails(H,focus,type).filter(x=>x!==value).map(x=>({l:x,pick:()=>put(x)}));
  // صورة الطالب: "" = أول حرف، avatar-N = صورة جاهزة، data:image = صورة مرفوعة
  const picSrc=v=>/^avatar-(\d|1[0-2])$/.test(v||"")?"assets/"+v+".webp":/^data:image\//.test(v||"")?v:"";
  function shrinkPhoto(file,size=160){
    return new Promise((ok,no)=>{
      if(!file||!/^image\//.test(file.type))return no(new Error("type"));
      const url=URL.createObjectURL(file),img=new Image();
      img.onload=()=>{const cv=document.createElement("canvas");cv.width=cv.height=size;const g=cv.getContext("2d");
        const k=Math.max(size/img.width,size/img.height),w=img.width*k,h=img.height*k;g.drawImage(img,(size-w)/2,(size-h)/2,w,h);
        URL.revokeObjectURL(url);ok(cv.toDataURL("image/webp",.82))};
      img.onerror=()=>{URL.revokeObjectURL(url);no(new Error("load"))};img.src=url;
    });
  }
  // صورة المجموعة: لحد 3 طلاب جنب بعض في دايرة واحدة
  function groupPhoto(members){
    const list=members.filter(m=>m.name.trim()).slice(0,3);if(!list.length)return Promise.resolve("");
    const S=160,cs=getComputedStyle(document.documentElement),ink=cs.getPropertyValue("--ink").trim()||"#334155",card=cs.getPropertyValue("--card").trim()||"#fff";
    const spots=list.length===1?[[80,80,70]]:list.length===2?[[56,80,46],[104,80,46]]:[[80,52,40],[50,106,40],[110,106,40]];
    const cv=document.createElement("canvas");cv.width=cv.height=S;const g=cv.getContext("2d");
    const draw=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src});
    // صورة الملف جاية من السيرفر: لازم تتحمّل كملف، وإلا المتصفح بيمنع حفظ الرسمة
    const load=async src=>{
      if(!src)return null;
      if(!/^https?:/.test(src))return draw(src);
      const res=await fetch(src,{credentials:"omit",cache:"no-store"});if(!res.ok)throw new Error("photo");
      const url=URL.createObjectURL(await res.blob());try{return await draw(url)}finally{URL.revokeObjectURL(url)}
    };
    return Promise.all(list.map(m=>load(m.src||picSrc(m.pic)))).then(imgs=>{
      list.forEach((m,i)=>{const [x,y,r]=spots[i];
        g.save();g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=card;g.fill();g.lineWidth=4;g.strokeStyle=card;g.stroke();g.clip();
        g.fillStyle=ink+"22";g.fillRect(x-r,y-r,r*2,r*2);
        const im=imgs[i];
        if(im&&/^avatar/.test(m.pic||"")){const t=document.createElement("canvas");t.width=t.height=r*2;const tg=t.getContext("2d");
          tg.drawImage(im,r*.2,r*.2,r*1.6,r*1.6);tg.globalCompositeOperation="source-in";tg.fillStyle=ink;tg.fillRect(0,0,r*2,r*2);g.drawImage(t,x-r,y-r)}
        else if(im){g.drawImage(im,x-r,y-r,r*2,r*2)}
        else{g.fillStyle=ink;g.font="700 "+Math.round(r*.9)+"px 'IBM Plex Sans Arabic',sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(Array.from(m.name.trim())[0]||"؟",x,y+2)}
        g.restore();});
      return cv.toDataURL("image/webp",.85);
    });
  }
  const savePic=(id,pic)=>{try{if(/^avatar-/.test(pic))localStorage.setItem("mawaeidi.v2.avatar."+id,pic);else if(/^data:image\//.test(pic))localStorage.setItem("mawaeidi.v2.photo."+id,pic)}catch{}};
  const {studentFace,pickedPhoto}=window.V2U;
  const memberOf=s=>{const f=studentFace(s);return {name:s.first_name||fullName(s),pic:f.av,src:f.src}};
  // صورة المجموعة بتتبع ملفات طلابها: لو صورة حد فيهم اتغيّرت بتترسم من جديد
  const groupBusy=new Set();
  function refreshGroupPhoto(H,L){
    if(!L||!Array.isArray(L.studentIds)||!L.studentIds.length||groupBusy.has(L.id))return;
    const all=H.students?.()||[],list=L.studentIds.map(id=>all.find(s=>s.id===id)).filter(Boolean).slice(0,3).map(s=>({s,m:memberOf(s)}));
    if(!list.some(x=>x.m.pic||x.m.src))return;
    // رابط الصورة بيتجدد كل شوية، فالمقارنة بمكانها الثابت
    const mark=x=>[x.s.id,x.m.name,x.m.pic||x.s.photo_path||(x.m.src?x.m.src.length+x.m.src.slice(-24):"")].join(":");
    const key="mawaeidi.v2.gphoto."+L.id,sign=list.map(mark).join("|");
    try{if(localStorage.getItem(key)===sign&&pickedPhoto(L.id))return}catch{return}
    groupBusy.add(L.id);
    // لو النت وقع الصورة القديمة بتفضل، وبنجرّب تاني مع فتح الشاشة الجاية
    groupPhoto(list.map(x=>x.m)).then(src=>{if(!src)return;savePic(L.id,src);if(pickedPhoto(L.id)!==src)return;localStorage.setItem(key,sign);groupBusy.delete(L.id);H.refresh?.()}).catch(()=>{});
  }
  window.V2U.refreshGroupPhoto=refreshGroupPhoto;
  // ربط الطلاب بالحصة من شاشة الإضافة/التعديل: الطالب المختار برقمه، والاسم المكتوب بيتدوّر عليه في طلابك
  // (في طلاب الحصة الأول)، ولو مش موجود بيتعمل طالب جديد. الاسم اللي يطابق أكتر من طالب بيستنى «راجع الربط».
  const SLk=()=>{try{return window.parent&&window.parent.MawaeidiStudentLink||window.MawaeidiStudentLink||null}catch{return window.MawaeidiStudentLink||null}};
  function wantIds(H,items,prevIds,ctx){
    const S=SLk();if(!S||!H.studentsFor)return Promise.resolve(null);
    const all=H.students?H.students():[],prev=all.filter(s=>(prevIds||[]).includes(s.id));
    const rp=S.resolver(prev),ra=S.resolver(all),list=[];
    for(const it of items){
      if(it.id){list.push({id:it.id});continue}
      const n=String(it.name||"").trim();if(!n)continue;
      const a=rp(n);if(a&&a.student){list.push({id:a.student.id});continue}
      const b=ra(n,ctx&&ctx.groupName);if(b&&b.student){list.push({id:b.student.id});continue}
      if(b&&b.many)continue;
      list.push(it.pic?{name:n,pic:it.pic}:{name:n});
    }
    return H.studentsFor(list,ctx||{});
  }
  // اقتراحات من طلابك وانت بتكتب
  function studentSuggest(H,q,skip,limit){
    const all=(H.students?H.students():[]).filter(s=>!skip.has(s.id)&&!PAUSED.has(s.status));
    const qn=nrm(q),k=skel(q);
    const hit=s=>{const n=fullName(s);return !qn||nrm(n).includes(qn)||(k.length>=3&&(" "+skel(n)).includes(" "+k))};
    return all.filter(hit).sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||""))).slice(0,limit||6);
  }

  // ===== الحساب (اختياري): من غير، أو شهري، أو باقة حصص (في الإضافة والتعديل) =====
  // «من غير» = مفيش billing محفوظ على الحصة خالص
  const PKG_SIZES=[8,12,16];
  const sessWord=n=>n===1?"حصة واحدة":n===2?"حصتين":n+(n<=10?" حصص":" حصة");
  const dayLong=k=>k?fmtDay(k,{weekday:"long",day:"numeric",month:"long"}):"";
  function pkgLine(info){
    if(!info)return "";
    if(info.finished)return "الباقة خلصت: اتخصم "+info.size+" من "+info.size+(info.end?" · آخر حصة كانت "+dayLong(info.end):"")+".";
    return "اتخصم "+info.used+" من "+info.size+(info.waiting?" · "+window.V2U.waitAr(info.waiting):"")+" · فاضل "+sessWord(info.left)+(info.end?" · آخر حصة "+dayLong(info.end):"")
      +(info.skipped?" · اتأخرت "+sessWord(info.skipped)+" علشان إلغاء ما اتحسبش":"")+".";
  }
  // ===== بداية الحصة والأيام اللي فاتت =====
  const DAY_KEY=/^\d{4}-\d{2}-\d{2}$/;
  const pkgApi=()=>{try{return window.parent.MawaeidiPackage||null}catch{return null}},moneyApi=()=>{try{return window.parent.MawaeidiMoney||null}catch{return null}};
  // نفس كلام شاشة «حالة الحصة»: [مفتاح، كلمة، الحالة المحفوظة]
  const PAST_DONE=["done","اتدرست","completed"],PAST_CUT=[["paid","اتلغت وتتحسب","cancelled_counted"],["unpaid","اتلغت وما تتحسبش","cancelled_unpaid"]],PAST_FREE=["free","اتدرست مجانًا","free"];
  const PAST_OPTS={solo:[PAST_DONE,["absent","غاب وتتحسب","cancelled_counted"],["excused","غاب بعذر وما تتحسبش","cancelled_unpaid"],...PAST_CUT,PAST_FREE],
    group:[PAST_DONE,...PAST_CUT,PAST_FREE],learn:[["done","حضرتها","completed"],["absent","فاتتني","cancelled_counted"],["unpaid","اتلغت","cancelled_unpaid"]]};
  const PAST_KEY={completed:"done",cancelled_counted:"absent",cancelled_unpaid:"unpaid",free:"free"};
  const PAST_SHOWN=6;
  // value = أول يوم (زي ما هو مكتوب دلوقتي)، saved = المحفوظ، s = إجابات الشاشة {off,offTime,marks,extra,add,all}،
  // build(start) = الحصة زي ما هتتحفظ. بيرجّع الأسئلة والقايمة، و past/lesson للحفظ والحساب
  function startModel(H,{value="",saved="",s={},put,pick,slots,build,kind="solo",rolls=false}){
    const today=H.today(),limit=H.addDays(today,-730),ok=DAY_KEY.test(value)&&value<=today&&value>=limit&&slots.length>0;
    const long=k=>fmtDay(k,{weekday:"long",day:"numeric",month:"long"}).replace("،","");
    // الاختصار بيقع على يوم حصة فعلًا، مش يوم فاضي
    const snap=k=>{for(let d=k;d<today;d=H.addDays(d,1))if(slots.some(x=>x.day===H.dayName(d)))return d;return k};
    const quick=[["من أسبوع",H.addDays(today,-7)],["من أسبوعين",H.addDays(today,-14)],["من أول الشهر",today.slice(0,7)+"-01"]].filter(x=>x[1]<today).map(([l,k])=>[l,snap(k)]);
    const out={ok,past:null,lesson:null,touched:false,startVal:value,startMax:today,startMin:limit,startSet:e=>pick(String(e&&e.target?e.target.value:"")),
      startQuick:quick.map(([l,k])=>({l,day:k,on:String(value===k),st:value===k?ON:OFF,pick:()=>pick(k)})),
      startNote:"",hasStartNote:false,askOff:false,offTitle:"",offOpts:[],hasOffTime:false,offTimeLabel:"",openOffTime:()=>{},
      hasPast:false,pastTitle:"",pastRows:[],pastOpts:[],hasPastMore:false,pastMore:"",pastAll:()=>{},pastAdd:()=>{},canPastAdd:false,addingPast:false,addDate:"",addDateSet:()=>{},addTimeLabel:"",openAddTime:()=>{},addPast:()=>{},addPastOff:"true"};
    if(!ok)return out;
    const L0=build(value),on=(L,k)=>H.occurrencesOf(k,L),time0=slots[0].time,changed=value!==saved;
    const off=!on(L0,value).length,answer=off?s.off||(changed?"extra":""):"";
    if(off&&(changed||s.off||value>=H.addDays(today,-62))){
      let first="";for(let i=1;i<=31&&!first;i++){const k=H.addDays(value,i);if(on(L0,k).length)first=k}
      const list=[["extra","حصة في ميعاد مختلف"],["cancel","حصة واتلغت"]].map(([k,l])=>({l,on:String(answer===k),st:answer===k?ON:OFF,pick:()=>put({off:k})}));
      if(first&&first<=today)list.push({l:"مفيش، البداية "+long(first),on:"false",st:OFF,pick:()=>pick(first)});
      const t=s.offTime||time0;
      Object.assign(out,{askOff:true,offTitle:long(value)+" مش من أيام الحصة. حصل فيه إيه؟",offOpts:list,hasOffTime:!!answer,offTimeLabel:timeLabel(t),
        openOffTime:timeOpener(t,e=>{const v=e.target.value;if(/^\d\d:\d\d$/.test(v))put({offTime:v})},"ساعة حصة "+long(value))});
    }
    const own=s.extra||[],extra=(answer?[{date:value,time:s.offTime||time0}]:[]).concat(own.filter(x=>x.date>=value));
    out.touched=changed||!!answer||extra.length>0;
    if(!out.touched)return out;
    // كل يوم فات بحالته: اللي متسجل قبل كده زي ما هو، والباقي «اتدرست» لحد ما تغيّره
    const L1=extra.length?H.withPast(L0,{extra}):L0,rows=[];
    for(let k=value;k<=today;k=H.addDays(k,1))for(const o of on(L1,k))if(H.ended(o)&&H.rawStatus(o)!=="rescheduled")rows.push(o);
    const keyOf=o=>o.date+"|"+o.time,had=o=>{const raw=H.rawStatus(o);return raw==="default"?"":o.record?.attendanceKind||PAST_KEY[raw]||""};
    const opts=PAST_OPTS[kind],chosen=s.marks||{},now=o=>chosen[keyOf(o)]||had(o)||(answer==="cancel"&&o.date===value?"unpaid":"done");
    const marks=[],shown=s.all?rows:rows.slice(-PAST_SHOWN),hidden=rows.length-shown.length;
    for(const o of rows){
      const k=now(o),old=had(o),opt=opts.find(x=>x[0]===k);
      const ctx={date:o.date,time:o.time,kind:o.kind,recordId:o.recordId||"",note:o.record?.note||"",why:k};
      if(!opt||k===old)continue;
      if(k!=="done")marks.push({...ctx,status:opt[2]});
      else if(old)marks.push({...ctx,status:kind==="group"?"automatic":"completed"});
      // شفتها «اتدرست» وحفظت: تتسجل كده، مش «اتحسبت لوحدها». المجموعة كشفها بيتسجل من صفحة الحضور
      else if(kind!=="group"&&(shown.includes(o)||!H.autoDone(o)))marks.push({...ctx,status:"completed"});
    }
    out.past={extra,marks};out.lesson=H.withPast(L0,out.past);
    const adding=s.add||null,addOk=adding&&DAY_KEY.test(adding.date)&&adding.date>=value&&adding.date<=today&&!on(L1,adding.date).some(o=>o.time===adding.time);
    Object.assign(out,{hasPast:rows.length>0,pastTitle:rows.length===1?"حصة واحدة فاتت":rows.length===2?"حصتين فاتوا":rows.length+(rows.length<=10?" حصص فاتت":" حصة فاتت"),
      pastOpts:opts.map(x=>({v:x[0],l:x[1]})),
      pastRows:shown.map(o=>{const mine=own.find(x=>x.date===o.date&&x.time===o.time),k=now(o);return {day:long(o.date),time:h12(toMin(o.time)),aria:"حصة "+long(o.date),v:opts.some(x=>x[0]===k)?k:"done",
        st:k==="done"?"":"border-color:var(--gold);font-weight:700",set:e=>put({marks:{...chosen,[keyOf(o)]:e.target.value}}),canDel:!!mine,del:()=>put({extra:own.filter(x=>x!==mine)})}}),
      hasPastMore:hidden>0,pastMore:"الأقدم ("+hidden+")",pastAll:()=>put({all:true}),
      canPastAdd:!adding,pastAdd:()=>put({add:{date:"",time:time0}}),addingPast:!!adding,addDate:adding?.date||"",addDateSet:e=>put({add:{...adding,date:String(e.target.value||"")}}),
      addTimeLabel:timeLabel(adding?.time||time0),openAddTime:timeOpener(adding?.time||time0,e=>{const v=e.target.value;if(/^\d\d:\d\d$/.test(v))put({add:{...adding,time:v}})},"ساعة الحصة"),
      addPastOff:String(!addOk),addPast:()=>{if(addOk)put({extra:own.concat(adding),add:null})},
      startNote:rolls&&rows.length?"حضور الطلاب بيتسجّل من صفحة الحضور.":"",hasStartNote:rolls&&rows.length>0});
    return out;
  }
  // bill = {mode,size,start,history,picked,price,cur}; put = بيحفظ في حالة الشاشة؛ cand = الحصة زي ما هتتحفظ (للحساب)
  const autoStartOf=(H,cand)=>cand&&H.firstUpcoming?H.firstUpcoming(cand):H.today();
  // أول يوم في الباقة: اللي اخترته بإيدك، وإلا بيمشي مع «بدأت إمتى» (first)، وإلا أول حصة جاية.
  // لو فات من البداية أكتر من باقة، الباقة الحالية هي اللي لسه ما خلصتش
  function billStart(H,bill,cand,first){
    if(bill.mode!=="package")return {start:""};
    if(bill.start&&(bill.picked||!first||bill.history?.length))return {start:bill.start,startTime:bill.startTime};
    if(!first)return {start:autoStartOf(H,cand)};
    const P=pkgApi(),size=Number(bill.size)||12;let at={start:first};
    for(let i=0;P&&i<90;i++){
      const billing={mode:"package",size,...at},info=H.pkg(Object.assign({},cand,{billing}));
      if(!info||!info.finished||!info.extra.length)break;
      const next=P.renewBilling(Object.assign({},cand,{billing}),info,size,H.today());at={start:next.start,...(next.startTime?{startTime:next.startTime}:{})};
    }
    return at;
  }
  // حصص اتدرست من أول الحصة لحد قبل الباقة ما تبدأ
  function usedBefore(H,cand,at){
    const P=pkgApi(),from=H.lessonStart(cand);let n=0;if(!P||!from||!at.start||from>=at.start)return 0;
    if(H.addDays(from,120)<at.start)return Infinity;
    for(let k=from;k<at.start;k=H.addDays(k,1))n+=H.occurrencesOf(k,cand).filter(o=>P.isUsed(o,H.autoDone)||H.awaiting(o)).length;
    return n;
  }
  // at = billStart(...)؛ orig = الحصة المحفوظة (في التعديل)؛ moved = الباقة المحفوظة، لو بدايتها اتحركت لوحدها مع بداية الحصة
  function billModel(H,bill,put,cand,at,{orig=null,group=false,moved=null}={}){
    const isPkg=bill.mode==="package",size=Number(bill.size)||12,start=at.start;
    const ready=cand&&((cand.schedules||[]).length||cand.singleSession),billing={mode:"package",size,start,startTime:at.startTime,history:bill.history};
    const info=isPkg&&ready?H.pkg(Object.assign({},cand,{billing})):null,mine=orig?.billing?.mode==="package"&&orig.billing.start===start;
    const missed=info&&!bill.history?.length?usedBefore(H,cand,at):0;
    return {
      bills:[["none","من غير"],["monthly","شهري"],["package","باقة حصص"]].map(([k,label])=>({label,on:String(bill.mode===k),style:bill.mode===k?ON:OFF,pick:()=>put(Object.assign({},bill,{mode:k,size}))})),
      billHint:isPkg?"عدد الحصص المدفوعة":bill.mode==="monthly"?"بنعدّ حصص كل شهر":"اختياري",isPkg,isMonthly:bill.mode==="monthly",
      pkgSizes:PKG_SIZES.map(n=>({label:n+" حصة",on:String(size===n),style:size===n?ON:OFF,pick:()=>put(Object.assign({},bill,{size:n}))})),
      pkgSize:String(size),pkgSizeSet:e=>{const v=Math.round(Number(e.target.value));if(v>=1&&v<=100)put(Object.assign({},bill,{size:v}))},
      pkgStart:start,pkgStartSet:e=>{const v=String(e.target.value||"");if(DAY_KEY.test(v))put(Object.assign({},bill,{start:v,startTime:undefined,picked:true}))},
      pkgText:!isPkg?"":!info?"اختار مواعيد الحصة الأول علشان نحسب آخر حصة.":info.used||info.waiting?pkgLine(info)
        :sessWord(size)+" من "+dayLong(start)+(info.end?" · آخر حصة متوقعة "+dayLong(info.end):"")+".",
      hasMissed:!!moved||missed>0&&missed<size,missedText:moved?"أول يوم في الباقة كان "+dayLong(moved.start)+".":"فيه "+sessWord(missed)+" قبل أول يوم في الباقة.",missedLabel:moved?"رجّعه":"احسبهم من الباقة",missedQuiet:String(!!moved),
      takeMissed:()=>put(Object.assign({},bill,moved?{start:moved.start,startTime:moved.startTime,picked:true}:{start:H.lessonStart(cand),startTime:undefined,picked:true})),
      pkgCanRenew:!!(mine&&info&&info.finished),
      pkgRenewLabel:(H.lessonPaused?.(cand)?"جدّد واستأنف (":"جدّد الباقة (")+sessWord(size)+" تانية)",
      pkgRenew:()=>{const P=pkgApi();if(!P||!info)return;const next=P.renewBilling(Object.assign({},cand,{billing}),info,size,H.today());
        put(Object.assign({},bill,{size,start:next.start,startTime:next.startTime,history:next.history,picked:true,resume:!!H.lessonPaused?.(cand)}))},
      ...priceModel(H,bill,put,Object.assign({},orig||cand,orig?{}:{id:""}),at,size,group)
    };
  }
  // سعر الباقة أو الشهر (اختياري). بيتحفظ لوحده بعد الحصة، مش جواها
  function priceModel(H,bill,put,lesson,at,size,group){
    const M=moneyApi(),isPkg=bill.mode==="package",box=H.money?H.money():{state:"hidden"};
    const can=!!M&&box.state==="ready"&&(isPkg||bill.mode==="monthly");
    if(!can)return {hasPrice:false,priceLabel:"",priceVal:"",priceCurs:[],priceCur:"",priceBad:"false",hasPriceNote:false,priceNote:"",priceChange:null,priceError:""};
    const was=lesson.id&&(lesson.billing?.mode||"none")===bill.mode?H.moneyPriceOf(lesson,{kind:isPkg?"package":"month",start:isPkg?lesson.billing.start:H.today().slice(0,7)+"-01"}):null;
    const last=box.rows[box.rows.length-1],cur=bill.cur||was?.currency||last?.currency||"EGP";
    const text=bill.price!=null?bill.price:was?String(was.amount):"",amount=M.parseAmount(text),bad=amount===null;
    return {hasPrice:true,priceLabel:(isPkg?"سعر الباقة":"سعر الشهر")+(group?" للمجموعة كلها":""),priceVal:text,priceSet:e=>put(Object.assign({},bill,{price:e.target.value})),
      priceCurs:M.CURRENCIES.map(([v,l])=>({v,l})),priceCur:cur,priceCurSet:e=>put(Object.assign({},bill,{cur:e.target.value,price:text})),priceBad:String(bad),
      hasPriceNote:bad||!!(isPkg&&amount),priceNote:bad?"اكتب السعر أرقام بس.":isPkg&&amount?"الحصة بـ "+M.formatAmount(amount/size)+" "+M.currencyName(cur):"",
      priceError:bad?"اكتب السعر أرقام بس، أو سيبه فاضي.":"",
      priceChange:bill.price!=null&&!bad&&((amount||0)!==(was?.amount||0)||amount&&cur!==was?.currency)?{amount:amount||0,currency:cur}:null};
  }
  const billOut=(bill,teach,at)=>!teach||bill.mode==="none"?undefined:bill.mode==="package"?{mode:"package",size:Number(bill.size)||12,start:at.start,startTime:at.startTime,history:bill.history}:{mode:"monthly",history:bill.history};
  // بعد حفظ الحصة: السعر، ولو ما اتحفظش الرسالة بتقول كده ومعاها «جرّب تاني»
  async function closeWithPrice(H,lesson,price,text,screens){
    const run=async()=>H.moneyAfterLesson?H.moneyAfterLesson(lesson.id,price):!price,ok=await run().catch(()=>false);
    if(ok)H.savedAndClose(text,screens);
    else H.savedAndClose(text+" بس السعر ما اتحفظش.",screens,{label:"جرّب تاني",done:"اتحفظ السعر",fail:"السعر لسه ما اتحفظش. راجع الاتصال، واكتبه من «حساب الشهر».",run},true);
  }
  function addModel(c,H){
    const st=c.state||{},p=H.params()||{};
    const set=o=>c.setState(o);
    const all=H.lessons();
    const type=st.a_type||p.quick?.type||"teach";
    const teach=type==="teach";
    const src=teach?(st.a_src||"private"):"private";
    const kind=teach?(st.a_kind||"individual"):"individual";
    const sameKind=L=>L.type===type&&(!teach||(L.lessonSource===src&&L.studentType===kind));
    // الحصة الفردية: «مين؟» بيختار من طلابك (مش من أسامي الحصص)
    const byStudent=teach&&kind==="individual";
    // كل الطلاب/المجموعات من نفس النوع، الأحدث الأول، ومن غير تكرار
    const seen=new Set(),pool=[];
    all.slice().reverse().forEach(L=>{if(!sameKind(L))return;const k=nrm(L.name);if(!k||seen.has(k))return;seen.add(k);pool.push(L)});
    const q=String(st.a_q??p.quick?.name??"");
    const qn=nrm(q);
    const whoKey=st.a_who||(!Object.hasOwn(st,"a_who")&&p.studentId?"s:"+p.studentId:"new");
    const S=byStudent&&/^s:/.test(whoKey)?(H.students?H.students():[]).find(x=>x.id===whoKey.slice(2))||null:null;
    // آخر حصة من نفس النوع للطالب ده: منها المدة والمكان والتنبيه
    const ofStudent=L=>sameKind(L)&&(Array.isArray(L.studentIds)&&L.studentIds.length?L.studentIds.includes(S.id):nrm(L.name)===nrm(fullName(S))||nrm(L.name)===nrm(S.first_name));
    const matchesForStudent=S?all.slice().reverse().filter(ofStudent):[];
    const T=byStudent?(matchesForStudent.find(L=>L.id===st.a_series)||matchesForStudent[0]||null):(whoKey==="new"?null:all.find(L=>L.id===whoKey)||null);
    const sugg=byStudent?studentSuggest(H,S?"":q,new Set(),qn?8:6):[];
    const matches=byStudent?[]:(qn&&!T?pool.filter(L=>nrm(L.name).includes(qn)):pool).slice(0,qn?8:6);
    const exact=qn&&(byStudent?sugg.find(x=>nrm(fullName(x))===qn):pool.find(L=>nrm(L.name)===qn));
    const name=S?fullName(S):T?T.name:q;
    const isNew=!T;
    const groupOptional=teach&&kind==="group"&&isNew;
    const newWord=!teach?"درس جديد":kind==="group"?"مجموعة جديدة":"طالب جديد";
    // اسم الجهة (المركز) للحصص الجديدة
    const centers=[...new Set(all.map(L=>String(L.centerName||"").trim()).filter(Boolean))].slice(0,6);
    const center=T?String(T.centerName||""):String(st.a_center??"");
    const members=(st.a_members||[{name:"",pic:"",sid:""},{name:"",pic:"",sid:""}]).map(m=>Object.assign({},m));
    const avPick=st.a_av||"";
    const isGroupNew=teach&&kind==="group"&&isNew;
    const mi=Math.min(st.a_mi||0,members.length-1);
    // الاسم المكتوب لو بتاع طالب عندك فعلًا، الحصة هتتربط بيه: فبنعرض ملفه هو من دلوقتي
    const mine=H.students?H.students():[],findMine=teach&&SLk()?SLk().resolver(mine):()=>null;
    const groupName0=kind==="group"?q.trim():"";
    const matchOf=n=>String(n||"").trim()?findMine(n,groupName0):null;
    const memberInfo=members.map(m=>{const s=m.sid&&mine.find(x=>x.id===m.sid),hit=s?{student:s}:matchOf(m.name);
      return {student:hit&&hit.student||null,many:!!(hit&&hit.many)}});
    const soloHit=byStudent&&!S?matchOf(q):null,person=S||soloHit&&soloHit.student||null;
    const memberFace=(m,i)=>{
      if(memberInfo[i].student)return studentFace(memberInfo[i].student);
      const src=picSrc(m.pic),av=/^avatar-/.test(m.pic)?m.pic:"";
      return {src,hasSrc:!!src&&!av,av,letter:src?"":Array.from(m.name.trim()||String(i+1))[0]};
    };
    const openFile=s=>()=>H.go("student-form",{id:s.id,keepDraft:true});
    const defDay=p.d?FULL_DAYS.indexOf(H.dayName(p.d)):FULL_DAYS.indexOf(H.dayName(H.today()));
    const daysSel=st.a_days||{[defDay<0?0:defDay]:true};
    const chosen=Object.keys(daysSel).filter(k=>daysSel[k]).map(Number).sort((a,b)=>((a+6)%7)-((b+6)%7));
    // من غير ساعة محددة بنفتح على أقرب ساعة فاضية، وبنثبّتها عشان ما تتغيرش وانت بتكمّل
    if(p.t==null&&c.__freeStart==null)c.__freeStart=freeStart(H,p.d||H.today(),p.quick?.duration||60);
    const time=st.a_time!=null?st.a_time:(p.t&&/^\d\d:\d\d$/.test(p.t)?toMin(p.t):c.__freeStart??13*60);
    // ساعة واحدة لكل الأيام، أو ساعة لكل يوم (السبت 4 والتلات 6 مثلًا)
    const eachTime=chosen.length>1&&st.a_timeMode==="each",ownTimes=st.a_times||{};
    const timeOf=i=>eachTime&&ownTimes[i]!=null?ownTimes[i]:time;
    // اختصارات الساعة: أكتر مواعيد بتستخدمها في جدولك
    const freq={};all.forEach(L=>(L.schedules||[]).forEach(x=>{const m=toMin(x.time);if(Number.isFinite(m))freq[m]=(freq[m]||0)+1}));
    let quickTimes=Object.keys(freq).map(Number).sort((a,b)=>freq[b]-freq[a]||a-b).slice(0,4).sort((a,b)=>a-b);
    if(quickTimes.length<4)quickTimes=[...new Set(quickTimes.concat([600,780,960,1140]))].slice(0,4).sort((a,b)=>a-b);
    const dur=st.a_dur!=null?st.a_dur:(T?T.duration||60:p.quick?.duration||60);
    const otherDur=!!st.a_durOther||![30,45,60,90].includes(dur);
    const tPlace=T&&T.platform&&!isUrl(T.platform)?T.platform:"";
    const place=st.a_place!=null?st.a_place:(tPlace||(src==="center"&&!T?"حضوري":T&&T.lessonSource==="center"?"حضوري":"Zoom"));
    const link=st.a_link!=null?st.a_link:(T&&isUrl(T.platform)?T.platform:"");
    const fromT=T?{mode:T.reminderMode||"default",leads:T.reminderMode==="custom"?(T.reminderLeads||[]).slice():[],sound:T.reminderSound||""}:{mode:"default",leads:[],sound:""};
    const remind={mode:st.a_alert!=null?st.a_alert:fromT.mode,leads:st.a_leads||fromT.leads,sound:st.a_sound!=null?st.a_sound:fromT.sound};
    const setRemind=o=>set({...(o.mode!=null?{a_alert:o.mode}:{}),...(o.leads?{a_leads:o.leads}:{}),...(o.sound!=null?{a_sound:o.sound}:{})});
    const placeList=["Zoom","Meet","حضوري"];if(tPlace&&!placeList.includes(tPlace))placeList.push(tPlace);
    const end=time+dur;
    // طالب عنده حصة فعلًا: الافتراضي «ضيف ميعاد لحصته» (نفس الحصة ونفس الباقة)، أو «حصة منفصلة» لو عايز
    const tSlots=T?(T.schedules||[]):[];
    const canJoin=!!(byStudent&&S&&T&&!T.singleSession&&tSlots.length);
    const joining=canJoin&&st.a_join!=="separate";
    // المادة: واحدة لكل الأيام، أو مادة (وشيخ في «أتعلّم») لكل يوم
    const slotOwn=key=>tSlots.some(x=>x[key]);
    const subj=st.a_subject!=null?st.a_subject:(T&&!slotOwn("subject")&&T.subject||""),teacher=teach?"":st.a_teacher!=null?st.a_teacher:(T&&!slotOwn("teacher")&&T.teacher||"");
    const eachDay=chosen.length>1&&st.a_subMode==="each",subs=st.a_subs||{};
    const dayDetails=i=>{const own=subs[i]||{};const sub=String(own.subject||"").trim(),who=teach?"":String(own.teacher||"").trim();return {...(sub?{subject:sub}:{}),...(who?{teacher:who}:{})}};
    const future=!!(p.d&&p.d>H.today());
    const schedules=chosen.map(i=>({day:FULL_DAYS[i],time:hhmm(timeOf(i)),...(eachDay?dayDetails(i):{}),...(p.d&&p.d>H.today()?{from:p.d}:{})}));
    const allSubjects=eachDay?joinUnique(schedules.map(x=>x.subject)):String(subj).trim(),allTeachers=eachDay?joinUnique(schedules.map(x=>x.teacher)):String(teacher).trim();
    const memberNames=members.map(m=>m.name.trim()).filter(Boolean);
    const groupName=groupOptional&&!name.trim()&&memberNames.length&&SLk()?SLk().groupTitle(memberNames):name.trim();
    const raw=Object.assign(T?{studentType:T.studentType,lessonSource:T.lessonSource,groupStudents:T.groupStudents,studentTimeZone:T.studentTimeZone,
        centerName:T.centerName,subject:T.subject}:{studentType:kind,lessonSource:src,centerName:src==="center"?center.trim():"",
        groupStudents:kind==="group"?members.map(m=>m.name.trim()).filter(Boolean):[]},
      {type,name:groupName,duration:dur,platform:String(link||"").trim()||place,schedules,subject:allSubjects,...(allTeachers?{teacher:allTeachers}:{}),
       reminderMode:remind.mode,...(remind.sound?{reminderSound:remind.sound}:{})});
    if(remind.mode==="custom")raw.reminderLeads=remind.leads;
    // تسجيل الحضور: شغال من الأول، وتقدر توقفه وانت بتضيف
    const attOn=st.a_att!==false,attGroup=raw.studentType==="group";
    if(teach&&!attGroup&&!attOn)raw.attendance="off";
    const bill=st.a_bill||(T&&T.billing&&T.billing.mode==="package"?{mode:"package",size:T.billing.size,start:""}:{mode:"none"});
    const newSlots=schedules.filter(x=>!tSlots.some(y=>y.day===x.day&&y.time===x.time));
    // ميعاد زيادة بمادة مختلفة: المواعيد القديمة بتحتفظ بمادتها، والجديد بياخد مادته
    const joinLesson=joining?(()=>{
      const own=eachDay||slotOwn("subject")||allSubjects!==String(T.subject||"").trim();
      if(!own||!eachDay&&!allSubjects)return H.normalizeLesson(Object.assign({},T,{schedules:tSlots.concat(newSlots)}));
      const old=tSlots.map(x=>{const v=String(x.subject||(slotOwn("subject")?"":T.subject)||"").trim();return v?{...x,subject:v}:{...x}});
      const added=newSlots.map(x=>eachDay?x:{...x,subject:allSubjects});
      return H.normalizeLesson(Object.assign({},T,{subject:joinUnique(old.concat(added).map(x=>x.subject)),schedules:old.concat(added)}));
    })():null;
    const startInfo=startModel(H,{value:st.a_past&&!joining&&!future&&st.a_start||"",s:st.a_st||{},put:o=>set({a_st:Object.assign({},st.a_st,o)}),pick:k=>set({a_start:k,a_st:Object.assign({},st.a_st,{off:""})}),slots:schedules,
      kind:!teach?"learn":attGroup?"group":"solo",rolls:teach&&attGroup&&attOn,build:k=>H.withPast(H.buildLesson(Object.assign({},raw,{name:raw.name||"x"})),null,k)});
    const billCand=startInfo.lesson||{name:"x",schedules},billAt=billStart(H,bill,billCand,startInfo.ok?st.a_start:"");
    const billInfo=billModel(H,bill,b=>set({a_bill:b}),billCand,billAt,{group:attGroup});
    if(teach)raw.billing=billOut(bill,teach,billAt);
    const slotText=x=>x.day+" "+h12(toMin(x.time));
    // بعد الحفظ (أو وهو بيتحفظ) الحصة بقت في الجدول، فمش هنقارنها بنفسها
    const clashes=!chosen.length||st.a_busy?[]:joining?H.lessonConflicts(joinLesson):H.lessonConflicts(H.buildLesson(Object.assign({},raw,{name:raw.name||"x"})));
    const shownName=T&&!S?lessonTitle(T):(groupName||newWord);
    const zone=T&&T.studentTimeZone;
    let their=null;
    if(zone&&chosen.length){const info=H.studentTime({lesson:{studentTimeZone:zone},date:nextDateFor(H,FULL_DAYS[chosen[0]]),time:hhmm(timeOf(chosen[0]))});if(info&&info.time!==H.fmt(hhmm(timeOf(chosen[0]))))their=info}
    const ready=chosen.length>0&&!!groupName&&!st.a_busy;
    // بعد الحفظ الشاشة بتقفل لوحدها، والتأكيد بيظهر فوق الصفحة اللي رجعنا لها
    const closeSaved=text=>{if(H.alarm)H.alarm.stop();H.savedAndClose(text,["add","desk-add"])};
    const confirmClash=()=>!clashes.length||typeof window.confirm!=="function"||
      window.confirm("فيه تداخل مع "+clashes.map(x=>[x.name,x.date||x.day,h12(toMin(x.exTime))].join(" ")).join("، ")+". تحفظ رغم التعارض؟");
    const dayWords=chosen.map(i=>FULL_DAYS[i]).join(" و");
    const whenWords=chosen.length===1?"كل "+FULL_DAYS[chosen[0]]+" الساعة "+h12(time):eachTime?chosen.map(i=>FULL_DAYS[i]+" "+h12(timeOf(i))).join(" و"):"أيام "+dayWords+" الساعة "+h12(time);
    const resetWho={a_series:null,a_join:null,a_bill:null,a_who:null,a_dur:null,a_place:null,a_link:null,a_subject:null,a_teacher:null,a_alert:null,a_leads:null,a_sound:null,a_err:false,a_durOther:false};
    const seg=(list,cur,key)=>list.map(([k,label])=>({label,on:String(cur===k),style:cur===k?SEG_ON:SEG_OFF,pick:()=>set(Object.assign({[key]:k},resetWho))}));
    const alertWord=remind.mode==="default"?"التنبيه زي إعداداتك.":remind.mode==="off"?"من غير تنبيه.":"هنفكّرك "+leadsText(remind.leads)+".";
    const timeSet=e=>{const v=e.target.value;if(/^\d\d:\d\d$/.test(v))set({a_time:toMin(v)})};
    // خانة المادة أو الشيخ اللي واقف فيها، عشان الاقتراحات تكتب فيها
    const subAt=chosen.includes(st.a_si)?st.a_si:chosen[0],subKey=!teach&&st.a_sk==="teacher"?"teacher":"subject";
    const putSub=(i,key,v)=>set({a_subs:Object.assign({},subs,{[i]:Object.assign({},subs[i],{[key]:v})}),a_si:i,a_sk:key});
    const subValue=eachDay?String((subs[subAt]||{})[subKey]||""):subKey==="teacher"?teacher:subj;
    const subjectVals={
      subjectTitle:teach?"المادة":"المادة والشيخ",subjectHint:joining&&!eachDay?"مادة الميعاد الجديد":"اختياري",isLearn:!teach,
      canEach:chosen.length>1,eachDay,oneSubject:!eachDay,
      eachModes:[["same","واحدة لكل الأيام"],["each",teach?"كل يوم مادة":"كل يوم حاجة"]].map(([k,l])=>{const on=(k==="each")===eachDay;return {l,on:String(on),st:on?SEG_ON:SEG_OFF,
        pick:()=>set(k==="each"&&!st.a_subs?{a_subMode:k,a_subs:Object.fromEntries(chosen.map(i=>[i,{subject:subj,teacher}]))}:{a_subMode:k})}}),
      daySubs:eachDay?chosen.map(i=>({day:FULL_DAYS[i],subject:(subs[i]||{}).subject||"",teacher:(subs[i]||{}).teacher||"",
        sLabel:"مادة يوم "+FULL_DAYS[i],tLabel:"الشيخ أو المدرّس يوم "+FULL_DAYS[i],
        sType:e=>putSub(i,"subject",e.target.value),tType:e=>putSub(i,"teacher",e.target.value),sFocus:()=>set({a_si:i,a_sk:"subject"}),tFocus:()=>set({a_si:i,a_sk:"teacher"})})):[],
      teacher,teacherType:e=>set({a_teacher:e.target.value,a_sk:"teacher"}),teacherFocus:()=>set({a_sk:"teacher"}),subjectFocus:()=>set({a_sk:"subject"}),
      ...(()=>{const list=detailChips(H,type,subKey,subValue,v=>eachDay?putSub(subAt,subKey,v):set(subKey==="teacher"?{a_teacher:v}:{a_subject:v}));
        return {subChips:list,hasSubChips:list.length>0,subChipsFor:eachDay?(subKey==="teacher"?"مشايخ كتبتهم قبل كده":"مواد كتبتها قبل كده")+" · "+FULL_DAYS[subAt]:subKey==="teacher"?"مشايخ كتبتهم قبل كده":"مواد كتبتها قبل كده"}})()
    };
    const moreOpen=st.a_more??!teach;
    const moreText=joining?(subj||"مادة الميعاد الجديد"):[subj,place,startInfo.ok&&st.a_past&&!future?"بدأت قبل كده":"",
      teach?(bill.mode==="package"?"باقة حصص":bill.mode==="monthly"?"حساب شهري":"من غير حساب"):"",
      remind.mode==="default"?"التنبيه المعتاد":remind.mode==="off"?"من غير تنبيه":"تنبيه "+leadsText(remind.leads)].filter(Boolean).join(" · ");
    return {
      whats:[["lesson","حصة"],["student","طالب"],["event","موعد"]].map(([k,label])=>({label,on:String(k==="lesson"),style:k==="lesson"?SEG_ON:SEG_OFF,
        pick:()=>{if(k==="student")H.studentTool("new");else if(k==="event")H.eventEditor()}})),
      types:[["teach","أُدرِّس"],["learn","أتعلّم أنا"]].map(([k,label])=>({label,on:String(type===k),style:type===k?SEG_ON:SEG_OFF,
        pick:()=>set(Object.assign({a_type:k,a_more:null},resetWho))})),
      isTeach:teach,
      srcs:seg([["private","خاص"],["center","مركز"]],src,"a_src"),
      kinds:seg([["individual","فردي"],["group","مجموعة"]],kind,"a_kind"),
      // اللي ليه اختيار جاهز بيستنى تحت «تفاصيل أكتر»، والسطر بيقول هيتحفظ إيه
      canAtt:teach&&!joining,attSwitch:String(attOn),attWait:"false",attState:attOn?"شغال":"متوقف",attNote:window.V2U.attNote(attGroup,attOn),attToggle:()=>set({a_att:!attOn}),
      moreOpen,moreState:String(moreOpen),moreText,moreLabel:moreOpen?"إخفاء التفاصيل":"تفاصيل أكتر",moreToggle:()=>set({a_more:!moreOpen}),
      whoLabel:!teach?"اسم الدرس":kind==="group"?(groupOptional?"اسم المجموعة (لو حابب)":"المجموعة"):"مين الطالب؟",
      whoText:S?fullName(S):T?lessonTitle(T):q,
      whoHint:st.a_err?(kind==="group"?"اكتب اسم طالب واحد على الأقل":"اكتب الاسم الأول"):byStudent?"دوّر في طلابك أو اكتب اسم جديد":groupOptional?(memberNames.length?groupName:"مثلًا مجموعة المستوى الأول"):(pool.length?"دوّر أو اكتب اسم جديد":"اكتب الاسم"),
      whoType:e=>set({...resetWho,a_q:e.target.value}),
      whoBorder:st.a_err?"var(--bad)":"var(--ink)",
      people:byStudent?sugg.map(x=>{const k="s:"+x.id;return {hasFace:true,face:studentFace(x),label:fullName(x),on:String(whoKey===k),style:whoKey===k?ON:OFF,
        pick:()=>set({...resetWho,a_who:whoKey===k?null:k,a_q:whoKey===k?st.a_q:"",a_dur:null,a_place:null,a_link:null,a_subject:null,a_teacher:null,a_alert:null,a_leads:null,a_sound:null,a_err:false,a_durOther:false})}})
        .concat(S||exact?[]:[{label:"+ "+(qn?"طالب جديد: "+q.trim():"طالب جديد"),on:String(!!qn),
          style:qn?ON:"background:transparent;color:var(--brand);border:1px dashed var(--gold)",pick:()=>set({a_who:null,a_err:false})}])
      :matches.map(L=>({label:lessonTitle(L),on:String(whoKey===L.id),style:whoKey===L.id?ON:OFF,
        pick:()=>set({a_who:whoKey===L.id?null:L.id,a_dur:null,a_place:null,a_link:null,a_subject:null,a_teacher:null,a_alert:null,a_leads:null,a_sound:null,a_err:false,a_durOther:false})}))
        .concat(exact&&!T?[]:[{label:"+ "+(qn&&!T?"جديد: "+q.trim():newWord),on:String(isNew&&!!qn),
          style:isNew&&qn?ON:"background:transparent;color:var(--brand);border:1px dashed var(--gold)",pick:()=>set({a_who:null,a_err:false})}]),
      hasPeople:true,
      chooseSeries:matchesForStudent.length>1,
      series:matchesForStudent.map(L=>{
        const credit=H.pkg?.(L);
        const times=(L.schedules||[]).map(slotText).join("، ")||L.singleSession?.date||"";
        return {label:[L.subject,times,credit?"فاضل "+credit.left+" من "+credit.size:L.billing?.mode==="monthly"?"شهري":""].filter(Boolean).join(" · "),
          selected:String(L===T),style:L===T?ON:OFF,
          pick:()=>set({a_series:L.id,a_join:null,a_bill:null,a_dur:null,a_subject:null,a_teacher:null,a_place:null,a_link:null,a_alert:null,a_leads:null,a_sound:null})};
      }),
      canJoin,notJoin:!joining,
      joinOpts:canJoin?[["join","ضيف ميعاد لحصة "+fullName(S)],["separate","حصة منفصلة"]].map(([k,label])=>{const on=(k==="join")===joining;
        return {label,on:String(on),style:on?SEG_ON:SEG_OFF,pick:()=>set({a_join:k,a_fail:false})}}):[],
      joinHint:!canJoin?"":joining?"الميعاد الجديد هيتضاف لحصته اللي موجودة ("+tSlots.map(slotText).join("، ")+")، بنفس المدة والمكان"+(T.billing?.mode==="package"?" والباقة":"")+".":"هتبقى حصة لوحدها بمدة "+(T.billing?.mode==="package"?"وباقة ":"")+"لوحدها، زي مادة تانية.",
      pickedText:joining?"عنده حصة "+tSlots.map(slotText).join(" و")+".":T?"هتتضاف حصة جديدة لـ"+(S?fullName(S):lessonTitle(T))+(T.lessonSource==="center"&&T.centerName?" ("+T.centerName+")":"")
        :S?"من طلابك. أول حصة ليه في الجدول.":byStudent&&qn&&!exact?"هيتضاف «"+q.trim()+"» لطلابك مع الحصة.":"",
      isPicked:!!(T||S||(byStudent&&qn&&!exact)),
      showCenter:teach&&src==="center"&&isNew,centerText:center,centerType:e=>set({a_center:e.target.value}),
      centers:centers.map(n=>({label:n,on:String(center===n),style:center===n?ON:OFF,pick:()=>set({a_center:n})})),hasCenters:!!centers.length,
      showGroup:isGroupNew,
      members:members.map((m,i)=>{const info=memberInfo[i];return {name:m.name,ph:"طالب "+(i+1),...memberFace(m,i),
        st:i===mi?"border:2px solid var(--ink);background:var(--learn-bg)":"border:1px solid var(--line);background:var(--paper)",
        rowSt:i===mi?"background:var(--soft)":"background:transparent",
        pick:()=>set({a_mi:i}),
        tag:info.student?"من طلابك":info.many?"أكتر من واحد":m.name.trim()?"جديد":"",
        type:e=>{members[i].name=e.target.value;members[i].sid="";set({a_members:members,a_mi:i})},
        remove:()=>{if(members.length<=1)return;members.splice(i,1);set({a_members:members,a_mi:0})}}}),
      addMember:()=>{members.push({name:"",pic:"",sid:""});set({a_members:members,a_mi:members.length-1})},
      ...(()=>{
        if(!isGroupNew)return {hasSugg:false,sugg:[],suggLabel:""};
        const cur=members[mi]||{name:""},taken=new Set(members.map(m=>m.sid).filter(Boolean));
        const own=memberInfo[mi].student,list=cur.sid?[]:studentSuggest(H,cur.name,taken,6).filter(x=>x!==own);
        return {hasSugg:list.length>0,suggLabel:cur.name.trim()?"من طلابك:":"اختار من طلابك، أو اكتب اسم جديد:",
          sugg:list.map(x=>({label:fullName(x),...studentFace(x),pick:()=>{
            members[mi]=Object.assign({},members[mi],{name:fullName(x),sid:x.id,pic:""});
            let next=members.findIndex((m,k)=>k>mi&&!m.name.trim());
            if(next<0){members.push({name:"",pic:"",sid:""});next=members.length-1}
            set({a_members:members,a_mi:next});
          }}))};
      })(),
      stack:members.map((m,i)=>[m,i]).filter(([m])=>m.name.trim()).slice(0,3).map(([m,i],n)=>({...memberFace(m,i),st:n?"margin-inline-start:-12px":""})),
      hasStack:members.some(m=>m.name.trim()),
      stackText:(()=>{const n=members.filter(m=>m.name.trim()).length;return n?(n===1?"طالب واحد":n===2?"طالبين":n+(n<=10?" طلاب":" طالب"))+" في المجموعة":"اكتب أسماء الطلاب، وصورة المجموعة بتتعمل منهم"})(),
      // الطالب اللي له ملف صورته بتيجي منه. الاختيار هنا للاسم الجديد بس، وبيتحفظ في ملفه
      ...(()=>{
        const s=isGroupNew?memberInfo[mi].student:person,face=s?studentFace(s):{src:"",hasSrc:false,av:"",letter:""};
        const many=isGroupNew?memberInfo[mi].many:!!(soloHit&&soloHit.many);
        return {hasFile:!!s,fileName:s?fullName(s):"",file:face,openFile:s?openFile(s):()=>{},
          fileText:face.letter?"لسه مالوش صورة في ملفه":"الصورة والبيانات من ملفه",fileBtn:face.letter?"ضيف صورة":"افتح ملفه",
          hasMany:many,manyText:"عندك أكتر من طالب بالاسم ده. اختاره من طلابك فوق.",
          showAvatars:!s&&!many&&(!teach?isNew:isGroupNew?!!members[mi].name.trim():byStudent&&!!qn)};
      })(),
      picFor:isGroupNew?"صورة "+members[mi].name.trim():teach?"صورة "+q.trim():"الصورة",
      picHint:teach?"بنعمله ملف في طلابك، والصورة بتتحفظ فيه":"ارفع صورة أو اختار واحدة",
      avs:(()=>{const cur=isGroupNew?(members[mi]||{}).pic||"":avPick;
        const put=v=>{if(isGroupNew){members[mi].pic=v;set({a_members:members})}else set({a_av:v})};
        const letterName=isGroupNew?(members[mi]||{}).name||"":name;
        const tile=(o,on)=>Object.assign(o,{sel:String(on),st:on?"border:2px solid var(--ink);background:var(--learn-bg)":"border:1px solid var(--line);background:var(--paper)"});
        const list=[tile({isUp:true,isLetter:false,id:"",src:"",label:"",pick:()=>{},
          upload:ev=>{const f=ev&&ev.target&&ev.target.files&&ev.target.files[0];if(!f)return;shrinkPhoto(f,teach?512:160).then(put).catch(()=>{});ev.target.value=""}},false)];
        if(/^data:/.test(cur))list.push(tile({isUp:false,isLetter:false,id:"",src:cur,label:"",pick:()=>put(cur)},true));
        list.push(tile({isUp:false,isLetter:true,id:"",src:"",label:Array.from(letterName.trim()||"؟")[0],pick:()=>put("")},cur===""));
        for(let i=1;i<=12;i++){const id="avatar-"+i;list.push(tile({isUp:false,isLetter:false,id,src:"",label:"",pick:()=>put(id)},cur===id))}
        return list.map(t=>Object.assign(t,{hasSrc:!!t.src,isAv:!!t.id,notUp:!t.isUp}));})(),
      days:[1,2,3,4,5,6,0].map(i=>({label:SHORT_DAYS[i],on:String(!!daysSel[i]),style:daysSel[i]?ON:OFF,pick:()=>set({a_days:Object.assign({},daysSel,{[i]:!daysSel[i]})})})),
      daysHint:chosen.length?(chosen.length===1?"كل أسبوع":chosen.length===2?"يومين في الأسبوع":chosen.length+" أيام في الأسبوع"):"اختر يومًا على الأقل",
      timeVal:hhmm(time),timeSet,timeLabel:h12(time),timeOpen:timeOpener(hhmm(time),timeSet,"ساعة الحصة"),
      times:quickTimes.map(m=>({label:h12(m),on:String(time===m),style:time===m?ON:OFF,pick:()=>set({a_time:m})})),
      close:e=>{if(e){e.preventDefault?.();e.stopPropagation?.()}H.back()},
      canEachTime:chosen.length>1,eachTime,oneTime:!eachTime,timeHint:eachTime?"دوس على ساعة أي يوم وغيّرها":"",
      timeModes:[["same","نفس الساعة"],["each","كل يوم ساعة"]].map(([k,l])=>{const on=(k==="each")===eachTime;return {l,on:String(on),st:on?SEG_ON:SEG_OFF,pick:()=>set({a_timeMode:k})}}),
      dayTimes:eachTime?chosen.map(i=>({day:FULL_DAYS[i],label:h12(timeOf(i)),
        open:timeOpener(hhmm(timeOf(i)),e=>{const v=e.target.value;if(/^\d\d:\d\d$/.test(v))set({a_times:Object.assign({},ownTimes,{[i]:toMin(v)})})},"ساعة يوم "+FULL_DAYS[i])})):[],
      timeText:h12(time),endText:"تنتهي "+h12(end),
      durs:[30,45,60,90].map(d=>({label:d===60?"ساعة":d===90?"ساعة ونص":d+" دقيقة",on:String(!otherDur&&dur===d),style:!otherDur&&dur===d?ON:OFF,pick:()=>set({a_dur:d,a_durOther:false})}))
        .concat([{label:"مدة تانية",on:String(otherDur),style:otherDur?ON:OFF,pick:()=>set({a_durOther:true})}]),
      otherDur,durVal:String(dur),durSet:e=>{const v=Math.round(Number(e.target.value));if(v>=15&&v<=720)set({a_dur:v,a_durOther:true})},
      ...billInfo,
      canStart:!joining&&!future,startPast:!!st.a_past,...startInfo,
      startModes:[[false,"من دلوقتي"],[true,"بدأت قبل كده"]].map(([v,l])=>({l,on:String(!!st.a_past===v),st:!!st.a_past===v?SEG_ON:SEG_OFF,pick:()=>set({a_past:v,...(v&&!st.a_start?{a_start:(startInfo.startQuick[1]||startInfo.startQuick[0])?.day||H.addDays(H.today(),-14)}:{})})})),
      places:placeList.map(l=>({label:l,on:String(place===l),style:place===l?ON:OFF,pick:()=>set({a_place:l})})),
      link,linkType:e=>set({a_link:e.target.value}),subject:subj,subjectType:e=>set({a_subject:e.target.value,a_sk:"subject"}),...subjectVals,
      ...remindUI(c,H,remind,setRemind),
      showTheirTime:!!their,theirTime:their?"عند "+shownName+" الساعة "+their.time+" ("+their.label+")"+(their.shift||""):"",
      hasConflict:clashes.length>0||!!st.a_fail||!!(joining&&st.a_joinErr&&!newSlots.length),
      conflictText:st.a_fail?"مقدرناش نحفظ الحصة. اتأكد من النت وجرّب تاني.":joining&&st.a_joinErr&&!newSlots.length?"الميعاد ده موجود فعلًا في حصة "+fullName(S)+". اختار يوم أو ساعة تانية.":clashes.length?"تتعارض مع "+clashes.slice(0,3).map(x=>x.name+" يوم "+(x.date||x.day)+" "+h12(toMin(x.exTime))).join("، ")+". غيّر الساعة أو اليوم.":"",
      summaryMain:chosen.length?(eachTime?whenWords:(chosen.length===1?"كل "+FULL_DAYS[chosen[0]]:dayWords)+" · "+h12(time)):"اختر الأيام",
      summarySub:shownName+" · "+durWord(dur)+" · "+place,
      saveDisabled:String(!ready),
      saveLabel:st.a_busy?"جارٍ الحفظ…":clashes.length?"حفظ رغم التعارض":joining?"ضيف الميعاد":"حفظ الحصة",
      saveStyle:ready?(clashes.length?"background:var(--gold2);color:#1d2b3e":"background:var(--ink);color:var(--on-ink);box-shadow:0 8px 18px color-mix(in srgb,var(--ink) 25%,transparent)"):"background:var(--line);color:var(--muted)",
      save:()=>{
        if(st.a_busy||!chosen.length||!confirmClash())return;
        if(!groupName){set({a_err:true});return}
        if(teach&&!joining&&billInfo.priceError){set({a_more:true});document.querySelector(".price-field input")?.focus();return}
        if(joining){
          if(!newSlots.length){set({a_fail:false,a_joinErr:true});return}
          set({a_busy:true,a_joinErr:false});
          Promise.resolve(H.saveLesson(joinLesson)).then(ok=>{
            if(!ok){set({a_busy:false,a_fail:true});return}
            closeSaved("اتضاف "+newSlots.map(slotText).join(" و")+" لحصة "+fullName(S)+".");
          }).catch(()=>set({a_busy:false,a_fail:true}));
          return;
        }
        set({a_busy:true});
        // أرقام الطلاب: المختار من طلابك برقمه، والجديد بيتعمل طالب قبل الحصة
        const idsP=!teach?Promise.resolve(undefined)
          :T&&Array.isArray(T.studentIds)&&(kind==="group"||(S&&T.studentIds.includes(S.id)))?Promise.resolve(T.studentIds)
          :T&&kind==="group"?wantIds(H,(T.groupStudents||[]).map(n=>({name:n})),[],{group:true,groupName:T.name})
          :kind==="group"?wantIds(H,members.filter(m=>m.name.trim()).map(m=>m.sid?{id:m.sid}:{name:m.name,pic:m.pic}),[],{group:true,groupName,center:src==="center"?center:""})
          :wantIds(H,[S?{id:S.id}:{name,pic:avPick}],[],{center:src==="center"?center:""});
        idsP.then(ids=>{
          if(teach&&ids===null){set({a_busy:false,a_fail:true});return null}
          if(Array.isArray(ids))raw.studentIds=ids;
          return H.addLesson(raw,startInfo.ok?st.a_start:"",attOn,startInfo.past);
        }).then(async lesson=>{
          if(lesson===undefined)return;
          if(!lesson){set({a_busy:false,a_fail:true});return}
          if(isGroupNew){
            // الشاشة هتقفل بعد الحفظ، فصورة المجموعة لازم تخلص الأول (وبحد أقصى ثانيتين)
            const faces=members.filter(m=>m.name.trim()).map(m=>{const s=memberInfo[members.indexOf(m)].student;return s?memberOf(s):m});
            const src=await Promise.race([groupPhoto(faces).catch(()=>null),new Promise(done=>setTimeout(done,2000))]);
            if(src)savePic(lesson.id,src);
          }
          // صورة الطالب الجديد راحت لملفه. صورة الحصة نفسها لدروسي أنا، أو لو الاسم لسه مش مربوط بطالب
          else if(isNew&&avPick&&!(raw.studentIds||[]).length)savePic(lesson.id,avPick);
          if(H.alarm)H.alarm.stop();
          await closeWithPrice(H,lesson,teach?billInfo.priceChange:null,"اتحفظت: "+(type==="learn"?"درس ":"حصة ")+shownName+" "+whenWords+". "+(teach&&!attOn?"من غير تسجيل حضور. ":"")+alertWord,["add","desk-add"]);
        }).catch(()=>set({a_busy:false,a_fail:true}));
      }
    };
  }
  A.add=(c,d,H)=>H.ready()?addModel(c,H):null;
  A["desk-add"]=A.add;

  // ===== تعديل حصة / حصة جديدة بالتفاصيل (موبايل + كمبيوتر) =====
  const durOptions=used=>[...new Set([15,30,45,60,75,90,120].concat(used))].sort((a,b)=>a-b).map(v=>({v:String(v),l:v+" د"}));
  // مواعيد نفس الحصة بمدد مختلفة (الاثنين ساعة والخميس نص ساعة مثلًا)
  const ownDurations=L=>new Set((L.schedules||[]).map(x=>x.duration||L.duration||60)).size>1;
  function formFromLesson(L,copy){
    const ty=L.type==="learn"?3:L.studentType==="group"?1:L.lessonSource==="center"?2:0;
    const each=(L.schedules||[]).some(x=>x.subject||x.teacher);
    return {ty,name:copy?L.name:L.name,members:(L.groupStudents||[]).map(cleanName).filter(Boolean),center:L.centerName||"",link:isUrl(L.platform)?L.platform:"",place:isUrl(L.platform)?"":L.platform||"",
      rows:(L.schedules||[]).map(x=>({day:x.day,time:x.time,subject:x.subject||"",teacher:x.teacher||"",dur:x.duration||L.duration||60})),each,teacher:L.teacher||"",dur:L.duration||60,zone:L.studentTimeZone||"",rem:L.reminderMode||"default",sound:L.reminderSound||"",notes:L.notes||"",
      subject:L.subject||"",source:L.lessonSource||"private",leads:L.reminderMode==="custom"?(L.reminderLeads||[]).slice():[],
      bill:L.billing?Object.assign({},L.billing,copy?{start:"",startTime:undefined,history:undefined}:{}):{mode:"none"}};
  }
  // أقرب ساعة فاضية لحصة جديدة: بندوّر حوالين 1 الضهر، ولو اليوم النهارده يبقى من الساعة الجاية
  function freeStart(H,date,dur){
    const now=date===H.today()?Math.ceil(toMin(H.nowTime())/60)*60:0,base=Math.max(13*60,now),day=H.dayName(date);
    const free=at=>!H.lessonConflicts(H.buildLesson({type:"teach",studentType:"individual",name:"x",duration:dur,
      schedules:[{day,time:hhmm(at),...(date>H.today()?{from:date}:{})}]})).length;
    for(const least of [Math.max(8*60,now),8*60])for(const half of [0,30])for(let step=0;step<=14*60;step+=60)
      for(const at of step?[base+half+step,base+half-step]:[base+half])if(at>=least&&at+dur<=23*60&&free(at))return at;
    return base<=22*60?base:13*60;
  }
  function lessonFormModel(c,H){
    const p=H.params()||{},st=c.state||{},set=o=>c.setState(o);
    const all=H.lessons();
    const orig=p.l?all.find(L=>L.id===p.l):null;
    const src=orig||(p.copy?all.find(L=>L.id===p.copy):null);
    // من قسم الباقات: «+ باقة» بيفتح التعديل والباقة متختارة
    const withPkg=o=>p.billing==="package"&&orig&&o.bill.mode!=="package"?Object.assign(o,{bill:{mode:"package",size:12,start:"",history:o.bill.history}}):o;
    const newTime=st.lf||src||p.t?"13:00":hhmm(c.__freeStart??(c.__freeStart=freeStart(H,p.d||H.today(),60)));
    const f=st.lf||(src?withPkg(formFromLesson(src,!orig)):{ty:0,name:"",members:[],center:"",link:"",rows:[{day:H.dayName(p.d||H.today()),time:p.t||newTime}],each:false,teacher:"",dur:60,zone:"",rem:"default",sound:"",notes:"",subject:"",source:"private",leads:[],bill:{mode:"none"}});
    const upd=o=>set({lf:Object.assign({},f,o),lfErr:""});
    const toast=t=>{set({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>set({x_toast:""}),2600)};
    // إعداد الحضور للمجموعة
    if(orig&&orig.studentType==="group"&&orig.type==="teach"&&c.__attFor!==orig.id){
      c.__attFor=orig.id;H.attendanceConfig(orig.id).then(v=>set({lfAtt0:v,lfAttRead:true,lfAtt:(c.state||{}).lfAtt!=null?c.state.lfAtt:v}));
    }
    // المجموعة إعدادها في كشوف الحضور، والفردي مكتوب في الحصة نفسها (شغال لحد ما يتوقف)
    const attTracked=!!orig&&orig.studentType==="group"&&orig.type==="teach";
    const attWas=attTracked?!!st.lfAtt0:(src?src.attendance:"")!=="off";
    const attOn=st.lfAtt!=null?!!st.lfAtt:attWas;
    const isLearn=f.ty===3,isGroup=f.ty===1;
    // مادة (وشيخ في «أتعلّم») لكل ميعاد، أو واحدة للحصة كلها
    const each=!!f.each&&!(orig&&orig.singleSession);
    // كل ميعاد بمدته. لو كلهم زي بعض، المدة بتتحفظ على الحصة نفسها مرة واحدة
    const durOf=x=>Number(x.dur||f.dur)||60,durs=f.rows.map(durOf),mixedDur=new Set(durs).size>1;
    const rowDetails=x=>{const len=mixedDur?{duration:durOf(x)}:{};if(!each)return len;const sub=String(x.subject||"").trim(),who=isLearn?String(x.teacher||"").trim():"";return {...len,...(sub?{subject:sub}:{}),...(who?{teacher:who}:{})}};
    const lessonSubject=each?joinUnique(f.rows.map(x=>x.subject)):String(f.subject||"").trim(),lessonTeacher=!isLearn?"":each?joinUnique(f.rows.map(x=>x.teacher)):String(f.teacher||"").trim();
    const raw={id:orig?orig.id:"new",type:isLearn?"learn":"teach",studentType:isGroup?"group":"individual",
      lessonSource:f.ty===2?"center":f.ty===0?"private":f.source,name:f.name.trim(),groupStudents:isGroup?f.members:[],
      studentTimeZone:f.zone,centerName:f.ty===2||(isGroup&&f.source==="center")?f.center.trim():"",subject:lessonSubject,...(lessonTeacher?{teacher:lessonTeacher}:{}),duration:orig?.singleSession?Number(f.dur)||60:durs[0]||Number(f.dur)||60,
      platform:f.link.trim()||f.place||"",repeat:"أسبوعيًا",
      reminderMode:f.rem,reminderLeads:f.rem==="custom"?f.leads:(orig?orig.reminderLeads:[15]),...(f.sound?{reminderSound:f.sound}:{}),
      sessionRecords:orig?orig.sessionRecords:[],...(orig&&orig.pauses?{pauses:orig.pauses}:{}),...(isLearn||isGroup?{}:{attendance:attOn?"on":"off"}),schedules:f.rows.filter(r=>r.day&&/^\d\d:\d\d$/.test(r.time)).map(r=>({day:r.day,time:r.time,...rowDetails(r)})),notes:f.notes.trim()};
    if(orig?.singleSession)Object.assign(raw,{singleSession:orig.singleSession,schedules:[]});
    const fBill=f.bill||{mode:"none"};
    if(isGroup&&!raw.name&&f.members.length)raw.name="مجموعة "+f.members.slice(0,2).join(" و");
    const preview=Object.assign({},raw,{id:orig?orig.id:"v2-new-preview",name:raw.name||"x"});
    const candidate=H.reviseSchedule?H.reviseSchedule(orig,preview):H.normalizeLesson(preview);
    const repeated=raw.schedules.find((r,i,rows)=>rows.findIndex(x=>x.day===r.day&&x.time===r.time)!==i);
    const duplicateMessage=repeated?"الميعاد مكرر يوم "+repeated.day+" الساعة "+h12(toMin(repeated.time))+". غيّر الوقت أو احذف التكرار.":"";
    const clashes=candidate.schedules.length||candidate.singleSession?H.lessonConflicts(candidate):[];
    const first=f.rows[0];
    const info=f.zone&&first&&/^\d\d:\d\d$/.test(first.time)?H.studentTime({lesson:{studentTimeZone:f.zone},date:nextDateFor(H,first.day),time:first.time}):null;
    const startNow=orig?H.lessonStart(orig):"",startShown=f.start!=null?f.start:startNow;
    const startInfo=startModel(H,{value:raw.singleSession?"":startShown,saved:startNow,s:f.st||{},put:o=>upd({st:Object.assign({},f.st,o)}),pick:k=>upd({start:k,st:Object.assign({},f.st,{off:""})}),slots:raw.schedules,
      kind:isLearn?"learn":isGroup?"group":"solo",rolls:isGroup&&attOn,build:k=>H.withPast(candidate,null,k)});
    // أول يوم في الباقة هو أول يوم في الحصة: لما البداية تتحدد هنا الباقة بتمشي معاها، إلا لو ده هيخلّصها
    // (يعني كان فيه باقات قبلها). والصندوق بيقول كانت إمتى وبيرجّعها
    const oldPkg=orig?.billing?.mode==="package"?orig.billing:null,billCand=startInfo.lesson||candidate;
    const follows=startInfo.touched&&(!oldPkg||startShown>oldPkg.start||!usedBefore(H,orig,oldPkg)||!H.pkg(Object.assign({},billCand,{billing:{mode:"package",size:Number(fBill.size)||oldPkg.size,start:startShown}}))?.finished);
    const billAt=billStart(H,fBill,billCand,follows?startShown:""),moved=oldPkg&&follows&&!fBill.picked&&!fBill.history?.length&&billAt.start<oldPkg.start?oldPkg:null;
    const billInfo=billModel(H,fBill,b=>upd({bill:b}),billCand,billAt,{orig,group:isGroup,moved});
    if(!isLearn)raw.billing=billOut(fBill,true,billAt);
    const weekMin=durs.reduce((a,n)=>a+n,0);
    // نوع الحصة بنفس خطوات شاشة الإضافة: أدرّس/أتعلّم، وبعدين خاص/مركز، وبعدين فردي/مجموعة
    const curSrc=f.ty===2?"center":f.ty===0?"private":(f.source==="center"?"center":"private");
    const curKind=f.ty===1?"group":"individual";
    const segOf=(list,cur,pick)=>list.map(([k,label])=>({label,on:String(cur===k),style:cur===k?SEG_ON:SEG_OFF,pick:()=>pick(k)}));
    const types=segOf([["teach","أُدرِّس"],["learn","أتعلّم أنا"]],isLearn?"learn":"teach",k=>{if(k==="learn")upd({ty:3});else if(isLearn)upd({ty:curKind==="group"?1:curSrc==="center"?2:0})});
    const srcs=segOf([["private","خاص"],["center","مركز"]],curSrc,k=>upd({source:k,ty:f.ty===1?1:k==="center"?2:0}));
    const kinds=segOf([["individual","فردي"],["group","مجموعة"]],curKind,k=>upd(k==="group"?{ty:1,source:curSrc}:{ty:curSrc==="center"?2:0}));
    // «إضافة رابط» بيفتح الفورم والمؤشر في خانة الرابط على طول
    if(p.focus==="link"&&!c.__focLink){c.__focLink=true;setTimeout(()=>{const el=document.getElementById("v2link");if(el){el.scrollIntoView({block:"center"});el.focus()}},350)}
    // وش الطالب من ملفه، ولو مالوش ملف يبقى أول حرف من اسمه
    const people=isGroup&&H.students?H.students():[];
    const memberFace=n=>{
      const id=(f.memIds||{})[n],s=people.find(x=>id?x.id===id:nrm(fullName(x))===nrm(n))||people.find(x=>!id&&nrm(x.first_name)===nrm(n));
      return window.V2U.studentFace(s||{first_name:n});
    };
    window.v2Dirty=()=>!!(c.state&&(c.state.lf||c.state.lfAtt!=null&&!!c.state.lfAtt!==attWas))&&!c.state.lfBusy&&!c.__lfSaved;
    const v={
      title:orig?(orig.type==="learn"?"تعديل درس ":"تعديل حصة ")+lessonTitle(orig):src?"نسخ الحصة":"حصة جديدة",goBack:e=>{if(e&&e.preventDefault)e.preventDefault();H.back()},
      types,srcs,kinds,isTeach:!isLearn,kindHint:curSrc==="center"?"حصة تبع مركز أو معهد":"حصة خاصة بيك",
      isGroup,isSingle:!isGroup,isCenter:f.ty===2||(isGroup&&curSrc==="center"),
      whoTitle:["الطالب","طلاب المجموعة","الطالب والجهة","اسم الدرس"][f.ty],
      // سؤال «لمين الحصة دي؟» جوه الحصة نفسها
      ...(()=>{const list=orig&&H.linkReview?H.linkReview().filter(r=>r.lessonId===orig.id):[];return {hasLfLink:list.length>0,lfLink:linkQuestions(H,c,list)}})(),
      ...billInfo,
      who:f.name,whoType:e=>upd({name:e.target.value}),whoHint:isLearn?"اسم الدرس":"اسم الطالب",
      members:f.members.map((n,i)=>({n,...memberFace(n),del:()=>upd({members:f.members.filter((_,k)=>k!==i)})})),
      memberAdding:!!st.lfAdd,memberOpen:()=>set({lfAdd:true}),memberName:st.lfMem||"",memberType:e=>set({lfMem:e.target.value}),
      memberSave:()=>{const n=String(st.lfMem||"").trim();if(!n)return;if(!f.members.includes(n))upd({members:f.members.concat([n])});set({lfMem:"",lfAdd:false})},
      // اقتراحات من طلابك وانت بتضيف طالب للمجموعة
      ...(()=>{
        if(!isGroup||!st.lfAdd)return {hasMemSugg:false,memSugg:[]};
        const S=SLk(),all=H.students?H.students():[];
        const inGroup=new Set(all.filter(x=>f.members.some(n=>nrm(n)===nrm(fullName(x))||nrm(n)===nrm(x.first_name))).map(x=>x.id).concat(Object.values(f.memIds||{})));
        const list=S?studentSuggest(H,st.lfMem||"",inGroup,6):[];
        return {hasMemSugg:list.length>0,memSugg:list.map(x=>({label:fullName(x),pick:()=>{const n=fullName(x);
          upd({members:f.members.includes(n)?f.members:f.members.concat([n]),memIds:Object.assign({},f.memIds||{},{[n]:x.id})});set({lfMem:"",lfAdd:false})}}))};
      })(),
      // حالة الحضور مكتوبة، ومعاها اللي هيحصل بعد الحفظ
      ...(()=>{
        const wait=attTracked&&!st.lfAttRead,unknown=attTracked&&!wait&&st.lfAtt0==null;
        const was=attTracked&&attWas,off=wait||unknown,said=window.V2U.attNote(isGroup,attOn);
        return {attSwitch:String(!off&&attOn),attWait:String(off),attState:wait?"…":unknown?"مش معروف":attOn?"شغال":"متوقف",
          attNote:wait?"بنشوف حالته…":unknown?"ما قدرناش نعرف حالته. اتأكد من النت وافتح الصفحة تاني."
            :!isGroup?said:attOn?(orig&&!was?"هيشتغل بعد ما تحفظ، وتسجّل كل طالب حاضر أو غايب من النهارده.":said)
            :was?"هيقف بعد ما تحفظ. الكشوف القديمة هتفضل محفوظة.":said,
          attToggle:()=>{if(!off)set({lfAtt:!attOn})}};
      })(),
      center:f.center,centerType:e=>upd({center:e.target.value}),
      link:f.link,linkType:e=>upd({link:e.target.value}),
      lfPlaces:[...new Set(["Zoom","Meet","حضوري",f.place].filter(Boolean))].map(l=>({l,on:String(f.place===l),st:f.place===l?ON:OFF,pick:()=>upd({place:f.place===l?"":l})})),
      subject:f.subject,subjectType:e=>upd({subject:e.target.value}),
      oneSubject:!each,oneTeacher:!each&&isLearn,teacher:f.teacher||"",teacherType:e=>upd({teacher:e.target.value}),
      canEach:(f.rows.length>1||each)&&!raw.singleSession,eachStr:String(each),eachTrack:each?"background:var(--ink);justify-content:flex-end":"background:var(--line);justify-content:flex-start",
      eachWord:isLearn?"كل ميعاد بمادة وشيخ":"كل ميعاد بمادة",
      // لما تقفلها: لو كل المواعيد نفس المادة بترجع زي ما هي، ولو مختلفة بنجمعهم
      eachFlip:()=>upd(each?{each:false,subject:lessonSubject,teacher:lessonTeacher}:{each:true,rows:f.rows.map(x=>({...x,subject:x.subject||f.subject||"",teacher:x.teacher||f.teacher||""}))}),
      dayOpts:[1,2,3,4,5,6,0].map(i=>({v:FULL_DAYS[i],l:FULL_DAYS[i]})),durOpts:durOptions(raw.singleSession?[Number(f.dur)||60]:durs),
      rows:f.rows.map((r,i)=>({d:r.day,t:r.time,m:String(durOf(r)),
        setDay:e=>upd({rows:f.rows.map((x,k)=>k===i?{...x,day:e.target.value}:x)}),
        setTime:e=>upd({rows:f.rows.map((x,k)=>k===i?{...x,time:e.target.value}:x)}),
        tl:timeLabel(r.time),openTime:timeOpener(r.time,e=>upd({rows:f.rows.map((x,k)=>k===i?{...x,time:e.target.value}:x)}),"ساعة يوم "+r.day),
        each,learnEach:each&&isLearn,subject:r.subject||"",teacher:r.teacher||"",sLabel:"مادة يوم "+r.day,tLabel:"الشيخ أو المدرّس يوم "+r.day,
        setSubject:e=>upd({rows:f.rows.map((x,k)=>k===i?{...x,subject:e.target.value}:x)}),setTeacher:e=>upd({rows:f.rows.map((x,k)=>k===i?{...x,teacher:e.target.value}:x)}),
        setDur:e=>upd({rows:f.rows.map((x,k)=>k===i?{...x,dur:Number(e.target.value)||60}:x)}),
        ml:"مدة ميعاد "+r.day,
        del:()=>upd({rows:f.rows.filter((_,k)=>k!==i)})})),
      ...startInfo,
      scheduleHeading:raw.singleSession?"حصة لمرة واحدة":"المواعيد كل أسبوع",
      onceForm:!!raw.singleSession,weeklyForm:!raw.singleSession,
      onceDuration:String(f.dur),onceDurationSet:e=>upd({dur:Number(e.target.value)||60}),
      rowsSum:raw.singleSession?raw.singleSession.date+" · "+h12(toMin(raw.singleSession.time)):(f.rows.length===1?"ميعاد واحد":f.rows.length===2?"ميعادين":f.rows.length+" مواعيد")+(f.rows.length>1&&!mixedDur?" · كل ميعاد "+hmLongL(durs[0]):"")+" · "+hmLongL(weekMin)+" في الأسبوع",
      addRow:()=>{const last=f.rows[f.rows.length-1];upd({rows:f.rows.concat([{day:last?last.day:H.dayName(H.today()),time:last?last.time:"13:00",dur:last?durOf(last):Number(f.dur)||60,subject:"",teacher:last?last.teacher||"":""}])})},
      xToast:st.x_toast||"",xToastOn:!!st.x_toast,
      clash:!!repeated||clashes.length>0,clashText:repeated?duplicateMessage:clashes.length?"⚠ "+clashes.slice(0,2).map(x=>x.day+" "+h12(toMin(x.time))+" متداخل مع "+x.name).join("، "):"",
      zones:H.zones(),zone:f.zone,zoneSet:e=>upd({zone:e.target.value}),
      local:info?info.time+" ("+info.label+")"+(info.shift||""):"—",hasLocal:!!info,
      ...remindUI(c,H,{mode:f.rem,leads:f.leads,sound:f.sound},o=>upd({...(o.mode!=null?{rem:o.mode}:{}),...(o.leads?{leads:o.leads}:{}),...(o.sound!=null?{sound:o.sound}:{})})),
      notes:f.notes,notesType:e=>upd({notes:e.target.value}),
      canCopy:!!orig,
      copy:()=>H.go("lesson-form",{copy:orig.id}),
      removeLabel:st.lfDel?"دوس تاني وتتنقل للمحذوفات":"حذف",
      remove:()=>{
        if(!orig||st.lfBusy)return;
        if(!st.lfDel){set({lfDel:true});clearTimeout(c.__delT);c.__delT=setTimeout(()=>set({lfDel:false}),4000);return}
        set({lfBusy:true});
        H.trashLesson(orig.id).then(ok=>{set({lfBusy:false,lfDel:false});if(ok){c.__lfSaved=true;H.savedAndClose("راحت "+(orig.type==="learn"?"درس ":"حصة ")+lessonTitle(orig)+" لسلة المحذوفات",["lesson-form","desk-lesson"])}else toast("مقدرناش نحذف الحصة، جرّب تاني")});
      },
      saveOff:String(!!st.lfBusy||!!repeated),saveLabel:st.lfBusy?"جارٍ الحفظ…":repeated?"عدّل الميعاد المكرر":clashes.length?"حفظ رغم التعارض":"حفظ الحصة",
      save:()=>{
        if(st.lfBusy)return;
        const err=!raw.singleSession&&(!raw.schedules.length||raw.schedules.length!==f.rows.length)?"اختار يوم وساعة صحيحين لكل ميعاد."
          :repeated?duplicateMessage
          :isGroup&&!f.members.length?"ضيف اسم طالب واحد على الأقل في المجموعة."
          :!raw.name?(isLearn?"اكتب اسم الدرس.":"اكتب اسم الطالب.")
          :f.ty===2&&!raw.centerName?"اكتب اسم الجهة.":!isLearn?billInfo.priceError:"";
        if(err){toast(err);return}
        if(clashes.length&&typeof window.confirm==="function"&&!window.confirm("فيه تعارض مع "+clashes.map(x=>x.name).join("، ")+". تحفظ رغم التعارض؟"))return;
        const lesson=H.normalizeLesson(Object.assign({},raw,{id:orig?orig.id:H.buildLesson({name:"x",schedules:raw.schedules}).id}));
        const canTrack=lesson.studentType==="group"&&lesson.type==="teach";
        const was=!!st.lfAtt0,enabled=canTrack&&attOn;
        const change=enabled!==was||(enabled&&orig&&lesson.name!==orig.name)?{lessonId:lesson.id,name:lesson.name,enabled,existing:!!orig,fresh:enabled&&!was&&!!orig}:null;
        set({lfBusy:true});
        // أرقام الطلاب: للحصة الجديدة، أو للحصة اللي اتربطت قبل كده (اللي لسه ما اتربطتش بيربطها النقل التلقائي)
        const prevIds=orig&&Array.isArray(orig.studentIds)?orig.studentIds:null;
        const sameWho=orig&&prevIds&&(isGroup?JSON.stringify(f.members)===JSON.stringify((orig.groupStudents||[]).map(cleanName).filter(Boolean)):lesson.name===orig.name)&&lesson.studentType===orig.studentType;
        const idsP=lesson.type!=="teach"||(orig&&!prevIds)?Promise.resolve(undefined):sameWho?Promise.resolve(prevIds)
          :wantIds(H,isGroup?f.members.map(n=>(f.memIds||{})[n]?{id:f.memIds[n]}:{name:n}):[{name:lesson.name}],prevIds||[],{group:isGroup,groupName:lesson.name,center:lesson.centerName});
        idsP.then(ids=>{
          if(ids===null)return false;
          if(Array.isArray(ids))lesson.studentIds=ids;else if(lesson.type!=="teach")delete lesson.studentIds;
          return H.saveLesson(lesson,change,!!fBill.resume,!raw.singleSession&&f.start!=null&&startInfo.ok?f.start:"",startInfo.past);
        }).then(ok=>{if(ok){c.__lfSaved=true;closeWithPrice(H,lesson,isLearn?null:billInfo.priceChange,"اتحفظت تعديلات "+(lesson.type==="learn"?"درس ":"حصة ")+lessonTitle(lesson)+(moved&&lesson.billing?.mode==="package"?" · الباقة من "+dayLong(lesson.billing.start):"")+(orig&&lesson.type==="teach"&&attOn!==attWas?attOn?" · الحضور اشتغل":" · الحضور وقف":""),["lesson-form","desk-lesson"])}else{set({lfBusy:false});toast("مقدرناش نحفظ الحصة. اتأكد من النت وجرّب تاني.")}});
      }
    };
    return v;
  }
  const hmLongL=min=>{const h=Math.floor(min/60),m=min%60;return ((h?h+" س":"")+(h&&m?" ":"")+(m?m+" د":""))||"0 د"};
  A["lesson-form"]=(c,d,H)=>H.ready()?lessonFormModel(c,H):null;
  A["desk-lesson"]=A["lesson-form"];

  // ===== الساعة العالمية (موبايل + كمبيوتر) =====
  // إحداثيات تقريبية لعاصمة كل بلد (للنقط على الصورة وللشروق والغروب)
  const GEO={EG:[30.04,31.24],SA:[24.71,46.68],AE:[24.45,54.38],KW:[29.38,47.99],QA:[25.29,51.53],BH:[26.23,50.59],OM:[23.59,58.41],YE:[15.37,44.19],
    JO:[31.95,35.93],PS:[31.9,35.2],IL:[31.78,35.22],LB:[33.89,35.5],SY:[33.51,36.29],IQ:[33.31,44.36],IR:[35.69,51.39],TR:[41.01,28.98],AZ:[40.41,49.87],
    GE:[41.72,44.79],AM:[40.18,44.51],KZ:[51.17,71.45],UZ:[41.3,69.24],TJ:[38.56,68.77],KG:[42.87,74.59],TM:[37.96,58.33],AF:[34.53,69.17],PK:[33.68,73.05],
    IN:[28.61,77.21],BD:[23.81,90.41],LK:[6.93,79.86],MV:[4.18,73.51],MY:[3.14,101.69],ID:[-6.21,106.85],SG:[1.35,103.82],BN:[4.9,114.94],TH:[13.76,100.5],
    PH:[14.6,120.98],CN:[39.9,116.4],JP:[35.68,139.69],KR:[37.57,126.98],AU:[-33.87,151.21],NZ:[-41.29,174.78],RU:[55.76,37.62],UA:[50.45,30.52],
    GB:[51.51,-0.13],IE:[53.35,-6.26],FR:[48.86,2.35],DE:[52.52,13.4],NL:[52.37,4.9],BE:[50.85,4.35],CH:[46.95,7.45],AT:[48.21,16.37],IT:[41.9,12.5],
    ES:[40.42,-3.7],PT:[38.72,-9.14],SE:[59.33,18.07],NO:[59.91,10.75],DK:[55.68,12.57],FI:[60.17,24.94],PL:[52.23,21.01],CZ:[50.08,14.44],GR:[37.98,23.73],
    BA:[43.86,18.41],AL:[41.33,19.82],XK:[42.66,21.17],MK:[41.99,21.43],RS:[44.79,20.45],BG:[42.7,23.32],RO:[44.43,26.1],HU:[47.5,19.04],
    MA:[34.02,-6.84],DZ:[36.75,3.06],TN:[36.81,10.18],LY:[32.89,13.19],SD:[15.5,32.56],SO:[2.05,45.32],ET:[9.03,38.74],KE:[-1.29,36.82],NG:[9.08,7.4],
    SN:[14.72,-17.47],ML:[12.64,-8.0],MR:[18.08,-15.98],TD:[12.13,15.06],NE:[13.51,2.13],GH:[5.6,-0.19],ZA:[-25.75,28.19],TZ:[-6.79,39.21],
    US:[40.71,-74.01],CA:[45.42,-75.7],MX:[19.43,-99.13],BR:[-15.79,-47.88],AR:[-34.6,-58.38],CL:[-33.45,-70.67],CO:[4.71,-74.07],VE:[10.49,-66.88],PE:[-12.05,-77.04]};
  const CITY_AR={"Africa/Cairo":"القاهرة","Europe/Istanbul":"إسطنبول","Asia/Baku":"باكو","America/New_York":"نيويورك","America/Chicago":"شيكاغو","America/Denver":"دنفر",
    "America/Los_Angeles":"لوس أنجلوس","America/Toronto":"تورنتو","America/Vancouver":"فانكوفر","Europe/London":"لندن","Europe/Paris":"باريس","Europe/Berlin":"برلين",
    "Europe/Amsterdam":"أمستردام","Europe/Brussels":"بروكسل","Europe/Madrid":"مدريد","Europe/Rome":"روما","Europe/Vienna":"فيينا","Europe/Stockholm":"ستوكهولم",
    "Europe/Oslo":"أوسلو","Europe/Copenhagen":"كوبنهاجن","Europe/Moscow":"موسكو","Europe/Kiev":"كييف","Europe/Kyiv":"كييف","Europe/Sarajevo":"سراييفو","Europe/Athens":"أثينا",
    "Asia/Riyadh":"الرياض","Asia/Dubai":"دبي","Asia/Kuwait":"الكويت","Asia/Qatar":"الدوحة","Asia/Bahrain":"المنامة","Asia/Muscat":"مسقط","Asia/Amman":"عمّان",
    "Asia/Beirut":"بيروت","Asia/Damascus":"دمشق","Asia/Baghdad":"بغداد","Asia/Tehran":"طهران","Asia/Jerusalem":"القدس","Asia/Gaza":"غزة","Asia/Hebron":"الخليل",
    "Asia/Karachi":"كراتشي","Asia/Kolkata":"كلكتا","Asia/Dhaka":"دكا","Asia/Kuala_Lumpur":"كوالالمبور","Asia/Jakarta":"جاكرتا","Asia/Singapore":"سنغافورة",
    "Asia/Tashkent":"طشقند","Asia/Almaty":"ألماتي","Asia/Tokyo":"طوكيو","Asia/Seoul":"سول","Asia/Shanghai":"شنغهاي","Australia/Sydney":"سيدني",
    "Africa/Casablanca":"الدار البيضاء","Africa/Algiers":"الجزائر","Africa/Tunis":"تونس","Africa/Tripoli":"طرابلس","Africa/Khartoum":"الخرطوم","Africa/Lagos":"لاجوس",
    "Africa/Nairobi":"نيروبي","Africa/Johannesburg":"جوهانسبرج","America/Sao_Paulo":"ساو باولو","America/Mexico_City":"مكسيكو سيتي"};
  const geoOf=(H,z)=>{const e=H.zoneEntry(z);if(e&&GEO[e.code])return GEO[e.code];return [30,H.zoneOffset(z)/4]};
  // شروق وغروب (معادلة NOAA المختصرة) بتوقيت المنطقة
  function sunTimes(dateKey,lat,lon,offMin){
    const d=new Date(dateKey+"T12:00:00Z"),start=Date.UTC(d.getUTCFullYear(),0,0),N=Math.floor((d-start)/864e5);
    const rad=Math.PI/180,g=2*Math.PI/365*(N-1);
    const eq=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
    const decl=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
    const cosH=(Math.cos(90.833*rad)/(Math.cos(lat*rad)*Math.cos(decl)))-Math.tan(lat*rad)*Math.tan(decl);
    if(cosH<-1||cosH>1)return null;
    const ha=Math.acos(cosH)/rad;
    return {rise:Math.round(720-4*(lon+ha)-eq+offMin),set:Math.round(720-4*(lon-ha)-eq+offMin)};
  }
  const offText=m=>{const a=Math.abs(m),h=Math.floor(a/60),mm=a%60;
    return (m>0?"متقدّم ":"متأخّر ")+(h===1?"ساعة":h===2?"ساعتين":h?h+" س":"")+(mm?(h?" و":"")+mm+" د":"")};
  const kindOf=h=>h>=8&&h<18?"ok":h>=18&&h<23?"eve":"night";
  // خلفية كارت البلد = صورة وقت اليوم عندهم (فجر/ضهر/مغرب/ليل) بلون التطبيق
  const TOD_BG=(h,desk)=>{const k=h>=5&&h<11?"dawn":h>=11&&h<16?"noon":h>=16&&h<19?"sunset":"night";
    return "background:linear-gradient(160deg,rgba(17,34,57,.68),rgba(17,34,57,.85)),url(assets/time-"+k+(desk?"":"-m")+".webp) center/cover no-repeat,var(--ink);color:var(--on-ink)"};
  function worldModel(c,H,desk){
    const st=c.state||{},set=o=>c.setState(o);
    const {base,saved}=H.worldInfo();
    const now=new Date(),baseOff=H.zoneOffset(base,now);
    const rel=z=>z===base?0:H.zoneOffset(z,now)-baseOff;
    const entry=z=>{const e=H.zoneEntry(z)||{zone:z,country:z.split("/").pop().replace(/_/g," "),city:"",label:z};return Object.assign({},e,{city:CITY_AR[z]||e.city||""})};
    // الأماكن: توقيتك، بعدين بلاد الطلاب (من الحصص)، بعدين الساعات المحفوظة
    const people=new Map();
    H.lessons().forEach(L=>{if(L.type!=="teach"||!L.studentTimeZone)return;const z=L.studentTimeZone;if(!people.has(z))people.set(z,[]);const ws=String(L.name||"").trim().split(/\s+/),nm=L.studentType==="group"?lessonTitle(L):ws.slice(0,/^عبد$/.test(ws[0]||"")?2:1).join(" ");if(nm&&!people.get(z).includes(nm))people.get(z).push(nm)});
    const zonesList=[base];people.forEach((_,z)=>{if(!zonesList.includes(z))zonesList.push(z)});saved.forEach(z=>{if(!zonesList.includes(z))zonesList.push(z)});
    const places=zonesList.map(z=>{const e=entry(z),names=people.get(z)||[];
      return {z,name:e.country||e.label,city:e.city||"",sub:z===base?((e.city?e.city+" · ":"")+"توقيتك"):[e.city,names.slice(0,2).join(" و")].filter(Boolean).join(" · "),
        names,off:rel(z),saved:saved.includes(z)&&!people.has(z)}});
    const baseSec=((now.getUTCHours()*60+now.getUTCMinutes()+baseOff)%1440+1440)%1440*60+now.getUTCSeconds();
    const nowH=Math.floor(baseSec/3600);
    // الكمبيوتر: بيبدأ بساعات شغلك (8 الصبح لـ 12 بالليل)، والموبايل بالـ 12 ساعة حوالين دلوقتي
    const span=st.span||(desk?16:12);
    const startH=span===24?0:span===16?8:nowH-2;
    const hrs=Array.from({length:span},(_,i)=>startH+i);
    const md=h=>((h%24)+24)%24;
    const selected=st.wPick!=null?st.wPick:Math.floor(baseSec/60);
    const pick=Math.floor(selected/60);
    // Keep the selected instant visible next to every city, including half-hour zones.
    const lanes=places.map(pl=>{
      const shifted=selected+pl.off,dayDelta=Math.floor(shifted/1440)-Math.floor(selected/1440);
      return {name:pl.name,sub:pl.sub,localTime:h12(shifted),
        dayNote:dayDelta<0?"اليوم السابق":dayDelta>0?"اليوم التالي":"",
        chips:hrs.map(h=>{
          const lm=((h*60+pl.off)%1440+1440)%1440,lh=Math.floor(lm/60),sel=md(h)===md(pick),isNow=md(h)===md(nowH);
          const who=pl.z===base?"":(pl.names[0]||pl.name);
          return {label:h12(lm),num:String(lh%12||12)+(lm%60?":"+pad(lm%60):""),mer:lh<12?"ص":"م",
            period:kindOf(lh),selected:String(sel),current:String(isNow),
            tip:who?"عندك "+h12(md(h)*60)+" = عند "+who+" "+h12(lm):h12(lm),
            pick:()=>set({wPick:h*60})};
        })};
    });
    const others=places.filter(pl=>pl.z!==base);
    const baseName=entry(base).country||base;
    const cities=others.map(pl=>{const sec=baseSec+pl.off*60,lh=Math.floor(((sec/3600)%24+24)%24),k=kindOf(lh),night=k==="night";
      return {name:pl.name,city:[pl.city,pl.names.slice(0,2).join(" و")].filter(Boolean).join(" · "),time:h12(Math.floor(sec/60)),
        h:((sec/3600)%12)*30,m:((sec/60)%60)*6,diff:pl.off===0?"نفس توقيت "+baseName:offText(pl.off)+" عن "+baseName,
        state:k==="ok"?"نهار":k==="eve"?"مساء":"ليل",stateStyle:"background:color-mix(in srgb,var(--on-ink) 18%,transparent);color:inherit",
        bg:night?"var(--ink)":"#F8F9FB",fg:night?"var(--paper)":"var(--ink)",img:TOD_BG(lh,desk),canRemove:pl.saved,del:act(()=>{if(pl.saved)H.removePlace(pl.z)})}});
    // التحويل
    const fromKey=st.wFrom&&zonesList.includes(st.wFrom)?st.wFrom:base;
    const toKey=st.wTo&&zonesList.includes(st.wTo)?st.wTo:(others[0]?others[0].z:base);
    const [a,b]=st.swap?[toKey,fromKey]:[fromKey,toKey];
    const pa=places.find(x=>x.z===a),pb=places.find(x=>x.z===b);
    const tFrom=selected+pa.off,tTo=selected+pb.off,dlt=pb.off-pa.off;
    const tl=Math.floor((((tTo%1440)+1440)%1440)/60);
    const today=H.today();
    const baseDate=new Date(now.getTime()+baseOff*60000).toISOString().slice(0,10);
    const dateLabel=minute=>fmtDay(H.addDays(baseDate,Math.floor(minute/1440)),{weekday:"long",day:"numeric",month:"long"});
    const dateText=dateLabel(0);
    const convertedTime=minute=>h12(minute)+(Math.floor(minute/1440)!==Math.floor(selected/1440)?" · "+dateLabel(minute):"");
    // الحصة الجاية
    let next=null;
    for(let k=0;k<2&&!next;k++){const key=H.addDays(today,k);next=H.occurrences(key).find(o=>!H.inactive(o)&&!H.started(o))||null}
    let nextLine="مفيش حصص جاية النهارده وبكرة",nextTheir="",nextIn="";
    if(next){
      const startMs=H.instant(next.date,next.time)||now.getTime();
      const left=Math.max(0,Math.ceil((startMs-now.getTime())/60000)),nh=Math.floor(left/60),nm=left%60;
      nextIn=nh?(nh===1?"ساعة":nh===2?"ساعتين":nh+" س")+(nm?" و"+nm+" د":""):nm+" د";
      nextLine=lessonTitle(next.lesson)+" بعد "+nextIn;
      const zi=H.studentTime(next);nextTheir=zi?"عنده "+zi.time:"";
    }
    let dateLine=dateText;
    const g=geoOf(H,base),sun=sunTimes(today,g[0],g[1],baseOff);
    if(sun)dateLine+=" · شروق "+h12(sun.rise)+" · غروب "+h12(sun.set);
    const pinsSrc=others.filter(pl=>pl.names.length).slice(0,5);
    const selI=Math.min(st.pin||0,Math.max(0,pinsSrc.length-1));
    const pins=pinsSrc.map((pl,i)=>{const [lat,lon]=geoOf(H,pl.z);
      // مكان البلد على صورة الأرض (أوروبا والشرق الأوسط وأفريقيا بس؛ اللي بره الصورة أو تحت الكلام ما يظهرش)
      const px=(318+(lon-12.5)*6.4)/8,py=(190+(41.9-lat)*4.8)/3.43,onMap=px>12&&px<70&&py>36&&py<97;
      return {name:pl.names[0],city:pl.city||pl.name,x:px.toFixed(1)+"%",y:py.toFixed(1)+"%",onMap,av:avatarFor(pl.z),sel:String(i===selI),cls:i===selI?"on":"",
        pick:()=>set({pin:i}),time:h12(Math.floor((baseSec+pl.off*60)/60))}});
    const zoneOpts=places.map(pl=>({v:pl.z,l:pl.name+(pl.city?" · "+pl.city:"")}));
    // التحويل: خانة وقت واحدة، وكل البلاد تحتها مرة واحدة
    const dayStart=Math.floor(selected/1440)*1440,selM=((selected%1440)+1440)%1440;
    const timeVal=pad(Math.floor(selM/60))+":"+pad(selM%60);
    const setTime=e=>{const v=String(e&&e.target?e.target.value:"");const m=/^(\d{1,2}):(\d{2})/.exec(v);if(m)set({wPick:dayStart+Number(m[1])*60+Number(m[2])})};
    const convAll=places.map(pl=>{const t=selected+pl.off,lh=Math.floor((((t%1440)+1440)%1440)/60),isBase=pl.z===base;
      const otherDay=Math.floor(t/1440)!==Math.floor(selected/1440);
      const nt=[otherDay?(Math.floor(t/1440)<Math.floor(selected/1440)?"اليوم اللي قبله":"اليوم اللي بعده"):"",isBase?"":kindOf(lh)==="night"?"نايم غالبًا":kindOf(lh)==="eve"?"بالليل":""].filter(Boolean).join(" · ");
      return {name:pl.name,city:isBase?"توقيتك":[pl.city,pl.names.slice(0,2).join(" و")].filter(Boolean).join(" · "),time:h12(t),
        note:nt,hasNote:!!nt,
        st:isBase?"background:var(--ink);color:var(--on-ink)":"background:var(--card);color:var(--text);box-shadow:inset 0 0 0 1px var(--line)"}});
    c.__baseOffset=baseOff;
    return {timeVal,setTime,timeLabel:timeLabel(timeVal),timeOpen:timeOpener(timeVal,setTime,"الساعة عندك"),convAll,comparing:st.wPick!=null,nowText:h12(Math.floor(baseSec/60)),hDeg:((baseSec/3600)%12)*30,mDeg:((baseSec/60)%60)*6,sDeg:(baseSec%60)*6,
      dateText,dateLine,nextIn,nextLine,nextTheir,baseName,
      changeBase:act(()=>H.worldPicker("base")),goBack:act(()=>H.back()),addPlace:act(()=>H.worldPicker("add")),
      lanes,count:span,cities,places:zoneOpts,
      spans:(desk?[[16,"ساعات شغلك"],[24,"اليوم كله"]]:[[12,"12 ساعة"],[24,"اليوم كله"]]).map(([k,label])=>({label,sel:String(span===k),pick:()=>set({span:k}),
        style:span===k?"background:var(--card);color:var(--brand);box-shadow:0 1px 3px color-mix(in srgb,var(--ink) 15%,transparent)":"background:transparent;color:var(--muted)"})),
      pickText:h12(selected),pickDate:dateLabel(selected),fromKey:a,toKey:b,fromSet:e=>set(st.swap?{wTo:e.target.value}:{wFrom:e.target.value}),toSet:e=>set(st.swap?{wFrom:e.target.value}:{wTo:e.target.value}),
      fromName:pa.name,toName:pb.name,fromTime:convertedTime(tFrom),toTime:convertedTime(tTo),
      toNote:(dlt===0?"نفس الساعة":(dlt>0?"قدّام ":"ورا ")+hmLongL(Math.abs(dlt)).replace(" س"," ساعة"))+(kindOf(tl)==="night"&&b!==base?" · نايم في الوقت ده":""),
      minus:()=>set({wPick:selected-60}),plus:()=>set({wPick:selected+60}),swap:()=>set({swap:!st.swap}),reset:()=>set({wPick:null,swap:false}),
      pins,selPin:pins[selI]||null};
  }
  A.world=(c,d,H)=>H.ready()?worldModel(c,H,false):null;
  A["desk-world"]=(c,d,H)=>H.ready()?worldModel(c,H,true):null;

  // ===== التذكيرات والمواعيد (موبايل + كمبيوتر) =====
  const LEAD_TXT=m=>m===0?"وقتها":"قبل "+BEFORE(m);
  const LEAD_CHIP=leadWords;
  const BEFORE=m=>m===0?"وقتها":m>60&&m<1440||m===15?leadWords(m):m===60?"ساعة":m===1440?"يوم":m===30?"نص ساعة":m+" د";
  const countWord=n=>n===1?"موعد واحد":n===2?"موعدين":n<=10?n+" مواعيد":n+" موعد";
  function remindersModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const toast=t=>{set({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>set({x_toast:""}),2600)};
    const zone=H.scheduleZone();
    const keyOf=ts=>new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(ts));
    const minOf=ts=>{const p=new Intl.DateTimeFormat("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date(ts));const g=t=>Number((p.find(x=>x.type===t)||{}).value||0);return g("hour")%24*60+g("minute")};
    const today=H.today(),tomorrow=H.addDays(today,1);
    const dayWord=k=>k===today?"النهارده":k===tomorrow?"بكرة":fmtDay(k,{weekday:"long"});
    const now=Date.now();
    const events=H.eventsList().filter(e=>Date.parse(e.starts_at)>=now-3600000).slice(0,40).map(e=>{
      const url=/^https?:\/\//i.test(e.meeting_url||"")?e.meeting_url:"";
      const gap=Math.round((Date.parse(e.date+"T12:00:00Z")-Date.parse(today+"T12:00:00Z"))/864e5);
      return {gap,time:h12(toMin(e.time)),place:e.location||(url?"أونلاين":""),day:fmtDay(e.date,{weekday:"long",day:"numeric",month:"long"}),
        soon:gap<=0?"النهارده":gap===1?"بكرة":gap===2?"بعد يومين":"بعد "+gap+(gap<=10?" أيام":" يوم"),
        d:String(Number(String(e.date).slice(8,10))),m:fmtDay(e.date,{weekday:"long"}),t:e.title||"موعد",
        w:[h12(toMin(e.time)),e.location||(url?"رابط":"")].filter(Boolean).join(" · "),
        leads:(e.reminder_leads||[]).slice().sort((a,b)=>b-a).map(x=>({x:LEAD_TXT(x)})),link:!!url,url:url||"#",
        open:act(()=>H.eventEditor(e.id)),stop:ev=>{if(ev&&ev.stopPropagation)ev.stopPropagation()}};
    });
    // كمبيوتر: المواعيد متقسمة بالقرب، وجنبها شهر كامل
    const groups=[["النهارده وبكرة",e=>e.gap<=1],["الأسبوع ده",e=>e.gap>1&&e.gap<=7],["بعد كده",e=>e.gap>7]].map(([title,test])=>({title,items:events.filter(test)})).filter(g=>g.items.length);
    const calYm=st.v2cal||today.slice(0,7),first=calYm+"-01",shiftYm=n=>{const d=new Date(first+"T12:00:00Z");d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7)};
    const lead=(new Date(first+"T12:00:00Z").getUTCDay()+6)%7,byDate=new Map();
    H.eventsList().forEach(e=>{if(!byDate.has(e.date))byDate.set(e.date,[]);byDate.get(e.date).push(e)});
    const cells=[];for(let i=0;i<lead;i++)cells.push({n:"",st:"visibility:hidden",aria:"",pick:()=>{},has:false});
    for(let k=first;k.slice(0,7)===calYm;k=H.addDays(k,1)){const list=byDate.get(k)||[];
      cells.push({n:String(Number(k.slice(8))),has:list.length>0,aria:fmtDay(k,{day:"numeric",month:"long"})+(list.length?"، "+list.map(e=>e.title).join("، "):"، ضيف موعد"),
        st:k===today?"background:var(--ink);color:var(--on-ink)":list.length?"background:var(--learn-bg);color:var(--learn)":k<today?"color:var(--muted)":"",
        pick:act(()=>list.length?H.eventEditor(list[0].id):H.eventEditor("",k<today?today:k))})}
    const all=H.upcomingAlerts();
    const alerts=all.slice(0,12).map(a=>({when:dayWord(keyOf(a.fire))+" "+h12(minOf(a.fire)),name:a.event?a.name:(/^مجموع/.test(a.name||"")?a.name:"حصة "+a.name),lead:a.lead===0?"في وقتها":"قبلها "+BEFORE(a.lead)}));
    const ns=H.notifState();
    const leads=ns&&ns.leads||[];
    const nextLesson=all.find(a=>!a.event);
    return {
      // تنبيهات الحصص بقت في صفحة الحساب، فالصفحة دي للمواعيد الشخصية بس
      groups,noEvents:!events.length,calTitle:fmtDay(first,{month:"long",year:"numeric"}),calDays:["ن","ث","ر","خ","ج","س","ح"].map(l=>({l})),cells,calPrev:()=>set({v2cal:shiftYm(-1)}),calNext:()=>set({v2cal:shiftYm(1)}),
      eventsLine:events.length?countWord(events.length)+" جاية":"مفيش مواعيد جاية",
      isEvents:true,isSettings:false,events,newEvent:act(()=>H.eventEditor()),
      alerts,noAlerts:!alerts.length,alertCount:all.length?all.length+" تنبيه":"مفيش",
      notifText:!ns?"بنتأكد من حالة الإشعارات على الجهاز ده…":ns.ready?"الإشعارات شغالة على الجهاز ده":ns.requiresInstall?"ثبّت التطبيق على الشاشة الرئيسية عشان الإشعارات توصلك":ns.enabled?"الإشعارات مفعّلة بس محتاجة مراجعة":"الإشعارات مش مفعّلة على الجهاز ده",
      notifDot:ns&&ns.ready?"#2E7D5B":"var(--bad)",
      toggles:[{l:"إشعارات الحصص",d:leads.length?leadsText(leads):"تنبيه قبل كل حصة",
        on:String(!!(ns&&ns.enabled)),flip:act(()=>H.notificationSettings()),
        track:ns&&ns.enabled?"background:var(--ink);justify-content:flex-end":"background:var(--line);justify-content:flex-start",knob:""}],
      leads:[...new Set(H.leadOptions().concat(leads))].sort((a,b)=>a-b).map(m=>{const on=leads.includes(m);return {x:LEAD_CHIP(m),sel:String(on),pick:act(()=>H.notificationSettings()),
        st:on?"border:0;background:var(--ink);color:var(--on-ink)":"border:1px solid var(--line);background:var(--card);color:var(--text)"}}),
      tryTitle:nextLesson?("حصة "+nextLesson.name+(nextLesson.lead?" بعد "+BEFORE(nextLesson.lead):" بدأت")):"اختبار تنبيهات مواعيدي",
      trySub:nextLesson?h12(toMin(nextLesson.time))+" بتوقيتك":"لو وصلك الإشعار يبقى الجهاز جاهز",
      tryOn:!!st.v2try,
      tryIt:()=>H.testNotification().then(r=>{
        if(r==="ok"){set({v2try:true});toast("✓ اتبعت إشعار تجربة على الجهاز ده")}
        else if(r==="native"){}
        else if(r==="error"){set({v2try:false});toast("تعذّر إرسال الإشعار. راجع إعدادات المتصفح وحاول تاني")}
        else{toast("فعّل الإشعارات الأول من الإعدادات");setTimeout(()=>H.notificationSettings(),900)}
      })
    };
  }
  A.reminders=(c,d,H)=>H.ready()?remindersModel(c,H):null;
  A["desk-reminders"]=A.reminders;

  // ===== السجل والمحذوفات (موبايل + كمبيوتر) =====
  const agoText=ts=>{const days=Math.floor((Date.now()-Date.parse(ts))/864e5);return days<=0?"النهارده":days===1?"امبارح":days===2?"من يومين":days<=10?"من "+days+" أيام":"من "+days+" يوم"};
  function trashModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const toast=t=>{set({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>set({x_toast:""}),2600)};
    const loadTrash=()=>H.trashLoad().then(v=>set({v2tr:v,v2trErr:""})).catch(()=>set({v2tr:[],v2trErr:"مقدرناش نحمّل المحذوفات. اتأكد من النت."}));
    const loadHist=()=>H.historyLoad().then(v=>set({v2hi:v,v2hiErr:""})).catch(()=>set({v2hi:[],v2hiErr:"مقدرناش نحمّل السجل دلوقتي."}));
    if(!c.__trLoad){c.__trLoad=true;loadTrash();loadHist()}
    const tab=st.t||"trash",isTrash=tab==="trash";
    const F=[["all","الكل"],["lesson","حصص"],["student","طلاب"],["world_zone","ساعات"]];
    const f=F.some(x=>x[0]===st.f)?st.f:"all";
    let rows=[];
    if(isTrash){
      rows=(st.v2tr||[]).filter(it=>f==="all"||it.kind===f).map(it=>{
        const left=Math.max(0,30-Math.floor((Date.now()-Date.parse(it.deletedAt))/864e5));
        const busy=st.v2busy===it.token,armed=st.v2pc===it.token;
        return {kindL:it.kind==="student"?"طالب":it.kind==="world_zone"?"ساعة":"حصة",name:it.label,ago:agoText(it.deletedAt),left:left===0?"النهارده":left===1?"يوم واحد":left===2?"يومين":left+(left<=10?" أيام":" يوم"),leftW:Math.round(left*100/30)+"%",leftBg:left<=5?"var(--bad)":"var(--gold)",
          i:it.kind==="student"?avatarFor(it.recordId)+".webp":it.kind==="world_zone"?"icon-self.svg":(it.payload&&it.payload.studentType==="group"?"icon-group.svg":"icon-individual.svg"),
          t:(it.kind==="student"?"الطالب ":it.kind==="world_zone"?"ساعة ":"حصة ")+it.label,
          w:(it.kind==="student"?"اتحذف ":"اتحذفت ")+agoText(it.deletedAt)+" · فاضل "+left+" يوم",
          a:busy?"لحظة…":"استرجاع",busy:String(busy),del:true,purgeLabel:armed?"متأكد؟ دوس تاني للحذف":"حذف نهائي",ist:"background:var(--learn-bg);color:var(--learn)",
          act:()=>{if(st.v2busy)return;set({v2busy:it.token});H.trashRestore(it.token).then(ok=>{set({v2busy:null,v2tr:null});loadTrash();if(ok)toast("✓ اترجعت")}).catch(()=>set({v2busy:null}))},
          purge:()=>{if(st.v2busy)return;if(!armed){set({v2pc:it.token});clearTimeout(c.__pc);c.__pc=setTimeout(()=>set({v2pc:null}),4000);return}set({v2busy:it.token,v2pc:null});H.trashPurgeMany([it.token]).then(r=>{set({v2busy:null});loadTrash();toast(r.done?"✓ اتحذفت نهائيًا":"ما اتحذفتش. اتأكد من النت وجرّب تاني")}).catch(()=>set({v2busy:null}))}};
      });
    }else{
      rows=(st.v2hi||[]).map(h=>{
        const icon=/^إضافة/.test(h.title)?"hist-add.svg":/^حذف/.test(h.title)?"hist-restore.svg":/حالة/.test(h.title)?"hist-attend.svg":"hist-edit.svg";
        const armed=st.v2hc===h.id,busy=st.v2busy===h.id;
        return {name:h.title,detail:h.detail,ago:agoText(h.at),i:icon,t:h.title,w:h.detail+" · "+agoText(h.at),a:busy?"لحظة…":armed?"متأكد؟ دوس تاني":"ارجع له",busy:String(busy),del:false,purgeLabel:"",
          ist:"background:var(--soft);color:var(--brand)",purge:()=>{},
          act:()=>{
            if(st.v2busy)return;
            if(!armed){set({v2hc:h.id});clearTimeout(c.__hc);c.__hc=setTimeout(()=>set({v2hc:null}),4000);return}
            set({v2busy:h.id,v2hc:null});
            H.historyRestore(h.id).then(ok=>{set({v2busy:null});if(ok){toast("✓ رجعنا الجدول لقبل التغيير ده");loadHist()}else toast("مقدرناش نرجع التغيير، جرّب تاني")});
          }};
      });
    }
    // «احذف الكل»: بيمسح اللي ظاهر بالفلتر الحالي، بعد نافذة تأكيد فيها العدد
    const inView=isTrash?(st.v2tr||[]).filter(it=>f==="all"||it.kind===f):[];
    const WORDS={lesson:["حصة واحدة","حصتين","حصص","حصة"],student:["طالب واحد","طالبين","طلاب","طالب"],world_zone:["ساعة واحدة","ساعتين","ساعات","ساعة"]};
    const wordOf=(k,n)=>{const w=WORDS[k];return n===1?w[0]:n===2?w[1]:n+" "+(n<=10?w[2]:w[3])};
    const parts=["lesson","student","world_zone"].map(k=>[k,inView.filter(it=>it.kind===k).length]).filter(x=>x[1]).map(([k,n])=>wordOf(k,n));
    const wipe=()=>{
      if(st.v2busy||!inView.length)return;
      set({v2busy:"all"});
      H.trashPurgeMany(inView.map(it=>it.token)).then(r=>{
        set({v2busy:null,v2all:false,v2tr:null});loadTrash();
        toast(r.failed?"اتحذف "+r.done+"، و"+r.failed+" لسه موجودين. جرّب تاني":"✓ اتحذفوا نهائيًا");
      }).catch(()=>set({v2busy:null,v2all:false}));
    };
    const loading=isTrash?!st.v2tr:!st.v2hi;
    const err=!loading&&!!(isTrash?st.v2trErr:st.v2hiErr);
    return {isHist:!isTrash,hasRows:!!rows.length,
      canWipe:inView.length>0,wipeLabel:f==="all"?"احذف الكل":"احذف كل ال"+{lesson:"حصص",student:"طلاب",world_zone:"ساعات"}[f],
      wipeAsk:()=>set({v2all:true}),wipeOpen:!!st.v2all&&inView.length>0,wipeCancel:()=>{if(st.v2busy!=="all")set({v2all:false})},wipe,
      wipeTitle:"تحذف "+parts.join(" و")+" نهائيًا؟",wipeGo:st.v2busy==="all"?"بيتحذف…":"احذف نهائيًا",
      isTrash,rows,none:!rows.length&&!err,failed:!rows.length&&err,
      failText:(isTrash?st.v2trErr:st.v2hiErr)||"",
      retry:act(()=>{if(isTrash){set({v2tr:null,v2trErr:""});loadTrash()}else{set({v2hi:null,v2hiErr:""});loadHist()}}),
      noneText:loading?"بنحمّل…":isTrash?(st.v2trErr||"مفيش حاجة محذوفة هنا"):(st.v2hiErr||"مفيش تعديلات متسجلة لسه"),
      foot:isTrash?"المحذوفات بتتمسح لوحدها بعد 30 يوم":"تقدر ترجع الجدول لحالته قبل أي تعديل من دول",
      tabs:[["trash","المحذوفات"],["hist","سجل التعديلات"]].map(([k,l])=>({l,sel:String(tab===k),pick:()=>set({t:k}),st:tab===k?"background:var(--card);color:var(--brand)":"background:transparent;color:var(--muted)"})),
      // نوع مفيهوش حاجة مالوش زرار، ولو كله نوع واحد مفيش داعي للتصفية
      hasFilters:F.filter(([k])=>k!=="all"&&(st.v2tr||[]).some(it=>it.kind===k)).length>1||f!=="all",
      filters:F.filter(([k])=>k==="all"||k===f||(st.v2tr||[]).some(it=>it.kind===k)).map(([k,l])=>({l:l+(st.v2tr?" · "+st.v2tr.filter(it=>k==="all"||it.kind===k).length:""),sel:String(f===k),pick:()=>set({f:k,v2all:false}),st:f===k?"border:0;background:var(--ink);color:var(--on-ink)":"border:1px solid var(--line);background:var(--card);color:var(--text)"}))};
  }
  A.trash=(c,d,H)=>H.ready()?trashModel(c,H):null;
  A["desk-trash"]=A.trash;

  // ===== النسخ والمزامنة + تثبيت التطبيق =====
  function backupModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const toast=t=>{set({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>set({x_toast:""}),3000)};
    const si=H.syncInfo();
    const last=H.lastBackup();
    const pw1=st.pw1||"",pw2=st.pw2||"";
    return {
      xToast:st.x_toast||"",xToastOn:!!st.x_toast,
      syncTitle:si.state==="error"?"محتاج مراجعة":si.state==="saving"?"بيتحفظ دلوقتي…":"متزامن",
      syncSub:si.text||"كل تعديلاتك محفوظة في حسابك",
      // زرار «حاول تاني» بيظهر بس لو المزامنة فيها مشكلة؛ غير كده كل حاجة بتتحدث لوحدها
      showRetry:si.state==="error",
      refresh:async()=>{
        toast("بنحدّث من حسابك…");
        let ok=false;
        try{ok=await H.refreshCloud()}catch{}
        toast(ok?"✓ اتحدّث":"تعذّر تحديث الجدول. راجع الاتصال وحاول تاني");
      },
      restoreFile:act(()=>H.go("restore-flow")),
      lastBackup:last?"آخر نسخة من الجهاز ده: "+fmtDay(new Date(last).toISOString().slice(0,10),{weekday:"long",day:"numeric",month:"long"}):"لسه ما نزّلتش نسخة من الجهاز ده",
      hasConflict:si.conflict,conflictOpen:act(()=>H.go("sync-conflict")),
      exp:false,openExp:()=>H.go("backup-export"),closeExp:()=>set({e:false,pw1:"",pw2:"",pwErrText:""}),
      pw1,pw2,pw1Set:e=>set({pw1:e.target.value,pwErrText:""}),pw2Set:e=>set({pw2:e.target.value,pwErrText:""}),
      pwErr:!!st.pwErrText,pwErrText:st.pwErrText||"",
      dlBusy:String(!!st.dlBusy),dlLabel:st.dlBusy?"بنجهّز الملف…":"تنزيل الملف",
      download:()=>{
        if(st.dlBusy)return;
        if(pw1.length<12){set({pwErrText:"استخدم 12 حرف على الأقل"});return}
        if(pw1.length>1024){set({pwErrText:"كلمة السر طويلة قوي"});return}
        if(pw1!==pw2){set({pwErrText:"الكلمتين مش زي بعض"});return}
        set({dlBusy:true});
        H.encryptedBackup(pw1).then(r=>{
          set({dlBusy:false,e:!r.ok,pw1:r.ok?"":pw1,pw2:r.ok?"":pw2});
          if(r.ok)toast(r.warnings?"✓ نزلت النسخة، بس "+r.warnings+" صورة مدخلتش فيها":"✓ نزلت النسخة. احفظها في مكان آمن");
          else set({pwErrText:r.reason==="crypto"?"التشفير مش متاح في المتصفح ده":r.reason==="busy"?"في نسخة بتتجهز دلوقتي":"مقدرناش نجهّز النسخة. اتأكد من النت"});
        });
      }
    };
  }
  A.backup=(c,d,H)=>H.ready()?backupModel(c,H):null;
  A["desk-backup"]=A.backup;
  function installModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const info=H.apkInfo();
    const hour=Number(H.nowTime().slice(0,2));
    const nm=(H.userName()||"").trim().split(/\s+/).filter(Boolean),first=nm.slice(0,/^عبد$/.test(nm[0]||"")?2:1).join(" ");
    const iosLike=/iPhone|iPad|iPod/i.test(navigator.userAgent);
    const tab=st.v2t||(iosLike?"ios":"and");
    return {
      xToast:st.x_toast||"",xToastOn:!!st.x_toast,
      dateText:fmtDay(H.today(),{weekday:"long",day:"numeric",month:"long"}),
      greet:(hour<12?"صباح الخير":"مساء الخير")+(first?"، "+first:""),
      dismiss:()=>H.back(),
      apkVersion:info.native?"التطبيق متثبت على الجهاز ده":(info.version?"\u2066"+info.version+"\u2069":"آخر إصدار"),
      download:()=>{if(info.native){return}try{window.open(info.href,"_blank","noopener")}catch{}},
      sheet:st.s!==false,open:()=>set({s:true}),
      isAndroid:tab==="and",isIphone:tab==="ios",
      tabs:[["and","أندرويد"],["ios","آيفون"]].map(([k,l])=>({l,sel:String(tab===k),pick:()=>set({v2t:k}),st:tab===k?"background:var(--card);color:var(--brand)":"background:transparent;color:var(--muted)"}))
    };
  }
  A.install=(c,d,H)=>H.ready()?installModel(c,H):null;
  A["desk-install"]=A.install;

  // ===== الحساب والأدوات (موبايل + كمبيوتر) =====
  // اللون والوضع المحفوظين على الجهاز (نفس مفتاح rdSetTheme في ملفات التصميم)؛ من غيرهم الشاشة بتعلّم أول لون و«زي الجهاز» دايمًا
  function savedTheme(c,d){
    if(c.__v2theme)return;
    c.__v2theme=true;
    let p={};try{p=JSON.parse(localStorage.getItem("mawaeidi.theme")||"{}")||{}}catch{}
    const st=c.state||{},patch={};
    const i=(d&&Array.isArray(d.themes)?d.themes:[]).findIndex(t=>t&&t.name===p.name);
    if(st.theme==null&&i>=0)patch.theme=i;
    if(st.mode==null)patch.mode=["light","dark","auto"].includes(p.mode)?p.mode:"light";
    if(Object.keys(patch).length)queueMicrotask(()=>{try{c.setState(patch)}catch{}});
  }
  const sndOn=()=>{try{return localStorage.getItem("mawaeidi.v2.sounds")!=="0"}catch{return true}};
  function accountModel(c,H,d){
    savedTheme(c,d);
    const st=c.state||{},set=o=>c.setState(o);
    const toast=t=>{set({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>set({x_toast:""}),3000)};
    const today=H.today(),month=today.slice(0,7);
    let n=0,mins=0;
    const dim=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();
    for(let d=1;d<=dim;d++){const key=month+"-"+pad(d);
      H.occurrences(key).forEach(o=>{if(o.lesson.type!=="teach"||H.inactive(o))return;const s=H.status(o);if(s==="cancelled_unpaid"||s==="rescheduled")return;n++;mins+=o.duration||o.lesson.duration||60});}
    const studs=H.students();
    const active=H.studentsReady()?studs.filter(x=>!PAUSED.has(x.status)).length:new Set(H.lessons().filter(L=>L.type==="teach").map(L=>nrm(L.name))).size;
    const si=H.syncInfo(),ns=H.notifState();
    const {base}=H.worldInfo();
    const be=H.zoneEntry(base),off=H.zoneOffset(base);
    const last=H.lastBackup();
    let next=null;for(let k=0;k<2&&!next;k++){next=H.occurrences(H.addDays(today,k)).find(o=>!H.inactive(o)&&!H.started(o))||null}
    const apk=H.apkInfo();
    const go=name=>act(()=>H.go(name));
    return {
      xToast:st.x_toast||"",xToastOn:!!st.x_toast,
      nameDraft:st.v2name!=null?st.v2name:H.userName(),nameType:e=>set({v2name:e.target.value}),
      xSaveName:()=>{const v=String(st.v2name!=null?st.v2name:H.userName()).trim();if(v.length<2||v.length>65){toast("اكتب اسم من حرفين لـ 65 حرف");return}
        H.saveName(v).then(r=>{toast(r.ok?"✓ اتحفظ الاسم":(r.text||"مقدرناش نحفظ الاسم"));if(r.ok)set({v2name:null})})},
      hasPhoto:!!H.avatarUrl?.(),
      xPhoto:()=>{H.pickAvatar();toast("اختار صورة من جهازك")},
      xPhotoDel:()=>{Promise.resolve(H.removeAvatar()).then(()=>{const m=H.accountMessage();if(m.text)toast(m.text)})},
      roleLine:(H.isAdmin()?"مدير":"معلّم")+" · "+(si.state==="error"?"محتاج مراجعة المزامنة":si.state==="saving"?"بيتحفظ دلوقتي":"متزامن"),
      mLessons:String(n),mHours:String(Math.round(mins/60)),mStudents:String(active),
      pvNext:next?iso(lessonTitle(next.lesson))+" · "+h12(toMin(next.time)):"مفيش حصة جاية",
      notifSub:!ns?"بنتأكد…":(ns.leads&&ns.leads.length?leadsText(ns.leads)+" · ":"")+(ns.ready?"مفعّلة":"مش مفعّلة على الجهاز ده"),
      baseZoneText:((be&&(CITY_AR[base]||be.city||be.country))||base)+" (UTC"+(off>=0?"+":"−")+Math.floor(Math.abs(off)/60)+(Math.abs(off)%60?":"+pad(Math.abs(off)%60):"")+")",
      lastBackupText:last?"آخر نسخة: "+fmtDay(new Date(last).toISOString().slice(0,10),{weekday:"long",day:"numeric",month:"long"}):"لسه ما نزّلتش نسخة من الجهاز ده",
      appVersion:apk.native?"التطبيق متثبت":(apk.version?"الإصدار \u2066"+apk.version.split(" · ")[0]+"\u2069":"آخر إصدار"),
      rd:"true",rdTrack:"background:var(--ink);justify-content:flex-end",
      toggleRd:act(()=>{if(st.v2rd){H.oldUI()}else{set({v2rd:true});toast("دوس تاني عشان ترجع للشكل القديم على الجهاز ده");clearTimeout(c.__rdT);c.__rdT=setTimeout(()=>set({v2rd:false}),4000)}}),
      snd:String(sndOn()),sndSub:sndOn()?"للحضور والحفظ والحذف بس":"مقفولة على الجهاز ده",
      sndTrack:sndOn()?"background:var(--ink);justify-content:flex-end":"background:var(--line);justify-content:flex-start",
      toggleSnd:act(()=>{const v=!sndOn();try{localStorage.setItem("mawaeidi.v2.sounds",v?"1":"0")}catch{}set({v2snd:v})}),
      goReminders:go("reminders"),goNotif:go("notif-settings"),hasPhoto:!!(H.avatarUrl&&H.avatarUrl()),goWorld:go("world"),goBackup:go("backup"),goRestore:act(()=>H.go("restore-flow")),
      goTrash:go("trash"),goInstall:go("install"),changePw:act(()=>H.go("account-security")),goAdmin:go("admin-m"),
      logoutLabel:st.v2out?"دوس تاني عشان تخرج":"تسجيل الخروج",
      logout:act(()=>{if(st.v2out){H.logout()}else{set({v2out:true});clearTimeout(c.__outT);c.__outT=setTimeout(()=>set({v2out:false}),4000)}})
    };
  }
  A["account-m"]=(c,d,H)=>H.ready()?accountModel(c,H,d):null;
  A.account=A["account-m"];

  // ===== الشهر (موبايل + كمبيوتر) =====
  const MONTHS=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
  const CANCEL_TXT={paid:"مدفوعة",unpaid:"من غير دفع"};
  function monthModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const today=H.today();
    const ym=st.v2m||today.slice(0,7);
    const Y=Number(ym.slice(0,4)),M=Number(ym.slice(5,7));
    const dim=new Date(Date.UTC(Y,M,0)).getUTCDate();
    const lead=(new Date(Date.UTC(Y,M-1,1)).getUTCDay()+6)%7; // الأسبوع بيبدأ الاتنين زي باقي الجدول
    const key=n=>ym+"-"+pad(n);
    const days={};let total=0,mins=0,held=0,counted=0;const cancelled=[];
    for(let n=1;n<=dim;n++){
      const k=key(n),list=H.occurrences(k);
      const active=list.filter(o=>!H.inactive(o));
      days[n]={all:list,active,cancel:false};
      active.forEach(o=>{total++;if(o.lesson.type==="teach")mins+=o.duration||o.lesson.duration||60});
      U.attendanceHistory(H,k,list).forEach(o=>{
        const mark=U.attendance(H,o);
        if(U.countedOutcome(mark)){counted++;if(mark==="present")held++}
        if(CANCEL_TXT[mark]){
          days[n].cancel=true;
          cancelled.push({d:fmtDay(k,{weekday:"long"})+" "+n,n:iso(lessonTitle(o.lesson))+" · "+h12(toMin(o.time)),s:CANCEL_TXT[mark]});
        }
      });
    }
    const selN=st.v2d&&st.v2d<=dim?st.v2d:(today.slice(0,7)===ym?Number(today.slice(8,10)):1);
    const todayN=today.slice(0,7)===ym?Number(today.slice(8,10)):-1;
    const events=H.eventsList?.()||[],eventDays=new Set(events.map(e=>e.date));
    // اللي مكتوب جوه خانة اليوم على الكمبيوتر: لحد 3 سطور، والباقي «+ كام»
    const cellItems=n=>{
      const k=key(n),own=events.filter(e=>e.date===k).map(e=>({s:e.time||"",t:e.time?h12(toMin(e.time)):"",n:e.title||"موعد",tip:"موعد شخصي",cls:"mon-l ev",open:ev=>{stop(ev);set({v2d:n})}}));
      const list=days[n].all.map(o=>{const off=H.inactive(o),ended=H.ended(o),wait=o.lesson.type==="teach"&&(o.lesson.studentType==="group"?!!H.rollWaiting?.(o):!!H.awaiting?.(o));
        return {s:o.time,t:h12(toMin(o.time)).replace(":00",""),n:shortTitle(o.lesson),tip:iso(lessonTitle(o.lesson))+" · "+h12(toMin(o.time))+(off?" · "+U.labelFor(H,o):wait?" · مستنية تسجيل":""),
          cls:"mon-l"+(off?" off":o.lesson.type==="learn"?" learn":"")+(wait?" wait":ended&&!off?" past":""),open:ev=>{stop(ev);openStatus(H,o)()}}});
      const all=list.concat(own).sort((a,b)=>a.s<b.s?-1:a.s>b.s?1:0);
      return {items:all.length>3?all.slice(0,2):all,more:all.length>3?"+ "+(all.length-2)+" كمان":""};
    };
    const cells=[];
    for(let i=0;i<Math.ceil((lead+dim)/7)*7;i++){
      const n=i-lead+1;
      if(n<1||n>dim){cells.push({n:"",dots:[],items:[],more:"",cls:"mon-c none",st:"background:transparent;cursor:default",pick:()=>{},aria:"",sel:"false"});continue}
      const cnt=days[n].active.length,sel=selN===n,past=todayN>0?n<todayN:key(n)<today;
      // على الموبايل: نقطة لكل حصة (لحد 4)، وأحمر للملغية ودهبي للموعد الشخصي
      const dots=Array.from({length:Math.min(4,cnt)},()=>({c:sel?"var(--on-ink)":past?"color-mix(in srgb,var(--ink) 40%,var(--card))":"var(--brand)"}));
      if(days[n].cancel)dots.push({c:sel?"#FFB4AB":"var(--bad)"});
      if(eventDays.has(key(n)))dots.push({c:sel?"#FFD38A":"var(--gold)"});
      cells.push({n,dots,...cellItems(n),cls:"mon-c"+(sel?" sel":"")+(n===todayN?" today":""),sel:String(sel),aria:(eventDays.has(key(n))?"موعد، ":"")+n+" "+MONTHS[M-1]+"، "+(cnt?countAr(cnt):"مفيش حصص"),
        pick:()=>set({v2d:n}),
        st:sel?"background:var(--ink);color:var(--on-ink)":n===todayN?"background:var(--learn-bg);color:var(--brand);box-shadow:inset 0 0 0 1.5px var(--gold)":
          "background:"+(cnt?"color-mix(in srgb,var(--soft) "+(past?45:80)+"%,var(--card))":"transparent")+";color:"+(past?"var(--muted)":"var(--text)")});
    }
    const selKey=key(selN);
    const agenda=days[selN].all.slice().sort((a,b)=>a.time<b.time?-1:1).map(o=>{
      const raw=H.rawStatus(o),inactive=H.inactive(o),ended=H.ended(o),started=H.started(o);
      const pending=ended&&raw==="default"&&!H.autoDone?.(o)&&o.lesson.type==="teach"&&(o.lesson.studentType!=="group"||!!H.rollWaiting?.(o));
      const s=inactive?U.labelFor(H,o):raw==="free"?"مجانية":pending?"مستنية تسجيل":autoCounted(H,o)?"اتحسبت لوحدها":ended?"تمت":started?"دلوقتي":"قادمة";
      return {t:h12(toMin(o.time)),n:lessonTitle(o.lesson),s,open:openStatus(H,o),
        st:started&&!ended?"border-color:var(--ink);box-shadow:0 6px 14px color-mix(in srgb,var(--ink) 14%,transparent)":"",
        bst:ended||inactive?"background:var(--soft);color:var(--brand)":"background:var(--learn-bg);color:var(--learn)"}});
    const weeks=[];
    for(let w=0;w<Math.ceil((lead+dim)/7);w++){
      const ds=[];let tot=0;
      for(let k=0;k<7;k++){const n=w*7+k-lead+1,inM=n>=1&&n<=dim,cnt=inM?days[n].active.length:0;tot+=cnt;
        ds.push({n:inM?n:"",aria:inM?n+" "+MONTHS[M-1]:"",pick:()=>{if(inM)set({v2d:n,v:"grid"})},bar:"height:"+(cnt?8+Math.min(cnt,6)*9:3)+"px;background:"+(n===todayN?"var(--gold)":cnt?"var(--ink)":"var(--line)")})}
      const f=Math.max(1,w*7-lead+1),t=Math.min(dim,w*7-lead+7);
      weeks.push({t:f+"–"+t+" "+MONTHS[M-1],sum:countAr(tot).replace("مفيش حصص","0 حصة"),days:ds,st:todayN>=f&&todayN<=t?"border-color:var(--ink)":""});
    }
    const shift=dlt=>()=>{const d=new Date(Date.UTC(Y,M-1+dlt,1));set({v2m:d.getUTCFullYear()+"-"+pad(d.getUTCMonth()+1),v2d:null})};
    const cnt=agenda.length;
    return {addDate:selKey,...U.appointments(H,[selKey]),monthTitle:MONTHS[M-1]+" "+Y,prevMonth:shift(-1),nextMonth:shift(1),
      mCount:String(total),mHours:Math.round(mins/60)+" س",mCancel:String(cancelled.length),mRate:counted?Math.round(held*100/counted)+"%":"—",hasRate:counted>0,hasCancelled:cancelled.length>0,
      notThisMonth:todayN<0,thisMonth:()=>set({v2m:null,v2d:null}),
      cancelTitle:"الحصص الملغاة · "+MONTHS[M-1],cancelled,noCancelled:!cancelled.length,
      cells,agenda,noLessons:!cnt,weeks,
      selTitle:(selKey===today?"النهارده، ":"")+selN+" "+MONTHS[M-1],selSum:cnt?countAr(cnt):eventDays.has(selKey)?"مواعيد شخصية":"راحة",
      addOnDay:e=>{if(e&&e.preventDefault)e.preventDefault();H.go("add",{d:selKey})}};
  }
  A.month=(c,d,H)=>H.ready()?monthModel(c,H):null;
  A["desk-month"]=A.month;

  // ===== تقرير الحضور (موبايل + كمبيوتر) =====
  const ATT_NAME={present:"حضر",absent:"غاب",excused:"بعذر"};
  const timesAr=n=>n===1?"مرة":n===2?"مرتين":n+" مرات";
  const csvCell=v=>{v=String(v==null?"":v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const escH=v=>String(v==null?"":v).replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[ch]);
  function reportModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const toast=t=>{set({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>set({x_toast:""}),2800)};
    const today=H.today();
    const months=[];for(let i=0;i<5;i++){const d=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7))-1-i,1));months.push(d.getUTCFullYear()+"-"+pad(d.getUTCMonth()+1))}
    const mi=Math.min(st.v2mi||0,4),ym=months[mi];
    const Y=Number(ym.slice(0,4)),M=Number(ym.slice(5,7)),dim=new Date(Date.UTC(Y,M,0)).getUTCDate();
    const month=groupMonth(c,H,ym),att=month.rows;
    const reportReady=!month.loading&&!month.failed;
    const resolve=studentResolver(H.students());
    // الحصص الفردية من الجدول
    let done=0,abs=0,canc=0;
    const indiv=new Map(),completedGroups=new Set();
    for(let n=1;n<=dim;n++){
      const k=ym+"-"+pad(n);if(k>today)break;
      U.attendanceHistory(H,k).forEach(o=>{
        if(o.lesson.type!=="teach")return;
        const raw=H.rawStatus(o);
        const mark=U.attendance(H,o);
        if(CANCEL_TXT[mark])canc++;
        if(!H.ended(o)&&!CANCEL_TXT[mark])return;
        const automatic=raw==="default"&&H.autoDone?.(o);
        if(raw==="completed"||raw==="free"||automatic){
          done++;
          if(o.lesson.studentType==="group")completedGroups.add(JSON.stringify([o.lesson.id,k,o.time.slice(0,5)]));
        }
        if(o.lesson.studentType==="group"||mark==="rescheduled")return;
        if(!indiv.has(o.lesson.id))indiv.set(o.lesson.id,{lesson:o.lesson,held:0,total:0,abs:0,canc:0,rows:[]});
        const e=indiv.get(o.lesson.id);
        if(CANCEL_TXT[mark])e.canc++;
        if(U.countedOutcome(mark))e.total++;
        if(mark==="present")e.held++;
        if(mark==="absent"){e.abs++;abs++}
        e.rows.push({when:k+o.time,d:fmtDay(k,{weekday:"long"})+" "+n,t:o.lesson.notes?o.lesson.notes.slice(0,40):"—",r:U.outcomeText[mark]||(raw==="free"?"مجانية":automatic?"اتحسبت لوحدها":"مستنية تسجيل"),taught:!!(automatic||raw==="free"||mark==="present"),note:o.record?.note||""});
      });
    }
    // المجموعات من كشوف الحضور
    const persons=new Map(),groupsOut=[];
    att.forEach(g=>{
      let pr=0,tot=0;
      for(const r of g.records){
        const slot=JSON.stringify([g.lessonId,r.session_date,(r.session_time||"").slice(0,5)]);
        if(!completedGroups.has(slot)&&r.students?.length&&r.students.every(x=>ATT_NAME[x.status])){done++;completedGroups.add(slot)}
      }
      g.records.forEach(r=>(Array.isArray(r.students)?r.students:[]).forEach(x=>{
        if(!x||!ATT_NAME[x.status])return;
        tot++;if(x.status==="present")pr++;if(x.status==="absent")abs++;
        const person=resolve(x,g);
        const key=person?"s:"+person.id:"g:"+JSON.stringify([g.lessonId,x.id||x.name]);
        if(!persons.has(key))persons.set(key,{name:x.name,face:U.face(x.name,person?.id||x.id||x.name,person?.photo_url),group:g.name,pr:0,ab:0,ex:0,rows:[]});
        const p=persons.get(key);p[x.status==="present"?"pr":x.status==="absent"?"ab":"ex"]++;
        p.rows.push({when:r.session_date+(r.session_time||""),d:fmtDay(r.session_date,{weekday:"long"})+" "+Number(r.session_date.slice(8,10)),t:r.topic||"—",r:ATT_NAME[x.status],note:x.note||""});
      }));
      groupsOut.push({id:g.lessonId,n:/^(?:ال)?مجموع/.test(g.name||"")?g.name:"مجموعة «"+g.name+"»",pr,tot});
    });
    // حرف الاسم (أو صورة الطالب المرفوعة) زي باقي الموقع
    const lessonFace=L=>{const s=resolve({name:L.name,student_id:L.studentIds?.[0]||L.student_id});return U.face(L.name,s?.id||L.id,s?.photo_url)};
    // النسبة بتظهر لو فيه حضور متسجل بس، وغير كده بنقول اتدرس كام حصة من غير «0%»
    const rate=(held,total)=>({has:total>0,p:total?Math.round(held*100/total):0,pct:total?Math.round(held*100/total)+"%":""});
    const taughtText=n=>n?countAr(n)+" اتدرست":"";
    const studs=[...indiv.values()].map(e=>({n:lessonTitle(e.lesson),face:lessonFace(e.lesson),...rate(e.held,e.total),c:e.total?e.held+" من "+e.total:taughtText(e.rows.filter(r=>r.taught).length)}))
      .concat(groupsOut.map(g=>({n:g.n,face:U.face(g.n,g.id,"",true),...rate(g.pr,g.tot),c:g.tot?g.pr+" من "+g.tot:"لسه مفيش كشوف"}))).filter(x=>x.c)
      .sort((a,b)=>b.has-a.has||b.p-a.p||a.n.localeCompare(b.n,"ar"));
    const combined=new Map();
    function include(k,l,rows,held,total,ab,cancelled,face){
      if(!combined.has(k))combined.set(k,{k,l,face,rows:[],held:0,total:0,ab:0,canc:0});
      const e=combined.get(k);
      e.rows.push(...rows);e.held+=held;e.total+=total;e.ab+=ab;e.canc+=cancelled;
    }
    for(const e of indiv.values()){
      const s=resolve({name:e.lesson.name,student_id:e.lesson.studentIds?.[0]||e.lesson.student_id});
      include(s?"s:"+s.id:"i:"+e.lesson.id,lessonTitle(e.lesson),e.rows,e.held,e.total,e.abs,e.canc,lessonFace(e.lesson));
    }
    for(const [k,p] of persons)include(k,p.name,p.rows,p.pr,p.pr+p.ab+p.ex,p.ab,0,p.face);
    const people=[...combined.values()];
    people.forEach(p=>p.rows.sort((a,b)=>a.when.localeCompare(b.when)));
    const topAbs=people.filter(p=>p.ab>0).sort((a,b)=>b.ab-a.ab).slice(0,3).map(p=>({n:p.l,c:timesAr(p.ab)}));
    const tab=st.x_rep||"class";
    const selK=people.some(p=>p.k===st.v2ps)?st.v2ps:(people[0]&&people[0].k);
    const query=String(st.v2search||"");
    const normalizedQuery=nrm(query);
    const matches=people.filter(p=>nrm(p.l).includes(normalizedQuery));
    const sp=matches.find(p=>p.k===selK)||matches[0];
    if(tab==="student"){done=sp?.rows.filter(r=>r.taught||r.r===ATT_NAME.present).length||0;abs=sp?.ab||0;canc=sp?.canc||0}
    const incNotes=st.v2notes!==false;
    const monthLabel=MONTHS[M-1]+" "+Y;
    const rows=sp?sp.rows.slice().reverse().map(r=>({d:r.d,t:incNotes&&r.note?r.t+" · "+r.note:r.t,r:r.r})):[];
    const exportRows=()=>tab==="student"&&sp?[["التاريخ","الموضوع","النتيجة"]].concat(sp.rows.map(r=>[r.d,incNotes&&r.note?r.t+" · "+r.note:r.t,r.r]))
      :[["الاسم","النسبة","الحضور"]].concat(studs.map(x=>[x.n,x.pct||"—",x.c]));
    const title=tab==="student"&&sp?"تقرير حضور "+sp.l+" · "+monthLabel:"تقرير الحضور · "+monthLabel;
    const noStudent=()=>{if(!reportReady)return true;if(tab==="student"&&!sp){toast("اختار طالب الأول");return true}return false};
    const csv=()=>"\ufeff"+exportRows().map(r=>r.map(csvCell).join(",")).join("\r\n");
    const fname=ext=>("الحضور-"+(tab==="student"&&sp?sp.l:"الكل")+"-"+ym).replace(/[\\/:*?"<>|]/g,"-")+ext;
    return {
      months:months.map((m,i)=>({l:MONTHS[Number(m.slice(5,7))-1]+" "+m.slice(0,4),sel:String(mi===i),pick:()=>set({v2mi:i}),
        st:mi===i?"border:0;background:var(--ink);color:var(--on-ink)":"border:1px solid var(--line);background:var(--card);color:var(--text)"})),
      reportReady,reportError:month.failed,reportLoading:month.loading,reportRetry:month.retry,
      done:String(done),abs:String(abs),canc:String(canc),mName:MONTHS[M-1],
      // شهر مفيهوش ولا حصة متسجلة: نقول يعمل إيه بدل قوايم فاضية
      repEmpty:reportReady&&tab==="class"&&!studs.length&&!done&&!canc,repHas:!(reportReady&&tab==="class"&&!studs.length&&!done&&!canc),xRepClass:tab==="class"&&!(reportReady&&!studs.length&&!done&&!canc),xRepStudent:tab==="student",
      studs,topAbs,noTopAbs:reportReady&&!topAbs.length,
      searchText:query,onSearch:e=>set({v2search:e.target.value}),
      xRepStuds:(month.failed?[]:matches).map(p=>({l:p.l,sel:String(p===sp),pick:()=>set({v2ps:p.k}),
        st:p===sp?"background:var(--ink);color:var(--on-ink);border:1px solid var(--ink)":"background:var(--card);color:var(--text);border:1px solid var(--line)"})),
      rsFace:sp?sp.face:{},rsHas:!!sp,rsName:sp?sp.l:query?"مفيش طالب بالاسم ده":"مفيش طلاب الشهر ده",rsSub:sp?countAr(sp.rows.length).replace("مفيش حصص","0 حصة")+" الشهر ده":"",
      rsPct:sp&&sp.total?Math.round(sp.held*100/sp.total)+"%":"—",rsRows:rows,rsEmpty:!rows.length,
      incNotes,incToggle:e=>set({v2notes:!!(e&&e.target?e.target.checked:!incNotes)}),
      exCsv:()=>{if(noStudent())return;if(H.downloadFile(csv(),fname(".csv"),"text/csv;charset=utf-8"))toast("✓ نزل ملف CSV")},
      exXls:()=>{if(noStudent())return;if(H.downloadFile(csv(),fname("-excel.csv"),"text/csv;charset=utf-8"))toast("✓ نزل ملف يفتح في Excel")},
      exPdf:()=>{
        if(noStudent())return;
        const w=window.open("","_blank");if(!w){toast("اسمح بفتح نافذة جديدة عشان الطباعة");return}
        try{w.opener=null}catch{}
        const r=exportRows();
        w.document.open();
        w.document.write('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>'+escH(title)+'</title><style>body{font-family:system-ui,"IBM Plex Sans Arabic",sans-serif;padding:24px;color:#1b1b1d}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #ccc;padding:8px;text-align:right}th{background:#f2f2f2}.s{color:#555;font-size:13px}</style>'+
          '<h1>'+escH(title)+'</h1><p class="s">حصص تمت: '+done+' · غياب: '+abs+' · اتلغت: '+canc+'</p><table><thead><tr>'+r[0].map(x=>'<th>'+escH(x)+'</th>').join("")+'</tr></thead><tbody>'+
          r.slice(1).map(row=>'<tr>'+row.map(x=>'<td>'+escH(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></html>');
        w.document.close();w.focus();try{w.print()}catch{}
      }
    };
  }
  A["att-report"]=(c,d,H)=>H.ready()?reportModel(c,H):null;
  A["desk-report"]=A["att-report"];

  // ===== تسجيل الدخول (موبايل + كمبيوتر) =====
  function loginModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const hour=new Date().getHours();
    const go=()=>{
      if(st.lgBusy)return;
      const email=String(st.lgEmail||"").trim(),pw=String(st.lgPw||"");
      if(!email||!email.includes("@")){set({lgMsg:"اكتب بريد إلكتروني صحيح",lgErr:true});return}
      if(pw.length<6){set({lgMsg:"كلمة المرور 6 حروف على الأقل",lgErr:true});return}
      set({lgBusy:true,lgMsg:"بندخّلك…",lgErr:false});
      H.login(email,pw).then(r=>{set({lgBusy:false,lgPw:"",lgMsg:r.ok?"":(r.error?"البريد أو كلمة المرور مش صح":(r.text||"")),lgErr:!r.ok})})
        .catch(()=>set({lgBusy:false,lgMsg:"مقدرناش ندخّلك دلوقتي، اتأكد من النت",lgErr:true}));
    };
    return {greet:hour<12?"صباح الخير":"مساء الخير",
      email:st.lgEmail||"",emailSet:e=>set({lgEmail:e.target.value,lgMsg:""}),
      pw:st.lgPw||"",pwSet:e=>set({lgPw:e.target.value,lgMsg:""}),pwKey:e=>{if(e&&e.key==="Enter")go()},
      submit:go,busy:String(!!st.lgBusy),submitLabel:st.lgBusy?"لحظة…":"دخول",
      hasMsg:!!st.lgMsg,msg:st.lgMsg||"",msgColor:st.lgErr?"var(--bad)":"var(--muted)",
      forgot:()=>H.forgot()};
  }
  A.login=(c,d,H)=>loginModel(c,H);
  A["desk-login"]=A.login;

  // ===== لوحة الإدارة (موبايل + كمبيوتر): قراءة بس من نفس بيانات admin.html =====
  const CAIRO_KEY=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"});
  const cairoKey=ms=>CAIRO_KEY.format(new Date(ms));
  const msOf=v=>{const t=v?new Date(v).getTime():0;return Number.isFinite(t)?t:0};
  const durAr=sec=>{const m=Math.floor(Math.max(0,Number(sec)||0)/60);if(!m)return Number(sec)>0?"أقل من دقيقة":"0 د";const h=Math.floor(m/60),r=m%60;return h?h+" س"+(r?" "+r+" د":""):m+" د"};
  const agoAr=ms=>{if(!ms)return "مفيش زيارة";const e=Math.max(0,Date.now()-ms);
    // نفس كلام لوحة الإدارة على الكمبيوتر: «من ساعة»، «من ساعتين»، «أمس»…
    if(e<300000)return "نشط الآن";if(e<3600000)return "من "+Math.ceil(e/60000)+" دقيقة";
    if(e<86400000){const h=Math.floor(e/3600000);return h===1?"من ساعة":h===2?"من ساعتين":"من "+h+(h<=10?" ساعات":" ساعة")}
    if(e<7*86400000){const d=Math.floor(e/86400000);return d===1?"أمس":d===2?"من يومين":"من "+d+" أيام"}
    return fmtDay(cairoKey(ms),{day:"numeric",month:"long"})};
  const CLIENT_AR={android:"تطبيق أندرويد",ios:"تطبيق iOS",web:"الموقع"};
  function adminModel(c,H,desk){
    const st=c.state||{},set=o=>c.setState(o);
    const toast=t=>{set({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>set({x_toast:""}),2600)};
    const openOld=act(()=>H.openAdminOld());
    const base={openOld,xNewToggle:openOld,xNewSave:openOld,xDelToggle:openOld,xDelGo:()=>{},xDelOpen:false,xNewOpen:false,
      xToast:st.x_toast||"",xToastOn:!!st.x_toast};
    const empty={...base,users:[],onCount:"0",userCount:"0",bars:[],barsTotal:"",devices:[],appVer:"",
      sTotal:"…",sTotalSub:"",sActive:"…",sActiveSub:"",sToday:"…",sTodaySub:"",sTime:"…",sTimeSub:"",exportCsv:()=>{}};
    if(!H.isAdmin())return {...empty,updated:"اللوحة دي للمدير بس"};
    const r=H.adminUsage();
    if(!r)return {...empty,updated:"بنحمّل البيانات…"};
    if(!r.ok)return {...empty,updated:r.denied?"الحساب ده مالوش صلاحية الإدارة":"مقدرناش نقرا البيانات، اتأكد من النت",exportCsv:act(()=>{H.adminUsage(true);toast("بنحاول تاني…")})};
    const now=Date.now(),today=cairoKey(now),me=H.user()&&H.user().id;
    const keys=[];for(let i=29;i>=0;i--)keys.push(cairoKey(now-i*86400000));
    const in30=new Set(keys),daily=new Map(keys.map(k=>[k,0])),yesterday=keys[keys.length-2];
    const stats=new Map(r.users.map(u=>[u.id,{visits:0,today:0,secs:0,seen:0,activeToday:false}]));
    const dev=new Map();let periodVisits=0,periodSecs=0;
    for(const s of r.sessions){const rec=stats.get(s.user_id);if(!rec)continue;
      const seen=msOf(s.last_seen_at),start=msOf(s.started_at);
      if(seen>rec.seen)rec.seen=seen;if(seen&&cairoKey(seen)===today)rec.activeToday=true;
      if(!start)continue;const k=cairoKey(start);if(!in30.has(k))continue;
      const secs=Math.max(0,Number(s.active_seconds)||0);
      rec.visits++;rec.secs+=secs;if(k===today)rec.today++;
      daily.set(k,daily.get(k)+1);periodVisits++;periodSecs+=secs;
      const ct=CLIENT_AR[s.client_type]?s.client_type:"web";dev.set(ct,(dev.get(ct)||0)+1)}
    const all=[...stats.values()];
    const total=r.users.length,activeToday=all.filter(x=>x.activeToday).length;
    const visitsToday=daily.get(today)||0,visitsYest=daily.get(yesterday)||0;
    const month=today.slice(0,7),newThisMonth=r.users.filter(u=>{const t=msOf(u.created_at);return t&&cairoKey(t).slice(0,7)===month}).length;
    const last14=keys.slice(-14),max=Math.max(1,...last14.map(k=>daily.get(k)));
    const bars=last14.map((k,i)=>({h:Math.max(4,Math.round(daily.get(k)/max*100))+"%",bg:k===today?"var(--ink)":"var(--soft)",
      label:String(Number(k.slice(8))),delay:(0.2+i*0.03).toFixed(2)+"s"}));
    const sum14=last14.reduce((n,k)=>n+daily.get(k),0);
    const order=["android","web","ios"].filter(k=>dev.get(k));
    const devices=order.map((k,i)=>({label:CLIENT_AR[k],pct:Math.round(dev.get(k)/Math.max(1,periodVisits)*100)+"%",color:i===order.length-1&&order.length>1?"var(--gold)":"var(--ink)"}));
    const apk=H.apkInfo();
    const people=r.users.map(u=>({u,s:stats.get(u.id)})).sort((a,b)=>(b.u.id===me)-(a.u.id===me)||b.s.seen-a.s.seen);
    const users=people.map(({u,s})=>{const mine=u.id===me;
      const nm=String(u.name||"").trim()||String(u.email||"").split("@")[0]||"حساب";
      const on=mine,last=agoAr(s.seen);
      return {id:u.id,email:u.email||"",mine,name:nm,role:mine?"أنت · مدير":(u.email||""),last,visits:String(s.today),time:durAr(s.secs),
        i:nm.charAt(0),on:String(on),aria:"الشكل الجديد لحساب "+nm,
        av:mine?"var(--gold2)":"#DCE0E7",dot:last==="نشط الآن"?"var(--ink)":"#C3C9D3",
        track:on?"background:var(--ink);justify-content:flex-end":"background:#CBD1DA;justify-content:flex-start",knob:"",
        toggle:act(()=>{
          if(!mine){toast("باقي الحسابات لسه على الشكل القديم لحد ما تعتمده");return}
          if(st.v2adOff){H.oldUI()}else{set({v2adOff:true});toast("دوس تاني عشان ترجع للشكل القديم على الجهاز ده");clearTimeout(c.__adT);c.__adT=setTimeout(()=>set({v2adOff:false}),4000)}}),
        details:openOld}});
    const esc=v=>{let t=String(v==null?"":v);if(/^[=+@\-\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};
    const exportCsv=act(()=>{
      const rows=[["المستخدم","البريد الإلكتروني","زيارات اليوم","زيارات آخر 30 يوم","الوقت النشط بالدقائق","آخر زيارة"]]
        .concat(people.map(({u,s})=>[u.name||"",u.email||"",s.today,s.visits,Math.round(s.secs/60),s.seen?new Date(s.seen).toISOString():""]));
      if(H.downloadFile("﻿"+rows.map(x=>x.map(esc).join(",")).join("\r\n"),"mawaeidi-usage-"+today+".csv","text/csv;charset=utf-8"))toast("✓ نزل ملف CSV")});
    const d=new Date(r.at);
    return {...base,updated:"آخر تحديث "+h12(d.getHours()*60+d.getMinutes()),
      sTotal:String(total),sTotalSub:newThisMonth?"+"+newThisMonth+" هذا الشهر":"مفيش جديد الشهر ده",
      sActive:String(activeToday),sActiveSub:"من "+total+" حساب",
      sToday:String(visitsToday),sTodaySub:visitsToday>visitsYest?"أعلى من أمس":visitsToday<visitsYest?"أقل من أمس":"زي أمس",
      sTime:durAr(periodSecs),sTimeSub:periodVisits?"متوسط "+durAr(periodSecs/periodVisits)+" للزيارة":"مفيش زيارات",
      bars,barsTotal:sum14+" زيارة",devices,appVer:apk.version?"آخر إصدار للتطبيق: "+apk.version.split(" · ")[0]:"",
      users,onCount:String(users.filter(x=>x.on==="true").length),userCount:String(users.length),exportCsv};
  }
  A.admin=(c,d,H)=>H.ready()?adminModel(c,H,true):null;
  A["admin-m"]=(c,d,H)=>H.ready()?adminModel(c,H,false):null;
})();
