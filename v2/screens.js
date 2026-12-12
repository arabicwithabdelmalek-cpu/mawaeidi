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
        nextMetaDesk:[place,durText(L.duration||60),zone?zone.time+" في "+zone.label:""].filter(Boolean).join(" · "),
        hasNextZone:!!zone,nextZone:zone?zone.time+" في "+zone.label:"",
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
      const metaDesk=[durText(L.duration||60),learn?null:people,place,zone?zone.time+" في "+zone.label:""].filter(Boolean).join(" · ");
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
      // الإضافة السريعة بتفتح نموذج «حصة سريعة النهارده» الموجود في التطبيق
      xQaToggle:()=>H.go("quick-add",{d:sel}),xQaOpen:false
    };
  }
  A.home=(c,d,H)=>H.ready()?todayModel(c,H):null;
  A.desktop=A.home;
})();

// ===== الجدول الأسبوعي (موبايل: week) =====
(function(){
  const A=window.V2A,U=window.V2U;
  const {pad,toMin,h12,fmtDay,lessonTitle,openStatus}=U;
  const statusOf=(H,o,isNext)=>{
    const raw=H.rawStatus(o),L=o.lesson,group=L.studentType==="group";
    if(isNext)return["القادمة","var(--gold2)"];
    if(raw==="completed")return[group||L.type==="learn"?"تمت":"حضر","var(--ink)"];
    if(raw==="cancelled_counted")return["غاب","var(--bad)"];
    if(raw==="cancelled_unpaid")return["اتلغت","var(--bad)"];
    if(raw==="free")return["مجانية","var(--ink)"];
    if(raw==="rescheduled")return["اتأجلت","var(--muted)"];
    if(H.ended(o))return L.type==="teach"&&!group?["تأكيد؟","#6F521C"]:["تمت","var(--ink)"];
    if(H.status(o)==="ongoing")return["دلوقتي","var(--gold2)"];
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
    const kind=st.kind||"all";
    const vis=o=>kind==="all"||(kind==="t"&&o.lesson.type==="teach")||(kind==="l"&&o.lesson.type==="learn");
    const m1=fmtDay(keys[0],{month:"long"}),m2=fmtDay(keys[6],{month:"long"});
    const range=Number(keys[0].slice(8))+(m1!==m2?" "+m1:"")+" – "+Number(keys[6].slice(8))+" "+m2+" "+keys[6].slice(0,4);
    return {st,today,tDow,wk,monday,keys,dayIdx,kind,vis,range};
  }
  A.week=(c,d,H)=>{
    if(!H.ready())return null;
    const {st,today,wk,keys,dayIdx,vis,range}=weekBase(c,H);
    const sel=keys[dayIdx],isToday=sel===today;
    const nowMin=toMin(H.nowTime()),NOW=nowMin/60;
    const occAll=H.occurrences(sel).filter(vis);
    const nextOcc=isToday?occAll.find(o=>!H.inactive(o)&&H.status(o)==="upcoming"):null;
    const cardOf=o=>{
      const L=o.lesson,start=toMin(o.time),dur=L.duration||60,learn=L.type==="learn",next=o===nextOcc;
      const past=sel<today||(isToday&&H.ended(o));
      const [status,stColor]=statusOf(H,o,next);
      const zone=H.studentTime(o);
      const center=L.lessonSource==="center"&&L.centerName;
      const platform=L.platform&&!/^https?:/i.test(L.platform)?L.platform:(L.platform?"رابط":"");
      return {isLesson:true,isGap:false,isNow:false,
        time:h12(start).split(" ")[0]+"–"+h12(start+dur),name:lessonTitle(L),
        meta:dur+" دقيقة"+(platform?"، "+platform:""),local:zone?zone.time+" · "+zone.label:"",hasLocal:!!zone,
        src:center?L.centerName:"خاص",srcColor:center?"var(--ink)":"#8A6420",status,stColor:next?"var(--gold2)":stColor,
        tag:learn?"أدرس":"أدرّس",tagBg:next?"color-mix(in srgb,var(--on-ink) 16%,transparent)":(learn?"var(--gold2)":"var(--soft)"),
        bg:next?"var(--ink)":(learn?"var(--learn-bg)":"var(--soft)"),fg:next?"var(--paper)":(learn?"#5E4415":"#1F2937"),
        sub:next?"color-mix(in srgb,var(--on-ink) 80%,transparent)":(learn?"#8A6420":"#4A5568"),
        op:past||H.inactive(o)?".62":"1",ring:next?"0 10px 22px color-mix(in srgb,var(--ink) 22%,transparent)":"none",more:true,pos:"",
        open:openStatus(H,o),start,dur};
    };
    const addAt=(min)=>()=>H.go("add",{d:sel,t:pad(Math.floor(min/60)%24)+":"+pad(min%60)});
    const items=[];
    occAll.forEach((o,k)=>{
      const card=cardOf(o);
      if(k){
        const p=occAll[k-1],pEnd=toMin(p.time)+(p.lesson.duration||60),g=Math.floor((card.start-pEnd)/60);
        if(g>=1)items.push({isGap:true,isNow:false,isLesson:false,gapText:(g===1?"ساعة فاضية":g===2?"ساعتين فاضيين":g+" ساعات فاضية")+" · ",add:addAt(pEnd)});
      }
      if(isToday&&card.start>=nowMin&&!items.some(x=>x.isNow)&&(k===0||toMin(occAll[k-1].time)<nowMin))items.push({isNow:true,isGap:false,isLesson:false});
      items.push(card);
    });
    // اليوم كامل: من أول ساعة فيها حصة (أو 8 الصبح) لحد آخر حصة (أو 11 بالليل)
    let H0=8,H1=23;
    occAll.forEach(o=>{const s=toMin(o.time)/60,e=(toMin(o.time)+(o.lesson.duration||60))/60;H0=Math.min(H0,Math.floor(s));H1=Math.max(H1,Math.ceil(e))});
    H1=Math.min(Math.max(H1,H0+1),24);
    const PX=64;
    const blocks=occAll.map(o=>{const cc=cardOf(o);cc.more=cc.dur>=60;cc.pos="position:absolute;right:6px;left:34px;top:"+((cc.start/60-H0)*PX+3)+"px;height:"+Math.max(cc.dur/60*PX-6,50)+"px;z-index:2;overflow:hidden";return cc});
    const shorts=["اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت","أحد"];
    const days=keys.map((key,i)=>{
      const n=H.occurrences(key).filter(o=>vis(o)&&!H.inactive(o)).length,picked=i===dayIdx,isT=key===today;
      return {short:shorts[i],num:String(Number(key.slice(8))),count:n?String(n):"–",selected:String(picked),pick:()=>c.setState({v2d:i}),countColor:n?"#8A6420":"#667085",
        labelStyle:isT?"color:var(--brand);font-weight:700":"color:var(--muted)",
        style:picked?"background:var(--ink);color:var(--on-ink)":(isT?"color:var(--brand);box-shadow:inset 0 0 0 1.5px var(--ink)":(key<today?"color:var(--muted)":"color:var(--text)"))};
    });
    const active=occAll.filter(o=>!H.inactive(o));
    const mins=active.reduce((s,o)=>s+(o.lesson.duration||60),0);
    const weekEmpty=keys.every(k=>!H.occurrences(k).filter(vis).length);
    const lab=h=>((h+11)%12+1)+(h<12?" ص":" م");
    return {range,prevW:()=>c.setState({v2wk:wk-1,v2d:0}),nextW:()=>c.setState({v2wk:wk+1,v2d:0}),
      emptyImg:weekEmpty?"state-empty-week":"empty-rest-day",emptyT:weekEmpty?"أسبوع فاضي":"يوم راحة",emptyD:weekEmpty?"مفيش حصص الأسبوع ده.":"مفيش حصص في اليوم ده.",
      days,items,blocks,empty:!occAll.length,
      dayTitle:(isToday?"النهارده، ":"")+fmtDay(sel,{weekday:"long"})+" "+Number(sel.slice(8))+" "+fmtDay(sel,{month:"long"}),
      daySum:active.length?U.countAr(active.length)+"، "+Math.floor(mins/60)+" س"+(mins%60?" و"+(mins%60)+" د":""):"راحة",
      axis:Array.from({length:H1-H0},(_,k)=>({label:lab(H0+k),top:(k*PX)+"px",color:isToday&&H0+k===Math.floor(NOW)?"#8A6420":"#5B6472",w:isToday&&H0+k===Math.floor(NOW)?"700":"400",add:addAt((H0+k)*60)})),
      slot:PX+"px",fullH:((H1-H0)*PX)+"px",nowOn:isToday&&NOW>=H0&&NOW<=H1,nowTop:((NOW-H0)*PX)+"px",nowClock:h12(nowMin),
      addDay:()=>H.go("add",{d:sel})};
  };
  window.V2WeekBase=weekBase;
})();

