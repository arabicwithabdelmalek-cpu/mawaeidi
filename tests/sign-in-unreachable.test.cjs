"use strict";
// التطبيق كان بيقول «كلمة المرور غير صحيحة» لما السيرفر يرفض الاتصال نفسه (31 ديسمبر)
const assert=require("node:assert/strict"),test=require("node:test"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const source=read("app/08-auth-sync.js");
const cut=(from,to)=>{const a=source.indexOf(from),b=source.indexOf(to,a);assert.ok(a>=0&&b>a,from);return source.slice(a,b)};
const code=cut("function signInLockedText","async function activateSession");

async function signIn(error){
  const shown=[];
  const fields={authEmail:{value:"teacher@example.com"},authPassword:{value:"long-enough"},authConfirm:{value:""}};
  const context={console:{error(){}},Number,Math,authMode:"signin",cloudReady:false,recoveryUser:null,
    document:{getElementById:id=>fields[id]},setAuthBusy(){},setAuthMessage:t=>shown.push(t),
    activateSession:async()=>{},passwordResetMailReady:async()=>false,authRedirectUrl:()=>"",resetMailUnavailable:"",
    cloud:{auth:{signInWithPassword:async()=>error?{data:null,error}:{data:{user:{id:"1"}},error:null}}}};
  vm.createContext(context);
  vm.runInContext(code+"\nthis.run=submitAuth;this.failure=()=>signInFailure;",context);
  await context.run();
  return {text:shown.at(-1),failure:context.failure()};
}

test("السيرفر ما ردّش: الرسالة عن الاتصال مش عن كلمة المرور",async()=>{
  for(const error of [{code:"network_error",status:0},{code:"502",status:502}]){
    const r=await signIn(error);
    assert.match(r.text,/تعذّر الوصول إلى الخادم/);
    assert.doesNotMatch(r.text,/غير صحيحين/);
    assert.equal(r.failure,"unreachable");
  }
});
test("السيرفر فحص البيانات ورفضها: الرسالة القديمة زي ما هي",async()=>{
  const r=await signIn({code:"400",status:400});
  assert.equal(r.text,"البريد أو كلمة المرور غير صحيحين.");
  assert.equal(r.failure,"credentials");
});
test("القفل المؤقت لسه بيقول استنى كام دقيقة، والدخول الناجح ما بيسيبش سبب",async()=>{
  const locked=await signIn({code:"too_many_attempts",status:429,details:{retry_minutes:12}});
  assert.match(locked.text,/انتظر 12 دقيقة/);
  assert.equal(locked.failure,"locked");
  assert.equal((await signIn(null)).failure,"");
});
test("الشاشة الجديدة وصفحة الطلاب بيفرّقوا بين الحالتين برضه",()=>{
  assert.match(read("v2/host.js"),/signInFailure!=="locked"&&signInFailure!=="unreachable"/);
  assert.match(read("students/student-registry.js"),/unreachable\?"تعذّر الوصول إلى الخادم/);
});
