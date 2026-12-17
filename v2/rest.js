// باقي الشاشات الجديدة: إعدادات التنبيهات، الموعد الشخصي، عرض الجدول، وتعارض الحفظ.
// كلها بتستخدم نفس دوال التطبيق القديم من غير نوافذه.
(function(){
  const A=window.V2A=window.V2A||{},U=window.V2U;
  const prevent=e=>{try{e&&e.preventDefault&&e.preventDefault()}catch{}};
  const act=fn=>e=>{prevent(e);fn(e)};
  const val=e=>String(e&&e.target?e.target.value:"");
  const TRACK=on=>on?"background: var(--ink); justify-content: flex-start":"background: #CBD1DA; justify-content: flex-end";
  const CHIP=on=>on?"background: var(--ink); color: var(--on-ink); border: 1px solid var(--ink)":"background: var(--card); color: var(--text); border: 1px solid var(--line)";
  const SEG=on=>on?"background: var(--card); color: var(--brand); box-shadow: 0 1px 3px rgba(0,0,0,.12)":"background: transparent; color: var(--muted)";
  const toaster=c=>t=>{c.setState({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>{try{c.setState({x_toast:""})}catch{}},3200)};
  const msgVals=(st)=>({hasMsg:!!st.msg,msg:st.msg||"",msgBg:st.msgBad?"var(--bad-bg)":"var(--soft)",msgColor:st.msgBad?"var(--bad)":"var(--brand)",
    toastOn:!!st.x_toast,toast:st.x_toast||""});

  // ===== تنبيهات الحصص =====
  const LEAD_LABEL=m=>m===60?"ساعة":m===30?"نص ساعة":m===15?"ربع ساعة":m===10?"10 دقايق":m===5?"قبلها بـ 5 د":m+" د";
  function notifModel(c,H){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const ns=H.notifState();
    const loading=!ns,on=!!(ns&&ns.ready);
    const blockedPerm=ns&&ns.permission==="denied";
    const leads=st.myLeads||(ns&&ns.leads)||[10];
    const say=(msg,bad)=>set({msg,msgBad:!!bad});
    const flip=act(()=>{
      if(st.busy||loading)return;
      set({busy:true,msg:""});
      (on?H.notifDisable():H.notifEnable(leads)).then(r=>{
        set({busy:false});
        if(r&&r.ok)toast(on?"✓ اتقفلت التنبيهات على الجهاز ده":"✓ اتفعّلت التنبيهات على الجهاز ده");else say((r&&r.text)||"حصلت مشكلة، جرّب تاني.",true);
      });
    });
    const pickLead=m=>act(()=>{
      if(st.busy)return;
      const has=leads.includes(m);
      if(has&&leads.length===1){say("لازم يفضل تنبيه واحد على الأقل.",true);return}
      if(!has&&leads.length>=3){say("تقدر تختار 3 تنبيهات بالكتير.",true);return}
      const next=has?leads.filter(x=>x!==m):leads.concat(m).sort((a,b)=>a-b);
      set({myLeads:next,msg:""});
      H.notifSaveLeads(next).then(r=>{if(r&&r.ok)toast(r.saved?"✓ اتحفظت مواعيد التنبيه":"✓ هتتطبق لما تفعّل التنبيهات");else say((r&&r.text)||"مقدرناش نحفظ.",true)});
    });
    const testDevice=act(()=>{if(st.busy)return;H.testNotification().then(r=>{
      if(r==="ok")say("✓ بعتنا إشعار تجربة. لو ظهر من غير صوت، علّي صوت الإشعارات واقفل «عدم الإزعاج».");
      else if(r==="denied")say("اسمح بإشعارات مواعيدي من إعدادات الجهاز الأول.",true);
      else if(r!=="native")say("مقدرناش نبعت إشعار تجربة على الجهاز ده.",true)})});
    const testServer=act(()=>{if(st.busy)return;set({busy:true});H.notifTestServer().then(r=>{set({busy:false});
      if(r&&r.ok)say("✓ السيرفر بعت التنبيه. بص على الإشعارات خلال لحظات.");else say((r&&r.text)||"الاختبار ما وصلش.",true)})});
    const stateText=loading?"بنقرا إعداد الجهاز ده…":st.busy?"لحظة…":on?"مفعّلة على الجهاز ده":ns.requiresInstall?"على iPhone افتح مواعيدي من أيقونة الشاشة الرئيسية":blockedPerm?"المتصفح حاظر الإشعارات، اسمح بيها من إعدادات الموقع":"متوقفة على الجهاز ده";
    const P=[["صوت النظام","نفس صوت إشعارات الموبايل"],["اهتزاز","لو الجهاز بيدعمه"],["يشتغل والتطبيق مقفول","التنبيه بيوصل من السيرفر"]];
    return {back:act(()=>H.back()),onStr:String(on),flip,track:TRACK(on),blocked:!loading&&!on,stateText,stateColor:on?"var(--brand)":"var(--bad)",
      leads:H.leadOptions().map(m=>{const sel=leads.includes(m);return {l:LEAD_LABEL(m),sel:String(sel),st:CHIP(sel),pick:pickLead(m)}}),
      // دول خصائص التنبيه نفسه مش إعدادات، فبيظهروا شغالين لما التنبيهات شغالة
      props:P.map(([l,sub])=>({l,sub,on:String(on),track:TRACK(on),flip:act(()=>toast(on?"ده بيمشي مع إعدادات إشعارات الجهاز":"فعّل التنبيهات الأول"))})),
      testDevice,testServer,testOff:String(!on||!!st.busy),...msgVals(st)};
  }
  A["notif-settings"]=(c,d,H)=>H.ready()?notifModel(c,H):null;
  A["desk-notif-settings"]=A["notif-settings"];

  // ===== موعد شخصي =====
  const EV_LEADS=[[1440,"قبلها بيوم"],[60,"قبلها بساعة"],[0,"في وقتها"]];
  const EV_KEYS=["title","date","time","location","meeting_url","notes"];
  function eventModel(c,H){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const p=H.params()||{},id=p.id||"";
    const ev=id?H.eventFind(id):null;
    const back=act(()=>H.back());
    if(c.__evFor!==(id||"new")){
      c.__evFor=id||"new";
      const E=window.MawaeidiEvents;
      const soon=E&&E.localParts?E.localParts(Date.now()+3600000):{date:H.today(),time:"19:00"};
      const draft=ev?{title:ev.title||"",date:ev.date||"",time:ev.time||"",location:ev.location||"",meeting_url:ev.meeting_url||"",notes:ev.notes||"",leads:(ev.reminder_leads||[]).slice()}
        :{title:"",date:p.d||soon.date,time:p.t||soon.time,location:"",meeting_url:"",notes:"",leads:[1440,0]};
      c.state=Object.assign({},c.state,{ev:draft});queueMicrotask(()=>set({ev:draft,msg:"",busy:false,delArm:false}));
    }
    const dr=(c.state||{}).ev||{};
    const put=(k,v)=>set({ev:Object.assign({},(c.state||{}).ev,{[k]:v}),msg:""});
    const o={};EV_KEYS.forEach(k=>{o["f_"+k]=String(dr[k]||"");o["set_"+k]=e=>put(k,val(e))});
    const leads=dr.leads||[];
    // معاينة أوقات التذكير
    let preview="";
    try{const at=H.instant(dr.date,dr.time);if(at&&leads.length){const now=Date.now();
      const list=EV_LEADS.filter(([m])=>leads.includes(m)).map(([m,l])=>({l,at:at-m*60000})).filter(x=>x.at>now);
      preview=list.length?"هيوصلك تذكير "+list.map(x=>x.l).join(" و")+".":"وقت التذكيرات اللي اخترتها عدّى."}}catch{}
    const save=act(()=>{
      if(st.busy)return;
      if(!String(dr.title||"").trim()){set({msg:"اكتب عنوان الموعد.",msgBad:true});return}
      set({busy:true,msg:""});
      H.eventSave(ev?ev.id:"",{title:dr.title,date:dr.date,time:dr.time,location:dr.location,meeting_url:dr.meeting_url,notes:dr.notes,reminder_leads:leads}).then(r=>{
        set({busy:false});
        if(r&&r.ok){c.__evFor=null;H.back();return}
        set({msg:(r&&r.text)||"مقدرناش نحفظ الموعد.",msgBad:true});
      });
    });
    const del=act(()=>{
      if(!ev||st.busy)return;
      if(!st.delArm){set({delArm:true});clearTimeout(c.__da);c.__da=setTimeout(()=>{try{set({delArm:false})}catch{}},4000);return}
      set({busy:true,delArm:false});
      H.eventRemove(ev.id).then(r=>{set({busy:false});if(r&&r.ok){c.__evFor=null;H.back()}else set({msg:(r&&r.text)||"مقدرناش نحذف الموعد.",msgBad:true})});
    });
    return {back,title:ev?"تفاصيل الموعد":id?"الموعد مش موجود":"موعد شخصي",isEdit:!!ev,...o,
      reminds:EV_LEADS.map(([m,l])=>{const on=leads.includes(m);return {l,sel:String(on),st:CHIP(on),pick:act(()=>put("leads",on?leads.filter(x=>x!==m):leads.concat(m)))}}),
      hasPreview:!!preview,preview,save,busy:String(!!st.busy),saveLabel:st.busy?"بنحفظ…":"حفظ الموعد",
      del,delLabel:st.delArm?"دوس تاني للتأكيد":"حذف الموعد وتذكيراته",...msgVals(st)};
  }
  A["event-editor"]=(c,d,H)=>H.ready()?eventModel(c,H):null;
  A["desk-event-editor"]=A["event-editor"];

  // ===== عرض الجدول =====
  A["week-settings"]=(c,d,H)=>{
    if(!H.ready())return null;
    const p=H.weekPrefs();
    const G=[["kind","إظهار",[["all","الكل"],["t","أدرّس"],["l","أدرس"]]],["time","شكل الوقت",[["full","6:00 – 7:00 م"],["compact","6 م"]]]];
    return {groups:G.map(([key,l,opts])=>({l,opts:opts.map(([k,ol])=>({l:ol,sel:String(p[key]===k),st:SEG(p[key]===k),pick:act(()=>{H.setWeekPrefs({[key]:k});c.setState({})})}))})),
      cancOn:String(p.canc),cancTrack:TRACK(p.canc),flipCanc:act(()=>{H.setWeekPrefs({canc:!p.canc});c.setState({})}),
      done:act(()=>H.back())};
  };

  // ===== تعارض حفظ الجدول =====
  function conflictModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const info=H.conflictInfo();
    if(!info)return {title:"الجدول متزامن",body:"مفيش تعديل مستني. تقدر ترجع لجدولك.",draftText:"مفيش تعديلات مستنية",
      download:act(()=>{}),dlLabel:"مفيش حاجة تتنزّل",reload:act(()=>{}),reloadOff:"true",reloadLabel:"هات آخر جدول",later:act(()=>H.back()),...msgVals(st)};
    const failure=!!info.failure;
    return {title:failure?"مش متأكدين إن الحفظ تم":"الجدول اتعدّل من جهاز تاني",
      body:failure?"النت ممكن يكون فصل قبل ما يوصلنا رد. تعديلك لسه هنا: نزّله في ملف، وبعدين هات آخر جدول وشوف اتحفظ ولا لأ. مش هنبعته تاني لوحدنا."
        :"ما حفظناش تعديلك عشان ما نكتبش فوق مواعيد اتغيّرت. نزّل نسخة من تعديلك الأول، وبعدين هات آخر جدول وراجع الفرق.",
      draftText:"نسخة الجدول اللي على الجهاز ده ("+U.countAr(info.count)+")، ومعاها تعديلك",
      download:act(()=>{if(H.conflictDownload())set({msg:"✓ نزلت نسخة من تعديلك. دلوقتي تقدر تجيب آخر جدول.",msgBad:false})}),
      dlLabel:info.downloaded?"نزّلت نسخة ✓ (نزّل تاني)":"نزّل تعديلاتي في ملف",
      reload:act(()=>{if(!info.downloaded||st.busy)return;set({busy:true});H.conflictReload().then(ok=>{set({busy:false});if(ok)H.go("home");else set({msg:"مقدرناش نجيب آخر جدول. تعديلك لسه محفوظ هنا.",msgBad:true})})}),
      reloadOff:String(!info.downloaded||!!st.busy),reloadLabel:st.busy?"بنجيب آخر جدول…":"هات آخر جدول",
      later:act(()=>{H.conflictLater();H.back()}),...msgVals(st)};
  }
  A["sync-conflict"]=(c,d,H)=>H.ready()?conflictModel(c,H):null;
  A["desk-sync-conflict"]=A["sync-conflict"];
})();
