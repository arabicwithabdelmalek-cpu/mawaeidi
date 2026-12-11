/* مواعيدي — الإحساس: أصوات التطبيق والاهتزاز. شغّال بس مع الشكل الجديد (html.rd). */
(function(){
  "use strict";
  const KEY = "mawaeidi.sounds";
  const NAV = new Set(["page", "back", "sheetUp", "sheetDown", "tab", "flip"]);
  const VOL = { low: .5, mid: 1, high: 1.6 };
  function prefs(){
    let p = {};
    try { p = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch {}
    return { on: p.on !== false, nav: p.nav !== false, vib: p.vib !== false, vol: VOL[p.vol] ? p.vol : "mid" };
  }
  function save(patch){ try { localStorage.setItem(KEY, JSON.stringify({ ...prefs(), ...patch })); } catch {} }
  const active = () => document.documentElement.classList.contains("rd");
  let last = 0, lastName = "";
  function play(name, opts){
    if(!window.MW_SND || !active()) return;
    const p = prefs();
    if(!p.on && !(opts && opts.force)) return;
    if(NAV.has(name) && !p.nav && !(opts && opts.force)) return;
    const now = performance.now();
    if(name === lastName && now - last < 120) return; // من غير تكرار لو اتداس مرتين بسرعة
    last = now; lastName = name;
    window.MW_SND.play(name, VOL[p.vol]);
  }
  function buzz(pattern){ const p = prefs(); if(active() && p.vib && navigator.vibrate) try { navigator.vibrate(pattern); } catch {} }

  if(window.MW_SND){
    window.MW_SND.setBase(new URL("./sounds/", document.currentScript ? document.currentScript.src : location.href).href);
    const warm = () => { if(active() && prefs().on) window.MW_SND.preload(); document.removeEventListener("pointerdown", warm, true); };
    document.addEventListener("pointerdown", warm, true);
  }

  /* ربط الأصوات بالأفعال الموجودة في التطبيق، من غير ما نغيّر سلوكها */
  function wrap(name, sound, when){
    const fn = window[name];
    if(typeof fn !== "function" || fn.__rdFeel) return;
    const wrapped = function(...args){
      const result = fn.apply(this, args);
      const go = () => { const s = typeof sound === "function" ? sound(...args) : sound; if(s && (!when || when(...args))) play(s); };
      if(result && typeof result.then === "function") result.then(v => { if(v !== false) go(); return v; }, e => { throw e; });
      else go();
      return result;
    };
    wrapped.__rdFeel = true;
    window[name] = wrapped;
  }
  function hook(){
    wrap("saveLesson", "save");
    wrap("deleteLesson", "remove");
    wrap("copyLesson", "page");
    wrap("changeScheduleWeek", "flip");
    wrap("changeScheduleMonth", "flip");
    wrap("restoreHistory", "undo");
    wrap("restoreUnifiedTrash", "undo");
    wrap("permanentlyDeleteUnifiedTrash", "remove");
    wrap("saveSessionStatus", "save");
    wrap("setFilter", "tab");
  }

  // الحضور: نغمة على حسب الحالة اللي اتختارت
  document.addEventListener("change", e => {
    const el = e.target;
    if(!(el instanceof HTMLElement)) return;
    if(el.matches("select[data-student-status]")){
      if(el.value === "present"){ play("present"); buzz(18); }
      else if(el.value === "absent"){ play("absent"); buzz([30, 40, 30]); }
      else if(el.value) play("excused");
    }
  }, true);
  document.addEventListener("click", e => {
    const t = e.target instanceof Element ? e.target : null;
    if(!t) return;
    if(t.closest("[data-mark-present]")){ play("allDone"); buzz([18, 30, 18]); }
  }, true);
  document.addEventListener("submit", e => {
    if(e.target && e.target.id === "attendanceEditor") play("save");
  }, true);

  // النوافذ: نَفَس طالع لما تفتح ونازل لما تتقفل
  const proto = window.HTMLDialogElement && HTMLDialogElement.prototype;
  if(proto && !proto.__rdFeel){
    const show = proto.showModal, close = proto.close;
    proto.showModal = function(...a){ const r = show.apply(this, a); play("sheetUp"); return r; };
    proto.close = function(...a){ const was = this.open; const r = close.apply(this, a); if(was) play("sheetDown"); return r; };
    proto.__rdFeel = true;
  }

  // إعدادات الأصوات جوه نافذة المظهر
  function settingsHtml(){
    const p = prefs();
    const sw = (k, label, sub) => `<div class="rd-sheet-row rd-feel-row"><div><b>${label}</b><small>${sub}</small></div><button type="button" role="switch" class="rd-switch" aria-checked="${p[k]}" aria-label="${label}" data-feel-toggle="${k}"><i></i></button></div>`;
    return `<div class="rd-feel">
      <div class="rd-sheet-row"><b>الأصوات</b><button type="button" class="rd-feel-test" data-feel-test>اسمع</button></div>
      ${sw("on", "أصوات التطبيق", "بتسكت لوحدها لو الموبايل صامت")}
      <div class="rd-seg" role="radiogroup" aria-label="علو الصوت">${[["low", "واطي"], ["mid", "متوسط"], ["high", "عالي"]].map(([k, l]) => `<button type="button" role="radio" class="${p.vol === k ? "is-on" : ""}" aria-checked="${p.vol === k}" data-feel-vol="${k}">${l}</button>`).join("")}</div>
      ${sw("nav", "أصوات التنقل", "سحبة الورق بين الصفحات")}
      ${sw("vib", "اهتزاز مع الحضور", "على الموبايل بس")}
    </div>`;
  }
  function handleSheetClick(e){
    const t = e.target instanceof Element ? e.target : null;
    if(!t) return false;
    const tg = t.closest("[data-feel-toggle]");
    if(tg){ const k = tg.dataset.feelToggle; save({ [k]: !prefs()[k] }); if(k === "on" && prefs().on) play("present"); return true; }
    const v = t.closest("[data-feel-vol]");
    if(v){ save({ vol: v.dataset.feelVol }); play("present", { force: true }); return true; }
    if(t.closest("[data-feel-test]")){ play("signature", { force: true }); return true; }
    return false;
  }

  window.MawaeidiFeel = Object.freeze({ play, buzz, prefs, save, settingsHtml, handleSheetClick, hook });
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook); else hook();
  window.addEventListener("load", hook);
})();
