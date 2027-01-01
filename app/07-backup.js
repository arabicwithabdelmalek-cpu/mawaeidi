// مواعيدي — النسخ الاحتياطي: التصدير، التشفير، المعاينة، والاستعادة.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function cloneBackupValue(value){
  return JSON.parse(JSON.stringify(value));
}
function currentBackupSettings(){
  return {
    format:"mawaeidi-settings",
    version:1,
    week_time_mode:weekTimeMode,
    week_density:weekDensity,
    world_clock_base:savedWorldClockBase(),
    world_clock_zones:savedWorldClockZones()
  };
}
function parseBackupSettings(value){
  if(!value||value.format!=="mawaeidi-settings"||value.version!==1)throw new Error("invalid_settings_backup");
  const weekTimeModeValue=value.week_time_mode==="full"?"full":"compact";
  const weekDensityValue=["compact","normal","comfortable"].includes(value.week_density)?value.week_density:"normal";
  const worldClockBase=validTimeZone(value.world_clock_base)?value.world_clock_base:SCHEDULE_TIMEZONE;
  const worldClockZones=[...new Set((Array.isArray(value.world_clock_zones)?value.world_clock_zones:[])
    .filter(validTimeZone))].slice(0,10);
  return {
    weekTimeMode:weekTimeModeValue,
    weekDensity:weekDensityValue,
    worldClockBase,
    worldClockZones:[...new Set([worldClockBase,...worldClockZones])].slice(0,10)
  };
}
async function applyBackupSettings(settings){
  if(!settings)return;
  if(!currentUser||!worldClockSettings||worldClockSettings.userId!==currentUser.id)throw new Error("clock_unavailable");
  const success=await mutateWorldClock("merge",null,{
    p_zones:[...new Set([settings.worldClockBase,...settings.worldClockZones])]
  });
  if(!success)throw new Error("clock_backup_merge_failed");
  weekTimeMode=settings.weekTimeMode;
  weekDensity=settings.weekDensity;
  rememberWeekTimeMode(weekTimeMode);
  rememberWeekDensity(weekDensity);
  renderWeek();
  if(currentSection==="world")openWorldClock();
}
function parseScheduleBackupObject(...args){return window.MawaeidiLessonModel.parseScheduleBackupObject(...args)}
function parseBackupText(rawText){
  const clean=textValue(rawText).replace(/^\uFEFF/,"");
  let obj;
  try{obj=JSON.parse(clean)}catch{throw new Error("invalid_json")}
  return parseScheduleBackupObject(obj);
}
function mergeBackupLessons(...args){return window.MawaeidiLessonModel.mergeBackupLessons(...args)}
function fullBackupFilename(prefix="mawaeidi-full-backup"){
  const stamp=new Date().toISOString().replace(/[:.]/g,"-").slice(0,19);
  return `${prefix}-${stamp}.zip`;
}
// Store portable application fields only. Destination IDs and ownership are local.
const backupSections={
  groups:{table:"mawaeidi_attendance_groups",fields:"lesson_id,name,active_since",key:["lesson_id"]},
  sessions:{table:"mawaeidi_attendance_sessions",fields:"lesson_id,source_date,source_time,session_date,session_time,topic,students,revision",key:["lesson_id","source_date","source_time"]},
  events:{table:"mawaeidi_events",fields:"title,starts_at,meeting_url,location,notes,reminder_leads,updated_at",key:["title","starts_at","meeting_url","location","notes","reminder_leads"]},
  followups:{table:"mawaeidi_student_followups",fields:"student_id,kind,body,due_on,done_at,created_at",key:["student_id","created_at","kind","body","due_on"]},
  recaps:{table:"mawaeidi_lesson_recaps",fields:"lesson_id,student_id,source_slot,session_slot,topic,homework,next_step",key:["lesson_id","source_slot"]},
  // الأسعار والفلوس اللي دخلت. السعر واحد لكل تاريخ، فاللي في الحساب بيفضل، والدفعات بتتعدّ بعددها
  money:{table:"mawaeidi_money",fields:"lesson_id,kind,per,on_date,amount,currency,title,detail,note,created_at",
    key:r=>r.kind==="price"?[r.kind,r.lesson_id,r.per||"",r.on_date]:[r.kind,r.lesson_id,r.on_date,Number(r.amount),r.currency,r.detail||"",r.note||""]}
};
// حاجات اتضافت للنسخة بعد كده: الملفات القديمة من غيرها، وبترجع عادي
const LATER_SECTIONS=["recaps","money"];
async function backupSectionRows(section,owner){
  const {data,error}=await cloud.from(section.table).select(section.fields).eq("user_id",owner).order("id");
  // السيرفر بيتحدّث بعد الموقع بدقايق: لحد ما جدول الفلوس يتعمل مفيش حاجة فيه تتنسخ
  if(error?.status===404&&section.table==="mawaeidi_money")return [];
  if(error)throw error;
  if(currentUser?.id!==owner||!cloudReady)throw new Error("backup_account_changed");
  if(data?.length>=20000)throw new Error("backup_section_limit");
  return data||[];
}
function portableRow(section,row){
  return Object.fromEntries(section.fields.split(",").map(k=>[k,row[k]]));
}
function inspectRelatedBackup(raw,counts,students){
  if(raw?.version!==1||!counts)throw new Error("invalid_related_backup");
  const checked={};
  const id=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,120}$/.test(v);
  const time=v=>typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(v);
  const slot=v=>typeof v==="string"&&v.length===16&&v[10]===" "&&validDateKey(v.slice(0,10))&&time(v.slice(11));
  const text=(v,n)=>typeof v==="string"&&v.trim().length&&v.length<=n;
  const userIds=new Set(students.items.map(x=>x.student.id));
  if(userIds.size!==students.items.length)throw new Error("duplicate_student_id");
  for(const [name,section] of Object.entries(backupSections)){
    if(LATER_SECTIONS.includes(name)&&raw[name]===undefined&&counts[name]===undefined){checked[name]=[];continue}
    const rows=raw[name];
    if(!Array.isArray(rows)||rows.length!==counts[name]||rows.length>100000)throw new Error("invalid_related_count");
    checked[name]=rows.map(item=>{
      if(!item||Array.isArray(item)||typeof item!=="object")throw new Error("invalid_related_row");
      const row=portableRow(section,item);
      if(name==="groups"&&(!id(row.lesson_id)||row.active_since&&!validDateKey(row.active_since)))throw new Error("invalid_group");
      if(name==="sessions"){
        if(!id(row.lesson_id)||!validDateKey(row.source_date)||!validDateKey(row.session_date)||
           !time(row.source_time)||!time(row.session_time)||!Array.isArray(row.students)||
           !row.students.every(x=>x&&text(x.name,300)&&["","present","absent","excused"].includes(x.status||"")))throw new Error("invalid_roll");
        row.source_time=row.source_time.slice(0,5);
        row.session_time=row.session_time.slice(0,5);
        row.revision=Number.isSafeInteger(row.revision)&&row.revision>0?row.revision:1;
      }
      if(name==="events"&&(!text(row.title,140)||!Number.isFinite(Date.parse(row.starts_at))||
        row.meeting_url&&!/^https?:\/\//i.test(row.meeting_url)||row.reminder_leads!=null&&!Array.isArray(row.reminder_leads)))throw new Error("invalid_event");
      if(name==="followups"&&(!userIds.has(row.student_id)||!text(row.body,2000)))throw new Error("invalid_followup");
      if(name==="recaps"&&(!id(row.lesson_id)||!slot(row.source_slot)||!slot(row.session_slot)||!text(row.topic,180)||
        String(row.homework||"").length>600||String(row.next_step||"").length>1000))throw new Error("invalid_recap");
      if(name==="money"){
        if(!id(row.lesson_id)||!["price","payment"].includes(row.kind)||!["","month","package"].includes(row.per||"")||!validDateKey(row.on_date)||
          !(Number.isFinite(row.amount)&&row.amount>=0&&row.amount<=1e9)||!/^[A-Z]{3}$/.test(row.currency)||
          String(row.title||"").length>300||String(row.detail||"").length>200||String(row.note||"").length>500||String(row.created_at||"").length>64)throw new Error("invalid_money");
        for(const k of ["per","title","detail","note","created_at"])row[k]=String(row[k]||"");
      }
      return row;
    });
  }
  return checked;
}
async function createRelatedBackup(owner,studentRecords){
  const related={version:1},counts={};
  const ids=new Set(studentRecords.map(s=>s.id));
  for(const [name,section] of Object.entries(backupSections)){
    const rows=await backupSectionRows(section,owner);
    related[name]=rows.filter(row=>name!=="followups"||ids.has(row.student_id)).map(row=>portableRow(section,row));
    counts[name]=related[name].length;
  }
  const json=JSON.stringify(related);
  if(new TextEncoder().encode(json).length>64*1024*1024)throw new Error("related_backup_too_large");
  inspectRelatedBackup(related,counts,{items:studentRecords.map(student=>({student}))});
  return {json,counts};
}
function linkedBackupLesson(lesson,ids){
  if(!ids||!Array.isArray(lesson.studentIds))return lesson;
  return {...lesson,studentIds:lesson.studentIds.map(id=>ids.get(id)||id)};
}
async function mergeRelatedBackup(related,ids,owner,checkAccount){
  const added={};
  for(const [name,section] of Object.entries(backupSections)){
    checkAccount();
    const current=await backupSectionRows(section,owner);
    const key=r=>JSON.stringify(typeof section.key==="function"?section.key(r):section.key.map(k=>k==="source_time"?r[k].slice(0,5):r[k]??""));
    const remaining=new Map();
    for(const r of current)remaining.set(key(r),(remaining.get(key(r))||0)+1);
    added[name]=0;
    for(const item of related[name]){
      const row={...item,user_id:owner};
      if(name==="followups"){
        row.student_id=ids.get(item.student_id);
        if(!row.student_id)throw new Error("missing_restored_student");
      }
      if(name==="sessions")row.students=item.students.map(x=>x.student_id?{...x,student_id:ids.get(x.student_id)||x.student_id}:x);
      // Preserve existing records and multiplicity, including a retry after a partial restore.
      const k=key(row);
      if(remaining.get(k)){remaining.set(k,remaining.get(k)-1);continue}
      checkAccount();
      if(name==="recaps"){
        // Notes are written through the server only; a slot that already has one keeps it.
        const {data,error}=await cloud.rpc("mawaeidi_save_lesson_recap",{id:"",revision:0,remove:false,
          lesson_id:item.lesson_id,student_id:ids.get(item.student_id)||"",source_slot:item.source_slot,
          session_slot:item.session_slot,topic:item.topic,homework:item.homework||"",next_step:item.next_step||""});
        if(error)throw error;
        if(data?.status==="saved")added[name]++;
        continue;
      }
      const {error}=await cloud.from(section.table).insert(row);
      if(error)throw error;
      added[name]++;
    }
  }
  checkAccount();
  attendanceWorkspace?.reset();
  if(typeof lessonRecaps!=="undefined")lessonRecaps?.reset();
  await eventsWorkspace?.refresh(true);
  if(added.money&&typeof window!=="undefined")window.MawaeidiV2?.moneyLoad?.();
  return added;
}
async function createFullBackupPackage(){
  if(!window.MawaeidiBackup)throw new Error("backup_tools_unavailable");
  if(!cloudReady||!currentUser)throw new Error("backup_account_required");
  const operationUserId=currentUser.id;
  if(!worldClockSettings||worldClockSettings.userId!==operationUserId)throw new Error("clock_sync_required_for_backup");
  const scheduleSnapshot=cloneBackupValue(lessons);
  const studentSnapshot=await studentsWorkspace.createBackupSnapshot(currentUser);
  const related=await createRelatedBackup(operationUserId,studentSnapshot.manifest.students);
  const trashResponse=await cloud.from("mawaeidi_trash")
    .select("entity_kind,item_key,label,payload,deleted_at")
    .eq("user_id",operationUserId).gt("deleted_at",trashCutoff())
    .order("deleted_at",{ascending:false}).limit(5000);
  if(trashResponse.error)throw trashResponse.error;
  const archivedItems=trashResponse.data||[];
  if(archivedItems.length>=5000)throw new Error("trash_backup_limit");
  if(!currentUser||currentUser.id!==operationUserId||!cloudReady)throw new Error("backup_account_changed");
  const exportedAt=new Date().toISOString();
  const schedulePayload={
    format:"mawaeidi-schedule",
    version:1,
    exported_at:exportedAt,
    lesson_count:scheduleSnapshot.length,
    lessons:scheduleSnapshot
  };
  const studentsPayload={...studentSnapshot.manifest,exported_at:exportedAt};
  const settingsPayload=currentBackupSettings();
  const trashPayload={format:"mawaeidi-trash",version:1,items:archivedItems};
  const manifest={
    format:"mawaeidi-full-backup",
    version:1,
    exported_at:exportedAt,
    contents:{
      schedule:{file:"schedule.json",count:scheduleSnapshot.length},
      students:{
        file:"students.json",
        csv_file:"students.csv",
        count:studentsPayload.student_count,
        photo_count:studentsPayload.photo_count,
        missing_photo_count:studentsPayload.missing_photo_count
      },
      related:{file:"related.json",counts:related.counts},
      settings:{file:"settings.json"},
      trash:{file:"trash.json",count:archivedItems.length}
    }
  };
  const readme=[
    "نسخة احتياطية كاملة من مواعيدي",
    `تاريخ الإنشاء: ${new Intl.DateTimeFormat("ar-EG-u-nu-latn",{dateStyle:"long",timeStyle:"short",timeZone:SCHEDULE_TIMEZONE}).format(new Date())}`,
    `عدد المواعيد: ${scheduleSnapshot.length}`,
    `عدد الطلاب: ${studentsPayload.student_count}`,
    `عدد صور الطلاب: ${studentsPayload.photo_count}`,
    `عدد العناصر في السلة (المواعيد والمدن): ${archivedItems.length}`,
    "",
    "تحتوي النسخة على كشوف الحضور والمجموعات والمتابعات وملاحظات «وقفنا فين؟» والمواعيد الشخصية، وسجل الطلاب، وصورهم الاختيارية، وإعدادات عرض الجدول والساعة العالمية، والعناصر المحذوفة التي لم تنته مدة الاحتفاظ بها.",
    "لا تحتوي النسخة على كلمة مرور حساب مواعيدي أو جلسة تسجيل الدخول أو معرّف الحساب.",
    "تنبيه أمني: قد تحتوي النسخة على كلمات سر الطلاب المحفوظة، والملف ZIP غير مشفّر. لا تشاركه أو ترفعه لخدمات غير موثوقة.",
    "لاستعادتها: سجّل الدخول إلى مواعيدي، ثم افتح الأدوات واختر «استعادة نسخة احتياطية».",
    "الاستعادة تدمج البيانات مع الموجود ولا تحذف السجلات الحالية.",
    "",
    "احتفظ بالملف في مكان آمن لأنه قد يتضمن بيانات تواصل وملاحظات خاصة."
  ].join("\r\n");
  const files=[
    {name:"related.json",data:related.json},
    {name:"manifest.json",data:JSON.stringify(manifest,null,2)},
    {name:"schedule.json",data:JSON.stringify(schedulePayload,null,2)},
    {name:"students.json",data:JSON.stringify(studentsPayload,null,2)},
    {name:"students.csv",data:studentSnapshot.csv},
    {name:"settings.json",data:JSON.stringify(settingsPayload,null,2)},
    {name:"trash.json",data:JSON.stringify(trashPayload,null,2)},
    {name:"README.txt",data:"\uFEFF"+readme},
    ...studentSnapshot.files
  ];
  const blob=await window.MawaeidiBackup.createZip(files);
  return {
    blob,
    counts:{
      ...related.counts,
      lessons:scheduleSnapshot.length,
      students:studentsPayload.student_count,
      photos:studentsPayload.photo_count,
      trash:archivedItems.length
    },
    warnings:studentSnapshot.warnings
  };
}
async function createAndDownloadFullBackup(prefix,password=null){
  const owner=currentUser?.id,sequence=sessionSequence;
  const result=await createFullBackupPackage();
  const blob=password===null?result.blob:await window.MawaeidiBackup.encryptBackup(result.blob,password);
  if(!owner||currentUser?.id!==owner||sessionSequence!==sequence||!cloudReady)throw new Error("backup_account_changed");
  const filename=password===null?fullBackupFilename(prefix):fullBackupFilename(prefix).replace(/\.zip$/,".mwb");
  window.MawaeidiBackup.download(blob,filename);
  return result;
}
function requestBackupPassword(creating,title){
  const dialog=document.getElementById("backupPasswordDialog");
  const form=document.getElementById("backupPasswordForm");
  const password=document.getElementById("backupPassphrase"),repeat=document.getElementById("backupPassphraseRepeat");
  const error=document.getElementById("backupPassphraseError");
  if(!dialog||typeof dialog.showModal!=="function"||dialog.open)return Promise.reject(new Error("backup_password_dialog_unavailable"));
  form.reset();error.textContent="";dialog.returnValue="";
  document.getElementById("backupPasswordTitle").textContent=title;
  document.getElementById("backupPasswordHint").textContent=creating?"اختر عبارة مرور مستقلة وطويلة (12 حرفًا على الأقل). احفظها في مكان آمن؛ لا يمكن استردادها عند نسيانها.":"أدخل عبارة المرور التي استخدمتها عند إنشاء هذه النسخة. لن نرسلها إلى الخادم.";
  document.getElementById("backupRepeatRow").hidden=!creating;
  repeat.required=creating;
  return new Promise((resolve,reject)=>{
    let accepted=null;
    const submit=event=>{
      event.preventDefault();error.textContent="";
      if(!password.value||password.value.length>1024||(creating&&password.value.length<12)){error.textContent=creating?"استخدم 12 حرفًا على الأقل.":"أدخل عبارة المرور.";return}
      if(creating&&password.value!==repeat.value){error.textContent="عبارتا المرور غير متطابقتين.";return}
      accepted=password.value;dialog.close();
    };
    const close=()=>{form.removeEventListener("submit",submit);form.reset();error.textContent="";resolve(accepted)};
    form.addEventListener("submit",submit);dialog.addEventListener("close",close,{once:true});
    try{dialog.showModal();password.focus()}catch(error){form.removeEventListener("submit",submit);dialog.removeEventListener("close",close);form.reset();reject(error)}
  });
}
async function exportBackup(encrypted=false){
  closeDataMenu();
  if(!cloudReady||!currentUser){alert("انتظر حتى يكتمل تحميل حسابك ثم حاول مرة أخرى.");return}
  if(backupInFlight)return;
  if(!encrypted&&!confirm("النسخة الاحتياطية الكاملة ملف ZIP غير مشفّر وقد تتضمن بيانات خاصة وكلمات سر الطلاب. احفظها في مكان آمن ولا تشاركها مع أي شخص غير موثوق. هل تريد تنزيلها؟"))return;
  backupInFlight=true;
  const owner=currentUser.id,sequence=sessionSequence;
  let password=null;
  try{
    if(encrypted){password=await requestBackupPassword(true,"تشفير النسخة الاحتياطية");if(password===null)return}
    if(currentUser?.id!==owner||sessionSequence!==sequence||!cloudReady)throw new Error("backup_account_changed");
    setSync("saving","جارٍ تجهيز النسخة الكاملة");
  showBackupStatus("جارٍ تجهيز نسختك الاحتياطية الكاملة…",{persistent:true});
    const result=await createAndDownloadFullBackup("mawaeidi-full-backup",password);
    setSync("saved",result.warnings.length?"تم تنزيل النسخة مع تنبيه صور":"تم تنزيل النسخة الكاملة");
    showBackupStatus(result.warnings.length?"بدأ تنزيل النسخة، مع تنبيه بشأن بعض الصور.":"بدأ تنزيل النسخة الكاملة. احتفظ بها في مكان آمن.");
    if(result.warnings.length)alert(`تم تنزيل البيانات كاملة، لكن تعذّر تضمين ${result.warnings.length} صورة. لم تُحذف أي بيانات من الموقع.`);
  }catch(error){
    console.error("تعذّر إنشاء النسخة الاحتياطية الكاملة.",error);
    setSync("error","تعذّر إنشاء النسخة");
    showBackupStatus("تعذّر تجهيز النسخة الاحتياطية. تحقق من اتصال الإنترنت.",{error:true});
    alert(error?.code==="crypto_unavailable"?"التشفير غير متاح في هذا المتصفح. لم تُنزّل نسخة غير مشفّرة بدلًا منها.":"تعذّر تنزيل النسخة الاحتياطية الكاملة. تحقق من الإنترنت وحاول مرة أخرى.");
  }finally{password=null;backupInFlight=false}
}
function chooseBackupFile(){
  closeDataMenu();
  if(!cloudReady||!currentUser){alert("انتظر حتى يكتمل تحميل حسابك ثم حاول مرة أخرى.");return}
  if(!window.MawaeidiBackup){alert("أدوات النسخ الاحتياطي لم تكتمل. حدّث الصفحة ثم حاول مرة أخرى.");return}
  document.getElementById("backupFile").click();
}

function inspectTrashBackup(payload){
  if(payload===null||payload===undefined)return null;
  if(!payload||payload.format!=="mawaeidi-trash"||payload.version!==1||!Array.isArray(payload.items)||payload.items.length>5000)
    throw new Error("invalid_trash_backup");
  return payload.items.map(row=>{
    const kind=row?.entity_kind;
    const key=textValue(row?.item_key).trim();
    const label=textValue(row?.label).trim().slice(0,300);
    const deletedAt=textValue(row?.deleted_at);
    const item=row?.payload;
    if(!["lesson","world_zone"].includes(kind)||!key||key.length>240||!Number.isFinite(Date.parse(deletedAt))
      ||!item||Array.isArray(item)||typeof item!=="object")
      throw new Error("invalid_trash_record");
    if(kind==="lesson"&&(item.id!==key||!Array.isArray(item.schedules)))throw new Error("invalid_trash_lesson");
    if(kind==="world_zone"&&(item.zone!==key||!validTimeZone(key)))throw new Error("invalid_trash_zone");
    return {entity_kind:kind,item_key:key,label,payload:item,deleted_at:deletedAt};
  }).filter(row=>Date.parse(row.deleted_at)>Date.now()-TRASH_RETENTION_DAYS*86400000);
}
async function mergeTrashBackupRows(items){
  if(!items?.length)return 0;
  const userId=currentUser?.id;
  if(!userId||!cloudReady)throw new Error("missing_account");
  const {data,error}=await cloud.from("mawaeidi_trash").select("entity_kind,item_key,deleted_at")
    .eq("user_id",userId).gt("deleted_at",trashCutoff()).limit(5000);
  if(error)throw error;
  const existing=new Set((data||[]).map(row=>[row.entity_kind,row.item_key,row.deleted_at].join("|")));
  const fresh=items.filter(item=>!existing.has([item.entity_kind,item.item_key,item.deleted_at].join("|")))
    .map(item=>({...item,user_id:userId}));
  for(let n=0;n<fresh.length;n+=100){
    const result=await cloud.from("mawaeidi_trash").insert(fresh.slice(n,n+100));
    if(result.error)throw result.error;
  }
  return fresh.length;
}

async function parseFullBackupFile(file){
  if(!file||file.size>MAX_BACKUP_BYTES)throw new Error("backup_too_large");
  const signature=new Uint8Array(await file.slice(0,8).arrayBuffer());
  if(window.MawaeidiBackup.isEncryptedBackup(signature)){
    let password=await requestBackupPassword(false,"فتح النسخة المشفّرة");
    if(password===null)throw new Error("backup_cancelled");
    try{file=await window.MawaeidiBackup.decryptBackup(file,password)}finally{password=null}
  }
  const zipSignature=new Uint8Array(await file.slice(0,4).arrayBuffer());
  const isZip=zipSignature.length===4&&zipSignature[0]===0x50&&zipSignature[1]===0x4b;
  if(!isZip){
    if(file.size>5*1024*1024)throw new Error("legacy_backup_too_large");
    return {
      source:"legacy-schedule",
      scheduleLessons:parseBackupText(await file.text()),
      studentPlan:null,
      settings:null
    };
  }

  const entries=await window.MawaeidiBackup.readZip(file);
  if(entries.has("manifest.json")){
    const manifest=window.MawaeidiBackup.readJson(entries,"manifest.json",1024*1024);
    if(!manifest||manifest.format!=="mawaeidi-full-backup"||manifest.version!==1)throw new Error("invalid_full_backup");
    const schedulePayload=window.MawaeidiBackup.readJson(entries,"schedule.json",8*1024*1024);
    const studentsPayload=window.MawaeidiBackup.readJson(entries,"students.json",64*1024*1024);
    const settingsPayload=window.MawaeidiBackup.readJson(entries,"settings.json",1024*1024);
    const scheduleLessons=parseScheduleBackupObject(schedulePayload);
    const studentPlan=studentsWorkspace.inspectBackupSnapshot(studentsPayload,entries);
    const settings=parseBackupSettings(settingsPayload);
    const trashItems=entries.has("trash.json")?inspectTrashBackup(window.MawaeidiBackup.readJson(entries,"trash.json",32*1024*1024)):null;
    if(entries.has("trash.json")&&Number(manifest.contents?.trash?.count)!==window.MawaeidiBackup.readJson(entries,"trash.json",32*1024*1024).items.length)
      throw new Error("trash_count_mismatch");
    if(Number(manifest.contents?.schedule?.count)!==scheduleLessons.length)throw new Error("schedule_count_mismatch");
    if(Number(manifest.contents?.students?.count)!==studentPlan.studentCount)throw new Error("student_count_mismatch");
    if(Number(manifest.contents?.students?.photo_count)!==studentPlan.photoCount||studentPlan.missingPhotoCount)throw new Error("photo_count_mismatch");
    const related=manifest.contents?.related||entries.has("related.json")
      ?inspectRelatedBackup(window.MawaeidiBackup.readJson(entries,"related.json",64*1024*1024),manifest.contents?.related?.counts,studentPlan):null;
    return {source:"full",scheduleLessons,studentPlan,settings,trashItems,related};
  }

  if(entries.has("students.json")){
    const studentsPayload=window.MawaeidiBackup.readJson(entries,"students.json",64*1024*1024);
    return {
      source:"legacy-students",
      scheduleLessons:null,
      studentPlan:studentsWorkspace.inspectBackupSnapshot(studentsPayload,entries),
      settings:null
    };
  }
  throw new Error("unknown_backup_format");
}
function backupRestorePreviewMarkup(plan){
  const scheduleCount=plan.scheduleLessons?.length??0;
  const studentCount=plan.studentPlan?.studentCount??0;
  const photoCount=plan.studentPlan?.photoCount??0;
  const missingPhotos=plan.studentPlan?.missingPhotoCount??0;
  const rows=[];
  if(plan.scheduleLessons)rows.push(`<p><strong>المواعيد:</strong> ${scheduleCount}</p>`);
  if(plan.studentPlan)rows.push(`<p><strong>الطلاب:</strong> ${studentCount} · <strong>الصور:</strong> ${photoCount}</p>`);
  if(plan.related)rows.push(`<p>المجموعات ${plan.related.groups.length} · الكشوف ${plan.related.sessions.length} · المواعيد الشخصية ${plan.related.events.length} · المتابعات ${plan.related.followups.length} · ملاحظات «وقفنا فين؟» ${plan.related.recaps.length} · الأسعار والفلوس ${plan.related.money.length}</p><p>الكشوف الموجودة في الحساب هتفضل زي ما هي.</p>`);
  else if(plan.source==="full")rows.push("<p>نسخة قديمة لا تحتوي على كشوف المجموعات أو المتابعات أو المواعيد الشخصية.</p>");
  if(plan.settings)rows.push("<p><strong>الإعدادات:</strong> عرض الجدول والساعة العالمية</p>");
  if(plan.trashItems)rows.push(`<p><strong>سلة المحذوفات:</strong> ${plan.trashItems.length} عنصر لم تنته مدة الاحتفاظ به</p>`);
  const warning=missingPhotos?`<div class="tool-status error">هناك ${missingPhotos} صورة مفقودة داخل الملف؛ ستُستعاد بيانات الطلاب من دونها.</div>`:"";
  return `${warning}
    <div class="tool-status on">تم فحص الملف بنجاح.</div>
    <div class="tool-card">
      <h3>محتويات النسخة</h3>
      ${rows.join("")}
      <p>سيتم الدمج مع بيانات حسابك الحالي: المتطابق يُحدّث والجديد يُضاف، ولن تُحذف البيانات الموجودة.</p>
      <p class="install-help">قبل بدء الدمج اختر عبارة مرور لنسخة أمان مشفّرة من حالتك الحالية، ثم تأكد من حفظ الملف.</p>
      <div class="tool-actions">
        <button type="button" class="tool-primary" id="confirmBackupRestore" onclick="confirmBackupRestore()">استعادة ودمج البيانات</button>
        <button type="button" class="tool-secondary" onclick="cancelBackupRestore()">إلغاء</button>
      </div>
    </div>`;
}
function cancelBackupRestore(){
  pendingBackupRestorePlan=null;
  closeToolDialog();
  setSync("saved","لم تتغير البيانات");
}
async function importBackup(event){
  const input=event.currentTarget;
  const file=input.files?.[0];
  if(!file)return;
  if(file.size>MAX_BACKUP_BYTES){input.value="";alert("ملف النسخة الاحتياطية أكبر من الحد المسموح.");return}
  if(backupInFlight)return;
  backupInFlight=true;
  const owner=currentUser?.id,sequence=sessionSequence;
  setSync("saving","جارٍ فحص النسخة");
  try{
    const plan=await parseFullBackupFile(file);
    if(!owner||currentUser?.id!==owner||sessionSequence!==sequence||!cloudReady)throw new Error("backup_account_changed");
    pendingBackupRestorePlan={...plan,owner,sequence};
    openToolDialog("استعادة نسخة احتياطية","راجع المحتويات قبل دمجها في حسابك.",backupRestorePreviewMarkup(plan));
    setSync("saved","النسخة جاهزة للاستعادة");
  }catch(error){
    pendingBackupRestorePlan=null;
    if(error?.message==="backup_cancelled"){setSync("saved","تم إلغاء الاستعادة");return}
    console.error("تعذّر فحص النسخة الاحتياطية.",error);
    setSync("error","النسخة غير صالحة");
    alert(error?.code==="backup_authentication_failed"?"عبارة المرور غير صحيحة أو الملف تالف. لم تتغير أي بيانات.":error?.code==="crypto_unavailable"?"التشفير غير متاح في هذا المتصفح. لم تتغير أي بيانات.":"ملف النسخة الاحتياطية غير صالح أو تالف، ولم تتغير أي بيانات.");
  }finally{
    backupInFlight=false;
    input.value="";
  }
}
async function confirmBackupRestore(){
  const plan=pendingBackupRestorePlan;
  if(!plan||backupInFlight||!currentUser||!cloudReady||plan.owner!==currentUser.id||plan.sequence!==sessionSequence||!scheduleWriteAllowed())return;
  const button=document.getElementById("confirmBackupRestore");
  if(button){button.disabled=true;button.textContent="جارٍ إنشاء نسخة الأمان…"}
  backupInFlight=true;
  setSync("saving","جارٍ إنشاء نسخة أمان");
  let safetyDownloaded=false;
  let mergeStarted=false;
  const sameAccount=()=>plan.owner===currentUser?.id&&plan.sequence===sessionSequence&&cloudReady;
  const checkAccount=()=>{if(!sameAccount())throw new Error("backup_account_changed")};
  let studentResult=null;
  let scheduleResult=null;
  let settingsApplied=false;
  let trashAdded=0;
  let password=null;
  try{
    password=await requestBackupPassword(true,"تشفير نسخة الأمان قبل الاستعادة");
    checkAccount();
    if(password===null){setSync("saved","تم إلغاء الاستعادة");if(button){button.disabled=false;button.textContent="استعادة ودمج البيانات"}return}
    if(plan.owner!==currentUser?.id||plan.sequence!==sessionSequence||!cloudReady||pendingBackupRestorePlan!==plan)throw new Error("backup_account_changed");
    await createAndDownloadFullBackup("mawaeidi-before-restore",password);
    checkAccount();
    password=null;
    if(!confirm("تأكد من أن نسخة الأمان المشفّرة حُفظت على جهازك وأنك تعرف عبارة مرورها. هل تريد متابعة دمج البيانات؟")){setSync("saved","تم إلغاء الاستعادة");if(button){button.disabled=false;button.textContent="استعادة ودمج البيانات"}return}
    if(plan.owner!==currentUser?.id||plan.sequence!==sessionSequence||pendingBackupRestorePlan!==plan||!cloudReady)throw new Error("backup_account_changed");
    safetyDownloaded=true;
    if(button)button.textContent="جارٍ دمج البيانات…";
    setSync("saving","جارٍ دمج النسخة");

    if(plan.studentPlan){
      mergeStarted=true;
      studentResult=await studentsWorkspace.restoreBackupSnapshot(plan.studentPlan,currentUser);
      checkAccount();
    }
    if(plan.scheduleLessons){
      const previous=lessons;
      scheduleResult=mergeBackupLessons(lessons,plan.scheduleLessons.map(L=>linkedBackupLesson(L,studentResult?.idMap)));
      lessons=scheduleResult.lessons;
      mergeStarted=true;
      const saved=await persist(true);
      checkAccount();
      if(!saved){
        lessons=previous;
        throw new Error("schedule_restore_failed");
      }
    }
    const counts=plan.related?await mergeRelatedBackup(plan.related,studentResult.idMap,plan.owner,checkAccount):null;
    checkAccount();
    if(plan.settings){
      mergeStarted=true;
      await applyBackupSettings(plan.settings);
      checkAccount();
      settingsApplied=true;
    }
    if(plan.trashItems){
      mergeStarted=true;
      trashAdded=await mergeTrashBackupRows(plan.trashItems.map(r=>r.entity_kind==="lesson"?{...r,payload:linkedBackupLesson(r.payload,studentResult?.idMap)}:r));
      checkAccount();
    }
    render();
    pendingBackupRestorePlan=null;
    closeToolDialog();
    const summary=[];
    if(scheduleResult)summary.push(`${scheduleResult.added} موعد جديد و${scheduleResult.updated} موعد محدّث`);
    if(studentResult)summary.push(`${studentResult.inserted} طالب جديد و${studentResult.updated} طالب محدّث`);
    if(studentResult)summary.push(`${studentResult.restoredPhotos} صورة مستعادة`);
    if(counts)summary.push(`تمت إضافة ${counts.groups} مجموعة و${counts.sessions} كشف و${counts.events} موعد شخصي و${counts.followups} متابعة و${counts.recaps} ملاحظة «وقفنا فين؟» و${counts.money} من الأسعار والفلوس`);
    if(settingsApplied)summary.push("تم استعادة إعدادات العرض");
    if(plan.trashItems)summary.push(`${trashAdded} عنصر جديد في سلة المحذوفات`);
    const photoWarning=studentResult?.photoFailures?.length?`\nتعذّر رفع ${studentResult.photoFailures.length} صورة، وبقيت البيانات الحالية دون حذف.`:"";
    setSync("saved","تم دمج النسخة بنجاح");
    alert(`تمت الاستعادة والدمج بنجاح.\n${summary.join("\n")}\nتم تنزيل نسخة أمان قبل الاستعادة.${photoWarning}`);
  }catch(error){
    console.error("تعذّر إكمال استعادة النسخة الاحتياطية.",error);
    if(!sameAccount())return;
    setSync("error","تعذّر إكمال الاستعادة");
    const partial=mergeStarted;
    const status=document.querySelector("#toolBody .tool-status");
    if(status){
      status.className="tool-status error";
      status.textContent=partial
        ?"توقفت العملية بعد بدء الدمج؛ ربما حُفظ جزء من البيانات. راجع البيانات ونسخة الأمان قبل المحاولة مرة أخرى."
        :"توقفت العملية قبل تغيير البيانات.";
    }
    if(button){button.disabled=false;button.textContent="إعادة المحاولة"}
    alert(safetyDownloaded
      ?(partial?"تعذّر إكمال الاستعادة، وربما حُفظ جزء من البيانات. راجع البيانات ونسخة الأمان قبل إعادة المحاولة.":"تعذّرت الاستعادة، لكن نُزّلت نسخة الأمان ولم تتغير البيانات.")
      :"تعذّر إنشاء نسخة الأمان، لذلك أوقفنا الاستعادة ولم تتغير البيانات.");
  }finally{password=null;backupInFlight=false}
}
