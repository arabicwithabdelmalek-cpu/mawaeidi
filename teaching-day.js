// The classic dashboard and the embedded Today screens share one account,
// one set of deadlines and one small index of outstanding homework.
(function(root){
"use strict";
const T=root.MawaeidiScheduleTime,S=root.MawaeidiSessionState;
const hour=3600000, grace=48*hour;
const slot=o=>o.date+" "+o.time;
const original=o=>(o.sourceDate||o.date)+" "+(o.sourceTime||o.time);
const student=L=>L.studentType!=="group"&&L.studentIds?.length===1?L.studentIds[0]:"";
const identity=L=>student(L)?"student:"+student(L):"lesson:"+L.id;
function absenceKind(record){
  if(record?.status==="cancelled_counted"&&record.attendanceKind!=="paid")return "absent";
  if(record?.status==="cancelled_unpaid"&&record.attendanceKind==="excused")return "excused";
  return "";
}
const dateText=d=>new Date(d+"T12:00Z").toLocaleDateString("ar-EG",{day:"numeric",month:"long",timeZone:"UTC"});
function create({cloud,account,lessons,recaps,navigate,notify,now=Date.now}){
  let changes=[],epoch=0,dialog=null,targets=new Map(),cache=null;
  let backlog=null,work=[],loaded=0,pending=null,failed=false,serial=0;
  let clockMinute,clockDate;
  const times=new Map();
  function currentDate(){
    const at=now(),minute=Math.floor(at/60000);
    if(clockMinute!==minute){
      clockMinute=minute;clockDate=T.currentDateKey(new Date(at));
    }
    return clockDate;
  }
  function reset(){
    epoch++;serial++;backlog=null;work=[];changes=[];cache=null;pending=null;loaded=0;failed=false;
    dialog?.close();dialog?.remove();dialog=null;
    for(const el of targets.keys())el.replaceChildren();
    targets.clear();times.clear();
  }
  function setPolicy(history){
    if(!Array.isArray(history)||history.length<changes.length)return;
    if(!history.every((x,i)=>Number.isSafeInteger(x?.at)&&typeof x.manual==="boolean"&&(!i||history[i-1].at<x.at)))return;
    changes=history;cache=null;backlog=null;
  }
  function manual(at=now()){
    for(let i=changes.length-1;i>=0;i--)if(changes[i].at<=at)return changes[i].manual;
    return false;
  }
  function deadline(o){
    const key=slot(o);
    if(!times.has(key)){
      if(times.size>4096)times.clear();
      times.set(key,T.wallTimeToInstant(o.date,o.time)?.getTime()||0);
    }
    return times.get(key)+(Number(o.lesson.duration)||60)*60000+grace;
  }
  function requiresConfirmation(o){
    return o.lesson.type==="teach"&&manual(Math.min(now(),deadline(o)));
  }
  function autoDone(o){
    if(!o||o.date>currentDate()||S.occurrenceRawStatus(o)!=="default")return false;
    const at=deadline(o);
    return at<=now()&&(o.lesson.type!=="teach"||!manual(at));
  }
  function awaiting(o){
    if(!o||o.date>currentDate()||S.occurrenceRawStatus(o)!=="default")return false;
    const at=deadline(o),time=now();
    return at-grace<=time&&(at>time||o.lesson.type==="teach"&&manual(at));
  }
  function chargeHint(o){
    if(!awaiting(o))return "";
    if(requiresConfirmation(o))return "مستنية تأكيدك";
    const minutes=Math.max(1,Math.ceil((deadline(o)-now())/60000));
    return "تلقائي بعد "+(minutes<60?minutes+" د":Math.floor(minutes/60)+" س"+(minutes%60?" و"+minutes%60+" د":""));
  }
  function waitingDates(){
    const today=currentDate();
    const dates=new Set();
    for(let i=0;i<4;i++)dates.add(T.addDaysToDateKey(today,-i));
    // Only the intervals with manual confirmation can have an older backlog.
    changes.forEach((change,i)=>{
      if(!change.manual||change.at>now())return;
      const start=T.currentDateKey(new Date(change.at-grace-12*hour));
      const end=T.currentDateKey(new Date(Math.min(now(),changes[i+1]?.at||now())-grace));
      for(let d=start;d<=end;d=T.addDaysToDateKey(d,1))dates.add(d);
    });
    return [...dates].sort().reverse();
  }
  // Share the backlog across the sidebar, quick actions and attendance.
  // Grouping once avoids walking months of history on every UI update.
  function waiting(){
    const list=lessons(),minute=Math.floor(now()/60000);
    if(backlog&&backlog.list===list&&backlog.minute===minute)return backlog.items;
    const teach=list.filter(l=>l.type==="teach"),items=new Map();
    for(const date of waitingDates()){
      const pending=S.datedOccurrencesForDate(date,teach).filter(awaiting);
      if(pending.length)items.set(date,pending);
    }
    backlog={list,minute,items};
    return items;
  }
  function tasks(){
    const list=lessons(),minute=Math.floor(now()/60000);
    if(cache&&cache.list===list&&cache.minute===minute)return cache.data;
    const today=currentDate(),teach=list.filter(l=>l.type==="teach");
    const byId=new Map(teach.map(l=>[l.id,l])),packages=[],attendance=[],absence=[],homework=[];
    const history=new Map(),packageMap=new Map();
    for(const l of teach){
      if(l.billing?.mode==="package"){
        const info=root.MawaeidiV2?.pkg?.(l);
        if(info){
          packageMap.set(l,info);
          if(info.left===1&&!l.pauses?.some(p=>!p.to))packages.push({lesson:l,info,detail:"اتحسب "+info.used+" من "+info.size});
        }
      }
      if(l.studentType==="group")continue;
      const id=identity(l);
      for(const r of l.sessionRecords||[]){
        if(!["completed","free","cancelled_counted","cancelled_unpaid"].includes(r.status)||r.date>today)continue;
        if(!history.has(id))history.set(id,[]);
        history.get(id).push({lesson:l,r});
      }
    }
    for(const records of history.values()){
      records.sort((a,b)=>slot(b.r).localeCompare(slot(a.r)));
      const latest=[];
      for(const {lesson,r} of records){
        if(!S.datedOccurrencesForDate(r.date,[lesson]).some(o=>o.recordId===r.id&&deadline(o)-grace<=now()))continue;
        if(!absenceKind(r))break;
        latest.push({lesson,r});
        if(latest.length===2)break;
      }
      if(latest.length<2)continue;
      const [last,before]=latest;
      absence.push({lesson:last.lesson,detail:dateText(before.r.date)+" و"+dateText(last.r.date),record:last.r});
    }
    for(const [date,items] of waiting()){
      for(const o of items){
        const info=packageMap.get(o.lesson);
        const billable=info?.sessions.some(s=>slot(s)===slot(o));
        const hint=chargeHint(o);
        const deduction=billable&&!requiresConfirmation(o);
        attendance.push({lesson:o.lesson,o,deduction,detail:dateText(date)+" · "+T.fmt(o.time)+" · "+(deduction?"خصم ":"")+hint});
      }
    }
    attendance.sort((a,b)=>Number(b.deduction)-Number(a.deduction)||deadline(a.o)-deadline(b.o));
    // The index contains identifiers only. Fetch the private note on demand.
    for(const row of work){
      const l=byId.get(row.lesson_id);
      if(!l||row.student_id&&student(l)!==row.student_id)continue;
      const move=l.sessionRecords?.find(r=>r.kind==="replacement"&&original(r)===row.source_slot);
      const date=move?.date||row.source_slot.slice(0,10);
      const o=S.datedOccurrencesForDate(date,[l]).find(x=>original(x)===row.source_slot);
      if(!o||S.occurrenceIsInactive(o)||deadline(o)-grace>now())continue;
      homework.push({lesson:l,o,detail:"واجب "+dateText(o.date)+" · "+T.fmt(o.time)});
    }
    const data={attendance,packages,homework,absence};
    cache={list,minute,data};return data;
  }
  async function refresh(force=false){
    const owner=account();
    if(!owner||!cloud)return;
    if(!targets.size){if(force)loaded=0;return}
    if(!force&&(pending||loaded&&now()-loaded<60000))return;
    const token=++serial;
    pending=token;
    try{
      const q=cloud.from("mawaeidi_lesson_recaps").select("lesson_id,student_id,source_slot")
        .eq("user_id",owner).eq("reviewed",false).neq("homework","").order("source_slot",{ascending:false}).order("id");
      const result=[];
      for(let page=1;;page++){
        const rows=await q.fetchPage(page,150);
        if(owner!==account()||token!==serial)return;
        result.push(...rows);
        if(rows.length<150)break;
      }
      work=result;failed=false;
    }catch{if(owner===account()&&token===serial)failed=true}
    finally{
      if(owner===account()&&token===serial){
        pending=null;loaded=now();cache=null;repaint();
      }
    }
  }
  function node(tag,cls,text){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    return el;
  }
  function button(cls,label,click){
    const b=node("button",cls,label);b.type="button";b.onclick=click;return b;
  }
  const labels={attendance:"تسجيل الحضور",packages:"آخر حصة في الباقة",homework:"مراجعة الواجب",absence:"غياب مرتين ورا بعض"};
  const paths={
    attendance:"M6 5H4v16h16V5h-2M8 3h8v4H8zM8 14l3 3 5-6",
    packages:"M3 6h18v13H3zM3 10h18M7 15h3",
    homework:"M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M6 9l2 .5",
    absence:"M15 20c0-8-13-8-13 0M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 9l5 5M17 14l5-5",
    list:"M9 6h12M9 12h12M9 18h12M3 5l1 1 2-2M3 11l1 1 2-2M3 17l1 1 2-2",
    settings:"M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0"
  };
  function icon(name){
    const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),p=document.createElementNS(ns,"path");
    svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");p.setAttribute("d",paths[name]);svg.append(p);return svg;
  }
  function panel(title,el){
    dialog?.close();
    const d=node("dialog","td-dialog");dialog=d;
    d.dir="rtl";d.setAttribute("aria-label",title);
    if(el?.ownerDocument.documentElement.dataset.colorScheme==="dark")d.dataset.colorScheme="dark";
    const head=node("div","td-head"),close=button("td-close","×",()=>d.close());
    close.setAttribute("aria-label","إغلاق");
    head.append(node("h2","",title),close);d.append(head);
    d.onclose=()=>{if(dialog===d)dialog=null;d.remove()};
    document.body.append(d);d.showModal();
    return d;
  }
  function settings(el){
    const owner=account(),version=epoch;
    if(!owner)return;
    const d=panel("تأكيد الحضور والخصم",el),revision=changes.length;
    const form=node("form","td-options");
    const choices=[
      ["auto","تلقائي بعد ٤٨ ساعة","لو ما سجّلتش الحصة، هتتحسب بعد ٤٨ ساعة من نهايتها. هتلاقي تنبيه في صفحة اليوم قبل خصمها من الباقة."],
      ["manual","تأكيد يدوي","الحصة تفضل مستنية تسجيلك، ومفيش خصم تلقائي من الباقة مهما عدى وقت."]
    ];
    for(const [id,title,hint] of choices){
      const label=node("label","td-option"),input=node("input"),text=node("span");
      input.type="radio";input.name="mode";input.value=id;input.checked=(id==="manual")===manual();
      text.append(node("strong","",title),node("small","",hint));label.append(input,text);form.append(label);
    }
    const message=node("div","td-error");message.setAttribute("role","alert");
    const save=node("button","td-save","حفظ الاختيار");save.type="submit";
    form.append(node("p","td-help","الاختيار لكل حصص التدريس على حسابك. بيطبّق على الحصص اللي مهلة الـ٤٨ ساعة بتاعتها لسه ما خلصتش، والحسابات السابقة بتفضل زي ما هي."),message,save);
    d.append(form);
    form.onsubmit=async e=>{
      e.preventDefault();
      if(save.disabled||owner!==account()||version!==epoch)return;
      const mode=form.elements.mode.value==="manual";
      if(mode===manual()){d.close();return}
      save.disabled=true;save.textContent="بنحفظ…";message.textContent="";
      try{
        const {data,error}=await cloud.rpc("mawaeidi_set_attendance_policy",{manual:mode,revision});
        if(owner!==account()||version!==epoch)return;
        if(error||!Array.isArray(data?.policy))throw Error();
        setPolicy(data.policy);notify();repaint();
        if(data.status==="saved")d.close();
        else {message.textContent="الاختيار اتغيّر على جهاز تاني. اقفل وافتح الإعداد من جديد.";return}
      }catch{message.textContent="تعذّر الحفظ. راجع الاتصال وجرّب تاني."}
      save.disabled=false;save.textContent="حفظ الاختيار";
    };
  }
  function act(kind,item,el){
    if(!account())return;
    if(kind==="homework"){recaps.open(item.o,el);return}
    navigate(kind,item);
  }
  function openItems(kind,el){
    const items=tasks()[kind];
    if(items.length===1){act(kind,items[0],el);return}
    const d=panel(labels[kind],el);
    for(const item of items){
      const line=button("td-person","",()=>{d.close();act(kind,item,el)});
      const text=node("span");
      text.append(node("strong","",item.lesson.name),node("small","",item.detail));
      line.append(text,node("b","","‹"));d.append(line);
    }
  }
  function draw(el){
    const data=tasks(),kinds=Object.keys(labels).filter(k=>data[k].length);
    const current=targets.get(el);
    const compact=el.classList.contains("td-compact")||!el.closest(".day-pending")&&el.clientWidth<580;
    if(!current||current.data===data&&current.failed===failed&&current.compact===compact&&el.childNodes.length)return;
    current.data=data;current.failed=failed;current.compact=compact;
    const head=node("div","td-head"),title=node("h2","","محتاج منك النهارده");
    title.prepend(icon("list"));
    const policy=button("td-settings",manual()?"يدوي":"تلقائي",()=>settings(el));
    policy.prepend(icon("settings"));policy.title="طريقة تأكيد الحضور والخصم";
    policy.setAttribute("aria-label",policy.title+"، "+(manual()?"يدوي":"تلقائي بعد ٤٨ ساعة"));
    head.append(title,policy);
    const rows=node("div","td-rows");
    for(const k of kinds){
      const items=data[k],first=items[0],line=button("td-line td-"+k,"",()=>openItems(k,el));
      const text=node("span","td-label"),sub=first.lesson.name+(items.length>1?" و"+(items.length-1)+" كمان":"");
      const urgent=k==="attendance"&&first.deduction;
      const detail=urgent?first.lesson.name+" · "+first.detail.split(" · ").at(-1):
        k==="packages"&&items.length===1?sub+" · "+first.detail:sub;
      text.append(node("strong","",labels[k]),node("small",urgent?"td-urgent":"",detail));
      const count=node("span","td-count",String(items.length));
      line.append(icon(k),text,count,node("span","td-arrow","‹"));rows.append(line);
    }
    if(failed)rows.append(button("td-retry","تعذّر تحديث الواجبات · إعادة المحاولة",()=>refresh(true)));
    if(!kinds.length&&!failed)rows.append(node("div","td-empty",pending?"بنتحقق من الواجبات…":"كل المهام خلصت لحد دلوقتي"));
    if(compact&&kinds.length){
      const total=kinds.reduce((n,k)=>n+data[k].length,0);
      const toggle=button("td-expand","",()=>{current.open=!current.open;sync()});
      toggle.append(...title.childNodes,node("b","td-total",String(total)),node("span","td-caret","⌄"));
      title.append(toggle);
      const charge=data.attendance.find(i=>i.deduction);
      const warning=charge?button("td-warning",charge.lesson.name+" · "+charge.detail.split(" · ").at(-1),()=>act("attendance",charge,el)):null;
      const sync=()=>{
        toggle.setAttribute("aria-expanded",String(!!current.open));rows.hidden=!current.open;
        if(warning)warning.hidden=!!current.open;
      };
      sync();el.replaceChildren(head,...(warning?[warning]:[]),rows);
    }else el.replaceChildren(head,rows);
  }
  function connected(el){return el.isConnected&&el.ownerDocument.defaultView?.document===el.ownerDocument}
  function repaint(){
    for(const el of targets.keys()){
      if(!connected(el))targets.delete(el);
      else draw(el);
    }
  }
  function mount(el,active=true){
    for(const target of targets.keys())if(!connected(target))targets.delete(target);
    if(!el)return;
    if(!account()||!active||!lessons().some(l=>l.type==="teach")){
      targets.delete(el);if(el.childNodes.length)el.replaceChildren();return;
    }
    if(!targets.has(el))targets.set(el,{});
    refresh();draw(el);
  }
  return {autoDone,awaiting,deadline,chargeHint,requiresConfirmation,waiting,manual,setPolicy,settings,reset,mount,refresh,tasks,
    get revision(){return changes.length}};
}
root.MawaeidiTeachingDay={create,absenceKind};
})(typeof window!=="undefined"?window:globalThis);
