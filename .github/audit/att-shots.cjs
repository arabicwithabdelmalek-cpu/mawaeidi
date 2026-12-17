"use strict";
// Screenshot review of the new attendance screens with fixture data (audit branch only).
const http=require("node:http"),fs=require("node:fs/promises"),path=require("node:path");
const {chromium}=require("playwright");
const root=process.cwd(),out=path.join(root,"shots-out");
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".json":"application/json",".woff2":"font/woff2",".mp3":"audio/mpeg"};
const server=http.createServer(async(req,res)=>{
  try{const name=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    const target=path.resolve(root,"."+(name==="/"?"/index.html":name));
    if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return}
    const bytes=await fs.readFile(target);
    res.writeHead(200,{"Content-Type":types[path.extname(target)]||"application/octet-stream","Cache-Control":"no-store"});res.end(bytes);
  }catch{res.writeHead(404).end()}
});
const FIXTURE=()=>{
  const model=window.MawaeidiAttendanceModel,today=currentDateKey();
  const day=k=>addDaysToDateKey(today,k);
  // weekly group lesson on two weekdays, active for 60 days
  const d1=dayNameForDateKey(day(-2)),d2=dayNameForDateKey(day(-5));
  const g=normalizeLesson({id:"grp",name:"النحو",type:"teach",studentType:"group",duration:60,platform:"Zoom",
    groupStudents:["سارة","مايكل","فاطمة","جون","إيما","يوسف"],schedules:[{day:d1,time:"18:00"},{day:d2,time:"18:00"}]});
  lessons=normalizeLessons(lessons.concat([g]));render();
  const L=()=>lessons.find(l=>l.id==="grp");
  const group={lesson_id:"grp",name:"النحو",active_since:day(-60)};
  const roster=model.monthlySessions({group,lesson:L(),records:[],start:day(-60),end:day(0)});
  const records=[];
  roster.forEach((s,i)=>{
    if(s.date>=day(-2))return; // the last two wait
    const partial=s.date>=day(-5);
    records.push({lesson_id:"grp",source_date:s.sourceDate,source_time:s.sourceTime+":00",session_date:s.date,session_time:s.time+":00",
      topic:["الحال","التمييز","المبني للمجهول","الممنوع من الصرف"][i%4],revision:1,
      students:s.students.map((x,j)=>({...x,status:partial&&j>3?"":(j===3&&i%3===0)?"absent":(j===1&&i%5===0)?"excused":"present",note:j===1&&i%5===0?"مسافر":""}))});
  });
  const old={lesson_id:"old",source_date:"2026-08-20",source_time:"10:00:00",session_date:"2026-08-20",session_time:"10:00:00",topic:"",revision:1,
    students:[{id:"a",name:"علي",status:"present",note:""},{id:"b",name:"نور",status:"absent",note:""}]};
  const H=window.MawaeidiV2;
  const groupResult=(id,start,end)=>{
    if(id==="old"){const sessions=model.monthlySessions({group:{lesson_id:"old",name:"الصيف",active_since:null},lesson:null,records:[old],start,end});
      return {state:"ok",userId:"preview-only",group:{lesson_id:"old",name:"الصيف",active_since:null},lesson:null,active:false,name:"الصيف",sessions,summary:model.summarize(sessions,today,[],currentTimeKey())}}
    const sessions=model.monthlySessions({group,lesson:L(),records,start,end});
    return {state:"ok",userId:"preview-only",group,lesson:L(),active:true,name:"النحو",sessions,summary:model.summarize(sessions,today,L().groupStudents,currentTimeKey())};
  };
  H.attendanceGroup=async(id,s,e)=>groupResult(id,s,e);
  H.attendanceGroups=async ym=>{
    const b=monthBounds(ym),a=groupResult("grp",b.start,b.end),o=groupResult("old",b.start,b.end);
    const rate=list=>{const t={present:0,excused:0,absent:0,unrecorded:0};list.forEach(r=>{const c=model.sessionCounts({students:r.students});for(const k in t)t[k]+=c[k]});return model.attendanceRate(t)};
    return [Object.assign(a,{lessonId:"grp",saved:records.length,recorded:records.length,overallRate:rate(records),recent:records.slice(-8).map(r=>({rate:model.attendanceRate(model.sessionCounts({students:r.students}))})),lastDate:records.at(-1).session_date,roster:6}),
      Object.assign(o,{lessonId:"old",saved:1,recorded:1,overallRate:50,recent:[{rate:50}],lastDate:"2026-08-20",roster:2})];
  };
  H.attendanceSaveSession=async()=>({ok:true});
};
(async()=>{
  await fs.mkdir(out,{recursive:true});
  await new Promise(done=>server.listen(0,"127.0.0.1",done));
  const base="http://127.0.0.1:"+server.address().port;
  const browser=await chromium.launch();
  const report={errors:[],shots:[]};
  for(const [w,h,tag] of [[390,844,"m"],[1440,900,"d"]]){
    const page=await browser.newPage({viewport:{width:w,height:h},locale:"ar-EG",timezoneId:"Africa/Cairo"});
    page.on("console",m=>{if(m.type()==="error")report.errors.push(tag+": "+m.text())});
    page.on("pageerror",e=>report.errors.push(tag+" pageerror: "+e.message));
    await page.addInitScript(()=>{try{localStorage.setItem("mawaeidi.v2.onboarded.preview-only","1")}catch{}});
    await page.goto(base+"/tests/v2-preview/index.html");
    await page.waitForFunction(()=>window.MawaeidiV2&&document.getElementById("v2Frame"),null,{timeout:20000});
    await page.waitForTimeout(6000);
    await page.evaluate(FIXTURE);
    const frame=()=>page.frameLocator("#v2Frame");
    async function shot(name,go,after){
      if(go)await page.evaluate(([n,p])=>window.MawaeidiV2.go(n,p),go);
      await page.waitForTimeout(2500);
      if(after){await after();await page.waitForTimeout(900)}
      const file=tag+"-"+name+".png";
      await page.screenshot({path:path.join(out,file),fullPage:false});
      // full scroll height of the screen as well
      const fr=page.frame({url:/D-/});
      if(fr){try{const hgt=await fr.evaluate(()=>Math.max(document.documentElement.scrollHeight,document.body.scrollHeight));report.shots.push({file,height:hgt})}catch{}}
    }
    await shot("groups",["att-groups",{}]);
    await shot("groups-archive",null,()=>frame().locator('[role=tab]').nth(1).click());
    await shot("group",["att-group",{l:"grp"}]);
    if(tag==="m")await shot("group-sessions",null,()=>frame().locator('[role=tab]').nth(1).click());
    else await shot("group-bottom",null,()=>page.frame({url:/D-/})?.evaluate(()=>window.scrollTo(0,9999)));
    await shot("session",["att-session",{l:"grp"}]);
    await shot("session-note",null,async()=>{await frame().locator('button[aria-label^="ملاحظة عن"]').nth(1).click();await frame().locator('[role=radio]').nth(4).click()});
    await shot("session-picker",null,()=>frame().locator('button[aria-expanded]', {hasText: 'تغيير'}).first().click());
    await shot("export",["att-export",{l:"grp"}]);
    await shot("export-student",null,()=>frame().locator('[role=radio]').nth(1).click());
    await shot("tab-nav",["attendance",{}]);
    await page.close();
  }
  await fs.writeFile(path.join(out,"report.json"),JSON.stringify(report,null,1));
  await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
