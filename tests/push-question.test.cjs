"use strict";
// «اتاخدت؟» في الإشعار: الزرارين بيوصلوا للموقع المفتوح من غير تحديث، أو في رابط الفتح، والإجابة بتتسجل مرة واحدة ولصاحبها بس
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8"),tick=(ms=0)=>new Promise(done=>setTimeout(done,ms));
const plain=x=>JSON.parse(JSON.stringify(x));
const scope="https://site.test/app/",one={k:"one",u:"u1",l:"sara",d:"2027-01-02",t:"18:00"},day={k:"day",u:"u1",d:"2027-01-02",t:"21:30"};

// ===== عامل الخدمة =====
function worker({windows=[],timeout}={}){
  const on={},shown=[],opened=[];
  const self={location:{origin:"https://site.test"},addEventListener:(name,fn)=>{on[name]=fn},
    registration:{scope,showNotification:async(title,options)=>{shown.push({title,...options,open:true,close(){this.open=false}})},getNotifications:async()=>shown.filter(n=>n.open)},
    clients:{matchAll:async()=>windows,openWindow:async url=>{opened.push(url);return {}}}};
  const context=vm.createContext({self,caches:{},fetch:()=>{},URL,URLSearchParams,MessageChannel:class{constructor(){const a={},b={postMessage:data=>setTimeout(()=>a.onmessage?.({data}))};this.port1=a;this.port2=b}},
    setTimeout:(fn,ms)=>setTimeout(fn,ms>1000&&timeout?timeout:ms),clearTimeout,console,Response});
  vm.runInContext(read("sw.js"),context);
  const fire=async(name,event)=>{let wait=null;on[name]({...event,waitUntil:p=>{wait=p}});await wait};
  return {shown,opened,push:data=>fire("push",{data:{json:()=>data,text:()=>""}}),
    click:(notification,action="")=>fire("notificationclick",{action,notification})};
}
const page=(url,answers,more={})=>({url,focused:false,visibilityState:"hidden",log:[],async focus(){this.log.push("focus");return this},
  async navigate(to){if(more.stuck)throw new Error("uncontrolled");this.log.push("navigate "+to)},
  postMessage(message,[port]){this.log.push(message.type+" "+message.search);if(answers)port.postMessage("ok")},...more});

