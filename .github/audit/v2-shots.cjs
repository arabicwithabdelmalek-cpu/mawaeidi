"use strict";
// Temporary audit helper (audit branch only): screenshots + checks of every V2 screen on the preview fixture.
const http=require("node:http"),fs=require("node:fs"),fsp=require("node:fs/promises"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"..","..");
const out=path.resolve(process.env.OUT||"audit-out");
fs.mkdirSync(out,{recursive:true});
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".json":"application/json",".webmanifest":"application/manifest+json",".woff2":"font/woff2",".ttf":"font/ttf"};
const server=http.createServer(async(req,res)=>{try{const name=decodeURIComponent(new URL(req.url,"http://x").pathname);const t=path.resolve(root,"."+(name.endsWith("/")?name+"index.html":name));if(!t.startsWith(root)){res.writeHead(403).end();return}const b=await fsp.readFile(t);res.writeHead(200,{"Content-Type":types[path.extname(t)]||"application/octet-stream","Cache-Control":"no-store"});res.end(b)}catch{res.writeHead(404).end()}});
const SCREENS=(process.env.SCREENS||"home,week,lesson-form,install,account-m,admin-m").split(",");
const SIZES=[["m",{width:390,height:844},["light"]],["d",{width:1440,height:900},["light"]],["s",{width:360,height:640},["light"]],["l",{width:1280,height:720},["light"]],["p",{width:390,height:844},["dark"]],["q",{width:1440,height:900},["light"]]];
const CLICK=process.env.CLICK==="1";
(async()=>{
  await new Promise(r=>server.listen(8765,r));
  const browser=await chromium.launch();
  const report=[];
  for(const [tag,vp,schemes] of SIZES)for(const scheme of schemes){
    const ctx=await browser.newContext({viewport:vp,colorScheme:scheme,locale:"ar-EG",timezoneId:"Africa/Cairo",hasTouch:tag!=="d"&&tag!=="l",isMobile:tag==="m"||tag==="s"});
    if(tag==="p"||tag==="q")await ctx.addInitScript(()=>{try{localStorage.setItem("mawaeidi.theme",JSON.stringify({id:"",name:"أزرق محيطي",mode:"dark"}))}catch{}});
    const page=await ctx.newPage();
    let bucket=[];
    const push=m=>bucket.push(m);
    page.on("console",m=>{if(["error","warning"].includes(m.type()))push(m.type()+": "+m.text().slice(0,400))});
    page.on("pageerror",e=>push("PAGEERROR: "+e.message.slice(0,400)));
    page.on("requestfailed",r=>push("REQFAIL: "+r.url()+" "+(r.failure()?.errorText||"")));
    page.on("response",r=>{if(r.status()>=400)push("HTTP"+r.status()+": "+r.url())});
    page.on("frameattached",()=>{});
    await page.goto("http://127.0.0.1:8765/tests/v2-preview/");
    await page.waitForFunction(()=>window.MawaeidiV2&&document.getElementById("v2Frame"),null,{timeout:20000}).catch(()=>push("NO V2 FRAME"));
    await page.waitForTimeout(5000);
    report.push({tag,scheme,screen:"(boot)",logs:bucket});bucket=[];
    for(const name of SCREENS){
      const params=await page.evaluate(name=>{
        const H=window.MawaeidiV2,today=H.today();
        const occ=H.occurrences(today);const pick=id=>occ.find(o=>o.lesson.id===id)||occ[0];
        if(name==="lesson-form")return {l:"p3"};
        if(name==="status"){const o=pick("p3");return {l:o.lesson.id,d:o.date,t:o.time,kind:o.kind,recordId:o.recordId||""}}
        if(name==="attendance"){const o=pick("p4");return {l:o.lesson.id,d:o.date,t:o.time}}
        if(name==="add")return {d:today};
        if(name==="student-profile"){const s=H.students()[0];return s?{id:s.id}:{}}
        return undefined;
      },name);
      try{await page.evaluate(([n,p])=>window.MawaeidiV2.go(n,p),[name,params])}catch(e){push("GOERR "+e.message)}
      await page.waitForTimeout(name==="splash"?1500:2800);
      const info=await page.evaluate(()=>{
        const f=document.getElementById("v2Frame");const r={host:window.MawaeidiV2.screen(),frameShown:!!f&&f.style.display!=="none",legacyPill:!!document.getElementById("v2Return")&&!document.getElementById("v2Return").hidden};
        try{
          const w=f.contentWindow,d=w.document,vw=d.documentElement.clientWidth,vh=w.innerHeight;
          r.v2=w.V2_SCREEN;r.overflowX=d.documentElement.scrollWidth-vw;r.docHeight=d.documentElement.scrollHeight;r.vh=vh;
          const outside=[],small=[],broken=[],errs=[];
          for(const el of d.querySelectorAll("body *")){
            if(!el.getClientRects().length)continue;const cs=w.getComputedStyle(el);if(cs.visibility==="hidden"||+cs.opacity===0)continue;
            const b=el.getBoundingClientRect();
            if(b.width>4&&(b.right>vw+2||b.left<-2)&&!el.closest("[aria-hidden=true]")&&cs.position!=="fixed"){let p=el.parentElement,clip=false;while(p&&p!==d.body){const s=w.getComputedStyle(p);if(/(hidden|auto|scroll|clip)/.test(s.overflowX)){clip=true;break}p=p.parentElement}if(!clip)outside.push((el.tagName+"."+String(el.className).slice(0,40)+" ["+(el.textContent||"").trim().slice(0,30)+"] "+Math.round(b.left)+"/"+Math.round(b.right)))}
            if(el.matches("button,a[href],[role=button],input,select")&&b.width>0&&(b.width<30||b.height<30))small.push(el.tagName+" ["+((el.getAttribute("aria-label")||el.textContent||"").trim().slice(0,25))+"] "+Math.round(b.width)+"x"+Math.round(b.height));
            if(el.tagName==="IMG"&&el.complete&&!el.naturalWidth)broken.push(el.getAttribute("src"));
            if(el.classList.contains("sc-has-error")||el.classList.contains("sc-logic-error")||el.classList.contains("sc-placeholder-error"))errs.push((el.textContent||"").trim().slice(0,200));
            if(el.scrollWidth>el.clientWidth+3&&cs.overflowX==="visible"&&el.children.length===0&&(el.textContent||"").trim())outside.push("TEXT-OVERFLOW "+el.tagName+" ["+el.textContent.trim().slice(0,30)+"]");
          }
          r.outside=outside.slice(0,15);r.outsideCount=outside.length;r.small=small.slice(0,15);r.smallCount=small.length;r.broken=broken;r.dcErrors=errs;
          r.buttons=[...d.querySelectorAll("button,a[href],[role=button]")].filter(e=>e.getClientRects().length).length;
          r.text=(d.body.innerText||"").replace(/\s+/g," ").slice(0,600);
        }catch(e){r.err=String(e)}
        return r;
      });
      await page.screenshot({path:path.join(out,`${tag}-${scheme}-${name}.png`)});
      if(info.docHeight>info.vh*1.3&&scheme==="light"&&(tag==="m"||tag==="d")){
        // full scroll capture of the frame document
        try{const fr=page.frames().find(f=>f.name()===""&&f!==page.mainFrame()&&/D-/.test(f.url()));if(fr){const h=Math.min(info.docHeight,6000);await page.setViewportSize({width:vp.width,height:h});await page.waitForTimeout(700);await page.screenshot({path:path.join(out,`${tag}-${scheme}-${name}-full.png`)});await page.setViewportSize(vp);await page.waitForTimeout(500)}}catch(e){push("FULLERR "+e.message)}
      }
      report.push({tag,scheme,screen:name,params,info,logs:bucket});bucket=[];
      if(info.legacyPill){await page.evaluate(()=>document.getElementById("v2Return").click());await page.waitForTimeout(1500)}
      if(!page.url().includes("v2-preview")){await page.goto("http://127.0.0.1:8765/tests/v2-preview/");await page.waitForTimeout(6000)}
    }
    await ctx.close();
  }
  fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,1));
  await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
