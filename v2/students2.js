// شاشات الطلاب الجديدة: نموذج الطالب (إضافة وتعديل وقص الصورة)، الاستيراد، المتابعات وسجل التعديلات،
// الفلتر المحفوظ، ملخص الطلاب، وحساب الطالب على الموقع. كله بنفس سجل الطلاب القديم وقواعده.
(function(){
  const A=window.V2A=window.V2A||{},U=window.V2U;
  const {fmtDay}=U;
  const prevent=e=>{try{e&&e.preventDefault&&e.preventDefault()}catch{}};
  const act=fn=>e=>{prevent(e);fn(e)};
  const val=e=>String(e&&e.target?e.target.value:"");
  const SEG=on=>on?"background: var(--card); color: var(--brand); box-shadow: 0 1px 3px rgba(0,0,0,.12)":"background: transparent; color: var(--muted)";
  const CHIP=on=>on?"background: var(--ink); color: var(--on-ink); border: 1px solid var(--ink)":"background: var(--card); color: var(--text); border: 1px solid var(--line)";
  const toaster=c=>t=>{c.setState({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>{try{c.setState({x_toast:""})}catch{}},3200)};
  const KEYS=["username","login_password","first_name","last_name","country","status","institute","study_group","distinguishing_mark","email","whatsapp","telegram",
    "current_level","study_type","course_book","communication_language","joined_on","educational_notes","student_account_url"];
  const MAX={username:120,login_password:240,first_name:120,last_name:120,country:120,institute:160,study_group:160,distinguishing_mark:160,email:254,whatsapp:80,
    telegram:120,course_book:240,communication_language:120,joined_on:10,educational_notes:20000,student_account_url:2048};
  const known=v=>{v=String(v||"").trim();return v&&v!=="غير محدد"?v:""};
  const fullName=s=>[s.first_name,s.last_name].map(x=>String(x||"").trim()).filter(Boolean).join(" ");
  const dateAr=v=>{const k=String(v||"").slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(k)?fmtDay(k,{day:"numeric",month:"long",year:"numeric"}):""};
  const AV_COUNT=12;
  const avatarKey=id=>"mawaeidi.v2.avatar."+id;
  const photoKey=id=>"mawaeidi.v2.photo."+id;
  // صورة قديمة اتحفظت على الجهاز من شاشة الحصة قبل ما الصورة تبقى في الملف
  const devicePhoto=id=>{try{const v=id&&localStorage.getItem(photoKey(id));return /^data:image\/(?:png|jpeg|webp);base64,/.test(v||"")?v:""}catch{return ""}};
  const readAvatar=id=>{try{const v=id&&localStorage.getItem(avatarKey(id));return /^avatar-(\d|1[0-2])$/.test(v||"")?v:""}catch{return ""}};

  // ===== المجموعة في ملف الطالب: مربعات بتتعلّم، والطالب ممكن يكون في أكتر من مجموعة =====
  function groupField(c,H,student){
    const st=c.state||{},set=o=>c.setState(o),S=U.link(),list=S&&H.groups?H.groups():[];
    // المتعلّم من الأول: اللي هو في كشفها، أو اسمها مكتوب في ملفه
    const own=student&&S?S.teamsOf(student,list):[],was=own.map(g=>g.key);
    own.forEach(g=>{if(!list.includes(g))list.push(g)});
    (st.gNew||[]).forEach(name=>{const g=U.namedGroup(list,name);if(g&&!list.includes(g))list.push(g)});
    const on=()=>c.state.gOn||was,typed=()=>c.state.gTyping?U.namedGroup(list,c.state.gText):null;
    const put=()=>{const g=typed();set({gTyping:false,gText:"",msg:"",...(g?{gOn:[...new Set(on().concat(g.key))],gNew:list.includes(g)?st.gNew:(st.gNew||[]).concat(g.name)}:{})})};
    const show=U.foldGroups(list,was.concat(on()),!!st.gAll);
    return {was,touched:()=>!!(c.state.gOn||typed()),
      picked:()=>{const g=typed();return list.filter(x=>x===g||on().includes(x.key)).concat(g&&!list.includes(g)?[g]:[])},
      vals:{gs:show.map(g=>{const sel=on().includes(g.key);return {n:g.name,t:U.groupTimes(H,g),on:String(sel),tick:sel,
          pick:()=>set({gOn:sel?on().filter(k=>k!==g.key):on().concat(g.key),msg:""})}}),
        gMore:show.length<list.length,gAllText:"كل المجموعات ("+list.length+")",gAll:()=>set({gAll:true}),
        gPlain:!st.gTyping,gTyping:!!st.gTyping,gText:st.gText||"",gType:e=>set({gText:val(e)}),gPut:put,
        gNew:()=>{set({gTyping:true,gText:""});setTimeout(()=>document.querySelector(".gp-in")?.focus(),60)},
        gKey:e=>{if(e.key==="Enter"){prevent(e);put()}else if(e.key==="Escape"){e.stopPropagation?.();set({gTyping:false,gText:""})}}}};
  }

  // ===== نموذج الطالب =====
  function formModel(c,H,desk){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const p=H.params()||{},id=p.id||null;
    const list=H.students(),student=id?list.find(s=>s.id===id):null;
    const back=act(()=>H.back());
    if(id&&!student){
      return {title:H.studentsReady()?"الطالب ده مش موجود":"بنحمّل بيانات الطالب…",subtitle:"",back,isEdit:false,save:act(()=>{}),busy:"false",saveLabel:"رجوع",
        hasMsg:false,msg:"",toastOn:false,toast:"",countries:[],studyTypes:[],statuses:[],levels:[],avs:[],gs:[],gPlain:false,gTyping:false,gMore:false,noPic:true,hasPic:false,stInitial:"؟",...fieldVals({},()=>{})};
    }
    // المسودة بتبدأ من بيانات الطالب مرة واحدة لكل فتحة
    if(c.__sfFor!==(id||"new")){c.__sfFor=id||"new";c.__file=null;if(c.__url){try{URL.revokeObjectURL(c.__url)}catch{}}c.__url="";
      const draft={};KEYS.forEach(k=>{draft[k]=student?String(student[k]??""):""});
      if(!student){draft.status="حالي";draft.current_level="غير محدد";draft.study_type="غير محدد"}
      const first={sf:draft,av:student?readAvatar(student.id):"",zoom:1,rmPic:false,gOn:null,gNew:null,gText:"",gTyping:false,gAll:false};
      queueMicrotask(()=>set({...first,msg:"",busy:false,trashArm:false}));
      c.state=Object.assign({},c.state,first);
    }
    const sf=(c.state||{}).sf||{};
    const opts=H.studentOptions()||{statuses:["حالي","سابق","متوقف مؤقتًا","جديد","غير محدد"],levels:["مبتدئ","متوسط","متقدم","غير محدد"],studyTypes:["فردي","مجموعة","غير محدد"],countries:[]};
    const setField=(k,v)=>{const next=Object.assign({},c.state.sf,{[k]:v});set({sf:next,msg:""})};
    const name=fullName(sf)||fullName(student||{});
    // الصورة: ملف جديد بالتكبير، أو الصورة المحفوظة، أو شكل من الأشكال
    const existing=student?student.photo_url||devicePhoto(student.id):"",hasExisting=!!existing&&!st.rmPic;
    const avatar=st.av||"";
    let picSrc="",picSize="100%",picFit="cover";
    if(c.__url){picSrc=c.__url;picSize=Math.round((Number(st.zoom)||1)*100)+"%"}
    else if(avatar){picSrc="assets/"+avatar+".webp";picSize="80%";picFit="contain"}
    else if(hasExisting)picSrc=existing;
    const photoPicked=e=>{
      const file=e&&e.target&&e.target.files&&e.target.files[0];
      if(e&&e.target)try{e.target.value=""}catch{}
      if(!file)return;
      if(!/^image\/(jpeg|png|webp)$/.test(file.type)){toast("الصورة لازم تكون JPG أو PNG أو WebP");return}
      if(file.size>10*1024*1024){toast("الصورة أكبر من 10 ميجا");return}
      if(c.__url){try{URL.revokeObjectURL(c.__url)}catch{}}
      c.__file=file;c.__url=URL.createObjectURL(file);set({av:"",rmPic:false,zoom:1});
    };
    const removePic=act(()=>{
      if(c.__file){c.__file=null;try{URL.revokeObjectURL(c.__url)}catch{}c.__url="";set({zoom:1});return}
      if(avatar){set({av:""});return}
      if(hasExisting)set({rmPic:true});
    });
    const canRemove=!!(c.__file||avatar||hasExisting);
    // «واقف» أو «خلّص»: لو ليه حصص فردية شغالة بنعرض توقيفها معاه (المجموعة مش بتقف علشان طالب واحد)
    const STOPPED=["متوقف مؤقتًا","سابق"],isStopped=v=>STOPPED.includes(String(v||"").trim());
    let own=[];
    if(student&&isStopped(sf.status)&&!isStopped(student.status)&&H.pauseLessons&&U.studentEntries){
      try{const e=U.studentEntries(H,c).entries.find(x=>x.id===student.id);own=((e&&e.lessons)||[]).filter(L=>L.type==="teach"&&L.studentType!=="group"&&!(H.lessonPaused&&H.lessonPaused(L)))}catch{own=[]}
    }
    const askPause=own.length>0,group=groupField(c,H,student);
    const save=act(()=>{
      if(st.busy)return;
      const draft=Object.assign({},c.state.sf);
      if(!String(draft.first_name||"").trim()){set({msg:"الاسم الأول مطلوب."});return}
      if(!known(draft.status))draft.status="حالي";
      // اللي بطّل بيفضل كشف مجموعته زي ما هو، غير لو المعلم غيّر المجموعة بإيده
      const picked=group.picked(),join=group.touched()||!isStopped(draft.status);
      if(join){
        draft.study_group=U.link()?.groupsText([...new Set(picked.map(g=>g.name))])??draft.study_group;
        if(picked.length&&!known(draft.study_type))draft.study_type="مجموعة";
        else if(!picked.length&&group.was.length&&draft.study_type==="مجموعة")draft.study_type="غير محدد";
      }
      const stopIds=askPause&&st.stopLessons!==false?own.map(L=>L.id):[];
      set({busy:true,msg:""});
      const file=c.__file,chosen=st.av||"";
      // اختيار شكل بيشيل الصورة المرفوعة، عشان الشكل هو اللي يظهر في كل مكان
      H.studentSave(id,draft,{photoFile:file,photoZoom:Number(st.zoom)||1,removePhoto:!file&&(st.rmPic||(!!chosen&&hasExisting)),
        ...(join?{groups:picked.flatMap(g=>g.lessons.map(L=>L.id))}:{})})
        .then(r=>r&&r.ok&&stopIds.length?Promise.resolve(H.pauseLessons(stopIds,true)).then(ok=>ok?r:Object.assign({},r,{pauseFailed:true})):r).then(r=>{
        if(!r||!r.ok){set({busy:false,msg:(r&&r.message)||"مقدرناش نحفظ، جرّب تاني."});return}
        const sid=r.student&&r.student.id;
        try{if(sid){if(chosen)localStorage.setItem(avatarKey(sid),chosen);else if(file||st.rmPic)localStorage.removeItem(avatarKey(sid));if(!r.photoFailed&&(chosen||file||st.rmPic))localStorage.removeItem(photoKey(sid))}}catch{}
        c.__file=null;if(c.__url){try{URL.revokeObjectURL(c.__url)}catch{}}c.__url="";c.__sfFor=null;
        set({busy:false});
        const inGroups=picked.length?" في "+picked.map(g=>U.groupLabel(g.name)).join(" و"):"";
        if(r.groupFailed){
          const bad="اتحفظت البيانات، بس ما دخلش كشف المجموعة. افتح ملفه واحفظ تاني.";
          if(student)toast(bad);else{H.flash?.(bad);H.go("student-profile",{id:sid})}
          return;
        }
        const note=r.photoFailed?"اتحفظت البيانات، بس الصورة ما اتحفظتش. جرّب تختارها تاني.":r.created?"✓ اتضاف "+(fullName(r.student)||"الطالب")+inGroups:"✓ اتحفظت التعديلات";
        if(r.photoFailed){toast(note);return}
        if(r.pauseFailed){toast("اتحفظت البيانات، بس حصصه ما وقفتش. جرّب تاني.");return}
        if(H.flash)H.flash(note.replace(/^✓ /,""));
        if(student)H.back();else H.go("student-profile",{id:sid});
      }).catch(()=>set({busy:false,msg:"مقدرناش نحفظ، اتأكد من النت وجرّب تاني."}));
    });
    const trash=act(()=>{
      if(!student||st.busy)return;
      if(!st.trashArm){set({trashArm:true});clearTimeout(c.__ta);c.__ta=setTimeout(()=>{try{set({trashArm:false})}catch{}},4000);return}
      set({busy:true,trashArm:false});
      H.studentTrash(student.id).then(ok=>{set({busy:false});if(ok){H.go("students");if(H.flash)H.flash("اتنقل للسلة، وتقدر ترجّعه منها خلال 30 يوم")}else toast("مقدرناش ننقل الطالب للسلة، جرّب تاني")})
        .catch(()=>{set({busy:false});toast("مقدرناش ننقل الطالب للسلة، جرّب تاني")});
    });
    const updated=student&&(student.updated_at||student.created_at);
    return {back,isEdit:!!student,title:student?"تعديل بيانات "+(fullName(student)||"الطالب"):"إضافة طالب جديد",
      subtitle:"الاسم بس المطلوب، والباقي اختياري",
      hint:student?(updated?"آخر تعديل "+dateAr(updated)+" · بيتسجل في سجل تعديلات الطلاب":"بيتسجل في سجل تعديلات الطلاب"):"تقدر تكمّل باقي البيانات بعدين",
      stInitial:(Array.from(name.trim())[0])||"؟",noPic:!picSrc,hasPic:!!picSrc,picSrc,picSize,picFit,
      photoPicked,pickLabel:c.__file||hasExisting?"تغيير الصورة":desk?"اختيار صورة":"اختيار وقص صورة",
      hasZoom:!!c.__file,zoom:String(st.zoom||1),zoomSet:e=>set({zoom:Math.min(3,Math.max(1,Number(val(e))||1))}),
      removePic,canRemovePic:canRemove,noRemove:String(!canRemove),removeLabel:"حذف الصورة",
      picHint:c.__file?"الصورة هتتقص مربع من النص وتتحفظ مع البيانات.":st.rmPic?"الصورة هتتمسح لما تحفظ.":"JPG أو PNG أو WebP، لحد 10 ميجا. بتتصغّر وتتحفظ بشكل خاص.",
      avs:Array.from({length:AV_COUNT},(_,i)=>{const k="avatar-"+(i+1);return {src:"assets/"+k+".webp",l:"شكل "+(i+1),sel:String(avatar===k),
        st:avatar===k?"border: 2px solid var(--fab); background: var(--learn-bg)":"border: 1px solid var(--line); background: var(--paper)",
        pick:act(()=>{if(avatar===k){set({av:""});return}if(c.__file){c.__file=null;try{URL.revokeObjectURL(c.__url)}catch{}c.__url=""}set({av:k})})}}),
      // «جديد» جوه «بيدرس»، والقيمة المحفوظة ما بتتغيّرش غير لو اختار حالة تانية
      statuses:[["حالي","بيدرس"],["متوقف مؤقتًا","واقف مؤقتًا"],["سابق","خلّص معايا"]].map(([v,l])=>{const on=sf.status===v||(v==="حالي"&&!isStopped(sf.status));
        return {l,sel:String(on),st:CHIP(on),pick:act(()=>{if(!on)setField("status",v)})}}),
      askPause,pauseOn:String(st.stopLessons!==false),pauseToggle:()=>set({stopLessons:st.stopLessons===false}),
      pauseText:own.length===1?"وقّف حصته كمان":own.length===2?"وقّف حصتينه كمان":"وقّف حصصه كمان ("+own.length+")",
      // اللي متسجل جوه كل جزء مقفول، عشان ما يفتحوش علشان يعرف
      studyHint:[known(sf.current_level),known(sf.study_type),known(sf.course_book),known(sf.institute)].filter(Boolean).slice(0,3).join(" · ")||"المستوى والكتاب ونوع الدراسة",
      contactHint:[sf.whatsapp&&"واتساب",sf.telegram&&"تيليجرام",sf.email&&"إيميل",sf.login_password&&"كلمة سر"].filter(Boolean).join(" · ")||"واتساب وإيميل وحسابه على الموقع",
      levels:opts.levels.filter(x=>x!=="غير محدد").map(l=>({l,sel:String(sf.current_level===l),st:CHIP(sf.current_level===l),pick:act(()=>setField("current_level",sf.current_level===l?"غير محدد":l))})),
      studyTypes:opts.studyTypes.map(v=>({v,l:v==="غير محدد"?"مش محدد":v})),
      countries:(opts.countries||[]).map(x=>({v:x.name})),
      ...fieldVals(sf,setField),...group.vals,pwType:"password",
      save,busy:String(!!st.busy),saveLabel:st.busy?"بنحفظ…":student?"حفظ التعديلات":"إضافة الطالب",
      trash,trashLabel:st.trashArm?"دوس تاني للتأكيد":"نقل إلى السلة",
      hasMsg:!!st.msg,msg:st.msg||"",toastOn:!!st.x_toast,toast:st.x_toast||""};
  }
  function fieldVals(sf,setField){
    const o={};
    KEYS.forEach(k=>{o["f_"+k]=String(sf[k]??"");o["set_"+k]=e=>setField(k,val(e).slice(0,MAX[k]||20000));o["max_"+k]=String(MAX[k]||20000)});
    return o;
  }

  // ===== استيراد الطلاب من ملف CSV =====
  const STEPS=["اختيار الملف","المراجعة","تم"];
  function importModel(c,H){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const step=st.impStep||1,plan=c.__plan;
    const close=act(()=>{c.__plan=null;H.back()});
    const filePicked=e=>{
      const file=e&&e.target&&e.target.files&&e.target.files[0];
      if(e&&e.target)try{e.target.value=""}catch{}
      if(!file||st.reading)return;
      set({reading:true,err:""});
      H.studentPlanImport(file).then(r=>{
        if(!r||!r.ok){set({reading:false,err:(r&&r.message)||"مقدرناش نقرا الملف."});return}
        c.__plan=r;set({reading:false,impStep:2,impErr:""});
      }).catch(()=>set({reading:false,err:"مقدرناش نقرا الملف."}));
    };
    const RESULT={create:["هيتضاف","var(--brand)"],exists:["اسم المستخدم موجود، هيتخطّى","var(--learn)"],problem:["","var(--bad)"]};
    const rows=plan?plan.preview.slice(0,200).map(r=>({name:r.name||"—",country:r.country||"",status:r.status==="غير محدد"?"":r.status,
      result:r.result==="problem"?(r.problem||"فيه مشكلة").replace(/\.$/,""):RESULT[r.result][0],color:RESULT[r.result][1]})):[];
    const count=n=>n===1?"طالب واحد":n===2?"طالبين":n<=10?n+" طلاب":n+" طالب";
    const chips=plan?[{l:plan.fileName+" · "+plan.rows+" سطر",st:"background: var(--soft); color: var(--brand)"},
      {l:plan.creates+" جاهزين",st:"background: var(--soft); color: var(--brand)"}]
      .concat(plan.exists?[{l:plan.exists+" موجود قبل كده",st:"background: var(--learn-bg); color: var(--learn)"}]:[])
      .concat(plan.problems?[{l:plan.problems+" فيه مشكلة",st:"background: var(--bad-bg); color: var(--bad)"}]:[]):[];
    const toDone=act(()=>{
      if(!plan||!plan.creates||st.busy)return;
      set({busy:true,impErr:""});
      H.studentCommitImport().then(r=>{
        if(!r||!r.ok){set({busy:false,impErr:(r&&r.message)||"مقدرناش نستورد، جرّب تاني."});return}
        c.__done={count:r.count,exists:plan.exists,problems:plan.problems,skipped:plan.preview.filter(x=>x.result!=="create").slice(0,3).map(x=>x.name).filter(Boolean)};
        c.__plan=null;set({busy:false,impStep:3});
      }).catch(()=>set({busy:false,impErr:"مقدرناش نستورد، اتأكد من النت وجرّب تاني."}));
    });
    const done=c.__done||{count:0,exists:0,problems:0,skipped:[]};
    const skippedText=[done.exists?count(done.exists)+" كانوا موجودين":"",done.problems?count(done.problems)+" فيهم مشكلة":""].filter(Boolean).join("، ");
    return {close,steps:STEPS.map((l,i)=>({l,n:String(i+1),st:i+1===step?"background: var(--soft); color: var(--brand)":"background: var(--paper); color: var(--muted)",
        numSt:i+1<=step?"background: var(--ink); color: var(--on-ink)":"background: var(--card); color: var(--muted); border: 1px solid var(--line)"})),
      stepPick:step===1,stepPreview:step===2,stepDone:step===3,
      pickTitle:st.reading?"بنقرا الملف…":"اختار ملف الطلاب من جهازك",filePicked,hasErr:!!st.err,err:st.err||"",
      template:act(()=>{const t=H.studentCsvTemplate();if(t&&H.downloadFile(t,"mawaeidi-students-template.csv","text/csv;charset=utf-8"))toast("✓ نزل ملف النموذج")}),
      chips,rows,previewNote:"كلمات السر مش بتتستورد من الملف. الطلاب الموجودين مش بيتغيّروا، واللي فيه مشكلة بيتخطّى."+(plan&&plan.tooMany?" الملف أطول من 2000 سطر، فبنعرض أول 2000 بس.":""),
      back:act(()=>{c.__plan=null;set({impStep:1,impErr:""})}),toDone,busy:String(!!st.busy),importOff:String(!plan||!plan.creates||!!st.busy),
      importSt:!plan||!plan.creates?"opacity: .5; cursor: not-allowed":"",
      importLabel:st.busy?"بنستورد…":plan&&plan.creates?"استيراد "+count(plan.creates):"مفيش طلاب جداد",
      hasImpErr:!!st.impErr,impErr:st.impErr||"",
      doneTitle:"اتضاف "+count(done.count),hasDoneText:!!skippedText,doneText:skippedText?"اتخطّينا "+skippedText+".":"",
      showStudents:act(()=>{c.__done=null;H.go("students")}),toastOn:!!st.x_toast,toast:st.x_toast||""};
  }
  A["student-import"]=(c,d,H)=>H.ready()?importModel(c,H):null;
  A["desk-student-import"]=(c,d,H)=>{const v=A["student-import"](c,d,H);return v&&!c.state?.reading?{...v,pickTitle:"اسحب ملف CSV هنا أو دوس للاختيار"}:v};

  // ===== المتابعات وسجل تعديلات الطالب =====
  const FUP_KIND={note:"ملاحظة",contact:"تواصل",reminder:"تذكير"};
  const IMG={"إضافة الطالب":"assets/hist-add.svg","استعادة الطالب":"assets/hist-restore.svg","نقل إلى السلة":"assets/hist-restore.svg"};
  function followupsModel(c,H){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const p=H.params()||{},id=p.id;
    const student=H.students().find(s=>s.id===id);
    const name=student?(String(student.first_name||"").trim()||fullName(student)):"الطالب";
    const back=act(()=>H.back());
    const tab=st.ft||"open";
    // بتتحمّل مرة لكل فتحة، وبعد كل تعديل
    const load=()=>{if(c.__fl)return;c.__fl=true;H.followups(id).then(list=>{c.__fups=list;set({fErr:""})}).catch(()=>set({fErr:"مقدرناش نحمّل المتابعات، اتأكد من النت."})).finally(()=>{c.__fl=false;set({__f:Date.now()})})};
    if(id&&c.__fupsFor!==id){c.__fupsFor=id;c.__fups=null;queueMicrotask(load)}
    const loadLog=()=>{if(c.__ll)return;c.__ll=true;H.studentHistory(id).then(list=>{c.__log=list}).catch(()=>{c.__log="error"}).finally(()=>{c.__ll=false;set({__l:Date.now()})})};
    if(tab==="log"&&id&&c.__logFor!==id){c.__logFor=id;c.__log=null;queueMicrotask(loadLog)}
    const all=c.__fups||[];
    const today=H.today();
    const change=(f,kind,ok)=>{if(c.__busy)return;c.__busy=true;
      H.followupChange(id,f.id,kind).then(()=>{toast(ok);c.__fupsFor=null}).catch(()=>toast("مقدرناش نعدّل المتابعة، جرّب تاني")).finally(()=>{c.__busy=false;set({fArm:""})})};
    const open=all.filter(f=>!f.done_at).map(f=>{
      const due=String(f.due_on||"").slice(0,10),late=due&&due<today,soon=due&&!late;
      return {kind:FUP_KIND[f.kind]||"متابعة",body:f.body||"",
        due:!due?"من غير ميعاد":late?"متأخرة من "+fmtDay(due,{day:"numeric",month:"long"}):due===today?"ميعادها النهارده":"ميعادها "+fmtDay(due,{day:"numeric",month:"long"}),
        dueColor:late?"var(--bad)":soon?"var(--learn)":"var(--muted)",delAria:"حذف المتابعة: "+(f.body||""),
        delLabel:st.fArm===f.id?"أكّد الحذف":"حذف",
        done:act(()=>change(f,"done","✓ اتنقلت للي خلص")),
        del:act(()=>{if(st.fArm!==f.id){set({fArm:f.id});clearTimeout(c.__fa);c.__fa=setTimeout(()=>{try{set({fArm:""})}catch{}},4000);return}change(f,"delete","✓ اتحذفت المتابعة")})};
    });
    const doneList=all.filter(f=>f.done_at).map(f=>({kind:FUP_KIND[f.kind]||"متابعة",body:f.body||"",
      when:"خلصت "+fmtDay(String(f.done_at).slice(0,10),{day:"numeric",month:"long"}),reopen:act(()=>change(f,"reopen","✓ رجعت مفتوحة"))}));
    const log=Array.isArray(c.__log)?c.__log.map(x=>{const at=x.at?new Date(x.at):null;
      return {what:x.action,img:IMG[x.action]||(x.changes.some(t=>/كلمة السر|صورة/.test(t))?"assets/hist-edit.svg":"assets/hist-edit.svg"),
        when:at&&Number.isFinite(at.getTime())?fmtDay(x.at.slice(0,10),{day:"numeric",month:"long"})+" · "+U.h12(at.getHours()*60+at.getMinutes()):"",
        lines:x.changes.slice(0,4).map(t=>({t}))}}):[];
    const loading=!c.__fups&&!st.fErr;
    return {back,title:name+" · المتابعة",
      tabs:[["open","مفتوحة"+(c.__fups?" · "+open.length:"")],["done","خلصت"],["log","سجل التعديلات"]].map(([k,l])=>({l,sel:String(tab===k),st:SEG(tab===k),pick:act(()=>set({ft:k}))})),
      tabOpen:tab==="open",tabDone:tab==="done",tabLog:tab==="log",
      open,noOpen:!open.length,emptyText:st.fErr||(loading?"بنحمّل المتابعات…":"مفيش متابعات مفتوحة."),
      doneList,noDone:!doneList.length,doneEmpty:st.fErr||(loading?"بنحمّل…":"مفيش متابعات خلصت لسه."),
      addNew:act(()=>H.go("student-profile",{id,fu:1})),
      log,hasLogNote:!Array.isArray(c.__log)||!log.length,logNote:c.__log==="error"?"مقدرناش نحمّل السجل.":!Array.isArray(c.__log)?"بنحمّل السجل…":"مفيش تعديلات متسجلة لسه.",
      toastOn:!!st.x_toast,toast:st.x_toast||""};
  }
  A["student-followups"]=(c,d,H)=>H.ready()?followupsModel(c,H):null;
  A["desk-student-followups"]=A["student-followups"];

  // ملف الطالب: روابط للمتابعات وحساب الطالب، وفتح نموذج المتابعة لو جاي من «+ متابعة جديدة»
  const profileBase=A["student-profile"];
  if(profileBase){
    A["student-profile"]=(c,d,H)=>{
      const o=profileBase(c,d,H);if(!o)return o;
      const p=H.params()||{},s=H.students().find(x=>x.id===p.id);
      if(p.fu&&!c.__fuOpened){c.__fuOpened=true;queueMicrotask(()=>c.setState({x_fu:true}))}
      return Object.assign(o,{openFups:act(()=>H.go("student-followups",{id:p.id})),
        hasAccount:!!(s&&(known(s.username)||known(s.login_password)||known(s.student_account_url))),openAccount:act(()=>H.go("student-account",{id:p.id}))});
    };
    A["desk-profile"]=A["student-profile"];
  }

  // ===== فلترة الطلاب =====
  const F_STATUS=[["all","الكل"],["cur","بيدرسوا"],["pause","واقفين"],["old","خلّصوا"]];
  const F_STATUS_V={cur:["حالي","جديد"],new:["جديد"],pause:["متوقف مؤقتًا"],old:["سابق"]};
  const F_SORTS=[["","مجموعات وفردي"],["next","الحصة الأقرب"],["new","الأحدث"],["abc","أبجديًا"],["att","الحضور"]];
  const nrm=x=>String(x||"").normalize("NFKC").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/\s+/g," ").trim().toLowerCase();
  const countStudents=n=>n===1?"طالب واحد":n===2?"طالبين":n>=3&&n<=10?n+" طلاب":n+" طالب";
  const uniq=list=>{const m=new Map();list.forEach(v=>{v=known(v);if(v&&!m.has(nrm(v)))m.set(nrm(v),v)});return [...m.values()].sort((a,b)=>a.localeCompare(b,"ar",{numeric:true}))};
  const fitStudent=(s,f)=>(!F_STATUS_V[f.status]||F_STATUS_V[f.status].includes(String(s.status||"").trim()))
    &&(!f.inst||nrm(s.institute)===nrm(f.inst))&&(!f.level||String(s.current_level||"").trim()===f.level);
  function filterModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    if(!c.__ffInit){c.__ffInit=true;const cur=H.studentFilter();c.state=Object.assign({},c.state,{ff:cur});queueMicrotask(()=>set({ff:cur}))}
    const ff=(c.state||{}).ff||H.emptyStudentFilter();
    const put=o=>set({ff:Object.assign({},(c.state||{}).ff||ff,o),ffSaved:false});
    const list=H.students();
    const entries=U.studentEntries(H,c).students,groups=uniq(entries.flatMap(e=>e.groups).concat(H.groups()).map(g=>g.name));
    const insts=uniq(list.map(x=>x.institute));
    const levels=((H.studentOptions()||{}).levels||["مبتدئ","متوسط","متقدم"]).filter(x=>x!=="غير محدد");
    const opt=(all,arr)=>[{v:"",l:all}].concat(arr.map(v=>({v,l:v})));
    // لو القيمة المختارة مش موجودة في القائمة نضيفها عشان الاختيار ما يضيعش
    const keep=(arr,v)=>v&&!arr.some(x=>nrm(x)===nrm(v))?arr.concat([v]):arr;
    const fsrc=ff.src||"all",fkind=ff.kind||"all";
    const n=entries.filter(e=>fitStudent(e.student,ff)&&e.places.some(p=>U.placeFits(p,fsrc,fkind,ff.group))).length;
    const saved=H.savedStudentFilter();
    const close=act(()=>{c.__ffInit=false;H.back()});
    return {close,
      statuses:F_STATUS.map(([k,l])=>({l,sel:String((ff.status||"all")===k),st:CHIP((ff.status||"all")===k),pick:act(()=>put({status:k}))})),
      srcChips:[["all","الكل"],["prv","خاص"],["ctr","مركز"]].map(([k,l])=>({l,sel:String(fsrc===k),st:CHIP(fsrc===k),pick:act(()=>put({src:k}))})),
      kindChips:[["all","الكل"],["ind","فردي"],["grp","مجموعات"]].map(([k,l])=>({l,sel:String(fkind===k),st:CHIP(fkind===k),pick:act(()=>put({kind:k}))})),
      fGroup:ff.group||"",fGroupSet:e=>put({group:val(e)}),groups:opt("كل المجموعات",keep(groups,ff.group)),
      fInst:ff.inst||"",fInstSet:e=>put({inst:val(e)}),insts:opt("كل الجهات",keep(insts,ff.inst)),
      fLevel:ff.level||"",fLevelSet:e=>put({level:val(e)}),levelsOpt:opt("كل المستويات",keep(levels,ff.level)),
      fSort:ff.sort||"",fSortSet:e=>put({sort:val(e)}),sorts:F_SORTS.map(([v,l])=>({v,l})),
      views:[["list","قائمة"],["cards","بطاقات"]].map(([k,l])=>({l,sel:String((ff.view==="rows")===(k==="list")),st:SEG((ff.view==="rows")===(k==="list")),pick:act(()=>put({view:k==="list"?"rows":"cards"}))})),
      savedText:st.ffSaved?"✓ اتحفظت على الجهاز ده":saved?"عندك تصفية محفوظة على الجهاز ده":"التصفية دي ممكن تتحفظ على الجهاز",
      save:act(()=>{if(H.saveStudentFilter(ff))set({ffSaved:true})}),
      restore:act(()=>{if(saved)set({ff:saved,ffSaved:false})}),noSaved:String(!saved),
      reset:act(()=>set({ff:Object.assign(H.emptyStudentFilter(),{view:ff.view||"list"}),ffSaved:false})),
      apply:act(()=>{H.setStudentFilter(ff);c.__ffInit=false;H.back()}),
      applyLabel:"اعرض "+countStudents(n)};
  }
  A["students-filter"]=(c,d,H)=>H.ready()?filterModel(c,H):null;
  A["desk-students-filter"]=A["students-filter"];

  // ===== ملخص الطلاب =====
  function summaryModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const scope=st.sc||"cur";
    const all=H.students().filter(x=>!x.deleted_at);
    const inScope=scope==="cur"?all.filter(x=>["حالي","جديد"].includes(String(x.status||"").trim())):all;
    const tally=(arr,key)=>{const m=new Map();arr.forEach(x=>{const v=key(x);m.set(v,(m.get(v)||0)+1)});return m};
    const STAT=[["بيدرسوا","cur"],["واقفين","pause"],["خلّصوا","old"]];
    const sc=tally(all,x=>String(x.status||"").trim());
    const lv=tally(inScope,x=>known(x.current_level)||"غير محدد");
    const LV=["مبتدئ","متوسط","متقدم","غير محدد"];
    const max=Math.max(1,...LV.map(k=>lv.get(k)||0));
    // الساعة دلوقتي عند كل بلد: من منطقة وقت حصص طلاب البلد ده
    let zoneById=new Map();
    try{(U.studentEntries(H,c).students||[]).forEach(e=>{if(e.zone)zoneById.set(e.id,e.zone)})}catch{}
    const zoneNow=z=>{try{const parts=new Intl.DateTimeFormat("en-GB",{timeZone:z,hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
      const g=t=>Number((parts.find(x=>x.type===t)||{}).value||0);return U.h12(g("hour")%24*60+g("minute"))}catch{return ""}};
    const byCountry=new Map();
    inScope.forEach(x=>{const k=known(x.country)||"مش محدد";const o=byCountry.get(k)||{n:0,zones:new Map()};o.n++;const z=zoneById.get(x.id);if(z)o.zones.set(z,(o.zones.get(z)||0)+1);byCountry.set(k,o)});
    const sorted=[...byCountry].sort((a,b)=>b[1].n-a[1].n||a[0].localeCompare(b[0],"ar"));
    const top=sorted.slice(0,sorted.length>6?5:6),rest=sorted.slice(top.length);
    const countries=top.map(([l,o])=>{const z=[...o.zones].sort((a,b)=>b[1]-a[1])[0];return {l,v:String(o.n),t:z?"الساعة "+zoneNow(z[0]):""}});
    if(rest.length)countries.push({l:"بلاد تانية",v:String(rest.reduce((a,[,o])=>a+o.n,0)),t:rest.length===2?"بلدين":rest.length+" بلاد"});
    const it=tally(inScope,x=>known(x.institute)||"خاص");
    const insts=[...it].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"ar")).slice(0,8).map(([l,v])=>({l,v:String(v)}));
    const nCountries=new Set(all.map(x=>known(x.country)).filter(Boolean)).size;
    const openStatus=k=>act(()=>{H.setStudentFilter(Object.assign(H.emptyStudentFilter(),{view:H.studentFilter().view,status:k}));H.go("students")});
    return {back:act(()=>H.back()),
      headText:H.studentsReady()?countStudents(all.length)+" في السجل"+(nCountries?" · من "+(nCountries===1?"بلد واحد":nCountries===2?"بلدين":nCountries+" بلاد"):""):"بنحمّل الطلاب…",
      scopes:[["cur","اللي بيدرسوا"],["all","كل السجل"]].map(([k,l])=>({l,sel:String(scope===k),st:SEG(scope===k),pick:act(()=>set({sc:k}))})),
      statuses:STAT.map(([l,k])=>({l,v:String(F_STATUS_V[k].reduce((n,x)=>n+(sc.get(x)||0),0)),open:openStatus(k)})),
      levels:LV.map((l,i)=>{const v=lv.get(l)||0;return {l:l==="غير محدد"?"مش محدد":l,v:String(v),w:Math.round(v/max*100)+"%",c:i===3?"var(--line)":"var(--ink)"}}),
      countries,insts};
  }
  A["students-summary"]=(c,d,H)=>H.ready()?summaryModel(c,H):null;
  A["desk-students-summary"]=A["students-summary"];

  // ===== حساب الطالب على الموقع =====
  function accountModel(c,H){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const p=H.params()||{},s=H.students().find(x=>x.id===p.id);
    const back=act(()=>H.back());
    if(!s)return {back,name:H.studentsReady()?"الطالب ده مش موجود":"بنحمّل…",meta:"",user:"—",pass:"—",hasUser:false,hasPass:false,shown:"false",showLabel:"إظهار",flip:act(()=>{}),
      copyUser:act(()=>{}),copyPass:act(()=>{}),hasUrl:false,url:"",rows:[],toProfile:back,toastOn:!!st.x_toast,toast:st.x_toast||""};
    const user=known(s.username),pass=known(s.login_password),url=known(s.student_account_url);
    const safeUrl=/^https?:\/\//i.test(url)?url:"";
    const show=!!st.show&&!!pass;
    const flip=act(()=>{if(!pass)return;clearTimeout(c.__hide);if(!st.show)c.__hide=setTimeout(()=>{try{set({show:false})}catch{}},30000);set({show:!st.show})});
    const copy=(v,ok)=>act(()=>{if(!v)return;H.copyText(v).then(r=>toast(r?ok:"مقدرناش ننسخ، انسخ بإيدك"))});
    const rows=[["واتساب",s.whatsapp],["تيليجرام",s.telegram],["البريد",s.email],["المعهد",s.institute],["الكتاب",s.course_book],["لغة التواصل",s.communication_language],["تاريخ الانضمام",dateAr(s.joined_on)]]
      .map(([k,v])=>({k,v:known(v)})).filter(r=>r.v);
    return {back,name:fullName(s)||"الطالب",meta:[known(s.status),known(s.country),known(s.current_level)].filter(Boolean).join(" · "),
      hasUser:!!user,hasPass:!!pass,user:user||"مفيش اسم مستخدم",pass:!pass?"مفيش كلمة سر محفوظة":show?pass:"••••••••••",shown:String(show),showLabel:show?"إخفاء":"إظهار",flip,
      copyUser:copy(user,"✓ اتنسخ اسم المستخدم"),copyPass:copy(pass,"✓ اتنسخت كلمة السر"),
      hasUrl:!!safeUrl,url:safeUrl||"#",rows:rows.length?rows:[{k:"بيانات التواصل",v:"مفيش بيانات تواصل محفوظة"}],
      toProfile:act(()=>H.go("student-profile",{id:s.id})),toastOn:!!st.x_toast,toast:st.x_toast||""};
  }
  A["student-account"]=(c,d,H)=>H.ready()?accountModel(c,H):null;
  A["desk-student-account"]=A["student-account"];
  A["student-form"]=(c,d,H)=>H.ready()?formModel(c,H,false):null;
  A["desk-student-form"]=(c,d,H)=>H.ready()?formModel(c,H,true):null;
})();