(async()=>{
  // السؤال بيظهر بزرارينه، والتنبيهات التانية زي ما هي
  let sw=worker();
  const actions=[{action:"yes",title:"أيوه، اتدرست"},{action:"no",title:"لأ"}];
  await sw.push({title:"حصة سارة خلصت",body:"اتاخدت؟",url:scope,tag:"a",ask:one,actions});
  await sw.push({title:"حصة بعد ساعة",body:"سارة",url:scope,tag:"b"});
  assert.deepEqual(plain(sw.shown.map(n=>n.actions.map(a=>a.title))),[["أيوه، اتدرست","لأ"],["فتح الجدول"]]);
  assert.deepEqual(plain(sw.shown.map(n=>n.data.ask||null)),[one,null]);
  // سؤال آخر اليوم بيلم أسئلة نفس اليوم بس
  await sw.push({title:"حصة قديمة",tag:"c",ask:{...one,d:"2027-01-01"},actions});
  await sw.push({title:"حصتين لسه ما اتسجلوش النهارده",tag:"d",ask:day,actions:[{action:"all",title:"كلهم اتدرسوا"},{action:"list",title:"أفتحهم"}]});
  assert.deepEqual(sw.shown.map(n=>n.open),[false,true,true,true]);

  // الموقع مقفول: بيتفتح ومعاه الإجابة
  await sw.click(sw.shown[0],"yes");await sw.click(sw.shown[0],"no");await sw.click(sw.shown[0]);await sw.click(sw.shown[3],"all");await sw.click(sw.shown[3]);
  assert.deepEqual(sw.opened.map(url=>new URL(url).searchParams.get("ask")),["yes","no","open","all","list"]);
  assert.equal(sw.opened[0],scope+"?ask=yes&u=u1&l=sara&d=2027-01-02&t=18%3A00");
  await sw.click(sw.shown[1]);assert.equal(sw.opened.at(-1),scope,"a plain reminder opens the site only");

  // الموقع مفتوح: بياخد الإجابة من غير تحديث. لوحة الإدارة وحساب حد تاني مش بيتلمسوا
  const admin=page(scope+"admin.html",true,{focused:true}),view=page(scope+"index.html?view=abc",true,{focused:true}),back=page(scope,true),front=page(scope+"?source=pwa",true,{visibilityState:"visible"});
  sw=worker({windows:[admin,view,back,front]});await sw.push({title:"س",tag:"a",ask:one,actions});await sw.click(sw.shown[0],"yes");
  assert.deepEqual(front.log,["focus","mawaeidi-ask ?ask=yes&u=u1&l=sara&d=2027-01-02&t=18%3A00"]);assert.deepEqual([admin.log,view.log,back.log,sw.opened],[[],[],[],[]]);
  // نسخة قديمة ما بتردش: الرابط بيتفتح فيها، ولو مش ممكن فشاشة جديدة
  const old=page(scope,false);sw=worker({windows:[old],timeout:5});await sw.push({title:"س",tag:"a",ask:one,actions});await sw.click(sw.shown[0],"no");
  assert.equal(old.log.at(-1),"navigate "+scope+"?ask=no&u=u1&l=sara&d=2027-01-02&t=18%3A00");
  const stuck=page(scope,false,{stuck:true});sw=worker({windows:[stuck],timeout:5});await sw.push({title:"س",tag:"a",ask:one,actions});await sw.click(sw.shown[0],"no");
  assert.equal(sw.opened.length,1);

  // ===== الموقع نفسه =====
  const host=read("v2/host.js"),from=host.indexOf("  // ===== الإشعار بيسأل «اتاخدت؟»"),code=host.slice(from,host.indexOf("  function adminReturn(){",from));
  for(const f of ["schedule-time","lesson-model","session-state"])require("../"+f+".js");
  const S=globalThis.MawaeidiSessionState,N=globalThis.MawaeidiLessonModel.normalizeLesson;
  const slot=(time,more)=>({day:"السبت",time,...more});
  const list=()=>[N({id:"sara",name:"سارة",type:"teach",duration:60,schedules:[slot("18:00")]}),N({id:"g11",name:"مجموعة 11",type:"teach",studentType:"group",duration:60,schedules:[slot("19:30",{duration:90})]}),
    N({id:"late",name:"جون",type:"teach",duration:60,schedules:[slot("21:00")]}),N({id:"learn",name:"أنا",type:"learn",duration:60,schedules:[slot("18:00")]})];
  function site({search="",user="u1",viewing=false,lessons=list()}={}){
    const log=[],address=[],notes=[],listeners={};
    const U={waits:(H,o)=>o.lesson.type==="teach"&&S.occurrenceRawStatus(o)==="default",answerText:(H,o)=>"متسجلة "+o.lesson.name,
      recordTaught:(H,rows)=>{log.push("taught "+rows.map(o=>o.lesson.id).join())},openMiss:(H,o)=>{log.push("miss "+o.lesson.id)},openStatus:(H,o)=>()=>{log.push("open "+o.lesson.id)}};
    const env={log,U,lessons,user,viewing,search,address,notes,listeners};
    const api=new Function("env","S",`
      const VIEWING=env.viewing,location={search:env.search,pathname:"/app/"},history={replaceState:(a,b,url)=>env.address.push(url)},TRANSIENT=new Set(["splash"]);
      const navigator={serviceWorker:{addEventListener:(name,fn)=>{env.listeners[name]=fn}}},serviceWorkerRegistration={getNotifications:async()=>env.notes},window={MawaeidiV2:{}};
      const TIME_RE=/^(?:[01]\\d|2[0-3]):[0-5]\\d$/,validDateKey=x=>/^\\d{4}-\\d\\d-\\d\\d$/.test(x),occurrenceRawStatus=S.occurrenceRawStatus;
      let lessons=env.lessons,currentUser={id:env.user},cloudReady=true,shown=true,inLegacy=false,current="splash";const frame={contentWindow:{V2U:env.U}},enabled=()=>true;
      const datedOccurrencesForDate=S.datedOccurrencesForDate,awaiting=o=>S.occurrenceRawStatus(o)==="default",go=name=>env.log.push("go "+name),flash=text=>env.log.push("flash "+text);
      ${code}
      return {run:name=>{if(name)current=name;runAsked()},tidyQuestions,pending:()=>asked,lessons:x=>{lessons=x}};
    `)(env,S);
    return {...api,...env};
  }
  const link=q=>"?"+new URLSearchParams(q);
  const ask=(answer,more)=>link({ask:answer,u:"u1",l:"sara",d:"2027-01-02",t:"18:00",...more});
  // بتستنى لحد ما صفحة تظهر، والرابط بيتنضف، وبتتنفذ مرة واحدة
  let web=site({search:ask("yes")});assert.deepEqual(web.address,["/app/"]);web.run();assert.deepEqual(web.log,[],"not over the opening animation");
  web.run("home");web.run("home");assert.deepEqual(web.log,["taught sara"]);
  for(const [answer,want] of [["no","miss sara"],["open","open sara"]]){web=site({search:ask(answer)});web.run("home");assert.deepEqual(web.log,[want])}
  // آخر اليوم: اللي خلص لحد ساعة السؤال بس، ومن غير حصص التعلّم
  web=site({search:ask("all",{l:"",t:"21:30"})});web.run("home");assert.deepEqual(web.log,["taught sara,g11"]);
  web=site({search:ask("list",{l:"",t:"21:30"})});web.run("home");assert.deepEqual(web.log,["go attendance"]);
  // اتسجلت من جهاز تاني
  const done=(status,id="sara")=>list().map(l=>l.id===id?N({...l,sessionRecords:[{kind:"base",date:"2027-01-02",time:"18:00",status}]}):l);
  web=site({search:ask("yes"),lessons:done("completed")});web.run("home");assert.deepEqual(web.log,["flash متسجلة سارة"]);
  web=site({search:ask("yes"),lessons:done("cancelled_unpaid")});web.run("home");assert.deepEqual(web.log,["open sara"],"never overwrites another answer");
  web=site({search:ask("yes",{l:"gone"})});web.run("home");assert.deepEqual(web.log,["flash الحصة دي ما بقتش في الجدول."]);
  // حساب تاني، أو «ادخل حسابه»، أو رابط ملخبط: ولا حاجة بتتسجل
  web=site({search:ask("yes"),user:"u2"});web.run("home");assert.deepEqual([web.log,web.pending()],[[],null]);
  web=site({search:ask("yes"),viewing:true});web.run("home");assert.deepEqual(web.log,[]);assert.equal(web.listeners.message,undefined);
  for(const bad of [ask("delete"),ask("yes",{d:"x"}),ask("yes",{t:"99:00"}),ask("yes",{l:"<b>"}),link({ask:"yes"})]){web=site({search:bad});web.run("home");assert.deepEqual(web.log,[],bad)}
  // الموقع مفتوح: الرسالة بتترد عليها وبتتنفذ على طول
  web=site();web.run("home");const replies=[];
  web.listeners.message({data:{type:"mawaeidi-ask",search:ask("yes")},ports:[{postMessage:x=>replies.push(x)}]});web.listeners.message({data:{type:"other"}});
  assert.deepEqual([web.log,replies],[["taught sara"],["ok"]]);
  // اللي اتجاوب عليه إشعاره بيتشال، والباقي بيفضل
  const note=q=>({data:{ask:q},open:true,close(){this.open=false}});
  web=site({lessons:done("completed")});web.notes.push(note(one),note({...one,l:"g11",t:"19:30"}),note(day),note({...one,u:"u2"}),{data:{},open:true});
  await web.tidyQuestions();assert.deepEqual(web.notes.map(n=>n.open),[false,true,true,true,true]);
  await tick();console.log("Push questions passed.");
})().catch(error=>{console.error(error);process.exitCode=1});
