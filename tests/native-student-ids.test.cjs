const assert=require("node:assert/strict");
require("../schedule-time.js");
require("../lesson-model.js");
const model=global.MawaeidiLessonModel;
// The site links lessons to students by id. Saving from the app must keep those ids,
// otherwise every save from the phone would undo the linking on the site.
const lesson=model.normalizeLesson({id:"g1",name:"مجموعة",studentType:"group",groupStudents:["أحمد","نور"],studentIds:["abc123","def456","abc123","bad id!"],schedules:[{day:"الأحد",time:"18:00"}]});
assert.deepEqual(lesson.studentIds,["abc123","def456"]);
assert.deepEqual(model.normalizeLesson(lesson).studentIds,["abc123","def456"]);
assert.equal("studentIds" in model.normalizeLesson({id:"x",name:"y",schedules:[{day:"الأحد",time:"18:00"}]}),false);
console.log("Android keeps the lesson-to-student links when it saves.");