// ===== الجدول الأسبوعي (كمبيوتر: desk-week) =====
(function(){
  const A=window.V2A,U=window.V2U;
  const {pad,toMin,h12,fmtDay,lessonTitle,openStatus,countAr}=U;
  const cancelled=(H,o)=>["cancelled_unpaid","cancelled_counted"].includes(H.rawStatus(o));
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
    const rows=[];
    const gapRow=h=>{if(h<0||h>23)return;rows.push({isGap:true,isHour:false,label:lab(h),open:()=>c.setState({v2extra:(c.state.v2extra||[]).concat(h)})})};
    if(!full&&shown.length)gapRow(shown[0]-1);
    shown.forEach((h,idx)=>{
      rows.push({isGap:false,isHour:true,label:lab(h),color:keys.includes(today)&&h===Math.floor(NOW)?"#8A6420":"var(--ink)",
        cells:keys.map((key,i)=>{
          const here=shownByDay[i].filter(o=>Math.floor(toMin(o.time)/60)===h);
          const o=here[0],L=o&&o.lesson;
          const isT=key===today,past=key<today||(isT&&h+1<=NOW);
          const next=o&&o===nextOcc,learn=L&&L.type==="learn";
          const raw=o?H.rawStatus(o):"";
          let status="",stColor="";
          if(o){
            if(next){status="القادمة";stColor="var(--gold2)"}
            else if(raw==="completed"){status=L.studentType==="group"||learn?"تمت":"حضر";stColor="var(--ink)"}
            else if(raw==="cancelled_counted"){status="غاب";stColor="var(--bad)"}
            else if(raw==="cancelled_unpaid"){status="اتلغت";stColor="var(--bad)"}
            else if(raw==="free"){status="مجانية";stColor="var(--ink)"}
            else if(raw==="rescheduled"){status="اتأجلت";stColor="var(--muted)"}
            else if(H.ended(o)){status=L.type==="teach"&&L.studentType!=="group"?"تأكيد؟":"تمت";stColor=status==="تمت"?"var(--ink)":"#6F521C"}
            else{status="قادمة";stColor="var(--muted)"}
          }
          const zone=o?H.studentTime(o):null;
          const start=o?toMin(o.time):0,dur=L?(L.duration||60):0;
          const platform=L&&L.platform&&!/^https?:/i.test(L.platform)?L.platform:(L&&L.platform?"رابط":"");
          return {has:!!o,empty:!o,now:isT&&h===Math.floor(NOW),nowTop:((NOW-h)*100)+"%",
            bg:isT?"background:color-mix(in srgb,var(--ink) 4%,transparent)":"",
            name:o?lessonTitle(L)+(here.length>1?" (+"+(here.length-1)+")":""):"",
            time:o?h12(start).split(" ")[0]+"–"+h12(start+dur):"",meta:o?dur+" دقيقة"+(platform?"، "+platform:""):"",
            local:zone?zone.time+" · "+zone.label:"",hasLocal:!!zone,src:o?srcKey(o):"",srcColor:o&&srcKey(o)==="خاص"?"#8A6420":"var(--ink)",
            status,stColor,tag:learn?"أدرس":"أدرّس",tagBg:next?"color-mix(in srgb,var(--on-ink) 16%,transparent)":(learn?"var(--gold2)":"var(--soft)"),
            bg2:next?"var(--ink)":(learn?"var(--learn-bg)":"var(--soft)"),fg:next?"var(--paper)":(learn?"#5E4415":"#1F2937"),
            sub:next?"color-mix(in srgb,var(--on-ink) 78%,transparent)":(learn?"#8A6420":"#4A5568"),
            op:past||(o&&H.inactive(o))?".6":"1",ring:next?"0 8px 20px color-mix(in srgb,var(--ink) 22%,transparent)":"none",
            open:o?openStatus(H,o):null,add:()=>H.go("add",{d:key,t:pad(h)+":00"})};
        })});
      if(!full){const nx=shown[idx+1];if(nx===undefined||nx-h>1)gapRow(h+1)}
    });
    const days=keys.map((key,i)=>{const n=shownByDay[i].length,isT=key===today;
      return {name:fmtDay(key,{weekday:"long"}),date:Number(key.slice(8))+" "+fmtDay(key,{month:"long"}),count:String(n),
        style:isT?"background:var(--ink);color:var(--on-ink)":(key<today?"color:var(--muted)":"color:var(--text)"),
        badge:isT?"background:var(--gold2);color:var(--brand)":"background:var(--soft);color:var(--brand)"}});
    const srcNames=[...new Set(byDay.flat().map(srcKey))];
    if(!srcNames.includes("خاص"))srcNames.unshift("خاص");
    const srcs=srcNames.map((k,i)=>({label:k,dot:k==="خاص"?"var(--gold)":"var(--ink)",sel:String(srcOn[k]!==false),
      pick:()=>c.setState({v2src:Object.assign({},c.state.v2src||{},{[k]:srcOn[k]===false})}),
      style:srcOn[k]!==false?"border:1px solid #B9C0CB;background:var(--card);color:var(--text)":"border:1px dashed var(--line);background:transparent;color:var(--muted)"}));
    const all=byDay.flat().filter(o=>!H.inactive(o));
    const teach=all.filter(o=>o.lesson.type==="teach").reduce((a,o)=>a+(o.lesson.duration||60),0);
    const learnM=all.filter(o=>o.lesson.type==="learn").reduce((a,o)=>a+(o.lesson.duration||60),0);
    let busiest=-1,bc=0;byDay.forEach((l,i)=>{const n=l.filter(o=>!H.inactive(o)).length;if(n>bc){bc=n;busiest=i}});
    const hrs=m=>m===60?"ساعة":m===120?"ساعتين":U.hmLong(m);
    const weekSummary=all.length?countAr(all.length)+" "+(wk===0?"هذا الأسبوع":"في الأسبوع ده")+(teach?": تدريس "+hrs(teach):"")+(learnM?(teach?"، ":": ")+"ودراسة "+hrs(learnM):"")+"."+(busiest>=0&&bc>1?" أكتر يوم زحمة "+fmtDay(keys[busiest],{weekday:"long"})+".":""):"";
    const cancelCount=byDay.flat().filter(o=>cancelled(H,o)).length;
    const weekEmpty=!byDay.flat().length;
    return {rows,days,srcs,xWkRange:range+(wk===0?" · هذا الأسبوع":wk===1?" · الأسبوع الجاي":wk===-1?" · الأسبوع اللي فات":""),
      wkPrev:()=>c.setState({v2wk:wk-1,v2extra:[]}),wkNext:()=>c.setState({v2wk:wk+1,v2extra:[]}),wkNow:()=>c.setState({v2wk:0,v2extra:[]}),
      xWkFull:!weekEmpty,xWkEmpty:weekEmpty,weekSummary,
      cancelCount:String(cancelCount),cancelSel:String(onlyCancelled),cancelToggle:()=>c.setState({v2cancel:!onlyCancelled}),
      cancelStyle:onlyCancelled?"background:var(--ink)!important;color:var(--on-ink)!important;border-color:var(--ink)!important":"",
      hint:full?"كل ساعات اليوم ظاهرة، والخانات الفاضية وقتك الفاضي. دوس على أي خانة عشان تضيف حصة.":"ظاهر بس الساعات اللي فيها حصص. دوس على «+ ساعة» عشان تفتح ساعة فاضية وتضيف فيها."};
  };
})();

