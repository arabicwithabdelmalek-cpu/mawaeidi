// أسماء الطلاب بالعربي والإنجليزي: «رسول» = «Rasul»، و«- أكبر» (بشرطة قديمة) = «Akbar».
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"../v2/screens.js"),"utf8");
const start=src.indexOf("  const SK_AR="),end=src.indexOf("  // Roster IDs");
assert.ok(start>0&&end>start,"skel helper not found");
const skel=new Function(src.slice(start,end)+";return skel;")();
assert.equal(skel("رسول"),skel("Rasul"));
assert.equal(skel("- أكبر"),skel("Akbar"));
assert.equal(skel("محمد"),skel("Muhammad"));
assert.equal(skel("فاطمة"),skel("Fatima"));
assert.equal(skel("خديجة"),skel("Khadija"));
assert.notEqual(skel("رسول"),skel("Akbar"));
// اسم المجموعة في بيانات الطالب مقابل اسم حصة المجموعة في الجدول
const gs=src.indexOf("  const GROUP_WORDS="),ge=src.indexOf("  function sumStats(");
assert.ok(gs>0&&ge>gs,"group helpers not found");
const sameGroup=new Function("skel",src.slice(gs,ge)+";return (a,b)=>sameGroup(groupKey(a),groupKey(b));")(skel);
assert.equal(sameGroup("مجموعة تقي",'درس "تقي"'),true);
assert.equal(sameGroup("أكبر ومحمد",'درس "أكبر'),true);
assert.equal(sameGroup("علخان ومحمد",'مجموعة "مايكل"'),false);
assert.equal(sameGroup("","درس تقي"),false);
assert.equal(sameGroup("مجموعة","درس"),false);
console.log("Name skeleton: Arabic and Latin spellings, leading dashes, group names passed.");
