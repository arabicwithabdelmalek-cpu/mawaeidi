// مواعيدي — تنسيق الوقت والتاريخ، المناطق الزمنية، ومواعيد الأسبوع.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function getOccurrences(list=lessons){
  return list.flatMap(l=>(Array.isArray(l.schedules)?l.schedules:[])
    .filter(s=>s&&days.includes(s.day)&&TIME_RE.test(textValue(s.time)))
    .map(s=>({lesson:l,day:s.day,time:s.time})));
}
function sourceLabel(lesson){
  return lesson.lessonSource==="center"?(lesson.centerName.trim()||"مركز"):"خاص";
}
function sourceColorFromLabel(label){
  if(label==="خاص")return PRIVATE_SOURCE_COLOR;
  let hash=0;
  for(const char of label)hash=(hash*31+char.codePointAt(0))>>>0;
  return SOURCE_COLORS[hash%SOURCE_COLORS.length];
}
function sourceColor(lesson){return sourceColorFromLabel(sourceLabel(lesson))}
function esc(s){return String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[ch]))}
function fmt(...args){return window.MawaeidiScheduleTime.fmt(...args)}
function mins(...args){return window.MawaeidiScheduleTime.mins(...args)}
function normalizeZoneSearch(...args){return window.MawaeidiWorldClockModel.normalizeZoneSearch(...args)}
function countryNameForZone(...args){return window.MawaeidiWorldClockModel.countryNameForZone(...args)}
function genericNameForZone(...args){return window.MawaeidiWorldClockModel.genericNameForZone(...args)}
function timeZoneCatalog(...args){return window.MawaeidiWorldClockModel.timeZoneCatalog(...args)}
function timeZoneEntry(...args){return window.MawaeidiWorldClockModel.timeZoneEntry(...args)}
function timeZoneShortLabel(...args){return window.MawaeidiWorldClockModel.timeZoneShortLabel(...args)}
function resolveTimeZoneText(...args){return window.MawaeidiWorldClockModel.resolveTimeZoneText(...args)}
function populateTimeZoneDatalist(id){
  const list=document.getElementById(id);if(!list)return;
  list.innerHTML="";const fragment=document.createDocumentFragment();
  timeZoneCatalog().forEach(entry=>{const option=document.createElement("option");option.value=entry.label;option.label=entry.zone;fragment.appendChild(option)});list.appendChild(fragment);
}
function setTimeZoneInput(input,zone){
  if(!input)return;const entry=timeZoneEntry(zone);
  input.value=entry?.label||"";input.dataset.zone=entry?.zone||"";input.dataset.zoneLabel=input.value;
}
function resolvedZoneFromInput(input){
  if(!input)return {entry:null,ambiguous:false,matches:[]};
  if(input.dataset.zone&&input.value===input.dataset.zoneLabel&&validTimeZone(input.dataset.zone))return {entry:timeZoneEntry(input.dataset.zone)||{zone:input.dataset.zone,label:input.value},ambiguous:false,matches:[]};
  const result=resolveTimeZoneText(input.value);
  if(result.entry){input.dataset.zone=result.entry.zone;input.dataset.zoneLabel=result.entry.label;input.value=result.entry.label}
  return result;
}
function zonedParts(...args){return window.MawaeidiScheduleTime.zonedParts(...args)}
function zoneOffsetMinutes(...args){return window.MawaeidiScheduleTime.zoneOffsetMinutes(...args)}
function wallTimeToInstant(...args){return window.MawaeidiScheduleTime.wallTimeToInstant(...args)}
function dateKeyInZone(...args){return window.MawaeidiScheduleTime.dateKeyInZone(...args)}
function timeKeyInZone(...args){return window.MawaeidiScheduleTime.timeKeyInZone(...args)}
function formattedTimeInZone(...args){return window.MawaeidiScheduleTime.formattedTimeInZone(...args)}
function dayShiftLabel(...args){return window.MawaeidiScheduleTime.dayShiftLabel(...args)}
function studentTimeInfo(occurrence){
  const zone=occurrence?.lesson?.studentTimeZone;if(!zone||!validTimeZone(zone)||!validDateKey(occurrence?.date)||!TIME_RE.test(occurrence?.time))return null;
  const instant=wallTimeToInstant(occurrence.date,occurrence.time,SCHEDULE_TIMEZONE);if(!instant)return null;
  const targetDate=dateKeyInZone(instant,zone),targetTime=timeKeyInZone(instant,zone),hour=Number(targetTime.slice(0,2));
  return {zone,label:timeZoneShortLabel(zone),time:fmt(targetTime),date:targetDate,shift:dayShiftLabel(occurrence.date,targetDate),odd:hour<6||hour>=23};
}
function studentTimeInline(occurrence){const info=studentTimeInfo(occurrence);return info?`🌍 ${info.time} · ${info.label}${info.shift}`:""}
function worldOffsetText(date,zone,baseZone=savedWorldClockBase()){return window.MawaeidiWorldClockModel.worldOffsetText(date,zone,baseZone)}
function worldDifferenceText(...args){return window.MawaeidiWorldClockModel.worldDifferenceText(...args)}
function worldHour12Label(...args){return window.MawaeidiWorldClockModel.worldHour12Label(...args)}

