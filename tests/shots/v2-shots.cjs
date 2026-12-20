"use strict";
// صور للمراجعة بس: بتفتح الشكل الجديد بالمعاينة التجريبية (tests/v2-preview) ببيانات وهمية،
// وتصوّر الشاشات على موبايل وكمبيوتر. مفيش حساب حقيقي ولا اتصال بأي سيرفر.
const http=require("node:http"),fs=require("node:fs/promises"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"../..");
const out=path.resolve(process.argv[2]||path.join(root,"v2-shots"));
const only=process.argv[3]?new RegExp(process.argv[3]):null;
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".json":"application/json",".woff2":"font/woff2",".webmanifest":"application/manifest+json"};
const server=http.createServer(async(req,res)=>{
  try{
    const name=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    const target=path.resolve(root,"."+(name==="/"?"/index.html":name));
    if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return}
    const bytes=await fs.readFile(target);
    res.writeHead(200,{"Content-Type":types[path.extname(target)]||"application/octet-stream","Cache-Control":"no-store"});
    res.end(bytes);
  }catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
const shots=require("./v2-shots-list.cjs");
(async()=>{
  await fs.mkdir(out,{recursive:true});
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const base="http://127.0.0.1:"+server.address().port;
  const browser=await chromium.launch();
  const problems=[];
  for(const shot of shots){
    for(const [kind,w,h] of [["phone",390,844],["desktop",1440,900]]){
      const file=shot.name+"-"+kind;
      if(only&&!only.test(file))continue;
      const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:+(process.env.DPR||1),locale:"ar-EG",timezoneId:"Africa/Cairo"});
      page.on("pageerror",e=>problems.push(file+": "+e.message));
      // Only the local copy and the Google fonts load; every other outside request is blocked.
      await page.route(/^https?:\/\/(?!127\.0\.0\.1|fonts\.googleapis\.com|fonts\.gstatic\.com)/,r=>r.abort());
      await page.goto(base+"/tests/v2-preview/index.html");
      await page.waitForFunction(()=>window.MawaeidiV2&&document.getElementById("v2Frame"),null,{timeout:20000});
      await page.addScriptTag({url:base+"/admin-device-report.js?v=1"});
      await page.addScriptTag({url:base+"/tests/shots/v2-shots-stubs.js"});
      if(shot.setup)await page.evaluate(kind=>window.__shotSetup(kind),shot.setup);
      await page.evaluate(([name,params,state])=>window.__shotGo(name,params,state),[shot.go,shot.params||{},shot.state||null]);
      const frame=page.frameLocator("#v2Frame");
      await page.waitForTimeout(1800);
      if(shot.click){for(const sel of shot.click){try{await frame.locator(sel).first().click({timeout:3000});await page.waitForTimeout(600)}catch(e){problems.push(file+": click "+sel)}}}
      const text=await page.evaluate(()=>{try{return document.getElementById("v2Frame").contentDocument.body.innerText}catch{return ""}});
      if(/\{\{|undefined|NaN/.test(text))problems.push(file+": leftover template text");
      await page.screenshot({path:path.join(out,file+".jpg"),type:"jpeg",quality:72,fullPage:false});
      await page.close();
    }
  }
  await browser.close();server.close();
  await fs.writeFile(path.join(out,"problems.txt"),problems.join("\n")||"none");
  console.log(problems.length?problems.join("\n"):"no problems");
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
