"use strict";
// Adds the real monthly roll cache of v2/host.js (rollMonth, rollFailed, rollRetry) to a test host,
// reading from that host's own attendanceMonth, and the group list built from its lessons and students.
require("../../v2/student-link.js");
const fs=require("node:fs"),path=require("node:path");

const source=fs.readFileSync(path.join(__dirname,"../../v2/host.js"),"utf8");
const start=source.indexOf("  const rollCache=new Map();"),end=source.indexOf("  // الباقة: «فاضل كام حصة»",start);
if(start<0||end<start)throw new Error("The roll cache was not found in v2/host.js");
const cache=new Function("attendanceMonth","notify","user",
  `${source.slice(start,end).replaceAll("currentUser","user()")}\nreturn {rollMonth,rollFailed,rollRetry,rollStamp:()=>rollStamp};`);

module.exports=(H,{notify=()=>{},user=()=>({id:"u"})}={})=>Object.assign(H,cache(ym=>H.attendanceMonth(ym),notify,user),
  {groups:H.groups||(()=>globalThis.MawaeidiStudentLink.groupList(H.lessons(),H.students?.()||[],H.today()))});
