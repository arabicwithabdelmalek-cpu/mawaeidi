// محولات الشاشات: لكل شاشة دالة بتاخد قيم التصميم وترجّع نفس المفاتيح بالبيانات الحقيقية.
// V2A[اسم الشاشة] = (component, designValues, H) => ({...})
// الشاشة اللي مالهاش محول هنا لسه ما اتربطتش، والتطبيق بيفتح مكانها الشاشة القديمة (host.js → LEGACY).
(function(){
  const A=window.V2A=window.V2A||{};
  const pad=n=>String(n).padStart(2,"0");
  const toMin=t=>{const [h,m]=String(t||"0:0").split(":").map(Number);return h*60+(m||0)};
  const h12=(min,withPeriod=true)=>{min=((min%1440)+1440)%1440;const h=Math.floor(min/60),m=min%60;return ((h+11)%12+1)+":"+pad(m)+(withPeriod?(h<12?" ص":" م"):"")};
  const durText=d=>d===60?"ساعة":d===90?"ساعة ونص":d===120?"ساعتين":d===30?"نص ساعة":d+" د";
  const hm=min=>Math.floor(min/60)+":"+pad(min%60)+" س";
  const hmLong=min=>{const h=Math.floor(min/60),m=min%60;return ((h?h+" س":"")+(h&&m?" ":"")+(m?m+" د":""))||"0 د"};
  const countAr=n=>n===0?"مفيش حصص":n===1?"حصة واحدة":n===2?"حصتين":n<=10?n+" حصص":n+" حصة";
  const fmtDay=(key,opts)=>new Intl.DateTimeFormat("ar-EG",opts).format(new Date(key+"T12:00:00"));
  const lessonTitle=L=>(L.studentType==="group"&&!/^مجموع/.test(L.name||"")?"مجموعة «"+(L.name||"")+"»":(L.name||"بدون اسم"));
  const placeOf=L=>L.lessonSource==="center"&&L.centerName?L.centerName:(L.platform&&!/^https?:/i.test(L.platform)?L.platform:"");
  const ctxOf=o=>({lessonId:o.lesson.id,date:o.date,time:o.time,kind:o.kind,recordId:o.recordId});
  const openStatus=(H,o)=>()=>H.go("status",{l:o.lesson.id,d:o.date,t:o.time,kind:o.kind,recordId:o.recordId||""});
  const stop=e=>{if(e&&e.stopPropagation)e.stopPropagation()};
  window.V2U={pad,toMin,h12,durText,hm,hmLong,countAr,fmtDay,lessonTitle,placeOf,ctxOf,openStatus,stop};

  // ===== اليوم (موبايل: home، كمبيوتر: desktop) — نفس البيانات للاتنين =====
  function todayModel(c,H){
    const st=c.state||{};
    const today=H.today();
    const nowMin=toMin(H.nowTime());
    const sel=st.v2day||today;
    const isToday=sel===today;
    const clock=h12(nowMin);
    const hour=Math.floor(nowMin/60);
    const name=H.userName();
    const dateLabel=fmtDay(today,{weekday:"long"})+" "+Number(today.slice(8))+" "+fmtDay(today,{month:"long"});
    const shortName=name?name.split(/\s+/).slice(0,/^عبد$/.test(name.split(/\s+/)[0])?2:1).join(" "):"";
    const greeting=(hour<12?"صباح الخير":"مساء الخير")+(shortName?"، "+shortName:"");
    const initial=name?name.trim().replace(/^عبد\s*/,"ع").charAt(0):"م";

    // شريط الأسبوع (اثنين ← أحد)
    const names=["اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت","أحد"];
    const selDate=new Date(sel+"T12:00:00");
    const monday=H.addDays(sel,-((selDate.getDay()+6)%7));
    const days=names.map((label,i)=>{
      const key=H.addDays(monday,i);
      const busy=H.occurrences(key).some(o=>!H.inactive(o));
      const picked=key===sel,isT=key===today,past=key<today;
      return {name:label,num:String(Number(key.slice(8))),selected:String(picked),
        labelStyle:isT?"color:var(--brand);font-weight:700":"color:var(--muted)",
        style:picked?"background:var(--ink);color:var(--on-ink)":(!busy||past?"color:var(--muted)":"color:var(--text)")+(isT&&!picked?";box-shadow:inset 0 0 0 1.5px var(--ink)":""),
        dot:busy?(past?"#C3C9D3":"var(--gold)"):"transparent",
        pick:()=>c.setState({v2day:key,v2mark:null})};
    });

    const occ=H.occurrences(sel);
    const active=occ.filter(o=>!H.inactive(o));

    // الحصة الحالية أو القادمة (لليوم الحالي بس)
    let next=null,nextOngoing=false;
    if(isToday){
      next=active.find(o=>H.status(o)==="ongoing");
      if(next)nextOngoing=true;else next=active.find(o=>H.status(o)==="upcoming");
    }
    const tod=hour>=4&&hour<10?"dawn":hour<15?"noon":hour<19?"sunset":"night";
    const nextVals={hasNext:!!next,noNext:!next};
    if(next){
      const L=next.lesson,start=toMin(next.time),end=start+(L.duration||60);
      const secNow=nowMin*60+new Date().getSeconds();
      let left=nextOngoing?end*60-secNow:start*60-secNow;if(left<0)left=0;
      const h=Math.floor(left/3600),m=Math.floor(left%3600/60),sx=left%60;
      const zone=H.studentTime(next);
      const place=placeOf(L);
      const link=/^https?:/i.test(L.platform||"")?L.platform:"";
      Object.assign(nextVals,{
        heroImg:"assets/time-"+tod+"-m.webp",heroImgDesk:"assets/time-"+tod+".webp",
        nextLabel:(nextOngoing?"الحصة الحالية · ":"الحصة القادمة · ")+(L.type==="learn"?"أدرس":"أدرِّس"),
        nextWhen:nextOngoing?"تنتهي بعد":"تبدأ بعد",
        nextName:lessonTitle(L),
        nextRange:h12(start,false)+" – "+h12(end),
        nextMeta:h12(start,false)+" – "+h12(end)+(place?" · "+place:""),
        nextMetaDesk:[place,durText(L.duration||60),zone?"عنده "+zone.time+" · "+zone.label:""].filter(Boolean).join(" · "),
        hasNextZone:!!zone,nextZone:zone?"عنده "+zone.time+" · "+zone.label:"",
        countdown:pad(h)+":"+pad(m)+":"+pad(sx),
        countAria:(nextOngoing?"تنتهي بعد ":"تبدأ بعد ")+h+" ساعة و"+m+" دقيقة",
        waitPct:Math.max(0,Math.min(100,100-left/10800*100)).toFixed(2)+"%",
        enter:()=>{if(link)window.open(link,"_blank","noopener");else openStatus(H,next)()},
        details:openStatus(H,next)
      });
    }else{
      Object.assign(nextVals,{
        noNextTitle:isToday?(active.length?"خلصت حصص النهارده":"يوم راحة"):fmtDay(sel,{weekday:"long",day:"numeric",month:"long"}),
        noNextText:isToday?(active.length?"كل حصص اليوم انتهت. شغل جميل.":"مفيش حصص النهارده. تقدر تضيف حصة من «إضافة حصة»."):(active.length?countAr(active.length)+" في اليوم ده.":"مفيش حصص في اليوم ده.")});
    }

    // حضور لم يُسجَّل
    const needs=o=>H.ended(o)&&H.rawStatus(o)==="default"&&o.lesson.type==="teach"&&o.lesson.studentType!=="group";
    const pending=isToday?occ.filter(needs):[];
    const ask=pending.length?pending[pending.length-1]:null;
    const labels={completed:"حضر",cancelled_counted:"غاب",cancelled_unpaid:"غاب بعذر"};
    const doMark=(o,status)=>async()=>{
      if(!o)return;
      const cx=ctxOf(o),who=o.lesson.name,t=h12(toMin(o.time),false);
      if(await H.setStatus(cx,status))c.setState({v2mark:{c:cx,text:"تم: "+who+" "+labels[status]+" حصة "+t}});
    };
    const undo=async()=>{const m=(c.state||{}).v2mark;if(m&&await H.setStatus(m.c,"automatic"))c.setState({v2mark:null})};
    const mark=st.v2mark||null;

    // صفوف الجدول
    const chipFor=o=>{
      const raw=H.rawStatus(o);
      if(raw==="completed")return["background:var(--soft);color:var(--brand)",o.lesson.studentType==="group"?"تمت":"حضر"];
      if(raw==="cancelled_counted")return["background:#FDE7E5;color:var(--bad)","غاب"];
      if(raw==="cancelled_unpaid")return["background:var(--learn-bg);color:var(--learn)","غاب بعذر"];
      if(raw==="free")return["background:var(--soft);color:var(--brand)","مجانية"];
      if(raw==="rescheduled")return["background:var(--line2);color:var(--muted)","اتأجلت"];
      if(needs(o))return["background:var(--learn-bg);color:var(--learn)","سجّل الحضور"];
      return["background:var(--soft);color:var(--brand)","تمت"];
    };
    const rows=[];
    let nowInserted=!isToday;
    const firstFuture=isToday?occ.findIndex(o=>!H.ended(o)):-1;
    occ.forEach((o,i)=>{
      const L=o.lesson,last=i===occ.length-1;
      if(!nowInserted&&i===firstFuture){
        const gapMin=toMin(o.time)-nowMin;
        rows.push({isNow:true,isRow:false,border:"border-bottom: 1px solid var(--soft)",gap:gapMin>0?"فراغ "+hm(gapMin):""});
        nowInserted=true;
      }
      const ended=isToday?H.ended(o):sel<today;
      const isNext=next&&o===next;
      const learn=L.type==="learn";
      const sep=last?"":"border-bottom: 1px solid var(--soft); ";
      const people=L.studentType==="group"?(L.groupStudents&&L.groupStudents.length?L.groupStudents.length+" طلاب":"مجموعة"):"فردي";
      const place=placeOf(L);
      const zone=H.studentTime(o);
      const meta=[durText(L.duration||60),learn?null:people,place].filter(Boolean).join(" · ");
      const metaDesk=[durText(L.duration||60),learn?null:people,place,zone?zone.time+" "+zone.label:""].filter(Boolean).join(" · ");
      const row={isNow:false,isRow:true,time:h12(toMin(o.time)),name:lessonTitle(L),meta,metaDesk,
        showChip:false,showChipDesk:false,showNext:false,showAtt:false,showLearn:false,showAsk:false,canUndo:false,chip:"",chipText:"",
        open:openStatus(H,o),
        att:e=>{stop(e);H.go("attendance",{l:L.id,d:o.date,t:o.time})},
        present:e=>{stop(e);doMark(o,"completed")()},
        absent:e=>{stop(e);doMark(o,"cancelled_counted")()},
        excused:e=>{stop(e);doMark(o,"cancelled_unpaid")()}};
      if(learn){
        Object.assign(row,{box:sep+"background: var(--learn-bg)",boxDesk:"background: var(--learn-bg)",timeStyle:"font-weight: 600; color: var(--learn)",nameStyle:"font-weight: 600",metaStyle:"color: var(--learn)",showLearn:true});
      }else if(isNext){
        Object.assign(row,{box:sep+"background: var(--line2); box-shadow: inset -3px 0 0 var(--ink)",boxDesk:"background: var(--line2); box-shadow: inset -3px 0 0 var(--ink)",timeStyle:"font-weight: 700; color: var(--brand)",nameStyle:"font-weight: 700",metaStyle:"color: var(--muted)",showNext:true});
      }else if(ended||H.inactive(o)){
        const [chip,txt]=chipFor(o);
        const asking=needs(o)&&isToday;
        const justMarked=mark&&mark.c.lessonId===L.id&&mark.c.date===o.date&&mark.c.time===o.time;
        Object.assign(row,{box:sep+"color: var(--muted)",boxDesk:"color: var(--muted)",timeStyle:"font-weight: 600",nameStyle:"font-weight: 600",metaStyle:"",
          showChip:true,showChipDesk:!asking,showAsk:asking,chip,chipText:txt,canUndo:!!justMarked});
      }else{
        Object.assign(row,{box:sep,boxDesk:"",timeStyle:"font-weight: 600",nameStyle:"font-weight: 600",metaStyle:"color: var(--muted)",showAtt:L.studentType==="group"});
      }
      rows.push(row);
    });
    if(isToday&&!nowInserted&&occ.length)rows.push({isNow:true,isRow:false,border:"",gap:""});
    if(isToday&&nowInserted&&rows.length&&rows[rows.length-1].isNow)rows[rows.length-1].border="";

    // الملخص
    const n=active.length;
    const teachMin=active.filter(o=>o.lesson.type==="teach").reduce((a,o)=>a+(o.lesson.duration||60),0);
    const allMin=active.reduce((a,o)=>a+(o.lesson.duration||60),0);
    const doneCount=active.filter(o=>H.rawStatus(o)==="completed").length;
    const summary=countAr(n)+(teachMin?" · تدريس "+hm(teachMin):"");
    const summaryDesk=countAr(n)+(allMin?" · "+hmLong(allMin):"")+(doneCount?" · تمت "+doneCount:"");
    const listTitle=isToday?"جدول اليوم":"جدول "+fmtDay(sel,{weekday:"long"});

    // فراغ مقترح
    let gap=null;
    if(isToday){
      const fut=active.filter(o=>!H.ended(o));
      for(let i=0;i+1<fut.length;i++){
        const endA=toMin(fut[i].time)+(fut[i].lesson.duration||60),startB=toMin(fut[i+1].time);
        if(startB-endA>=90&&endA>=nowMin){gap=[endA,startB];break}
      }
    }

    // حصص ورا بعض (أقل من 10 دقايق بينهم) في اليوم المختار
    let tight=null;
    for(let i=0;i+1<active.length;i++){
      const a=active[i],b=active[i+1];
      const endA=toMin(a.time)+(a.lesson.duration||60),between=toMin(b.time)-endA;
      if(between>=0&&between<10){tight={a,b,endA,between};break}
    }

    // حضور مستني التسجيل في آخر 7 أيام (لوحة الكمبيوتر وشارة التنقل) — الحصص الفردية بس؛ حضور المجموعات في شاشة الحضور
    const pendingList=[];
    for(let back=0;back<7&&pendingList.length<4;back++){
      const key=H.addDays(today,-back);
      H.occurrences(key).filter(needs).reverse().forEach(o=>{
        if(pendingList.length>=4)return;
        pendingList.push({name:lessonTitle(o.lesson),
          when:(back===0?"اليوم ":back===1?"امبارح ":fmtDay(key,{weekday:"long",day:"numeric",month:"long"})+" · ")+h12(toMin(o.time)),
          bg:back===0?"background: var(--learn-bg)":"background: var(--paper)",subStyle:back===0?"color: var(--learn)":"color: var(--muted)",
          action:"سجّل الحضور",go:openStatus(H,o)});
      });
    }

    // بقية الأسبوع (من بكرة لحد الأحد)
    const restWeek=[];
    const dow=(new Date(today+"T12:00:00").getDay()+6)%7;
    for(let i=1;i<=6-dow;i++){
      const key=H.addDays(today,i);
      const list=H.occurrences(key).filter(o=>!H.inactive(o));
      const first=list[0];
      restWeek.push({day:fmtDay(key,{weekday:"long"}),num:String(Number(key.slice(8))),
        numStyle:list.length?"color: var(--brand)":"color: var(--muted)",
        titleStyle:list.length?"color: var(--text)":"color: var(--muted)",
        title:first?lessonTitle(first.lesson)+" · "+h12(toMin(first.time)):"يوم راحة",
        sub:list.length>2?"و"+countAr(list.length-1)+" بعدها":list.length===2?"و"+lessonTitle(list[1].lesson)+" "+h12(toMin(list[1].time)):""});
    }

    // نسبة الحضور هذا الشهر (الحصص الفردية اللي اتسجّل حضورها)
    let present=0,total=0;
    for(let key=today.slice(0,8)+"01";key<=today;key=H.addDays(key,1)){
      H.occurrences(key).forEach(o=>{
        if(o.lesson.type!=="teach"||o.lesson.studentType==="group")return;
        const raw=H.rawStatus(o);
        if(raw==="completed"){present++;total++}
        else if(raw==="cancelled_counted"||raw==="cancelled_unpaid")total++;
      });
    }

    return {
      days,clock,dateLabel,greeting,initial,userName:name||"حسابي",tod,...nextVals,
      askOpen:!!ask&&!mark,askDone:!!mark,
      allDone:isToday&&!ask&&!mark&&!pendingList.length&&active.some(o=>H.ended(o)&&o.lesson.type==="teach"),
      askText:ask?"هل حضر "+ask.lesson.name+" حصة "+h12(toMin(ask.time),false)+"؟":"",
      doneText:mark?mark.text:"",
      markPresent:doMark(ask,"completed"),markAbsent:doMark(ask,"cancelled_counted"),markExcused:doMark(ask,"cancelled_unpaid"),undo,
      rows,noRows:!occ.length,summary,summaryDesk,listTitle,
      hasGap:!!gap,gapFrom:gap?h12(gap[0],(gap[0]<720)!==(gap[1]<720)):"",gapTo:gap?h12(gap[1]):"",
      addInGap:()=>H.go("add",gap?{d:today,t:pad(Math.floor(gap[0]/60))+":"+pad(gap[0]%60)}:{d:sel}),
      hasTight:!!tight,
      tightTitle:tight?"حصص ورا بعض "+(isToday?"النهارده":"يوم "+fmtDay(sel,{weekday:"long"}))+":":"",
      tightText:tight?lessonTitle(tight.a.lesson)+" "+h12(toMin(tight.a.time),false)+" – "+h12(tight.endA)+"، وبعدها "+lessonTitle(tight.b.lesson)+" "+h12(toMin(tight.b.time))+". "+(tight.between?tight.between+" دقايق بس بينهم.":"مفيش وقت بينهم."):"",
      pendingList,pendingEmpty:!pendingList.length&&!(isToday&&!ask&&!mark&&active.some(o=>H.ended(o)&&o.lesson.type==="teach")),hasRate:total>0,rateText:total?"نسبة الحضور هذا الشهر: "+Math.round(present/total*100)+"%":"",
      restWeek,noRestWeek:!restWeek.length,
      hasPending:pendingList.length>0,pendingCount:String(pendingList.length),pendingAria:pendingList.length+" حضور لم يُسجَّل",
      // الإضافة السريعة بتفتح نموذج «حصة سريعة النهارده» الموجود في التطبيق
      xQaToggle:()=>H.go("quick-add",{d:sel}),xQaOpen:false
    };
  }
  A.home=(c,d,H)=>H.ready()?todayModel(c,H):null;
  A.desktop=A.home;
})();
