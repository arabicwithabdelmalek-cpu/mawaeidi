"use strict";
// شاشات الإدارة الجديدة: اللوحة بالفترة والأجهزة، تفاصيل العضو، وكلمة المرور ورابط الاستعادة.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const report=require("../admin-device-report.js");
const window={};
// ساعة ثابتة (الضهر بتوقيت القاهرة) عشان الاختبار ما يفشلش لو اشتغل بعد نص الليل بتوقيت مصر
const FIXED_NOW=Date.UTC(2026,11,15,10,0,0);
class FixedDate extends Date{constructor(...a){super(...(a.length?a:[FIXED_NOW]))}static now(){return FIXED_NOW}}
const context={window,console,setTimeout,clearTimeout,Intl,Date:FixedDate,queueMicrotask};
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),context);
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/admin.js"),"utf8"),context);
const A=window.V2A;
const same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const tick=()=>new Promise(done=>setImmediate(done));
const component=(state={})=>({state,setState(patch){this.state=Object.assign({},this.state,patch)}});
const ev={preventDefault(){},stopPropagation(){}};

const now=FIXED_NOW,iso=ms=>new Date(ms).toISOString(),day=86400000;
const users=[{id:"me",name:"عبد الملك",email:"me@example.com",created_at:iso(now-200*day)},
  {id:"sara",name:"سارة أحمد",email:"sara@example.com",created_at:iso(now-90*day)},
  {id:"boss2",name:"مدير تاني",email:"boss@example.com",created_at:iso(now-80*day)}];
const sessions=[];
for(let i=0;i<20;i++)sessions.push({user_id:"sara",started_at:iso(now-i*day-3600e3),last_seen_at:iso(now-i*day-3000e3),active_seconds:600,client_type:i%2?"web":"android",app_version:"2.0.0-beta.27"});
sessions.push({user_id:"me",started_at:iso(now-1800e3),last_seen_at:iso(now-60e3),active_seconds:1200,client_type:"web"});
const calls={go:[],acc:[],saved:[],copied:[],back:0,preview:0,files:[],pvs:[]};
const H={
  ready:()=>true,isAdmin:()=>true,user:()=>({id:"me"}),params:()=>H.p||{},
  adminUsage:()=>({uid:"me",ok:true,at:now,users,sessions}),
  adminList:()=>({ok:true,data:users.map(u=>Object.assign({},u,{is_owner:u.id==="me",is_admin:u.id!=="sara"}))}),
  adminVersions:()=>({ok:true,data:[{user_id:"sara",client_type:"android",last_seen_at:iso(now-3600e3),app_version:"2.0.0-beta.27"},{user_id:"sara",client_type:"web",last_seen_at:iso(now-2*day),app_version:""}]}),
  adminSaved:()=>({ok:true,data:[{user_id:"sara",password:"Old-pass-123",note:"تجربة",updated_at:iso(now-7*day)}]}),
  adminPasswordChanges:()=>({ok:true,data:[{user_id:"sara",changed_at:iso(now-day)}]}),
  adminHistory:()=>({ok:true,data:[{target_email:"sara@example.com",reason:"معاينة إدارية من لوحة إدارة الحسابات",created_at:iso(now-day)},{target_email:"x@example.com",reason:"r",created_at:iso(now)}]}),
  adminPreview:async id=>{calls.preview++;return {readonly:true,user:{id},lessons_count:2,students_count:1,lessons:[{name:"ليلى",type:"teach",platform:"Zoom",schedules:[{day:"الأحد",time:"17:00"},{day:"السبت",time:"09:30"}]}],students:[{name:"كريم",status:"paused",level:"مبتدئ",country:"مصر"}],clock:null}},
  adminAccounts:async p=>{calls.acc.push(p);if(p.action==="reset_link")return {ok:true,link:"https://mawaeidi.online/?type=recovery&token=t",expires_in:86400};if(p.password==="Leaked-pass-1")throw new Error("password_pwned");return {ok:true}},
  adminSavePassword:async(id,pw)=>{calls.saved.push([id,pw]);return true},adminForget:()=>{},
  deviceReport:()=>report,latestApk:()=>"2.0.0-beta.30",checkLatestApk:async()=>"2.0.0-beta.30",
  copyText:async t=>{calls.copied.push(t);return true},downloadFile:(t,n)=>{calls.files.push(n);return true},
  go:(n,p)=>calls.go.push([n,p||{}]),back:()=>calls.back++,openAdminOld:()=>calls.go.push(["old",{}]),oldUI:()=>{},
  apkInfo:()=>({version:""}),zoneEntry:()=>null,
  previewStart:async(id,screen)=>{calls.pvs.push([id,screen===undefined?null:screen]);return true}
};
const view=(name,c)=>A[name](c,{},H);

