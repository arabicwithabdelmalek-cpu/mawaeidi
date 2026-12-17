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
  window.__shotGo=(name,params,state)=>{H.go(name,params)};
  H.notify();
})();