// ===== بيانات مشتركة في كل الشاشات: اسم الحساب وعدد الحضور اللي مستني التسجيل =====
(function(){
  let cache={at:0,val:null};
  window.V2C=function(H){
    if(!H||!H.ready())return {};
    const now=Date.now();
    if(cache.val&&now-cache.at<1500)return cache.val;
    const name=H.userName();
    const today=H.today();
    let pending=0;
    for(let back=0;back<7;back++){
      H.occurrences(H.addDays(today,-back)).forEach(o=>{
        if(H.ended(o)&&H.rawStatus(o)==="default"&&o.lesson.type==="teach"&&o.lesson.studentType!=="group")pending++;
      });
    }
    cache={at:now,val:{userName:name||"حسابي",initial:name?name.trim().replace(/^عبد\s*/,"ع").charAt(0):"م",
      hasPending:pending>0,pendingCount:String(Math.min(pending,99)),pendingAria:pending+" حضور لم يُسجَّل",isAdmin:!!H.isAdmin()}};
    return cache.val;
  };
})();

// ===== حالة الحصة (موبايل: status، كمبيوتر: desk-status) =====
(function(){
  const A=window.V2A,U=window.V2U;
  const {toMin,h12,fmtDay,lessonTitle}=U;
  // اختيارات التصميم ← حالات التطبيق. «غاب الطالب» و«اتلغت مدفوعة» الاتنين بيتحسبوا (cancelled_counted).
  const OPTS=[["done","تمت","اتحسبت في الحضور","completed"],["absent","غاب الطالب","تتسجل غياب","cancelled_counted"],
    ["paid","اتلغت مدفوعة","الطالب اعتذر متأخر","cancelled_counted"],["unpaid","اتلغت من غير دفع","اعتذار مقبول","cancelled_unpaid"],
    ["free","مجانية","حصة تجربة أو هدية","free"],["move","اتأجلت","اختار ميعاد جديد","rescheduled"]];
  const RAW_TO_KEY={completed:"done",cancelled_counted:"absent",cancelled_unpaid:"unpaid",free:"free",rescheduled:"move"};
  const NAMES={completed:"تمت",cancelled_counted:"غاب / اتلغت مدفوعة",cancelled_unpaid:"اتلغت من غير دفع",free:"مجانية",rescheduled:"اتأجلت",default:""};
  function statusModel(c,H){
    const p=H.params()||{};
    const o=H.findOccurrence(p);
    const st=c.state||{};
    if(!o)return {title:"الحصة مش موجودة",sub:"يمكن اتمسحت أو اتغيّر ميعادها.",opts:[],isMove:false,hasConflict:false,hasCurrent:false,
      note:"",setNote:()=>{},cancel:()=>H.back(),backdrop:()=>H.back(),save:()=>H.back(),saveLabel:"رجوع",saveStyle:"",saveOff:"false",bgTitle:"",bgMeta:"",bgRows:[],hasError:false};
    const L=o.lesson,start=toMin(o.time),end=start+(L.duration||60),raw=H.rawStatus(o);
    const zone=H.studentTime(o);
    let sel=st.v2s;
    if(!sel)sel=RAW_TO_KEY[raw]||(H.ended(o)?"done":"");
    const showAuto=raw!=="default";
    const list=(showAuto?[["auto","تلقائي حسب الموعد","تتشال الحالة اللي اتحطت","automatic"]]:[]).concat(OPTS);
    const opts=list.map(([k,l,d])=>({l,d,sel:String(sel===k),pick:()=>c.setState({v2s:k,v2err:""}),
      st:sel===k?"border:0;background:var(--ink);color:var(--on-ink)":"border:1px solid var(--line);background:var(--card);color:var(--text)"}));
    const isMove=sel==="move";
    // الميعاد البديل لو الحصة متأجلة قبل كده
    const tomorrow=H.addDays(o.date,1);
    const newDate=st.v2date||(o.record&&o.record.replacementId?"":"")||tomorrow;
    const newTime=st.v2time||o.time;
    const scope=st.v2scope||"once";
    const problem=isMove?H.moveProblem(o,newDate,newTime,scope):null;
    const note=st.v2note!=null?st.v2note:(o.record&&o.record.note)||"";
    const chosen=list.find(x=>x[0]===sel);
    const canSave=!!chosen&&!problem&&!st.v2busy;
    const save=async()=>{
      if(!chosen||problem||st.v2busy)return;
      c.setState({v2busy:true,v2err:""});
      const ok=await H.saveOccurrence(o,chosen[3],{date:newDate,time:newTime,note,scope});
      if(ok)H.back();else c.setState({v2busy:false,v2err:"ما اتحفظش. اتأكد من الاتصال وجرّب تاني."});
    };
    const scopes=[["once","المرة دي بس"],["weekly","كل أسبوع"]].map(([k,l])=>({l,sel:String(scope===k),pick:()=>c.setState({v2scope:k}),
      st:scope===k?"background:var(--card);color:var(--brand);box-shadow:0 1px 3px color-mix(in srgb,var(--ink) 15%,transparent)":"background:transparent;color:var(--muted)"}));
    const dayRows=H.occurrences(o.date).slice(0,3).map(x=>({t:lessonTitle(x.lesson)+" · "+h12(toMin(x.time)),m:(x.lesson.studentType==="group"?"مجموعة":"فردي")+" · "+(x.lesson.duration||60)+" دقيقة"}));
    return {
      title:(L.studentType==="group"?"حصة ":"حصة ")+lessonTitle(L),
      sub:fmtDay(o.date,{weekday:"long"})+" "+Number(o.date.slice(8))+" "+fmtDay(o.date,{month:"long"})+" · "+h12(start,false)+"–"+h12(end)+(zone?" · عنده "+zone.time:""),
      hasCurrent:raw!=="default",current:raw!=="default"?"الحالة دلوقتي: "+NAMES[raw]:"",
      opts,isMove,newDate,newTime,setDate:e=>c.setState({v2date:e.target.value}),setTime:e=>c.setState({v2time:e.target.value}),
      xMoveScopes:scopes,xMoveNote:scope==="once"?"هتتنقل الحصة دي بس، والجدول الأسبوعي يفضل زي ما هو.":"الميعاد هيتغيّر في كل الأسابيع الجاية.",
      hasConflict:!!problem,conflictText:problem||"",
      note,setNote:e=>c.setState({v2note:e.target.value}),
      cancel:()=>H.back(),backdrop:e=>{if(e&&e.target===e.currentTarget)H.back()},
      save,saveLabel:st.v2busy?"بيتحفظ…":"حفظ الحالة",saveOff:String(!canSave),saveStyle:canSave?"":"opacity:.5;cursor:not-allowed",
      hasError:!!st.v2err,errorText:st.v2err||"",
      bgTitle:lessonTitle(L)+" · "+h12(start),bgMeta:(L.studentType==="group"?"مجموعة":"فردي")+" · "+(L.duration||60)+" دقيقة",bgRows:dayRows
    };
  }
  A.status=(c,d,H)=>H.ready()?statusModel(c,H):null;
  A["desk-status"]=A.status;
})();