(async()=>{
  // اللوحة: الفترة بتغيّر الأرقام، والأجهزة من نفس تقرير admin.html
  const c=component();
  let v=view("admin",c);
  assert.equal(v.periods.length,4);assert.equal(v.periods[2].sel,"true");
  const visits30=v.stats[2].v;
  assert.equal(visits30,"21");
  v.periods[0].pick(ev);v=view("admin",c);
  assert.equal(v.stats[2].v,"2");
  assert.equal(v.users[0].r,"أنت · مدير");
  v.users[1].open(ev);same(calls.go.pop(),["admin-member",{id:"sara"}]);
  // البحث في الحسابات، والإحصائيات في صفحة لوحدها
  assert.equal(v.userCount,"3 حسابات");
  v.qSet({target:{value:"SARA"}});v=view("admin",c);assert.equal(v.users.length,1);assert.equal(v.users[0].n,"سارة أحمد");
  v.qSet({target:{value:"zzz"}});v=view("admin",c);assert.equal(v.users.length,0);assert.equal(v.hasNote,true);
  v.qSet({target:{value:""}});v=view("admin",c);
  v.openStats(ev);same(calls.go.pop(),["admin-stats",{}]);
  assert.equal(view("desk-admin-stats",component()).stats.length,4);
  const outdated=v.devs.find(d=>d.who==="سارة أحمد"&&d.a==="تطبيق Android");
  assert.equal(outdated.c,"محتاج تحديث");
  v.exportCsv(ev);assert.match(calls.files.pop(),/^mawaeidi-usage-/);
  // إنشاء حساب: التحقق قبل الإرسال، وأخطاء السيرفر بالعربي
  v.xNewToggle(ev);v=view("admin",c);assert.equal(v.xNewOpen,true);
  v.nEmailSet({target:{value:"new@example.com"}});v.nPwSet({target:{value:"short"}});
  view("admin",c).xNewSave(ev);assert.match(c.state.nErr,/10 حروف/);
  v=view("admin",c);v.nPwSet({target:{value:"Leaked-pass-1"}});view("admin",c).xNewSave(ev);await tick();
  assert.match(c.state.nErr,/تسريبات/);
  v=view("admin",c);v.nPwSet({target:{value:"Good-pass-123"}});view("admin",c).xNewSave(ev);await tick();
  same(calls.acc.pop(),{action:"create",email:"new@example.com",name:"",password:"Good-pass-123"});
  assert.equal(c.state.xNewOpen,false);

  // كروت الحسابات: فلاتر، «ادخل حسابه» على طول للأعضاء بس، وحسابك في الآخر
  let cv=view("admin",component());
  same(cv.filters.map(f=>f.l),["الكل","نشطين الأسبوع ده","ما فتحوش من أسبوع","محتاجين تحديث"]);
  same(cv.cards.map(x=>x.n),["سارة أحمد","مدير تاني","عبد الملك"]);
  assert.equal(cv.cards[0].upd,true);assert.equal(cv.cards[0].canEnter,true);assert.equal(cv.cards[1].canEnter,false);assert.equal(cv.cards[2].role,"إنت");
  assert.match(cv.countLine,/3 حسابات/);
  const cc=component();cv=view("admin",cc);cv.filters[2].pick(ev);cv=view("admin",cc);same(cv.cards.map(x=>x.n),["مدير تاني"]);
  cv.cards[0].enter(ev);await tick();assert.equal(calls.pvs.length,0);
  cv=view("admin",component());cv.cards[0].enter(ev);await tick();await tick();same(calls.pvs.pop(),["sara",null]);
  cv.cards[0].open(ev);same(calls.go.pop(),["admin-member",{id:"sara"}]);

  // المفضلة وترتيب المدير: المفضلة فوق دايمًا، والترتيب المحفوظ، والحساب الجديد بعد المترتبين
  let board={order:[],fav:[],sort:"recent"},saves=0;
  H.adminBoard=()=>board;H.adminBoardSet=async p=>{saves++;board=Object.assign({},board,p);return true};
  const bc=component();cv=view("admin",bc);assert.equal(cv.groups.length,1);assert.equal(cv.groups[0].hasT,false);
  cv.cards[1].star(ev);cv=view("admin",bc);
  same(cv.groups.map(g=>[g.k,g.cards.map(x=>x.n)]),[["fav",["مدير تاني"]],["rest",["سارة أحمد","عبد الملك"]]]);
  assert.equal(cv.cards[0].favS,"true");assert.equal(board.sort,"recent");
  cv.arrange(ev);cv=view("admin",bc);assert.equal(cv.arranging,true);assert.equal(cv.browsing,false);
  same(cv.zones.map(z=>z.rows.map(x=>x.id)),[["boss2"],["sara","me"]]);
  cv.zones[1].rows[0].up(ev);assert.equal(saves,1,"the first row cannot go higher");
  cv.zones[1].rows[1].up(ev);cv=view("admin",bc);
  same(board,{order:["boss2","me","sara"],fav:["boss2"],sort:"manual"});same(cv.zones[1].rows.map(x=>x.id),["me","sara"]);
  cv.arrangeDone(ev);cv=view("admin",bc);assert.equal(cv.sortBy,"manual");same(cv.cards.map(x=>x.id),["boss2","me","sara"]);
  board=Object.assign({},board,{order:["sara"],fav:["gone"]});same(view("admin",bc).cards.map(x=>x.id),["sara","boss2","me"]);
  cv.sortSet({target:{value:"name"}});same(view("admin",bc).cards.map(x=>x.id),["sara","me","boss2"]);
  cv.sortSet({target:{value:"bad"}});assert.equal(board.sort,"name");
  H.adminBoardSet=async()=>false;view("admin",bc).cards[0].star(ev);await tick();assert.match(bc.state.x_toast,/الجهاز ده بس/);
  delete H.adminBoard;delete H.adminBoardSet;

  // تفاصيل العضو: زرار واحد «ادخل حسابه» بيفتح موقعه كله للقراية بس، والباقي أقسام
  H.p={id:"sara"};
  const m=component();
  let mv=view("desk-admin-member",m);
  assert.equal(mv.name,"سارة أحمد");assert.equal(mv.role,"عضو");assert.equal(mv.canDelete,true);
  assert.equal(mv.canEnter,true);assert.equal(mv.enterLabel,"ادخل حسابه");assert.equal(calls.preview,0);
  mv.enter(ev);await tick();await tick();same(calls.pvs.pop(),["sara",null]);
  // عدد الحصص والطلاب بيتجاب لوحده أول ما الصفحة تفتح (مرة واحدة بس)
  await tick();mv=view("desk-admin-member",m);assert.equal(calls.preview,1);assert.match(mv.countsLine,/حصتين/);
  view("desk-admin-member",m);await tick();assert.equal(calls.preview,1);
  assert.equal(mv.secDev,false);mv.flipDev(ev);mv=view("desk-admin-member",m);assert.equal(mv.secDev,true);
  assert.equal(mv.devices[0].c,"محتاج تحديث");assert.match(mv.devSummary,/محتاج تحديث على Android/);
  // كلمة المرور المحفوظة: مخفية لحد ما تدوس إظهار، وبتقول إنها قديمة
  mv.flipPass(ev);mv=view("desk-admin-member",m);assert.equal(mv.secPass,true);assert.equal(mv.secDev,false);
  assert.equal(mv.passText,"••••••••••");assert.equal(mv.passStale,true);assert.match(mv.passSummary,/قديمة/);
  mv.flipShow(ev);mv=view("desk-admin-member",m);assert.equal(mv.passText,"Old-pass-123");
  mv.copyPass(ev);await tick();assert.equal(calls.copied.pop(),"Old-pass-123");
  // سجل الدخول بيعدّ «ادخل حسابه» بس، مش فتحة الصفحة
  assert.equal(mv.log.length,0);assert.equal(mv.hasLogNote,true);
  H.p={id:"sara",tab:"devices"};assert.equal(view("admin-member",component()).secDev,true);H.p={id:"sara"};
  // الحذف: مقفول لحد ما البريد يطابق و«أفهم» تتعلّم
  calls.acc.length=0;mv.delToggle(ev);mv=view("desk-admin-member",m);mv.delGo(ev);await tick();
  assert.equal(calls.acc.length,0);
  mv.delEmailSet({target:{value:"SARA@example.com"}});view("desk-admin-member",m).ackToggle(ev);
  view("desk-admin-member",m).delGo(ev);await tick();
  same(calls.acc.pop(),{action:"delete",user_id:"sara",confirm_email:"sara@example.com",confirm_phrase:"حذف نهائي"});
  assert.equal(calls.back,1);
  // مدير تاني: مفيش حذف ولا تغيير كلمة مرور
  H.p={id:"boss2"};const b=component();const bv=view("admin-member",b);
  assert.equal(bv.canDelete,false);bv.newPass(ev);assert.equal(calls.go.length,0);assert.match(b.state.x_toast,/مدير تاني/);
  assert.equal(bv.canEnter,false);bv.enter(ev);await tick();assert.equal(calls.pvs.length,0);assert.match(b.state.x_toast,/المديرين التانيين/);
  H.p={id:"me"};const meV=view("admin-member",component());assert.equal(meV.canEnter,false);assert.equal(meV.isMine,true);
  H.p={id:"sara"};view("admin-member",component()).newPass(ev);same(calls.go.pop(),["admin-password",{id:"sara",tab:"pw"}]);

  // كلمة مرور جديدة: بتظهر مرة واحدة، وبتتحفظ مع الحساب لو الاختيار متعلّم
  H.p={id:"sara",tab:"pw"};
  const p=component();let pv=view("admin-password",p);
  assert.equal(pv.title,"دخول سارة أحمد");assert.equal(pv.pwForm,true);
  pv.pwSet({target:{value:"New-pass-1234"}});view("admin-password",p).save(ev);await tick();
  same(calls.acc.pop(),{action:"set_password",user_id:"sara",password:"New-pass-1234"});
  pv=view("admin-password",p);assert.equal(pv.pwDone,true);assert.equal(pv.donePw,"New-pass-1234");assert.equal(p.state.pw,"");
  pv.finish(ev);await tick();
  same(calls.saved.pop(),["sara","New-pass-1234"]);assert.equal(view("admin-password",p).donePw,"");
  // رابط الاستعادة
  H.p={id:"sara",tab:"link"};const l=component();view("admin-password",l);await tick();await tick();
  const lv=view("admin-password",l);
  assert.equal(lv.link,"https://mawaeidi.online/?type=recovery&token=t");assert.match(lv.linkHelp,/يوم/);
  lv.copyLink(ev);await tick();assert.equal(calls.copied.pop(),lv.link);

  // الموبايل: كل صف بيفتح تفاصيل صاحبه، والحذف بيختار من الحسابات العادية بس
  const mm=component();const mo=view("admin-m",mm);
  assert.equal(mo.delUsers.length,1);assert.equal(mo.delUsers[0].id,"sara");
  mo.users.find(u=>u.id==="sara").details(ev);same(calls.go.pop(),["admin-member",{id:"sara"}]);
  mo.openStats(ev);same(calls.go.pop(),["admin-stats",{}]);
  mo.qSet({target:{value:"سارة"}});assert.equal(view("admin-m",mm).users.length,1);
    // كل الحسابات والزيارات والمعاينات (بدل الصفحة القديمة)
  H.p={tab:"users"};let ac=component(),av=view("admin-activity",ac);
  assert.equal(av.tabs.length,4);assert.equal(av.tabs[0].sel,"true");assert.equal(av.rows[0].a,"عبد الملك (إنت)");
  av.qSet({target:{value:"sara"}});av=view("admin-activity",ac);assert.equal(av.rows.length,1);
  av.rows[0].open(ev);same(calls.go.pop(),["admin-member",{id:"sara"}]);
  av.tabs[1].pick(ev);av=view("admin-activity",ac);assert.match(av.rows[0].b,/فيه كلمة محفوظة/);
  av.tabs[2].pick(ev);av=view("admin-activity",ac);assert.ok(av.rows.length>0);assert.match(av.rows[0].b,/تطبيق Android|الموقع/);
  av.qSet({target:{value:""}});av.tabs[3].pick(ev);av=view("admin-activity",ac);assert.equal(av.rows.length,2);
  const dm=view("desk-admin-activity",component());assert.equal(dm.col3,"آخر استخدام وزيارات 30 يوم");assert.ok(dm.rows.length>0);assert.ok(dm.rows[0].who);
console.log("V2 admin screens: account search, stats page, periods, devices, create/delete guards, account cards + filters, favourites and hand order, member «ادخل حسابه» + sections/pass/log, one-time password and reset link passed.");
})().catch(e=>{console.error(e);process.exitCode=1});
