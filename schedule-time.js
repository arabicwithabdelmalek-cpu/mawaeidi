(function installScheduleTime(root){
"use strict";
const TIME_RE=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const SCHEDULE_TIMEZONE="Africa/Cairo";
function textValue(value){return typeof value==="string"?value:""}
// تجهيز المنسّق هو الجزء البطيء، والدوال دي بتتنادى مئات المرات في الصفحة الواحدة: بنجهزه مرة لكل منطقة
const formatters=new Map();
function partsIn(date,locale,zone,options){
  const key=locale+"|"+zone+"|"+Object.keys(options).join();
  if(!formatters.has(key))formatters.set(key,new Intl.DateTimeFormat(locale,{timeZone:zone,...options}));
  return Object.fromEntries(formatters.get(key).formatToParts(date).filter(part=>part.type!=="literal").map(part=>[part.type,part.value]));
}
const DAY_PARTS={year:"numeric",month:"2-digit",day:"2-digit"};
const TIME_PARTS={hour:"2-digit",minute:"2-digit",hourCycle:"h23"};
const ALL_PARTS={...DAY_PARTS,...TIME_PARTS,second:"2-digit"};
const validZones=new Set();
function validTimeZone(value){
  const zone=textValue(value).trim();if(!zone)return false;
  if(validZones.has(zone))return true;
  try{new Intl.DateTimeFormat("en",{timeZone:zone}).format(new Date());validZones.add(zone);return true}catch{return false}
}
function validDateKey(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(textValue(value)))return false;
  const date=new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
function fmt(t){
  const value=TIME_RE.test(String(t))?String(t):"00:00";
  const[h,m]=value.split(":").map(Number),p=h>=12?"م":"ص";
  let hh=h%12;if(!hh)hh=12;
  return `${hh}:${String(m).padStart(2,"0")} ${p}`;
}
function mins(t){const value=TIME_RE.test(String(t))?String(t):"00:00";const[h,m]=value.split(":").map(Number);return h*60+m}
function zonedParts(date,zone){
  const parts=partsIn(date,"en-CA",zone,ALL_PARTS);
  return {year:Number(parts.year),month:Number(parts.month),day:Number(parts.day),hour:Number(parts.hour),minute:Number(parts.minute),second:Number(parts.second)};
}
function zoneOffsetMinutes(date,zone){
  const p=zonedParts(date,zone),rounded=Math.floor(date.getTime()/1000)*1000;
  return Math.round((Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-rounded)/60000);
}
function wallTimeToInstant(dateKey,time,zone=SCHEDULE_TIMEZONE){
  if(!validDateKey(dateKey)||!TIME_RE.test(String(time))||!validTimeZone(zone))return null;
  const [year,month,day]=dateKey.split("-").map(Number),[hour,minute]=String(time).split(":").map(Number),target=Date.UTC(year,month-1,day,hour,minute,0);
  let stamp=target;
  for(let i=0;i<5;i++){
    const next=target-zoneOffsetMinutes(new Date(stamp),zone)*60000;
    if(Math.abs(next-stamp)<1000){stamp=next;break}stamp=next;
  }
  const date=new Date(stamp);return Number.isFinite(date.getTime())?date:null;
}
function dateKeyInZone(date,zone){const p=zonedParts(date,zone);return `${p.year}-${String(p.month).padStart(2,"0")}-${String(p.day).padStart(2,"0")}`}
function timeKeyInZone(date,zone){const p=zonedParts(date,zone);return `${String(p.hour).padStart(2,"0")}:${String(p.minute).padStart(2,"0")}`}
function formattedTimeInZone(date,zone){return fmt(timeKeyInZone(date,zone))}
function dayShiftLabel(sourceDate,targetDate){return targetDate===sourceDate?"":targetDate>sourceDate?" · اليوم التالي":" · اليوم السابق"}
function currentDateKey(date=new Date()){
  try{
    const parts=partsIn(date,"en-CA",SCHEDULE_TIMEZONE,DAY_PARTS);
    return `${parts.year}-${parts.month}-${parts.day}`;
  }catch{return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10)}
}
function currentTimeKey(date=new Date()){
  try{
    const parts=partsIn(date,"en-GB",SCHEDULE_TIMEZONE,TIME_PARTS);
    return `${parts.hour}:${parts.minute}`;
  }catch{return `${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}`}
}
function addDaysToDateKey(value,daysToAdd){
  if(!validDateKey(value))return currentDateKey();
  const date=new Date(`${value}T12:00:00Z`);date.setUTCDate(date.getUTCDate()+Number(daysToAdd||0));return date.toISOString().slice(0,10);
}
function dayNameForDateKey(value){
  if(!validDateKey(value))return "";
  return ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"][new Date(`${value}T12:00:00Z`).getUTCDay()];
}
function occurrenceHasEnded(occurrence,nowDate=currentDateKey(),nowTime=currentTimeKey()){
  if(occurrence.date<nowDate){
    if(addDaysToDateKey(occurrence.date,1)!==nowDate)return true;
    return mins(occurrence.time)+Number(occurrence.duration||occurrence.lesson?.duration||60)<=1440+mins(nowTime);
  }
  if(occurrence.date>nowDate)return false;
  return mins(occurrence.time)+Number(occurrence.duration||occurrence.lesson?.duration||60)<=mins(nowTime);
}
function occurrenceHasStarted(occurrence,nowDate=currentDateKey(),nowTime=currentTimeKey()){
  if(occurrence.date<nowDate)return true;
  if(occurrence.date>nowDate)return false;
  return mins(occurrence.time)<=mins(nowTime);
}
root.MawaeidiScheduleTime=Object.freeze({validTimeZone,validDateKey,fmt,mins,zonedParts,zoneOffsetMinutes,wallTimeToInstant,dateKeyInZone,timeKeyInZone,formattedTimeInZone,dayShiftLabel,currentDateKey,currentTimeKey,addDaysToDateKey,dayNameForDateKey,occurrenceHasEnded,occurrenceHasStarted});
})(typeof window!=="undefined"?window:globalThis);
