// مواعيدي — سجل التعديلات وسلة المحذوفات الموحدة.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function sessionOnlyHistorySummary(beforeLesson,afterLesson){
  if(!beforeLesson||!afterLesson)return null;
  const {sessionRecords:beforeRecords=[],...beforeBase}=beforeLesson;
  const {sessionRecords:afterRecords=[],...afterBase}=afterLesson;
  if(JSON.stringify(beforeBase)!==JSON.stringify(afterBase)||JSON.stringify(beforeRecords)===JSON.stringify(afterRecords))return null;
  const beforeMap=new Map(beforeRecords.map(item=>[item.id,item])),afterMap=new Map(afterRecords.map(item=>[item.id,item]));
  const changed=afterRecords.find(item=>!beforeMap.has(item.id)||JSON.stringify(beforeMap.get(item.id))!==JSON.stringify(item));
  const removed=beforeRecords.find(item=>!afterMap.has(item.id));
  const record=(changed?.kind==="base"?changed:null)||(removed?.kind==="base"?removed:null)||changed||removed;
  let detail="تم تحديث حالة إحدى الحصص.";
  if(record){
    const date=record.kind==="replacement"?record.date:record.date,time=record.time;
    const label=!changed?"عادت إلى الحالة التلقائية":changed.kind==="replacement"&&changed.status==="default"?"موعد بديل":sessionStatusInfo(changed.status).full;
    detail=`${formatSessionDate(date)} · ${fmt(time)} · ${label}`;
  }
  return {title:`تحديث حالة حصة: ${afterLesson.name||beforeLesson.name||"بدون اسم"}`,detail};
}
function historyChangeSummary(entry){
 const before=Array.isArray(entry?.before_lessons)?entry.before_lessons:[];
 const after=Array.isArray(entry?.after_lessons)?entry.after_lessons:[];
 const beforeMap=new Map(before.map(x=>[x?.id,x])),afterMap=new Map(after.map(x=>[x?.id,x]));
 const added=after.filter(x=>!beforeMap.has(x?.id)),removed=before.filter(x=>!afterMap.has(x?.id));
 const changed=after.filter(x=>beforeMap.has(x?.id)&&JSON.stringify(beforeMap.get(x.id))!==JSON.stringify(x));
 if(added.length===1&&!removed.length&&!changed.length)return {title:`إضافة حصة: ${added[0].name||"بدون اسم"}`,detail:"يمكن الرجوع إلى الجدول قبل إضافتها."};
 if(removed.length===1&&!added.length&&!changed.length)return {title:`حذف حصة: ${removed[0].name||"بدون اسم"}`,detail:"يمكن استرجاع الحصة وكل مواعيدها."};
 if(changed.length===1&&!added.length&&!removed.length){
  const info=sessionOnlyHistorySummary(beforeMap.get(changed[0].id),changed[0]);
  return info||{title:`تعديل حصة: ${changed[0].name||beforeMap.get(changed[0].id)?.name||"بدون اسم"}`,detail:"يمكن استرجاع بياناتها ومواعيدها السابقة."};
 }
 return {title:"تحديث عدة مواعيد",detail:`${added.length} إضافة · ${changed.length} تعديل · ${removed.length} حذف`};
}
function formatHistoryDate(value){
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return "وقت غير معروف";
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn",{dateStyle:"medium",timeStyle:"short"}).format(date);
}
function renderHistoryRows(rows){
  historySnapshots=new Map(rows.map(row=>[String(row.id),row]));
  if(!rows.length)return '<div class="history-empty">لا توجد تعديلات مسجلة حتى الآن.</div>';
  return `<div class="history-list">${rows.map(row=>{
    const summary=historyChangeSummary(row);
    return `<article class="history-item">
      <div class="history-top"><div class="history-summary">${esc(summary.title)}</div><time class="history-time">${esc(formatHistoryDate(row.created_at))}</time></div>
      <div class="history-detail">${esc(summary.detail)}</div>
      <button type="button" class="history-restore" onclick="restoreHistory('${esc(String(row.id))}',this)">استعادة البيانات قبل هذا التغيير</button>
    </article>`;
  }).join("")}</div>`;
}
async function openHistory(){
  closeDataMenu();
  if(!currentUser||!cloudReady){alert("انتظر حتى يكتمل تحميل حسابك ثم حاول مرة أخرى.");return}
  openToolDialog("سجل التعديلات والحذف","آخر 30 تغييرًا محفوظة في حسابك.",'<div class="tool-status">جارٍ تحميل السجل…</div>');
  try{
    const {data,error}=await cloud.from(HISTORY_TABLE)
      .select("id,before_lessons,after_lessons,created_at")
      .eq("user_id",currentUser.id)
      .order("created_at",{ascending:false})
      .limit(30);
    if(error)throw error;
    if(document.getElementById("toolBackdrop").classList.contains("show"))document.getElementById("toolBody").innerHTML=renderHistoryRows(data||[]);
  }catch(error){
    console.error("تعذّر تحميل سجل مواعيدي.",error);
    document.getElementById("toolBody").innerHTML='<div class="tool-status">السجل مجهّز في النسخة المحلية، وسيبدأ حفظ التغييرات بعد اعتماد التحديث وتفعيل جدول السجل.</div>';
  }
}
async function restoreHistory(id,button){
 if(!scheduleWriteAllowed())return;
 const snapshot=historySnapshots.get(String(id));
 if(!snapshot||!Array.isArray(snapshot.before_lessons))return;
 if(!confirm("ستعود المواعيد إلى حالتها قبل هذا التغيير. وسيُسجَّل الاسترجاع نفسه في السجل. هل تريد المتابعة؟"))return;
 if(button)button.disabled=true;
 const old=lessons;lessons=normalizeLessons(snapshot.before_lessons);
 if(!await persist()){lessons=old;if(button)button.disabled=false;return}
 render();await openHistory();
}

