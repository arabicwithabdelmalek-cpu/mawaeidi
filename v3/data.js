// بيانات ومنطق مواعيدي الجديد. مفيش أي رسم هنا: الشاشات بتسأل D وD بترد.
// في نسخة التجربة البيانات تجريبية ومحفوظة في المتصفح بس. لما ننقل للموقع الحقيقي
// بنبدّل load/save بس (الحقول ماشية على نفس نموذج الحصص والطلاب الحالي).
(function(){
"use strict";
const DAYS=["الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت","الأحد"];
const DAYS_S=["اتنين","تلات","أربع","خميس","جمعة","سبت","حد"];
const MONTHS=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const KEY="mawaeidi.v3.demo.1",AUTO_DAYS=2,CLOCK0=16*60+50;
const pad=n=>String(n).padStart(2,"0");
const toMin=t=>{const[a,b]=t.split(":");return a*60+ +b};
const toTime=m=>{m=((m%1440)+1440)%1440;return pad(Math.floor(m/60))+":"+pad(m%60)};
const jsd=d=>{const[y,m,x]=d.split("-").map(Number);return new Date(Date.UTC(y,m-1,x))};
const iso=x=>x.getUTCFullYear()+"-"+pad(x.getUTCMonth()+1)+"-"+pad(x.getUTCDate());
const addDays=(d,n)=>{const x=jsd(d);x.setUTCDate(x.getUTCDate()+n);return iso(x)};
const dow=d=>(jsd(d).getUTCDay()+6)%7;
const diffDays=(a,b)=>Math.round((jsd(b)-jsd(a))/864e5);
const weekStart=d=>addDays(d,-dow(d));
const makeId=p=>p+"-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let S=null;const undo=[];

/* ---------- الوقت ---------- */
function zoneParts(at,tz){
  const o={};for(const x of new Intl.DateTimeFormat("en-CA",{timeZone:tz,hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}).formatToParts(at))o[x.type]=x.value;
  return {date:`${o.year}-${o.month}-${o.day}`,min:o.hour*60+ +o.minute};
}
function offset(at,tz){const z=zoneParts(at,tz);return (jsd(z.date).getTime()+z.min*6e4-Math.floor(at.getTime()/6e4)*6e4)/6e4}
function instant(date,min,tz){const w=jsd(date).getTime()+min*6e4;let t=new Date(w-offset(new Date(w),tz)*6e4);return new Date(w-offset(t,tz)*6e4)}
const home=()=>S.settings.tz;
const today=()=>zoneParts(new Date(),S?home():"Africa/Cairo").date;
// ساعة التجربة ثابتة وبتتحرك بإيدك، عشان تشوف قبل وأثناء وبعد الحصة في أي وقت تفتح فيه
const now=()=>({date:today(),min:S.clock});
const nowAt=()=>instant(today(),S.clock,home());
const ap=t=>S.settings.h24?"":(typeof t==="number"?t:toMin(t))%1440<720?"ص":"م";
function fmt(t,short){const m=typeof t==="number"?t:toMin(t),h=Math.floor(m/60)%24;if(S.settings.h24)return pad(h)+":"+pad(m%60);return `${h%12||12}:${pad(m%60)}${short?"":h<12?" ص":" م"}`}
function range(o){const a=toMin(o.time),b=a+o.dur,same=(a<720)===(b%1440<720&&b<1440);return `${fmt(a,same)} – ${fmt(b)}`}
const dayNum=d=>+d.slice(8);
const dateLabel=(d,y)=>`${dayNum(d)} ${MONTHS[d.slice(5,7)-1]}${y?" "+d.slice(0,4):""}`;
function dayLabel(d){const n=diffDays(today(),d);return n===0?"النهارده":n===1?"بكرة":n===-1?"امبارح":DAYS[dow(d)]}
function durLabel(m){if(m<60)return m+" دقيقة";const h=Math.floor(m/60),r=m%60,H=h===1?"ساعة":h===2?"ساعتين":h+(h<=10?" ساعات":" ساعة");return r===0?H:r===30?H+" ونص":r===15?H+" وربع":r===45?H+` و45 دقيقة`:H+` و${r} دقيقة`}
function inWords(m){
  if(m<=0)return "دلوقتي";if(m<60)return m===1?"بعد دقيقة":m===2?"بعد دقيقتين":m===15?"بعد ربع ساعة":m===30?"بعد نص ساعة":m<=10?`بعد ${m} دقايق`:`بعد ${m} دقيقة`;
  const h=Math.floor(m/60),r=m%60,H=h===1?"ساعة":h===2?"ساعتين":h<=10?h+" ساعات":h+" ساعة";
  return "بعد "+H+(r===0?"":r===15?" وربع":r===30?" ونص":` و${r} دقيقة`);
}
const plural=(n,one,two,few,many)=>n===0?"مفيش "+(many||one):n===1?one+" واحدة":n===2?two:n<=10?`${n} ${few}`:`${n} ${many||one}`;
const lessonsN=n=>plural(n,"حصة","حصتين","حصص","حصة");
const studentsN=n=>n===1?"طالب واحد":n===2?"طالبين":n<=10?`${n} طلاب`:`${n} طالب`;

/* ---------- قراءة ---------- */
const alive=x=>!x.deletedAt;
const student=id=>S.students.find(s=>s.id===id);
const lesson=id=>S.lessons.find(l=>l.id===id);
const students=()=>S.students.filter(alive);
const lessons=()=>S.lessons.filter(alive);
const events=()=>S.events.filter(alive);
const members=l=>l.studentIds.map(student).filter(s=>s&&alive(s));
const activeOn=(s,d)=>!(s.pausedFrom&&d>=s.pausedFrom);
const firstName=n=>{const p=n.trim().split(/\s+/);return /^(عبد|أبو|ابو)$/.test(p[0])&&p[1]?p[0]+" "+p[1]:p[0]};
const title=l=>l.studentType==="group"?(l.name||"مجموعة"):l.role==="learn"?(l.name||l.teacher||"درس ليا"):(members(l)[0]?members(l)[0].name:l.name||"حصة");
const shortTitle=l=>l.studentType==="group"||l.role==="learn"?title(l):firstName(title(l));
function lessonFaces(l){const m=members(l);return m.length?m.map(s=>s.face):[l.face||Faces.make("sheikh","umber",9)]}
function lessonColor(l){return l.color||(lessonFaces(l)[0]||{}).color||"slate"}
const slotLive=(s,l,d)=>d>=(s.from||l.start)&&(!s.until||d<=s.until);
const paused=(l,d)=>l.role!=="learn"&&members(l).length>0&&members(l).every(s=>!activeOn(s,d));
function build(l,baseDate,baseTime,rec,dur,date,time){
  const o={key:l.id+"|"+baseDate+"|"+baseTime,lesson:l,baseDate,baseTime,date,time,dur,moved:!!(rec&&rec.to),rec:rec||{}};
  const n=now(),a=toMin(time),end=a+dur,dd=diffDays(date,n.date);
  const st=o.rec.status;
  o.start=a;o.end=end;
  o.phase=dd>0||(dd===0&&n.min>=end)?"past":dd===0&&n.min>=a?"live":"future";
  if(st==="completed")o.state="done";
  else if(st&&st.startsWith("cancelled"))o.state="miss";
  else if(o.phase!=="past")o.state=o.phase==="live"?"live":"soon";
  else if(l.role==="learn"||l.attendance==="off"||dd>=AUTO_DAYS)o.state="auto";
  else o.state="pending";
  return o;
}
function lessonOn(l,d){
  if(!alive(l)||paused(l,d))return [];
  const out=[];
  if(l.once){if(l.once===d&&!(l.records[d+"|"+l.schedules[0].time]||{}).to)out.push(build(l,d,l.schedules[0].time,l.records[d+"|"+l.schedules[0].time],l.schedules[0].duration,d,l.schedules[0].time))}
  else{const w=dow(d);for(const s of l.schedules)if(s.day===w&&slotLive(s,l,d)){const r=l.records[d+"|"+s.time];if(!(r&&r.to))out.push(build(l,d,s.time,r,s.duration,d,s.time))}}
  for(const k in l.records){const r=l.records[k];if(r.to&&r.to.date===d){const[bd,bt]=k.split("|");out.push(build(l,bd,bt,r,r.to.dur,d,r.to.time))}}
  return out;
}
const byTime=(a,b)=>a.date===b.date?toMin(a.time)-toMin(b.time):a.date<b.date?-1:1;
const occ=d=>lessons().flatMap(l=>lessonOn(l,d)).sort(byTime);
function occRange(a,b,ls){const out=[];for(let d=a;d<=b;d=addDays(d,1))for(const l of ls||lessons())out.push(...lessonOn(l,d));return out.sort(byTime)}
function find(key){const[id,bd,bt]=key.split("|"),l=lesson(id);if(!l)return null;const r=l.records[bd+"|"+bt],d=r&&r.to?r.to.date:bd;return lessonOn(l,d).find(o=>o.key===key)||null}
const eventsOn=d=>events().filter(e=>e.date===d).sort((a,b)=>toMin(a.time)-toMin(b.time));
const pending=()=>{const t=today();return occRange(addDays(t,-AUTO_DAYS),t).filter(o=>o.state==="pending")};
const lessonsOf=sid=>lessons().filter(l=>l.studentIds.includes(sid));
function nextOf(ls,days=21){const t=today();for(let i=0;i<days;i++){const o=ls.flatMap(l=>lessonOn(l,addDays(t,i))).sort(byTime).find(o=>o.state==="soon"||o.state==="live");if(o)return o}return null}
const COUNTED=new Set(["done","auto"]);
const counts=o=>COUNTED.has(o.state)||o.rec.status==="cancelled_counted";
function pkg(l){
  const b=l.billing;if(!b||b.mode!=="package")return null;
  let used=0,left=b.size,end=null;const t=today();
  for(let d=b.start,i=0;i<400&&left>0;d=addDays(d,1),i++)for(const o of lessonOn(l,d)){
    if(left<=0)break;
    if(o.rec.status==="cancelled_unpaid")continue;
    left--;end=o.date;if(counts(o)||(o.state==="pending"))used++;
    if(i>380)break;
  }
  return {size:b.size,used,left:b.size-used,end,finished:used>=b.size,start:b.start};
}
const packages=()=>lessons().filter(l=>l.billing&&l.billing.mode==="package").map(l=>({lesson:l,...pkg(l)})).sort((a,b)=>a.left/a.size-b.left/b.size||a.left-b.left);
// آخر حاجة اتكتبت في «وقفتوا فين»
function lastNote(l,beforeKey){
  const n=Object.entries(l.records).filter(([k,r])=>r.note&&l.id+"|"+k!==beforeKey).sort((a,b)=>a[0]<b[0]?1:-1)[0];return n?n[1].note:"";
}
// حالة طالب واحد في حصة: حاضر / غايب / بعذر / مفيش
function studentMark(o,sid){
  if(o.state==="miss")return o.rec.status==="cancelled_unpaid"?"off":"x";
  if(!COUNTED.has(o.state))return "";
  return o.lesson.studentType==="group"?((o.rec.roll||{})[sid]||"p"):"p";
}
function clash(day,time,dur,skip,date){
  const a=toMin(time),b=a+dur,t=date||nextDate(day);
  return occ(t).concat(date?[]:[]).filter(o=>o.lesson.id!==skip&&o.state!=="miss"&&toMin(o.time)<b&&toMin(o.time)+o.dur>a)[0]||null;
}
function nextDate(day,from){let d=from||today();while(dow(d)!==day)d=addDays(d,1);return d}
function weekTimes(a){const s=new Set();for(let i=0;i<7;i++)for(const o of occ(addDays(a,i)))s.add(o.time);return [...s].sort()}
function monthStats(ym,ls){
  const a=ym+"-01",b=addDays(addDays(a,32).slice(0,7)+"-01",-1),list=occRange(a,b,ls).filter(o=>o.lesson.role!=="learn");
  const held=list.filter(o=>COUNTED.has(o.state)),miss=list.filter(o=>o.state==="miss");
  return {a,b,list,held,miss,minutes:held.reduce((m,o)=>m+o.dur,0)};
}
function search(q){
  const n=norm(q);if(!n)return {students:[],lessons:[]};
  return {students:students().filter(s=>norm(s.name+" "+s.country+" "+(s.center||"")).includes(n)),lessons:lessons().filter(l=>l.studentType==="group"||l.role==="learn").filter(l=>norm(title(l)).includes(n))};
}
const norm=s=>String(s||"").toLowerCase().replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[\u064b-\u0652]/g,"").trim();

/* ---------- كتابة ---------- */
const subs=[];
// جوه حساب عضو: قراية بس، ومفيش حاجة بتتحفظ
let own=null,viewing=null;
function persist(){if(own)return;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function mutate(label,fn){
  if(own)throw {readonly:true};
  undo.push(JSON.stringify(S));if(undo.length>30)undo.shift();
  const r=fn(S);if(label)S.log.unshift({at:Date.now(),clock:S.clock,text:label});S.log.length=Math.min(S.log.length,80);
  persist();subs.forEach(f=>f());return r;
}
function undoLast(){if(own)return false;const c=S.clock;if(!undo.length)return false;S=JSON.parse(undo.pop());S.clock=c;persist();subs.forEach(f=>f());return true}
const rec=(l,o)=>{const k=o.baseDate+"|"+o.baseTime;return l.records[k]||(l.records[k]={})};
const clean=(l,o)=>{const k=o.baseDate+"|"+o.baseTime,r=l.records[k];if(r&&!Object.keys(r).length)delete l.records[k]};
function setStatus(key,status,extra){
  const o=find(key);if(!o)return;
  mutate(`${title(o.lesson)}: ${status==="completed"?"اتدرست":status?"ماحصلتش":"رجعت من غير تسجيل"}`,()=>{
    const r=rec(o.lesson,o);if(status)r.status=status;else{delete r.status;delete r.roll;delete r.reason}Object.assign(r,extra||{});clean(o.lesson,o)});
}
function setNote(key,note){const o=find(key);if(!o)return;mutate("",()=>{const r=rec(o.lesson,o);if(note.trim())r.note=note.trim();else delete r.note;clean(o.lesson,o)})}
function move(key,date,time,weekly){
  const o=find(key);if(!o)return;const l=o.lesson;
  mutate(`${title(l)}: اتنقلت ${dayLabel(date)} ${fmt(time)}${weekly?" كل أسبوع":""}`,()=>{
    if(l.once){l.once=date;const old=l.schedules[0].time;delete l.records[o.baseDate+"|"+old];l.schedules[0].time=time;l.schedules[0].day=dow(date);return}
    if(weekly){
      const s=l.schedules.find(s=>s.day===dow(o.baseDate)&&s.time===o.baseTime&&slotLive(s,l,o.baseDate));
      if(s){const cut=addDays(o.baseDate,-1);if((s.from||l.start)>cut)l.schedules.splice(l.schedules.indexOf(s),1);else s.until=cut}
      delete l.records[o.baseDate+"|"+o.baseTime];
      l.schedules.push({day:dow(date),time,duration:o.dur,from:date<o.baseDate?date:addDays(o.baseDate,Math.min(0,diffDays(o.baseDate,date)))});
    }else{const r=rec(l,o);if(date===o.baseDate&&time===o.baseTime)delete r.to;else r.to={date,time,dur:o.dur};delete r.status;clean(l,o)}
  });
}
function saveStudent(x){
  return mutate(x.id?`بيانات ${x.name} اتعدلت`:`${x.name} اتضاف`,()=>{
    if(x.id){Object.assign(student(x.id),x);return x.id}
    const s={level:"مبتدئ",country:"مصر",tz:"Africa/Cairo",phone:"",email:"",book:"",notes:"",source:"private",center:"",follow:[],joined:today(),...x,id:makeId("st")};
    if(!s.face)s.face=Faces.suggest(s.name);S.students.push(s);return s.id});
}
// بيقبل طلاب جداد جوه نفس الحفظ عشان «تراجع» ترجّع الاتنين مرة واحدة
function saveLesson(x,newStudents){
  return mutate(x.id?"حصة اتعدلت":"حصة جديدة",()=>{
    for(const s of newStudents||[])if(!student(s.id))S.students.push(s);
    if(x.id){
      const l=lesson(x.id),t=today();
      if(x.schedules&&!l.once){
        const same=(a,b)=>a.day===b.day&&a.time===b.time&&a.duration===b.duration;
        const cur=l.schedules.filter(s=>!s.until||s.until>=t),keep=l.schedules.filter(s=>s.until&&s.until<t);
        for(const s of cur){const y=x.schedules.find(n=>same(n,s));if(y)keep.push(s);else if((s.from||l.start)<t)keep.push({...s,until:addDays(t,-1)})}
        for(const n of x.schedules)if(!cur.some(s=>same(s,n)))keep.push({...n,from:t});
        x={...x,schedules:keep};
      }
      Object.assign(l,x);return l.id;
    }
    const l={name:"",studentType:"individual",lessonSource:"private",centerName:"",role:"teach",subject:"",place:"Zoom",link:"",attendance:"on",billing:null,reminders:[15],notes:"",start:today(),records:{},...x,id:makeId("ls")};
    S.lessons.push(l);return l.id});
}
const liveSlots=l=>l.schedules.filter(s=>!s.until||s.until>=today());
function lastLessonOf(ids){const ls=lessons().filter(l=>l.role!=="learn"&&ids.every(i=>l.studentIds.includes(i)));return ls.find(l=>l.studentIds.length===ids.length)||ls[0]||null}
function trash(kind,id){
  const list=S[kind],x=list.find(i=>i.id===id);if(!x)return;
  const nm=kind==="lessons"?title(x):x.name||x.title;
  mutate(`${nm}: اتنقل لسلة المحذوفات`,()=>{x.deletedAt=today();if(kind==="students")for(const l of S.lessons)if(alive(l)&&l.studentIds.includes(id)&&members(l).length===0)l.deletedAt=today()});
}
function restore(kind,id){const x=S[kind].find(i=>i.id===id);mutate("رجع من السلة",()=>{delete x.deletedAt;if(kind==="students")for(const l of S.lessons)if(l.deletedAt&&l.studentIds.includes(id))delete l.deletedAt;if(kind==="lessons")for(const i of x.studentIds){const s=student(i);if(s)delete s.deletedAt}})}
function purge(kind,id){mutate("اتمسح نهائيًا",()=>{S[kind]=S[kind].filter(i=>i.id!==id)})}
const trashed=()=>["lessons","students","events"].flatMap(k=>S[k].filter(x=>x.deletedAt).map(x=>({kind:k,x})));
function setClock(m){S.clock=Math.max(0,Math.min(1439,m));persist();subs.forEach(f=>f())}

/* ---------- البيانات التجريبية ---------- */
function seed(){
  const t=zoneParts(new Date(),"Africa/Cairo").date,w=dow(t),D=o=>(w+o)%7,past=n=>addDays(t,-n);
  S={v:1,seeded:t,clock:CLOCK0,settings:{name:"عبد الملك",tz:"Africa/Cairo",theme:"slate",mode:"auto",sounds:true,alerts:true,leads:[60,15],tone:"marimba",zones:["Asia/Riyadh","Europe/Istanbul","Europe/Berlin","America/New_York"]},students:[],lessons:[],events:[],notes:[{id:"n1",date:t,text:"أجهّز ورقة عمل المستوى الأول",done:false}],log:[],members:[]};
  const F=(kind,color,skin,hair,cloth,clothDark,acc,accDark)=>({kind,color,skin,hair,cloth,clothDark,acc,accDark});
  const st=(id,name,country,tz,level,face,x)=>S.students.push({id,name,country,tz,level,face,phone:"",email:"",book:"العربية بين يديك 1",notes:"",source:"private",center:"",joined:past(120),follow:[],...x});
  st("ahmed","أحمد محمود","السعودية","Asia/Riyadh","متوسط",F("short","slate","b","k","#f4efe6","#d9d1c2"),{acct:{user:"ahmed.m",pass:"tagroba-1001"},phone:"+966555010101",book:"العربية بين يديك 2",notes:"بيحب الأمثلة من الكورة."});
  st("yusuf","يوسف كايا","تركيا","Europe/Istanbul","مبتدئ",F("wavy","petrol","a","n","#e7c984","#c9a55a"),{phone:"+905555010102"});
  st("omar","عمر الشامي","بريطانيا","Europe/London","متقدم",F("beard","indigo","a","n","#d9b98a","#bd9a68"),{acct:{user:"omar.sh",pass:"tagroba-1003"},phone:"+447555010103",book:"النحو الواضح"});
  st("maryam","مريم علي","مصر","Africa/Cairo","متوسط",F("hijab","brick","b","k","#23303f","#17212d","#f1ebe0","#d3cabb"),{phone:"+201005550104"});
  st("fatima","فاطمة الزهراء","ألمانيا","Europe/Berlin","متوسط",F("hijab","pine","a","k","#23303f","#17212d","#e7c984","#c9a55a"),{phone:"+495555010105"});
  st("sara","سارة يلماز","تركيا","Europe/Istanbul","مبتدئ",F("long","ochre","a","r","#23303f","#17212d"),{phone:"+905555010106"});
  st("john","جون ميلر","أمريكا","America/New_York","مبتدئ",F("glasses","steel","a","r","#f4efe6","#d9d1c2"),{phone:"+12125550107"});
  st("emma","إيما فيشر","ألمانيا","Europe/Berlin","مبتدئ",F("girl","petrol","a","y","#d59b7f","#b77b5f","#f4efe6","#d9d1c2"));
  st("leo","ليو فيشر","ألمانيا","Europe/Berlin","مبتدئ",F("boy","brick","a","y","#23303f","#17212d"));
  st("hassan","حسن ديالو","فرنسا","Europe/Paris","مبتدئ",F("cap","ochre","d","k","#f4efe6","#d9d1c2","#e8dccb","#cbbca6"));
  const c={source:"center",center:"مركز الضاد"};
  st("abdullah","عبد الله القحطاني","السعودية","Asia/Riyadh","متقدم",F("ghutra","umber","b","k","#f4efe6","#d9d1c2"),{phone:"+966555010108"});
  st("zainab","زينب حداد","فرنسا","Europe/Paris","متوسط",F("hijab2","indigo","c","k","#23303f","#17212d","#b9cbd8","#93a9b9"),c);
  st("bilal","بلال شاهين","فرنسا","Europe/Paris","متوسط",F("short","pine","c","k","#c9d3dc","#a9b6c2"),c);
  st("karim","كريم منصور","فرنسا","Europe/Paris","متوسط",F("glasses","slate","c","k","#d9b98a","#bd9a68"),c);
  const ls=(id,ids,slots,x)=>S.lessons.push({id,studentIds:ids,name:"",studentType:ids.length>1?"group":"individual",lessonSource:"private",centerName:"",role:"teach",subject:"محادثة",place:"Zoom",link:"https://zoom.us/j/5550100",attendance:"on",billing:null,reminders:[15],notes:"",start:past(56),records:{},schedules:slots.map(([o,time,duration=60])=>({day:D(o),time,duration})),...x});
  ls("l-maryam",["maryam"],[[0,"13:00"],[3,"13:00"]],{place:"حضوري",link:"",subject:"قراءة"});
  ls("l-ahmed",["ahmed"],[[0,"15:30"],[2,"15:30"]],{billing:{mode:"monthly"},subject:"قواعد"});
  ls("l-yusuf",["yusuf"],[[0,"17:15",45],[4,"17:15",45]],{});
  ls("l-g1",["emma","leo","john","hassan"],[[0,"18:30"],[2,"18:30"],[5,"18:30"]],{name:"المستوى الأول",color:"steel"});
  ls("l-omar",["omar"],[[0,"20:00"],[3,"20:00"]],{subject:"نحو"});
  ls("l-fatima",["fatima"],[[1,"10:00"],[4,"10:00"]],{subject:"قراءة"});
  ls("l-sara",["sara"],[[1,"15:30"],[5,"15:30"]],{});
  ls("l-dad",["zainab","bilal","karim"],[[1,"18:30",90],[3,"18:30",90]],{name:"مجموعة الضاد",lessonSource:"center",centerName:"مركز الضاد",place:"Meet",link:"https://meet.google.com/abc-defg-hij",color:"indigo"});
  ls("l-abd",["abdullah"],[[2,"20:00"],[6,"20:00"]],{subject:"بلاغة"});
  ls("l-john",["john"],[[4,"20:00"]],{});
  ls("l-me",[],[[1,"08:00"],[4,"08:00"]],{role:"learn",name:"تلاوة",teacher:"الشيخ محمود",subject:"تجويد",studentType:"individual",link:"",face:F("sheikh","umber","a","g","#f4efe6","#d9d1c2","#f4efe6","#d3cabb"),color:"umber"});
  const NOTES=["خلصنا الوحدة السابعة، والواجب صفحة 42.","وقفنا عند المبتدأ والخبر.","راجعنا الأعداد من 11 لـ 20.","حوار «في المطار»، فاضل نص الحوار التاني.","قرينا الصفحة الأولى وصلّحنا مخارج الحاء."];
  for(const l of S.lessons){if(l.role==="learn")continue;let i=0;
    for(let d=past(56);d<t;d=addDays(d,1))for(const s of l.schedules)if(s.day===dow(d)){
      const h=Faces.hash(l.id+d),r={status:"completed"};i++;
      if(h%11===3){r.status=h%2?"cancelled_unpaid":"cancelled_counted";r.reason=h%3?"الطالب اعتذر":"أنا اعتذرت"}
      else if(l.studentType==="group"){r.roll={};for(const m of l.studentIds){const k=Faces.hash(m+d)%9;if(k===2)r.roll[m]="a";if(k===5)r.roll[m]="e"}}
      if(r.status==="completed"&&d>=past(9))r.note=NOTES[h%NOTES.length];
      l.records[d+"|"+s.time]=r;
    }}
  lesson("l-maryam").records[t+"|13:00"]={status:"completed"};
  // باقات: واحدة خلصت، وواحدة قربت، وواحدة في النص
  const pk=(id,size,used)=>{const l=lesson(id);let c=0,start=t;for(let d=addDays(t,-1);d>=l.start&&c<used;d=addDays(d,-1))for(const o of lessonOn(l,d))if(o.rec.status!=="cancelled_unpaid"){c++;start=d}l.billing={mode:"package",size,start}};
  pk("l-sara",8,8);pk("l-fatima",8,6);pk("l-omar",12,5);pk("l-g1",12,9);
  S.events.push({id:"e1",title:"دكتور الأسنان",date:addDays(t,1),time:"12:30",dur:60,place:"مدينة نصر",link:"",notes:"",remind:60},{id:"e2",title:"اجتماع مركز الضاد",date:addDays(t,3),time:"16:00",dur:45,place:"Meet",link:"https://meet.google.com/abc-defg-hij",notes:"",remind:15});
  student("fatima").follow.push({id:"f1",text:"أسألها عن ميعاد امتحان المستوى",done:false,date:t});
  student("sara").follow.push({id:"f2",text:"أكلمها على تجديد الباقة",done:false,date:t});
  S.members=[{id:"m1",name:"منى سالم",email:"mona@example.com",last:"من ساعتين",device:"iPhone",lessons:18,students:9,newLook:false},{id:"m2",name:"طارق حسني",email:"tarek@example.com",last:"امبارح",device:"Android",lessons:31,students:14,newLook:false},{id:"m3",name:"هالة فؤاد",email:"hala@example.com",last:"من 5 أيام",device:"Windows",lessons:7,students:4,newLook:false},{id:"m4",name:"سامي درويش",email:"samy@example.com",last:"من 3 أسابيع",device:"Android",lessons:0,students:0,newLook:false}];
  S.log=[{at:0,clock:13*60+58,text:"مريم علي: اتدرست"}];
}
const NM=[["نور عادل","hijab"],["سيف كمال","short"],["ليلى يلدز","long"],["آدم كونراد","boy"],["هاجر صالح","hijab2"],["طه الأنصاري","beard"],["مايا لوران","girl"],["ياسين بركات","wavy"],["دينا فوزي","long"],["إلياس دوران","glasses"],["رحمة ناصر","hijab"],["مازن شريف","cap"],["كلارا بيكر","girl"],["أنس الدوسري","ghutra"]];
function enter(m){
  if(own)return;own=S;viewing=m;const t=today();
  S={...S,settings:{...S.settings,name:m.name,photo:"",tz:"Africa/Cairo"},students:[],lessons:[],events:[],notes:[],log:[],members:[]};
  const C=Object.keys(Faces.COLORS),h0=Faces.hash(m.id),T=["10:00","12:00","15:00","16:30","18:00","19:15","20:30"],Z=[["مصر","Africa/Cairo"],["تركيا","Europe/Istanbul"],["السعودية","Asia/Riyadh"],["ألمانيا","Europe/Berlin"]];
  for(let i=0;i<m.students;i++){const[n,k]=NM[(i+h0)%NM.length],z=Z[(i+h0)%4];S.students.push({id:"v"+i,name:n,country:z[0],tz:z[1],level:["مبتدئ","متوسط","متقدم"][i%3],face:Faces.make(k,C[(i*3+h0)%C.length],i*7+h0),phone:"",email:"",book:"",notes:"",source:"private",center:"",joined:addDays(t,-90),follow:[]})}
  const per=m.students?Math.max(1,Math.round(m.lessons/m.students)):0;
  S.students.forEach((s,i)=>{const sl=[];for(let j=0;j<per;j++)sl.push({day:(i+j*3+h0)%7,time:T[(i+Math.floor(i/7)*3)%T.length],duration:60});const l={id:"vl"+i,studentIds:[s.id],name:"",studentType:"individual",lessonSource:"private",centerName:"",role:"teach",subject:"",place:"Zoom",link:"",attendance:"on",billing:i%4===1?{mode:"package",size:8,start:addDays(t,-18)}:null,reminders:[15],notes:"",start:addDays(t,-56),records:{},schedules:sl};
    for(let d=addDays(t,-56);d<t;d=addDays(d,1))for(const x of sl)if(x.day===dow(d))l.records[d+"|"+x.time]=Faces.hash(l.id+d)%9===4?{status:"cancelled_unpaid",reason:"الطالب اعتذر"}:{status:"completed"};S.lessons.push(l)});
}
function leave(){if(own){own.clock=S.clock;S=own;own=viewing=null}}
function load(){
  try{const x=JSON.parse(localStorage.getItem(KEY)||"null");if(x&&x.v===1){S=x;const t=today();if(S.day!==t){S.day=t;S.clock=CLOCK0;}
    // عينة قديمة: أيامها عدّت، فبنبدأ عينة جديدة على تاريخ النهارده
    if(diffDays(S.seeded,t)>=1&&!S.log.some(l=>l.at))seed()}}catch(e){S=null}
  if(!S||!S.lessons)seed();S.notes=S.notes||[];S.day=today();persist();
}
function reset(){leave();const keep=S&&S.settings;seed();if(keep)S.settings={...S.settings,theme:keep.theme,mode:keep.mode,sounds:keep.sounds,h24:keep.h24,hideMiss:keep.hideMiss,hideEv:keep.hideEv,tz:keep.tz};undo.length=0;persist();subs.forEach(f=>f())}
function clear(){leave();const s=S.settings;seed();S.settings=s;S.students=[];S.lessons=[];S.events=[];S.notes=[];S.log=[];persist();subs.forEach(f=>f())}

const roll=()=>{const t=today();return S.notes.filter(n=>!n.done&&n.date<t)};
window.D={get s(){return S},get viewing(){return viewing},enter,leave,ap,lateNotes:roll,DAYS,DAYS_S,MONTHS,AUTO_DAYS,on:f=>subs.push(f),load,reset,clear,mutate,undoLast,persist,setClock,
  toMin,toTime,addDays,dow,diffDays,weekStart,makeId,zoneParts,offset,instant,today,now,nowAt,fmt,range,dayNum,dateLabel,dayLabel,durLabel,inWords,plural,lessonsN,studentsN,norm,
  student,lesson,students,lessons,events,members,firstName,title,shortTitle,lessonFaces,lessonColor,occ,occRange,lessonOn,find,eventsOn,pending,lessonsOf,nextOf,pkg,packages,lastNote,studentMark,clash,nextDate,weekTimes,monthStats,search,liveSlots,lastLessonOf,activeOn,counts,
  setStatus,setNote,move,saveStudent,saveLesson,trash,restore,purge,trashed};
})();
