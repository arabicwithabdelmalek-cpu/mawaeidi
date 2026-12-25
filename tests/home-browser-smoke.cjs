"use strict";
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs/promises"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"..");
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".json":"application/json",".webmanifest":"application/manifest+json"};
// Serve actual production HTML, CSS and JS, with only the entry point replaced in this
// ephemeral local HTTP server. No test hooks are shipped in the application itself.
const server=http.createServer(async(req,res)=>{
  try{
    const name=new URL(req.url,"http://127.0.0.1").pathname;
    const target=path.resolve(root,"."+ (name==="/"?"/index.html":name));
    if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return}
    let bytes=await fs.readFile(target);
    // Start-up code: app/14-boot.js on the web layout, app-main.js on the older single-file layout.
    if(name==="/app/14-boot.js"||name==="/app-main.js"){
      const source=bytes.toString("utf8");
      assert.match(source,/initApp\(\);\s*$/);
      bytes=source.replace(/initApp\(\);\s*$/, 'window.__homeFixture=(rows)=>{lessons=normalizeLessons(rows);currentUser={id:"fixture-only"};cloudReady=true;render();hideAuth();};');
    }
    res.writeHead(200,{"Content-Type":types[path.extname(target)]||"application/octet-stream","Cache-Control":"no-store"});res.end(bytes);
  }catch{res.writeHead(404).end()}
});
const day="الخميس",lesson=(id,time,duration,type,name,extra={})=>({id,name,type,subject:"اللغة العربية للناطقين بغيرها",platform:"Zoom",duration,schedules:[{day,time}],...extra});
const fixtures=[
 lesson("ongoing","09:00",60,"teach","اسم الطالب التجريبي الطويل جدًا للاختبار"),
 lesson("next","10:45",45,"learn","درس الدراسة"),
 lesson("later","13:00",60,"teach","حصة خاصة",{lessonSource:"center",centerName:"مركز تجريبي",studentTimeZone:"Asia/Baku"}),
 lesson("cancelled","12:00",60,"teach","موعد ملغى",{sessionRecords:[{id:"cancelled-record",kind:"base",date:"2026-11-26",time:"12:00",status:"cancelled_unpaid"}]})
];
async function visible(page,selector){
  try{await page.locator(selector).waitFor({state:"visible",timeout:4000})}
  catch(error){
    const info=await page.evaluate(sel=>{
      const element=document.querySelector(sel),ancestors=[];
      for(let el=element;el;el=el.parentElement){
        const style=getComputedStyle(el),r=el.getBoundingClientRect();
        ancestors.push({tag:el.tagName,id:el.id,classes:el.className,hidden:el.hidden,display:style.display,visibility:style.visibility,width:r.width,height:r.height});
      }
      return {selector:sel,matches:document.querySelectorAll(sel).length,ancestors,body:document.body.className,viewport:innerWidth};
    },selector);
    throw new Error("Visibility failure: "+JSON.stringify(info),{cause:error});
  }
}
async function noOverflow(page){
  const problems=await page.evaluate(()=>{
    const width=document.documentElement.clientWidth,errors=[];
    if(document.documentElement.scrollWidth>width+2)errors.push("document horizontal overflow");
    for(const el of document.querySelectorAll("#todayView .daily-overview,#todayView .daily-metric,#todayView .timeline-row,#todayView .lesson,#todayView .daily-lesson-title,#todayView .daily-lesson-actions,#nextCard,#nextCard button,#scheduleWorkspace .hero-copy,#scheduleWorkspace .kufi-quote")){
      if(!el.getClientRects().length)continue;
      const r=el.getBoundingClientRect();
      if(r.left< -2||r.right>width+2)errors.push(el.className+" outside viewport: "+r.left+" / "+r.right);
      if(el.scrollWidth>el.clientWidth+3)errors.push(el.className+" internal overflow");
    }
    return errors;
  });
  assert.deepEqual(problems,[]);
}
async function nextActionHover(page,selector){
  const button=page.locator(selector);
  const colors=()=>button.evaluate(element=>{
    const style=getComputedStyle(element);
    return {background:style.backgroundColor,text:style.color};
  });
  await page.mouse.move(0,0);
  const normal=await colors();
  await button.hover();
  const hovered=await colors();
  assert.match(hovered.background,/^rgb\(/,"Hover background must stay opaque");
  assert.notEqual(hovered.background,normal.background,"Hover must use the darker primary color");
  assert.equal(hovered.text,normal.text,"Hover must keep the label visible");
}
async function ownerRefresh(browser,origin){
  const context=await browser.newContext({viewport:{width:1536,height:696},serviceWorkers:"block"});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  let resume;
  const slowHome=new Promise(resolve=>{resume=resolve});
  await context.route("**/*",async route=>{
    const url=route.request().url();
    if(!url.startsWith(origin+"/"))return route.abort();
    if(new URL(url).pathname==="/pb-compat.js")return route.fulfill({contentType:"application/javascript",body:""});
    if(url.includes("/D-desktop.dc.html"))await slowHome;
    return route.continue();
  });
  await page.addInitScript(()=>{
    if(window!==window.top)return;
    localStorage.setItem("mawaeidi.v2.onboarded.fixture-only","1");
    sessionStorage.setItem("mawaeidi.v2.splash","1"); // Already visited this tab.
    window.supabase={createClient:()=>({
      auth:{onAuthStateChange(){},async getSession(){return {data:{}}}},
      from:()=>({select(){return this},eq(){return this},maybeSingle(){
        return new Promise(resolve=>{
          window.failCheck=()=>resolve({error:new Error("temporary outage")});
          window.allowOwner=()=>resolve({data:{user_id:"fixture-only"}});
        });
      }})
    })};
  });
  await page.goto(origin+"/");
  assert.equal(await page.locator(".startup-mark").isVisible(),false);
  await page.evaluate(()=>window.__homeFixture([]));
  assert.equal(await page.locator(".app").isVisible(),false,"no old view during role lookup");
  await page.waitForFunction(()=>typeof window.failCheck==="function");
  await page.evaluate(()=>window.failCheck());
  await page.locator("#startupGate .view-retry").click();
  assert.equal(await page.locator("#v2Frame").count(),0,"retry still requires role verification");
  assert.equal(await page.locator(".app").isVisible(),false);
  await page.evaluate(()=>window.allowOwner());
  const frame=page.frameLocator("#v2Frame");
  await frame.locator("html:not(.preparing) .grow").waitFor({state:"attached"});
  await page.waitForSelector("#v2Splash");
  const finished=await page.frameLocator("#v2Splash").locator(".grow").evaluate(el=>
    el.getAnimations().some(a=>a.animationName==="grow"&&a.playState==="finished"));
  assert.ok(finished,"the full progress animation finishes before the homepage request");
  resume();
  await page.waitForSelector("#v2Splash",{state:"detached"});
  const sidebar=frame.locator("aside.sidebar");
  assert.equal(await sidebar.locator(".sidebar-tool").count(),2);
  assert.equal(await frame.locator(".day-metrics > span").count(),4);
  assert.equal(await frame.locator(".agenda-day").count(),7);
  for(const width of [1077,1078,1536]){
    await page.setViewportSize({width,height:696});
    const layout=await frame.locator(".today-header").evaluate(el=>{
      const box=selector=>document.querySelector(selector).getBoundingClientRect();
      const aligned=(a,b)=>Math.abs(a.left-b.left)<1&&Math.abs(a.right-b.right)<1;
      return {week:aligned(box(".day-strip"),box(".day-pending")),
        scene:aligned(box(".nile-scene"),box(".today-welcome")),
        date:getComputedStyle(el.querySelector("h1")).fontFamily.includes("IBM Plex Sans Arabic")};
    });
    assert.deepEqual(layout,{week:true,scene:true,date:true},"Today alignment at "+width);
  }
  // الحساب الفاضي: 3 خطوات بس، وأيام الأسبوع الجاي مستخبية لحد أول حصة
  await frame.locator('section[aria-label="أول خطوات"]').waitFor();
  assert.equal(await frame.locator(".agenda-day").last().isVisible(),false,"empty account shows only the first steps");
  await page.evaluate(()=>window.__homeFixture([{id:"first",name:"أول طالب",type:"teach",duration:60,schedules:[{day:"الخميس",time:"09:00"}]}]));
  await frame.locator(".agenda-day").last().waitFor({state:"visible"});
  await frame.locator(".day-clock").waitFor();
  await frame.locator(".agenda-day").last().click();
  assert.equal(await frame.locator(".day-clock").count(),0);
  assert.ok(await page.evaluate(()=>MawaeidiV2.params().selectedDay===MawaeidiV2.addDays(MawaeidiV2.today(),7)));
  await frame.locator(".day-date button").click();
  assert.ok(await page.evaluate(()=>MawaeidiV2.params().selectedDay===MawaeidiV2.today()));
  for(const height of [696,600,540]){
    await page.setViewportSize({width:1536,height});
    const bounds=await sidebar.evaluate(el=>["admin","account"].map(name=>
      el.querySelector('a[href="D-'+name+'.dc.html"]').getBoundingClientRect().bottom));
    assert.ok(bounds.every(y=>y>0&&y<=height),"account and admin fit at "+height);
  }
  await frame.locator('[role=tab][aria-selected=false]').first().click();
  assert.ok(await page.evaluate(()=>MawaeidiV2.params().selectedDay));
  await sidebar.locator(".sidebar-brand").click();
  assert.equal(await page.evaluate(()=>MawaeidiV2.params().selectedDay),undefined);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log("Owner startup, completed animation, slow home, responsive sidebar and Today link passed.");
}
async function rosterAndZones(browser,origin){
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:"block",reducedMotion:"reduce",timezoneId:"Africa/Cairo"});
  await context.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
  const page=await context.newPage(),errors=[],audio=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(r.url().includes("/assets/sounds/"))audio.push(r.url())});
  await page.clock.setFixedTime(new Date("2026-12-20T12:00:00Z"));
  await page.goto(origin+"/tests/v2-preview/index.html");
  await page.waitForFunction(()=>window.MawaeidiV2&&document.getElementById("v2Frame"));
  await page.addScriptTag({url:origin+"/tests/shots/v2-shots-stubs.js"});
  await page.evaluate(()=>{
    const H=window.MawaeidiV2;
    const rows=Array.from({length:16},(_,i)=>({id:"person-"+i,first_name:"طالب "+String(i).padStart(2,"0"),status:"حالي",country:"مصر"}));
    H.students=()=>rows;
    H.go("students");
  });
  const frame=page.frameLocator("#v2Frame");
  const cards=frame.locator(".student-grid .student-open");
  await cards.nth(10).waitFor({timeout:10000});
  // Previous versions indexed the six-row demo array before drawing the real selection.
  for(const n of [6,10,3]){
    const name=(await cards.nth(n).getAttribute("aria-label")).replace(/^فتح /,"");
    await cards.nth(n).click();
    await frame.locator(".preview-name").getByText(name,{exact:true}).first().waitFor({timeout:3500});
    assert.equal(await frame.locator(".student-open[aria-pressed=true]").count(),1);
    assert.doesNotMatch(await frame.locator("body").innerText(),/renderVals\(|Cannot read/);
  }
  const chosen=await frame.locator(".preview-name").innerText();
  const search=frame.locator('input[type=search]');
  await search.fill("طالب ١٣");
  await frame.locator(".preview-name").getByText("طالب 13",{exact:true}).first().waitFor({timeout:3500});
  assert.equal(await cards.count(),1);
  await search.fill("طالب 13");
  await frame.locator(".preview-name").getByText("طالب 13",{exact:true}).first().waitFor({timeout:3500});
  await search.fill("");
  await frame.locator(".preview-name").getByText(chosen,{exact:true}).first().waitFor({timeout:3500});
  // A scope with nobody in it is not offered, so the empty state is reached by searching.
  assert.equal(await frame.locator(".roster-scope button").filter({hasText:"واقفين"}).count(),0);
  await search.fill("اسم مش موجود");
  await frame.getByText("مفيش نتيجة",{exact:true}).waitFor({timeout:3500});
  await search.fill("");
  await frame.locator(".roster-scope button").last().click();
  await cards.nth(10).waitFor({timeout:3500});
  await frame.locator(".roster-scope button").first().click();
  await cards.nth(10).waitFor({timeout:3500});
  assert.deepEqual(audio,[],"Selecting a student must not preload audio clips");
  await page.evaluate(()=>window.MawaeidiV2.go("world"));
  await frame.locator(".zone-row").first().waitFor({timeout:8000});
  const hour=frame.locator(".lane-hours").first().locator("button").nth(2);
  await hour.click();
  const time=frame.locator("button.mw-time");
  const pickTime=async(half,h,m)=>{
    await time.click();
    const dialog=frame.locator("dialog.mwt");
    await dialog.getByRole("button",{name:half}).click();
    await dialog.locator(`[data-h="${h}"]`).click();
    await dialog.locator(`[data-m="${m}"]`).click();
    await dialog.locator(".mwt-ok").click();
  };
  assert.match(await time.innerText(),/10:00 ص/);
  assert.equal(await hour.getAttribute("aria-pressed"),"true");
  const results=frame.locator(".zone-result");
  assert.deepEqual(await results.allInnerTexts(),["10:00 ص","12:00 م","11:00 ص","3:00 ص"]);
  await pickTime("صباحًا",12,15);
  assert.match(await results.last().innerText(),/5:15 م[\s\S]*اليوم السابق/);
  await pickTime("مساءً",11,30);
  assert.match(await results.nth(1).innerText(),/1:30 ص[\s\S]*اليوم التالي/);
  await frame.locator(".compare-summary button").click();
  assert.match(await time.innerText(),/2:00 م/);
  await page.evaluate(()=>window.MawaeidiV2.go("home"));
  const countdown=frame.locator(".upcoming .count-value bdi");
  await countdown.waitFor({timeout:8000});
  assert.equal(await countdown.innerText(),"1:00:00");
  const original=await countdown.elementHandle();
  await page.clock.setFixedTime(new Date("2026-12-20T12:00:05Z"));
  await countdown.filter({hasText:"59:55"}).waitFor({timeout:4000});
  assert.ok(await original.evaluate(el=>el.isConnected),"Ticking seconds should reuse the countdown element");
  assert.deepEqual(errors,[]);
  await context.close();
  console.log("Desktop roster beyond six entries, search, scope filters and time comparison passed.");
}
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+server.address().port;
  const browser=await chromium.launch({headless:true});
  try{
    for(const width of [320,375,390,768,1024,1440]){
      const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block",reducedMotion:"reduce"});
      // Block every external request, including authentication and telemetry.
      await context.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
      const page=await context.newPage(),errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      await page.clock.setFixedTime(new Date("2026-11-26T07:30:00Z"));
      await page.goto(origin+"/",{waitUntil:"load"});
      await page.evaluate(rows=>window.__homeFixture(rows),fixtures);
      await page.evaluate(()=>document.fonts.ready);
      assert.deepEqual(errors,[],"Unexpected errors during fixture setup");
      await visible(page,"#todayView .daily-overview");await visible(page,"#nextCard .next-edit");
      assert.equal(await page.locator("#dailyTotal").textContent(),"3");
      assert.equal(await page.locator("#dailyLearn").textContent(),"٤٥ د");
      assert.equal(await page.locator("#dailyLearnCount").textContent(),"١ حصة دراسة");
      assert.match(await page.locator("#nextCard .label").textContent(),/الجارية/);
      assert.equal(await page.locator("#nextRemainingTime").textContent(),"30 د");
      assert.equal(await page.locator("#todayView .timeline-row").count(),4);
      assert.equal(await page.locator("#todayView .is-ongoing").count(),1);
      await noOverflow(page);
      const alignment=await page.locator("#todayView .timeline-row").evaluateAll(rows=>rows.map(row=>{
        const time=row.querySelector(".t-time"),lesson=row.querySelector(".lesson");
        if(!time||!lesson)return null;
        const a=time.getBoundingClientRect(),b=lesson.getBoundingClientRect();
        return Math.abs(a.top+a.height/2-b.top-b.height/2);
      }));
      assert.ok(alignment.every(n=>n!==null&&n<=1),"Time boxes must be centered against their own lesson cards: "+JSON.stringify(alignment));
      console.log("Time box vertical alignment passed at "+width+"px");
      const hero=await page.locator("#scheduleWorkspace .hero-copy").boundingBox(),nextCard=await page.locator("#nextCard").boundingBox();
      assert.ok(hero&&nextCard);
      if(width>900){assert.ok(Math.abs(hero.height-nextCard.height)<2,"Hero cards must be the same height");assert.ok(hero.height<=265,"Hero should be compact: "+hero.height)}
      else{assert.ok(hero.height<=135,"Mobile calligraphy banner should be compact: "+hero.height)}
      console.log("Compact hero "+width+"px: "+hero.height.toFixed(1)+" / "+nextCard.height.toFixed(1)+"px");
      await nextActionHover(page,"#nextCard .next-edit");
      await page.locator("#nextCard .next-edit").click();
      await visible(page,"#drawerTitle");assert.equal(await page.locator("#drawerTitle").textContent(),"تعديل الحصة");
      await page.evaluate(()=>closeDrawer());
      await page.evaluate(()=>window.__homeFixture([]));
      assert.equal(await page.locator("#dailyLearn").textContent(),"٠ د");
      assert.equal(await page.locator("#dailyLearnCount").textContent(),"٠ حصة دراسة");
      await visible(page,"#nextCard .next-add");await visible(page,"#todayView .daily-empty");
      await noOverflow(page);
      await nextActionHover(page,"#nextCard .next-add");
      await page.locator("#nextCard .next-week").click();
      await visible(page,"#weekView");
      await page.locator('.tab[aria-controls="todayView"]').click();
      await visible(page,"#todayView");
      assert.deepEqual(errors,[]);
      console.log("Home browser smoke passed at "+width+"px (actual layout, fixture metrics, edit action, empty state, weekly navigation).");
      await context.close();
    }
    await ownerRefresh(browser,origin);
    await rosterAndZones(browser,origin);
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
