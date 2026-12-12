// بيانات تجريبية للمعاينة بس (tests/v2-preview). مش بتتحمّل في الموقع الحقيقي.
(function(){
  try{localStorage.setItem("mawaeidi.v2","1")}catch{}
  if(navigator.serviceWorker)try{navigator.serviceWorker.register=()=>Promise.resolve({})}catch{}
  const today=currentDateKey();
  const pad=n=>String(n).padStart(2,"0");
  const now=currentTimeKey().split(":").map(Number);
  const at=(deltaMin)=>{let m=now[0]*60+now[1]+deltaMin;m=Math.max(0,Math.min(23*60+30,Math.round(m/15)*15));return pad(Math.floor(m/60))+":"+pad(m%60)};
  const day=k=>dayNameForDateKey(addDaysToDateKey(today,k));
  const L=(id,name,type,schedules,extra={})=>Object.assign({id,name,type,subject:"اللغة العربية للناطقين بغيرها",platform:"Zoom",duration:60,schedules},extra);
  const rows=[
    L("p1","أحمد من باكو","teach",[{day:day(0),time:at(-150)},{day:day(2),time:"10:00"},{day:day(4),time:"10:00"}],{duration:45,lessonSource:"center",centerName:"مركز الضاد",studentTimeZone:"Asia/Baku"}),
    L("p2","سارة","teach",[{day:day(0),time:at(-75)},{day:day(3),time:"17:00"}]),
    L("p3","فاطمة","teach",[{day:day(0),time:at(55)},{day:day(1),time:"13:00"},{day:day(5),time:"13:00"}],{studentTimeZone:"Europe/Istanbul"}),
    L("p4","مايكل","teach",[{day:day(0),time:at(240)},{day:day(3),time:"16:00"}],{studentType:"group",groupStudents:["مايكل","جون","إيما","ليو"],studentTimeZone:"America/New_York"}),
    L("p5","شرح الأصبهانية","learn",[{day:day(0),time:at(360)},{day:day(2),time:"20:00"}],{duration:90,platform:"YouTube"}),
    L("p6","درس النحو","teach",[{day:day(1),time:"19:00"},{day:day(6),time:"19:00"}],{duration:90,platform:"Meet"})
  ];
  lessons=normalizeLessons(rows);
  currentUser={id:"preview-only",email:"preview@example.invalid",user_metadata:{full_name:"عبد الملك عادل"}};
  cloudReady=true;
  window.persist=async()=>true; // المعاينة مش بتحفظ في أي مكان
  render();hideAuth();
})();
