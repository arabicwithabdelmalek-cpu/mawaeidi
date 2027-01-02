// أصوات الشكل الجديد: ملف واحد لكل الشاشات (بيتحمّل من bridge.js).
// الصوت بقى للحظات المهمة بس: الحضور والغياب والعذر، خلصت حضور اليوم، الحفظ، الحذف، التراجع، وتجربة الإشعار.
// التنقل والفلاتر والتبويبات وفتح وقفل النوافذ من غير صوت. ومفتاح «أصوات التطبيق» في الحساب بيكتمها كلها.
(function(){
if(window.__mwSfx2)return;window.__mwSfx2=1;
window.MWS=window.MWS||function(base,f){return fetch(base+f+'.mp3').then(function(r){return r.arrayBuffer()})};
window.MW_SND = window.MW_SND || (() => {
  let AC = null, OUT = null, VERB = null;
  function ctx(c) {
    if (c) { AC = c; OUT = null; }
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (!OUT) {
      OUT = AC.createGain(); OUT.gain.value = 1;
      const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .15;
      // غرفة صغيرة: صدى قصير مفلتر
      VERB = AC.createGain(); VERB.gain.value = .14;
      const d1 = AC.createDelay(), d2 = AC.createDelay(), fb = AC.createGain(), lp = AC.createBiquadFilter();
      d1.delayTime.value = .053; d2.delayTime.value = .089; fb.gain.value = .32; lp.type = 'lowpass'; lp.frequency.value = 3200;
      VERB.connect(d1); d1.connect(d2); d2.connect(lp); lp.connect(fb); fb.connect(d1); lp.connect(comp);
      OUT.connect(comp); comp.connect(AC.destination);
    }
    return AC;
  }
  let NB = null;
  function noiseBuf(kind) {
    if (NB && NB[kind]) return NB[kind]; NB = NB || {};
    const len = AC.sampleRate * 1.5, b = AC.createBuffer(1, len, AC.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1;
      if (kind === 'pink') { b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .18; }
      else if (kind === 'brown') { last = (last + .02 * w) / 1.02; d[i] = last * 3.2; }
      else d[i] = w * .5; }
    return (NB[kind] = b);
  }
  function env(g, t, a, peak, dur, curve) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0.0001, t + a, (dur - a) / (curve || 4)); }
  // نفس/سحب: ضوضاء وردي بفلتر بيتحرك
  function swoosh(t, dur, f0, f1, vol, q) {
    const n = AC.createBufferSource(); n.buffer = noiseBuf('pink'); const bp = AC.createBiquadFilter(), g = AC.createGain();
    bp.type = 'bandpass'; bp.Q.value = q || 1.4; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * 2.2, t + dur * .45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g); g.connect(OUT); g.connect(VERB); n.start(t, Math.random() * .5); n.stop(t + dur + .05);
  }
  // حبّة ورق: نقرة قصيرة بفلتر عالي
  function grain(t, dur, freq, vol) {
    const n = AC.createBufferSource(); n.buffer = noiseBuf('white'); const hp = AC.createBiquadFilter(), bp = AC.createBiquadFilter(), g = AC.createGain();
    hp.type = 'highpass'; hp.frequency.value = 900; bp.type = 'peaking'; bp.frequency.value = freq; bp.gain.value = 9; bp.Q.value = 2;
    env(g, t, .002, vol * 1.8, dur, 3); n.connect(hp); hp.connect(bp); bp.connect(g); g.connect(OUT); n.start(t, Math.random()); n.stop(t + dur + .02);
  }
  function rustle(t, dur, density, vol) { const n = Math.round(dur * density); for (let i = 0; i < n; i++) { const tt = t + Math.random() * dur; grain(tt, .012 + Math.random() * .025, 2200 + Math.random() * 3500, vol * (.4 + Math.random() * .6)); } }
  // نوتة كاليمبا ناعمة (نغمة + هارمونيك بيختفي بسرعة + نقرة خفيفة)
  function pluck(f, t, vol, len) {
    len = len || .9;
    [[1, 1, len], [2.01, .18, len * .35], [4.2, .08, .08]].forEach(([m, a, d]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f * m;
      env(g, t, .003, vol * a, d, 5); o.connect(g); g.connect(OUT); g.connect(VERB); o.start(t); o.stop(t + d + .1); });
    grain(t, .008, f * 3, vol * .25);
  }
  function thump(t, f, vol) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + .05);
    env(g, t, .004, vol, .18, 4); o.connect(g); g.connect(OUT); o.start(t); o.stop(t + .3); }
  // مقام الراست على ري: ري، مي نص بيمول، فا#، صول، لا، سي نص بيمول، دو، ري
  const R = { D4: 293.7, D5: 587.3, Eq5: 640.7, Fs5: 740, G5: 784, A5: 880, Bq5: 960.8, C6: 1046.5, D6: 1174.7, A4: 440, G4: 392 };
  const S = {
    // التنقل
    page:   t => { swoosh(t, .22, 700, 2600, .22, 1.2); rustle(t + .05, .14, 90, .05); },
    back:   t => { swoosh(t, .2, 2400, 650, .2, 1.2); rustle(t + .02, .12, 80, .045); },
    sheetUp:   t => swoosh(t, .28, 400, 1600, .2, .9),
    sheetDown: t => swoosh(t, .24, 1500, 380, .16, .9),
    tab:    t => { grain(t, .02, 3200, .12); swoosh(t, .09, 1800, 3000, .07, 2); },
    flip:   t => { swoosh(t, .16, 1200, 3800, .2, 1.6); rustle(t, .18, 140, .07); grain(t + .17, .02, 2600, .14); },
    // الحضور
    present: t => { grain(t, .018, 4200, .16); pluck(R.D5, t + .02, .2, .55); pluck(R.A5, t + .085, .18, .8); },
    absent:  t => { thump(t, 150, .3); pluck(R.A4, t + .01, .12, .6); pluck(R.Fs5 / 2, t + .1, .1, .7); },
    excused: t => { swoosh(t, .12, 1600, 2600, .1, 2); pluck(R.Eq5, t + .03, .14, .6); },
    allDone: t => { [R.D5, R.Eq5, R.Fs5, R.A5, R.D6].forEach((f, i) => pluck(f, t + i * .075, .16 + i * .01, i === 4 ? 1.4 : .6)); rustle(t + .36, .2, 50, .04); },
    // الحفظ والحذف
    save:    t => { thump(t, 120, .26); grain(t, .03, 1800, .14); pluck(R.A5, t + .03, .1, .5); },
    remove:  t => { rustle(t, .32, 220, .09); swoosh(t + .05, .25, 2600, 500, .12, 1); },
    undo:    t => { swoosh(t, .2, 500, 1800, .14, 1.4); pluck(R.Fs5, t + .12, .1, .5); },
    // التنبيه والتوقيع
    remind:  t => { [R.A5, R.Fs5, R.A5, R.D6].forEach((f, i) => pluck(f, t + i * .16, .18, i === 3 ? 1.6 : .7)); },
    signature: t => { [R.D5, R.Eq5, R.Fs5, R.G5, R.A5, R.G5, R.Fs5, R.Eq5, R.D5].forEach((f, i) => pluck(f, t + i * .11, .14, i === 8 ? 1.8 : .5)); }
  };
  // أصوات متسجّلة (ElevenLabs) — بتتحمّل مرة وتتخزن
  let BASE = 'assets/sounds/';
  const FILES = { present: 'present', absent: 'absent', excused: 'excused', allDone: 'alldone', page: 'page', back: 'back', sheetUp: 'sheetup', sheetDown: 'sheetdown', tab: 'tab', flip: 'flip', remove: 'remove', save: 'save', undo: 'undo', remind: 'remind', signature: 'signature' };
  const BUF = {};
  function load(name) { const f = FILES[name]; if (!f) return Promise.resolve(null); if (BUF[name]) return BUF[name];
    return (BUF[name] = window.MWS(BASE, f).then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no))).catch(() => null)); }
  function sample(name, t, vol) { return load(name).then(b => { if (!b) return false; const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = b; g.gain.value = vol;
    src.connect(g); g.connect(OUT); src.start(Math.max(t, AC.currentTime)); return true; }); }
  function play(name, vol, mode) { try { ctx(); if (AC.state === 'suspended') AC.resume(); OUT.gain.value = vol == null ? 1 : vol;
    if (mode !== 'synth' && FILES[name]) { sample(name, AC.currentTime + .01, 1).then(ok => { if (!ok) S[name](AC.currentTime + .02); }); return; }
    S[name](AC.currentTime + .03); } catch (e) {} }
  function preload() { try { ctx(); Object.keys(FILES).forEach(load); } catch (e) {} }
  return { play, preload, ctx, names: Object.keys(S), S, recorded: Object.keys(FILES), setBase: b => { BASE = b; } };
})();
var KEY='mawaeidi.v2.sounds';
function on(){try{return localStorage.getItem(KEY)!=='0'}catch(e){return true}}
var last=0;
function P(n,d){if(!on())return;var now=Date.now();if(now-last<220&&!d)return;last=now;
  var go=function(){try{MW_SND.play(n,1)}catch(e){}};d?setTimeout(go,d):go();
  if(navigator.vibrate&&(n==='present'||n==='absent'))try{navigator.vibrate(n==='absent'?[30,40,30]:18)}catch(e){}}
