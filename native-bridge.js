(function initializeMawaeidiNativeBridge(){
  const capacitor=window.Capacitor;
  const platform=capacitor?.getPlatform?.()||"web";
  const native=Boolean(capacitor?.isNativePlatform?.()||platform==="android"||platform==="ios");
  let lastAlarmFingerprint="";
  let updateCheckPromise=null;
  const RELEASES_ENDPOINT="https://api.github.com/repos/arabicwithabdelmalek-cpu/mawaeidi/releases?per_page=10";
  const UPDATE_CACHE_KEY="mawaeidi-native-update-cache-v2";
  const UPDATE_DISMISS_KEY="mawaeidi-native-update-dismissed-v1";
  const UPDATE_CHECK_INTERVAL=6*60*60*1000;

  function mobilePlugin(){return window.Capacitor?.Plugins?.MawaeidiMobile||null}
  const authStorage=native&&platform==="android"?{
    async getItem(key){
      const result=await mobilePlugin().getAuthItem({key});
      if(typeof result?.value==="string")return result.value;
      const previous=localStorage.getItem(key);
      if(previous!==null){
        await mobilePlugin().setAuthItem({key,value:previous});
        localStorage.removeItem(key);
      }
      return previous;
    },
    async setItem(key,value){
      await mobilePlugin().setAuthItem({key,value});
      localStorage.removeItem(key);
    },
    async removeItem(key){
      await mobilePlugin().removeAuthItem({key});
      localStorage.removeItem(key);
    }
  }:null;
  function plugin(){return window.Capacitor?.Plugins?.MawaeidiAlarm||null}
  async function invoke(method,options={}){
    const target=plugin();
    if(!native||!target||typeof target[method]!=="function")throw new Error("native_alarm_unavailable");
    return target[method](options);
  }
  function fingerprint(payload){
    const alarms=Array.isArray(payload?.alarms)?payload.alarms:[];
    return JSON.stringify([payload?.userId||"",payload?.enabled!==false,payload?.eventsReady,payload?.eventVersions,alarms.map(item=>[item.id,item.fireAt,item.title,item.lessonName,item.body,item.sound||""])]);
  }
  function normalizedVersion(value){return String(value||"").trim().replace(/^v/i,"").split("+")[0]}
  function versionParts(value){
    const match=normalizedVersion(value).match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
    if(!match)return null;
    return {core:match.slice(1,4).map(Number),pre:match[4]?match[4].split("."):[]};
  }
  function compareVersions(left,right){
    const a=versionParts(left),b=versionParts(right);
    if(!a||!b)return 0;
    for(let index=0;index<3;index++)if(a.core[index]!==b.core[index])return a.core[index]>b.core[index]?1:-1;
    if(!a.pre.length&&!b.pre.length)return 0;
    if(!a.pre.length)return 1;
    if(!b.pre.length)return -1;
    const length=Math.max(a.pre.length,b.pre.length);
    for(let index=0;index<length;index++){
      if(a.pre[index]===undefined)return -1;
      if(b.pre[index]===undefined)return 1;
      if(a.pre[index]===b.pre[index])continue;
      const aNumber=/^\d+$/.test(a.pre[index]),bNumber=/^\d+$/.test(b.pre[index]);
      if(aNumber&&bNumber)return Number(a.pre[index])>Number(b.pre[index])?1:-1;
      if(aNumber!==bNumber)return aNumber?-1:1;
      return a.pre[index]>b.pre[index]?1:-1;
    }
    return 0;
  }
  function trustedUpdateUrl(value){
    try{
      const url=new URL(value);
      return url.protocol==="https:"&&url.hostname==="github.com"&&url.pathname.startsWith("/arabicwithabdelmalek-cpu/mawaeidi/releases/");
    }catch{return false}
  }
  function releaseUpdate(releases,currentVersion){
    return (Array.isArray(releases)?releases:[])
      .filter(item=>item&&!item.draft&&versionParts(item.tag_name))
      .map(item=>{
        const asset=(Array.isArray(item.assets)?item.assets:[]).find(entry=>/^Mawaeidi-[0-9A-Za-z.-]+\.apk$/i.test(entry?.name||"")&&trustedUpdateUrl(entry?.browser_download_url)&&/^sha256:[a-f0-9]{64}$/i.test(entry?.digest||""));
        return asset?{available:true,currentVersion,latestVersion:normalizedVersion(item.tag_name),downloadUrl:asset.browser_download_url,releaseUrl:item.html_url||asset.browser_download_url,name:asset.name,sha256:asset.digest.slice(7),notes:String(item.body||"").slice(0,1200)}:null;
      })
      .filter(Boolean)
      .filter(item=>compareVersions(item.latestVersion,currentVersion)>0)
      .sort((a,b)=>compareVersions(b.latestVersion,a.latestVersion))[0]||{available:false,currentVersion};
  }
  function cachedUpdate(currentVersion,force){
    if(force)return null;
    try{
      const cache=JSON.parse(localStorage.getItem(UPDATE_CACHE_KEY)||"null");
      return cache&&cache.currentVersion===currentVersion&&Date.now()-cache.checkedAt<UPDATE_CHECK_INTERVAL?cache.update:null;
    }catch{return null}
  }
  function renderUpdateBanner(update,{force=false}={}){
    document.getElementById("nativeUpdateBanner")?.remove();
    if(!update?.available)return;
    if(!force&&localStorage.getItem(UPDATE_DISMISS_KEY)===update.latestVersion)return;
    const app=document.querySelector(".app"),header=app?.querySelector(".header");
    if(!app||!header)return;
    const banner=document.createElement("section");
    banner.id="nativeUpdateBanner";
    banner.className="native-update-banner";
    banner.setAttribute("role","status");
    const copy=document.createElement("div");
    const title=document.createElement("strong");
    title.textContent=`تحديث جديد: ${update.latestVersion}`;
    const detail=document.createElement("span");
    detail.textContent=`نسختك الحالية ${update.currentVersion}. حمّل النسخة الأحدث ثم ثبّتها فوق التطبيق.`;
    copy.append(title,detail);
    const actions=document.createElement("div");
    actions.className="native-update-actions";
    const download=document.createElement("button");
    download.type="button";
    download.className="native-update-download";
    download.textContent="تحديث الآن";
    const feedback=document.createElement("small");
    feedback.setAttribute("role","status");
    if(update.notes){const notes=document.createElement("span");notes.textContent=update.notes;copy.append(notes);}
    copy.append(feedback);
    download.addEventListener("click",async()=>{
      download.disabled=true;
      download.textContent="جارٍ التحديث…";
      feedback.textContent="جارٍ تنزيل الإصدار والتحقق منه…";
      try{
        const result=await api.openUpdate(update);
        feedback.textContent=result?.permissionRequired?"اسمح بالتثبيت من مواعيدي ثم ارجع واضغط تحديث الآن.":"وافق على تثبيت التحديث في نافذة أندرويد.";
      }catch(error){feedback.textContent="تعذّر تنزيل التحديث أو التحقق منه. حاول مرة أخرى.";console.warn("Update failed",error)}
      finally{download.disabled=false;download.textContent="تحديث الآن"}
    });
    const later=document.createElement("button");
    later.type="button";
    later.className="native-update-later";
    later.textContent="لاحقًا";
    later.addEventListener("click",()=>{localStorage.setItem(UPDATE_DISMISS_KEY,update.latestVersion);banner.remove()});
    actions.append(download,later);
    banner.append(copy,actions);
    header.insertAdjacentElement("afterend",banner);
  }

  if(native){
    document.documentElement.classList.add("native-app-root");
    document.body?.classList.add("native-app");
    document.documentElement.dataset.nativePlatform=platform;
  }

  const api={
    isNative:native,
    platform,
    authStorage,
    async saveScheduleDraft({filename,json}){
      if(!native||platform!=="android")throw new Error("native_save_unavailable");
      return mobilePlugin().saveScheduleDraft({filename,json});
    },
    async saveBackupFile({filename,blob}){
      if(!native||platform!=="android"||!/^\[object (Blob|File)\]$/.test(Object.prototype.toString.call(blob)))throw new Error("native_backup_save_unavailable");
      const target=mobilePlugin();
      if(!target||typeof target.beginBackupSave!=="function")throw new Error("native_backup_save_unavailable");
      const result=await target.beginBackupSave({filename,size:blob.size});
      if(result?.saved===false)return {saved:false};
      if(typeof result?.token!=="string")throw new Error("native_backup_save_unavailable");
      const token=result.token;
      try{
        const chunkSize=256*1024;
        for(let offset=0;offset<blob.size;offset+=chunkSize){
          const bytes=new Uint8Array(await blob.slice(offset,offset+chunkSize).arrayBuffer());
          let binary="";
          for(let start=0;start<bytes.length;start+=8192)binary+=String.fromCharCode(...bytes.subarray(start,start+8192));
          await target.writeBackupChunk({token,offset,data:btoa(binary)});
        }
        const saved=await target.finishBackupSave({token});
        if(saved?.saved!==true)throw new Error("native_backup_write_failed");
        return saved;
      }catch(error){
        try{await target.abortBackupSave({token})}catch{}
        throw error;
      }
    },
    async getAlarmState(userId){
      if(!native)return {available:false,enabled:false,pendingCount:0};
      try{return {available:true,...await invoke("getState",userId?{userId}:{})}}
      catch(error){console.warn("تعذّرت قراءة حالة منبّه التطبيق.",error);return {available:false,enabled:false,pendingCount:0,error:error?.message||"native_alarm_unavailable"}}
    },
    async enableAlarms(payload){
      await invoke("requestPermissions");
      await invoke("setEnabled",{enabled:true,userId:payload?.userId||""});
      lastAlarmFingerprint="";
      await this.syncFromApp(payload,{force:true});
      return this.getAlarmState();
    },
    async disableAlarms(){
      if(!native)return {enabled:false};
      await invoke("cancelAll");
      await invoke("setEnabled",{enabled:false});
      lastAlarmFingerprint="";
      return this.getAlarmState();
    },
    async syncFromApp(payload,{force=false}={}){
      if(!native)return {scheduled:false,reason:"web"};
      const state=await this.getAlarmState();
      if(!state.available||!state.enabled)return {scheduled:false,reason:"disabled",state};
      const nextFingerprint=fingerprint(payload);
      if(!force&&nextFingerprint===lastAlarmFingerprint)return {scheduled:false,reason:"unchanged",state};
      const result=await invoke("replaceAlarms",{
        userId:payload?.userId||"",
        generatedAt:Date.now(),
        eventsReady:payload?.eventsReady===true,
        eventVersions:payload?.eventVersions||{},
        alarms:Array.isArray(payload?.alarms)?payload.alarms:[]
      });
      lastAlarmFingerprint=nextFingerprint;
      return {scheduled:true,...result};
    },
    async chooseAlarmTone(){return invoke("chooseAlarmTone")},
    async previewTone(sound){return invoke("previewAlarmTone",{sound:sound||""})},
    async stopTonePreview(){return invoke("stopAlarmTonePreview")},
    async testAlarm(sound){return invoke("testAlarm",{delaySeconds:10,sound:sound||""})},
    async getAppInfo(){return native?invoke("getAppInfo"):{packageName:"web",versionName:"web",versionCode:0}},
    async checkForUpdates({force=false,render=true}={}){
      if(!native||platform!=="android")return {available:false,reason:"unsupported_platform"};
      if(updateCheckPromise)return updateCheckPromise;
      updateCheckPromise=(async()=>{
        const info=await this.getAppInfo();
        const currentVersion=normalizedVersion(info?.versionName);
        const cached=cachedUpdate(currentVersion,force);
        if(cached){if(render)renderUpdateBanner(cached);return cached}
        const response=await fetch(RELEASES_ENDPOINT,{headers:{Accept:"application/vnd.github+json"},cache:"no-store"});
        if(!response.ok)throw new Error(`update_check_${response.status}`);
        const update=releaseUpdate(await response.json(),currentVersion);
        localStorage.setItem(UPDATE_CACHE_KEY,JSON.stringify({checkedAt:Date.now(),currentVersion,update}));
        if(render)renderUpdateBanner(update,{force});
        return update;
      })().catch(error=>({available:false,reason:"check_failed",error:error?.message||"update_check_failed"})).finally(()=>{updateCheckPromise=null});
      return updateCheckPromise;
    },
    async openUpdate(update){
      const url=update?.downloadUrl;
      if(!trustedUpdateUrl(url)||!/^([a-f0-9]{64})$/i.test(update?.sha256||""))throw new Error("untrusted_update_url");
      return mobilePlugin().installUpdate({url,sha256:update.sha256});
    },
    async openExactAlarmSettings(){return invoke("openExactAlarmSettings")},
    async openFullScreenSettings(){return invoke("openFullScreenSettings")},
    async openNotificationSettings(){return invoke("openNotificationSettings")},
    async openBatterySettings(){return invoke("openBatterySettings")}
  };

  window.MawaeidiNative=api;
  if(native){
    document.addEventListener("visibilitychange",()=>{
      if(document.visibilityState==="visible"){
        window.dispatchEvent(new CustomEvent("mawaeidi-native-resume"));
        api.checkForUpdates().catch(()=>{});
      }
    });
    function setupUpdateMenu(){
      if(platform!=="android")return;
      const menu=document.querySelector("#dataMenu .data-popover");
      if(!menu||document.getElementById("nativeUpdateAction"))return;
      const button=document.createElement("button"),title=document.createElement("strong"),detail=document.createElement("small");
      button.type="button";button.className="data-action";button.id="nativeUpdateAction";
      title.textContent="تحديث التطبيق";detail.textContent="التحقق من وجود إصدار جديد";
      button.append(title,detail);menu.prepend(button);
      api.getAppInfo().then(info=>{detail.textContent="الإصدار الحالي: "+info.versionName+" • التحقق من التحديثات"}).catch(()=>{});
      button.addEventListener("click",async()=>{
        button.disabled=true;detail.textContent="جارٍ التحقق…";
        const update=await api.checkForUpdates({force:true});
        button.disabled=false;
        if(update.available){document.getElementById("dataMenu").open=false;renderUpdateBanner(update,{force:true});document.getElementById("nativeUpdateBanner")?.scrollIntoView({block:"nearest"});detail.textContent="يتوفر إصدار "+update.latestVersion;}
        else detail.textContent=update.reason==="check_failed"?"تعذّر التحقق؛ حاول مجددًا.":"لديك أحدث إصدار: "+(update.currentVersion||"");
      });
    }
    setupUpdateMenu();
    document.addEventListener("DOMContentLoaded",setupUpdateMenu,{once:true});
    window.setTimeout(()=>api.checkForUpdates().catch(()=>{}),1800);
  }
})();
