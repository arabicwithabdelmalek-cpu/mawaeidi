// شاشات الحضور الجديدة: قائمة المجموعات، كشف شهر المجموعة، كشف أي حصة، وتصدير التقرير.
// نفس جداول ونموذج «الحضور والغياب» القديم (mawaeidi_attendance_groups / mawaeidi_attendance_sessions).
(function(){
  const A=window.V2A=window.V2A||{},U=window.V2U;
  const {pad,toMin,h12,fmtDay,countAr}=U;
  const MONTHS=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
  const K2S={p:"present",a:"absent",e:"excused"},S2K={present:"p",absent:"a",excused:"e"};
  const ymAdd=(ym,n)=>{const d=new Date(Date.UTC(Number(ym.slice(0,4)),Number(ym.slice(5,7))-1+n,1));return d.getUTCFullYear()+"-"+pad(d.getUTCMonth()+1)};
  const ymDiff=(a,b)=>(Number(b.slice(0,4))-Number(a.slice(0,4)))*12+Number(b.slice(5,7))-Number(a.slice(5,7));
  const bounds=ym=>({start:ym+"-01",end:ym+"-"+pad(new Date(Date.UTC(Number(ym.slice(0,4)),Number(ym.slice(5,7)),0)).getUTCDate())});
  const monthName=ym=>MONTHS[Number(ym.slice(5,7))-1];
  const ymLabel=ym=>monthName(ym)+" "+ym.slice(0,4);
  const dateText=d=>Number(d.slice(8,10))+" "+MONTHS[Number(d.slice(5,7))-1];
  const weekday=d=>fmtDay(d,{weekday:"long"});
  // أسماء الطلاب في المجموعات القديمة ممكن تبدأ بشرطة أو نقطة من القائمة، نشيلها في العرض بس
  const nm=x=>String(x||"").replace(/^[\s\-–—•*·.]+/,"").trim()||String(x||"").trim();
  const title=name=>{name=String(name||"").trim();return !name?"مجموعة":/^(?:ال)?مجموع/.test(name)?name:/["«»“”]/.test(name)?"مجموعة "+name:"مجموعة «"+name+"»"};
  const studentsAr=n=>n===0?"مفيش طلاب":n===1?"طالب واحد":n===2?"طالبين":n<=10?n+" طلاب":n+" طالبًا";
  const timesAr=n=>n===1?"مرة واحدة":n===2?"مرتين":n<=10?n+" مرات":n+" مرة";
  const sheetsAr=n=>n===1?"كشف واحد محفوظ":n===2?"كشفين محفوظين":n<=10?n+" كشوف محفوظة":n+" كشف محفوظ";
  // العدد بالعربي: 3 لـ10 «حصص»، و11 وفوق «حصة»
  const hw=n=>n>=3&&n<=10?"حصص":"حصة";
  const waitAr=n=>n===1?"حصة مستنية تسجيل":n===2?"حصتين مستنيين تسجيل":n+" "+hw(n)+" مستنية تسجيل";
  const pctText=r=>r==null?"—":r+"%";
  const prevent=e=>{try{e&&e.preventDefault&&e.preventDefault()}catch{}};
  const ON_SEG="background: var(--card); color: var(--brand); box-shadow: 0 1px 3px rgba(0,0,0,.12)",OFF_SEG="background: transparent; color: var(--muted)";
  const CHIP=on=>on?"background: var(--ink); color: var(--on-ink); border: 1px solid var(--ink)":"background: var(--card); color: var(--text); border: 1px solid var(--line)";
  // جدول الحصة الأسبوعي: «السبت والثلاثاء 6:00 م»
  function scheduleText(lesson){
    const list=(lesson?.schedules||[]).slice();
    if(lesson?.singleSession)return weekday(lesson.singleSession.date)+" "+h12(toMin(lesson.singleSession.time));
    if(!list.length)return "";
    const byTime=new Map();
    list.forEach(s=>{if(!byTime.has(s.time))byTime.set(s.time,[]);byTime.get(s.time).push(s.day)});
    return [...byTime.entries()].map(([t,ds])=>ds.join(" و")+" "+h12(toMin(t))).join("، ");
  }
  // حالة كل حصة في الكشف
  function sessionKind(H,model,s){
    if(s.cancelled)return s.status==="cancelled_counted"?"late":"cancel";
    const today=H.today(),now=H.nowTime();
    if(s.date>today||(s.date===today&&s.time>now))return "next";
    const counts=model.sessionCounts(s);
    if(s.held||s.students.length&&!counts.unrecorded)return "done";
    return s.auto?"auto":model.markedCount(counts)?"part":"wait";
  }
  const PILL={
    wait:["مستنية تسجيل","background: var(--learn-bg); color: var(--learn)","سجّل","background: var(--ink); color: var(--on-ink)"],
    part:["تسجيل ناقص","background: var(--learn-bg); color: var(--learn)","كمّل","background: var(--ink); color: var(--on-ink)"],
    auto:["اتحسبت لوحدها","background: var(--paper); color: var(--muted); border: 1px solid var(--line)","سجّل","border: 1px solid var(--line); color: var(--brand)"],
    done:["اكتمل التسجيل","background: var(--soft); color: var(--brand)","فتح الكشف","border: 1px solid var(--line); color: var(--brand)"],
    late:["اتلغت واتحسبت","background: var(--bad-bg); color: var(--bad)","حالة الحصة","border: 1px solid var(--line); color: var(--brand)"],
    cancel:["اتلغت","background: var(--bad-bg); color: var(--bad)","حالة الحصة","border: 1px solid var(--line); color: var(--brand)"],
    next:["قادمة","background: var(--paper); color: var(--muted); border: 1px solid var(--line)","التفاصيل","border: 1px solid var(--line); color: var(--brand)"]
  };
  const SHORT={wait:["مستنية","background: var(--learn-bg); color: var(--learn)"],part:["ناقص","background: var(--learn-bg); color: var(--learn)"],
    auto:["لوحدها","background: var(--paper); color: var(--muted)"],done:["كامل","background: var(--soft); color: var(--brand)"],late:["ملغية","background: var(--bad-bg); color: var(--bad)"],
    cancel:["ملغية","background: var(--bad-bg); color: var(--bad)"],next:["قادمة","background: var(--paper); color: var(--muted)"]};
  // ===== الكشف على بعضه: الباقة الحالية فوق، والباقات القديمة تحتها، واللي من غير باقة ورا بعض والشهر عنوان صغير =====
  const packsOf=(H,L)=>L&&H.packs?H.packs(L):[],keyAt=s=>s.date+"|"+s.time;
  // الحصة دي في أنهي باقة، ورقمها فيها. -1 = من غير باقة، after = بعد ما الباقة الحالية خلصت
  function packAt(packs,s){
    for(let i=0;i<packs.length;i++){const k=packs[i].keys.indexOf(keyAt(s));if(k>=0)return {i,text:"الحصة "+(k+1)+" من "+packs[i].size}}
    // اللي اتلغت وما اتحسبتش بتبان مكانها جوه الباقة من غير رقم
    const i=packs.findIndex(p=>s.date>=p.start&&(!p.end||s.date<=p.end)),last=packs[packs.length-1];
    return {i,text:"",after:i<0&&!!last?.current&&!!last.end&&s.date>last.end};
  }
  const leftAr=n=>"فاضل "+(n===1?"حصة واحدة":n===2?"حصتين":n+" "+hw(n));
  function packHead(p,name){
    const day=k=>weekday(k)+" "+dateText(k);
    if(!p.current)return {title:"باقة "+countAr(p.size)+name,sub:"من "+dateText(p.start)+" ل"+dateText(p.end)+(p.used<p.size?" · اتحسب منها "+p.used:"")};
    return {title:(p.finished?"الباقة خلصت":"الباقة الحالية")+name,sub:"اتحسب "+p.used+" من "+p.size+(p.waiting?" · "+waitAr(p.waiting):"")+
      (p.finished?" · الجديدة بتبدأ لوحدها مع أول حصة بعدها":" · "+leftAr(p.left)+(p.end?" · آخر حصة "+day(p.end):""))};
  }
  const PAGE=40;
  // rows من الأحدث للأقدم: {s:{date,time}, lesson, cancelled, count, view(place)}. keep = الفلتر، shown = عدد الحصص الظاهرة
  function sheetParts(H,lessons,rows,{keep=null,shown=PAGE}={}){
    const packs=new Map(lessons.map(L=>[L.id,packsOf(H,L)])),by=new Map(),many=lessons.length>1;
    const part=(key,make)=>{if(!by.has(key))by.set(key,Object.assign({rows:[],count:0,top:"",small:false,hasBar:false,barW:"0%",barBg:"var(--ink)",sub:""},make()));return by.get(key)};
    const name=L=>many?" · "+(String(L.subject||"").trim()||scheduleText(L)):"";
    lessons.forEach(L=>packs.get(L.id).forEach((p,i)=>{if(p.current)part(L.id+i,()=>Object.assign({first:true,hasBar:true,barW:Math.round(Math.min(p.used,p.size)*100/p.size)+"%",barBg:p.finished?"var(--bad)":p.left<=2?"var(--gold)":"var(--brand)"},packHead(p,name(L))))}));
    let loose=0;const nums=new Map();
    const spots=rows.map(r=>packAt(packs.get(r.lesson?.id)||[],r.s));
    for(let k=rows.length-1;k>=0;k--)if(spots[k].i<0&&rows[k].count)nums.set(k,++loose);
    rows.forEach((r,k)=>{
      const at=spots[k],L=r.lesson,p=at.i>=0?packs.get(L.id)[at.i]:null,ym=r.s.date.slice(0,7);
      const box=p?part(L.id+at.i,()=>packHead(p,name(L))):at.after?part(L.id+"after",()=>({first:true,title:"بعد الباقة"+name(L),sub:"هتدخل في الباقة الجديدة"})):part("m"+ym,()=>({title:ymLabel(ym),small:true}));
      if(r.s.date>box.top)box.top=r.s.date;if(r.count)box.count++;
      if(!keep||keep(r))box.rows.push({ym,make:()=>r.view(at.text||(nums.has(k)?"الحصة "+nums.get(k):""))});
    });
    let room=shown,hidden=0;
    const list=[...by.values()].sort((a,b)=>(b.first||0)-(a.first||0)||b.top.localeCompare(a.top)).flatMap(x=>{
      const rows=x.rows.slice(0,Math.max(0,room));hidden+=x.rows.length-rows.length;room-=rows.length;
      if(!rows.length&&(!x.hasBar||keep))return [];
      if(x.small)return [Object.assign(x,{rows:rows.map(r=>r.make()),sub:countAr(x.count),hasSub:x.count>0,cls:"sh-month"})];
      // الباقة ممكن تعدّي على أكتر من شهر، فاسم كل شهر بيبان جواها
      return [Object.assign(x,{rows:[],hasSub:true,cls:"sh-pack"})].concat([...new Set(rows.map(r=>r.ym))].map(ym=>
        ({title:ymLabel(ym),small:true,sub:"",hasSub:false,hasBar:false,barW:"0%",barBg:"",cls:"sh-month",rows:rows.filter(r=>r.ym===ym).map(r=>r.make())})));
    });
    return {list,hidden};
  }
  // شغال من غير باقة: المتسجل بيتحسب أول ما تعمله باقة
  function packOffer(H,lessons,count){
    const L=lessons.find(L=>!L.billing||L.billing.mode==="none");
    return !L||lessons.some(L=>packsOf(H,L).some(p=>p.current))?{hasOffer:false,offerText:"",offer:()=>{}}:
      {hasOffer:true,offerText:count?"من غير باقة. لو عملت باقة، المتسجل هيتحسب منها.":"لسه من غير باقة.",offer:e=>{prevent(e);H.go("lesson-form",{l:L.id,billing:"package",focus:"bill"})}};
  }
  const moreOlder=(c,hidden)=>({hasOlder:hidden>0,olderText:"عرض الأقدم ("+hidden+")",older:()=>c.setState({shown:((c.state||{}).shown||PAGE)+PAGE})});
  function openStatus(H,s){
    const o=s.schedule;if(!o)return false;
    H.go("status",{l:o.lesson.id,d:o.date,t:o.time,kind:o.kind||"base",recordId:o.recordId||""});return true;
  }
  // تحميل مرة واحدة لكل مفتاح، والرد المتأخر ما يكسبش. بعد أي إجابة بيتحمّل تاني،
  // والأرقام القديمة بتفضل ظاهرة لحد ما الجديدة توصل (ولو ما وصلتش)
  function loaded(c,H,name,key,load,empty,failed){
    const d=c.state&&c.state[name],have=!!d&&d.key===key&&!d.bad,want=key+"|"+(H.rollStamp?H.rollStamp():0),slot="__"+name;
    if(c[slot]!==want){
      // كذا إجابة ورا بعض: تحميلة واحدة في الآخر
      const wait=have&&c[slot]?new Promise(done=>setTimeout(done,500)):Promise.resolve(),req=c[slot+"Req"]={},mine=()=>c[slot+"Req"]===req;
      c[slot]=want;
      wait.then(()=>mine()?load():null).then(res=>{if(mine())c.setState({[name]:Object.assign({key},res)})},
        ()=>{if(mine()&&!have)c.setState({[name]:Object.assign({key,bad:true},failed)})});
    }
    return d&&d.key===key?d:Object.assign({key},empty);
  }
  const again=(c,name)=>{c["__"+name]=null};
  const groupData=(c,H,lessonId,start,end)=>loaded(c,H,"v2gd",lessonId+"|"+start+"|"+end,
    async()=>{const res=await H.attendanceGroup(lessonId,start,end);if(res.state==="error")throw new Error("attendance");return res},{state:"loading"},{state:"error"});
  const groupsData=(c,H,ym)=>loaded(c,H,"v2gg",ym,async()=>({rows:await H.attendanceGroups(),failed:false}),{rows:null,failed:false},{rows:[],failed:true});
  const sortGroups=list=>list.slice().sort((a,b)=>title(a.name).localeCompare(title(b.name),"ar"));

  // ===== الطلاب الفردي: كل طالب بحصصه، وحالتها من نفس تسجيل الحصة (مفيش كشف مجموعة) =====
  const SOLO="solo";
  // off: الطلاب اللي تسجيل الحضور متوقف عندهم
  function soloPeople(H,off=false){
    const map=new Map();
    (typeof H.lessons==="function"?H.lessons()||[]:[]).filter(L=>L&&L.type==="teach"&&L.studentType!=="group"&&(L.attendance==="off")===off).forEach(L=>{
      const name=String(L.name||"").trim()||"طالب",id="s:"+((L.studentIds||[])[0]||L.student_id||L.studentId||name);
      if(map.has(id))map.get(id).lessons.push(L);else map.set(id,{id,name,lessons:[L]});
    });
    return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,"ar"));
  }
  // ملف الطالب ووشه: نفس الصورة واللون اللي في صفحة الطلاب
  function soloFaces(H){
    const find=U.studentResolver?U.studentResolver(H.students?.()||[]):()=>null;
    const file=L=>find({name:L.name,student_id:(L.studentIds||[])[0]||L.student_id})||null;
    return {file,face:L=>{const s=file(L);return U.face(s&&s.first_name||L.name,s?s.id:L.id,s&&s.photo_url)}};
  }
  // حالة الحصة: اتدرست (أو مجاني، أو لوحدها)، غياب، بعذر، اتلغت، مستنية تسجيل، أو لسه جاية
  function soloKind(H,o){
    const raw=H.rawStatus(o),mark=U.attendance(H,o);
    if(raw==="default")return H.autoDone?.(o)?"auto":H.ended(o)?"wait":"next";
    if(raw==="rescheduled")return "";
    if(raw==="completed")return "present";
    if(raw==="free")return "free";
    // «غاب» و«غاب بعذر» زي ما اتقالت، اتحسبت من الباقة أو لأ. والباقي إلغاء
    return U.calledOff(mark)?"cancel":mark||(o.record?.attendanceKind==="excused"?"excused":"absent");
  }
  // حصص كل الفردي في شهر، بتتحسب مرة واحدة للكل: رقم الحصة في الجدول ← حصصها
  const soloMemo=new WeakMap();
  function soloMonth(H,ym){
    const all=H.lessons()||[],today=H.today(),at=today+"|"+Math.floor(Date.now()/60000);
    let memo=soloMemo.get(all);
    if(!memo||memo.at!==at){memo={at,months:new Map()};soloMemo.set(all,memo)}
    if(memo.months.has(ym))return memo.months.get(ym);
    const by=new Map(),{start,end}=bounds(ym);
    for(let d=start;d<=end;d=H.addDays(d,1))U.attendanceHistory(H,d).forEach(o=>{
      if(o.lesson.type!=="teach"||o.lesson.studentType==="group")return;
      const kind=soloKind(H,o);if(!kind)return;
      if(!by.has(o.lesson.id))by.set(o.lesson.id,[]);
      by.get(o.lesson.id).push({o,date:d,time:o.time,kind});
    });
    memo.months.set(ym,by);return by;
  }
  const soloSessions=(H,person,ym)=>{const by=soloMonth(H,ym);return person.lessons.flatMap(L=>by.get(L.id)||[]).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))};
  // أول يوم في كشف الطالب: بداية الحصة، ولو مش معروفة يبقى أول حصة متسجلة أو أول باقة، وإلا أول الشهر اللي فات
  function soloBegin(H,person){
    const today=H.today(),limit=H.addDays(today,-1096),first=person.lessons.map(L=>{
      const from=H.lessonStart?.(L);if(from)return from;
      return [...(L.sessionRecords||[]).map(r=>r.date),L.billing?.start,...(L.billing?.history||[]).map(h=>h.start)].filter(Boolean).sort()[0]||ymAdd(today.slice(0,7),-1)+"-01";
    }).sort()[0]||today;
    return first<limit?limit:first;
  }
  // كل حصصه من الأول، ومعاها أقرب حصة جاية
  function soloAll(H,person,ahead=false){
    const begin=soloBegin(H,person),thisYm=H.today().slice(0,7),out=[];
    for(let ym=begin.slice(0,7);ym<=thisYm;ym=ymAdd(ym,1))out.push(...soloSessions(H,person,ym));
    if(ahead)for(let i=1,ym=ymAdd(thisYm,1);i<3&&!out.some(x=>x.kind==="next");i++,ym=ymAdd(ym,1))out.push(...soloSessions(H,person,ym));
    return out.filter(x=>x.date>=begin);
  }
  // اللي اتسجل مقدمًا لحصة لسه ما جاتش (اعتذر عن الأسبوع الجاي) بيبان في الكشف، وبيتعد لما يومها ييجي
  function soloCount(H,list){
    const n={held:0,absent:0,excused:0,cancel:0,wait:0,next:0},today=H.today();
    list.forEach(x=>{if(x.kind==="next")n.next++;else if(x.date<=today)n[x.kind==="present"||x.kind==="free"||x.kind==="auto"?"held":x.kind]++});
    n.due=n.held+n.absent+n.excused;n.any=n.due+n.cancel+n.wait;return n;
  }
  const soloWhere=x=>({l:x.o.lesson.id,d:x.date,t:x.time,kind:x.o.kind||"base",recordId:x.o.recordId||""});
  const openSheet=(H,person)=>e=>{prevent(e);H.go("att-group",{l:SOLO,who:person.id})};
  const packLine=(H,lessons)=>{const p=lessons.flatMap(L=>packsOf(H,L)).filter(p=>p.current).sort((a,b)=>a.left-b.left)[0];return p?p.finished?"الباقة خلصت":"الباقة "+p.used+" من "+p.size:""};
  // قسم «الفردي» في صفحة الحضور
  function soloSection(c,H){
    const st=c.state||{},people=soloPeople(H),faces=soloFaces(H),counts=new Map(people.map(p=>[p.id,soloCount(H,soloAll(H,p))]));
    const begun=[...counts.values()].some(n=>n.any);
    const paused=p=>p.lessons.every(L=>H.lessonPaused?.(L));
    const rows=people.map(p=>{
      const n=counts.get(p.id);
      if(!n.any&&paused(p))return null;
      return {name:p.name,face:faces.face(p.lessons[0]),meta:[p.lessons.map(scheduleText).filter(Boolean).join("، "),paused(p)?"واقفة مؤقتًا":""].filter(Boolean).join(" · "),
        hasDue:n.due>0,due:n.held+" من "+n.due,barW:n.due?Math.round(n.held*100/n.due)+"%":"0%",
        line:[packLine(H,p.lessons),n.any?"":"لسه مفيش حصص",n.absent?"غياب "+n.absent:"",n.excused?"بعذر "+n.excused:"",n.cancel?"اتلغت "+n.cancel:""].filter(Boolean).join(" · "),
        hasWait:n.wait>0,wait:n.wait?waitAr(n.wait):"",aria:"كشف حضور "+p.name,open:openSheet(H,p)};
    }).filter(Boolean).map(x=>Object.assign(x,{small:x.line||(x.hasWait?"":x.meta),hasSmall:!!(x.line||!x.hasWait)}));
    // الموقوفين، واللي تسجيل الحضور متوقف عندهم: سطر واحد بيتفتح، عشان محدش يبقى مختفي من الصفحة
    const busy=st.soloFix||"",fix=(key,run)=>async e=>{prevent(e);if((c.state||{}).soloFix)return;c.setState({soloFix:key,soloFixErr:""});
      let ok=false;try{ok=await run()}catch(error){console.error("[v2] solo",error)}c.setState({soloFix:"",soloFixErr:ok?"":"ما اتحفظش. راجع الاتصال وتعارض المواعيد، وجرّب تاني."})};
    const folds=[["off","من غير تسجيل حضور",soloPeople(H,true),"شغّل التسجيل",p=>async()=>{
        if(p.lessons.length===1&&U.attTurnOn(H,p.lessons[0]))return true;
        for(const L of p.lessons)if(!await H.saveLesson(Object.assign({},L,{attendance:"on"})))return false;
        H.flash("اشتغل تسجيل حضور "+p.name);return true}],
      ["paused","واقفين مؤقتًا",people.filter(paused),"استأنف الحصص",p=>()=>p.lessons.length===1&&H.packageAction?H.packageAction(p.lessons[0].id,"resume"):H.pauseLessons(p.lessons.map(L=>L.id),false)]
    ].filter(x=>x[2].length).map(([key,label,list,cta,run])=>{
      const open=!!(st.soloOpen||{})[key];
      return {label:label+" · "+list.length,on:String(open),open,toggle:e=>{prevent(e);c.setState({soloOpen:Object.assign({},st.soloOpen,{[key]:!open})})},
        people:list.map(p=>({name:p.name,face:faces.face(p.lessons[0]),meta:p.lessons.map(scheduleText).filter(Boolean).join("، "),
          cta:busy===key+p.id?"بيتحفظ…":cta,act:fix(key+p.id,run(p))}))};
    });
    return {begun,cancelled:[...counts.values()].reduce((t,n)=>t+n.cancel,0),
      view:{hasSoloList:!!(people.length||folds.length),hasSolo:people.length>0,soloRows:rows,soloFolds:folds,soloNone:people.length>0&&!rows.length,soloNoneText:"لسه مفيش حصص.",hasSoloFixErr:!!st.soloFixErr,soloFixErr:st.soloFixErr||""}};
  }

  // كل حصة خلصت ولسه ما اتسجلتش، مجموعة أو فردي، الأحدث الأول. بعد يومين بتتحسب لوحدها وبتخرج من القايمة
  function waitList(H,faces){
    const out=[],P=window.parent&&window.parent.MawaeidiPackage;
    for(let back=0;back<7&&typeof H.occurrences==="function";back++){
      const key=H.addDays(H.today(),-back);
      H.occurrences(key).filter(o=>U.waits(H,o)).reverse().forEach(o=>{
        const L=o.lesson,group=L.studentType==="group",pk=H.pkg?H.pkg(L):null,n=pk&&P?P.sessionNumber(pk,o.date,o.time):0;
        out.push({o,name:group?title(L.name):String(L.name||"حصة").trim(),face:group?U.face(L.name,L.id,"",true):faces.face(L),
          when:(back===0?"النهارده":back===1?"إمبارح":weekday(key)+" "+dateText(key))+" · "+h12(toMin(o.time))+(n?" · الحصة "+n+" من "+pk.size:""),
          done:e=>{prevent(e);U.recordTaught(H,[o])},miss:e=>{prevent(e);U.openMiss(H,o)},open:e=>{prevent(e);U.openStatus(H,o)()}});
      });
    }
    return out;
  }
  // ===== قائمة المجموعات (att-groups / desk-att-groups) =====
  function groupsModel(c,H,desk){
    const st=c.state||{},ym=H.today().slice(0,7),model=H.attModel();
    const data=groupsData(c,H,ym),rows=data.rows||[];
    const active=sortGroups(rows.filter(g=>g.active)),archive=sortGroups(rows.filter(g=>!g.active)).sort((a,b)=>b.lastDate.localeCompare(a.lastDate));
    const tab=st.tab==="archive"?"archive":"active";
    let present=0,marked=0,cancelled=0;
    active.forEach(g=>{const t=g.summary;present+=t.present;marked+=t.present+t.excused+t.absent;cancelled+=t.cancelled});
    const rate=marked?Math.round(present*100/marked):null;
    const faces=soloFaces(H),one=soloSection(c,H),groupMonth=!data.rows||!!(active.length||cancelled);cancelled+=one.cancelled;
    const todo=waitList(H,faces),due=new Map();todo.forEach(x=>due.set(x.o.lesson.id,(due.get(x.o.lesson.id)||0)+1));
    // المجموعات الشهري الموقوفة بترجع من هنا. حصص كل شهر وفلوسها مكانها «حساب الشهر»
    const monthly=U.monthLine?(typeof H.lessons==="function"?H.lessons()||[]:[]).filter(L=>U.isMonthly(L)&&L.studentType==="group"&&H.lessonPaused?.(L)).map(L=>{
      const paused=!!H.lessonPaused?.(L),m=U.monthLine(H,[L]);if(!m||!m.total&&!paused)return null;
      return {name:title(L.name),face:U.face(L.name,L.id,"",true),
        count:paused?"شهري · موقوفة":"شهري",line:m.text+(m.total>m.done+m.cancelled?" · فاضل "+countAr(m.total-m.done-m.cancelled)+" في الشهر":""),
        bar:Math.round(Math.min(m.done+m.cancelled,m.total)*100/(m.total||1))+"%",barBg:"var(--ink)",countSt:"background:var(--line2);color:var(--muted)",
        canRenew:paused,renewLabel:"استأنف الحصص",renew:async e=>{
          prevent(e);if(st.pkgBusy)return;c.setState({pkgBusy:L.id,pkgErr:""});
          const ok=await H.pauseLessons([L.id],false);
          c.setState({pkgBusy:"",pkgErr:ok?"":"راجع تعارض المواعيد والاتصال."});
        },open:e=>{prevent(e);H.go("lesson-form",{l:L.id})}};
    }).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,"ar")):[];
        // مجموعات في الجدول لسه ما اتفعّلش لها تسجيل الحضور
    const known=new Set(rows.map(g=>g.lessonId));
    const off=data.rows&&typeof H.lessons==="function"?(H.lessons()||[]).filter(L=>L&&L.type==="teach"&&L.studentType==="group"&&!known.has(L.id)).map(L=>({
      name:title(L.name),meta:studentsAr((L.groupStudents||[]).length)+(scheduleText(L)?" · "+scheduleText(L):""),
      open:async e=>{prevent(e);if(c.__offBusy)return;c.__offBusy=true;if(U.attTurnOn(H,L)){c.__offBusy=false;return}const ok=await H.attendanceEnable(L.id);c.__offBusy=false;if(ok){again(c,"v2gg");H.flash("اتفعّل كشف الحضور · "+title(L.name))}else H.flash("ما اتفعّلش. راجع الاتصال وجرّب تاني.",null,true);c.setState({})}})):[];
    // مدرّس كل حصصه فردي: الصفحة بتوريه حصصه الجاية بدل كلام عن المجموعات
    const noGroups=!!data.rows&&!data.failed&&!rows.length&&!off.length&&tab==="active",soon=[];
    const mine=(typeof H.lessons==="function"?H.lessons()||[]:[]).filter(L=>L&&L.type==="teach"&&L.studentType!=="group"&&L.attendance!=="off");
    if(noGroups&&mine.length&&typeof H.occurrences==="function")for(let k=0;k<8&&soon.length<3;k++){
      const key=H.addDays(H.today(),k);
      H.occurrences(key).filter(o=>mine.includes(o.lesson)&&!H.inactive?.(o)&&H.rawStatus(o)==="default"&&!H.ended(o)).forEach(o=>{
        if(soon.length<3)soon.push({name:String(o.lesson.name||"حصة").trim(),face:faces.face(o.lesson),
          when:H.status?.(o)==="ongoing"?"شغالة دلوقتي":(k===0?"النهارده":k===1?"بكرة":weekday(key)+" "+dateText(key))+" · "+h12(toMin(o.time)),
          open:e=>{prevent(e);H.go("status",{l:o.lesson.id,d:o.date,t:o.time,kind:o.kind||"base",recordId:o.recordId||""})}})});
    }
    const src=tab==="active"?active:archive;
    const groups=src.map(g=>{
      const isActive=tab==="active",t=g.summary;
      const pct=isActive?t.rate:g.overallRate,wait=isActive?due.get(g.lessonId)||0:0;
      const sched=isActive?scheduleText(g.lesson):"";
      const meta=studentsAr(g.roster)+(isActive?(sched?" · "+sched:""):(g.lastDate?" · آخر كشف "+dateText(g.lastDate):""));
      const now=(t.complete?countAr(t.complete)+" اتسجلت":"لسه مفيش كشوف"),pack=isActive?packLine(H,[g.lesson]):"";
      const done=isActive?[now,t.cancelled?t.cancelled+" اتلغت":"",pack].filter(Boolean).join(" · "):sheetsAr(g.saved);
      const recent=g.recent.length?g.recent:[];
      return {pctW:(pct||0)+"%",short:isActive?[now,wait?wait+" مستنية":"",pack].filter(Boolean).join(" · "):sheetsAr(g.saved),
        name:title(g.name),meta,pct:pctText(pct),done,wait:wait?waitAr(wait):"",hasWait:wait>0,
        badge:isActive?"التسجيل شغال":"أرشيف",
        badgeSt:isActive?"background: var(--soft); color: var(--brand)":"background: var(--paper); color: var(--muted); border: 1px solid var(--line)",
        sparkAria:recent.length?"الحضور في آخر "+countAr(recent.length):"مفيش كشوف لسه",
        spark:recent.map((r,i)=>({h:Math.max(6,r.rate==null?6:r.rate)+"%",bg:r.rate!=null&&r.rate<75?"var(--bad)":i===recent.length-1?"var(--gold)":"var(--ink)"})),
        fade:isActive?"":desk?"background: color-mix(in srgb, var(--card) 70%, var(--paper))":"opacity: .85",
        cta:isActive?"فتح الكشف":"فتح الكشوف المحفوظة",
        canDelete:!isActive,delLabel:st.gDel===g.lessonId?(st.gBusy?"بيتمسح…":"دوس تاني للمسح النهائي"):"حذف",
        delSt:st.gDel===g.lessonId?"background:var(--bad);color:var(--on-ink);border-color:var(--bad)":"",
        del:e=>{prevent(e);if(e&&e.stopPropagation)e.stopPropagation();if(st.gBusy)return;
          if(st.gDel!==g.lessonId){c.setState({gDel:g.lessonId,gErr:""});clearTimeout(c.__gdT);c.__gdT=setTimeout(()=>c.setState({gDel:""}),4000);return}
          c.setState({gBusy:true});Promise.resolve(H.attendanceGroupDelete(g.lessonId)).then(ok=>{c.setState({gBusy:false,gDel:"",gErr:ok?"":"ما اتمسحتش. اتأكد من النت وجرّب تاني."});if(ok){again(c,"v2gg");c.setState({v2gg:null})}})},
        open:e=>{prevent(e);H.attState.l=g.lessonId;H.attState.ym=isActive?ym:(g.lastDate||"").slice(0,7)||ym;H.go("att-group",{l:g.lessonId})}};
    });
    let tabNote="";
    if(!data.rows)tabNote="بنحمّل المجموعات…";
    else if(data.failed)tabNote="ما قدرتش أحمّل المجموعات. اتأكد من النت وجرّب تاني.";
    else if(!src.length)tabNote=tab==="active"?off.length||noGroups?"":"مفيش مجموعات متفعّل لها الحضور. افتح تعديل حصة المجموعة وفعّل تسجيل الحضور.":"مفيش مجموعات في الأرشيف.";
    else if(tab==="archive")tabNote=desk?"المجموعات دي التسجيل فيها متوقف. الكشوف القديمة محفوظة وتقدر تفتحها وتصدّر تقريرها.":"التسجيل متوقف فيها. الكشوف القديمة محفوظة وتقدر تصدّرها.";
    return {
      tabs:[["active","الشغالة · "+active.length],["archive","الأرشيف · "+archive.length]].map(([k,l])=>({l,sel:String(tab===k),st:tab===k?ON_SEG:OFF_SEG,pick:()=>c.setState({tab:k})})),
      // العدادات والتبويبات اللي كلها أصفار بتستخبى لحد ما يبقى فيها حاجة
      showTabs:!!archive.length||tab==="archive",showStats:groupMonth,
      showGroups:!!(groups.length||archive.length||tabNote||st.gErr||tab==="archive"),
      nothingDue:!todo.length,dueText:!data.rows?"بنحمّل…":data.failed?"ما قدرناش نحمّل الكشوف.":noGroups&&!mine.length?"لسه مفيش حصص تتسجل.":"كله متسجل. مفيش حاجة مستنياك.",
      monthLine:groupMonth?"كل الحصص من أول التسجيل لحد النهارده":noGroups?"كل حصة تخلص بتظهر هنا عشان تسجّلها":"سجّل اللي اتدرس، وتابع المجموعات",
      soon,hasSoon:!!soon.length,showSoon:noGroups&&!one.begun,showSoonPhone:noGroups&&!one.begun&&!todo.length,noSoon:!soon.length,...one.view,
      soonTitle:soon.length?"حصصك الجاية":mine.length?"مفيش حصص في الأسبوع الجاي":"لسه مفيش حصص",
      soonSub:soon.length?"أول ما الحصة تخلص هتظهر هنا، وتسجّل «اتدرست» بدوسة.":"ضيف حصة، ولما تخلص هتسجّلها من هنا.",
      addLesson:e=>{prevent(e);H.go("add")},
      isArchive:tab==="archive",groups,hasTabNote:!!tabNote||!!st.gErr,tabNote:st.gErr||tabNote,loadFailed:!!(data.rows&&data.failed),
      retryLoad:e=>{prevent(e);again(c,"v2gg");c.setState({v2gg:null})},
      rateTile:one.view.hasSolo?"نسبة حضور المجموعات":"نسبة الحضور",dueCount:data.rows?String(todo.length):"…",
      rateLabel:one.view.hasSolo?"نسبة حضور المجموعات":"نسبة الحضور",rate:data.rows?pctText(rate):"…",
      // وهي بتحمّل نعرض «…» بدل صفر، عشان ما يبانش إن مفيش مجموعات
      activeCount:data.rows?String(active.length):"…",cancelled:data.rows?String(cancelled):"…",
      // كل اللي مستني إجابتك في قايمة واحدة، بنفس الزرارين اللي في صفحة اليوم
      todo:st.todoAll?todo:todo.slice(0,5),hasTodo:!!todo.length,hasRate:rate!=null,
      todoTitle:todo.length===1?"حصة مستنية تسجيل":waitAr(todo.length),todoSub:"اللي ما يتسجلش في يومين بيتحسب «اتدرست» لوحده.",
      hasTodoAll:todo.length>1,todoAllLabel:"كلهم اتدرسوا ("+todo.length+")",todoAll:e=>{prevent(e);U.recordTaught(H,todo.map(x=>x.o))},
      hasTodoMore:todo.length>5,todoMore:st.todoAll?"أقل":"عرض الكل ("+todo.length+")",todoMoreToggle:e=>{prevent(e);c.setState({todoAll:!st.todoAll})},
      packages:monthly,hasPackages:!!monthly.length,
      pkgTitle:"مجموعات واقفة مؤقتًا",pkgSub:"ترجع بدوسة وقت ما تحب.",
      hasPkgErr:!!st.pkgErr,pkgErr:st.pkgErr||"",
      openReport:e=>{prevent(e);H.go("att-report")},
      off,hasOff:!!off.length&&tab==="active",offTitle:off.length===1?"مجموعة لسه ما اتفعّلش لها الحضور":off.length+" مجموعات لسه ما اتفعّلش لها الحضور"
    };
  }
  // قسم «الباقات»: اللي خلصت فوق، وبعدها الشغالة (الأقرب للخلاص الأول)، وبعدها الموقوفة
  function packagesModel(c,H){
    const st=c.state||{};
    // الباقات: كل حصة عليها باقة، اللي خلصت الأول وبعدين الأقرب للخلاص
    const pkgs=(typeof H.lessons==="function"?H.lessons()||[]:[]).filter(L=>L&&L.type==="teach"&&L.billing&&L.billing.mode==="package")
      .map(L=>({L,i:H.pkg?H.pkg(L):null})).filter(x=>x.i).sort((a,b)=>(b.i.finished-a.i.finished)||(a.i.left-b.i.left));
    const longDay=k=>k?weekday(k)+" "+dateText(k):"";
    const packages=pkgs.map(({L,i})=>{
      const paused=!!H.lessonPaused?.(L),busy=st.pkgBusy===L.id,low=!i.finished&&i.left<=2,after=i.finished?(i.extra||[]).length:0,pay=U.payState?U.payState(H,L):null;
      return {name:L.studentType==="group"?title(L.name):String(L.name||"").trim(),face:U.face(L.name,L.id,"",L.studentType==="group"),
        paused,count:paused?"موقوفة":i.finished?"خلصت":"الحصة "+Math.min(i.used+1,i.size)+" من "+i.size,
        line:i.finished?"اتخصم "+i.size+" من "+i.size+(i.end?" · آخر حصة كانت "+longDay(i.end):"")+(after?" · وبعدها "+countAr(after)+" هتدخل في الجديدة":""):
          "اتخصم "+i.used+(i.waiting?" · "+(i.waiting===1?"حصة مستنية تسجيل":i.waiting===2?"حصتين مستنيين تسجيل":i.waiting+" "+hw(i.waiting)+" مستنية تسجيل"):"")+" · فاضل "+(i.left===1?"حصة واحدة":i.left===2?"حصتين":i.left+" "+hw(i.left))+(i.end?" · آخر حصة "+longDay(i.end):""),
        bar:Math.round(Math.min(i.used,i.size)*100/i.size)+"%",barBg:i.finished?"var(--bad)":low?"var(--gold)":"var(--ink)",
        countSt:i.finished?"background:var(--bad-bg);color:var(--bad)":low?"background:color-mix(in srgb,var(--gold2) 40%,var(--card));color:var(--brand)":"background:var(--soft);color:var(--brand)",
        hasPay:!!pay,payText:pay?pay.text:"",payOn:String(!!pay?.paid),openPay:e=>{prevent(e);H.go("money")},
        finished:i.finished,canRenew:i.finished||paused,renewLabel:busy?"بيتحفظ…":paused?(i.finished?"جدّد واستأنف":"استأنف الحصص"):"جدّد ("+i.size+" "+hw(i.size)+")",
        renew:e=>{prevent(e);if(st.pkgBusy)return;c.setState({pkgBusy:L.id,pkgErr:""});
          Promise.resolve(H.packageAction(L.id,paused&&!i.finished?"resume":"renew",i.size)).then(ok=>c.setState({pkgBusy:"",pkgErr:ok?"":"ما اتحفظتش. راجع تعارض المواعيد والاتصال، وجرّب تاني."}))},
        open:e=>{prevent(e);H.go("lesson-form",{l:L.id})}};
    });
    const running=packages.filter(x=>!x.finished&&!x.paused),done=packages.filter(x=>x.finished),paused=packages.filter(x=>x.paused&&!x.finished);
    // حصصك اللي من غير باقة، عشان تعمل لها باقة من هنا على طول
    const free=(typeof H.lessons==="function"?H.lessons()||[]:[]).filter(L=>L&&L.type==="teach"&&L.billing?.mode!=="package"&&!H.lessonPaused?.(L))
      .map(L=>({name:L.studentType==="group"?title(L.name):String(L.name||"").trim(),face:U.face(L.name,L.id,"",L.studentType==="group"),
        sub:L.billing?.mode==="monthly"?"متابعة شهرية":"من غير متابعة",open:e=>{prevent(e);H.go("lesson-form",{l:L.id,billing:"package"})}}));
    return {goBack:e=>{prevent(e);H.back()},noPkgs:!packages.length,
      pkgSummary:packages.length?window.V2C(H).pkgNavText:"بتتابع الحصص المدفوعة مقدمًا",
      pkgSections:[["خلصت",done],["شغالة",running],["موقوفة",paused]].filter(x=>x[1].length).map(([t,cards])=>({title:t+" · "+cards.length,cards})),
      freeLessons:free,hasFree:!!free.length,
      hasPkgErr:!!st.pkgErr,pkgErr:st.pkgErr||""};
  }
  A.packages=(c,d,H)=>H.ready()?packagesModel(c,H):null;
  A["desk-packages"]=A.packages;
  A["att-groups"]=(c,d,H)=>H.ready()?groupsModel(c,H,false):null;
  A["desk-att-groups"]=(c,d,H)=>H.ready()?groupsModel(c,H,true):null;

  // ===== كشف الطالب الفردي: نفس صفحة كشف المجموعة، بحصصه هو =====
  const ONE={present:"اتدرست",free:"اتدرست مجانًا",auto:"اتحسبت لوحدها",absent:"غاب",excused:"غاب بعذر",cancel:"اتلغت",wait:"مستنية تسجيل",next:"قادمة"};
  function soloSheet(c,H,p){
    const st=c.state||{},today=H.today(),thisYm=today.slice(0,7),person=soloPeople(H).find(x=>x.id===p.who);
    const base={isGroup:false,isSolo:true,hideOpen:false,backLabel:"الحضور والغياب",exportLabel:"تقرير الطالب",filters:[],views:[],sessions:[],studs:[],students:[],hideWhy:[],hiddenDays:[]};
    if(!person){if(!c.__agBack){c.__agBack=true;setTimeout(()=>H.go("att-groups"),0)}return Object.assign(base,{groupTitle:"الحضور والغياب",groupMeta:"",groupMetaLong:"",stats:[],parts:[],calDays:[],calKey:[]})}
    const ym=st.v2ym||p.ym||thisYm,all=soloAll(H,person,true),list=soloSessions(H,person,ym),n=soloCount(H,all),file=soloFaces(H).file(person.lessons[0]);
    const meta=person.lessons.map(scheduleText).filter(Boolean).join("، ")+(person.lessons.every(L=>H.lessonPaused?.(L))?" · واقفة مؤقتًا":"");
    const label=x=>x.kind==="cancel"?U.labelFor(H,x.o):x.kind==="next"&&H.status?.(x.o)==="ongoing"?"شغالة دلوقتي":ONE[x.kind];
    const open=x=>e=>{prevent(e);H.go("status",soloWhere(x))};
    // من الحصص الجاية بنعرض أقربها بس، والباقي في أيام الشهر
    const near=all.find(x=>x.kind==="next"),rows=all.slice().reverse().filter(x=>x.kind!=="next"||x===near);
    const view=x=>place=>{const wait=x.kind==="wait";
        return {day:String(Number(x.date.slice(8))),wd:weekday(x.date),title:[h12(toMin(x.time)),place,person.lessons.length>1?String(x.o.lesson.name||"").trim():"",U.detailsText?U.detailsText(x.o):""].filter(Boolean).join(" · "),
          note:x.o.record?.note||"",hasNote:!!x.o.record?.note,pill:label(x),cls:"so-pill "+x.kind,wait,set:!wait,btn:x.kind==="next"?"التفاصيل":x.kind==="auto"?"سجّل":"حالة الحصة",open:open(x),
          miss:e=>{prevent(e);U.openMiss(H,x.o)},done:e=>{prevent(e);U.recordTaught(H,[x.o])}}};
    const parts=sheetParts(H,person.lessons,rows.map(x=>({s:x,lesson:x.o.lesson,count:x.kind!=="cancel"&&x.kind!=="next",view:view(x)})),{shown:st.shown});
    const since=all[0]?all[0].date.slice(0,7):thisYm,back=ymDiff(since,thisYm)>23?ymAdd(thisYm,-23):since;
    // أيام الشهر: كل يوم بلون حصته. الأسبوع بيبدأ الاتنين زي الجدول
    const {start,end}=bounds(ym),lead=(new Date(start+"T12:00:00Z").getUTCDay()+6)%7,days=Number(end.slice(8)),first=["wait","absent","excused","cancel","present","free","auto","next"];
    const calDays=Array.from({length:Math.ceil((lead+days)/7)*7},(_,i)=>{
      const k=i-lead+1,date=k>0&&k<=days?ym+"-"+pad(k):"",on=date?list.filter(x=>x.date===date).sort((a,b)=>first.indexOf(a.kind)-first.indexOf(b.kind)):[],x=on[0];
      return {n:date?String(k):"",cls:"so-day"+(x?" "+x.kind:"")+(date===today?" today":""),has:!!x,none:!x,aria:x?weekday(date)+" "+dateText(date)+": "+on.map(label).join("، "):"",open:x?open(x):()=>{}};
    });
    const KEYS=[["present","اتدرست",["present","free"]],["auto","اتحسبت لوحدها",["auto"]],["absent","غاب",["absent"]],["excused","بعذر",["excused"]],["cancel","اتلغت",["cancel"]],["wait","مستنية",["wait"]],["next","جاية",["next"]]];
    return Object.assign(base,{
      groupTitle:person.name,groupMeta:meta,groupMetaLong:meta,monthLabel:ymLabel(ym),
      prevMonth:()=>{if(ymDiff(ym,thisYm)<36)c.setState({v2ym:ymAdd(ym,-1)})},nextMonth:()=>{if(ym<thisYm)c.setState({v2ym:ymAdd(ym,1)})},
      stats:[["اتدرست",n.held],["غياب",n.absent],["بعذر",n.excused],["مستنية تسجيل",n.wait,"مستنية"]].map(([l,v,s])=>({l,s:s||l,v:String(v),cls:s&&v?"due":""})),
      openExport:e=>{prevent(e);H.go("att-export",{l:SOLO,kind:"student",who:person.id,from:back,to:thisYm})},
      hasFile:!!file,openFile:e=>{prevent(e);if(file)H.go("student-profile",{id:file.id})},
      noSoloSessions:!rows.length,noSoloText:"لسه مفيش حصص.",parts:parts.list,...moreOlder(c,parts.hidden),...packOffer(H,person.lessons,n.any),
      calHead:["اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت","أحد"],calDays,calKey:KEYS.filter(k=>list.some(x=>k[2].includes(x.kind))).map(([k,l])=>({l,cls:"so-dot "+k}))
    });
  }

  // ===== كشف المجموعة (att-group / desk-att-group) =====
  function groupModel(c,H,desk){
    const st=c.state||{},p=H.params()||{},model=H.attModel(),today=H.today(),thisYm=today.slice(0,7);
    const lessonId=p.l||H.attState.l,group={isGroup:true,isSolo:false,hasFile:false,backLabel:"كل المجموعات",exportLabel:"تصدير تقرير المجموعة",openExport:e=>{prevent(e);H.go("att-export")}};
    if(lessonId===SOLO)return soloSheet(c,H,p);
    if(!lessonId){if(!c.__agBack){c.__agBack=true;setTimeout(()=>H.go("att-groups"),0)}return {...group,groupTitle:"الحضور والغياب",groupMeta:"",parts:[],students:[],studs:[],bars:[]}}
    H.attState.l=lessonId;
    const data=groupData(c,H,lessonId,"","");
    const ok=data.state==="ok";
    const name=ok?data.name:"";
    const lesson=ok?data.lesson:null;
    const sessions=ok?data.sessions:[],sum=ok?data.summary:{present:0,excused:0,absent:0,complete:0,pending:0,cancelled:0,rate:null,students:[]};
    const marked=sum.present+sum.excused+sum.absent;
    const sched=ok&&data.active?scheduleText(lesson):"";
    const roster=ok?(data.active?model.studentNames(lesson.groupStudents).length:sum.students.length):0;
    const meta=ok?studentsAr(roster)+(sched?" · "+sched:""):data.state==="loading"?"بنحمّل الكشف…":"";
    const since=ok&&data.group.active_since?" · التسجيل شغال من "+dateText(data.group.active_since):ok&&!data.active?" · أرشيف":"";
    const kinds=new Map(sessions.map(s=>[s.id,sessionKind(H,model,s)]));
    const packs=packsOf(H,lesson),spot=s=>packAt(packs,s),nowPack=packs.findIndex(p=>p.current);
    const first=sessions[0]?sessions[0].date.slice(0,7):thisYm,lastYm=data.active===false&&sessions.length?sessions[sessions.length-1].date.slice(0,7):thisYm,from=ymDiff(first,lastYm)>23?ymAdd(lastYm,-23):first;
    group.openExport=e=>{prevent(e);H.attState.ym=lastYm;H.go("att-export",{l:lessonId,from,to:lastYm})};
    const goSession=s=>{const ym=s.date.slice(0,7);H.attState.ym=ym;H.go("att-session",{l:lessonId,sd:s.sourceDate,st:s.sourceTime,ym})};
    // الضغط المطوّل على الموبايل بيفتح «حالة الحصة»
    const menuFor=s=>e=>{prevent(e);if(Date.now()-(c.__menuAt||0)<900)return;c.__menuAt=Date.now();openStatus(H,s)};
    const f=st.f==="wait"||st.f==="done"?st.f:"all";
    const keep=k=>f==="all"||(f==="wait"?(k==="wait"||k==="part"):k==="done");
    // من الحصص الجاية بنعرض أقربها بس
    const firstNext=sessions.find(s=>kinds.get(s.id)==="next");
    const listed=sessions.slice().reverse().filter(s=>kinds.get(s.id)!=="next"||s===firstNext);
    const waitN=sessions.filter(s=>{const k=kinds.get(s.id);return k==="wait"||k==="part"}).length;
    // الطلاب من أول الكشف، أو من الباقة الحالية بس
    const inPack=nowPack<0?[]:sessions.filter(s=>spot(s).i===nowPack),marks=s=>!s.cancelled&&model.markedCount(model.sessionCounts(s))>0;
    const canScope=inPack.some(marks)&&sessions.some(s=>marks(s)&&!inPack.includes(s)),packOnly=canScope&&st.scope==="pack";
    const people=packOnly?model.summarize(inPack,today,data.active?lesson.groupStudents:[],H.nowTime()).students:sum.students;
    const studentRows=people.map(x=>{
      const t=x.present+x.excused+x.absent,pct=t?Math.round(x.present*100/t):null,bad=x.absent>=2;
      const open=e=>{prevent(e);H.attState.l=lessonId;H.attState.ym=lastYm;H.go("att-export",{l:lessonId,kind:"student",who:x.id,from:packOnly?packs[nowPack].start.slice(0,7):from,to:lastYm})};
      const xn=nm(x.name);
      return {name:xn,i:(xn[0]||"؟"),pct:pctText(pct),p:String(x.present),e:String(x.excused),a:String(x.absent),
        line:"حضر "+x.present+" · بعذر "+x.excused+" · من غير عذر "+x.absent,aria:"تقرير "+xn+": تواريخ الغياب والملاحظات",
        pctColor:bad?"var(--bad)":"var(--brand)",bg:bad?"var(--row-bad)":"var(--card)",
        av:bad?"background: var(--bad); color: var(--on-ink)":"background: var(--soft); color: var(--brand)",
        rowSt:bad?"background: var(--row-bad);":"",aSt:bad?" color: var(--bad); font-weight: 700":"",open,
        key:e=>{if(e&&(e.key==="Enter"||e.key===" ")){prevent(e);open()}}};
    });
    const noText=data.state==="loading"?"بنحمّل الحصص…":data.state==="error"?"ما قدرتش أحمّل الكشف. اتأكد من النت وجرّب تاني.":data.state==="missing"?"المجموعة دي مش لاقيها.":"لسه مفيش حصص في الكشف.";
    const rate=sum.rate;
    // إخفاء يوم من الكشف: بسبب، وبيرجع بدوسة
    const dayText=s=>weekday(s.date)+" "+dateText(s.date);
    const hidden=ok?(data.hiddenSessions||[]).slice().reverse():[];
    const reload=()=>{again(c,"v2gd");c.setState({hd:null,hBusy:""})};
    const HWHY={cancelled:"اتلغت",private:"اتدرست، ومش ظاهرة في الكشف",unknown:"مش متأكد مين حضر"};
    const hd=st.hd||null,hs=hd&&sessions.find(s=>s.id===hd.id)||null,setHd=o=>c.setState({hd:Object.assign({},hd,o)});
    const saveHide=async()=>{
      if(!hs||!hd.why||hd.busy)return;
      if(hd.why==="moved"){
        const problem=!hd.date||!hd.time?"اختار اليوم الجديد والساعة.":H.moveProblem(hs.schedule,hd.date,hd.time,"once");
        if(problem){setHd({err:problem});return}
      }
      setHd({busy:true,err:""});
      const done=hd.why==="moved"?await H.saveOccurrence(hs.schedule,"rescheduled",{date:hd.date,time:hd.time}):await H.hideSession(lessonId,hs,hd.why);
      if(!done){setHd({busy:false,err:"ما اتحفظش. اتأكد من النت وجرّب تاني."});return}
      reload();H.flash(hd.why==="moved"?"اتنقلت ليوم "+weekday(hd.date)+" "+dateText(hd.date)+".":"يوم "+dayText(hs)+" اتخفى من الكشف.");
    };
    const hideVals={
      hideOpen:!!hs,hideTitle:hs?"تخفي يوم "+dayText(hs)+" ليه؟":"",hideMove:!!hd&&hd.why==="moved",
      hideWhy:[["cancelled","الحصة اتلغت","هتبان ملغية في الجدول كمان."],
        ...(hs&&hs.schedule&&!hs.cancelled&&!hs.revision?[["moved","الحصة اتأجلت","اختار اليوم الجديد وتتنقل له."]]:[]),
        ["private","اتدرست، بس مش عايزها في الكشف","بتفضل «اتدرست» في الجدول."],
        ["unknown","مش فاكر مين حضر","بتفضل «اتدرست» من غير كشف."]].map(([k,l,d])=>({l,d,on:String(!!hd&&hd.why===k),pick:()=>setHd({why:k,err:"",...(k==="moved"&&!hd.time?{time:hs.time}:{})})})),
      hideDate:hd&&hd.date||"",hideDateSet:e=>setHd({date:e.target.value,err:""}),hideTime:U.timeLabel(hd&&hd.time),hideTimeOpen:U.timeOpener(hd&&hd.time||"",e=>setHd({time:e.target.value,err:""}),"الساعة الجديدة"),
      hasHideErr:!!(hd&&hd.err),hideErr:hd&&hd.err||"",hideCancel:()=>{if(!hd||!hd.busy)c.setState({hd:null})},
      hideOff:String(!hd||!hd.why||!!hd.busy),hideGo:hd&&hd.busy?"بيتحفظ…":hd&&hd.why==="moved"?"انقل الحصة":"أخفي اليوم",hideSave:()=>{saveHide()},
      hasHidden:hidden.length>0,hiddenTitle:st.hErr?st.hErr:hidden.length===1?"يوم واحد متخفي":hidden.length===2?"يومين متخفيين":hidden.length+" أيام متخفية",
      hiddenDays:hidden.map(s=>({day:dayText(s),why:HWHY[s.hiddenReason]||HWHY.private,label:st.hBusy===s.id?"لحظة…":"رجّعه",
        back:async()=>{if(st.hBusy)return;c.setState({hBusy:s.id,hErr:""});const done=await H.unhideSession(lessonId,s);if(done){reload();H.flash("يوم "+dayText(s)+" رجع للكشف.")}else{c.setState({hBusy:"",hErr:"ما رجعش. اتأكد من النت وجرّب تاني."})}}}))
    };
    const view=st.v==="sessions"?"sessions":"sheet";
    return {
      ...group,groupTitle:ok?title(name):"كشف المجموعة",groupMeta:meta,groupMetaLong:meta+since,
      hasScope:canScope,scopes:[["all","من الأول"],["pack","الباقة دي"]].map(([k,l])=>{const on=(k==="pack")===packOnly;return {l,sel:String(on),st:on?ON_SEG:OFF_SEG,pick:()=>c.setState({scope:k})}}),
      ...(ok&&data.active?packOffer(H,[lesson],sessions.some(s=>kinds.get(s.id)==="done")):{hasOffer:false}),
      rate:pctText(rate),
      complete:String(sum.complete),pending:String(waitN),cancelled:String(sum.cancelled),
      ...hideVals,
      studs:studentRows,students:studentRows,hasNote:ok&&!studentRows.length&&view==="sheet",note:"مفيش طلاب في الكشف ده.",
      sheetNote:studentRows.length?"دوس على اسم أي طالب عشان تشوف تواريخ غيابه وملاحظاته.":ok?"مفيش طلاب في المجموعة دي. ضيفهم من تعديل الحصة.":noText,
      views:[["sheet","كشف الطلاب"],["sessions","الحصص"]].map(([k,l])=>({l,sel:String(view===k),st:view===k?ON_SEG:OFF_SEG,pick:()=>c.setState({v:k})})),
      showSheet:view==="sheet",showSessions:view==="sessions",
      filters:[["all","الكل"],["wait","مستنية · "+waitN],["done","كاملة"]].map(([k,l])=>({l,sel:String(f===k),st:f===k?ON_SEG:OFF_SEG,pick:()=>c.setState({f:k})})),
      noSessions:!listed.some(s=>keep(kinds.get(s.id))),noSessionsText:listed.length?"مفيش حصص بالفلتر ده.":noText,
      ...(()=>{const out=sheetParts(H,lesson?[lesson]:[],listed.map(s=>({s,lesson,count:!s.cancelled&&kinds.get(s.id)!=="next",view:place=>rowOf(s,place)})),{keep:f==="all"?null:r=>keep(kinds.get(r.s.id)),shown:st.shown});
        return {parts:out.list,...moreOlder(c,out.hidden)}})()
    };
    function rowOf(s,place){
        const k=kinds.get(s.id),P=PILL[k];
        const t=h12(toMin(s.time)).replace(" ","\u00a0"),why=s.cancelled&&s.schedule?U.labelFor(H,s.schedule):"";
        const titleText=s.cancelled?(k==="late"?"اتلغت واتحسبت"+(place?" · "+place:""):"اتلغت")+" · "+t:k==="next"?"قادمة · "+(place?place+" · ":"")+t:(place?place+" · ":"")+t+(s.topic?" · "+s.topic:"");
        const menu=menuFor(s),cn=model.sessionCounts(s),got=model.markedCount(cn)&&!s.cancelled;
        return {hasAtt:!!got,att:cn.present+" من "+s.students.length,attW:Math.round(cn.present*100/Math.max(1,s.students.length))+"%",attBg:cn.present*100/Math.max(1,s.students.length)<60?"var(--bad)":"var(--ink)",
          canHide:k!=="next"&&!!lesson&&data.active,hideAria:"إخفاء يوم "+dayText(s)+" من الكشف",hide:e=>{prevent(e);if(e&&e.stopPropagation)e.stopPropagation();c.setState({hd:{id:s.id,why:"",date:"",time:""}})},
          day:String(Number(s.date.slice(8,10))),wd:weekday(s.date),title:titleText,pill:why||P[0],pillSt:P[1],btn:P[2],btnSt:P[3],href:"#",
          moreAria:"حالة حصة "+weekday(s.date)+" "+Number(s.date.slice(8,10)),
          // اللي لسه ما اتسجلش بيفتح «الحصة دي اتاخدت؟». والكشف الكامل بملاحظاته للي اتسجل، ولكشوف الأرشيف
          open:e=>{prevent(e);if(c.__lpFired){c.__lpFired=false;return}if(k==="done"||!openStatus(H,s))goSession(s)},
          menu,
          press:()=>{clearTimeout(c.__lp);c.__lpFired=false;c.__lp=setTimeout(()=>{c.__lpFired=true;menu()},550)},
          release:()=>clearTimeout(c.__lp)};
    }
  }
  A["att-group"]=(c,d,H)=>H.ready()?groupModel(c,H,false):null;
  A["desk-att-group"]=(c,d,H)=>H.ready()?groupModel(c,H,true):null;

  // ===== كشف أي حصة، حتى لو قديمة (att-session / desk-att-session) =====
  function sessionModel(c,H){
    const st=c.state||{},p=H.params()||{},model=H.attModel(),today=H.today(),thisYm=today.slice(0,7);
    const lessonId=p.l||H.attState.l;
    if(!lessonId){if(!c.__asBack){c.__asBack=true;setTimeout(()=>H.go("att-groups"),0)}return {groupTitle:"الحضور والغياب",students:[],pickList:[]}}
    const sel=st.v2sel||(p.sd?{sd:p.sd,st:p.st}:null);
    const ym=st.v2pm||(sel?sel.sd.slice(0,7):p.ym||H.attState.ym||thisYm);
    const {start,end}=bounds(ym);
    const data=groupData(c,H,lessonId,start,end);
    const ok=data.state==="ok";
    const sessions=ok?data.sessions:[];
    const kinds=new Map(sessions.map(s=>[s.id,sessionKind(H,model,s)]));
    const packs=ok?packsOf(H,data.lesson):[];
    // الحصة المختارة: اللي اتحددت، وإلا أقدم حصة مستنية، وإلا آخر حصة اتعملت
    let session=null;
    if(sel)session=sessions.find(s=>s.sourceDate===sel.sd&&s.sourceTime===sel.st)||null;
    if(!session&&!sel&&ok){
      session=sessions.find(s=>{const k=kinds.get(s.id);return k==="wait"||k==="part"})||sessions.slice().reverse().find(s=>kinds.get(s.id)==="done")||null;
    }
    // لو اخترت شهر تاني في القائمة، الكشف المختار بيفضل زي ما هو
    if(!session&&st.v2cur&&sel&&st.v2cur.sourceDate===sel.sd&&st.v2cur.sourceTime===sel.st)session=st.v2cur;
    const H12=s=>weekday(s.date)+" "+dateText(s.date)+" · "+h12(toMin(s.time));
    const sKey=session?session.id+"|"+session.revision:"";
    const draft=st.v2m&&st.v2m.key===sKey?st.v2m:null;
    const marks=draft?draft.marks:Object.fromEntries((session?.students||[]).map(x=>[x.id,S2K[x.status]||"p"]));
    const notes=draft?draft.notes:Object.fromEntries((session?.students||[]).map(x=>[x.id,x.note||""]));
    const open=draft?draft.open:{};
    const topic=draft?draft.topic:(session?.topic||"");
    const setDraft=patch=>c.setState({v2m:Object.assign({key:sKey,marks,notes,open,topic},patch),v2saved:false,v2err:""});
    const kind=session?kinds.get(session.id)||sessionKind(H,model,session):"";
    let msg="";
    if(data.state==="loading"&&!session)msg="بنحمّل الكشف…";
    else if(data.state==="error")msg="ما قدرتش أحمّل الكشف. اتأكد من النت وجرّب تاني.";
    else if(data.state==="missing")msg="المجموعة دي مش لاقيها.";
    else if(!session)msg="اختار الحصة من فوق عشان تفتح الكشف بتاعها.";
    else if(session.cancelled)msg="الحصة دي اتلغت، فمفيش كشف ليها. غيّر حالتها الأول لو اتعملت.";
    else if(kind==="next")msg="الحصة دي لسه ما جاتش. سجّل الحضور بعد ما تبدأ.";
    else if(!session.students.length)msg="مفيش طلاب في المجموعة دي. ضيفهم من تعديل الحصة.";
    const canRoll=!!session&&!msg;
    const ON={p:"background: var(--ink); color: var(--on-ink)",a:"background: var(--bad); color: var(--on-ink)",e:"background: var(--exc); color: var(--on-ink)"};
    const OFF="background: transparent; color: var(--muted)";
    const students=canRoll?session.students.map(x=>{
      const v=marks[x.id]||"p",note=notes[x.id]||"",isOpen=!!open[x.id];
      const opt=k=>({on:String(v===k),st:v===k?ON[k]:OFF,set:()=>setDraft({marks:Object.assign({},marks,{[x.id]:k})})});
      const xn=nm(x.name);
      return {name:xn,i:(xn[0]||"؟"),note,noteOpen:isOpen,hasSavedNote:!isOpen&&!!note,
        noteAria:"ملاحظة عن "+xn,groupAria:"حضور "+xn,noteColor:note?"var(--learn)":"var(--muted)",
        toggleNote:()=>setDraft({open:Object.assign({},open,{[x.id]:!isOpen})}),
        setNote:e=>setDraft({notes:Object.assign({},notes,{[x.id]:String(e&&e.target?e.target.value:"").slice(0,500)})}),
        rowBg:v==="a"?"var(--row-bad)":v==="e"?"var(--row-exc)":"var(--card)",
        av:v==="a"?"background: var(--bad); color: var(--on-ink)":v==="e"?"background: var(--exc); color: var(--on-ink)":"background: var(--soft); color: var(--brand)",
        p:opt("p"),a:opt("a"),e:opt("e")};
    }):[];
    const vals=canRoll?session.students.map(x=>marks[x.id]||"p"):[];
    const a=vals.filter(v=>v==="a").length,e=vals.filter(v=>v==="e").length,total=vals.length;
    const save=async()=>{
      if(!canRoll||st.v2busy)return;
      const out=session.students.map(x=>Object.assign({},x,{status:K2S[marks[x.id]||"p"],note:String(notes[x.id]||"").trim()}));
      c.setState({v2busy:true,v2err:"",v2saved:false});
      const res=await H.attendanceSaveSession(lessonId,session,out,String(topic||"").trim());
      if(res.ok){c.setState({v2busy:false,v2saved:true,v2m:null,v2cur:session});H.savedAndClose("اتحفظ حضور "+title(data.name)+": حضر "+(total-a-e)+" من "+total+(a+e?" · غياب "+(a+e):""),["att-session","desk-att-session"])}
      else c.setState({v2busy:false,v2err:res.reason==="changed"?"الكشف اتغيّر من جهاز تاني. افتحه تاني قبل ما تحفظ.":"ما اتحفظش. اتأكد من النت وجرّب تاني."});
    };
    const sub=s=>{const k=kinds.get(s.id)||sessionKind(H,model,s);
      if(s.cancelled)return k==="late"?"اتلغت واتحسبت":"اتلغت";
      const left=k==="part"?model.sessionCounts(s).unrecorded:0;
      return [packAt(packs,s).text,left?"ناقص "+(left===1?"طالب":studentsAr(left)):"",s.topic].filter(Boolean).join(" · ")};
    const pickable=sessions.filter(s=>kinds.get(s.id)!=="next").reverse();
    const older=session&&session.date<H.addDays(today,-6);
    let footer=msg?"":"حضر "+(total-a-e)+" من "+total+(a?" · غاب "+a:"")+(e?" · بعذر "+e:"");
    if(st.v2err)footer=st.v2err;else if(st.v2saved)footer="اتحفظ الكشف ✓ "+footer;
    return {
      groupTitle:ok?title(data.name):"كشف الحصة",subTitle:older?"كشف حصة قديمة":"كشف الحصة",
      sessionLabel:session?H12(session):data.state==="loading"?"بنحمّل الحصص…":"اختار الحصة",
      sessionSub:session?sub(session):"",
      pickerOpen:!!st.picker,togglePicker:()=>c.setState({picker:!st.picker}),
      pickMonth:ymLabel(ym),pickEmpty:ok&&!pickable.length,
      pickPrev:()=>{if(ymDiff(ym,thisYm)<36)c.setState({v2pm:ymAdd(ym,-1),v2cur:session||st.v2cur||null,v2sel:session?{sd:session.sourceDate,st:session.sourceTime}:st.v2sel||null})},
      pickNext:()=>{if(ym<thisYm)c.setState({v2pm:ymAdd(ym,1),v2cur:session||st.v2cur||null,v2sel:session?{sd:session.sourceDate,st:session.sourceTime}:st.v2sel||null})},
      pickList:pickable.map(s=>{const k=kinds.get(s.id),on=session&&s.id===session.id;
        return {l:H12(s),sub:sub(s),pill:SHORT[k][0],pillSt:SHORT[k][1],st:on?"background: var(--soft); color: var(--brand)":"background: var(--card); color: var(--text)",
          pick:()=>c.setState({v2sel:{sd:s.sourceDate,st:s.sourceTime},v2cur:s,picker:false,v2saved:false,v2err:""})}}),
      hasMsg:!!msg,msg,students,hasRoll:canRoll,
      topic,setTopic:e=>setDraft({topic:String(e&&e.target?e.target.value:"").slice(0,2000)}),topicHint:"مثلاً: المبني للمجهول، تمارين صفحة 42",
      footer,save,saveLabel:st.v2busy?"بيتحفظ…":"حفظ الكشف",saveOff:String(!canRoll||!!st.v2busy),saveSt:canRoll?"":"opacity: .5; cursor: not-allowed"
    };
  }
  A["att-session"]=(c,d,H)=>H.ready()?sessionModel(c,H):null;
  A["desk-att-session"]=A["att-session"];

  // ===== تصدير تقرير الحضور (att-export / desk-att-export) =====
  const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const csvCell=v=>{v=String(v==null?"":v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[",\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const STATUS={present:"حاضر",excused:"غائب بعذر",absent:"غائب من غير عذر"};
  function rangeLabel(from,to){
    if(from===to)return "شهر "+ymLabel(from);
    return from.slice(0,4)===to.slice(0,4)?"من "+monthName(from)+" ل"+monthName(to)+" "+to.slice(0,4):"من "+ymLabel(from)+" ل"+ymLabel(to);
  }
  // كل البيانات اللي التقرير محتاجها، من نفس النموذج
  function buildReport(model,data,opts){
    const sessions=data.sessions.filter(s=>s.cancelled||s.revision||model.markedCount(model.sessionCounts(s)));
    const held=sessions.filter(s=>!s.cancelled&&model.markedCount(model.sessionCounts(s)));
    const sum=data.summary;
    const student=opts.kind==="student"?sum.students.find(x=>x.id===opts.who)||null:null;
    return {sessions,held,sum,student,loose:sessions.filter(s=>s.label).length,title:data.solo?data.name:title(data.name),period:rangeLabel(opts.from,opts.to)};
  }
  function reportRows(model,r,opts){
    // صفوف الجدول الرئيسي + أقسام إضافية، نفس الترتيب في HTML وCSV
    const out={head:[],rows:[],sections:[]};
    if(r.student){
      const id=r.student.id;
      out.head=["التاريخ","الحالة"].concat(opts.notes?["الملاحظة","موضوع الحصة"]:[]);
      const rows=r.sessions.map(s=>{const x=s.students.find(y=>y.id===id);
        const state=s.cancelled?(s.status==="cancelled_counted"?"إلغاء متأخر":"اتلغت"):x&&STATUS[x.status]?STATUS[x.status]:s.label||"ما اتسجلش";
        return {s,state,x,cells:[weekday(s.date)+" "+s.date,state].concat(opts.notes?[x?.note||"",s.topic||""]:[])}});
      const wanted=opts.det?rows:rows.filter(r=>r.x&&(r.x.status==="absent"||r.x.status==="excused"));
      out.rows=(opts.det||opts.abs)?wanted.map(r=>r.cells):[];
      if(!opts.det&&!opts.abs)out.head=[];
    }else{
      out.head=["الطالب","حضر","غاب بعذر","غاب من غير عذر","النسبة"];
      out.rows=r.sum.students.map(x=>{const t=x.present+x.excused+x.absent;return [x.name,x.present,x.excused,x.absent,t?Math.round(x.present*100/t)+"%":"—"]});
      if(opts.abs){
        const lines=r.sum.students.map(x=>{const list=model.studentAbsences(r.sessions,x.id);
          return list.length?{name:x.name,items:list.map(a=>weekday(a.date)+" "+a.date+" · "+(a.status==="excused"?"بعذر":"من غير عذر")+(opts.notes&&a.note?" · "+a.note:""))}:null}).filter(Boolean);
        out.sections.push({title:"تواريخ الغياب",lines});
      }
      if(opts.det){
        out.sections.push({title:"تفاصيل الحصص",table:{head:["التاريخ","الحالة","الحضور"].concat(opts.notes?["موضوع الحصة"]:[]),
          rows:r.sessions.map(s=>{const c=model.sessionCounts(s);
            return [weekday(s.date)+" "+s.date+" "+h12(toMin(s.time)),s.cancelled?(s.status==="cancelled_counted"?"إلغاء متأخر":"اتلغت"):c.unrecorded?"تسجيل ناقص":"اكتمل التسجيل",
              s.cancelled?"—":c.present+" من "+s.students.length].concat(opts.notes?[s.topic||""]:[])})}});
      }
    }
    return out;
  }
  const looseText=n=>n?countAr(n)+" من غير تسجيل حضور":"";
  function summaryLine(r){
    if(r.student){const x=r.student,t=x.present+x.excused+x.absent;
      return "حضر "+x.present+" من "+t+(x.absent?" · غاب من غير عذر "+timesAr(x.absent):"")+(x.excused?" · غاب بعذر "+timesAr(x.excused):"")+(t?" · النسبة "+Math.round(x.present*100/t)+"%":"")+(r.loose?" · "+looseText(r.loose):"")}
    const s=r.sum;return studentsAr(s.students.length)+" · "+countAr(r.held.length)+(s.rate!=null?" · نسبة الحضور "+s.rate+"%":"")+(s.cancelled?" · "+s.cancelled+" اتلغت":"");
  }
  function reportHtml(model,r,opts){
    const o=reportRows(model,r,opts);
    const table=(head,rows)=>head.length?'<table><thead><tr>'+head.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+
      (rows.length?rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join("")+'</tr>').join(""):'<tr><td colspan="'+head.length+'">مفيش بيانات في الفترة دي.</td></tr>')+'</tbody></table>':"";
    const heading=r.student?"تقرير حضور "+r.student.name:"تقرير حضور "+r.title;
    const body='<h1>'+esc(heading)+'</h1><p class="s">'+esc((r.student?r.title+" · ":"")+r.period)+'</p><p class="sum">'+esc(summaryLine(r))+'</p>'+
      (r.student&&o.head.length?'<h2>'+(opts.det?"الحصص":"تواريخ الغياب")+'</h2>':"")+table(o.head,o.rows)+
      o.sections.map(sec=>'<h2>'+esc(sec.title)+'</h2>'+(sec.table?table(sec.table.head,sec.table.rows):
        (sec.lines.length?'<ul>'+sec.lines.map(l=>'<li><b>'+esc(l.name)+':</b> '+l.items.map(esc).join("، ")+'</li>').join("")+'</ul>':'<p class="s">مفيش غياب في الفترة دي.</p>'))).join("");
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(heading)+'</title>'+
      '<style>body{font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;max-width:900px;margin:0 auto;padding:28px;color:#1b1b1d;line-height:1.6}h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:24px 0 8px}'+
      '.s{color:#555;font-size:13px;margin:0}.sum{font-weight:700;margin:10px 0 0}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #ccc;padding:8px;text-align:right;font-size:14px}th{background:#f2f2f2}'+
      'ul{padding-inline-start:20px}li{margin:6px 0}@media print{body{padding:0}}</style></head><body>'+body+
      '<p class="s" style="margin-top:24px">اتعمل من مواعيدي · '+esc(new Date().toLocaleDateString("ar-EG-u-nu-latn"))+'</p></body></html>';
  }
  function reportCsv(model,r,opts){
    const o=reportRows(model,r,opts),lines=[];
    lines.push([r.student?"تقرير حضور "+r.student.name:"تقرير حضور "+r.title],[(r.student?r.title+" · ":"")+r.period],[summaryLine(r)],[]);
    if(o.head.length){lines.push(o.head);o.rows.forEach(x=>lines.push(x))}
    o.sections.forEach(sec=>{lines.push([],[sec.title]);
      if(sec.table){lines.push(sec.table.head);sec.table.rows.forEach(x=>lines.push(x))}
      else sec.lines.forEach(l=>lines.push([l.name].concat(l.items)))});
    return "\ufeff"+lines.map(row=>row.map(csvCell).join(",")).join("\r\n");
  }
  // حصص طالب فردي في فترة، بشكل كشوف المجموعة عشان نفس التقرير يقراها
  function soloData(c,H,model,person,start,end){
    const all=H.lessons(),key=[person.id,start,end].join("|"),hit=c.__solo;
    if(hit&&hit.key===key&&hit.all===all)return hit.data;
    const sessions=[],today=H.today(),last=end<today?end:today;
    for(let date=start;date<=last;date=H.addDays(date,1))U.attendanceHistory(H,date).forEach(o=>{
      if(!person.lessons.some(L=>L.id===o.lesson.id)||!H.ended(o))return;
      const raw=H.rawStatus(o),mark=U.attendance(H,o);if(raw==="rescheduled")return;
      const cancelled=mark==="paid"||mark==="unpaid";
      // النسبة من اللي اتسجل بإيدك بس، زي باقي الموقع. اللي اتحسب لوحده بيتكتب من غير ما يدخل فيها
      const status=!cancelled&&U.countedOutcome(mark)?mark:"",label=raw==="free"?"اتدرست مجانًا":H.autoDone?.(o)?"اتحسبت لوحدها":"";
      sessions.push({id:o.lesson.id+"|"+date+"|"+o.time,date,time:o.time,sourceDate:date,sourceTime:o.time,topic:"",cancelled,status:cancelled?raw:"",label,revision:label?1:0,
        students:[{id:person.id,name:person.name,status,note:o.record?.note||""}]});
    });
    const data={state:"ok",solo:true,name:"حصص فردية",sessions,summary:model.summarize(sessions,today,[],H.nowTime())};
    c.__solo={key,all,data};return data;
  }
  function exportModel(c,H){
    const st=c.state||{},p=H.params()||{},model=H.attModel(),thisYm=H.today().slice(0,7);
    const groups=groupsData(c,H,thisYm);
    const list=groups.rows?sortGroups(groups.rows.filter(g=>g.active)).concat(sortGroups(groups.rows.filter(g=>!g.active))):[];
    const solos=soloPeople(H),noGroups=!!groups.rows&&!groups.failed&&!list.length;
    const kind=st.v2kind||p.kind||(noGroups?"student":"class");
    let lessonId=st.v2g||p.l||H.attState.l||"";
    if(lessonId===SOLO&&(kind!=="student"||!solos.length)||groups.rows&&lessonId!==SOLO&&!list.some(g=>g.lessonId===lessonId))
      lessonId=list[0]?list[0].lessonId:kind==="student"&&solos.length?SOLO:"";
    const solo=lessonId===SOLO;
    const baseTo=p.to||p.ym||(p.l||H.attState.l?H.attState.ym:"")||thisYm;
    const to=st.v2to||baseTo,from=st.v2from||p.from||(p.to||p.ym?baseTo:ymAdd(baseTo,-2));
    const o=Object.assign({notes:true,abs:true,det:false},st.v2o||{});
    const fmt=st.v2fmt||"pdf";
    const rangeOk=from<=to&&ymDiff(from,to)<24;
    const want=st.v2who||p.who,person=solo?solos.find(x=>x.id===want)||solos[0]:null;
    const data=solo&&rangeOk?soloData(c,H,model,person,bounds(from).start,bounds(to).end):lessonId&&rangeOk?groupData(c,H,lessonId,bounds(from).start,bounds(to).end):{state:lessonId?"range":"none"};
    const ok=data.state==="ok";
    const people=solo?solos:ok?data.summary.students:[];
    const who=solo?person.id:people.some(x=>x.id===want)?want:(people[0]&&people[0].id);
    const opts={kind,who,from,to,notes:!!o.notes,abs:!!o.abs,det:!!o.det};
    const r=ok?buildReport(model,data,opts):null;
    let preview;
    if(st.v2msg)preview=st.v2msg;
    else if(!solo&&!groups.rows)preview="بنحمّل المجموعات…";
    else if(!solo&&groups.failed)preview="ما قدرتش أحمّل المجموعات. اتأكد من النت وجرّب تاني.";
    else if(!solo&&!list.length)preview=kind==="student"?"لسه مفيش طلاب ليهم حصص. ضيف حصة الأول.":"مفيش مجموعات ليها كشوف حضور لسه."+(solos.length?" اختار «طالب واحد».":"");
    else if(!rangeOk)preview=from>to?"أول شهر لازم يكون قبل آخر شهر.":"الفترة أطول من سنتين. اختار فترة أقصر.";
    else if(data.state==="loading")preview="بنجهّز ملخص الفترة…";
    else if(!ok)preview="ما قدرتش أحمّل الكشوف. اتأكد من النت وجرّب تاني.";
    else if(kind==="student"&&!r.student)preview=solo?"مفيش حصص متسجلة مع "+person.name+" في الفترة دي.":"مفيش طلاب في الكشوف دي.";
    else if(solo&&!r.sessions.length)preview="مفيش حصص متسجلة مع "+person.name+" في الفترة دي.";
    else if(kind==="student"){const x=r.student,t=x.present+x.excused+x.absent;
      preview="تقرير "+x.name+(solo?" ":" في "+r.title+" ")+r.period+": "+(t||!r.loose?countAr(t)+(x.absent+x.excused?"، غاب "+timesAr(x.absent+x.excused):"، ما غابش ولا مرة"):"")+(r.loose?(t?"، و":"")+looseText(r.loose):"")+"."}
    else preview="تقرير "+r.title+" "+r.period+": "+studentsAr(r.sum.students.length)+"، "+countAr(r.held.length)+(r.sum.rate!=null?"، نسبة الحضور "+r.sum.rate+"%":"")+".";
    const ready=ok&&!!r&&(kind!=="student"||!!r.student)&&(!solo||!!r.sessions.length);
    const say=t=>{c.setState({v2msg:t});clearTimeout(c.__msgT);c.__msgT=setTimeout(()=>c.setState({v2msg:""}),3500)};
    const fileBase=()=>("حضور-"+(r.student?r.student.name+"-":"")+String(data.name||"مجموعة")+"-"+from+(from===to?"":"-"+to)).replace(/[\\/:*?"<>|]/g,"-");
    const run=()=>{
      if(!ready)return;
      if(fmt==="csv"){if(H.downloadFile(reportCsv(model,r,opts),fileBase()+".csv","text/csv;charset=utf-8"))say("✓ نزل ملف Excel (CSV)");return}
      const html=reportHtml(model,r,opts);
      if(fmt==="html"){if(H.downloadFile(html,fileBase()+".html","text/html;charset=utf-8"))say("✓ نزل ملف HTML");return}
      const w=window.open("","_blank");
      if(!w){say("اسمح للموقع يفتح نافذة جديدة عشان الطباعة، وجرّب تاني.");return}
      try{w.opener=null}catch{}
      w.document.open();w.document.write(html);w.document.close();w.focus();
      setTimeout(()=>{try{w.print()}catch{}},300);
    };
    const set=patch=>c.setState(Object.assign({v2msg:""},patch));
    const O=[["notes","الملاحظات","ملاحظة كل طالب وموضوع الحصة"],["abs","تواريخ الغياب","يوم وتاريخ كل غياب، بعذر ولا من غير"],["det","تفاصيل الحصص","كل حصة بتاريخها وحالتها"]];
    const F=[["pdf","PDF","للطباعة"],["html","HTML","صفحة تتفتح"],["csv","Excel","جدول CSV"]];
    const monthOf=e=>{const v=String(e&&e.target?e.target.value:"");return /^\d{4}-\d{2}$/.test(v)&&v<=thisYm?v:null};
    return {
      isStudent:kind==="student",
      kinds:[["class","المجموعة كلها"],["student","طالب واحد"]].map(([k,l])=>({l,sel:String(kind===k),st:kind===k?ON_SEG:OFF_SEG,pick:()=>set({v2kind:k})})),
      showGroup:kind!=="student"||!!list.length,
      groupOpts:list.length?list.map(g=>({v:g.lessonId,l:title(g.name)+(g.active?"":" (أرشيف)")})).concat(kind==="student"&&solos.length?[{v:SOLO,l:"طلاب فردي"}]:[]):[{v:"",l:groups.rows?"مفيش مجموعات":"بنحمّل…"}],
      groupVal:lessonId,groupSet:e=>{const v=e&&e.target?e.target.value:"";if(v===SOLO||list.some(g=>g.lessonId===v))set({v2g:v,v2who:null})},
      people:people.map(x=>({l:x.name,sel:String(x.id===who),st:CHIP(x.id===who),pick:()=>set({v2who:x.id})})),
      fromVal:from,toVal:to,maxMonth:thisYm,
      fromSet:e=>{const v=monthOf(e);if(v)set({v2from:v,v2to:to})},toSet:e=>{const v=monthOf(e);if(v)set({v2to:v,v2from:from})},
      opts:O.map(([k,l,sub])=>({l,sub,on:!!o[k],flip:()=>set({v2o:Object.assign({},o,{[k]:!o[k]})})})),
      formats:F.map(([k,l,sub])=>({l,sub,sel:String(fmt===k),st:CHIP(fmt===k),pick:()=>set({v2fmt:k})})),
      preview,isReady:ready,notReady:!ready,listEnd:ready?"92px":"124px",showPeople:kind==="student"&&!!people.length,cta:fmt==="pdf"?"افتح للطباعة أو الحفظ PDF":fmt==="html"?"تنزيل ملف HTML":"تنزيل ملف Excel",
      run,runOff:String(!ready),runSt:ready?"":"opacity: .5; cursor: not-allowed"
    };
  }
  A["att-export"]=(c,d,H)=>H.ready()?exportModel(c,H):null;
  A["desk-att-export"]=A["att-export"];
  window.V2Att={scheduleText,sessionKind,reportHtml,reportCsv,buildReport,rangeLabel,title};
})();