window.MW_SFX={on:on,set:function(v){try{localStorage.setItem(KEY,v?'1':'0')}catch(e){}if(v)P('save')},play:P};
function kind(t){
  var tx=(t.textContent||'').replace(/\s+/g,' ').replace(/^[^\u0600-\u06FF]+/,'').trim(),al=(t.getAttribute('aria-label')||'').trim();
  if(/^(حضر|حاضر|الكل حاضر|إعادة الكل حاضر|أيوه، اتدرست|كلهم اتدرسوا|اتدرست$)/.test(tx))return'present';
  if(/^(بعذر|معتذر|غاب بعذر|الطالب اعتذر)/.test(tx))return'excused';
  if(/^(غاب|غائب)/.test(tx))return'absent';
  if(t.closest('.st-ppl'))return /حاضر$/.test(tx)?'absent':'present';
  if(/^تراجع/.test(tx)||/^تراجع/.test(al))return'undo';
  if(/^(حذف|شيل)/.test(tx)||/^(حذف|شيل)/.test(al))return'remove';
  if(/^جرّب إشعار/.test(tx))return'remind';
  if(/^(حفظ|إضافة الطالب)/.test(tx))return'save';
  return null}
// play() requests just the selected sound on the first meaningful interaction.
document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('button,a,[role=button]');if(!t||t.disabled)return;var k=kind(t);if(k)P(k)},true);
var mo=new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){
  if(n.nodeType!==1)return;
  const art='[src*="all-done.webp"],[style*="all-done.webp"]';
  if(n.matches(art)||n.querySelector(art))P('allDone',380)})})});
function obs(){if(document.body)mo.observe(document.body,{childList:true,subtree:true});else setTimeout(obs,50)}obs();
})();
