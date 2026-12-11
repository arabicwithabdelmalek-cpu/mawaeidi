// مواعيدي — تشغيل الشكل الجديد (ملفات التصميم كما هي داخل v2/) فوق التطبيق الحالي.
// يعمل فقط على الجهاز اللي اتفتح فيه الرابط بـ ?v2=1 (ويتقفل بـ ?v2=0). الحفظ كله بيمر على نفس دوال التطبيق.
(function(){
  const FLAG="mawaeidi.v2";
  try{
    const q=new URLSearchParams(location.search).get("v2");
    if(q==="1")localStorage.setItem(FLAG,"1");
    if(q==="0")localStorage.removeItem(FLAG);
  }catch{}
  const enabled=()=>{try{return localStorage.getItem(FLAG)==="1"}catch{return false}};
  const listeners=new Set();
  function notify(){listeners.forEach(fn=>{try{fn()}catch(error){console.warn(error)}})}

  function userName(){
    const meta=currentUser?.user_metadata||{};
    const name=[meta.full_name,meta.name,meta.display_name].find(v=>typeof v==="string"&&v.trim());
    return name?name.trim():"";
  }
  async function setStatus(context,status){
    if(!scheduleWriteAllowed())return false;
    const index=lessons.findIndex(item=>item.id===context.lessonId);if(index<0)return false;
    const previous=lessons;
    try{lessons=lessons.map((item,i)=>i===index?lessonWithSessionStatus(item,context,status,"","",context.note||""):item)}
    catch(error){console.error(error);return false}
    if(!await persist()){lessons=previous;notify();return false}
    render();return true;
  }

  window.MawaeidiV2=Object.freeze({
    ready:()=>!!currentUser&&cloudReady,
    userName,
    lessons:()=>lessons,
    occurrences:date=>datedOccurrencesForDate(date,lessons),
    status:o=>occurrenceStatus(o),
    rawStatus:o=>occurrenceRawStatus(o),
    inactive:o=>occurrenceIsInactive(o),
    ended:o=>occurrenceHasEnded(o),
    started:o=>occurrenceHasStarted(o),
    studentTime:o=>studentTimeInfo(o),
    today:()=>currentDateKey(),
    nowTime:()=>currentTimeKey(),
    addDays:(date,n)=>addDaysToDateKey(date,n),
    dayName:date=>dayNameForDateKey(date),
    fmt:t=>fmt(t),
    setStatus,
    subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}
  });

  const baseRender=render;
  render=function(...args){const out=baseRender.apply(this,args);notify();return out};

  let frame=null;
  function mount(){
    if(!enabled()||frame||!currentUser||!cloudReady)return;
    frame=document.createElement("iframe");
    frame.id="v2Frame";frame.title="مواعيدي";
    frame.src="./v2/D-home.dc.html";
    frame.style.cssText="position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#f5f3f5";
    document.body.appendChild(frame);
    document.documentElement.style.overflow="hidden";
  }
  function unmount(){if(frame){frame.remove();frame=null;document.documentElement.style.overflow=""}}
  listeners.add(()=>{if(currentUser&&cloudReady)mount();else unmount()});
  setInterval(()=>{if(currentUser&&cloudReady)mount();else unmount()},1000);
})();
