"use strict";
// باقي الشاشات: التنبيهات، الموعد الشخصي (ومعاه حفظ المواعيد من غير نافذة)، عرض الجدول، وتعارض الحفظ.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const window={MawaeidiEvents:require("../events.js")};
const context={window,console,setTimeout,clearTimeout,Intl,Date,queueMicrotask,localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),context);
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/rest.js"),"utf8"),context);
const A=window.V2A;
const same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const tick=()=>new Promise(done=>setImmediate(done));
const component=(state={})=>({state,setState(patch){this.state=Object.assign({},this.state,patch)}});
const ev={preventDefault(){}};
const input=v=>({target:{value:v}});

let ns={ready:false,enabled:false,permission:"default",leads:[10]},prefs={kind:"all",time:"full",canc:true},conflict=null;
const events=[{id:"e1",title:"دكتور",date:"2026-12-22",time:"19:00",location:"",meeting_url:"",notes:"",reminder_leads:[60],revision:1}];
const calls={go:[],back:0,enable:[],disable:0,leads:[],save:[],remove:[],dl:0,reload:0,later:0};
let ringing=false;
const H={ready:()=>true,params:()=>H.p||{},go:(n,p)=>calls.go.push([n,p||{}]),back:()=>calls.back++,today:()=>"2026-12-17",
  notifState:()=>ns,leadOptions:()=>[5,10,15,30,60],
  notifEnable:async l=>{calls.enable.push(l);return {ok:true}},notifDisable:async()=>{calls.disable++;return {ok:true}},
  alarmOn:()=>!!(ns&&ns.ready)||ringing,alarmSwitch:async(on,l)=>{if(!on){ringing=false;return ns&&ns.ready?H.notifDisable():{ok:true}}ringing=true;const r=await H.notifEnable(l);return {ok:true,full:r.ok,text:r.text}},
  notifSaveLeads:async l=>{calls.leads.push(l);return {ok:true,saved:true}},testNotification:async()=>"ok",notifTestServer:async()=>({ok:false,text:"لسه مجرّب"}),
  eventFind:id=>events.find(e=>e.id===id)||null,eventSave:async(id,d)=>{calls.save.push([id,d]);return d.title==="x"?{ok:false,text:"مشكلة"}:{ok:true}},
  eventRemove:async id=>{calls.remove.push(id);return {ok:true}},instant:(d,t)=>Date.parse(d+"T"+t+":00+02:00"),
  weekPrefs:()=>Object.assign({},prefs),setWeekPrefs:p=>{prefs=Object.assign({},prefs,p);return prefs},
  conflictInfo:()=>conflict,conflictDownload:()=>{calls.dl++;conflict.downloaded=true;return true},conflictReload:async()=>{calls.reload++;conflict=null;return true},conflictLater:()=>calls.later++};
const view=(name,c)=>A[name](c,{},H);

