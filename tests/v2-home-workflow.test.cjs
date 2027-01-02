"use strict";
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
require("../schedule-time.js");require("../lesson-model.js");require("../session-state.js");require("../lesson-answer.js");
const state=global.MawaeidiSessionState,answers=global.MawaeidiAnswer;
const window={MawaeidiAnswer:answers};window.parent=window;
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),{window,console,setTimeout,clearTimeout});
const A=window.V2A;
const component=(state={})=>({state,setState(patch){Object.assign(this.state,patch)}});
const today="2026-12-10";
const addDays=(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10);
const dayName=d=>new Intl.DateTimeFormat("ar-EG",{weekday:"long",timeZone:"UTC"}).format(new Date(d));
const friday=addDays(today,1);
function occurrence(time,duration=60,group=false){
  return {date:today,time,kind:"base",record:{status:"default"},
    lesson:{id:time,name:"حصة",duration,type:"teach",studentType:group?"group":"individual",sessionRecords:[]}};
}
function fixture(list,events=[]){
  const H={
    ready:()=>true,buildLesson:raw=>raw,lessonConflicts:()=>[],params:()=>({}),today:()=>today,nowTime:()=>"11:30",userName:()=>"علي",
    occurrences:key=>key===today?list:[],lessons:()=>list.map(o=>o.lesson),studentTime:()=>null,
    rawStatus:state.occurrenceRawStatus,status:o=>H.started(o)&&!H.ended(o)?"ongoing":state.occurrenceRawStatus(o),
    started:o=>o.time<="11:30",ended:o=>window.V2U.toMin(o.time)+o.lesson.duration<=690,
    inactive:state.occurrenceIsInactive,eventsList:()=>events,addDays,dayName,rememberDay(){},
    go:(...args)=>{H.destination=args},
    // زي host.js: الإجابة بتتكتب على طول، ولو الحفظ فشل الحصة بترجع زي ما كانت
    asked:[],failSave:false,
    answerAll(list){
      H.asked.push(list);
      const before=list.map(({o})=>o.record);
      list.forEach(({o,a})=>{const put=a?answers.write(a,o.lesson):{status:"default",kind:""};o.record={...o.record,status:put.status,attendanceKind:put.kind}});
      return Promise.resolve().then(()=>{if(H.failSave)list.forEach(({o},i)=>{o.record=before[i]});return !H.failSave});
    },
    flash:(text,action)=>{H.said=text;H.undo=action?.run}
  };
  return H;
}
async function test(){
  for(const screen of ["home","desktop"]){
    {
      const early=occurrence("08:00"),pending=occurrence("09:00"),first=occurrence("12:00"),second=occurrence("13:20");
      early.record.status="completed";
      second.lesson.type="learn";
      const host=fixture([early,pending,first,second]),c=component();
      const view=()=>A[screen](c,{},host);
      assert.equal(view().progress,50);
      assert.equal(view().previousCount,1);
      assert.equal(view().visibleRows.filter(x=>x.isRow).length,3);
      assert.equal(view().visibleRows[0].showAsk,true);
      view().togglePast();
      assert.equal(view().visibleRows.length,5);
      for(const [key,n] of Object.entries({All:4,Teach:3,Done:2,Left:2})){
        view()["filter"+key]();
        assert.equal(view().visibleRows.length,n);
        assert.ok(view().visibleRows.every(x=>x.isRow&&!x.free));
      }
      view().clearFilter();
      view().visibleRows.find(x=>x.isNow).add();
      assert.deepEqual([c.state.quick.time,c.state.quick.duration,c.state.quick.once],["11:30",30,true]);
      view().xQaToggle();
      const slot=view().visibleRows.find(x=>x.free);
      slot.add();
      assert.deepEqual([c.state.quick.time,c.state.quick.duration],["13:00",20]);
      view().quickNameSet({target:{value:"طالب"}});
      view().quickTimeSet({target:{value:"13:05"}});
      await view().xQaSave();
      assert.match(c.state.quickError,/الفراغ/);
      view().xQaToggle();
      slot.actions();
      // النقط والاسم بيفتحوا نفس نافذة الحصة
      assert.equal(host.destination[0],"status");
      assert.equal(host.destination[1].l,first.lesson.id);
      const viaDots=JSON.stringify(host.destination);
      view().visibleRows.find(x=>x.uid===slot.uid).open();
      assert.equal(JSON.stringify(host.destination),viaDots);
      assert.equal(first.record.status,"default","opening the menu changes nothing");
      view().filterTeach();view().nextWeek();
      assert.equal(view().filtered,false);
      assert.match(view().weekRange,/2026/);
      c.state.v2day="2026-12-31";
      assert.match(view().weekRange,/2026.*2027/);
      assert.equal(A[screen](component(),{},fixture([early])).dayFinished,true);
      const absent=occurrence("10:00");
      absent.record.status="cancelled_counted";
      const group=occurrence("07:00",60,true);
      const marked=fixture([group,early,absent]);
      // كشف المجموعة كامل من زمان وحالتها لسه «من غير تسجيل»: محسوبة حصة ومش بتتسأل تاني
      marked.rollOf=o=>o.lesson===group.lesson?{state:"ok",students:[{status:"present"},{status:"absent"},{status:"excused"}]}:{state:"off",students:[]};
      const recap=A[screen](component(),{},marked);
      assert.equal(recap.recapRoll,"اتدرست 2 · ماحصلتش 1");
      assert.deepEqual(Array.from(recap.rows.filter(r=>r.isRow),r=>[r.showAsk,r.doneText,r.doneTone,r.doneAct].join("|")),
        ["false|حضر 1 من 3|yes|مين غاب؟","false|اتدرست|yes|عدّل","false|غاب|no|عدّل"]);
      assert.equal(recap.previousCount,3);
      assert.equal(recap.dayFinished,true);
      assert.match(recap.recapTomorrow,/راحة/);
    }
    {
      const items=["07:00","08:00","09:00"].map(t=>occurrence(t));
      items.forEach(x=>{x.lesson.name="سارة";x.lesson.student_id="s1"});
      const host=fixture(items),c=component();
      host.students=()=>[{id:"s1",first_name:"سارة",photo_url:"https://example.invalid/avatar.png"}];
      const view=()=>A[screen](c,{},host);
      // حصص اليوم المفتوح ليها زرايرها في الجدول، فالقسم ما بيكررهاش. مع الفلترة بيظهر الكل
      assert.equal(view().pendingList.length,0,"today's lessons are not repeated below the schedule");
      assert.equal(view().pendingVisible,"false");
      assert.equal(view().rows.filter(r=>r.showAsk).length,3);
      assert.equal(view().hasManyPending,true,"mark-all stays reachable above the schedule");
      c.setState({metric:"All"});
      const group=view().pendingList[0];
      assert.equal(group.face.photo,host.students()[0].photo_url);
      assert.equal(group.face.color,view().rows[0].face.color);
      group.beginBatch();
      c.setState({metric:""});
      assert.equal(view().bulkDisabled,"true");
      view().toggleAll();view().bulkRows[1].toggle();
      await view().saveBulk();
      assert.equal(view().showBulk,false);
      assert.equal(host.said,"سارة: اتسجلت حصتين");
      assert.equal(host.asked[0].length,2);
      assert.equal(view().pendingCount,1);
      assert.equal(view().canAllPresent,false,"one lesson left: its own buttons are enough");
      // الصف اللي اتجاوب عليه بيفضل مكانه بنتيجته، و«الحصص السابقة» بتاخده لما الصفحة تتفتح تاني
      assert.equal(view().previousCount,0);
      assert.equal(view().rows.filter(r=>r.doneText==="اتدرست").length,2);
      assert.equal(A[screen](component(),{},host).previousCount,2);
      assert.equal(await host.undo(),true);
      assert.equal(view().pendingCount,3);
      await view().allPresent();
      assert.equal(host.said,"كل حصص النهارده اتسجلت");
      assert.equal(view().manyPendingText,"كل حصص النهارده اتسجلت");
      assert.equal(view().manyTone,"done");
      await host.undo();
      // الحفظ فشل: الحصص بترجع تسأل تاني، والرسالة من host.js نفسه
      host.failSave=true;
      const failing=view().allPresent();
      assert.equal(view().pendingCount,0,"the answer shows before the save ends");
      assert.equal(await failing,false);
      assert.equal(view().pendingCount,3);
    }
    const zone=fixture([]);
    for(const [time,sky,digits,period] of [
      ["00:02","night","12:02","صباحًا"],["05:59","night","5:59","صباحًا"],
      ["06:00","day","6:00","صباحًا"],["12:00","day","12:00","مساءً"],
      ["17:59","day","5:59","مساءً"],["18:00","night","6:00","مساءً"]
    ]){
      zone.nowTime=()=>time;
      const view=A[screen](component(),{},zone);
      assert.equal(view.riverSky,sky);
      assert.equal(view.clockDigits,digits);
      assert.equal(view.clockPeriod,period);
      assert.equal(view.isToday,true);
    }
    const individual=occurrence("08:00",45),study=occurrence("09:00",90);
    const ongoing=occurrence("11:00"),future=occurrence("15:00",30,true);
    const cancelled=occurrence("16:00"),moved=occurrence("17:00");
    study.lesson.type="learn";
    cancelled.record.status="cancelled_unpaid";
    moved.record.status="rescheduled";
    const metrics=A[screen](component(),{},fixture([individual,study,ongoing,future,cancelled,moved],
      [{time:"14:00",date:today,title:"زيارة"}]));
    assert.equal(metrics.slotCount,4);
    assert.equal(metrics.teachingTime,"2 س 15 د");
    assert.equal(metrics.totalTime,"3 س 45 د");
    assert.equal(metrics.doneCount,2);
    assert.equal(metrics.leftCount,2);
    assert.equal(metrics.pendingCount,1,"elapsed time does not mark attendance");
    const sunday="2026-12-27",student=occurrence("09:00"),sibling=occurrence("08:00");
    student.lesson.name=sibling.lesson.name="سارة";
    const agenda=fixture([]),day=component(),dashboard=()=>A[screen](day,{},agenda);
    agenda.today=()=>sunday;
    agenda.userName=()=>"Abdelmalek Adel";
    agenda.occurrences=key=>{
      if(key>sunday||key<addDays(sunday,-6))return [];
      return (key===sunday?[sibling,student]:[student]).map(o=>({...o,date:key}));
    };
    agenda.students=()=>[{id:"a",first_name:"سارة"},{id:"b",first_name:"سارة"}];
    assert.equal(dashboard().pendingList.length,1,"only lessons from other days");
    day.setState({metric:"All"});
    assert.equal(dashboard().pendingList.length,2,"ambiguous names stay separate");
    day.setState({metric:""});
    agenda.students=()=>[{id:"a",first_name:"سارة"}];
    const model=dashboard();
    assert.equal(model.shortName,"Abdelmalek");
    assert.equal(model.pendingCount,8);
    assert.equal(model.pendingList.length,1);
    assert.equal(model.elsewhereCount,6);
    assert.equal(model.pendingList[0].sessions.length,6,"no four-slot truncation");
    model.pendingList[0].sessions.at(-1).go();
    assert.equal(agenda.destination[1].d,"2026-12-21");
    assert.equal(agenda.destination[1].l,student.lesson.id);
    assert.equal(model.restWeek.length,7);
    assert.equal(model.restWeek[0].key,"2026-12-28");
    assert.equal(model.restWeek[6].key,"2027-01-03");
    model.xQaToggle();
    dashboard().quickNameSet({target:{value:"مسودة الأحد"}});
    dashboard().restWeek[6].pick();
    assert.equal(dashboard().addDate,"2027-01-03");
    assert.equal(dashboard().isToday,false);
    assert.equal(dashboard().slotCount,0);
    dashboard().returnToday();
    assert.equal(dashboard().quickName,"مسودة الأحد");

    const list=[occurrence("09:00"),occurrence("10:00")];
    const H=fixture(list),c=component(),view=()=>A[screen](c,{},H);
    view().xQaToggle();view().quickNameSet({target:{value:"مسودة الخميس"}});
    view().days[4].pick();
    assert.equal(view().addDate,friday);assert.match(view().dateLabel,/الجمعة/);
    assert.equal(view().xQaOpen,false);
    view().xQaToggle();view().quickNameSet({target:{value:"مسودة الجمعة"}});
    view().days[3].pick();assert.equal(view().quickName,"مسودة الخميس");
    view().days[4].pick();assert.equal(view().quickName,"مسودة الجمعة");
    view().days[3].pick();assert.equal(view().addDate,today);
    const desktop=screen==="desktop";
    assert.equal(A[desktop?"desk-week":"week"](component({v2d:4}),{},H).addDate,friday);
    assert.equal(A[desktop?"desk-month":"month"](component({v2d:11}),{},H).addDate,friday);
    // الصف نفسه: «اتدرست» بتتسجل بلمسة، و«ماحصلتش» بتفتح الأسباب، وبعد الإجابة بتظهر النتيجة وزرار التعديل
    const rowAt=time=>view().rows.find(r=>r.isRow&&r.uid.includes(time));
    let stopped=false;
    await rowAt("10:00").present({stopPropagation(){stopped=true}});
    assert.ok(stopped);assert.equal(list[1].record.status,"completed");assert.equal(H.said,"حصة: اتدرست");
    assert.deepEqual([rowAt("10:00").showAsk,rowAt("10:00").showDone,rowAt("10:00").doneText],[false,true,"اتدرست"]);
    await H.undo();
    assert.equal(list[1].record.status,"default");assert.equal(rowAt("10:00").showAsk,true);
    rowAt("10:00").miss({});
    assert.equal(H.destination[0],"status");assert.equal(H.destination[1].initialAction,"miss");
    const groups=fixture([occurrence("09:00",60,true),occurrence("11:00",60,true)]);
    const groupView=A[screen](component(),{},groups);
    assert.equal(groupView.allDone,false);
    const [over,running]=groupView.rows.filter(r=>r.isRow);
    assert.ok(over.showAsk&&!over.showAtt,"a finished group lesson asks like any other");
    assert.ok(running.showAtt&&!running.showAsk);
    running.att();assert.equal(groups.destination[0],"status");
    await over.present({});
    assert.equal(groups.asked[0][0].o.lesson.studentType,"group");
    assert.deepEqual({...groups.asked[0][0].a},{held:"yes",free:false,why:"",mode:""});
    groups.rollOf=()=>({state:"ok",students:[{status:"present"},{status:"present"},{status:""}]});
    assert.equal(A[screen](component(),{},groups).rows[0].doneText,"حضروا كلهم","an untouched roll means everyone came");
    const dates=fixture([]),draft=component(),modelForDay=()=>A[screen](draft,{},dates);
    let saved;
    const modelApi=global.MawaeidiLessonModel;
    dates.buildLesson=raw=>modelApi.normalizeLesson(raw);
    dates.lessonConflicts=lesson=>lesson.singleSession?.time==="08:15"?[{}]:[];
    dates.addLesson=async raw=>{
      saved=modelApi.normalizeLesson({...raw,id:"once-2026-12-10-0800-sample"});return saved;
    };
    dates.occurrences=key=>saved?state.datedOccurrencesForDate(key,[saved]):[];
    dates.lessons=()=>saved?[saved]:[];
    dates.answerAll=async list=>{
      for(const {o,a} of list)saved=state.lessonWithSessionStatus(saved,window.V2U.ctxOf(o),a?answers.write(a,saved).status:"automatic");
      return true;
    };
    modelForDay().xQaToggle();
    assert.equal(modelForDay().weeklySelected,"true");
    modelForDay().pickOnce();
    modelForDay().quickNameSet({target:{value:"حصة منفردة"}});
    modelForDay().quickTimeSet({target:{value:"08:15"}});
    await modelForDay().xQaSave();
    assert.match(draft.state.quickError,/الوقت ده فيه/);assert.equal(draft.state.quickAlt,"08:30","suggests the next free time");
    assert.equal(saved,undefined);
    modelForDay().quickTimeSet({target:{value:"08:00"}});
    await modelForDay().xQaSave();
    assert.deepEqual(saved.singleSession,{date:today,time:"08:00"});
    assert.equal(saved.schedules.length,0);
    assert.equal(modelForDay().rows.find(r=>r.isRow).phase,"ended");
    const [restored]=modelApi.parseScheduleBackupObject(JSON.parse(JSON.stringify([saved])));
    assert.deepEqual(restored.singleSession,saved.singleSession);
    const legacy={...saved};delete legacy.singleSession;
    assert.deepEqual(modelApi.normalizeLesson(legacy).singleSession,saved.singleSession);
    assert.throws(()=>modelApi.parseScheduleBackupObject([{id:"invalid",schedules:[],singleSession:{date:"2026-02-30",time:"12:00"}}]),/invalid_schedule/);
    modelForDay().nextWeek();
    assert.equal(modelForDay().addDate,addDays(today,7));
    assert.equal(modelForDay().noRows,true,"no weekly recurrence");
    await modelForDay().pendingList[0].present();
    assert.equal(modelForDay().pendingCount,0);
    assert.ok(modelForDay().allDone);
    await dates.undo();
    assert.equal(saved.sessionRecords.length,0);
    modelForDay().prevWeek();
    assert.equal(modelForDay().pendingCount,1);
    const sendToFriday=state.lessonWithSessionStatus(saved,{date:today,time:"08:00",kind:"base"},"rescheduled",friday,"10:30");
    assert.equal(state.datedOccurrencesForDate(friday,[sendToFriday])[0].time,"10:30");
    assert.ok(state.occurrenceIsInactive(state.datedOccurrencesForDate(today,[sendToFriday])[0]));
    assert.equal(state.datedOccurrencesForDate(addDays(friday,7),[sendToFriday]).length,0);
    const mix=fixture([]),teaching=occurrence("12:00",45),studying=occurrence("18:00",60);
    studying.lesson.type="learn";
    mix.occurrences=d=>d===friday?[teaching,studying]:[];
    const summary=A[screen](component(),{},mix);
    assert.equal(summary.restWeek[0].day,"بكرة");
    assert.equal(summary.days[4].load,"2");
    assert.match(summary.days[4].hint,/45 د تدريس/);
    assert.equal(summary.weekHours,"45 د");
    assert.equal(summary.weekLessons,"حصتين");
    const freeTime=A[screen](component(),{},fixture([occurrence("18:03")]));
    assert.equal(freeTime.rows[0].gap,"عندك 6 ساعات و33 دقيقة قبل الحصة القادمة");
    const booked=A[screen](component(),{},fixture([occurrence("18:03")],[{time:"15:00",date:today,title:"موعد"}]));
    assert.equal(booked.rows[0].gap,"");
    const lessons=[occurrence("12:00",180),occurrence("12:30",30),occurrence("15:30")];
    const gap=(events=[])=>A[screen](component(),{},fixture(lessons,events));
    assert.equal(gap().hasGap,false);
    lessons[2].time="17:00";
    assert.equal(gap().hasGap,true);
    const personal=gap([{time:"15:40",date:today,title:"كشف"},{time:"08:00",date:friday,title:"مكالمة"}]);
    assert.equal(personal.hasGap,false);
    assert.match(personal.restWeek[0].title,/مكالمة/);
    assert.notEqual(personal.days[4].dot,"transparent");
  }
  console.log("Home navigation, drafts, attendance, one-off lessons, group actions and free time passed.");
}
test().catch(e=>{console.error(e);process.exitCode=1});

// Each long mobile form needs an actual scrolling surface. These screens do
// not have their own list viewport like Home or the weekly calendar.
function bridgeStyle(screen){
  const window={};
  window.parent=window;
  let css;
  const document={
    createElement:()=>({textContent:""}),head:{appendChild(el){css=el.textContent}},
    addEventListener(){},write(){}
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("../v2/bridge.js"),"utf8"),{
    window,document,location:{pathname:"/v2/D-"+screen+".dc.html"},
    MutationObserver:class{observe(){}}
  });
  return css;
}
for(const name of ["month","lesson-form","student-profile","att-report","reminders","trash","backup"]){
  assert.match(bridgeStyle(name),/#v2root\.v2fixed\{overflow-y:auto!important/);
}
assert.match(bridgeStyle("lesson-form"),/\.lesson-save\{position:fixed/);
assert.match(fs.readFileSync(require.resolve("../v2/D-lesson-form.dc.html"),"utf8"),/class="lesson-save"/);
for(const name of ["home","week","desktop","desk-month"]){
  assert.doesNotMatch(bridgeStyle(name),/#v2root\.v2fixed\{overflow-y:auto!important/);
}
