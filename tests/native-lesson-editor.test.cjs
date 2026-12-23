const {appSource}=require("./helpers/app-source.cjs");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
require("../attendance-model.js");

const app = appSource();
const rosterReader = app.slice(app.indexOf("function readGroupStudentFields(){"), app.indexOf("let attendanceConfigRequest"));
const validation = app.slice(app.indexOf("function nativeLessonValidateStep(step){"), app.indexOf("function nativeLessonPreviousStep(){"));
const errorHandling = app.slice(app.indexOf("function nativeLessonReportError("), app.indexOf("function nativeLessonGoToStep("));
const runWizard = new Function("window", "document", "nativeLessonGoToStep", rosterReader + errorHandling + validation + `
  return { nativeLessonNextStep, readGroupStudentFields };
`);

let focused;
const student = value => ({ value, focus() { focused = this; } });
const fields = {
  drawer: { dataset: { nativeLessonStep: "1" } },
  name: { value: "مجموعة القراءة" },
  studentType: { value: "group" },
  groupStudents: {},
  lessonSource: { value: "private" },
  studentTimeZoneInput: { value: "" },
  nativeLessonError: { hidden: true }
};
const roster = [student("   "), student("")];
const document = {
  getElementById: id => fields[id],
  querySelectorAll(selector) {
    assert.equal(selector, "#groupStudents input");
    return roster;
  },
  querySelector(selector) {
    return this.querySelectorAll(selector)[0];
  }
};
const window = { MawaeidiNative: { isNative: true }, MawaeidiAttendanceModel: globalThis.MawaeidiAttendanceModel };
const { nativeLessonNextStep, readGroupStudentFields } = runWizard(window, document, step => {
  fields.drawer.dataset.nativeLessonStep = String(step);
});

nativeLessonNextStep();
assert.equal(fields.drawer.dataset.nativeLessonStep, "1");
assert.equal(fields.nativeLessonError.hidden, false);
assert.match(fields.nativeLessonError.textContent, /اسم طالب/);
assert.equal(focused, roster[0]);

roster[1].value = " زينب، علي ";
roster.push(student("مريم"));
nativeLessonNextStep();
assert.equal(fields.drawer.dataset.nativeLessonStep, "2");
assert.equal(fields.nativeLessonError.hidden, true);
assert.deepEqual(readGroupStudentFields(), ["زينب", "علي", "مريم"]);

fields.drawer.dataset.nativeLessonStep = "1";
fields.studentType.value = "individual";
roster.length = 0;
nativeLessonNextStep();
assert.equal(fields.drawer.dataset.nativeLessonStep, "2");
console.log("Android lesson editor advances for valid group and individual lessons and reports a missing roster.");
