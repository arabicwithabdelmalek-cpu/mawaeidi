// الجدول على شكل أوضة المدرس: اليوم المفتوح بصور الصبح والعصر وبالليل، والأسبوع كله بنفس التلات فترات.
// screens.js بيحسب الأسبوع والتصفية، والملف ده بيرتبهم بس.
(function(){
  const U=window.V2U;if(!U)return;
  const {toMin,h12,fmtDay,lessonTitle,openStatus,briefDetails,countAr}=U;
  const SKY=[
    {k:"day",name:"الصبح",from:0,to:720,add:"10:00"},
    {k:"dusk",name:"العصر",from:720,to:1080,add:"16:00"},
    {k:"night",name:"بالليل",from:1080,to:1440,add:"19:00"}];
  const skyAt=min=>SKY.find(s=>min<s.to)||SKY[2];
  const place=o=>o.lesson.lessonSource==="center"&&o.lesson.centerName?o.lesson.centerName:"خاص";
  window.V2WeekRoom=function(c,H,{keys,today,dayIdx,byDay,wk=0}){
    const places=["خاص",...new Set((H.lessons?.()||[]).filter(L=>L.lessonSource==="center"&&L.centerName).map(L=>L.centerName))];
    const tint=o=>{const i=places.indexOf(place(o));return "dw-p"+(i<1?Math.max(i,0):1+(i-1)%4)};
    const next=wk===0?byDay.flat().find(o=>o.date===today&&!H.inactive(o)&&H.status(o)==="upcoming"):null;
    const mixed=new Set(byDay.flat().map(o=>o.lesson.type)).size>1;
    const row=o=>{
      const L=o.lesson,start=toMin(o.time),learn=L.type==="learn",off=H.inactive(o),zone=H.studentTime(o),isNext=o===next;
      const [status]=window.V2WeekStatus(H,o,false),waiting=status==="مستنية تسجيل",now=status==="دلوقتي";
      const ask=!learn&&L.attendance!=="off"&&!off&&(waiting||now||(o.date===today&&status==="قادمة"));
      const info=[briefDetails(H,o),place(o)==="خاص"?"":place(o)].filter(Boolean).join(" · "),clock=h12(start),name=lessonTitle(L);
      return {name,clock,hm:clock.split(" ")[0],open:openStatus(H,o),
        range:h12(start,false)+" – "+h12(start+(o.duration||L.duration||60)),
        meta:[U.durText(o.duration||L.duration||60),info].filter(Boolean).join(" · "),info,hasInfo:!!info,
        hasLocal:!!zone,local:zone?zone.time+" "+zone.label:"",hasTag:learn&&mixed,
        cls:tint(o)+(isNext?" next":"")+(off?" off":"")+(now?" now":"")+(waiting?" wait":""),
        ask,act:waiting?"سجّل":"الحضور",said:!ask&&status!=="قادمة",status,
        aria:name+"، "+fmtDay(o.date,{weekday:"long"})+" "+clock+"، "+(isNext?"القادمة":status)};
    };
    const inSky=(i,s)=>byDay[i].filter(o=>{const m=toMin(o.time);return m>=s.from&&m<s.to});
    const live=list=>list.filter(o=>!H.inactive(o)).length;
    const pick=i=>()=>{
      c.setState({v2d:i,v2turn:!(c.state||{}).v2turn});
      // على الموبايل اليوم اللي اتفتح ممكن يبقى بره الشاشة بعد ما اللي فوقه يتقفل
      requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelector(".dw-day.open")?.scrollIntoView({block:"nearest",behavior:"smooth"})));
    };
    const addOn=(key,t)=>()=>H.go("add",t?{d:key,t}:{d:key});
    const label=key=>Number(key.slice(8))+" "+fmtDay(key,{month:"long"});
    const turn=(c.state||{}).v2turn?"dw-a":"dw-b",sel=keys[dayIdx],mine=byDay[dayIdx];
    const roomDays=keys.map((key,i)=>{
      const list=byDay[i],open=i===dayIdx,n=live(list);
      const parts=SKY.map(s=>({k:s.k,name:s.name,rows:inSky(i,s).map(row)})).filter(p=>p.rows.length);
      const sky=!list.length?"rest":key===today?skyAt(toMin(H.nowTime())).k:parts[0].k;
      return {name:fmtDay(key,{weekday:"long"}),date:label(key),isToday:key===today,open,shut:!open,pick:pick(i),add:addOn(key),
        sky,sum:n?countAr(n):list.length?"ملغاة":"راحة",count:String(n),parts:open?parts:[],skies:parts.map(p=>({k:p.k})),pressed:String(open),
        cls:"dw-day"+(open?" open "+turn:"")+(key===today?" today":"")+(key<today?" past":"")};
    });
    return {roomDays,roomTurn:turn,roomName:fmtDay(sel,{weekday:"long"}),roomDate:label(sel)+(sel===today?" · النهارده":""),
      roomAdd:addOn(sel),roomHas:mine.length>0,roomRest:!mine.length,
      roomParts:SKY.map(s=>{const list=inSky(dayIdx,s),n=live(list);
        return {k:s.k,name:s.name,rows:list.map(row),none:!list.length,sum:n?countAr(n):list.length?"ملغاة":"مفيش حصص",add:addOn(sel,s.add)}}),
      roomWeek:SKY.map(s=>({k:s.k,name:s.name,cells:keys.map((key,i)=>{const list=inSky(i,s);
        return {rows:list.map(row),none:!list.length,cls:"dw-cell"+(i===dayIdx?" on":""),add:addOn(key,s.add),aria:"إضافة حصة "+fmtDay(key,{weekday:"long"})+" "+s.name}})})),
      roomPlaces:places.map((name,i)=>({name,cls:"dw-key dw-p"+(i<1?0:1+(i-1)%4)})),hasPlaces:places.length>1&&byDay.flat().some(o=>place(o)!=="خاص"),
      roomHours:()=>{c.setState({mode:"full"});requestAnimationFrame(()=>document.querySelector("#v2root .scroll")?.scrollTo(0,0))}};
  };
})();
