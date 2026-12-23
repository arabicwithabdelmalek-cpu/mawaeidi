// ربط الحصص بالطلاب بالرقم (studentIds) بدل الاسم.
// الحصة الفردية فيها رقم طالب واحد، والمجموعة فيها أرقام طلابها. الأسامي (name / groupStudents)
// بتفضل زي ما هي عشان كشف الحضور والتطبيقات القديمة.
// plan(): الأسامي اللي مالهاش طالب خالص (هتتعمل طلاب جداد).
// link(): يحط studentIds للحصص اللي لسه ما اتربطتش. الاسم اللي يطابق أكتر من طالب بيستنى «راجع الربط».
// review(): الأسامي اللي محتاجة تختار هي مين.
(function(root){
  "use strict";
  const nrm=x=>String(x||"").normalize("NFKC").replace(/[\u064b-\u0670\u065f\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
    .replace(/^[\s\-–—•*·.]+/,"").replace(/\s+/g," ").trim().toLowerCase();
  const cleanName=x=>String(x||"").replace(/^[\s\-–—•*·.]+/,"").replace(/\s+/g," ").trim();
  const fullName=s=>[s.first_name,s.last_name].map(x=>String(x||"").trim()).filter(Boolean).join(" ")||String(s.username||"").trim();
  const PREFIX=/^\s*(درس|حصة|حصه|حصص|كورس|مجموعة|مجموعه)\s+/;
  // اسم الطالب من اسم الحصة الفردية: «درس أحمد» = أحمد
  const personName=x=>cleanName(String(x||"").replace(/["«»“”]/g," ").replace(PREFIX,""));
  const SK_AR={"ب":"b","ت":"t","ط":"t","ث":"t","ج":"j","ح":"h","ه":"h","خ":"k","د":"d","ض":"d","ذ":"z","ز":"z","ظ":"z","ر":"r","س":"s","ص":"s","ش":"x","غ":"g","ف":"f","ق":"k","ك":"k","ل":"l","م":"m","ن":"n","پ":"b","چ":"x","گ":"j","ڤ":"f"};
  function skel(x){
    let t=String(x||"").normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u065f\u0670ـ]/g,"").toLowerCase();
    t=t.replace(/ة(?=\s|$)/g,"").replace(/(^|\s)ال/g,"$1");
    t=t.replace(/kh/g,"k").replace(/sh|ch/g,"x").replace(/gh/g,"g").replace(/th/g,"t").replace(/dh/g,"z").replace(/ph/g,"f");
    let out="";
    for(const ch of t){
      let c=SK_AR[ch];
      if(c===undefined){if("bdfhjklmnrstxz".includes(ch))c=ch;else if(ch==="p")c="b";else if(ch==="v")c="f";else if(ch==="q"||ch==="c")c="k";else if(ch==="g")c="j";else if(/\s/.test(ch))c=" ";else c=""}
      if(c&&c!==" "&&out.slice(-1)===c)continue;
      out+=c;
    }
    return out.replace(/\s+/g," ").trim();
  }
  const GROUP_WORDS=/(^|\s)(مجموعه|مجموعة|مجموعات|درس|دروس|حصه|حصة|حصص|كورس|جروب|group)(?=\s|$)/gi;
  const groupKey=name=>skel(String(name||"").replace(/["«»“”'()\-–—]/g," ").replace(GROUP_WORDS," ")).split(" ").filter(w=>w.length>1);
  function sameGroup(a,b){
    if(!a.length||!b.length)return false;
    const [small,big]=a.length<=b.length?[a,b]:[b,a],set=new Set(big);
    return small.every(w=>set.has(w));
  }
  const groupNames=L=>(Array.isArray(L.groupStudents)?L.groupStudents:[]).flatMap(n=>String(n||"").split(/[\n،,]+/)).map(cleanName).filter(Boolean);

  // بيرجع {student} لو طالب واحد بس، {many:[...]} لو أكتر من واحد،
  // {maybe:[...]} لو الاسم الأول بس هو اللي زي طالب عندك («أحمد من باكو» و«أحمد»)، أو null لو مفيش
  function resolver(students){
    const names=new Map();
    for(const s of students)for(const key of new Set([nrm(fullName(s)),nrm(s.first_name)])){
      if(!key)continue;
      if(!names.has(key))names.set(key,[]);
      names.get(key).push(s);
    }
    return (name,groupName)=>{
      const key=nrm(name);if(!key)return null;
      const matches=names.get(key)||[];
      if(matches.length===1)return {student:matches[0]};
      if(matches.length>1){
        const scoped=groupName?matches.filter(s=>nrm(s.study_group)===nrm(groupName)):[];
        return scoped.length===1?{student:scoped[0]}:{many:matches};
      }
      // نفس الاسم بحروف تانية (عربي/إنجليزي)، بشرط يكون طالب واحد بس
      const k=skel(name),kf=k.split(" ")[0];
      if(kf.length<3)return null;
      const loose=students.filter(s=>{const a=skel(fullName(s)),f=skel(s.first_name);return a===k||(k===kf&&(f===kf||a.split(" ")[0]===kf))});
      if(loose.length)return loose.length===1?{student:loose[0]}:{many:loose};
      const first=nrm(String(name).split(/\s+/)[0]),fs=first.length>=2?students.filter(s=>nrm(String(s.first_name||"").split(/\s+/)[0])===first):[];
      return fs.length?{maybe:fs}:null;
    };
  }
  const teach=L=>L&&L.type==="teach";
  const pending=L=>teach(L)&&!Array.isArray(L.studentIds);
  const wanted=L=>L.studentType==="group"?groupNames(L).map(name=>({name,group:L.name})):[{name:personName(L.name),solo:true}].filter(x=>x.name);
  // اسم حصة فردية زي «درس النحو» أو «مراجعة 3» غالبًا مش اسم طالب: ما نعملوش طالب لوحده، يستنى المراجعة
  const TOPIC=/^\s*(درس|حصة|حصه|حصص|كورس|مراجعة|مراجعه|شرح|تجويد|نحو|صرف|قرآن|قران|محاضرة|محاضره|اختبار|امتحان|lesson|class|course)(\s|$)|\d/i;
  const personLike=L=>!TOPIC.test(cleanName(L.name))&&cleanName(L.name).split(" ").length<=3;

  function plan(lessons,students){
    const resolve=resolver(students),seen=new Map();
    for(const L of lessons||[]){
      if(!pending(L))continue;
      for(const w of wanted(L)){
        const key=nrm(w.name);
        if(!key||seen.has(key)||resolve(w.name,w.group))continue;
        if(w.solo&&!personLike(L))continue;
        const draft={first_name:w.name,status:"حالي",study_type:L.studentType==="group"?"مجموعة":"فردي"};
        if(L.studentType==="group"&&cleanName(L.name))draft.study_group=cleanName(L.name);
        if(L.lessonSource==="center"&&cleanName(L.centerName))draft.institute=cleanName(L.centerName);
        seen.set(key,draft);
      }
    }
    return [...seen.values()];
  }
  function idsFor(L,students,resolve){
    const ids=[];
    const add=id=>{if(id&&!ids.includes(id))ids.push(id)};
    for(const w of wanted(L)){const r=resolve(w.name,w.group);if(r&&r.student)add(r.student.id)}
    if(L.studentType==="group"){
      const g=nrm(L.name),gk=groupKey(L.name);
      if(g)students.forEach(s=>{if(nrm(s.study_group)===g||sameGroup(gk,groupKey(s.study_group)))add(s.id)});
    }
    return ids.slice(0,60);
  }
  function link(lessons,students){
    const resolve=resolver(students);let changed=0;
    const out=(lessons||[]).map(L=>{
      if(!pending(L))return L;
      changed++;
      return Object.assign({},L,{studentIds:idsFor(L,students,resolve)});
    });
    return {lessons:out,changed};
  }
  // kind: many = الاسم عند أكتر من طالب، maybe = الاسم الأول بس زي طالب عندك، none = حصة فردية مالهاش طالب.
  // skip: أسامي قلت عليها «مش طالب» (lessonId|name)
  function review(lessons,students,skip){
    const resolve=resolver(students),out=[],skipped=skip instanceof Set?skip:new Set(skip||[]);
    for(const L of lessons||[]){
      if(!teach(L)||!Array.isArray(L.studentIds))continue;
      for(const w of wanted(L)){
        if(skipped.has(L.id+"|"+w.name))continue;
        const r=resolve(w.name,w.group);
        if(r&&r.student)continue;
        const cands=r?(r.many||r.maybe):[];
        if(cands.some(s=>L.studentIds.includes(s.id)))continue;
        if(!r&&(!w.solo||L.studentIds.length))continue;
        out.push({lessonId:L.id,lesson:L,name:w.name,kind:r?(r.many?"many":"maybe"):"none",candidates:cands});
      }
    }
    return out;
  }
  // اسم المجموعة لو ما اتكتبش: «مجموعة أحمد وسارة»
  function groupTitle(names){
    const list=names.map(cleanName).filter(Boolean).map(n=>n.split(" ")[0]);
    if(!list.length)return "";
    return "مجموعة "+(list.length<=2?list.join(" و"):list.slice(0,2).join("، ")+" و"+(list.length-2===1?"واحد كمان":(list.length-2)+" كمان"));
  }
  root.MawaeidiStudentLink=Object.freeze({nrm,cleanName,fullName,personName,skel,resolver,plan,link,review,groupNames,groupTitle,pending});
})(typeof window!=="undefined"?window:globalThis);
