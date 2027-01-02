const CACHE_PREFIX="mawaeidi-shell-";
const CACHE_NAME=CACHE_PREFIX+"v212";
const APP_SHELL=[
  "./",
  "./index.html",
  "./pb-compat.js?v=4",
  "./v2/student-link.js?v=2",
  "./v2/host.js?v=86",
  "./v2/time-picker.js?v=2",
  "./v2/alarm-ring.js?v=2",
  "./v2/assets/alarms/bells.mp3?v=1",
  "./v2/assets/alarms/kalimba.mp3?v=1",
  "./v2/assets/alarms/rast.mp3?v=1",
  "./v2/assets/alarms/marimba.mp3?v=1",
  "./v2/assets/alarms/classic.mp3?v=1",
  "./v2/assets/alarms/digital.mp3?v=1",
  "./v2/assets/alarms/calm.mp3?v=1",
  "./v2/tools.js?v=5",
  "./v2/tools.css?v=4",
  "./v2/today.css?v=17",
  "./v2/day-tools.css?v=9",
  "./v2/day-tools.js?v=6",
  "./v2/assets/nile.svg?v=1",
  "./v2/assets/river-days.svg?v=1",
  "./v2/type.css?v=1",
  "./v2/assets/fonts/cairo-arabic-wght.woff2?v=1",
  "./v2/assets/fonts/cairo-latin-wght.woff2?v=1",
  "./v2/assets/fonts/noto-kufi-arabic-arabic-wght.woff2?v=1",
  "./v2/assets/fonts/noto-kufi-arabic-latin-wght.woff2?v=1",
  "./v2/assets/fonts/ibm-plex-sans-arabic-arabic-400.woff2?v=1",
  "./v2/assets/fonts/ibm-plex-sans-arabic-latin-400.woff2?v=1",
  "./v2/assets/fonts/ibm-plex-sans-arabic-arabic-500.woff2?v=1",
  "./v2/assets/fonts/ibm-plex-sans-arabic-latin-500.woff2?v=1",
  "./v2/assets/fonts/ibm-plex-sans-arabic-arabic-600.woff2?v=1",
  "./v2/assets/fonts/ibm-plex-sans-arabic-latin-600.woff2?v=1",
  "./v2/assets/fonts/ibm-plex-sans-arabic-arabic-700.woff2?v=1",
  "./v2/assets/fonts/ibm-plex-sans-arabic-latin-700.woff2?v=1",
  "./v2/assets/fonts/reem-kufi-arabic-wght.woff2?v=1",
  "./v2/assets/fonts/reem-kufi-latin-wght.woff2?v=1",
  "./v2/river.js?v=7",
  "./v2/river.css?v=11",
  "./v2/shell.css?v=2",
  "./v2/feel.css?v=5",
  "./v2/week-room.css?v=1",
  "./v2/week-room.js?v=2",
  "./v2/scene.css?v=2",
  "./v2/scene.js?v=3",
  "./v2/motion.css?v=1",
  "./v2/motion.js?v=2",
  "./v2/roster.css?v=6",
  "./v2/pages.css?v=7",
  "./v2/solo.css?v=2",
  "./v2/money.css?v=2",
  "./v2/money.js?v=2",
  "./v2/status.css?v=6",
  "./v2/status.js?v=1",
  "./v2/profile.css?v=3",
  "./v2/student-form.css?v=4",
  "./v2/group-pick.css?v=1",
  "./v2/world.css?v=2",
  "./students/index.html",
  "./students/student-registry.css?v=14",
  "./students/student-workspace-upgrade.css?v=1",
  "./backup-manager.js?v=4",
  "./schedule-concurrency.js?v=1",
  "./schedule-time.js?v=4",
  "./lesson-model.js?v=13",
  "./session-state.js?v=7",
  "./lesson-answer.js?v=1",
  "./package-model.js?v=6",
  "./money-model.js?v=2",
  "./world-clock-model.js?v=1",
  "./attendance-model.js?v=6",
  "./attendance.js?v=5",
  "./attendance.css?v=4",
  "./app/01-config.js?v=53",
  "./app/02-state.js?v=53",
  "./app/03-dialogs-install.js?v=53",
  "./app/04-world-clock.js?v=53",
  "./app/05-notifications.js?v=53",
  "./app/06-history-trash.js?v=53",
  "./app/07-backup.js?v=53",
  "./app/08-auth-sync.js?v=53",
  "./app/09-time-format.js?v=53",
  "./app/10-session-status.js?v=53",
  "./app/11-schedule-views.js?v=53",
  "./app/12-week-view.js?v=53",
  "./app/13-lesson-editor.js?v=53",
  "./app/14-boot.js?v=53",
  "./lesson-recap.js?v=3",
  "./styles/lesson-recap.css?v=1",
  "./events.js?v=3",
  "./events.css?v=1",
  "./iphone-pwa.js?v=1",
  "./iphone-pwa.css?v=1",
  "./ipad-pwa.js?v=3",
  "./ipad-pwa.css?v=1",
  "./students/student-workspace-upgrade.js?v=3",
  "./students/student-registry.js?v=27",
  "./account.js?v=4",
  "./activity-tracker.js?v=5",
  "./account-page.js?v=7",
  "./day-order.js?v=3",
  "./header-refinement.css?v=4",
  "./styles/base.css?v=1",
  "./styles/theme.css?v=2",
  "./styles/today-and-month.css?v=2",
  "./styles/android-download.css?v=1",
  "./icons/logo-cutout.svg?v=1",
  "./manifest.webmanifest",
  "./icons/huruf-background.png",
  "./icons/kufi-quote.png",
  "./icons/favicon-32.png?v=2",
  "./icons/icon-192.png?v=2",
  "./icons/icon-512.png?v=2",
  "./icons/apple-touch-icon.png?v=2"
];

