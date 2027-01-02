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

  // «المجموعة ١١» في ملف الطالب و«مجموعة 11» في الجدول نفس المجموعة: بنقارن من غير كلمة مجموعة والعلامات
  const digits=x=>String(x||"").replace(/[\u0660-\u0669]/g,d=>d.charCodeAt(0)-0x660).replace(/[\u06f0-\u06f9]/g,d=>d.charCodeAt(0)-0x6f0);
  function groupId(name){
    const t=nrm(digits(name).replace(/["«»“”'()]/g," "));
    return t.replace(/^(?:(?:ال)?مجموعه|جروب|درس|حصه|كورس|group)\s+/,"").trim()||t;
  }
  // الطالب ممكن يكون في أكتر من مجموعة، والأسامي في ملفه بينهم «؛». الفاصلة العادية بتتقسم بس لو جوّاها
  // اسم مجموعة عندك (has)، عشان فيه مجموعات اسمها «مجموعة أحمد، سارة»
  const GLUE="؛ ";
  function groupsIn(text,has){
    const out=new Map(),add=n=>{const name=cleanName(n),id=groupId(name);if(name&&name!=="غير محدد"&&!out.has(id))out.set(id,name)};
    for(const part of String(text||"").split("؛")){
      const bits=part.split(/[،,+]/);
      if(bits.length>1&&has&&!has(groupId(part))&&bits.some(b=>has(groupId(b))))bits.forEach(add);else add(part);
    }
    return [...out.values()];
  }
  const groupsText=names=>(names||[]).reduce((t,n)=>!t?String(n).slice(0,160):(t+GLUE+n).length>160?t:t+GLUE+n,"");
  const says=(s,name)=>{const id=groupId(name);return !!id&&groupsIn(s.study_group,x=>x===id).some(n=>groupId(n)===id)};
  // اللي بيتكتب في ملف الطالب لما مجموعاته تتغيّر
  function filed(s,names){
    const type=String(s.study_type||"").trim(),kind=names.length?(!type||type==="غير محدد"?"مجموعة":""):type==="مجموعة"?"غير محدد":"";
    return {study_group:groupsText(names),...(kind?{study_type:kind}:{})};
  }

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
        const scoped=groupName?matches.filter(s=>says(s,groupName)):[];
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
      if(g)students.forEach(s=>{if(says(s,L.name)||groupsIn(s.study_group).some(n=>sameGroup(gk,groupKey(n))))add(s.id)});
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
  // ===== المجموعات: ملف الطالب والجدول حاجة واحدة =====
  const isGroup=L=>teach(L)&&L.studentType==="group";
  const away=s=>["سابق","متوقف مؤقتًا"].includes(String(s.status||"").trim());
  const gone=(L,today)=>!!L.singleSession&&L.singleSession.date<today;
  // مكتوب في ملفه «النحو» وهو في كشف «النحو المستوى الأول»: نفس المجموعة، مش واحدة تانية
  const nearBy=(s,name,list)=>{const key=groupKey(name);return list.some(g=>g.lessons.length&&g.ids.includes(s.id)&&sameGroup(groupKey(g.name),key))};
  function membersOf(L,students,resolve){
    if(Array.isArray(L.studentIds)&&L.studentIds.length){const here=new Set(students.map(s=>s.id));return L.studentIds.filter(id=>here.has(id))}
    return idsFor(L,students,resolve||resolver(students));
  }
  // مجموعات المعلم: اللي ليها حصص في الجدول، واللي اسمها مكتوب في ملفات الطلاب ولسه مالهاش مواعيد.
  // حصتين بنفس الاسم ونفس الطلاب = مجموعة واحدة. نفس الاسم بطلاب مختلفين = مجموعتين.
  // ids: اللي في حصصها، واللي في ملفهم اسمها وبيدرسوا دلوقتي
  function groupList(lessons,students,today=""){
    const resolve=resolver(students),out=[],byId=new Map();
    const put=g=>{out.push(g);if(!byId.has(g.id))byId.set(g.id,[]);byId.get(g.id).push(g);return g};
    const inside=(a,b)=>a.every(x=>b.includes(x));
    for(const L of lessons||[]){
      const name=cleanName(L.name),id=isGroup(L)?groupId(name):"";if(!id||gone(L,today))continue;
      const ids=membersOf(L,students,resolve),same=(byId.get(id)||[]).find(g=>inside(ids,g.ids)||inside(g.ids,ids));
      if(same){same.lessons.push(L);ids.forEach(x=>{if(!same.ids.includes(x))same.ids.push(x)})}
      else put({id,key:id+(byId.has(id)?"~"+byId.get(id).length:""),name,lessons:[L],ids:ids.slice()});
    }
    const scheduled=new Set(byId.keys());
    for(const s of students||[])for(const name of groupsIn(s.study_group,x=>scheduled.has(x))){
      const id=groupId(name),list=byId.get(id);
      if(list?.some(g=>g.ids.includes(s.id))||away(s)||!scheduled.has(id)&&nearBy(s,name,out))continue;
      (list?list[0]:put({id,key:id,name,lessons:[],ids:[]})).ids.push(s.id);
    }
    return out;
  }
  // مجموعات الطالب ده من القايمة: اللي هو فيها، وبعدها أي اسم تاني مكتوب في ملفه (طالب واقف مثلًا مش محسوب في ids)
  function teamsOf(s,list){
    const mine=list.filter(g=>g.ids.includes(s.id)),ids=new Set(list.map(g=>g.id));
    for(const name of groupsIn(s.study_group,x=>ids.has(x))){
      const id=groupId(name),there=list.find(g=>g.id===id);
      if(mine.some(g=>g.id===id)||!there?.lessons.length&&nearBy(s,name,mine))continue;
      mine.push(there||{id,key:id,name,lessons:[],ids:[s.id]});
    }
    return mine;
  }
  // اسم الطالب في كشف المجموعة ممكن يكون «كريم» وملفه «كريم حسن»
  function rollNames(L,s,students){
    const near=resolver(students.filter(x=>x.id===s.id||(L.studentIds||[]).includes(x.id)));
    return groupNames(L).filter(n=>near(n)?.student?.id===s.id);
  }
  const rollName=s=>fullName(s).replace(/[\n،,]+/g," ").replace(/\s+/g," ").trim();
  function enter(L,s,students){
    const named=rollNames(L,s,students).length>0,linked=!Array.isArray(L.studentIds)||L.studentIds.includes(s.id);
    if(named&&linked)return L;
    return {...L,...(named?{}:{groupStudents:groupNames(L).concat(rollName(s))}),...(linked?{}:{studentIds:L.studentIds.concat(s.id)})};
  }
  function leave(L,s,students){
    const mine=rollNames(L,s,students),names=groupNames(L).filter(n=>!mine.includes(n));
    // اتنين بنفس الاسم في نفس المجموعة: بيتشال واحد بس
    if(!mine.length){const i=names.findIndex(n=>nrm(n)===nrm(fullName(s)));if(i>=0)names.splice(i,1)}
    return {...L,groupStudents:names,...(Array.isArray(L.studentIds)?{studentIds:L.studentIds.filter(x=>x!==s.id)}:{})};
  }
  // طلاب المجموعة بالاسم اللي في كشفها ورقم ملفهم: اللي في الكشف، وبعدهم اللي مربوط بيها ولسه اسمه مش فيه
  function people(g,students){
    const out=[],seen=new Set(),L=g.lessons[0];
    if(L){const near=resolver(students.filter(s=>g.ids.includes(s.id))),all=resolver(students);
      for(const name of groupNames(L)){const s=near(name)?.student||all(name,L.name)?.student;if(s&&seen.has(s.id))continue;if(s)seen.add(s.id);out.push({name,sid:s?s.id:""})}}
    for(const id of g.ids){const s=students.find(x=>x.id===id);if(s&&!seen.has(id)){seen.add(id);out.push({name:rollName(s),sid:id})}}
    return out;
  }
  // الطالب بيدخل الحصص دي (lessons = أرقامها) ويطلع من باقي حصص المجموعات. بترجّع نفس القايمة لو مفيش تغيير
  function setGroups(lessons,students,picks,today=""){
    const resolve=resolver(students);let changed=false;
    const next=lessons.map(L=>{
      if(!isGroup(L)||gone(L,today))return L;
      let now=L;
      for(const {id,lessons:want} of picks){
        const s=students.find(x=>x.id===id);if(!s)continue;
        if(want.includes(L.id))now=enter(now,s,students);
        else if(membersOf(now,students,resolve).includes(id))now=leave(now,s,students);
      }
      if(now!==L)changed=true;
      return now;
    });
    return changed?next:lessons;
  }
  // المجموعة اللي متقسمة على حصتين: اللي دخل أو خرج من واحدة بيدخل أو يخرج من التانية
  function spread(before,after,lessonId,students,today=""){
    const was=before.find(L=>L.id===lessonId),now=after.find(L=>L.id===lessonId);
    if(!was||!now||!isGroup(was)||!isGroup(now)||groupId(was.name)!==groupId(now.name))return after;
    const twins=(groupList(before,students,today).find(g=>g.lessons.some(L=>L.id===lessonId))?.lessons||[]).map(L=>L.id).filter(id=>id!==lessonId);
    if(!twins.length)return after;
    const a=membersOf(was,students),b=membersOf(now,students),came=b.filter(x=>!a.includes(x)),left=a.filter(x=>!b.includes(x));
    if(!came.length&&!left.length)return after;
    const find=id=>students.find(s=>s.id===id);
    return after.map(L=>{
      if(!twins.includes(L.id))return L;
      const has=membersOf(L,students);
      for(const id of came)L=enter(L,find(id),students);
      for(const id of left)if(has.includes(id))L=leave(L,find(id),students);
      return L;
    });
  }
  // بعد ما حصة مجموعة تتحفظ: ملفات الطلاب بتقول نفس الكلام. [{id,study_group,study_type}] للي اتغيّر بس
  // shown: اللي كانوا قدام المعلم في الشاشة. اللي ملفه فيه اسم المجموعة ومش في حصتها ما بيتلمسش غير لو كان منهم
  function fileChanges(before,after,students,lessonId,shown=[]){
    const find=list=>{const L=list.find(x=>x.id===lessonId);return L&&isGroup(L)&&groupId(L.name)?L:null};
    const was=find(before),now=find(after),resolve=resolver(students);
    const members=(list,id)=>new Set(!id?[]:list.filter(L=>isGroup(L)&&groupId(L.name)===id).flatMap(L=>membersOf(L,students,resolve)));
    const from=was?groupId(was.name):"",to=now?groupId(now.name):"";
    const a=members(before,to||from),b=members(after,to);
    if(from===to&&a.size===b.size&&[...a].every(x=>b.has(x))&&shown.every(x=>b.has(x)))return [];
    const live=new Set(after.filter(isGroup).map(L=>groupId(L.name))),has=x=>live.has(x)||x===from;
    const teams=after.filter(L=>isGroup(L)&&!L.singleSession&&groupId(L.name)).map(L=>({id:groupId(L.name),name:cleanName(L.name),ids:membersOf(L,students,resolve)}));
    const out=[];
    for(const s of students){
      const names=groupsIn(s.study_group,has),at=names.findIndex(n=>groupId(n)===to||groupId(n)===from);
      if(!b.has(s.id)&&(at<0||!a.has(s.id)&&!shown.includes(s.id)))continue;
      const next=names.filter(n=>{const id=groupId(n);return id!==to&&!(id===from&&!live.has(from))});
      if(b.has(s.id))next.splice(at<0?next.length:Math.min(at,next.length),0,cleanName(now.name));
      // ومعاها باقي مجموعاته اللي في الجدول، لو ملفه لسه مش كاتبها
      for(const t of teams)if(t.ids.includes(s.id)&&!next.some(n=>groupId(n)===t.id))next.push(t.name);
      if(groupsText(next)!==groupsText(names))out.push({id:s.id,...filed(s,next)});
    }
    return out;
  }
  // طالب في ملفه اسم مجموعة ليها حصص، أو مربوط بيها، واسمه مش في كشفها
  function offRoll(lessons,students,skip,today=""){
    const skipped=skip instanceof Set?skip:new Set(skip||[]),out=[];
    for(const g of groupList(lessons,students,today))for(const L of g.lessons.slice(0,1))for(const id of g.ids){
      const s=students.find(x=>x.id===id);
      if(!s||away(s)||skipped.has(L.id+"|#"+id)||rollNames(L,s,students).length)continue;
      out.push({lessonId:L.id,lesson:L,group:g,student:s,name:fullName(s),kind:"off",candidates:[]});
    }
    return out;
  }
  // اسم المجموعة لو ما اتكتبش: «مجموعة أحمد وسارة»
  function groupTitle(names){
    const list=names.map(cleanName).filter(Boolean).map(n=>n.split(" ")[0]);
    if(!list.length)return "";
    return "مجموعة "+(list.length<=2?list.join(" و"):list.slice(0,2).join("، ")+" و"+(list.length-2===1?"واحد كمان":(list.length-2)+" كمان"));
  }
  root.MawaeidiStudentLink=Object.freeze({nrm,cleanName,fullName,personName,skel,resolver,plan,link,review,groupNames,groupTitle,pending,
    groupId,groupsIn,groupsText,says,filed,membersOf,groupList,teamsOf,people,setGroups,spread,fileChanges,offRoll});
})(typeof window!=="undefined"?window:globalThis);
