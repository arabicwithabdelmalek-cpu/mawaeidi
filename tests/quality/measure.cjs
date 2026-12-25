"use strict";
// مقياس جودة الواجهة: بيفتح كل شاشة ببيانات وهمية ويقيسها بالأرقام (وضوح الكلام، حجم الزراير،
// ثبات المقاسات، سرعة الفتح). الاستعمال: node tests/quality/measure.cjs <outdir> [regex]
const http=require("node:http"),fs=require("node:fs/promises"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"../.."),out=path.resolve(process.argv[2]||"quality-out");
const only=process.argv[3]?new RegExp(process.argv[3]):null;
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".webp":"image/webp",".svg":"image/svg+xml",".json":"application/json",".woff2":"font/woff2"};
const server=http.createServer(async(req,res)=>{
  try{
    const name=decodeURIComponent(new URL(req.url,"http://x").pathname),target=path.resolve(root,"."+name);
    if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return}
    const bytes=await fs.readFile(target);
    res.writeHead(200,{"Content-Type":types[path.extname(target)]||"application/octet-stream"});res.end(bytes);
  }catch{res.writeHead(404).end()}
});
const views=[["phone",{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1}],["desktop",{viewport:{width:1705,height:773},deviceScaleFactor:1}]];
const screens=require("../shots/v2-shots-list.cjs").filter(s=>!/^(logic-|preview-)/.test(s.name));

