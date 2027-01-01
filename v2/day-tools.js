/* Today only. The calendar and attendance continue to use the host's session APIs. */
(function(){
  "use strict";
  const U=()=>window.V2U;
  const minutes=t=>U().toMin(t);
  const time=m=>U().h12(m);
  const dayText=d=>U().fmtDay(d,{weekday:"long",day:"numeric",month:"long"});
  const pad=n=>String(n).padStart(2,"0");
  const side=["pending","notes","agenda"];
  const defaults=()=>({order:[...side],pending:true,notes:true,agenda:true,week:true,brief:false,space:"auto",fontSize:"normal",motion:true});
  const account=H=>H.user?.()?.id;
  let state;
  const valid=M=>M===state&&M.H.ready()&&!!M.owner&&account(M.H)===M.owner;
  function preferences(raw){
    const p=defaults();
    if(!raw||typeof raw!=="object")return p;
    // سطر «النهارده عندك … · أطول راحة …» اتشال بطلب صاحب الحساب، فمش بيرجع حتى لو كان محفوظ قبل كده.
    for(const k of [...side,"week","motion"])if(typeof raw[k]==="boolean")p[k]=raw[k];
    if(["auto","compact","airy"].includes(raw.space))p.space=raw.space;
    if(["small","normal","large"].includes(raw.fontSize))p.fontSize=raw.fontSize;
    if(Array.isArray(raw.order)&&raw.order.length===3&&side.every(k=>raw.order.includes(k)))p.order=[...raw.order];
    return p;
  }
  function load(H,c){
    const owner=account(H);
    const key="mawaeidi.v2.today."+owner+".";
    const M={H,c,owner,key,focus:false,prefs:defaults(),drafts:{},tasks:{},canRead:true};
    try{
      if(!owner)throw Error();
      M.prefs=preferences(JSON.parse(localStorage.getItem(key+"prefs")||"null"));
      const data=JSON.parse(localStorage.getItem(key+"tasks")||"{}");
      if(!data||Array.isArray(data)||typeof data!=="object")throw Error();
      for(const [date,rows] of Object.entries(data)){
        if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=="string"||typeof r.text!=="string"))throw Error();
      }
      M.tasks=data;
    }catch{M.canRead=false}
    return M;
  }
  function update(M,change={}){
    if(valid(M))M.c.setState({dayUpdate:(M.c.state.dayUpdate||0)+1,...change});
  }
  const saveError="تعذّر الحفظ على الجهاز. اتأكد من مساحة التخزين وإعدادات المتصفح.";
  function save(M,key,data){
    if(!valid(M)||!M.canRead)return false;
    try{
      const raw=JSON.stringify(data);
      if(key==="tasks"&&(localStorage.getItem(M.key+key)||"{}")!==JSON.stringify(M.tasks)){
        M.noteError="الملاحظات اتغيّرت في صفحة تانية. حدّث الصفحة قبل الحفظ.";
        return false;
      }
      localStorage.setItem(M.key+key,raw);
      M[key]=data;
      return true;
    }catch{return false}
  }
  function notify(M,msg){
    if(!valid(M))return;
    clearTimeout(M.c.__quickNotice);
    update(M,{quickNotice:msg});
    M.c.__quickNotice=setTimeout(()=>update(M,{quickNotice:""}),3400);
  }
  function commitNotes(M,data){
    M.noteError="";
    const ok=save(M,"tasks",data);
    if(!ok&&!M.noteError)M.noteError=saveError;
    update(M);
    return ok;
  }
  function notes(M,sel){
    const items=M.tasks[sel]||[],left=items.filter(t=>!t.done);
    return {
      notesTitle:sel===M.today?"ملاحظات اليوم":"ملاحظات "+M.H.dayName(sel),
      taskCount:items.length?(items.length-left.length)+" من "+items.length:"",noteError:M.noteError||"",
      tasks:items.map(t=>({text:t.text,label:t.text,done:String(!!t.done),editLabel:"تعديل "+t.text,
        toggle:()=>commitNotes(M,{...M.tasks,[sel]:items.map(v=>v.id===t.id?{...v,done:!v.done}:v)}),
        edit:()=>editNote(M,sel,t)})),
      noteDraft:M.drafts[sel]||"",noteChange:e=>{M.drafts[sel]=e.target.value;M.noteError="";update(M)},
      addNote:()=>{
        const text=(M.drafts[sel]||"").trim().slice(0,300);
        if(!text){q(".new-note")?.focus();return}
        const id=crypto.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2);
        if(commitNotes(M,{...M.tasks,[sel]:items.concat({text,id,done:false})})){
          M.drafts[sel]="";update(M);q(".new-note")?.focus();
        }
      },
      canCarry:!!left.length,carryLabel:sel===M.today?"ترحيل المتبقي لبكرة":"ترحيل المتبقي لليوم التالي",
      carry:()=>carryNotes(M,sel)
    };
  }
  // NOAA fractional-year approximation at the Nile in Cairo. Resolve the civil offset
  // on the requested date, including daylight saving time, independently of the device.
  function sunlight(date,now){
    const d=new Date(date+"T12:00:00Z"),y=d.getUTCFullYear();
    const g=2*Math.PI*(Date.parse(date)-Date.UTC(y,0,1))/(Date.UTC(y+1,0,1)-Date.UTC(y,0,1));
    const {sin,cos,acos,tan,PI}=Math,rad=PI/180,lat=30.0444*rad;
    const eq=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g));
    const dec=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g);
    const ha=acos(cos(90.833*rad)/(cos(lat)*cos(dec))-tan(lat)*tan(dec))/rad;
    const zone=Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Cairo",hour:"2-digit",hourCycle:"h23"}).format(d))-12;
    const noon=720-4*31.2357-eq+zone*60,rise=Math.round(noon-4*ha),set=Math.round(noon+4*ha);
    const dist=Math.min(Math.abs(now-rise),Math.abs(now-set));
    return {rise,set,riverSky:now>=rise&&now<set?"day":"night",light:dist<48?(now<noon?"dawn":"dusk"):"normal",
      twilight:Math.max(0,1-dist/48).toFixed(3)};
  }
  const start=o=>minutes(o.time),end=o=>start(o)+Number(o.duration||o.lesson.duration||60);
  function schedule({active,H,sel,today,events,isToday,nowMin,dayFinished,uid}){
    const conflicts=new Map();
    const personal=events.filter(e=>e.date===sel);
    let longest=null,occupied=null;
    for(const o of active){
      const clash=active.find(x=>x!==o&&start(o)<end(x)&&end(o)>start(x));
      const appointment=personal.find(e=>minutes(e.time)>=start(o)&&minutes(e.time)<end(o));
      if(clash||appointment)conflicts.set(uid(o),"تداخل مع "+(clash?U().lessonTitle(clash.lesson):appointment.title||"موعد شخصي"));
      if(occupied){
        const from=Math.max(end(occupied),isToday?nowMin:0),gap=start(o)-from;
        if(gap>=15&&gap>(longest?.gap||0)&&!personal.some(e=>minutes(e.time)>=from&&minutes(e.time)<start(o)))
          longest={gap,from,to:start(o)};
      }
      if(!occupied||end(o)>end(occupied))occupied=o;
    }
    const rest=active.filter(o=>!H.ended(o)&&H.rawStatus(o)!=="completed");
    const label=isToday?"النهارده":H.dayName(sel);
    let brief=label+(sel<today?" كان عندك ":" عندك ")+U().countAr(active.length);
    if(!active.length)brief=personal.length?"مفيش حصص، عندك مواعيد شخصية في الجدول.":"يوم فاضي من الحصص، خُد وقتك للراحة.";
    else if(conflicts.size)brief+=" · فيه مواعيد متداخلة، راجع العلامات في الجدول.";
    else if(dayFinished)brief="خلصت حصص النهارده، تسلم إيدك!";
    else if(isToday&&rest.length===1)brief="فاضلك حصة واحدة وتخلّص يومك، ربنا يقوّيك.";
    else if(sel<today)return {brief,conflicts};
    else if(longest)brief+=isToday&&longest.from===nowMin?" · راحة لحد "+time(longest.to):" · أطول راحة من "+time(longest.from)+" لـ "+time(longest.to);
    else if(occupied)brief+=" · آخر حصة بتخلص "+time(end(occupied));
    return {brief,conflicts};
  }
  function individualHistory(M,studentFor){
    const lessons=M.H.lessons();
    const studentKey=L=>{
      const id=L.student_id||studentFor(L)?.id;
      return id?"student:"+id:"lesson:"+L.id;
    };
    const key=lessons.filter(L=>L.type==="teach"&&L.studentType!=="group").map(studentKey).join("|");
    if(M.history?.lessons===lessons&&M.history.key===key&&M.history.date===M.today&&M.history.minute===M.nowMin)return M.history.byId;
    const byId=new Map(),cutoff=M.H.addDays(M.today,-29);
    for(const lesson of lessons){
      if(lesson.type!=="teach"||lesson.studentType==="group")continue;
      const id=studentKey(lesson),a=byId.get(id)||{present:0,absent:0,excused:0,last:null};
      for(const record of lesson.sessionRecords||[]){
        const {date,time}=record;
        if(!date||!time||date>M.today)continue;
        const outcome=U().attendance(M.H,{lesson,record,date,time,kind:record.kind,recordId:record.id});
        if(!U().countedOutcome(outcome))continue;
        if(date>=cutoff)a[outcome]++;
        if(outcome==="present"&&(!a.last||date+time>a.last.date+a.last.time))a.last={date,time,name:lesson.name};
      }
      byId.set(id,a);
    }
    const result=new Map(lessons.filter(L=>L.studentType!=="group"&&L.type==="teach").map(L=>[L.id,byId.get(studentKey(L))]));
    M.history={lessons,key,date:M.today,minute:M.nowMin,byId:result};
    return result;
  }
  function setFocus(M){
    if(!valid(M)||M.c.__savingQuick||M.c.__marking)return;
    M.focus=!M.focus;
    if(M.focus)M.returnDate=M.sel;
    const date=M.focus?M.today:M.returnDate;
    if(M.sel!==date)M.pickDay(date,true);
    update(M,{metric:"",past:false});
    const scroller=q(".scroll")||document.scrollingElement;
    scroller?.scrollTo({top:0,behavior:"instant"});
  }
  function model(ctx){
    const {H,c,sel,today,nowMin,days,occ,uid,view,monday,dayFinished,studentFor}=ctx;
    if(!state||state.c!==c||state.owner!==account(H)){
      if(state&&typeof document!=="undefined"){
        document.querySelector("dialog.day-dialog")?.close();
        dragCleanup();
      }
      state=load(H,c);
    }
    const M=state,p=M.prefs;
    Object.assign(M,ctx);
    if(!M.sky||M.sky.date!==today||M.sky.now!==nowMin)M.sky={...sunlight(today,nowMin),date:today,now:nowMin};
    const {brief,conflicts}=schedule(ctx),history=individualHistory(M,studentFor);
    M.index=new Map(occ.map(o=>[uid(o),o]));
    for(const row of view.visibleRows){
      if(!row.isRow)continue;
      const o=M.index.get(row.uid),L=o.lesson,stats=history.get(L.id);
      const live=row.phase==="live",warning=conflicts.get(row.uid)||"";
      const movable=row.active&&!row.done&&!H.started(o)&&H.rawStatus(o)==="default";
      const group=L.studentType==="group"&&L.type==="teach";
      Object.assign(row,{
        end:time(end(o)),range:row.time+" لحد "+time(end(o)),live,
        remaining:live?"جارية · باقي "+U().hmLong(Math.max(0,end(o)-nowMin)):"",
        warning,conflict:String(!!warning),movable,moveLabel:"نقل حصة "+row.name,move:()=>moveDialog(M,o,sel,o.time),
        person:!!stats||group,staticFace:!stats&&!group,who:(group?"كشف حضور ":"سجل حضور ")+row.name,
        history:()=>group?roll(M,o):person(M,row.name,stats,studentFor(L)),
        absence:stats?.absent>=2?(stats.absent===2?"غاب مرتين في 30 يوم":"غياب متكرر · "+stats.absent+" في 30 يوم"):""
      });
      if(row.showAtt&&group)row.att=()=>roll(M,o);
    }
    const focused=M.focus;
    const shortDay=!focused&&p.agenda&&p.pending&&p.notes&&p.order[2]==="agenda"&&
      ctx.active.length<=2&&view.visibleRows.filter(r=>r.isRow).length<=3;
    return {...notes(M,sel),riverSky:M.sky.riverSky,light:M.sky.light,twilight:M.sky.twilight,
      brief,otherWeek:today<monday||today>days[6].key,calendar:()=>calendar(M),
      toggleFocus:()=>setFocus(M),focused:String(focused),focusLabel:focused?"إنهاء التركيز":"تركيز",
      customize:()=>customize(M),fontSize:p.fontSize,space:p.space,motion:String(p.motion),longDay:String(ctx.active.length>=7),
      cardOrder:shortDay?"panorama":"columns",hasSide:String(side.some(k=>p[k])),finished:dayFinished,
      ...Object.fromEntries([...side,"week","brief"].map(k=>[k+"Visible",String(p[k])])),
      ...Object.fromEntries(p.order.map((k,i)=>[k+"Order",i]))};
  }
  window.V2Day={model,sunlight,schedule,preferences};
  if(typeof document==="undefined")return;

  const q=(s,el=document)=>el.querySelector(s);
  function node(kind,cls,text){
    const el=document.createElement(kind);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  }
  function button(text,cls,fn,label){
    const el=node("button",cls,text);
    el.type="button";el.onclick=fn;
    if(label)el.setAttribute("aria-label",label);
    return el;
  }
  function modal(M,title,cls){
    if(!valid(M)||q("dialog[open]"))return;
    const d=node("dialog","river-dialog day-dialog "+cls),main=node("div","panel-body");
    const head=node("header"),error=node("div","panel-error");
    error.setAttribute("role","alert");d.dir="rtl";d.setAttribute("aria-label",title);
    const close=()=>{if(!d.busy)d.close()};
    head.append(node("h2","",title),button("×","river-close",close,"إغلاق"));
    d.append(head,main,error);
    d.addEventListener("cancel",e=>{if(d.busy)e.preventDefault()});
    d.addEventListener("click",e=>{
      const r=d.getBoundingClientRect();
      if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))close();
    });
    d.onclose=()=>d.remove();
    document.body.append(d);d.showModal();
    return {d,main,error,close};
  }
  function editNote(M,date,t){
    const box=modal(M,"تعديل الملاحظة","edit-note");
    if(!box)return;
    const {main,close,error}=box,field=node("textarea","task-text"),actions=node("div","sheet-actions");
    field.value=t.text;field.maxLength=300;field.rows=3;field.setAttribute("aria-label","نص الملاحظة");
    function change(remove){
      const text=field.value.trim(),items=M.tasks[date]||[];
      if(!remove&&!text){error.textContent="اكتب نص الملاحظة.";return}
      if(items.find(x=>x.id===t.id)?.text!==t.text){error.textContent="الملاحظة اتغيّرت. افتحها تاني.";return}
      const list=remove?items.filter(x=>x.id!==t.id):items.map(x=>x.id===t.id?{...x,text}:x);
      if(!commitNotes(M,{...M.tasks,[date]:list})){error.textContent=M.noteError;return}
      close();notify(M,remove?"اتحذفت الملاحظة":"تم تعديل الملاحظة");
    }
    const del=button("حذف","delete-note",()=>{del.textContent="تأكيد الحذف";del.onclick=()=>change(true)});
    actions.append(button("حفظ التعديل","primary",()=>change(false)),del);
    main.append(field,actions);field.focus();
  }
  function carryNotes(M,date){
    const box=modal(M,"ترحيل المهام المتبقية","carry-notes");
    if(!box)return;
    const {main,close,error}=box,to=M.H.addDays(date,1);
    const rows=M.tasks[date]||[],left=rows.filter(t=>!t.done);
    main.append(node("p","","هتنقل المهام غير المكتملة إلى "+dayText(to)+"، والمهام المكتملة هتفضل في يومها."));
    const list=node("ul","carry-list");
    for(const item of left)list.append(node("li","",item.text));
    main.append(list,button("نقل المهام ("+left.length+")","primary",()=>{
      if(M.tasks[date]!==rows){error.textContent="المهام اتعدّلت. افتح القائمة تاني.";return}
      const data={...M.tasks,[date]:rows.filter(t=>t.done),[to]:[...(M.tasks[to]||[]),...left]};
      if(!commitNotes(M,data)){error.textContent=M.noteError;return}
      close();notify(M,"اتنقلت المهام إلى "+dayText(to));
    }));
  }
  function person(M,name,stats,student){
    const box=modal(M,name,"student-snapshot");
    if(!box||!stats)return;
    const {main,close}=box;
    const n=stats.present+stats.absent+stats.excused;
    const rate=n?Math.round(100*stats.present/n):0;
    const row=node("div","snapshot-row"),dial=node("b","attendance-ring",n?rate+"٪":"—");
    dial.style.setProperty("--portion",rate+"%");
    const copy=node("div");
    copy.append(node("strong","","الحضور في آخر 30 يوم"),node("p","",n?"حضر "+stats.present+" · غاب "+stats.absent+" · بعذر "+stats.excused:"مفيش حضور مسجّل في الفترة دي."));
    row.append(dial,copy);main.append(row);
    if(stats.absent>=2)main.append(node("p","roll-warning","فيه غياب متكرر يستحق المتابعة."));
    const last=stats.last;
    main.append(node("div","last-attended",last?"آخر حضور · "+dayText(last.date)+" "+last.date.slice(0,4)+" · "+time(minutes(last.time)):"لسه مفيش حصة مسجّلة بحضور."));
    if(student)main.append(button("فتح ملف الطالب","primary",()=>{close();M.H.go("student-profile",{id:student.id})}));
  }
  function customize(M){
    const box=modal(M,"تخصيص صفحة اليوم","day-options");
    if(!box)return;
    const {main,error,close}=box;
    let prefs=preferences(M.prefs);
    const labels={pending:"الحضور الفردي",notes:"الملاحظات",agenda:"الأيام السبعة القادمة",brief:"ملخص اليوم",week:"شريط الأسبوع",motion:"حركة مشهد النيل والصفحة"};
    function toggle(k){
      const label=node("label","option-toggle"),check=node("input");
      check.type="checkbox";check.checked=prefs[k];check.onchange=()=>{prefs[k]=check.checked};
      label.append(check,node("span","",labels[k]));return label;
    }
    function orderRows(panel){
      panel.replaceChildren();
      prefs.order.forEach((k,i)=>{
        const item=node("div","order-entry");
        item.append(toggle(k));
        for(const step of [-1,1]){
          const j=i+step;
          const btn=button(step===1?"↓":"↑","sort-card",()=>{
            [prefs.order[i],prefs.order[j]]=[prefs.order[j],prefs.order[i]];
            orderRows(panel);
            panel.children[j].querySelector("button:not(:disabled)")?.focus();
          },(step===1?"تنزيل ":"رفع ")+labels[k]);
          btn.disabled=j<0||j>=side.length;
          item.append(btn);
        }
        panel.append(item);
      });
    }
    function choice(k,label,values){
      const row=node("label","choice-row",label),select=node("select","pref-"+k);
      for(const [value,text] of Object.entries(values))select.append(new Option(text,value));
      select.value=prefs[k];select.onchange=()=>{prefs[k]=select.value};
      row.append(select);return row;
    }
    function render(){
      const order=node("div","cards-order");
      orderRows(order);
      const actions=node("div","sheet-actions");
      actions.append(button("حفظ التخصيص","primary",()=>{
        if(!save(M,"prefs",prefs)){error.textContent=saveError;return}
        close();update(M);notify(M,"تم حفظ شكل الصفحة");
      }),button("استعادة الافتراضي","reset-day",()=>{prefs=defaults();render()}));
      main.replaceChildren(button("وضع التركيز: جدول اليوم لوحده","focus-from-options",()=>{close();if(!M.focus)setFocus(M)}),node("h3","","إظهار الكروت وترتيبها"),order,toggle("week"),
        choice("space","مسافات الجدول",{auto:"تلقائي",compact:"متقارب",airy:"واسع"}),
        choice("fontSize","حجم الخط",{small:"صغير",normal:"متوسط",large:"كبير"}),toggle("motion"),
        node("p","device-note","الملاحظات والتخصيص محفوظين لحسابك في المتصفح ده على الجهاز الحالي."),actions);
    }
    render();
  }
  function calendar(M){
    const box=modal(M,"اختيار يوم","month-picker");
    if(!box)return;
    const {main,close}=box;
    let month=M.sel.slice(0,7)+"-01";
    function draw(){
      const title=node("strong","",U().fmtDay(month,{month:"long",year:"numeric"}));
      title.setAttribute("aria-live","polite");
      const switchMonth=step=>{month=step<0?M.H.addDays(month,-1).slice(0,7)+"-01":M.H.addDays(month,32).slice(0,7)+"-01";draw()};
      const bar=node("div","month-shift");
      bar.append(button("›","",()=>switchMonth(-1),"الشهر السابق"),title,button("‹","",()=>switchMonth(1),"الشهر التالي"));
      const grid=node("div","month-days");
      for(const n of ["ن","ث","ر","خ","ج","س","ح"])grid.append(node("b","",n));
      const first=M.H.addDays(month,-((new Date(month+"T12:00:00").getDay()+6)%7));
      const pick=date=>{close();M.pickDay(date,true)};
      for(let i=0;i<42;i++){
        const key=M.H.addDays(first,i);
        if(i>=28&&i%7===0&&key.slice(0,7)!==month.slice(0,7))break;
        const count=M.H.occurrences(key).filter(x=>!M.H.inactive(x)).length;
        const el=button(Number(key.slice(8)),"month-day",()=>pick(key),dayText(key)+" · "+U().countAr(count));
        el.dataset.outside=String(key.slice(0,7)!==month.slice(0,7));
        el.setAttribute("aria-pressed",String(M.sel===key));
        if(key===M.today)el.setAttribute("aria-current","date");
        if(count)el.append(node("i",""));
        grid.append(el);
      }
      main.replaceChildren(bar,grid,button("الرجوع للنهارده","primary",()=>pick(M.today)));
    }
    draw();
  }

  async function roll(M,o){
    const box=modal(M,"حضور "+U().lessonTitle(o.lesson),"instant-roll");
    if(!box)return;
    const {main,close,error,d}=box,{H}=M;
    main.append(node("p","","جاري تحميل كشف الحضور…"));
    const full=button("فتح الكشف الكامل","full-roll",()=>{close();H.go("attendance",{l:o.lesson.id,d:o.date,t:o.time})});
    let context,stale=false;
    try{context=await H.attendanceLoad(o.lesson.id,o.date,o.time)}catch{}
    if(!valid(M)||!d.open)return;
    const session=context?.session;
    if(context?.state!=="ok"||session?.cancelled||!session?.students?.length){
      const msg=context?.state==="disabled"?"المجموعة دي لسه من غير كشف حضور. فعّله بدوسة، وهيبدأ من الحصة دي.":session?.cancelled?"الحصة دي اتلغت.":context?.state==="nosession"?"مفيش كشف للحصة دي في التاريخ ده.":"تعذّر تحميل الكشف. جرّب تاني.";
      if(context?.state==="disabled"){
        const on=button("فعّل الحضور وابدأ الكشف","primary",async()=>{
          if(on.disabled)return;
          on.disabled=true;error.textContent="";on.textContent="بيتفعّل…";
          let ok=false;try{ok=await H.attendanceEnable(o.lesson.id,o.date)}catch{}
          if(!valid(M)||!d.open)return;
          if(ok){close();roll(M,o);return}
          on.disabled=false;on.textContent="فعّل الحضور وابدأ الكشف";error.textContent="ما اتفعّلش. اتأكد من الاتصال وجرّب تاني.";
        });
        main.replaceChildren(node("p","",msg),on);return;
      }
      main.replaceChildren(node("p","",msg),full);return;
    }
    const students=session.students.map(s=>({...s}));
    const resolver=U().studentResolver(H.students?.()||[]);
    const list=node("div","roster"),count=node("span","roll-count"),bar=node("div","roll-bar");
    const labels={present:"حاضر",absent:"غائب",excused:"بعذر"};
    const all=button("تحديد الكل حاضر","mark-everyone",()=>{
      for(const s of students)s.status="present";
      refresh();
    });
    const saveBtn=button("حفظ الحضور","primary",async()=>{
      if(!valid(M)||d.busy||stale||!students.every(x=>labels[x.status]))return;
      const current=H.findOccurrence({l:o.lesson.id,d:o.date,t:o.time,kind:o.kind,recordId:o.recordId||""});
      if(!current||H.inactive(current)||current.date!==o.date||current.time!==o.time){
        error.textContent="ميعاد الحصة اتغيّر. راجع الجدول وافتح الكشف من جديد.";return;
      }
      d.busy=true;error.textContent="";saveBtn.textContent="جارٍ الحفظ…";
      d.querySelectorAll("button").forEach(b=>b.disabled=true);
      let result;
      try{result=await H.attendanceSave(context,students,session.topic||"")}catch{}
      if(!valid(M))return;
      d.busy=false;
      if(!result?.ok){
        d.querySelectorAll("button").forEach(b=>b.disabled=false);
        saveBtn.textContent="حفظ الحضور";
        if(result?.reason==="changed"){
          stale=true;
          error.textContent="الكشف اتعدل في مكان تاني. حمّل آخر نسخة وراجعها قبل الحفظ.";
          saveBtn.disabled=all.disabled=true;
          list.querySelectorAll("button").forEach(b=>b.disabled=true);
          saveBtn.after(button("تحميل آخر نسخة","primary reload-roll",()=>{
            if(!valid(M))return;
            close();
            roll(M,o);
          }));
        }else error.textContent="تعذّر حفظ الحضور. اختياراتك لسه موجودة، جرّب تاني.";
        return;
      }
      close();
      M.c.__attFor=null;M.c.__attendanceRequest=null;
      update(M,{v2attYm:null});
      notify(M,"تم حفظ حضور "+U().lessonTitle(o.lesson));
    });
    function refresh(){
      const marked=students.filter(s=>labels[s.status]).length;
      count.textContent=marked+" من "+students.length;
      saveBtn.disabled=stale||marked!==students.length;
      for(const [i,row] of Array.from(list.children).entries())
        for(const b of row.querySelectorAll("[data-value]"))b.setAttribute("aria-pressed",String(b.dataset.value===students[i].status));
    }
    for(const s of students){
      const row=node("div","roll-person"),id=resolver(s,o.lesson),face=U().face(s.name,id?.id||s.id,id?.photo_url);
      const avatar=node("span","river-face",face.letter);avatar.dataset.color=face.color;
      if(face.photo){const img=node("img");img.alt="";img.referrerPolicy="no-referrer";img.dataset.portrait=face.photo;avatar.append(img)}
      const who=node("div","roll-who");who.append(avatar,node("bdi","",s.name));
      const past=(context.sessions||[]).filter(x=>!x.cancelled&&x.date+x.time<o.date+o.time)
        .map(x=>({date:x.date,status:x.students?.find(v=>v.id===s.id)?.status})).filter(x=>labels[x.status]).sort((a,b)=>b.date.localeCompare(a.date));
      const last=past.find(x=>x.status==="present"),absences=past.filter(x=>x.status==="absent").length;
      const options=node("div","roll-choices");
      options.setAttribute("role","group");options.setAttribute("aria-label","حضور "+s.name);
      for(const [k,label] of Object.entries(labels)){
        const b=button(label,"",()=>{s.status=k;refresh()});b.dataset.value=k;options.append(b);
      }
      row.append(who);
      if(past.length){
        const rate=Math.round(100*past.filter(x=>x.status==="present").length/past.length);
        row.append(node("small",absences>=2?"roll-warning":"","خلال الشهر · "+rate+"٪"+(last?" · آخر حضور "+dayText(last.date):"")+(absences>=2?" · غياب متكرر":"")));
      }
      row.append(options);list.append(row);
    }
    bar.append(count,all);
    main.replaceChildren(node("p","",dayText(o.date)+" · "+time(start(o))),bar,list,saveBtn,full);refresh();
  }
  function moveDialog(M,o,date,clock){
    const box=modal(M,"نقل "+U().lessonTitle(o.lesson),"move-lesson");
    if(!box)return;
    const {d,main,error,close}=box,{H}=M;
    const fields=node("div","move-fields");
    function field(text,type,value){
      const label=node("label","",text),input=node("input");
      input.type=type;input.value=value;input.required=true;
      input.oninput=validate;label.append(input);fields.append(label);return input;
    }
    const day=field("التاريخ الجديد","date",date),hour=field("وقت البداية","time",clock);
    day.min=H.today();
    const summary=node("div","move-summary"),saveBtn=button("تأكيد النقل","primary",submit);
    function check(){
      if(!day.value||!hour.value)return "اختار التاريخ والوقت.";
      if(day.value<H.today()||day.value===H.today()&&hour.value<H.nowTime())return "اختار موعد لسه مجاش.";
      if(o.date===day.value&&hour.value===o.time)return "اختار وقت أو يوم مختلف.";
      const current=H.findOccurrence({l:o.lesson.id,d:o.date,t:o.time,kind:o.kind,recordId:o.recordId||""});
      if(!current||H.rawStatus(current)!=="default"||H.started(current)||current.date!==o.date||current.time!==o.time||
        current.lesson.duration!==o.lesson.duration||current.lesson.name!==o.lesson.name||
        (current.record?.note||"")!==(o.record?.note||""))return "الحصة اتغيّرت. راجع الجدول وافتحها تاني.";
      const from=minutes(hour.value),to=from+Number(o.duration||o.lesson.duration||60);
      if(to>1440)return "الحصة هتدخل في اليوم التالي. اختار وقت أبكر.";
      if(H.eventsList?.().some(e=>e.date===day.value&&minutes(e.time)>=from&&minutes(e.time)<to))return "الميعاد بيتداخل مع موعد شخصي.";
      return H.moveProblem(current,day.value,hour.value,"once")||"";
    }
    function validate(){
      const problem=check();
      error.textContent=problem;
      summary.textContent=day.value&&hour.value?dayText(day.value)+" · "+time(minutes(hour.value))+" – "+time(minutes(hour.value)+Number(o.duration||o.lesson.duration||60)):"";
      saveBtn.disabled=!!problem;
      return !problem;
    }
    async function submit(){
      if(d.busy||!valid(M)||!validate())return;
      d.busy=true;saveBtn.disabled=day.disabled=hour.disabled=true;saveBtn.textContent="جارٍ النقل…";
      const dest=day.value,at=hour.value;
      let ok;
      try{ok=await H.saveOccurrence(o,"rescheduled",{date:dest,time:at,note:o.record?.note||"",scope:"once",attendanceKind:"move"})}catch{}
      if(!valid(M))return;
      d.busy=false;
      if(!ok){
        saveBtn.disabled=day.disabled=hour.disabled=false;saveBtn.textContent="تأكيد النقل";
        error.textContent="تعذّر نقل الحصة. راجع الاتصال وحاول تاني.";return;
      }
      close();
      if(!M.focus)M.pickDay(dest,true);
      update(M,{metric:""});notify(M,"اتنقلت الحصة إلى "+dayText(dest)+" · "+time(minutes(at)));
    }
    main.append(node("p","","من "+dayText(o.date)+" · "+time(start(o))+"، للمرة دي بس."),fields,summary,saveBtn);
    validate();
  }
  // One pointer model supports mouse, pen and touch. A plain click opens the same confirmation.
  let drag=null,blockClick=false;
  function dragCleanup(){
    if(!drag)return;
    cancelAnimationFrame(drag.frame);
    drag.target?.classList.remove("drop-hot");
    drag.ghost?.remove();drag.dock?.remove();drag.grip.closest(".today-slot")?.classList.remove("moving");
    document.documentElement.classList.remove("day-drag");
    drag=null;
  }
  function targetAt(x,y){return document.elementFromPoint(x,y)?.closest("[data-time],button[data-key],.today-slot,.day-now")}
  function dragTick(){
    if(!drag?.ghost)return;
    const {x,y}=drag;
    const el=targetAt(x,y);
    if(el!==drag.target){
      drag.target?.classList.remove("drop-hot");
      el?.classList.add("drop-hot");drag.target=el;
    }
    const scroll=q(".scroll")||document.scrollingElement;
    const top=drag.dock.getBoundingClientRect().bottom;
    if(y<top+26&&y>top)scroll.scrollBy(0,-10);
    else if(y>innerHeight-54)scroll.scrollBy(0,10);
    drag.frame=requestAnimationFrame(dragTick);
  }
  document.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||e.button!==0||drag||!state)return;
    const grip=e.target.closest(".move-grip");
    if(!grip)return;
    const o=state.index.get(grip.closest("[data-item]").dataset.item);
    if(!o)return;
    grip.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,grip,o,x:e.clientX,y:e.clientY};
  });
  document.addEventListener("pointermove",e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.ghost){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
      const dock=drag.dock=node("div","move-dock"),days=node("div","move-days");
      dock.dir="rtl";
      dock.append(node("strong","","اسحب ليوم أو لفترة فراغ وحدّد الوقت قبل التأكيد"),days);
      const base=state.sel<state.today?state.today:state.sel;
      for(let i=0;i<7;i++){
        const day=state.H.addDays(base,i);
        const chip=button(i?state.H.dayName(day):"نفس اليوم","",()=>{});
        chip.dataset.key=day;chip.append(node("b","",Number(day.slice(8))));days.append(chip);
      }
      drag.ghost=node("div","move-ghost",U().lessonTitle(drag.o.lesson));
      document.body.append(dock,drag.ghost);
      document.documentElement.classList.add("day-drag");
      drag.grip.closest(".today-slot").classList.add("moving");
      drag.frame=requestAnimationFrame(dragTick);
    }
    drag.x=e.clientX;drag.y=e.clientY;
    drag.ghost.style.left=Math.max(6,Math.min(innerWidth-drag.ghost.offsetWidth-6,drag.x+14))+"px";
    drag.ghost.style.top=Math.max(8,drag.y-55)+"px";
  });
  document.addEventListener("pointercancel",dragCleanup);
  window.addEventListener("blur",dragCleanup);
  document.addEventListener("pointerup",e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {o,ghost}=drag;
    const el=ghost?targetAt(e.clientX,e.clientY):null;
    const date=el?.dataset.key||state.sel;
    const at=el?.dataset.time||(el?.matches(".day-now")?state.H.nowTime():state.index.get(el?.dataset.item)?.time)||o.time;
    dragCleanup();
    if(!ghost)return;
    blockClick=true;setTimeout(()=>{blockClick=false},300);
    if(el)moveDialog(state,o,date,at);
  });
  document.addEventListener("click",e=>{
    if(blockClick&&e.target.closest(".move-grip")){e.preventDefault();e.stopImmediatePropagation();blockClick=false}
  },true);
  document.addEventListener("keydown",e=>{
    if(!state||e.isComposing||q("dialog[open]"))return;
    if(e.key==="Enter"&&e.target.matches(".new-note")){e.preventDefault();q(".note-add")?.click()}
    if(e.key==="Escape"){
      if(drag)dragCleanup();
      else if(state.focus)setFocus(state);
    }
  });
  window.addEventListener("storage",e=>{
    const M=state;
    if(!M||!valid(M)||!e.key?.startsWith(M.key))return;
    const current=load(M.H,M.c);
    M.prefs=current.prefs;M.tasks=current.tasks;M.canRead=current.canRead;update(M);
  });
})();
