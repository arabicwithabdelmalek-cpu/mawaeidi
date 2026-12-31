// باقي الشاشات الجديدة: إعدادات التنبيهات، الموعد الشخصي، عرض الجدول، وتعارض الحفظ.
// كلها بتستخدم نفس دوال التطبيق القديم من غير نوافذه.
(function(){
  const A=window.V2A=window.V2A||{},U=window.V2U;
  const prevent=e=>{try{e&&e.preventDefault&&e.preventDefault()}catch{}};
  const act=fn=>e=>{prevent(e);fn(e)};
  const val=e=>String(e&&e.target?e.target.value:"");
  const TRACK=on=>on?"background: var(--ink); justify-content: flex-end":"background: var(--line); justify-content: flex-start";
  const CHIP=on=>on?"background: var(--ink); color: var(--on-ink); border: 1px solid var(--ink)":"background: var(--card); color: var(--text); border: 1px solid var(--line)";
  const SEG=on=>on?"background: var(--card); color: var(--brand); box-shadow: 0 1px 3px rgba(0,0,0,.12)":"background: transparent; color: var(--muted)";
  const toaster=c=>t=>{c.setState({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>{try{c.setState({x_toast:""})}catch{}},3200)};
  const msgVals=(st)=>({hasMsg:!!st.msg,msg:st.msg||"",msgBg:st.msgBad?"var(--bad-bg)":"var(--soft)",msgColor:st.msgBad?"var(--bad)":"var(--brand)",
    toastOn:!!st.x_toast,toast:st.x_toast||""});

  // ===== تنبيهات الحصص =====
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
    const saveLeads=next=>{
      set({myLeads:next,msg:""});
      H.notifSaveLeads(next).then(r=>{if(r&&r.ok)toast(r.saved?"✓ اتحفظت مواعيد التنبيه":"✓ هتتطبق لما تفعّل التنبيهات");else say((r&&r.text)||"مقدرناش نحفظ.",true)});
    };
    // نفس قسم التنبيهات بتاع الحصة، بس بيحفظ مواعيد وصوت الجهاز ده
    const remind=U.remindUI(c,H,{mode:null,leads,sound:H.alarm?H.alarm.main():""},o=>{
      if(st.busy)return;
      if(o.sound){if(H.alarm.setMain(o.sound))toast("✓ بقى ده الصوت الأساسي على الجهاز ده");else say("المتصفح منع حفظ الصوت على الجهاز ده.",true)}
      if(o.leads)saveLeads(o.leads);
    });
    const testDevice=act(()=>{if(st.busy)return;H.testNotification().then(r=>{
      if(r==="ok")say("✓ بعتنا إشعار تجربة. لو ظهر من غير صوت، علّي صوت الإشعارات واقفل «عدم الإزعاج».");
      else if(r==="native")say("هيرن بعد 10 ثواني بالصوت الأساسي. اقفل الشاشة دلوقتي وجرّب.");
      else if(r==="native-muted")say("صوت المنبه على الموبايل مقفول. علّيه من إعدادات الصوت وجرّب تاني.",true);
      else if(r==="native-exact")say("اسمح بالمنبه الدقيق من «أذونات الموبايل» وجرّب تاني.",true);
      else if(r==="denied")say("اسمح بإشعارات مواعيدي من إعدادات الجهاز الأول.",true);
      else say("مقدرناش نبعت إشعار تجربة على الجهاز ده.",true)})});
    const testServer=act(()=>{if(st.busy)return;set({busy:true});H.notifTestServer().then(r=>{set({busy:false});
      if(r&&r.ok)say("✓ السيرفر بعت التنبيه. بص على الإشعارات خلال لحظات.");else say((r&&r.text)||"الاختبار ما وصلش.",true)})});
    const stateText=loading?"بنقرا إعداد الجهاز ده…":st.busy?"لحظة…":on?"مفعّلة على الجهاز ده":ns.requiresInstall?"على iPhone افتح مواعيدي من أيقونة الشاشة الرئيسية":blockedPerm?"المتصفح حاظر الإشعارات، اسمح بيها من إعدادات الموقع":"متوقفة على الجهاز ده";
    // تطبيق أندرويد: منبه حقيقي على الموبايل نفسه، وأذوناته سطور بتفتح إعدادات الجهاز
    const native=!!(H.alarm&&H.alarm.phone);
    const PERM=[["notify","notificationsAllowed","الإشعارات","عشان المنبه يظهر ومعاه إيقاف وغفوة"],["exact","exactAlarmAllowed","المنبه الدقيق","عشان يرن في دقيقته بالظبط"],["screen","fullScreenAllowed","شاشة القفل","عشان يظهر والموبايل مقفول"],["battery","batteryFree","توفير البطارية","اختياري، بيمنع الموبايل يأخّر المنبه"]];
    const perms=native&&ns?PERM.map(([k,f,l,sub])=>({l,sub,ok:!!ns[f],need:!ns[f],open:act(()=>H.nativePermission(k))})):[];
    const nativeState=loading?"بنقرا إعداد الموبايل…":st.busy?"لحظة…":on?(ns.pending?ns.pending+" منبه جاي متسجّل على الموبايل":"شغال على الموبايل ده"):ns.enabled?"شغال بس ناقصه إذن من تحت":"متوقف على الموبايل ده";
    const P=native?[["بيرن لحد ما توقفه","ومعاه غفوة 5 دقايق"],["اهتزاز","مع الصوت"],["يشتغل من غير نت","المنبهات متسجّلة على الموبايل نفسه"]]:[["صوت الجهاز والموقع مقفول","نفس صوت إشعارات الموبايل"],["اهتزاز","لو الجهاز بيدعمه"],["يشتغل والتطبيق مقفول","التنبيه بيوصل من السيرفر"]];
    return {back:act(()=>H.back()),onStr:String(on),flip,track:TRACK(on),blocked:!native&&!loading&&!on,stateText:native?nativeState:stateText,web:!native,native,perms,muted:native&&!!(ns&&ns.muted),testLabel:native?"جرّب المنبه بعد 10 ثواني":"جرّب إشعار من الجهاز",testCols:native?"1fr":"repeat(2, minmax(0, 1fr))",introText:native?"منبه حقيقي بيرن والموبايل مقفول.":"التنبيه بيوصلك حتى لو التطبيق مقفول.",stateColor:on?"var(--brand)":"var(--bad)",
      ...remind,
      // دول خصائص التنبيه نفسه مش إعدادات، فبيظهروا شغالين لما التنبيهات شغالة
      // خصائص التنبيه نفسه، مش إعدادات: بتتظهر كسطور معلومات
      props:P.map(([l,sub])=>({l,sub,state:on?"شغال":"مع التنبيهات",color:on?"var(--brand)":"var(--muted)"})),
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
    return {back,timeLabel:U.timeLabel(o.f_time),timeOpen:U.timeOpener(o.f_time,o.set_time,"ساعة الموعد"),title:ev?"تفاصيل الموعد":id?"الموعد مش موجود":"موعد شخصي",isEdit:!!ev,...o,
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
    // «الكل / أدرّس / أدرس» موجودة في الجدول نفسه، فهنا شكل الوقت والملغية بس
    const G=[["time","شكل الوقت",[["full","6:00 – 7:00 م"],["compact","6 م"]]]];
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
      download:act(async()=>{if(await H.conflictDownload())set({msg:"✓ نزلت نسخة من تعديلك. دلوقتي تقدر تجيب آخر جدول.",msgBad:false})}),
      dlLabel:info.downloaded?"نزّلت نسخة ✓ (نزّل تاني)":"نزّل تعديلاتي في ملف",
      reload:act(()=>{if(!info.downloaded||st.busy)return;set({busy:true});H.conflictReload().then(ok=>{set({busy:false});if(ok)H.go("home");else set({msg:"مقدرناش نجيب آخر جدول. تعديلك لسه محفوظ هنا.",msgBad:true})})}),
      reloadOff:String(!info.downloaded||!!st.busy),reloadLabel:st.busy?"بنجيب آخر جدول…":"هات آخر جدول",
      later:act(()=>{H.conflictLater();H.back()}),...msgVals(st)};
  }
  A["sync-conflict"]=(c,d,H)=>H.ready()?conflictModel(c,H):null;
  A["desk-sync-conflict"]=A["sync-conflict"];
  // ===== نسخة احتياطية: مشفّرة أو ZIP من غير كلمة سر =====
  const CARD=on=>on?"border: 1.5px solid var(--ink); background: var(--card)":"border: 1px solid var(--line); background: var(--card)";
  const DOT=on=>on?"border: 6px solid var(--ink); background: var(--card)":"border: 2px solid var(--line); background: var(--card)";
  function exportModel(c,H){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const kind=st.bk||"enc",zip=kind==="zip";
    const pw1=st.pw1||"",pw2=st.pw2||"";
    const off=!!st.busy||(zip&&!st.bAck);
    const last=H.lastBackup();
    const download=act(()=>{
      if(off)return;
      if(!zip){
        if(pw1.length<12){set({msg:"كلمة السر لازم 12 حرف على الأقل.",msgBad:true});return}
        if(pw1.length>1024){set({msg:"كلمة السر طويلة قوي.",msgBad:true});return}
        if(pw1!==pw2){set({msg:"الكلمتين مش زي بعض.",msgBad:true});return}
      }
      set({busy:true,msg:""});
      H.encryptedBackup(zip?null:pw1).then(r=>{
        set({busy:false,pw1:"",pw2:""});
        if(r&&r.ok){set({msg:"✓ النسخة نزلت على جهازك"+(r.warnings?"، بس فيه "+r.warnings+" صورة ما اتضافتش":"")+". احفظها في مكان آمن.",msgBad:false});return}
        set({msg:r&&r.reason==="cancelled"?"ما اتحفظتش نسخة.":r&&r.reason==="crypto"?"التشفير مش متاح في المتصفح ده، وما نزّلناش نسخة مفتوحة بدالها.":"مقدرناش نجهّز النسخة، اتأكد من النت وجرّب تاني.",msgBad:true});
      });
    });
    return {back:act(()=>H.back()),
      kinds:[["enc","نسخة مشفّرة بكلمة سر","محدش يقدر يفتحها من غير الكلمة.",true],["zip","ملف ZIP من غير كلمة سر","يتفتح على أي جهاز، بس مش محمي.",false]]
        .map(([k,l,sub,rec])=>({l,sub,rec,sel:String(kind===k),st:CARD(kind===k),dot:DOT(kind===k),pick:act(()=>set({bk:k,msg:"",bAck:false}))})),
      enc:!zip,zip,ack:!!st.bAck,flipAck:e=>set({bAck:!!(e&&e.target&&e.target.checked)}),
      pw1,pw2,pw1Set:e=>set({pw1:val(e),msg:""}),pw2Set:e=>set({pw2:val(e),msg:""}),
      disabled:String(off),btnSt:off?"background: var(--soft); color: var(--muted)":"background: var(--ink); color: var(--on-ink)",busy:String(!!st.busy),
      cta:st.busy?"بنجهّز الملف…":zip?"تنزيل ZIP من غير كلمة سر":"تنزيل النسخة المشفّرة",download,
      lastText:last?"آخر نسخة من الجهاز ده: "+U.fmtDay(new Date(last).toISOString().slice(0,10),{day:"numeric",month:"long"}):"لسه ما نزّلتش نسخة من الجهاز ده",
      ...msgVals(st)};
  }
  A["backup-export"]=(c,d,H)=>H.ready()?exportModel(c,H):null;
  A["desk-backup-export"]=A["backup-export"];

  // ===== استرجاع نسخة =====
  const sizeText=b=>b>=1048576?(b/1048576).toFixed(1).replace(/\.0$/,"")+" ميجا":Math.max(1,Math.round(b/1024))+" ك.ب";
  const nAr=(n,one,two,few,many)=>n===1?one:n===2?two:n>=3&&n<=10?n+" "+few:n+" "+many;
  // سطر لكل حاجة رجعت، من غير الأصفار
  const doneLines=t=>String(t||"").split("\n").flatMap(l=>/\d/.test(l)?l.replace(/^تمت إضافة /,"").split(/ و(?=\d)/):[l]).filter(l=>l.trim()&&!/^0 /.test(l)).join("\n");
  function restoreModel(c,H){
    const st=c.state||{},set=o=>c.setState(o);
    const step=st.rs||1,file=c.__file||null;
    const close=act(()=>{H.restoreCancel();c.__file=null;H.back()});
    const filePicked=e=>{
      const f=e&&e.target&&e.target.files&&e.target.files[0];
      if(e&&e.target)try{e.target.value=""}catch{}
      if(!f||st.busy)return;
      H.restoreCancel();c.__file=f;c.__plan=null;set({rs:1,pw:"",msg:"",enc:null});
      H.restoreIsEncrypted(f).then(enc=>{set({enc});if(!enc)open()});
    };
    const open=()=>{
      const f=c.__file;if(!f)return;
      set({busy:true,msg:""});
      H.restoreInspect(f,(c.state||{}).pw||"").then(r=>{
        set({busy:false,pw:""});
        if(r&&r.ok){c.__plan=r.contents;set({rs:2,sp1:"",sp2:""});return}
        if(r&&r.needPassword){set({enc:true});return}
        set({msg:(r&&r.text)||"مقدرناش نفتح الملف.",msgBad:true});
      });
    };
    const run=()=>{
      const sp1=st.sp1||"",sp2=st.sp2||"";
      if(sp1.length<12){set({msg:"كلمة سر نسخة الأمان لازم 12 حرف على الأقل.",msgBad:true});return}
      if(sp1!==sp2){set({msg:"الكلمتين مش زي بعض.",msgBad:true});return}
      set({busy:true,msg:""});
      H.restoreRun(sp1).then(r=>{
        set({busy:false,sp1:"",sp2:""});
        if(r&&r.ok){c.__done=doneLines(r.text);set({rs:3});return}
        set({msg:(r&&r.text)||"ما اتغيّرش حاجة.",msgBad:true});
      });
    };
    const next=act(()=>{
      if(st.busy)return;
      if(step===1){if(!file){set({msg:"اختار ملف النسخة الأول.",msgBad:true});return}if(st.enc&&!(st.pw||""))return set({msg:"اكتب كلمة سر النسخة.",msgBad:true});open();return}
      if(step===2){run();return}
      c.__file=null;c.__done=null;H.go("home");
    });
    const p=c.__plan||{};
    const contents=[p.schedule!=null?["المواعيد",nAr(p.schedule,"حصة واحدة","حصتين","حصص","حصة")]:null,
      p.students!=null?["الطلاب",nAr(p.students,"طالب واحد","طالبين","طلاب","طالب")]:null,
      p.photos!=null?["الصور",nAr(p.photos,"صورة واحدة","صورتين","صور","صورة")+(p.missingPhotos?" (ناقص "+p.missingPhotos+")":"")]:null,
      p.related?["المجموعات والكشوف",p.related.groups+" مجموعة · "+p.related.sessions+" كشف، والموجود محفوظ"]:null,
      p.related?["المواعيد الشخصية والمتابعات",p.related.events+" موعد · "+p.related.followups+" متابعة"]:null,
      p.related&&p.related.recaps?["وقفنا فين؟",nAr(p.related.recaps,"ملاحظة واحدة","ملاحظتين","ملاحظات","ملاحظة")]:null,
      p.legacyFull?["نسخة قديمة","من غير كشوف أو متابعات أو مواعيد شخصية"]:null,
      p.settings?["الإعدادات","عرض الجدول والساعة"]:null,
      p.trash!=null?["سلة المحذوفات",nAr(p.trash,"عنصر واحد","عنصرين","عناصر","عنصر")]:null].filter(Boolean).map(([l,v])=>({l,v}));
    return {close,steps:["الملف","المراجعة","تم"].map((l,i)=>({l,st:i+1<=step?"background: var(--ink)":"background: var(--soft)"})),
      s1:step===1&&!!st.enc,s2:step===2,s3:step===3,canBack:step===2&&!st.busy,back:act(()=>{H.restoreCancel();c.__plan=null;set({rs:1,msg:"",pw:""})}),
      fileName:file?file.name:"اختار ملف النسخة من جهازك",fileMeta:file?(st.enc==null?"بنفحص الملف…":(st.enc?"نسخة مشفّرة":"ملف مش مشفّر")+" · "+sizeText(file.size)):"ملف .mwb أو .zip نزّلته من مواعيدي",
      pickLabel:file?"ملف تاني":"اختيار ملف",filePicked,
      pw:st.pw||"",pwSet:e=>set({pw:val(e),msg:""}),sp1:st.sp1||"",sp2:st.sp2||"",sp1Set:e=>set({sp1:val(e),msg:""}),sp2Set:e=>set({sp2:val(e),msg:""}),
      contents,doneText:c.__done||"رجعت النسخة، ونسخة الأمان نزلت على جهازك.",
      cta:st.busy?(step===2?"بندمج…":"بنفتح الملف…"):step===1?"افتح النسخة":step===2?"نزّل نسخة الأمان وادمج":"تمام",next,
      nextOff:String(!!st.busy||(step===1&&!file)),busy:String(!!st.busy),...msgVals(st)};
  }
  A["restore-flow"]=(c,d,H)=>H.ready()?restoreModel(c,H):null;
  A["desk-restore-flow"]=A["restore-flow"];

  // ===== الأمان والدخول =====
  function strength(p){
    if(!p)return 0;let n=p.length>=10?1:0;if(p.length>=14)n++;if(/[a-z]/i.test(p)&&/\d/.test(p))n++;if(/[^a-z0-9]/i.test(p)||p.length>=18)n++;return Math.min(4,n)}
  function securityModel(c,H){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const tab=st.secTab||"pw",pw0=st.pw0||"",pw1=st.pw1||"",pw2=st.pw2||"";
    const lvl=strength(pw1),WORD=["","ضعيفة","مقبولة","كويسة","قوية"];
    const savePw=act(()=>{
      if(st.busy)return;
      if(!pw0){set({msg:"اكتب كلمة المرور الحالية الأول.",msgBad:true});return}
      if(pw1.length<10){set({msg:"كلمة المرور لازم 10 حروف أو أكتر.",msgBad:true});return}
      if(pw1===pw0){set({msg:"الكلمة الجديدة زي الحالية، اختار كلمة تانية.",msgBad:true});return}
      if(pw1!==pw2){set({msg:"الكلمتين مش زي بعض.",msgBad:true});return}
      set({busy:true,msg:""});
      H.changePassword(pw0,pw1).then(r=>{set({busy:false});if(r&&r.ok){set({pw0:"",pw1:"",pw2:"",msg:"✓ اتغيّرت كلمة المرور.",msgBad:false});return}set({msg:(r&&r.text)||"ما اتغيّرش حاجة.",msgBad:true})});
    });
    const sendMail=act(()=>{
      if(st.busy)return;
      set({busy:true,msg:""});
      H.changeEmail(st.mail||"").then(r=>{set({busy:false});if(r&&r.ok){set({mail:"",msg:"✓ اتبعت طلب التغيير. افتح الإيميل وأكّد من الرسالة.",msgBad:false});return}set({msg:(r&&r.text)||"ما اتغيّرش حاجة.",msgBad:true})});
    });
    const logout=act(()=>{
      if(!st.outArm){set({outArm:true});clearTimeout(c.__oa);c.__oa=setTimeout(()=>{try{set({outArm:false})}catch{}},4000);return}
      H.logout();
    });
    return {back:act(()=>H.back()),
      tabs:[["pw","كلمة المرور"],["mail","البريد"]].map(([k,l])=>({l,sel:String(tab===k),st:SEG(tab===k),pick:act(()=>set({secTab:k,msg:""}))})),
      tabPw:tab==="pw",tabMail:tab==="mail",
      pw0,pw0Set:e=>set({pw0:val(e),msg:""}),pw1,pw2,pw1Set:e=>set({pw1:val(e),msg:""}),pw2Set:e=>set({pw2:val(e),msg:""}),
      bars:[1,2,3,4].map(i=>({bg:i<=lvl?(lvl<=1?"var(--bad)":"var(--ink)"):"var(--soft)"})),
      strengthAria:"قوة كلمة المرور: "+(WORD[lvl]||"لسه"),strengthText:"10 حروف أو أكتر"+(pw1?" · "+(pw1.length<10?"قصيرة":WORD[lvl]):""),
      savePw,pwLabel:st.busy&&tab==="pw"?"بنتأكد وبنغيّر…":"تغيير كلمة المرور",busy:String(!!st.busy),
      email:H.userEmail()||"—",mail:st.mail||"",mailSet:e=>set({mail:val(e),msg:""}),sendMail,mailLabel:st.busy&&tab==="mail"?"بنبعت…":"ابعت طلب التغيير",
      logout,logoutLabel:st.outArm?"دوس تاني لتسجيل الخروج":"تسجيل الخروج",...msgVals(st)};
  }
  A["account-security"]=(c,d,H)=>H.ready()?securityModel(c,H):null;
  A["desk-account-security"]=A["account-security"];
})();
