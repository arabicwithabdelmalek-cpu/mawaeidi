/* Mawaeidi | privacy-conscious authenticated usage metrics.
   One visit = a browser-tab session; 30m inactivity starts a new visit.
   Heartbeats occur only while the tab is visible and recently active. */
(function () {
  "use strict";
  const sb = typeof cloud !== "undefined" ? cloud : null;
  if (!sb) return;
  // «ادخل حسابه» من لوحة الإدارة: مش زيارة من صاحب الحساب، فمفيش تسجيل.
  if (window.MawaeidiBackend && window.MawaeidiBackend.view) return;

  const sessionStore = (() => {
    try { return window.sessionStorage || null; }
    catch { return null; }
  })();
  function makeVisitKey() {
    try {
      if (typeof window.crypto?.randomUUID === "function") return window.crypto.randomUUID();
      if (typeof window.crypto?.getRandomValues === "function") {
        const bytes = new Uint8Array(16);
        window.crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = [...bytes].map(value => value.toString(16).padStart(2, "0"));
        return hex.slice(0,4).join("") + "-" + hex.slice(4,6).join("") + "-" +
          hex.slice(6,8).join("") + "-" + hex.slice(8,10).join("") + "-" +
          hex.slice(10).join("");
      }
    } catch { /* Fall through to a non-cryptographic visit identifier. */ }
    return "visit-" + Date.now().toString(36) + "-" +
      Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  }

  const STORAGE_KEY = "mawaeidi:usage-visit:v1";
  const GAP_MS = 30 * 60 * 1000;
  const IDLE_MS = 3 * 60 * 1000;
  const PING_MS = 60 * 1000;
  let userId = null;
  let visitKey = null;
  let lastInteraction = Date.now();
  let lastRequestAt = 0;
  let busy = false;
  let warned = false;

  // No admin-only element is present in the HTML of ordinary accounts.
  // Create it only after Supabase confirms the signed-in user's admin role.
  let accountLink = null;
  function removeAdminLink() {
    accountLink?.remove();
    document.querySelector(".header-actions")?.classList.remove("has-admin-shortcut");
    accountLink = null;
  }
  function insertAdminLink() {
    // admin.html is a website-only route, not bundled into the Android APK.
    if (detectClientType() !== "web") return;
    const actions = document.querySelector(".header .header-actions");
    const sync = actions?.querySelector("#syncStatus");
    if (!actions || !sync || accountLink) return;
    const link = document.createElement("a");
    link.href = "./admin.html";
    link.className = "admin-shortcut";
    link.id = "adminUsageLink";
    link.title = "لوحة إدارة حسابات مواعيدي ومتابعة الفريق";
    link.setAttribute("aria-label", "فتح لوحة إدارة مواعيدي");
    // This is a fixed decorative icon, not injected account content.
    link.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg><span>الإدارة</span>';
    sync.before(link);
    actions.classList.add("has-admin-shortcut");
    accountLink = link;
  }
  function storedVisit() {
    if (!sessionStore) return null;
    try { return JSON.parse(sessionStore.getItem(STORAGE_KEY) || "null"); }
    catch { return null; }
  }
  function selectVisit(id) {
    if (!id) { visitKey = null; return; }
    const previous = storedVisit();
    if (previous?.userId === id && typeof previous.visitKey === "string"
      && Date.now() - Number(previous.lastSeen || 0) < GAP_MS) {
      visitKey = previous.visitKey;
    } else {
      visitKey = makeVisitKey();
    }
  }
  function recordVisit() {
    if (!sessionStore) return;
    try {
      sessionStore.setItem(STORAGE_KEY, JSON.stringify({
        userId, visitKey, lastSeen: Date.now()
      }));
    } catch { /* Browser storage might be blocked. */ }
  }
  function renewAfterLongGap() {
    if (!userId) return;
    const previous = storedVisit();
    if (!previous || previous.userId !== userId
      || Date.now() - Number(previous.lastSeen || 0) >= GAP_MS) {
      visitKey = makeVisitKey();
    }
  }
  function detectClientType() {
    const ua = String(navigator.userAgent || "");
    try {
      const platform = window.Capacitor?.getPlatform?.();
      if (platform === "android" || platform === "ios") return platform;
      if (window.Capacitor?.isNativePlatform?.()) {
        if (/android/i.test(ua)) return "android";
        if (/iphone|ipad|ipod|ios/i.test(ua)) return "ios";
      }
    } catch { /* Use the safe hints below. */ }
    const nativeHint = String(location.protocol || "") + " " + String(document.referrer || "");
    if (/capacitor:|ionic:|android-app:\/\/com\.abdelmalek\.mawaeidi/i.test(nativeHint)) {
      if (/android/i.test(ua)) return "android";
      if (/iphone|ipad|ipod|ios/i.test(ua)) return "ios";
    }
    if (/capacitor/i.test(ua) && /android/i.test(ua)) return "android";
    if (/capacitor/i.test(ua) && /iphone|ipad|ipod|ios/i.test(ua)) return "ios";
    return "web";
  }
  const clientType = detectClientType();
  // Read the installed APK's own version, never a hardware/device identifier.
  let appVersion = null, versionColumnAvailable = true;
  async function installedVersion() {
    if (appVersion) return appVersion;
    if (clientType !== "android" && clientType !== "ios") return null;
    const bridge = window.MawaeidiNative;
    if (typeof bridge?.getAppInfo !== "function") return null;
    let timer;
    try {
      const info = await Promise.race([bridge.getAppInfo(),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2000)})]);
      const version = info?.versionName;
      if(typeof version==="string" && version.length<=64 && /^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$/.test(version)) appVersion=version;
    } catch { /* Version unavailable; still record the visit. */ }
    finally { if(timer)clearTimeout(timer); }
    return appVersion;
  }

  async function ping(force = false) {
    if (!userId || busy) return;
    // A native WebView can briefly report hidden/offline while it is starting.
    // Forced pings still attempt the first write; normal heartbeats remain conservative.
    if (!force && (document.hidden || !navigator.onLine)) return;
    if (!force && Date.now() - lastInteraction > IDLE_MS) return;
    if (!force && Date.now() - lastRequestAt < PING_MS - 2000) return;
    renewAfterLongGap();
    if (!visitKey) selectVisit(userId);
    busy = true;
    lastRequestAt = Date.now();
    const owner = userId;
    const key = visitKey;
    try {
      const version = versionColumnAvailable ? await installedVersion() : null;
      if(owner!==userId||key!==visitKey)return;
      const base = {user_id:owner,session_key:key,client_type:clientType};
      const payload = version ? {...base,app_version:version} : base;
      let {error}=await sb.from("mawaeidi_usage_sessions").upsert(payload,{onConflict:"user_id,session_key"});
      // Old schema compatibility: do not stop recording visits while migration is pending.
      if(version && error && ["PGRST204","42703"].includes(error.code) && /app_version/i.test(error.message||"")){
        versionColumnAvailable=false;
        if(owner!==userId||key!==visitKey)return;
        ({error}=await sb.from("mawaeidi_usage_sessions").upsert(base,{onConflict:"user_id,session_key"}));
      }
      if(error)throw error;
      if (owner === userId && key === visitKey) recordVisit();
      warned = false;
    } catch (error) {
      if (!warned) {
        console.warn("تعذر تسجيل إحصائية استخدام مواعيدي.", error);
        warned = true;
      }
    } finally { busy = false; }
  }

  async function refreshAdminLink(id) {
    removeAdminLink();
    if (!id) return;
    try {
      const { data, error } = await sb.from("mawaeidi_usage_admins")
        .select("user_id").eq("user_id", id).maybeSingle();
      if (!error && data?.user_id === id && userId === id) insertAdminLink();
    } catch { removeAdminLink(); }
  }

  function onSession(user) {
    const id = user?.id || null;
    if (id === userId) return;
    userId = id;
    visitKey = null;
    lastRequestAt = 0;
    lastInteraction = Date.now();
    selectVisit(id);
    refreshAdminLink(id);
    if (id) ping(true);
  }

  // Supabase emits INITIAL_SESSION even after a refresh. Avoid running
  // database writes synchronously inside the auth-state callback.
  sb.auth.onAuthStateChange((_event, session) =>
    setTimeout(() => onSession(session?.user || null), 0));
  sb.auth.getSession().then(({ data }) => onSession(data?.session?.user || null))
    .catch(() => {});
  const markActive = () => { lastInteraction = Date.now(); };
  ["pointerdown", "keydown", "touchstart"].forEach(event =>
    window.addEventListener(event, markActive, { passive: true }));
  window.addEventListener("focus", () => { markActive(); ping(true); });
  window.addEventListener("online", () => ping(true));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { markActive(); ping(true); }
  });
  window.setInterval(() => ping(), PING_MS);
})();
