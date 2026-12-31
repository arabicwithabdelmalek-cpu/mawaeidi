// Design review fixes (Dec 19): countdown direction, attendance badge on every phone page,
// week counts without cancelled lessons, one-tap all present, group names without nested quotes.
const fs=require("fs"),path=require("path"),assert=require("assert");
const v2=path.join(__dirname,"..","v2");
const read=f=>fs.readFileSync(path.join(v2,f),"utf8");
for(const f of ["D-desktop.dc.html","D-home.dc.html"]){
  const s=read(f);
  assert(s.includes('<span dir="rtl" aria-label="{{countAria}}"'),f+": countdown must read right to left");
  assert(!s.includes('dir="ltr" aria-label="{{countAria}}"'),f+": old left-to-right countdown left");
  assert(s.includes('onClick="{{allPresent}}"'),f+": all-present button missing");
}
const phone=fs.readdirSync(v2).filter(f=>/^D-(?!desk).*\.dc\.html$/.test(f));
for(const f of phone){
  const s=read(f);
  const tab=s.match(/<a href="D-attendance\.dc\.html"(?![^>]*aria-current)[^>]*style="[^"]*flex-direction: column[^>]*>[\s\S]{0,700}?<\/a>/);
  if(tab)assert(tab[0].includes("{{pendingCount}}"),f+": attendance tab has no badge");
}
const screens=read("screens.js");
assert(screens.includes("shownByDay[i].filter(o=>!H.inactive(o)).length"),"desktop week counts must skip cancelled lessons");
assert(screens.includes("const allPresent=async"),"all-present action missing");
assert(screens.includes("goToday:()=>c.setState({v2wk:0,v2d:null})"),"phone week today button missing");
assert(!screens.includes('"تأكيد؟"'),"old confirm label left");
// lessonTitle: no «» around a name that already has quotes
const m=screens.match(/const lessonTitle=L=>[^\n]*/)[0];
const lessonTitle=eval("("+m.replace("const lessonTitle=","").replace(/;\s*$/,"")+")");
assert.equal(lessonTitle({studentType:"group",name:'درس "تقي"'}),'مجموعة درس "تقي"');
assert.equal(lessonTitle({studentType:"group",name:"النحو"}),"مجموعة «النحو»");
assert(!fs.readdirSync(v2).some(f=>f.startsWith("indow.")),"stray copy of screens.js must be removed");
console.log("Design review fixes: countdown, badges, week counts, all present, today button, group names passed.");
