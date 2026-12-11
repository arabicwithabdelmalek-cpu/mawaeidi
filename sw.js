const CACHE_PREFIX="mawaeidi-shell-";
const CACHE_NAME=CACHE_PREFIX+"v126";
const APP_SHELL=[
  "./",
  "./index.html",
  "./students/index.html",
  "./students/student-registry.css?v=14",
  "./students/student-workspace-upgrade.css?v=1",
  "./backup-manager.js?v=3",
  "./schedule-concurrency.js?v=1",
  "./schedule-time.js?v=1",
  "./lesson-model.js?v=1",
  "./session-state.js?v=1",
  "./world-clock-model.js?v=1",
  "./attendance-model.js?v=4",
  "./attendance.js?v=5",
  "./attendance.css?v=4",
  "./app/01-config.js?v=35",
  "./app/02-state.js?v=35",
  "./app/03-dialogs-install.js?v=35",
  "./app/04-world-clock.js?v=35",
  "./app/05-notifications.js?v=35",
  "./app/06-history-trash.js?v=35",
  "./app/07-backup.js?v=35",
  "./app/08-auth-sync.js?v=35",
  "./app/09-time-format.js?v=35",
  "./app/10-session-status.js?v=35",
  "./app/11-schedule-views.js?v=35",
  "./app/12-week-view.js?v=35",
  "./app/13-lesson-editor.js?v=35",
  "./app/14-boot.js?v=35",
  "./redesign/rd-themes.js?v=1",
  "./redesign/rd-sounds.js?v=1",
  "./redesign/rd-feel.js?v=1",
  "./redesign/rd.js?v=6",
  "./redesign/rd-screens.js?v=2",
  "./redesign/rd-views.js?v=1",
  "./redesign/sounds/absent.mp3",
  "./redesign/sounds/alldone.mp3",
  "./redesign/sounds/back.mp3",
  "./redesign/sounds/excused.mp3",
  "./redesign/sounds/flip.mp3",
  "./redesign/sounds/page.mp3",
  "./redesign/sounds/present.mp3",
  "./redesign/sounds/remind.mp3",
  "./redesign/sounds/remove.mp3",
  "./redesign/sounds/save.mp3",
  "./redesign/sounds/sheetdown.mp3",
  "./redesign/sounds/sheetup.mp3",
  "./redesign/sounds/signature.mp3",
  "./redesign/sounds/tab.mp3",
  "./redesign/sounds/undo.mp3",
  "./redesign/fonts/rakkas-arabic-400-normal.woff2",
  "./redesign/img/empty-rest-day.webp",
  "./redesign/img/icon-center.webp",
  "./redesign/img/icon-group.webp",
  "./redesign/img/icon-individual.webp",
  "./redesign/img/icon-self.webp",
  "./redesign/img/time-dawn-m.webp",
  "./redesign/img/time-dawn.webp",
  "./redesign/img/time-night-m.webp",
  "./redesign/img/time-night.webp",
  "./redesign/img/time-noon-m.webp",
  "./redesign/img/time-noon.webp",
  "./redesign/img/time-sunset-m.webp",
  "./redesign/img/time-sunset.webp",
  "./events.js?v=1",
  "./events.css?v=1",
  "./iphone-pwa.js?v=1",
  "./iphone-pwa.css?v=1",
  "./ipad-pwa.js?v=2",
  "./ipad-pwa.css?v=1",
  "./students/student-workspace-upgrade.js?v=2",
  "./students/student-registry.js?v=21",
  "./account.js?v=3",
  "./activity-tracker.js?v=4",
  "./account-page.js?v=6",
  "./day-order.js?v=3",
  "./header-refinement.css?v=4",
  "./styles/base.css?v=1",
  "./styles/theme.css?v=1",
  "./styles/today-and-month.css?v=1",
  "./styles/android-download.css?v=1",
  "./redesign/rd-palette.css?v=2",
  "./redesign/rd.css?v=5",
  "./redesign/rd-screens.css?v=2",
  "./redesign/rd-views.css?v=1",
  "./redesign/img/splash-mobile.webp",
  "./redesign/img/splash-desktop.webp",
  "./redesign/img/login-bg.webp",
  "./redesign/img/world-hero.webp",
  "./redesign/img/empty-students.webp",
  "./redesign/img/pattern-tile.webp",
  "./redesign/img/trash-empty.webp",
  "./redesign/img/hist-edit.webp",
  "./redesign/img/state-reminder.webp",
  "./redesign/img/state-success.webp",
  "./redesign/img/backup-lock.webp",
  "./redesign/img/onboard-1.webp",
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
    data:{url:data.url||"./"},
    actions:[{action:"open",title:"فتح الجدول"}]
  };
  event.waitUntil(self.registration.showNotification(title,options));
});

self.addEventListener("notificationclick",event=>{
  event.notification.close();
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

