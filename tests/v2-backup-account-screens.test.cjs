"use strict";
// النسخة الاحتياطية (مشفّرة أو ZIP)، استرجاع نسخة، والأمان والدخول.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const window={};
const context={window,console,setTimeout,clearTimeout,Intl,Date,queueMicrotask,localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/screens.js"),"utf8"),context);
vm.runInNewContext(fs.readFileSync(require.resolve("../v2/rest.js"),"utf8"),context);
const A=window.V2A;
const same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const tick=()=>new Promise(done=>setImmediate(done));
const component=(state={})=>({state,setState(patch){this.state=Object.assign({},this.state,patch)}});
const ev={preventDefault(){}};
const input=v=>({target:{value:v}});
const calls={backup:[],inspect:[],run:[],cancel:0,pw:[],mail:[],logout:0,go:[],back:0};
let encrypted=true;
const H={ready:()=>true,params:()=>({}),go:(n,p)=>calls.go.push([n,p||{}]),back:()=>calls.back++,lastBackup:()=>null,
  encryptedBackup:async p=>{calls.backup.push(p);return {ok:true,warnings:0}},
  restoreIsEncrypted:async()=>encrypted,restoreCancel:()=>calls.cancel++,
  restoreInspect:async(f,pw)=>{calls.inspect.push(pw);if(encrypted&&!pw)return {ok:false,needPassword:true};if(pw==="bad")return {ok:false,text:"كلمة السر غلط"};
    return {ok:true,contents:{schedule:14,students:2,photos:1,missingPhotos:0,settings:true,trash:null}}},
  restoreRun:async sp=>{calls.run.push(sp);return {ok:true,text:"1 موعد جديد"}},
  changePassword:async (cur,p)=>{calls.pw.push([cur,p]);return cur==="wrong-old-pass"?{ok:false,text:"كلمة المرور الحالية مش صح"}:p==="leaked-password-1"?{ok:false,text:"الكلمة دي ظهرت في تسريبات"}:{ok:true}},
  changeEmail:async m=>{calls.mail.push(m);return {ok:true}},userEmail:()=>"me@example.com",logout:()=>calls.logout++};
const view=(name,c)=>A[name](c,{},H);

(async()=>{
  // النسخة: المشفّرة محتاجة كلمة 12 حرف، والـ ZIP محتاج الموافقة
  let c=component(),v=view("backup-export",c);
  assert.equal(v.enc,true);assert.equal(v.disabled,"false");
  v.pw1Set(input("short"));v=view("backup-export",c);v.download(ev);assert.match(c.state.msg,/12 حرف/);
  v.pw1Set(input("long-enough-pass"));v=view("backup-export",c);v.pw2Set(input("long-enough-pass"));v=view("backup-export",c);
  v.download(ev);await tick();assert.equal(calls.backup.pop(),"long-enough-pass");assert.equal(c.state.pw1,"");
  v=view("backup-export",c);v.kinds[1].pick(ev);v=view("backup-export",c);
  assert.equal(v.zip,true);assert.equal(v.disabled,"true");v.download(ev);assert.equal(calls.backup.length,0);
  v.flipAck({target:{checked:true}});v=view("backup-export",c);assert.equal(v.disabled,"false");
  v.download(ev);await tick();assert.equal(calls.backup.pop(),null);

  // الاسترجاع: الملف المشفّر محتاج الكلمة، والدمج محتاج نسخة أمان
  c=component();v=view("restore-flow",c);assert.equal(v.nextOff,"true");
  v.filePicked({target:{files:[{name:"mawaeidi-full-backup.mwb",size:3500000}],value:""}});await tick();v=view("restore-flow",c);
  assert.equal(v.s1,true);assert.match(v.fileMeta,/مشفّرة · 3.3 ميجا/);
  v.pwSet(input("bad"));v=view("restore-flow",c);v.next(ev);await tick();v=view("restore-flow",c);assert.equal(v.msg,"كلمة السر غلط");
  v.pwSet(input("right-pass"));v=view("restore-flow",c);v.next(ev);await tick();v=view("restore-flow",c);
  assert.equal(v.s2,true);same(v.contents.map(x=>x.v),["14 حصة","طالبين","صورة واحدة","عرض الجدول والساعة"]);
  v.sp1Set(input("safety-password"));v=view("restore-flow",c);v.sp2Set(input("other"));v=view("restore-flow",c);v.next(ev);assert.match(c.state.msg,/مش زي بعض/);
  v.sp2Set(input("safety-password"));v=view("restore-flow",c);v.next(ev);await tick();v=view("restore-flow",c);
  assert.equal(calls.run.pop(),"safety-password");assert.equal(v.s3,true);assert.equal(v.doneText,"1 موعد جديد");
  v.next(ev);same(calls.go.pop(),["home",{}]);
  encrypted=false;c=component();v=view("restore-flow",c);v.filePicked({target:{files:[{name:"a.zip",size:2048}],value:""}});await tick();await tick();
  v=view("restore-flow",c);assert.equal(v.s2,true);assert.equal(calls.inspect.pop(),"");
  v.close(ev);assert.ok(calls.cancel>0);

  // الأمان: قوة الكلمة، والتطابق، والتسريبات، والبريد، والخروج بخطوتين
  c=component();v=view("account-security",c);assert.equal(v.email,"me@example.com");
  v.pw1Set(input("abc"));v=view("account-security",c);assert.match(v.strengthText,/قصيرة/);
  v.pw1Set(input("leaked-password-1"));v=view("account-security",c);v.pw2Set(input("leaked-password-1"));v=view("account-security",c);
  v.savePw(ev);await tick();v=view("account-security",c);assert.match(v.msg,/الحالية الأول/);assert.equal(calls.pw.length,0);
  v.pw0Set(input("wrong-old-pass"));v=view("account-security",c);
  v.savePw(ev);await tick();v=view("account-security",c);assert.match(v.msg,/الحالية مش صح/);
  v.pw0Set(input("old-pass-1234"));v=view("account-security",c);
  v.savePw(ev);await tick();v=view("account-security",c);assert.match(v.msg,/تسريبات/);
  v.pw1Set(input("Better-pass-2026!"));v=view("account-security",c);v.pw2Set(input("Better-pass-2026!"));v=view("account-security",c);
  assert.equal(v.bars.filter(b=>b.bg==="var(--ink)").length,4);
  v.savePw(ev);await tick();v=view("account-security",c);assert.match(v.msg,/اتغيّرت/);assert.equal(c.state.pw1,"");assert.equal(c.state.pw0,"");assert.deepEqual(calls.pw.at(-1),["old-pass-1234","Better-pass-2026!"]);
  v.tabs[1].pick(ev);v=view("account-security",c);v.mailSet(input("new@example.com"));v=view("account-security",c);
  v.sendMail(ev);await tick();assert.equal(calls.mail.pop(),"new@example.com");
  v=view("account-security",c);v.logout(ev);assert.equal(calls.logout,0);view("account-security",c).logout(ev);assert.equal(calls.logout,1);clearTimeout(c.__oa);
  console.log("✓ V2 backup export, restore flow and account security screens passed.");
})().catch(error=>{console.error(error);process.exit(1)});
