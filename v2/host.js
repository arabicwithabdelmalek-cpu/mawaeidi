// مواعيدي — الشكل الجديد: شاشات التصميم (ملفات v2/D-*.dc.html كما هي) فوق التطبيق الحالي.
// بيشتغل تلقائي لحساب المدير بس. ?v2=1 يشغّله على الجهاز ده، و ?v2=0 يقفله على الجهاز ده.
// كل الحفظ بيمر على نفس دوال التطبيق القديمة (lessons + persist)، فالبيانات هي هي.
(function(){
  const FLAG="mawaeidi.v2";
  try{
    const q=new URLSearchParams(location.search).get("v2");
    if(q==="1")localStorage.setItem(FLAG,"1");
    if(q==="0")localStorage.setItem(FLAG,"0");
  }catch{}
  const forced=()=>{try{return localStorage.getItem(FLAG)}catch{return null}};
  let adminFor=null,isAdmin=false;
  async function checkAdmin(){
    const id=currentUser?.id||null;
    if(id===adminFor)return;
    adminFor=id;isAdmin=false;
    if(!id||typeof cloud==="undefined"||!cloud)return;
    try{
      const {data,error}=await cloud.from("mawaeidi_usage_admins").select("user_id").eq("user_id",id).maybeSingle();
      isAdmin=!error&&data?.user_id===id&&currentUser?.id===id;
    }catch{isAdmin=false}
    sync();
  }
  const enabled=()=>{const f=forced();if(f==="1")return true;if(f==="0")return false;return isAdmin};

  const listeners=new Set();
  function notify(){listeners.forEach(fn=>{try{fn()}catch(error){console.warn(error)}})}

  // كل شاشة موبايل وقرينتها على الكمبيوتر
  const PAIRS={splash:"desk-splash",onboarding:"desk-onboarding",login:"desk-login",home:"desktop",empty:"desk-empty",
    week:"desk-week",month:"desk-month",add:"desk-add","lesson-form":"desk-lesson",status:"desk-status",
    attendance:"desk-attendance","att-report":"desk-report",students:"desk-students","student-profile":"desk-profile",
    world:"desk-world",reminders:"desk-reminders",trash:"desk-trash",backup:"desk-backup",install:"desk-install",
    "account-m":"account","admin-m":"admin",states:"desk-states"};
  const TO_MOBILE=Object.fromEntries(Object.entries(PAIRS).map(([m,d])=>[d,m]));
  TO_MOBILE["admin-tools"]="admin-m";
  const isDesk=()=>window.innerWidth>=1024;
  function variant(name){
    name=String(name||"home").replace(/^D-/,"").replace(/\.dc\.html.*$/,"");
    if(isDesk())return PAIRS[name]||name;
    return TO_MOBILE[name]||name;
  }

  let frame=null,current=null,params={};
  const stack=[];
  function load(name){
    current=name;
    if(frame)frame.src="./v2/D-"+name+".dc.html?v=2";
  }
  function go(name,p){
    const next=variant(name);
    params=p||{};
    if(current&&current!==next){stack.push(current);try{history.pushState({v2:next},"")}catch{}}
    load(next);
  }
  function back(){const prev=stack.pop();if(prev)load(prev);else load(variant("home"))}
  window.addEventListener("popstate",()=>{if(frame&&stack.length)back()});
  let lastDesk=isDesk();
  window.addEventListener("resize",()=>{const d=isDesk();if(frame&&d!==lastDesk){lastDesk=d;load(variant(current))}});

  function userName(){
    const meta=currentUser?.user_metadata||{};
    const name=[meta.full_name,meta.name,meta.display_name].find(v=>typeof v==="string"&&v.trim());
    return name?name.trim():"";
  }
  async function commit(nextLessons){
    if(!scheduleWriteAllowed())return false;
    const previous=lessons;
    lessons=nextLessons;
    if(!await persist()){lessons=previous;notify();return false}
    render();return true;
  }
  async function setStatus(context,status,note){
    const index=lessons.findIndex(item=>item.id===context.lessonId);if(index<0)return false;
    let next;
    try{next=lessons.map((item,i)=>i===index?lessonWithSessionStatus(item,context,status,"","",note??context.note??""):item)}
    catch(error){console.error(error);return false}
    return commit(next);
  }

  window.MawaeidiV2={
    ready:()=>!!currentUser&&cloudReady,
    user:()=>currentUser,
    userName,
    isAdmin:()=>isAdmin,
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
    commit,
    go,back,params:()=>params,screen:()=>current,isDesk,
    logout:()=>logout(),
    oldUI:()=>{try{localStorage.setItem(FLAG,"0")}catch{};unmount()},
    subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},
    notify
  };
  window.MawaeidiV2Ext=window.MawaeidiV2Ext||{};

  const baseRender=render;
  render=function(...args){const out=baseRender.apply(this,args);notify();return out};

  function mount(){
    if(frame||!currentUser||!cloudReady||!enabled())return;
    frame=document.createElement("iframe");
    frame.id="v2Frame";frame.title="مواعيدي";
    frame.style.cssText="position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#f5f3f5";
    document.body.appendChild(frame);
    document.documentElement.style.overflow="hidden";
    stack.length=0;load(variant("home"));
  }
  function unmount(){if(frame){frame.remove();frame=null;current=null;document.documentElement.style.overflow=""}}
  function sync(){
    if(currentUser&&cloudReady){checkAdmin();if(enabled())mount();else unmount()}
    else{unmount();adminFor=null;isAdmin=false}
  }
  listeners.add(sync);
  setInterval(sync,1000);
})();