// ===== كشف حضور المجموعة (موبايل: attendance، كمبيوتر: desk-attendance) =====
(function(){
  const A=window.V2A,U=window.V2U;
  const {toMin,h12,fmtDay,lessonTitle,openStatus,countAr}=U;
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
      c.setState({v2att:{key,loading:true},v2marks:null,v2note:null,v2done:false,v2prev:null,v2err:""});
      H.attendanceLoad(target.lesson.id,target.date,target.time).then(res=>{if(c.__attKey===key)c.setState({v2att:Object.assign({key,loading:false},res)})});
    }
    const att=st.v2att&&st.v2att.key===key?st.v2att:{loading:!!key};
    const L=target?target.lesson:null;
    const base={groupTitle:L?lessonTitle(L):"الحضور والغياب",
      whenText:target?fmtDay(target.date,{weekday:"long"})+" "+Number(target.date.slice(8))+" "+fmtDay(target.date,{month:"long"})+" · "+h12(toMin(target.time),false)+" – "+h12(toMin(target.time)+(L.duration||60)):"",
      students:[],present:0,absent:0,excused:0,total:0,ringDash:"0 151",ringAria:"",note:"",setNote:()=>{},showSuggest:false,suggestText:"",useSuggest:()=>{},
      allPresent:()=>{},done:false,saved:false,summary:"",save:()=>{},undo:()=>{},saveLabel:"حفظ الحضور",hasNextUp:false,nextUp:"",
      hasBanner:false,bannerText:"",bannerBg:"var(--ink)"};
    if(!target)return Object.assign(base,{footer:"مفيش حصص مجموعات في الجدول.",hasRoll:false,noRoll:true,noRollTitle:"مفيش حصة مجموعة",noRollText:"الكشف بيظهر لحصص المجموعات اللي مفعّل لها الحضور."});
    if(att.loading)return Object.assign(base,{footer:"جاري تحميل الكشف…",hasRoll:true,noRoll:false});
    if(att.state==="disabled")return Object.assign(base,{footer:"الحضور مش متفعّل للمجموعة دي.",hasRoll:false,noRoll:true,noRollTitle:"الحضور مش متفعّل للمجموعة دي",noRollText:"فعّله من تعديل الحصة، واختار «تسجيل الحضور».",
      save:()=>H.go("lesson-form",{l:L.id}),saveLabel:"فعّل الحضور"});
    if(att.state!=="ok")return Object.assign(base,{footer:att.state==="nosession"?"مفيش كشف للحصة دي (يمكن قبل تفعيل الحضور).":"ما قدرتش أحمّل الكشف. اتأكد من الاتصال.",hasRoll:false,noRoll:true,
      noRollTitle:att.state==="nosession"?"مفيش كشف للحصة دي":"ما قدرتش أحمّل الكشف",noRollText:att.state==="nosession"?"الكشف بيبدأ من يوم تفعيل الحضور للمجموعة.":"اتأكد من الاتصال وجرّب تاني."});
    const session=att.session;
    if(session.cancelled)return Object.assign(base,{footer:"الحصة دي متلغية، فمفيش كشف ليها.",hasRoll:false,noRoll:true,noRollTitle:"الحصة دي متلغية",noRollText:"غيّر حالتها الأول لو اتعملت."});
    const marks=st.v2marks||Object.fromEntries(session.students.map(s=>[s.id,S2K[s.status]||"p"]));
    const note=st.v2note!=null?st.v2note:session.topic||"";
    const on={p:"background:var(--ink);color:var(--on-ink);box-shadow:0 1px 3px rgba(0,0,0,.12)",a:"background:var(--bad);color:var(--on-ink);box-shadow:0 1px 3px rgba(0,0,0,.12)",e:"background:#8A6420;color:var(--on-ink);box-shadow:0 1px 3px rgba(0,0,0,.12)"};
    const off="background:transparent;color:var(--muted)";
    // نسبة كل طالب في الشهر من الكشوف المحفوظة
    const stat=id=>{let p=0,t=0,a=0;(att.sessions||[]).forEach(x=>{if(x.cancelled)return;const s=x.students.find(y=>y.id===id);if(!s||!S2K[s.status])return;t++;if(s.status==="present")p++;if(s.status==="absent")a++});return {p,t,a}};
    const students=session.students.map(s=>{
      const v=marks[s.id]||"p",sx=stat(s.id),pct=sx.t?Math.round(sx.p*100/sx.t):null;
      const opt=k=>({on:String(v===k),style:v===k?on[k]:off,set:()=>c.setState({v2marks:Object.assign({},marks,{[s.id]:k}),v2last:s.id})});
      return {name:s.name,initial:(s.name||"؟").trim().charAt(0),
        note:s.note||(sx.t?(sx.a>=2?"غاب "+(sx.a===2?"مرتين":sx.a+" مرات")+" هذا الشهر":pct===100?"حضر كل الحصص":"حضور "+pct+"% هذا الشهر"):"أول كشف الشهر ده"),
        noteColor:sx.a>=2?"var(--bad)":"var(--muted)",pct:pct==null?"—":pct+"%",
        anim:st.v2last===s.id?"pop":"",groupAria:"حضور "+s.name,
        avatar:v==="a"?"background:var(--bad);color:var(--on-ink)":v==="e"?"background:#8A6420;color:var(--on-ink)":"background:var(--soft);color:var(--brand)",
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
      const prev={students:session.students.map(s=>Object.assign({},s)),topic:session.topic};
      const out=session.students.map(s=>Object.assign({},s,{status:K2S[marks[s.id]||"p"]}));
      doSave(out,note.trim(),()=>c.setState({v2done:true,v2prev:prev}));
    };
    const undo=()=>{const pv=st.v2prev;if(!pv||st.v2busy)return;doSave(pv.students,pv.topic,()=>c.setState({v2done:false,v2prev:null,v2marks:null,v2note:null}))};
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
      done:!!st.v2done,saved:!!st.v2done,
      summary:"حضر "+present+" من "+total+(names("a").length?"، وغاب "+names("a").join(" و"):"")+(names("e").length?"، واعتذر "+names("e").join(" و"):"")+"."+(note.trim()?" وحفظنا ملاحظتك: «"+note.trim()+"».":""),
      save,undo,saveLabel:st.v2busy?"بيتحفظ…":"حفظ الحضور",
      hasNextUp:!!next,nextUp:next?"التالي: "+lessonTitle(next.lesson)+" · "+h12(toMin(next.time))+(next.lesson.type==="learn"?" (أدرس)":""):"",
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
      // مفيش حصص مجموعات: شاشة الحضور القديمة (فيها التقارير وتفعيل المجموعات)
      if(!c.__legacyAsked){c.__legacyAsked=true;setTimeout(()=>H.legacy("attendance",{}),0)}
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
          if(needs.length<6)needs.push({name:lessonTitle(o.lesson),when:dayLabel(H,key)+" · "+h12(toMin(o.time)),kind:(o.lesson.groupStudents||[]).length+" طلاب",
            go:()=>c.setState({v2sel:{l:o.lesson.id,d:o.date,t:o.time,kind:o.kind,recordId:o.recordId||""}})});
        }else if(raw==="default"){
          if(needs.length<6)needs.push({name:lessonTitle(o.lesson),when:dayLabel(H,key)+" · "+h12(toMin(o.time)),kind:"فردي · تأكيد الحصة",go:openStatus(H,o)});
        }else if(recent.length<5){
          recent.push({name:lessonTitle(o.lesson),when:dayLabel(H,key)+" · "+h12(toMin(o.time)),
            result:raw==="completed"?"حضر":raw==="free"?"مجانية":"غاب"});
        }
      });
    }
    return Object.assign(roll,{needList:needs,needCount:String(needs.length),noNeeds:!needs.length,recent,noRecent:!recent.length,
      openReport:()=>H.legacy("att-report",{})});
  };
})();