function worldCityArabicName(...args){return window.MawaeidiWorldClockModel.worldCityArabicName(...args)}
function worldFlagMarkup(code,country=""){
  const value=String(code||"").toUpperCase();
  if(!/^[A-Z]{2}$/.test(value))return '<span class="world-flag-fallback">🌐</span>';
  const lower=value.toLowerCase(),label=country?`علم ${country}`:"علم الدولة";
  return `<img class="world-country-flag-img" src="https://flagcdn.com/32x24/${lower}.png" srcset="https://flagcdn.com/64x48/${lower}.png 2x" width="24" height="18" alt="${esc(label)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="world-flag-fallback" hidden>🌐</span>`;
}
function worldFlagEmoji(...args){return window.MawaeidiWorldClockModel.worldFlagEmoji(...args)}
function worldMiniClockMarkup(date,zone,label=""){
  const parts=zonedParts(date,zone),minute=parts.minute+parts.second/60,hour=(parts.hour%12)+minute/60;
  const numbers=Array.from({length:12},(_,index)=>{
    const number=index+1,angle=number*30*Math.PI/180,x=50+38*Math.sin(angle),y=50-38*Math.cos(angle);
    return `<span class="world-mini-number" style="left:${x}%;top:${y}%">${number}</span>`;
  }).join("");
  return `<div class="world-mini-clock" style="--mini-hour:${hour*30}deg;--mini-minute:${minute*6}deg" role="img" aria-label="ساعة ${esc(label||timeZoneShortLabel(zone)||zone)}">${numbers}<i class="world-mini-center"></i></div>`;
}
function todayName(){return dayNameForDateKey(currentDateKey())}
function currentDateKey(...args){return window.MawaeidiScheduleTime.currentDateKey(...args)}
function currentTimeKey(...args){return window.MawaeidiScheduleTime.currentTimeKey(...args)}
function addDaysToDateKey(...args){return window.MawaeidiScheduleTime.addDaysToDateKey(...args)}
function monthBounds(period){
  if(!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(period))period=currentDateKey().slice(0,7);
  const [year,month]=period.split("-").map(Number);
  const start=`${year}-${String(month).padStart(2,"0")}-01`;
  const end=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
  return {start,end};
}
function monthLabel(period){
  const {start}=monthBounds(period);
  return new Date(`${start}T12:00:00Z`).toLocaleDateString("ar-EG-u-nu-latn",{month:"long",year:"numeric",timeZone:"UTC"});
}
function dayNameForDateKey(...args){return window.MawaeidiScheduleTime.dayNameForDateKey(...args)}
function selectedWeekAnchor(){return addDaysToDateKey(currentDateKey(),selectedWeekOffset*7)}
function weekDateForDay(day,anchor=selectedWeekAnchor()){
  const target=days.indexOf(day),current=days.indexOf(dayNameForDateKey(anchor));
  return target<0||current<0?anchor:addDaysToDateKey(anchor,target-current);
}
function formatSessionDate(value,short=false){
  if(!validDateKey(value))return "تاريخ غير معروف";
  return new Date(`${value}T12:00:00Z`).toLocaleDateString("ar-EG-u-nu-latn",short
    ?{day:"numeric",month:"numeric",timeZone:"UTC"}
    :{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
}
function selectedWeekRangeLabel(){
  const start=weekDateForDay(days[0]),end=weekDateForDay(days[days.length-1]);
  const startDate=new Date(`${start}T12:00:00Z`),endDate=new Date(`${end}T12:00:00Z`);
  const sameMonth=start.slice(0,7)===end.slice(0,7);
  const first=startDate.toLocaleDateString("ar-EG-u-nu-latn",sameMonth?{day:"numeric",timeZone:"UTC"}:{day:"numeric",month:"long",timeZone:"UTC"});
  const last=endDate.toLocaleDateString("ar-EG-u-nu-latn",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
  return `${first} — ${last}`;
}
