(function installLessonAnswer(root){
"use strict";
// إجابة واحدة لكل حصة: «الحصة دي اتاخدت؟». الحضور والباقة وحساب الشهر كلهم بيقروا منها.
// held: yes اتدرست (و free = مجانية)، no ماحصلتش، "" لسه ما اتسجلتش.
// why:  me أنا لغيتها، students الطلاب لغوا، absent غاب، excused غاب بعذر، old اتلغت من زمان من غير سبب مكتوب.
// mode: count تتحسب من الباقة، skip ما تتحسبش فالباقة تتمد حصة، move هتتعمل في يوم تاني.
// بتتخزن في حالة الحصة نفسها (status + attendanceKind)، فالنسخ القديمة بتفهم «تتحسب ولا لأ» من غير ما تعرف السبب.
const MARKS=["present","absent","excused"];
const HELD=["completed","free"];
const NONE={held:"",free:false,why:"",mode:""};
const KIND={teacher:"me",students:"students",absent:"absent",excused:"excused"};
const isGroup=lesson=>lesson?.type==="teach"&&lesson.studentType==="group";
const isLearn=lesson=>lesson?.type==="learn";

function read(o){
  const status=o?.record?.status||"default",kind=o?.record?.attendanceKind||"";
  if(HELD.includes(status))return {...NONE,held:"yes",free:status==="free"};
  if(status==="rescheduled")return {...NONE,held:"no",why:"me",mode:"move"};
  if(status!=="cancelled_counted"&&status!=="cancelled_unpaid")return NONE;
  const mode=status==="cancelled_counted"?"count":"skip";
  let why=KIND[kind]||"";
  if(isLearn(o.lesson))why=mode==="count"?"absent":"old";
  // المجموعة سببها واحد من اتنين. «غاب» و«بعذر» بتوع كل طالب لوحده في الكشف
  else if(isGroup(o.lesson))why=why==="me"?"me":mode==="count"||why==="students"?"students":"old";
  else if(mode==="count")why=why||(kind==="paid"?"old":"absent");
  return {...NONE,held:"no",why:why||"old",mode};
}
// الحالة اللي بتتحفظ. null = الإجابة لسه ناقصة
function write(a,lesson){
  if(a?.held==="yes")return {status:a.free?"free":"completed",kind:""};
  if(a?.held!=="no"||!a.why||!a.mode)return null;
  if(a.mode==="move")return {status:"rescheduled",kind:""};
  if(isLearn(lesson))return {status:a.why==="absent"?"cancelled_counted":"cancelled_unpaid",kind:""};
  if(a.mode==="count")return {status:"cancelled_counted",kind:a.why==="excused"?"excused":a.why==="students"||a.why==="old"&&!isGroup(lesson)?"paid":""};
  return {status:"cancelled_unpaid",kind:{me:"teacher",students:"students",absent:"absent",excused:"excused"}[a.why]||""};
}
const same=(a,b)=>!!a&&!!b&&["held","why","mode"].every(k=>(a[k]||"")===(b[k]||""))&&!!a.free===!!b.free;
// الأسباب اللي بتظهر تحت «لأ»
function reasons(lesson,soon){
  if(isLearn(lesson))return ["absent","old"];
  if(isGroup(lesson))return ["me","students"];
  return soon?["me","excused"]:["me","absent","excused"];
}
// السؤال اللي بعد السبب: make تتعوّض إزاي، count تتحسب من الباقة، "" مفيش سؤال
function follow(lesson,why){
  if(!why||isLearn(lesson))return "";
  if(why==="me")return "make";
  return lesson?.billing?.mode==="package"?"count":"";
}
// الاختيار الجاهز بعد السبب. «الطلاب لغوا» في باقة ملهاش اختيار جاهز: المعلم بيقرر كل مرة
function preset(lesson,why){
  if(isLearn(lesson))return why==="absent"?"count":"skip";
  if(why==="me")return "skip";
  const billing=lesson?.billing?.mode;
  if(why==="students")return billing==="package"?"":billing==="monthly"?"count":"skip";
  if(why==="absent")return "count";
  return billing==="monthly"?"count":"skip";
}
const counts=a=>!!a&&(a.held==="yes"&&!a.free||a.held==="no"&&a.mode==="count");

// الكلمة اللي بتظهر على الحصة في كل القوايم
const WORDS={me:"إنت لغيتها",students:"الطلاب لغوا",absent:"غاب",excused:"غاب بعذر",old:"اتلغت"};
function word(o){
  const a=read(o);
  if(a.held==="yes")return a.free?"مجانية":"اتدرست";
  if(a.held!=="no")return "";
  if(a.mode==="move")return "اتنقلت";
  return isLearn(o.lesson)?a.why==="absent"?"فاتتك":"اتلغت":WORDS[a.why];
}

// كشف المجموعة: اللي متعلّم عليه بيفضل، والباقي حاضر طالما الحصة اتدرست
const marked=s=>MARKS.includes(s?.status);
const complete=students=>Array.isArray(students)&&students.length>0&&students.every(marked);
function assume(students,status){
  return HELD.includes(status)&&!complete(students)?(students||[]).map(s=>marked(s)?s:{...s,status:"present"}):students||[];
}
root.MawaeidiAnswer=Object.freeze({NONE,MARKS,read,write,same,reasons,follow,preset,counts,word,assume,marked,complete,isGroup,isLearn});
})(typeof window!=="undefined"?window:globalThis);