(async()=>{
  // التنبيهات: التفعيل بالمواعيد المختارة، ولازم من 1 لـ 5
  let c=component(),v=view("notif-settings",c);
  assert.equal(v.onStr,"false");assert.equal(v.blocked,true);assert.equal(v.testOff,"true");
  const lead=text=>view("notif-settings",c).rmChips.find(x=>x.l.replace("✓ ","")===text);
  assert.equal(v.rmModes.length,0);assert.equal(v.rmCustom,true);assert.equal(lead("قبلها بـ10 دقايق").on,"true");
  lead("قبلها بـ10 دقايق").pick();assert.match(view("notif-settings",c).rmErr,/واحد على الأقل/);
  lead("قبلها بساعة").pick();await tick();same(calls.leads.pop(),[60,10]);
  // أي وقت تاني: دقايق أو ساعات، لحد 5 تنبيهات
  const custom=(n,unit)=>{view("notif-settings",c).rmOpen();view("notif-settings",c).rmUnits[unit].pick();view("notif-settings",c).rmNSet(input(n));view("notif-settings",c).rmAdd()};
  custom("80",0);await tick();same(calls.leads.pop(),[80,60,10]);assert.equal(lead("قبلها بساعة و20 دقيقة").on,"true");
  custom("25",1);assert.match(view("notif-settings",c).rmErr,/من 1 لـ 24/);
  custom("3",1);await tick();same(calls.leads.pop(),[180,80,60,10]);assert.equal(lead("قبلها بـ3 ساعات").on,"true");
  lead("في ميعادها").pick();await tick();same(calls.leads.pop(),[180,80,60,10,0]);
  lead("قبلها بـ5 دقايق").pick();assert.match(view("notif-settings",c).rmErr,/5 تنبيهات/);
  v=view("notif-settings",c);
  v.flip(ev);await tick();same(calls.enable.pop(),[180,80,60,10,0]);
  // المتصفح مانع الإشعارات: المنبه شغال وانت فاتح الموقع بس، والسبب مكتوب
  ns={...ns,permission:"denied"};v=view("notif-settings",c);
  assert.equal(v.onStr,"true");assert.equal(v.half,true);assert.equal(v.halfCan,false);assert.match(v.halfText,/حاظر/);assert.equal(v.testOff,"true");
  v.flip(ev);await tick();assert.equal(view("notif-settings",c).onStr,"false");assert.equal(calls.disable,0);
  ns={ready:true,enabled:true,permission:"granted",leads:[5,10,60]};c=component();v=view("notif-settings",c);
  assert.equal(v.onStr,"true");assert.equal(v.testOff,"false");assert.equal(v.props[0].state,"شغال");
  v.testServer(ev);await tick();v=view("notif-settings",c);assert.equal(v.msg,"لسه مجرّب");
  v.flip(ev);await tick();assert.equal(calls.disable,1);

  // الموعد الشخصي: جديد بالتاريخ اللي جاي منه، وتعديل وحذف بخطوتين
  H.p={d:"2026-12-25",t:"10:30"};c=component();v=view("event-editor",c);await tick();v=view("event-editor",c);
  assert.equal(v.isEdit,false);assert.equal(v.f_date,"2026-12-25");assert.equal(v.f_time,"10:30");
  v.save(ev);v=view("event-editor",c);assert.equal(v.msg,"اكتب عنوان الموعد.");
  v.set_title(input("مؤتمر"));v=view("event-editor",c);v.reminds[1].pick(ev);v=view("event-editor",c);
  v.save(ev);await tick();
  const [sid,saved]=calls.save.pop();assert.equal(sid,"");assert.equal(saved.title,"مؤتمر");same(saved.reminder_leads,[1440,0,60]);assert.equal(calls.back,1);
  H.p={id:"e1"};c=component();v=view("event-editor",c);await tick();v=view("event-editor",c);
  assert.equal(v.isEdit,true);assert.equal(v.f_title,"دكتور");assert.equal(v.reminds[1].sel,"true");
  v.set_title(input("x"));v=view("event-editor",c);v.save(ev);await tick();v=view("event-editor",c);assert.equal(v.msg,"مشكلة");
  v.del(ev);assert.equal(calls.remove.length,0);view("event-editor",c).del(ev);await tick();same(calls.remove,["e1"]);clearTimeout(c.__da);

  // عرض الجدول: الاختيارات بتتحفظ
  c=component();v=view("week-settings",c);assert.equal(v.groups.length,1);
  v.groups[0].opts[1].pick(ev);assert.equal(prefs.time,"compact");
  v.flipCanc(ev);assert.equal(prefs.canc,false);v.done(ev);assert.equal(calls.back,3);

  // التعارض: التحميل قبل جلب آخر جدول
  conflict={failure:"",downloaded:false,count:3};c=component();v=view("sync-conflict",c);
  assert.match(v.title,/جهاز تاني/);assert.equal(v.reloadOff,"true");assert.match(v.draftText,/3 حصص/);
  v.download(ev);v=view("sync-conflict",c);assert.equal(v.reloadOff,"false");
  v.reload(ev);await tick();await tick();same(calls.go.pop(),["home",{}]);
  conflict={failure:"timeout",downloaded:false,count:1};v=view("sync-conflict",component());assert.match(v.title,/مش متأكدين/);
  v.later(ev);assert.equal(calls.later,1);

  // حفظ الموعد من غير نافذة: نفس التحقق، وحماية النسخة عند التعديل
  const log=[];
  const table={select(){return chain(null)},upsert(row){log.push(["upsert",row]);return chain({...row,revision:1})},update(row){log.push(["update",row]);return chain(null)},delete(){log.push(["delete"]);return chain({id:"x"})}};
  function chain(row){const q={eq(){return q},select(){return q},order(){return q},range(){return Promise.resolve({data:[],error:null})},maybeSingle:async()=>({data:row,error:null})};return q}
  const cloud={from:()=>table};
  globalThis.document={getElementById:()=>null};
  const ws=require("../events.js").create({cloud,account:()=>"u1",wallTime:(d,t)=>new Date(d+"T"+t+":00+02:00"),dateLabel:x=>x,timeLabel:x=>x,openDialog(){},closeDialog(){},onChange(){}});
  let r=await ws.save(null,{title:"",date:"2026-12-22",time:"19:00"});assert.equal(r.ok,false);
  r=await ws.save(null,{title:"محاضرة",date:"2026-12-22",time:"19:00",meeting_url:"javascript:alert(1)"});assert.match(r.text,/https/);
  r=await ws.save(null,{title:"محاضرة",date:"2026-12-22",time:"19:00",meeting_url:"https://zoom.us/j/1",reminder_leads:[0,99]});
  assert.equal(r.ok,true);const row=log.find(x=>x[0]==="upsert")[1];same(row.reminder_leads,[0]);assert.equal(row.starts_at,"2026-12-22T17:00:00.000Z");
  r=await ws.save({id:"e9",revision:4},{title:"تعديل",date:"2026-12-22",time:"19:00"});assert.equal(r.stale,true);
  console.log("✓ V2 rest screens: notifications, personal event editor and save API, week view settings, save conflict passed.");
})().catch(error=>{console.error(error);process.exit(1)});
