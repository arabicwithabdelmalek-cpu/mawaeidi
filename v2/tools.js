// Reuse the account's editors and validation over the active V2 screen.
// The parent keeps ownership of all writes and native file pickers.
(function(H){
  const byId=id=>document.getElementById(id);
  const backdrop=byId("toolBackdrop");
  function theme(){
    const root=byId("v2Frame")?.contentDocument?.getElementById("v2root");
    if(!root)return;
    const style=getComputedStyle(root);
    for(const key of ["ink","on-ink","card","text","line","soft","muted","brand","paper"]){
      const value=style.getPropertyValue("--"+key);
      if(value)document.body.style.setProperty("--v2-"+key,value);
    }
  }
  const owner=()=>cloudReady&&currentUser?.id;
  const ready=()=>owner()&&!!byId("v2Frame");
  let active=false;
  new MutationObserver(()=>{
    if(!active||backdrop.classList.contains("show"))return;
    active=false;
    const frame=byId("v2Frame");
    if(frame){frame.inert=false;frame.focus();H.notify()}
  }).observe(backdrop,{attributes:true,attributeFilter:["class"]});
  function overlay(open){
    if(!ready())return;
    theme();
    open();
    if(backdrop.classList.contains("show")){
      active=true;
      byId("v2Frame").inert=true;
    }
  }
  // Build form controls with DOM methods. Labels and option values may come from user data.
  function choose(title,label,options,initial,save,searchable=false){
    const user=owner();
    overlay(()=>openToolDialog(title,label,'<form class="v2-choice"></form>'));
    const form=byId("toolBody").querySelector(".v2-choice");
    if(!form)return;
    const input=document.createElement(options?"select":"input");
    input.required=true;input.setAttribute("aria-label",label);
    if(options){
      const fill=list=>input.replaceChildren(...list.map(o=>new Option(o.l,o.v)));
      fill(options);
      if(searchable){
        const search=document.createElement("input");
        search.type="search";search.placeholder="ابحث باسم البلد أو المدينة";
        search.setAttribute("aria-label",search.placeholder);
        search.oninput=()=>{
          const q=search.value.trim().toLowerCase(),before=input.value;
          const list=options.filter(o=>(o.l+" "+o.v).toLowerCase().includes(q));
          fill(list);
          if(list.some(o=>o.v===before))input.value=before;
          if(!list.length)input.add(new Option("مفيش نتائج",""));
          submit.disabled=!input.value;
        };
        form.append(search);
      }
    }else{input.maxLength=160;input.placeholder=label}
    if(initial)input.value=initial;
    const submit=document.createElement("button"),cancel=document.createElement("button");
    submit.type="submit";submit.textContent="حفظ";submit.className="save";
    cancel.type="button";cancel.textContent="إلغاء";cancel.onclick=()=>closeToolDialog();
    const error=document.createElement("div");error.setAttribute("role","alert");
    form.append(input,error,submit,cancel);
    form.onsubmit=async event=>{
      event.preventDefault();
      if(!ready()||owner()!==user||submit.disabled)return;
      const value=input.value.trim();
      if(!value){error.textContent="اختار قيمة الأول";return}
      submit.disabled=true;
      try{
        const result=await save(value);
        if(owner()===user&&form.isConnected&&result)closeToolDialog();
      }catch{error.textContent="تعذّر الحفظ. راجع الاتصال وحاول تاني."}
      finally{submit.disabled=false}
    };
  }
  function worldPicker(action){
    if(!ready()||!["base","add"].includes(action))return;
    const {base,saved}=H.worldInfo();
    const options=H.zones().filter(o=>action==="base"||!(o.v===base||saved.includes(o.v)));
    choose(action==="base"?"تغيير التوقيت الأساسي":"إضافة بلد","البلد أو المدينة",options,action==="base"?base:null,
      async zone=>{
        if(action==="base"&&zone===base)return true;
        if(!await mutateWorldClock(action,zone))return false;
        H.notify();return true;
      },true);
  }
  function studentTool(action,id){
    if(!ready())return;
    theme();
    if(currentSection!=="students")setSection("students");
    // الشاشات الجديدة: نموذج الطالب والاستيراد بقوا جوه الشكل الجديد
    if(action==="import"){H.go("student-import");return}
    if(action==="new"){H.go("student-form");return}
    if(action==="edit"){H.go("student-form",{id});return}
  }
  function studentBatch(action,ids,onSaved){
    if(!ready())return;
    if(!ids.length){overlay(()=>openToolDialog("الطلاب","حدّد طالب واحد على الأقل.",""));return}
    if(action==="export"){studentsWorkspace.exportByIds(ids);return}
    if(!["status","study_group"].includes(action))return;
    if(currentSection!=="students")setSection("students");
    const title="تعديل "+ids.length+" من الطلاب";
    if(action==="status"){
      choose(title,"الحالة",[...byId("swStatus").options].map(o=>({v:o.value,l:o.text})),null,async value=>{
        if(!await studentsWorkspace.bulkChange(ids,action,value))return false;
        onSaved();H.notify();return true;
      });
      return;
    }
    // النقل لمجموعة عندك بيدخّلهم كشف حصصها كمان، ويخرّجهم من كشف مجموعتهم القديمة
    const S=window.MawaeidiStudentLink,groups=H.groups(),move=async(name,lessons)=>{
      if(!await studentsWorkspace.bulkChange(ids,action,name))return false;
      if(!await H.studentGroups(ids.map(id=>({id,lessons}))))throw new Error("roll");
      onSaved();H.notify();return true;
    };
    const named=()=>choose(title,"اسم المجموعة الجديدة",null,null,value=>{
      const name=S.cleanName(value.replace(/؛/g," ")),g=groups.find(x=>x.id===S.groupId(name));
      return move(g?g.name:name,g?g.lessons.map(L=>L.id):[]);
    });
    if(!groups.length){named();return}
    choose(title,"المجموعة",groups.map(g=>({v:g.key,l:g.name})).concat({v:"+",l:"مجموعة جديدة…"}),null,async key=>{
      if(key==="+"){setTimeout(named,0);return true}
      const g=groups.find(x=>x.key===key);return move(g.name,g.lessons.map(L=>L.id));
    });
  }
  function eventEditor(id,date,time){
    if(!ready())return;
    const existing=id?eventsWorkspace?.list().find(e=>e.id===id):null;
    if(id&&!existing){overlay(()=>openToolDialog("الموعد","الموعد مش موجود. حدّث الصفحة وحاول تاني.",""));return}
    // الشاشة الجديدة لو الإصدار ده من الموقع بيدعمها، وإلا النافذة القديمة
    if(eventsWorkspace?.save&&H.wired("event-editor")){H.go("event-editor",{id:id||"",d:date||"",t:time||""});return}
    overlay(()=>eventsWorkspace?.editor(existing,date,time));
  }
  Object.assign(H,{studentTool,studentBatch,worldPicker,eventEditor,
    removePlace:async zone=>{if(ready()){await removeWorldClockZone(zone);H.notify()}},
    notificationSettings:()=>{
      // تطبيق Android ليه شاشة تنبيهاته الخاصة؛ الويب بيفتح الشاشة الجديدة
      if(!window.MawaeidiNative?.isNative&&H.wired("notif-settings")){H.go("notif-settings");return}
      overlay(()=>openNotificationSettings());
    }});
})(window.MawaeidiV2);