// بيشتغل جوه الصفحة
function probe(phone){
  const seen=el=>{const r=el.getBoundingClientRect();if(r.width<1||r.height<1)return null;
    if(!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))return null;return r};
  const cv=document.createElement("canvas");cv.width=cv.height=1;const cx=cv.getContext("2d",{willReadFrequently:true});
  const rgba=c=>{cx.clearRect(0,0,1,1);cx.fillStyle=c;cx.fillRect(0,0,1,1);const d=cx.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};
  const over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
  const lum=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
  const back=el=>{const stack=[];for(let e=el;e;e=e.parentElement){const s=getComputedStyle(e);if(s.backgroundImage!=="none")return null;
    const c=rgba(s.backgroundColor);if(c[3]>0){stack.push(c);if(c[3]>=.999)break}}
    return stack.reverse().reduce((b,c)=>over(c,b),[255,255,255,1])};
  const label=el=>(el.getAttribute("aria-label")||el.innerText||el.className||el.tagName).toString().trim().replace(/\s+/g," ").slice(0,34);
  const r={sizes:{},radii:{},low:[],tiny:[],small:[],zoom:[],nameless:[],heights:{},cut:[],title:null,overflow:0};
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=walker.nextNode()){
    const t=n.data.trim(),el=n.parentElement;if(!t||!el||/^(SCRIPT|STYLE|OPTION|TITLE)$/.test(el.tagName)||el.closest("svg"))continue;
    if(!seen(el))continue;
    const s=getComputedStyle(el),fs=parseFloat(s.fontSize);r.sizes[fs]=(r.sizes[fs]||0)+1;
    if(fs<12)r.tiny.push(fs+" "+t.slice(0,24));
    if(el.scrollWidth>el.clientWidth+2&&s.overflowX!=="visible"&&el.clientWidth)r.cut.push(t.slice(0,30));
    if(el.closest(":disabled,[aria-disabled=true]"))continue;
    const bg=back(el);if(!bg)continue;
    const fg=over(rgba(s.color),bg),a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    if(ratio<(fs>=24||(fs>=18.66&&+s.fontWeight>=700)?3:4.5))r.low.push(ratio.toFixed(2)+" "+t.slice(0,24));
  }
  for(const el of document.querySelectorAll("a[href],button,select,input,textarea,[role=button],[role=tab],[role=radio],[role=switch]")){
    const b=seen(el);if(!b||el.disabled||el.type==="hidden"||el.type==="file")continue;
    const min=phone?44:28;
    if((b.height<min-.5||b.width<min-.5)&&!/^(checkbox|radio)$/.test(el.type))r.small.push(Math.round(b.width)+"×"+Math.round(b.height)+" "+label(el));
    if(phone&&/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)&&!/^(checkbox|radio|range|color)$/.test(el.type)&&parseFloat(getComputedStyle(el).fontSize)<16)r.zoom.push(label(el));
    if(!(el.getAttribute("aria-label")||el.getAttribute("aria-labelledby")||el.innerText?.trim()||el.title||el.labels?.length||el.placeholder))r.nameless.push(el.outerHTML.slice(0,90));
    if(el.tagName==="BUTTON"||el.getAttribute("role")==="button"){const h=Math.round(b.height);r.heights[h]=(r.heights[h]||0)+1}
    const rad=getComputedStyle(el).borderTopLeftRadius;r.radii[rad]=(r.radii[rad]||0)+1;
  }
  const h=[...document.querySelectorAll("h1,h2")].find(seen);
  if(h){const b=h.getBoundingClientRect(),s=getComputedStyle(h);r.title={tag:h.tagName,size:s.fontSize,font:s.fontFamily.split(",")[0].replace(/"/g,""),weight:s.fontWeight,top:Math.round(b.top),right:Math.round(innerWidth-b.right),text:h.innerText.slice(0,30)}}
  r.overflow=Math.max(0,document.documentElement.scrollWidth-innerWidth);
  return r;
}
(async()=>{
  await fs.mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const base="http://127.0.0.1:"+server.address().port,browser=await chromium.launch(),all=[];
  for(const [kind,opt] of views)for(const shot of screens){
    const id=shot.name+"-"+kind;if(only&&!only.test(id))continue;
    const page=await browser.newPage({...opt,locale:"ar-EG",timezoneId:"Africa/Cairo"}),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    try{
      await page.goto(base+"/tests/v2-preview/index.html");
      await page.waitForFunction(()=>window.MawaeidiV2&&document.getElementById("v2Frame"),null,{timeout:20000});
      await page.addScriptTag({url:base+"/admin-device-report.js?v=1"});await page.addScriptTag({url:base+"/tests/shots/v2-shots-stubs.js"});
      await page.waitForTimeout(700);
      const t0=Date.now();
      await page.evaluate(([a,b,c])=>window.__shotGo(a,b,c),[shot.go,shot.params||{},shot.state||null]);
      await page.waitForTimeout(1500);
      let frame=null;for(const f of page.frames())if(/\/v2\/D-/.test(f.url()))frame=/sheet=1/.test(f.url())||!frame?f:frame;
      const data=await frame.evaluate(probe,kind==="phone");
      all.push({id,name:shot.name,kind,url:frame.url().split("/").pop(),errors,...data});
      await page.screenshot({path:path.join(out,id+".jpg"),type:"jpeg",quality:70});
    }catch(e){all.push({id,name:shot.name,kind,failed:e.message.slice(0,160)})}
    await page.close();
  }
  await browser.close();server.close();
  await fs.writeFile(path.join(out,"report.json"),JSON.stringify(all,null,1));
  for(const kind of ["phone","desktop"]){
    const rows=all.filter(r=>r.kind===kind&&!r.failed);if(!rows.length)continue;
    const sum=k=>rows.reduce((n,r)=>n+r[k].length,0),merge=k=>{const m={};for(const r of rows)for(const [a,b] of Object.entries(r[k]))m[a]=(m[a]||0)+b;return m};
    console.log("\n== "+kind+" · "+rows.length+" screens");
    console.log({lowContrast:sum("low"),tinyText:sum("tiny"),smallTargets:sum("small"),iosZoomInputs:sum("zoom"),nameless:sum("nameless"),cutText:sum("cut"),overflowScreens:rows.filter(r=>r.overflow>1).map(r=>r.name),errors:rows.reduce((n,r)=>n+r.errors.length,0),noTitle:rows.filter(r=>!r.title).map(r=>r.name)});
    console.log("font sizes",JSON.stringify(merge("sizes")));console.log("radii",JSON.stringify(merge("radii")));console.log("button heights",JSON.stringify(merge("heights")));
    const titles={};for(const r of rows)if(r.title){const k=[r.title.font,r.title.size,r.title.weight].join(" ");(titles[k]??=[]).push(r.name)}console.log("titles",titles);
  }
  console.log("failed",all.filter(r=>r.failed).map(r=>r.id+": "+r.failed));
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