const TRASH_RETENTION_DAYS=30;
let unifiedTrashItems=[];
let unifiedTrashFilter="all";
let unifiedTrashSequence=0;
function trashCutoff(){return new Date(Date.now()-TRASH_RETENTION_DAYS*86400000).toISOString()}
function renderUnifiedTrash(){
  const target=document.getElementById("toolBody");
  if(!target||!document.getElementById("toolBackdrop").classList.contains("show")||document.getElementById("toolTitle").textContent!=="سلة المحذوفات")return;
  const categories=[
    ["all","الكل"],["lesson","المواعيد"],["student","الطلاب"],["world_zone","الساعة العالمية"]
  ];
  const filtered=unifiedTrashItems.filter(item=>unifiedTrashFilter==="all"||item.kind===unifiedTrashFilter);
  const buttons=categories.map(([kind,label])=>
    `<button type="button" class="unified-trash-filter" aria-pressed="${unifiedTrashFilter===kind}" onclick="changeUnifiedTrashFilter('${kind}')">${label} (${kind==="all"?unifiedTrashItems.length:unifiedTrashItems.filter(item=>item.kind===kind).length})</button>`
  ).join("");
  const rows=filtered.map(item=>{
    const until=Math.max(0,Math.ceil((Date.parse(item.deletedAt)+TRASH_RETENTION_DAYS*86400000-Date.now())/86400000));
    const kind={student:"طالب",lesson:"حصة",world_zone:"ساعة عالمية"}[item.kind]||"عنصر";
    const remaining=until===0?"آخر يوم للاستعادة":`متبقي ${until} يومًا`;
    return `<article class="unified-trash-item">
      <div class="unified-trash-heading"><strong>${esc(item.label)}</strong><span class="tool-meta">${esc(kind)}</span></div>
      <p>${esc(formatHistoryDate(item.deletedAt))} · ${remaining}</p>
      <div class="unified-trash-controls">
        <button type="button" onclick="restoreUnifiedTrash('${esc(item.token)}',this)">استعادة</button>
        <button type="button" class="danger" onclick="permanentlyDeleteUnifiedTrash('${esc(item.token)}',this)">حذف نهائي</button>
      </div>
    </article>`;
  }).join("");
  target.innerHTML=`<div class="unified-trash">
    <div class="unified-trash-info">تظل العناصر هنا لمدة 30 يومًا، ثم تنتهي إمكانية استعادتها. تظهر السلة الخاصة بحسابك فقط. المدن المحفوظة في الساعة العالمية تعود إلى الجهاز الذي تستعيدها عليه.</div>
    <div class="unified-trash-filters">${buttons}</div>
    <div class="unified-trash-items">${rows||'<div class="unified-trash-empty">لا توجد محذوفات في هذا القسم.</div>'}</div>
  </div>`;
}
function changeUnifiedTrashFilter(kind){
  if(!["all","lesson","student","world_zone"].includes(kind))return;
  unifiedTrashFilter=kind;renderUnifiedTrash();
  // Filtering replaces the buttons: restore keyboard focus to the selected one.
  document.querySelector("#toolBody .unified-trash-filter[aria-pressed='true']")?.focus({preventScroll:true});
}
async function loadUnifiedTrash(){
  const user=currentUser;
  if(!user||!cloudReady)throw Error("missing_account");
  const sequence=++unifiedTrashSequence;
  // The student workspace safely expires older students and retries detached image cleanup.
  const active=await studentsWorkspace.activate(user);
  if(!active)throw Error("students_unavailable");
  const cutoff=trashCutoff();
  const cleanup=await cloud.from("mawaeidi_trash").delete().eq("user_id",user.id).lte("deleted_at",cutoff);
  if(cleanup.error)throw cleanup.error;
  const [general,archivedStudents]=await Promise.all([
    cloud.from("mawaeidi_trash").select("id,entity_kind,item_key,label,payload,deleted_at")
      .eq("user_id",user.id).gt("deleted_at",cutoff).order("deleted_at",{ascending:false}).limit(500),
    cloud.from(STUDENTS_TABLE).select("id,first_name,last_name,deleted_at")
      .eq("user_id",user.id).not("deleted_at","is",null).gt("deleted_at",cutoff)
      .order("deleted_at",{ascending:false}).limit(500)
  ]);
  if(general.error||archivedStudents.error)throw general.error||archivedStudents.error;
  if(sequence!==unifiedTrashSequence||currentUser?.id!==user.id)throw Error("account_changed");
  unifiedTrashItems=[
    ...(general.data||[]).map(item=>({
      token:`archive:${item.id}`,kind:item.entity_kind,recordId:item.id,
      label:item.label||item.item_key,deletedAt:item.deleted_at,payload:item.payload
    })),
    ...(archivedStudents.data||[]).map(student=>({
      token:`student:${student.id}`,kind:"student",recordId:student.id,
      label:[student.first_name,student.last_name].filter(Boolean).join(" ")||"طالب",
      deletedAt:student.deleted_at
    }))
  ].sort((a,b)=>Date.parse(b.deletedAt)-Date.parse(a.deletedAt));
}
function unifiedTrashDialogOpen(){
  return document.getElementById("toolBackdrop").classList.contains("show")
    &&document.getElementById("toolTitle").textContent==="سلة المحذوفات";
}
async function retryUnifiedTrashLoad(){
  if(!unifiedTrashDialogOpen()||!currentUser||!cloudReady)return;
  document.getElementById("toolBody").innerHTML='<div class="tool-status" role="status">جارٍ تحميل المحذوفات…</div>';
  try{
    await loadUnifiedTrash();
    if(unifiedTrashDialogOpen())renderUnifiedTrash();
  }catch(error){
    console.error("Unified trash load failed.",error);
    if(unifiedTrashDialogOpen())document.getElementById("toolBody").innerHTML=
      '<div class="tool-status" role="alert">تعذّر تحميل سلة المحذوفات. تحقق من الاتصال وحاول مرة أخرى.'+
      '<div><button type="button" class="unified-trash-retry" onclick="retryUnifiedTrashLoad()">إعادة المحاولة</button></div></div>';
  }
}
async function openUnifiedTrash(){
  closeDataMenu();
  if(!currentUser||!cloudReady){alert("انتظر حتى يكتمل تحميل حسابك ثم أعد المحاولة.");return}
  unifiedTrashFilter="all";
  openToolDialog("سلة المحذوفات","الطلاب والمواعيد والساعة العالمية في مكان واحد.",'<div class="tool-status">جارٍ تحميل المحذوفات…</div>');
  await retryUnifiedTrashLoad();
}
function findUnifiedTrash(token){return unifiedTrashItems.find(item=>item.token===token)}
async function restoreUnifiedTrash(token,button){
  const item=findUnifiedTrash(token);
  if(!item||!currentUser||!cloudReady)return;
  if(Date.parse(item.deletedAt)<=Date.now()-TRASH_RETENTION_DAYS*86400000){alert("انتهت مدة استعادة هذا العنصر.");return}
  const userId=currentUser.id;
  if(button)button.disabled=true;
  try{
    if(item.kind==="student"){
      const {data,error}=await cloud.from(STUDENTS_TABLE).update({deleted_at:null})
        .eq("id",item.recordId).eq("user_id",userId)
        .gt("deleted_at",trashCutoff()).select("id").maybeSingle();
      if(error||!data)throw error||Error("student_not_restored");
      await studentsWorkspace.refresh();
    }else if(item.kind==="lesson"){
      const {data,error}=await cloud.rpc("mawaeidi_restore_trashed_lesson",{p_trash_id:item.recordId});
      if(error||!data)throw error||Error("lesson_not_restored");
      await refreshFromCloud(true);
    }else if(item.kind==="world_zone"){
      if(!worldClockSettings||worldClockSettings.userId!==userId)throw Error("clock_unavailable");
      const restored=await mutateWorldClock("restore",null,{p_trash_id:item.recordId});
      if(!restored)return;
    }
    if(currentUser?.id!==userId)return;
    await loadUnifiedTrash();renderUnifiedTrash();
  }catch(error){
    console.error("Unified trash restore failed.",error);
    const reason=String(error?.message||"");
    alert(reason.includes("lesson_time_conflict")?"لا يمكن استعادة الحصة؛ يوجد تعارض مع موعد حالي. غيّر الموعد المتعارض أولًا.":
      reason.includes("lesson_id_exists")?"الحصة موجودة بالفعل في الجدول.":
      reason.includes("zone_exists")?"هذه المدينة موجودة بالفعل على ساعتك.":
      reason.includes("zone_limit")?"الساعة ممتلئة؛ يمكنك حفظ تسع مناطق بجانب التوقيت الأساسي.":
      "تعذّرت الاستعادة. قد تكون المدة انتهت أو حدث خطأ في الاتصال.");
  }finally{if(button)button.disabled=false}
}
async function permanentlyDeleteUnifiedTrash(token,button){
  const item=findUnifiedTrash(token);
  if(!item||!currentUser||!cloudReady)return;
  if(!confirm(`حذف «${item.label}» نهائيًا من السلة؟ لا يمكن التراجع عن ذلك.`))return;
  const userId=currentUser.id;
  if(button)button.disabled=true;
  try{
    const table=item.kind==="student"?STUDENTS_TABLE:"mawaeidi_trash";
    let query=cloud.from(table).delete().eq("id",item.recordId).eq("user_id",userId);
    if(item.kind==="student")query=query.not("deleted_at","is",null);
    const {data,error}=await query.select("id");
    if(error||!data?.length)throw error||Error("trash_item_not_deleted");
    if(item.kind==="student")await studentsWorkspace.refresh();
    if(currentUser?.id!==userId)return;
    await loadUnifiedTrash();renderUnifiedTrash();
  }catch(error){
    console.error("Unified trash permanent delete failed.",error);
    alert("تعذّر الحذف النهائي. لم يتم تغيير بقية المحذوفات.");
  }finally{if(button)button.disabled=false}
}
