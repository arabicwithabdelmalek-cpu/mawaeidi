// صوت المنبه: الأصوات الجاهزة، الصوت الأساسي على الجهاز ده، والرنّ وانت فاتح الموقع.
// والموقع مقفول، الإشعار بيوصل من السيرفر بصوت الجهاز نفسه: المتصفحات ما بتسمحش للموقع يختار صوت الإشعار.
// جوه تطبيق أندرويد المنبه نفسه بيرن بالصوت المختار والموبايل مقفول، والأساسي هو نغمة الموبايل لحد ما يتغيّر.
(function(){
  if(window.MawaeidiAlarm)return;
  const TONES=[["bells","أجراس"],["kalimba","كاليمبا"],["rast","عود"],["marimba","ماريمبا"],["classic","جرس منبّه"],["digital","رنّة قوية"],["calm","هادي"]].map(([id,name])=>({id,name}));
  const native=window.MawaeidiNative?.isNative?window.MawaeidiNative:null;
  const PHONE="phone";let phoneTitle="";
  const KEY="mawaeidi.v2.alarmTone",RANG="mawaeidi.v2.rang";
  const RING_MS=30000,LATE_MS=90000;
  const known=id=>TONES.some(t=>t.id===id);
  const FIRST=native?PHONE:TONES[0].id;
  const nameOf=id=>native&&id===PHONE?"نغمة الموبايل"+(phoneTitle?" ("+phoneTitle+")":""):(TONES.find(t=>t.id===id)||TONES[0]).name;
  function main(){try{const v=localStorage.getItem(KEY);return known(v)?v:FIRST}catch{return FIRST}}
  function setMain(id){
    if(!known(id)&&!(native&&id===PHONE))return false;
    try{localStorage.setItem(KEY,id)}catch{return false}
    if(native)window.queueNativeAlarmSync?.(true);
    return true;
  }
  // اللي بيتبعت للمنبه الأصلي: فاضي يعني نغمة الموبايل
  function nativeSound(id){const v=known(id)?id:main();return v===PHONE?"":v}
  async function choosePhone(){const r=await native.chooseAlarmTone();if(r?.soundTitle)phoneTitle=r.soundTitle;return r}
  let audio=null,stopTimer=0;
  function stop(){clearTimeout(stopTimer);if(native)native.stopTonePreview().catch(()=>{});if(audio){try{audio.pause()}catch{}audio=null}}
  // بيرجع false لو المتصفح منع الصوت (الصفحة لسه ما اتداسش فيها)
  async function play(id,{loop=false}={}){
    stop();
    if(native){try{await native.previewTone(nativeSound(id));return true}catch{return false}}
    const a=audio=new Audio("./v2/assets/alarms/"+(known(id)?id:main())+".mp3?v=1");
    a.loop=loop;
    if(loop)stopTimer=setTimeout(stop,RING_MS);
    try{await a.play();return true}catch{if(audio===a)audio=null;return false}
  }
  let pending=new Map(),timer=0,source=null;
  const keyOf=a=>[a.event?"e":"l",a.lessonId||a.name,a.at,a.lead].join("|");
  // نفس التنبيه بيرن في تبويب واحد بس
  function claim(key,now){
    try{
      const seen=JSON.parse(localStorage.getItem(RANG)||"{}");
      if(seen[key])return false;
      const next={[key]:now};for(const k in seen)if(now-seen[k]<3600000)next[k]=seen[k];
      localStorage.setItem(RANG,JSON.stringify(next));
    }catch{}
    return true;
  }
  function tick(now=Date.now()){
    if(!source)return;
    let list=null;
    try{list=source.alerts()}catch{}
    if(!list){pending.clear();return}
    const fresh=new Map(list.filter(a=>a.fire<=now+120000).map(a=>[keyOf(a),a]));
    // اللي وقته لسه ما جاش واتشال من الجدول ما يرنش
    for(const [k,a] of pending)if(a.fire<=now)fresh.set(k,a);
    pending=fresh;
    const due=[...pending.entries()].filter(([,a])=>a.fire<=now);
    due.forEach(([k])=>pending.delete(k));
    const hit=due.filter(([k,a])=>now-a.fire<=LATE_MS&&claim(k,now)).map(([,a])=>a);
    if(hit.length)ring(hit[0]);
  }
  function banner(a,blocked){
    document.getElementById("mwRing")?.remove();
    const box=document.createElement("div"),text=document.createElement("div"),b=document.createElement("b"),s=document.createElement("span"),off=document.createElement("button");
    box.id="mwRing";box.dir="rtl";box.setAttribute("role","alert");
    box.style.cssText="position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483001;width:min(440px,calc(100vw - 24px));box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;background:#1d2b3e;color:#fff;box-shadow:0 18px 44px rgba(15,23,42,.4);font-family:'IBM Plex Sans Arabic','Cairo',sans-serif";
    text.style.cssText="flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.5";
    b.style.cssText="font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";s.style.cssText="font-size:13px;color:#cbd5e1";
    b.textContent=a.title;s.textContent=a.detail+(blocked?" · المتصفح منع الصوت لحد ما تدوس في الصفحة":"");
    off.type="button";off.textContent=blocked?"تمام":"إيقاف الصوت";
    off.style.cssText="flex:none;min-height:44px;padding:0 16px;border:0;border-radius:12px;background:#E7C984;color:#1d2b3e;font:700 14px 'IBM Plex Sans Arabic','Cairo',sans-serif;cursor:pointer";
    off.onclick=()=>{stop();box.remove()};
    text.append(b,s);box.append(text,off);document.body.appendChild(box);
    setTimeout(()=>box.remove(),RING_MS+30000);
  }
  async function ring(a){const ok=await play(a.sound||main(),{loop:true});banner({title:a.title,detail:a.detail},!ok)}
  // alerts() بترجع null لو التنبيهات مقفولة على الجهاز ده
  function start(alerts){source={alerts};if(!timer)timer=setInterval(()=>tick(),15000);tick()}
  window.MawaeidiAlarm={tones:TONES,nameOf,main,setMain,play,stop,start,tick,nativeSound,choosePhone:native?choosePhone:null,phone:native?PHONE:"",setPhoneTitle:t=>{phoneTitle=String(t||"")},isPlaying:()=>!!audio};
})();
