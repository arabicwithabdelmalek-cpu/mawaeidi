// بيانات وهمية لصور المراجعة بس (tests/shots). مش بتتحمّل في الموقع الحقيقي.
(function(){
  const H=window.MawaeidiV2,now=Date.now(),iso=ms=>new Date(ms).toISOString(),day=86400000;
  const users=[
    {id:"preview-only",name:"عبد الملك عادل",email:"preview@example.invalid",created_at:"2026-01-04T10:00:00Z"},
    {id:"u-sara",name:"سارة أحمد",email:"sara@example.com",created_at:"2026-09-02T10:00:00Z"},
    {id:"u-omar",name:"عمر خالد",email:"omar@example.com",created_at:"2026-10-11T10:00:00Z"},
    {id:"u-mona",name:"",email:"mona@example.com",created_at:"2026-12-03T10:00:00Z"}];
  const sessions=[];
  const add=(u,ago,secs,ct,ver)=>sessions.push({user_id:u,started_at:iso(now-ago),last_seen_at:iso(now-ago+secs*1000),active_seconds:secs,client_type:ct,app_version:ver||""});
  for(let i=0;i<30;i++){add("preview-only",i*day+3600e3,1500,i%3?"web":"android","2.0.0-beta.30");if(i%2===0)add("u-sara",i*day+7200e3,900,"android","2.0.0-beta.27");if(i%5===0)add("u-omar",i*day+5000e3,600,"web")}
  add("u-mona",12*day,300,"android","2.0.0-beta.21");
  const usage={uid:"preview-only",ok:true,at:now-120e3,users,sessions};
  const ok=data=>({ok:true,data});
  Object.assign(H,{
    isAdmin:()=>true,adminUsage:()=>usage,
    adminList:()=>ok(users.map(u=>Object.assign({},u,{is_owner:u.id==="preview-only",is_admin:u.id==="preview-only"}))),
    adminVersions:()=>ok([{user_id:"preview-only",client_type:"android",last_seen_at:iso(now-300e3),app_version:"2.0.0-beta.30"},{user_id:"preview-only",client_type:"web",last_seen_at:iso(now-3600e3),app_version:""},
      {user_id:"u-sara",client_type:"android",last_seen_at:iso(now-7200e3),app_version:"2.0.0-beta.27"},{user_id:"u-omar",client_type:"web",last_seen_at:iso(now-day),app_version:""},
      {user_id:"u-mona",client_type:"android",last_seen_at:iso(now-12*day),app_version:"2.0.0-beta.21"}]),
    adminSaved:()=>ok([{user_id:"u-sara",password:"Ar@bic-2026!",website:"مواعيدي",note:"الموبايل والكمبيوتر",updated_at:iso(now-7*day)}]),
    adminPasswordChanges:()=>ok([{user_id:"u-sara",changed_at:iso(now-2*day)}]),
    adminHistory:()=>ok([{target_name:"سارة أحمد",target_email:"sara@example.com",reason:"معاينة إدارية من لوحة إدارة الحسابات",created_at:iso(now-3*day)},
      {target_name:"سارة أحمد",target_email:"sara@example.com",reason:"معاينة إدارية من لوحة إدارة الحسابات",created_at:iso(now-15*day)}]),
    adminPreview:async id=>({readonly:true,user:{id},lessons_count:3,students_count:2,
      lessons:[{name:"ليلى",type:"teach",platform:"Zoom",schedules:[{day:"السبت",time:"17:00"},{day:"الثلاثاء",time:"17:00"}]},{name:"مجموعة المستوى الأول",type:"teach",platform:"Meet",schedules:[{day:"الأحد",time:"19:00"}]},{name:"درس فرنساوي",type:"learn",schedules:[{day:"الخميس",time:"20:30"}]}],
      students:[{name:"ليلى",status:"current",level:"متوسط",country:"ألمانيا"},{name:"كريم",status:"paused",level:"مبتدئ",country:"مصر"}],
      clock:{base_zone:"Africa/Cairo",zones:["Africa/Cairo","Europe/Berlin","America/New_York"]}}),
    adminAccounts:async p=>p.action==="reset_link"?{ok:true,link:"https://mawaeidi.online/?type=recovery&token=example",expires_in:86400}:{ok:true},
    adminSavePassword:async()=>true,adminForget:()=>{},deviceReport:()=>window.MawaeidiDeviceReport,latestApk:()=>"2.0.0-beta.30",
    copyText:async()=>true
  });
  // الطلاب
  const studs=[
    {id:"st-1",first_name:"فاطمة",last_name:"الزهراء",country:"تركيا",status:"حالي",current_level:"متوسط",study_type:"فردي",username:"fatima.z",login_password:"Fa!2026sun",
      email:"fatima@example.com",whatsapp:"+90 555 010 2030",telegram:"@fatima_ar",institute:"",course_book:"العربية بين يديك 2",joined_on:"2026-09-14",created_at:"2026-09-14T10:00:00Z",updated_at:iso(now-2*day)},
    {id:"st-2",first_name:"أحمد",last_name:"",country:"أذربيجان",status:"حالي",current_level:"مبتدئ",study_type:"فردي",institute:"مركز الضاد",created_at:"2026-10-01T10:00:00Z"},
    {id:"st-3",first_name:"مايكل",last_name:"",country:"الولايات المتحدة",status:"جديد",current_level:"مبتدئ",study_type:"مجموعة",study_group:"مجموعة مايكل",created_at:"2026-11-20T10:00:00Z"},
    {id:"st-4",first_name:"إيما",last_name:"",country:"الولايات المتحدة",status:"متوقف مؤقتًا",current_level:"متقدم",study_type:"مجموعة",study_group:"مجموعة مايكل",created_at:"2026-08-01T10:00:00Z"},
    {id:"st-5",first_name:"يوسف",last_name:"",country:"ألمانيا",status:"سابق",current_level:"غير محدد",study_type:"فردي",created_at:"2026-03-01T10:00:00Z"}];
  Object.assign(H,{
    students:()=>studs,studentsReady:()=>true,
    studentOptions:()=>({statuses:["حالي","سابق","متوقف مؤقتًا","جديد","غير محدد"],levels:["مبتدئ","متوسط","متقدم","غير محدد"],studyTypes:["فردي","مجموعة","غير محدد"],countries:[{name:"تركيا"},{name:"مصر"}]}),
    followups:async()=>[{id:"f1",kind:"reminder",body:"راجع واجب الدرس الخامس",due_on:"2026-12-12"},{id:"f2",kind:"contact",body:"اسأل عن ميعاد السبت",due_on:"2026-12-20"},
      {id:"f3",kind:"note",body:"خلّصت الكتاب الأول",done_at:"2026-12-01T10:00:00Z"}],
    studentHistory:async()=>[{action:"تعديل بيانات الطالب",at:iso(now-2*day),changes:["المستوى: من «مبتدئ» إلى «متوسط»","الكتاب: من «العربية بين يديك 1» إلى «العربية بين يديك 2»"]},
      {action:"إضافة الطالب",at:"2026-09-14T10:00:00Z",changes:[]}],
    attendanceMonth:async()=>[],
    notifState:()=>({native:false,ready:true,enabled:true,permission:"granted",leads:[10,60]}),
    eventFind:id=>id==="ev-1"?{id:"ev-1",title:"محاضرة عن تقويم المهارات",date:"2026-12-22",time:"19:00",location:"كلية الآداب",meeting_url:"https://zoom.us/j/123",notes:"أجهّز أسئلة عن الاختبارات الشفهية.",reminder_leads:[1440,60],revision:1}:null,
    conflictInfo:()=>({failure:"",downloaded:false,count:12}),
    userEmail:()=>"preview@example.invalid"
  });
  // «preview:الشاشة» بيفتح معاينة حساب سارة (للقراية بس) على الشاشة دي
  window.__shotGo=(name,params,state)=>{
    if(/^preview:/.test(name)){H.go("admin-member",{id:"u-sara"});setTimeout(()=>H.previewStart("u-sara",name.slice(8)),400);return}
    H.go(name,params)};
  H.notify();
})();