self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate",event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;

  if(request.mode==="navigate"){
    const homePath=new URL("./",self.registration.scope).pathname;
    const indexPath=new URL("./index.html",self.registration.scope).pathname;
    const studentsPath=new URL("./students/index.html",self.registration.scope).pathname;
    const studentsDirectoryPath=new URL("./students/",self.registration.scope).pathname;
    const fallback=(url.pathname===studentsPath||url.pathname===studentsDirectoryPath)?"./students/index.html":
      (url.pathname===homePath||url.pathname===indexPath)?"./index.html":null;

    // Never cache admin.html (or another route) under the main site's offline
    // fallback. A manager visiting the admin page must not replace index.html.
    if(!fallback)return;
    event.respondWith((async()=>{
      try{
        const response=await fetch(request,{cache:"no-cache"});
        if(response.ok){
          try{
            const cache=await caches.open(CACHE_NAME);
            await cache.put(fallback,response.clone());
          }catch{/* Network response is usable even if offline caching fails. */}
        }
        return response;
      }catch{
        return await caches.match(fallback)||Response.error();
      }
    })());
    return;
  }

  if(APP_SHELL.some(path=>new URL(path,self.registration.scope).href===url.href)){
    // Only explicitly versioned assets in the current release cache are
    // eligible for cache-first. Navigation and unversioned files remain
    // network-first; an asset miss always fetches the exact requested URL.
    const versioned=url.searchParams.has("v")&&/^\d+$/.test(url.searchParams.get("v"));
    event.respondWith((async()=>{
      if(versioned){
        try{
          const cache=await caches.open(CACHE_NAME);
          const cached=await cache.match(request);
          if(cached?.ok)return cached;
        }catch{/* A cache failure must not block network loading. */}
      }
      try{
        const response=await fetch(request,{cache:"no-cache"});
        if(response.ok){
          try{
            const cache=await caches.open(CACHE_NAME);
            await cache.put(request,response.clone());
          }catch{/* Ignore quota/cache errors without dropping fresh content. */}
        }
        return response;
      }catch{
        return await caches.match(request)||Response.error();
      }
    })());
  }
});

self.addEventListener("push",event=>{
  let data={};
  try{data=event.data?.json()||{}}catch{data={body:event.data?.text()||"لديك حصة قريبة."}}
  const title=data.title||"موعد حصة قريب";
  // «الحصة دي اتاخدت؟»: السيرفر بيبعت السؤال وزرارينه (pb/ask.go)
  const ask=data.ask&&typeof data.ask==="object"?data.ask:null;
  const options={
    body:data.body||"افتح مواعيدي لمراجعة التفاصيل.",
    icon:"./icons/icon-192.png?v=2",
    badge:"./icons/icon-192.png?v=2",
    lang:"ar",
    dir:"rtl",
    tag:data.tag||"mawaeidi-reminder",
    renotify:Boolean(data.tag),
    silent:false,
    vibrate:[220,120,220],
    requireInteraction:true,
    timestamp:Number(data.timestamp)||Date.now(),
    data:{url:data.url||"./",...(ask?{ask}:{})},
    actions:Array.isArray(data.actions)&&data.actions.length?data.actions.slice(0,2):[{action:"open",title:"فتح الجدول"}]
  };
  event.waitUntil((async()=>{
    await self.registration.showNotification(title,options);
    // سؤال آخر اليوم بيجمع الحصص اللي فاضلة، فالأسئلة القديمة عنها بتتشال
    if(ask?.k!=="day")return;
    try{for(const old of await self.registration.getNotifications())if(old.data?.ask?.k==="one"&&old.data.ask.d===ask.d)old.close()}catch{/* Not supported here. */}
  })());
});

// An open window records the answer itself, without reloading. No reply means that it is gone,
// still loading or an older version: then the link carries the answer.
function handOver(client,search){
  return new Promise(done=>{
    const channel=new MessageChannel(),timer=setTimeout(()=>done(false),1500);
    channel.port1.onmessage=()=>{clearTimeout(timer);done(true)};
    client.postMessage({type:"mawaeidi-ask",search},[channel.port2]);
  });
}
async function answerQuestion(ask,action){
  const day=ask.k==="day",query=new URLSearchParams({ask:(day?["all","list"]:["yes","no"]).includes(action)?action:day?"list":"open"});
  for(const key of ["u","l","d","t"])if(ask[key])query.set(key,ask[key]);
  const scope=new URL(self.registration.scope),search="?"+query,link=new URL("./"+search,scope).href;
  // The main page only: not admin.html, and not «ادخل حسابه», which shows someone else's account.
  const open=(await self.clients.matchAll({type:"window",includeUncontrolled:true})).filter(client=>{
    const url=new URL(client.url);
    return url.origin===scope.origin&&[scope.pathname,scope.pathname+"index.html"].includes(url.pathname)&&!url.searchParams.has("view");
  });
  const client=open.find(item=>item.focused)||open.find(item=>item.visibilityState==="visible")||open[0];
  if(!client)return self.clients.openWindow(link);
  try{await client.focus()}catch{/* The window still gets the answer. */}
  if(await handOver(client,search))return;
  try{await client.navigate(link)}catch{return self.clients.openWindow(link)}
}

self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const ask=event.notification.data?.ask;
  if(ask){event.waitUntil(answerQuestion(ask,event.action));return}
  const target=new URL(event.notification.data?.url||"./",self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({type:"window",includeUncontrolled:true}).then(async clients=>{
      const existing=clients.find(client=>client.url.startsWith(self.registration.scope));
      if(existing){
        if("navigate" in existing&&existing.url!==target)await existing.navigate(target);
        return existing.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});

