// شاشات الإدارة الجديدة: لوحة الإدارة بالفترة والأجهزة، تفاصيل العضو، وكلمة المرور ورابط الاستعادة.
// نفس خدمات admin.html: قائمة الحسابات، المعاينة للقراءة بس، كلمة المرور المحفوظة، وإصدارات الأجهزة.
(function(){
  const A=window.V2A=window.V2A||{},U=window.V2U;
  const {pad,h12,fmtDay}=U;
  const countAr=(n,one,two,many)=>n===0?"0 "+many:n===1?one+" واحد".replace("حصة واحد","حصة واحدة"):n===2?two:n<=10?n+" "+many:n+" "+one;
  const prevent=e=>{try{e&&e.preventDefault&&e.preventDefault();e&&e.stopPropagation&&e.stopPropagation()}catch{}};
  const act=fn=>e=>{prevent(e);fn(e)};
  const SEG=on=>on?"background: var(--card); color: var(--brand); box-shadow: 0 1px 3px rgba(0,0,0,.12)":"background: transparent; color: var(--muted)";
  const CAIRO=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"});
  const CAIRO_HM=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Cairo",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const cairoKey=ms=>CAIRO.format(new Date(ms));
  const cairoMin=ms=>{const [h,m]=CAIRO_HM.format(new Date(ms)).split(":").map(Number);return h*60+m};
  const msOf=v=>{const t=v?new Date(v).getTime():0;return Number.isFinite(t)?t:0};
  const durAr=sec=>{const m=Math.floor(Math.max(0,Number(sec)||0)/60);if(!m)return Number(sec)>0?"أقل من دقيقة":"0 د";const h=Math.floor(m/60),r=m%60;return h?h+" س"+(r?" "+r+" د":""):m+" د"};
  const agoAr=ms=>{if(!ms)return "مفيش زيارة";const e=Math.max(0,Date.now()-ms);
    if(e<300000)return "نشط الآن";if(e<3600000)return "من "+Math.ceil(e/60000)+" دقيقة";
    if(e<86400000){const h=Math.floor(e/3600000);return h===1?"من ساعة":h===2?"من ساعتين":"من "+h+(h<=10?" ساعات":" ساعة")}
    const d=Math.floor(e/86400000);if(d===1)return "أمس";if(d===2)return "من يومين";if(d<=10)return "من "+d+" أيام";if(d<30)return "من "+d+" يوم";
    return fmtDay(cairoKey(ms),{day:"numeric",month:"long"})};
  const whenAr=ms=>{if(!ms)return "—";const k=cairoKey(ms),today=cairoKey(Date.now()),y=cairoKey(Date.now()-86400000);
    const day=k===today?"النهارده":k===y?"أمس":fmtDay(k,{day:"numeric",month:"long"});return day+" "+h12(cairoMin(ms))};
  const dateAr=v=>{const t=msOf(v);return t?fmtDay(cairoKey(t),{day:"numeric",month:"long",year:"numeric"}):""};
  const iso=t=>"\u2066"+t+"\u2069";
  const visitsAr=n=>n===0?"0":n===1?"زيارة واحدة":n===2?"زيارتين":n<=10?n+" زيارات":n+" زيارة";
  const PLATFORM={android:"تطبيق Android",ios:"iPhone",web:"المتصفح"};
  const SHORT={android:"Android",ios:"iPhone",web:"الموقع"};
  const STATUS={web:["أحدث نسخة","background: var(--soft); color: var(--brand)"],current:["أحدث نسخة","background: var(--soft); color: var(--brand)"],
    newer:["أحدث من المنشور","background: var(--soft); color: var(--brand)"],outdated:["محتاج تحديث","background: var(--learn-bg); color: var(--learn)"],
    unverified:["لسه ما اتقارنش","background: var(--paper); color: var(--muted); border: 1px solid var(--line)"],unknown:["إصدار مش معروف","background: var(--paper); color: var(--muted); border: 1px solid var(--line)"]};
  const ERR={
    invalid_email:"اكتب بريد إلكتروني صحيح.",weak_password:"كلمة المرور لازم تكون 10 حروف على الأقل ومن غير مسافات.",
    name_too_long:"الاسم طويل، خليه أقل من 100 حرف.",email_exists:"البريد ده عليه حساب بالفعل.",
    password_pwned:"كلمة المرور دي ظاهرة في تسريبات قديمة، اختار كلمة تانية.",password_compromised:"كلمة المرور دي ظاهرة في تسريبات قديمة، اختار كلمة تانية.",
    password_check_unavailable:"مقدرناش نتأكد إن الكلمة آمنة دلوقتي، جرّب كمان شوية.",
    cannot_change_admin:"مينفعش تغيّر كلمة مرور مدير تاني من هنا.",cannot_delete_self:"مينفعش تحذف حسابك إنت من هنا.",
    cannot_delete_admin:"مينفعش تحذف حساب مدير من هنا.",confirmation_mismatch:"البريد اللي كتبته مش هو بريد الحساب ده.",
    confirmation_required:"لازم تأكّد الحذف الأول.",user_not_found:"الحساب ده مش موجود، يمكن اتحذف.",link_failed:"مقدرناش نعمل رابط دلوقتي، حاول تاني.",
    other_admin_protected:"معاينة حسابات المديرين التانيين مقفولة.",admin_only:"الحاجة دي للمدير بس."};
  const errText=e=>{const code=String(e&&e.message||e||"");return ERR[code]||"مقدرناش نكمّل، اتأكد من النت وحاول تاني."};
  const toaster=c=>t=>{c.setState({x_toast:t});clearTimeout(c.__xt);c.__xt=setTimeout(()=>{try{c.setState({x_toast:""})}catch{}},3200)};
  const pass=pw=>pw.length>=10&&pw.length<=128&&!/\s/.test(pw);
  const nameOf=u=>String(u&&u.name||"").trim()||String(u&&u.email||"").split("@")[0]||"حساب";
  const initial=n=>String(n||"م").trim().replace(/^عبد\s*/,"ع").charAt(0)||"م";
  // البحث في قايمة الحسابات بالاسم أو الإيميل
  const qOf=st=>String(st.uq||"").trim().toLowerCase();
  const hits=(q,name,email)=>!q||String(name||"").toLowerCase().includes(q)||String(email||"").toLowerCase().includes(q);
  const countAcc=n=>n===1?"حساب واحد":n===2?"حسابين":n<=10?n+" حسابات":n+" حساب";
  const tint=(id,mine)=>mine?"var(--gold2)":["#DCE0E7","#E5DDEF","#DDE9E3","#F1E3D3","#E3E8F2"][[...String(id||"")].reduce((n,ch)=>n+ch.charCodeAt(0),0)%5];

  // أرقام الفترة لكل حساب من نفس جلسات الاستخدام (آخر 90 يوم)
  function usageModel(r,days,me){
    const now=Date.now(),today=cairoKey(now);
    const keys=[];for(let i=Math.max(days,14)-1;i>=0;i--)keys.push(cairoKey(now-i*86400000));
    const inPeriod=new Set(keys.slice(-days)),daily=new Map(keys.map(k=>[k,0]));
    const per=new Map(r.users.map(u=>[u.id,{visits:0,secs:0,seen:0,inPeriod:false,today:0,daily:new Map()}]));
    const dev=new Map();let visits=0,secs=0;
    for(const s of r.sessions){
      const rec=per.get(s.user_id);if(!rec)continue;
      const seen=msOf(s.last_seen_at),start=msOf(s.started_at);
      if(seen>rec.seen)rec.seen=seen;
      if(!start)continue;const k=cairoKey(start);
      if(daily.has(k)){daily.set(k,daily.get(k)+1);rec.daily.set(k,(rec.daily.get(k)||0)+1)}
      if(!inPeriod.has(k))continue;
      const t=Math.max(0,Number(s.active_seconds)||0);
      rec.visits++;rec.secs+=t;rec.inPeriod=true;if(k===today)rec.today++;
      visits++;secs+=t;
      const ct=PLATFORM[s.client_type]?s.client_type:"web";dev.set(ct,(dev.get(ct)||0)+1);
    }
    const last14=keys.slice(-14);
    const barsOf=map=>{const max=Math.max(1,...last14.map(k=>map.get(k)||0));
      return {bars:last14.map(k=>({h:Math.max(4,Math.round((map.get(k)||0)/max*100))+"%",bg:k===today?"var(--ink)":"var(--soft)",l:String(Number(k.slice(8)))})),
        total:last14.reduce((n,k)=>n+(map.get(k)||0),0)}};
    return {per,dev,visits,secs,daily,barsOf,today,me};
  }
  function deviceRows(H,users){
    const report=H.deviceReport(),v=H.adminVersions(),r=H.adminUsage();
    if(!report||!r||!r.ok)return null;
    return report.rows(users,r.sessions,v&&v.ok?v.data:undefined,H.latestApk()||null);
  }
  let autoLatest=false;
  function latestBits(H,c,toast){
    const st=c.state||{},latest=H.latestApk();
    // نتأكد من أحدث إصدار لوحدنا مرة واحدة أول ما صفحة الإدارة تفتح، بدل ما الحالة تفضل «لسه ما اتأكدناش»
    if(!latest&&!autoLatest&&typeof H.checkLatestApk==="function"){autoLatest=true;queueMicrotask(()=>{try{Promise.resolve(H.checkLatestApk()).catch(()=>{})}catch{}})}
    const check=act(()=>{if(st.lcBusy)return;c.setState({lcBusy:true,lcMsg:""});
      H.checkLatestApk().then(v=>c.setState({lcBusy:false,lcMsg:"✓ اتأكدنا من GitHub دلوقتي · أحدث إصدار "+v}))
        .catch(()=>{c.setState({lcBusy:false,lcMsg:"مقدرناش نوصل لـ GitHub دلوقتي، فمش هنقدر نحكم على التحديث."});if(toast)toast("مقدرناش نتأكد من أحدث إصدار")})});
    return {latest:latest||"لسه ما اتأكدناش",latestLine:latest?"أحدث: "+iso(latest):"اتأكد من أحدث إصدار",checkLatest:check,check,
      checkLabel:st.lcBusy?"بنتأكد…":"اتأكد من أحدث إصدار",checkText:st.lcMsg||(latest?"":"دوس «اتأكد» عشان نقارن إصدارات أندرويد بآخر إصدار منشور.")};
  }
  function deviceView(row,withWho,me){
    const [c,st]=STATUS[row.status]||STATUS.unknown;
    return {who:row.person.id===me?nameOf(row.person)+" · أنت":nameOf(row.person),a:PLATFORM[row.platform]||row.platform,
      v:row.platform==="web"?"الموقع":(row.version||"—"),b:whenAr(row.at),c,hasC:true,st};
  }
  function downloadCsv(H,people,toast){
    const esc=v=>{let t=String(v==null?"":v);if(/^[=+@\-\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};
    const rows=[["المستخدم","البريد الإلكتروني","زيارات الفترة","الوقت النشط بالدقائق","آخر زيارة"]]
      .concat(people.map(({u,s})=>[u.name||"",u.email||"",s.visits,Math.round(s.secs/60),s.seen?new Date(s.seen).toISOString():""]));
    if(H.downloadFile("\ufeff"+rows.map(x=>x.map(esc).join(",")).join("\r\n"),"mawaeidi-usage-"+cairoKey(Date.now())+".csv","text/csv;charset=utf-8"))toast("✓ نزل ملف CSV");
  }

  // إنشاء حساب جديد (موبايل وكمبيوتر)
  function createBits(c,H,toast){
    const st=c.state||{},set=o=>c.setState(o);
    const save=act(()=>{
      if(st.nBusy)return;
      const name=String(st.nName||"").trim(),email=String(st.nEmail||"").trim().toLowerCase(),pw=String(st.nPw||"");
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){set({nErr:"اكتب بريد إلكتروني صحيح."});return}
      if(!pass(pw)){set({nErr:ERR.weak_password});return}
      set({nBusy:true,nErr:""});
      H.adminAccounts({action:"create",email,name,password:pw}).then(()=>{
        set({nBusy:false,xNewOpen:false,nName:"",nEmail:"",nPw:""});H.adminForget("list","usage");H.adminUsage(true);
        toast("✓ اتعمل حساب "+email+". ابعتله كلمة المرور بنفسك.");
      }).catch(e=>set({nBusy:false,nErr:errText(e)}));
    });
    return {xNewOpen:!!st.xNewOpen,xNewOpenS:String(!!st.xNewOpen),xNewToggle:act(()=>set({xNewOpen:!st.xNewOpen,nErr:""})),xNewSave:save,
      nName:st.nName||"",nNameSet:e=>set({nName:e.target.value,nErr:""}),nEmail:st.nEmail||"",nEmailSet:e=>set({nEmail:e.target.value,nErr:""}),
      nPw:st.nPw||"",nPwSet:e=>set({nPw:e.target.value,nErr:""}),nHasErr:!!st.nErr,nErr:st.nErr||"",nBusy:String(!!st.nBusy),nSaveLabel:st.nBusy?"بنعمل الحساب…":"إنشاء الحساب"};
  }
  // حذف حساب نهائيًا: البريد للتأكيد + «أفهم»، ونفس رسالة الحذف بتاعة admin.html
  function deleteBits(c,H,target,toast,done){
    const st=c.state||{},set=o=>c.setState(o);
    const email=String(target&&target.email||"").toLowerCase();
    const typed=String(st.delEmail||"").trim().toLowerCase();
    const ready=!!target&&!!st.ack&&!!email&&typed===email&&!st.delBusy;
    const go=act(()=>{
      if(!ready)return;
      set({delBusy:true});
      H.adminAccounts({action:"delete",user_id:target.id,confirm_email:typed,confirm_phrase:"حذف نهائي"}).then(()=>{
        set({delBusy:false,delOpen:false,ack:false,delEmail:""});H.adminForget("list","usage","saved","versions");H.adminUsage(true);
        toast("✓ اتحذف حساب "+email+" نهائيًا");if(done)done();
      }).catch(e=>{set({delBusy:false});toast(errText(e))});
    });
    return {delOpen:!!st.delOpen,delOpenS:String(!!st.delOpen),delToggle:act(()=>set({delOpen:!st.delOpen,ack:false,delEmail:""})),
      delEmail:st.delEmail||"",delEmailSet:e=>set({delEmail:e.target.value}),ack:!!st.ack,ackS:String(!!st.ack),ackToggle:act(()=>set({ack:!st.ack})),
      delGo:go,delLabel:st.delBusy?"بنحذف…":"حذف الحساب نهائيًا",
      delBtn:ready||st.delBusy?"background:var(--bad);color:#fff;cursor:pointer":"background:color-mix(in srgb,var(--bad) 35%,var(--card));color:#fff;cursor:not-allowed"};
  }

  // ===== قايمة الحسابات: المفضلة فوق، وترتيب المدير، وآخر استخدام و«ادخل حسابه» على طول =====
  const WEEK=7*86400000;
  const SORTS=[["manual","ترتيبي أنا"],["recent","آخر استخدام"],["visits","الأكثر زيارة"],["name","الاسم"],["new","الأحدث انضمامًا"]];
  const NO_BOARD={order:[],fav:[],sort:"recent"};
  const boardOf=H=>typeof H.adminBoard==="function"&&H.adminBoard()||NO_BOARD;
  const saveBoard=(H,toast,patch)=>Promise.resolve(H.adminBoardSet(patch)).then(ok=>{
    if(ok===false)toast("اتحفظ على الجهاز ده بس، وهنحفظه في حسابك أول ما الاتصال يرجع")});
  function starBits(H,toast,id,nm){
    const fav=boardOf(H).fav,on=fav.includes(id);
    return {fav:on,favS:String(on),favAria:on?"شيل "+nm+" من المفضلة":"حط "+nm+" في المفضلة",
      star:act(()=>{const now=boardOf(H).fav;
        toast(on?"اتشال "+nm+" من المفضلة":"★ "+nm+" بقى في المفضلة");
        saveBoard(H,toast,{fav:on?now.filter(x=>x!==id):[...now,id]})})};
  }
  // الترتيب: «ترتيبي» بيمشي على القايمة المحفوظة، والحسابات الجديدة بتيجي بعدها
  function sortPeople(people,board){
    const recent=(x,y)=>(x.mine-y.mine)||(y.s.seen-x.s.seen);
    const at=new Map(board.order.map((id,i)=>[id,i])),pos=x=>at.has(x.u.id)?at.get(x.u.id):Infinity;
    const by={recent,visits:(x,y)=>y.s.visits-x.s.visits||recent(x,y),name:(x,y)=>nameOf(x.u).localeCompare(nameOf(y.u),"ar"),
      new:(x,y)=>msOf(y.u.created_at)-msOf(x.u.created_at),manual:(x,y)=>{const a=pos(x),b=pos(y);return a===b?recent(x,y):a-b}};
    return people.slice().sort(by[board.sort]||recent);
  }
  // نقل حساب: لمكانه الجديد جوه المفضلة أو جوه الباقي
  function placeIn(lists,id,zone,index){
    const fav=lists.fav.filter(x=>x!==id),rest=lists.rest.filter(x=>x!==id);
    (zone==="fav"?fav:rest).splice(Math.max(0,index),0,id);
    return {fav,rest};
  }
  const sameLists=(a,b)=>a.fav.join()===b.fav.join()&&a.rest.join()===b.rest.join();
  // السحب: نسخة من الصف بتمشي مع الصباع، وباقي الصفوف بتفضّي مكان
  function startDrag(c,e,id,lists,commit){
    if(c.__drag||(e.button||0)>0)return;
    const row=e.currentTarget.closest("[data-acct]"),root=row&&row.closest(".arr");if(!root)return;
    prevent(e);
    const box=row.getBoundingClientRect(),startY=e.clientY,pid=e.pointerId;
    const ghost=row.cloneNode(true);ghost.classList.add("ghost");ghost.setAttribute("aria-hidden","true");ghost.removeAttribute("data-acct");
    Object.assign(ghost.style,{top:box.top+"px",left:box.left+"px",width:box.width+"px",height:box.height+"px"});
    document.body.append(ghost);document.documentElement.classList.add("dragging");
    let scroller=root.parentElement;
    while(scroller&&scroller!==document.body&&!(scroller.scrollHeight>scroller.clientHeight+1&&/auto|scroll/.test(getComputedStyle(scroller).overflowY)))scroller=scroller.parentElement;
    if(!scroller||scroller===document.body)scroller=document.scrollingElement;
    const live=c.__drag={id,lists,y:startY};
    c.setState({held:id,lists});
    // المكان الثابت للصف من غير حركة الانتقال
    const topOf=el=>{let t=0,n=el;while(n&&n!==root){t+=n.offsetTop;n=n.offsetParent}return t+root.getBoundingClientRect().top};
    const rows=()=>[...root.querySelectorAll("[data-acct]")];
    const place=()=>{
      ghost.style.transform="translateY("+(live.y-startY)+"px)";
      const mid=box.top+box.height/2+live.y-startY;
      const rest=root.querySelector('[data-zone="rest"]'),zone=rest&&mid<topOf(rest)?"fav":"rest";
      const index=rows().filter(r=>r.dataset.acct!==id&&r.closest("[data-zone]").dataset.zone===zone&&topOf(r)+r.offsetHeight/2<mid).length;
      const next=placeIn(live.lists,id,zone,index);
      if(sameLists(next,live.lists))return;
      const before=new Map(rows().map(r=>[r.dataset.acct,r.getBoundingClientRect().top]));
      live.lists=next;c.setState({lists:next});
      requestAnimationFrame(()=>{if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
        for(const r of rows()){const was=before.get(r.dataset.acct),d=was-topOf(r);
          if(r.dataset.acct!==id&&was!==undefined&&Math.abs(d)>1)r.animate([{transform:"translateY("+d+"px)"},{transform:"none"}],{duration:190,easing:"cubic-bezier(.22,1,.36,1)"})}});
    };
    // قرب الحافة: الصفحة بتتحرك لوحدها
    let raf=0;const edge=()=>{
      const v=scroller===document.scrollingElement?{top:0,bottom:innerHeight}:scroller.getBoundingClientRect();
      const up=v.top+70-live.y,down=live.y-(v.bottom-70),by=up>0?-Math.min(14,up/4):down>0?Math.min(14,down/4):0;
      if(by){const was=scroller.scrollTop;scroller.scrollTop+=by;if(scroller.scrollTop!==was)place()}
      raf=requestAnimationFrame(edge)};
    raf=requestAnimationFrame(edge);
    const move=ev=>{if(ev.pointerId!==pid)return;live.y=ev.clientY;place()};
    const finish=keep=>{
      cancelAnimationFrame(raf);
      removeEventListener("pointermove",move);removeEventListener("pointerup",up);removeEventListener("pointercancel",cancel);removeEventListener("blur",cancel);removeEventListener("keydown",key,true);
      document.documentElement.classList.remove("dragging");c.__drag=null;
      const changed=keep&&!sameLists(lists,live.lists);
      if(changed)commit(live.lists);
      const drop=()=>{ghost.remove();c.setState({held:"",lists:null})};
      const at=rows().find(r=>r.dataset.acct===id);
      if(!keep||!at||!ghost.animate||matchMedia("(prefers-reduced-motion: reduce)").matches){drop();return}
      ghost.animate([{transform:"translateY("+(topOf(at)-box.top)+"px)"}],{duration:150,easing:"ease-out",fill:"forwards"}).finished.then(drop,drop);
    };
    const up=ev=>{if(ev.pointerId===pid)finish(true)},cancel=()=>finish(false),key=ev=>{if(ev.key==="Escape"){ev.preventDefault();ev.stopPropagation();finish(false)}};
    addEventListener("pointermove",move);addEventListener("pointerup",up);addEventListener("pointercancel",cancel);addEventListener("blur",cancel);addEventListener("keydown",key,true);
    try{document.documentElement.setPointerCapture(pid)}catch{}
  }
  function accountCards(c,H,toast){
    const st=c.state||{},set=o=>c.setState(o);
    const r=H.adminUsage(),list=H.adminList(),me=H.user()&&H.user().id;
    const out={filters:[],cards:[],groups:[],zones:[],hasCards:false,cardsNote:"",hasCardsNote:false,countLine:"",arranging:false,browsing:true,canArrange:false,
      nums:[],heroBars:[],hasLive:false,liveLine:"",said:st.said||"",sorts:[],sortBy:"recent",sortSet:()=>{},arrange:act(()=>{}),arrangeDone:act(()=>{})};
    if(!H.isAdmin()){out.cardsNote="اللوحة دي للمدير بس";out.hasCardsNote=true;return out}
    if(!r){out.cardsNote="بنحمّل الحسابات…";out.hasCardsNote=true;return out}
    if(!r.ok){out.cardsNote=r.denied?"الحساب ده مالوش صلاحية الإدارة":"مقدرناش نقرا البيانات، اتأكد من النت";out.hasCardsNote=true;return out}
    const m=usageModel(r,30,me),board=boardOf(H),favs=new Set(board.fav);
    const accts=new Map(list&&list.ok?list.data.map(u=>[u.id,u]):[]);
    const rows=deviceRows(H,r.users)||[];
    const outdated=new Set(rows.filter(x=>x.status==="outdated").map(x=>x.person.id));
    const now=Date.now(),online=x=>!!x.s.seen&&now-x.s.seen<300000;
    const people=sortPeople(r.users.map(u=>{const s=m.per.get(u.id)||{seen:0,visits:0,secs:0,today:0,daily:new Map()},a=accts.get(u.id)||{};
      const mine=u.id===me,admin=mine||!!a.is_admin||!!a.is_owner;
      return {u,s,a,mine,admin,idle:!mine&&(!s.seen||now-s.seen>WEEK),upd:outdated.has(u.id)}}),board);
    const F=[["all","الكل",()=>true],["active","نشطين الأسبوع ده",x=>!x.idle],["idle","ما فتحوش من أسبوع",x=>x.idle],["update","محتاجين تحديث",x=>x.upd]];
    const f=F.some(([k])=>k===st.uf)?st.uf:"all";
    const q=qOf(st);
    out.filters=F.map(([k,l,fn])=>{const n=people.filter(fn).length;
      return {l,n:String(n),sel:String(f===k),st:f===k?"background: var(--ink); color: var(--on-ink); border-color: var(--ink)":"background: var(--card); color: var(--text)",
        nst:f===k?"background: color-mix(in srgb,var(--on-ink) 22%,transparent); color: var(--on-ink)":"background: var(--soft); color: var(--brand)",
        pick:act(()=>set({uf:k}))}}).filter((x,i)=>i===0||x.n!=="0"||F[i][0]===f);
    const active=people.filter(x=>!x.idle).length;
    out.countLine=countAcc(people.length)+" · "+(active===1?"واحد بس فتح":active+" فتحوا")+" الأسبوع ده";
    // أرقام الرأس
    const live=people.filter(x=>online(x)&&!x.mine),hours=Math.floor(m.secs/3600);
    out.hasLive=live.length>0;out.liveLine=live.length===1?nameOf(live[0].u)+" شغّال دلوقتي":live.length+" شغّالين دلوقتي";
    out.nums=[["الحسابات",people.length,""],["نشطين الأسبوع",active,""],["زيارات النهارده",people.reduce((n,x)=>n+(x.s.today||0),0),""],
      ["في 30 يوم",hours||Math.floor(m.secs/60),hours?"ساعة":"دقيقة"]].map(([l,n,unit])=>({l,n:String(n),unit}));
    const week2=m.barsOf(m.daily);out.heroBars=week2.bars;out.heroTotal=visitsAr(week2.total)+" في آخر 14 يوم";
    const cardOf=x=>{
      const {u,s,a,mine,admin}=x,nm=nameOf(u),av=a.avatar_url;
      const enter=act(()=>{if(admin)return;if(c.__enterBusy)return;c.__enterBusy=u.id;set({enterId:u.id});
        Promise.resolve().then(()=>H.previewStart(u.id)).catch(e=>{c.__enterBusy=null;set({enterId:""});toast(errText(e))})});
      return {id:u.id,n:nm,e:u.email||"",i:initial(nm),bg:tint(u.id,mine),hasAv:typeof av==="string"&&av.startsWith("https://"),av:typeof av==="string"?av:"",
        role:mine?"إنت":admin?"مدير":"",hasRole:admin,last:online(x)?"شغّال دلوقتي":s.seen?"آخر استخدام "+agoAr(s.seen):"لسه ما فتحش الموقع",
        lastCls:x.idle?"late":"",avCls:"av"+(online(x)?" on":""),
        visits:s.visits?visitsAr(s.visits)+" في 30 يوم":"مفيش زيارات في 30 يوم",upd:x.upd,
        spark:m.barsOf(s.daily).bars.map(b=>({h:b.h,z:b.h==="4%"?"z":""})),
        ...starBits(H,toast,u.id,nm),cls:favs.has(u.id)?"ac lift fav":"ac lift",
        canEnter:!admin,enter,enterLabel:st.enterId===u.id?"بنفتح…":"ادخل حسابه",enterAria:"ادخل حساب "+nm+" للقراية بس",
        open:act(()=>H.go("admin-member",{id:u.id})),openAria:"تفاصيل حساب "+nm}};
    const split=xs=>({fav:xs.filter(x=>favs.has(x.u.id)),rest:xs.filter(x=>!favs.has(x.u.id))});
    const shown=split(people.filter(F.find(([k])=>k===f)[2]).filter(({u})=>hits(q,nameOf(u),u.email)));
    out.groups=[["fav","المفضلة",shown.fav],["rest",shown.fav.length?"باقي الحسابات":"",shown.rest]].filter(g=>g[2].length)
      .map(([k,t,xs])=>({k,t,hasT:!!t,star:k==="fav",n:String(xs.length),cards:xs.map(cardOf)}));
    out.cards=out.groups.flatMap(g=>g.cards);
    out.hasCards=out.cards.length>0;
    if(!out.cards.length){out.cardsNote=q?"مفيش حساب بالاسم ده.":f==="idle"?"كل الحسابات فتحت الموقع الأسبوع ده.":f==="update"?"كل الأجهزة على أحدث نسخة.":"مفيش حسابات لسه.";out.hasCardsNote=true}
    // الترتيب
    const canSave=typeof H.adminBoardSet==="function";
    out.sortBy=board.sort;out.sorts=SORTS.map(([v,l])=>({v,l}));
    out.sortSet=e=>{const v=e&&e.target?e.target.value:"";if(canSave&&SORTS.some(([k])=>k===v))saveBoard(H,toast,{sort:v})};
    out.canArrange=canSave&&people.length>1;
    out.arranging=out.canArrange&&!!st.arr;out.browsing=!out.arranging;
    out.arrange=act(()=>set({arr:true,said:""}));out.arrangeDone=act(()=>set({arr:false,held:"",lists:null,said:""}));
    if(out.arranging){
      const all=split(people),base={fav:all.fav.map(x=>x.u.id),rest:all.rest.map(x=>x.u.id)},lists=st.lists||base;
      const byId=new Map(people.map(x=>[x.u.id,x]));
      const commit=next=>{saveBoard(H,toast,{order:[...next.fav,...next.rest],fav:next.fav,sort:"manual"})};
      const step=(id,zone,by)=>act(()=>{
        const at=base[zone].indexOf(id),to=at+by;if(at<0||to<0||to>=base[zone].length)return;
        commit(placeIn(base,id,zone,to));set({said:nameOf(byId.get(id).u)+" بقى رقم "+(to+1)});
        if(typeof document!=="undefined")requestAnimationFrame(()=>document.querySelector('[data-acct="'+id+'"] [data-step="'+by+'"]')?.focus())});
      const rowOf=zone=>(id,i,ids)=>{const x=byId.get(id);if(!x)return null;const k=cardOf(x);
        return {...k,cls:"arow"+(zone==="fav"?" fav":"")+(st.held===id?" held":""),up:step(id,zone,-1),down:step(id,zone,1),
          upOff:String(i===0),downOff:String(i===ids.length-1),upAria:"طلّع "+k.n+" لفوق",downAria:"نزّل "+k.n+" لتحت",gripAria:"اسحب "+k.n,
          grip:e=>startDrag(c,e,id,base,commit)}};
      out.zones=[["fav","المفضلة"],["rest","باقي الحسابات"]].map(([k,t])=>({k,t,star:k==="fav",rows:lists[k].map(rowOf(k)).filter(Boolean),empty:k==="fav"&&!lists.fav.length}));
    }
    return out;
  }

  // ===== لوحة الإدارة على الكمبيوتر: الفترة، الأرقام، المستخدمين، والأجهزة =====
  const LABEL={1:"النهارده",7:"7 أيام",30:"30 يوم",90:"90 يوم"};
  function overviewModel(c,H,desk){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const days=[1,7,30,90].includes(st.ap)?st.ap:30;
    const base={...createBits(c,H,toast),...latestBits(H,c,toast),toastOn:!!st.x_toast,toast:st.x_toast||"",back:act(()=>H.back()),
      periods:[1,7,30,90].map(k=>({l:LABEL[k],sel:String(days===k),st:SEG(days===k),pick:act(()=>set({ap:k}))})),
      stats:[],nums:[],rank:[],summary:[],summaryNote:"",bars:[],barsTotal:"",split:[],users:[],devs:[],exportCsv:act(()=>{}),hasDevNote:false,devNote:"",
      userCount:"",q:st.uq||"",qSet:e=>set({uq:String(e&&e.target?e.target.value:"").slice(0,120)}),hasNote:false,note:""};
    if(!H.isAdmin())return {...base,updated:"اللوحة دي للمدير بس"};
    const r=H.adminUsage();
    if(!r)return {...base,updated:"بنحمّل البيانات…"};
    if(!r.ok)return {...base,updated:r.denied?"الحساب ده مالوش صلاحية الإدارة":"مقدرناش نقرا البيانات، اتأكد من النت",exportCsv:act(()=>{H.adminUsage(true);toast("بنحاول تاني…")})};
    const me=H.user()&&H.user().id;
    const m=usageModel(r,days,me);
    const list=H.adminList(),avatars=new Map(list&&list.ok?list.data.map(u=>[u.id,u]):[]);
    // المقارنة بالفترة اللي قبلها (لو جوه الـ 90 يوم)
    let prev=null;
    if(days<=45){const keys=new Set();for(let i=days;i<2*days;i++)keys.add(cairoKey(Date.now()-i*86400000));
      prev=r.sessions.filter(s=>keys.has(cairoKey(msOf(s.started_at)))&&m.per.has(s.user_id)).length}
    const cmp=prev==null?"من "+fmtDay(cairoKey(Date.now()-89*86400000),{day:"numeric",month:"long"}):m.visits>prev?"أعلى من "+(days===1?"أمس":"الفترة اللي قبلها"):m.visits<prev?"أقل من "+(days===1?"أمس":"الفترة اللي قبلها"):"زي "+(days===1?"أمس":"الفترة اللي قبلها");
    const month=m.today.slice(0,7),newThisMonth=r.users.filter(u=>{const t=msOf(u.created_at);return t&&cairoKey(t).slice(0,7)===month}).length;
    const active=[...m.per.values()].filter(x=>x.inPeriod).length;
    const {bars,total}=m.barsOf(m.daily);
    const order=["android","web","ios"].filter(k=>m.dev.get(k));
    const split=order.map((k,i)=>({l:SHORT[k],p:Math.round(m.dev.get(k)/Math.max(1,m.visits)*100)+"%",c:i===order.length-1&&order.length>1?"var(--gold)":"var(--ink)"}));
    const people=r.users.map(u=>({u,s:m.per.get(u.id)})).sort((a,b)=>(b.u.id===me)-(a.u.id===me)||b.s.seen-a.s.seen);
    const q=qOf(st);
    const users=people.filter(({u})=>hits(q,nameOf(u),u.email)).map(({u,s})=>{const nm=nameOf(u),mine=u.id===me,av=avatars.get(u.id)?.avatar_url;
      return {n:nm,r:mine?"أنت · مدير":(u.email||""),last:agoAr(s.seen),v:visitsAr(s.visits),i:initial(nm),bg:tint(u.id,mine),
        hasAv:typeof av==="string"&&av.startsWith("https://"),av:typeof av==="string"?av:"",aria:"افتح حساب "+nm,
        open:act(()=>H.go("admin-member",{id:u.id}))}});
    const rows=deviceRows(H,r.users);
    const devs=rows?rows.map(x=>{const v=deviceView(x,true,me);
      // على الموبايل: اسم الحساب فوق، والجهاز والإصدار وآخر ظهور تحت
      if(!desk)Object.assign(v,{a:v.who,b:[v.a,x.platform==="web"?"":iso(v.v),v.b].filter(Boolean).join(" · ")});
      return Object.assign(v,{open:act(()=>H.go("admin-member",{id:x.person.id,tab:"devices"}))})}):[];
    const d=new Date(r.at);
    return {...base,updated:"آخر تحديث "+h12(d.getHours()*60+d.getMinutes())+" · الأرقام عن "+(days===1?"النهارده":"آخر "+LABEL[days]),
      stats:[["إجمالي الحسابات",String(r.users.length),newThisMonth?"+"+newThisMonth+" الشهر ده":"مفيش جديد الشهر ده"],
        ["نشطين في الفترة",String(active),"من "+r.users.length+" حساب"],["الزيارات",String(m.visits),cmp],
        ["وقت الاستخدام",durAr(m.secs),m.visits?"متوسط "+durAr(m.secs/m.visits)+" للزيارة":"كل الحسابات"]].map(([l,v,sub])=>({l,v,sub})),
      summary:[[active+" من "+r.users.length,"حسابات فتحوا"],[String(m.visits),m.visits===1?"زيارة":"زيارات"],[durAr(m.secs),"استخدام"]].map(([v,l],i,a)=>({v,l,sep:i<a.length-1?"·":""})),
      summaryNote:(days===1?"النهارده":"في آخر "+LABEL[days])+" · الزيارات "+cmp+(newThisMonth?" · "+(newThisMonth===1?"حساب جديد":newThisMonth+" حسابات جديدة")+" الشهر ده":""),
      nums:[["حسابات فتحوا",active,"من "+r.users.length],["الزيارات",m.visits,""],["الاستخدام",Math.floor(m.secs/3600)||Math.floor(m.secs/60),m.secs>=3600?"ساعة":"دقيقة"]].map(([l,n,unit])=>({l,n:String(n),unit})),
      rank:people.filter(x=>x.s.visits).sort((a,b)=>b.s.secs-a.s.secs).slice(0,6).map(({u,s},i,a)=>{const nm=nameOf(u),mine=u.id===me,av=avatars.get(u.id)?.avatar_url;
        return {n:mine?nm+" (إنت)":nm,v:durAr(s.secs)+" · "+visitsAr(s.visits),w:Math.max(3,Math.round(s.secs/Math.max(1,a[0].s.secs)*100))+"%",i:initial(nm),bg:tint(u.id,mine),
          hasAv:typeof av==="string"&&av.startsWith("https://"),av:typeof av==="string"?av:"",open:act(()=>H.go("admin-member",{id:u.id}))}}),
      bars,barsTotal:total+" زيارة",split,users,devs,userCount:countAcc(r.users.length),
      q:st.uq||"",qSet:e=>set({uq:String(e&&e.target?e.target.value:"").slice(0,120)}),hasNote:!!q&&!users.length,note:"مفيش حساب بالاسم ده.",
      hasDevNote:!rows||!devs.length,devNote:!rows?"بنحمّل الأجهزة…":"مفيش أجهزة اتسجلت في آخر 90 يوم.",
      exportCsv:act(()=>downloadCsv(H,people,toast))};
  }
  A.admin=(c,d,H)=>{
    if(!H.ready())return null;
    const o=overviewModel(c,H,true);if(!o)return o;
    const toast=toaster(c);
    return Object.assign(o,accountCards(c,H,toast),{openActivity:act(()=>H.go("admin-activity",{tab:"visits"})),openStats:act(()=>H.go("admin-stats")),
      refresh:act(()=>{H.adminForget("usage","list","saved","history","versions");H.adminUsage(true);toast("بنحدّث البيانات…")})});
  };
  A["admin-stats"]=(c,d,H)=>H.ready()?overviewModel(c,H,false):null;
  // الإحصائيات والأجهزة في صفحة لوحدها على الكمبيوتر (لوحة الإدارة بقت قايمة الحسابات بس)
  A["desk-admin-stats"]=(c,d,H)=>H.ready()?overviewModel(c,H,true):null;

  // ===== لوحة الإدارة على الموبايل: نفس الشاشة + إنشاء وحذف حقيقي وتفاصيل كل عضو =====
  const mobileBase=A["admin-m"];
  A["admin-m"]=(c,d,H)=>{
    const o=mobileBase&&mobileBase(c,d,H);if(!o)return o;
    const st=c.state||{},set=x=>c.setState(x),toast=toaster(c);
    const list=H.adminList(),accounts=list&&list.ok?list.data:[];
    const deletable=accounts.filter(u=>!u.is_owner&&!u.is_admin);
    const target=deletable.find(u=>u.id===st.xDelId)||null;
    const del=deleteBits(c,H,target,toast,()=>set({xDelId:""}));
    const q=qOf(st);
    const users=(o.users||[]).filter(u=>hits(q,u.name,u.email)).map(u=>Object.assign({},u,{details:act(()=>H.go("admin-member",{id:u.id})),detailsAria:"افتح حساب "+u.name,
      detailsKey:e=>{if(e&&(e.key==="Enter"||e.key===" ")){prevent(e);H.go("admin-member",{id:u.id})}}}));
    return Object.assign(o,createBits(c,H,toast),accountCards(c,H,toast),{users,openStats:act(()=>H.go("admin-stats")),
      q:st.uq||"",qSet:e=>set({uq:String(e&&e.target?e.target.value:"").slice(0,120)}),hasNote:!!q&&!users.length,note:"مفيش حساب بالاسم ده.",
      userCountText:(o.users||[]).length?countAcc((o.users||[]).length):"",
      openUsers:act(()=>H.go("admin-activity",{tab:"visits"})),openAccounts:act(()=>H.go("admin-activity",{tab:"accounts"})),
      xToast:st.x_toast||o.xToast||"",xToastOn:!!(st.x_toast||o.xToastOn),
      xDelOpen:del.delOpen,xDelToggle:del.delToggle,xDelGo:del.delGo,xDelBtn:del.delBtn,xDelLabel:del.delLabel,
      xAck:del.ack,xAckS:del.ackS,xAckToggle:del.ackToggle,xDelEmail:del.delEmail,xDelEmailSet:del.delEmailSet,
      xDelId:st.xDelId||"",xDelPick:e=>set({xDelId:e.target.value,delEmail:"",ack:false}),xDelPh:target?target.email:"اختار الحساب الأول",
      delUsers:deletable.map(u=>({id:u.id,l:(u.email||"")+(u.name?" · "+u.name:"")}))});
  };

  // ===== تفاصيل العضو =====
  const LOG_REASON="معاينة إدارية من لوحة إدارة الحسابات";
  function memberModel(c,H,desk){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const p=H.params()||{},id=p.id,me=H.user()&&H.user().id;
    const r=H.adminUsage(),list=H.adminList();
    const usageUser=r&&r.ok?r.users.find(u=>u.id===id):null,acct=list&&list.ok?list.data.find(u=>u.id===id):null;
    const user=usageUser||acct;
    const back=act(()=>H.back());
    const noop=act(()=>{});
    const empty={back,initial:"…",hasPhoto:false,photo:"",name:"…",email:"",roleLine:"",role:"",last:"",lastLine:"",lastSt:"",created:"",countsLine:"",hasCounts:false,
      canEnter:false,enter:noop,enterLabel:"ادخل حسابه",enterBusy:"false",enterNote:"",isMine:false,v2On:"false",v2Label:"",
      trackSt:"background: var(--line); justify-content: flex-start",flipV2:noop,newPass:noop,resetLink:noop,canPass:false,
      visits:"…",activeTime:"…",bars:[],barsTotal:"",actSummary:"…",
      secPass:false,secDev:false,secAct:false,secLog:false,secPassS:"false",secDevS:"false",secActS:"false",secLogS:"false",
      flipPass:noop,flipDev:noop,flipAct:noop,flipLog:noop,chevPass:"",chevDev:"",chevAct:"",chevLog:"",
      passSummary:"…",devSummary:"…",logSummary:"…",devices:[],hasDevNote:false,devNote:"",...latestBits(H,c,toast),
      devLatest:"",passText:"",showLabel:"إظهار",flipShow:noop,hasEntry:false,noEntry:false,copyPass:noop,hasPassMeta:false,passMeta:"",passStale:false,staleText:"",
      log:[],hasLogNote:false,logNote:"",canDelete:false,nums:[],hasNums:false,hasStar:false,fav:false,favS:"false",favAria:"",star:noop,avBg:"#DCE0E7",toastOn:!!st.x_toast,toast:st.x_toast||"",...deleteBits(c,H,null,toast)};
    if(!H.isAdmin())return {...empty,name:"للمدير بس"};
    if(!user){
      if((r&&!r.ok)||(list&&!list.ok&&r&&r.ok))return {...empty,name:r&&!r.ok?"مقدرناش نقرا البيانات":"الحساب ده مش موجود"};
      return empty;
    }
    const mine=id===me,isAdminAcct=!!(acct&&acct.is_admin)||mine,nm=nameOf(user);
    const m=r&&r.ok?usageModel(r,30,me):null,s=m&&m.per.get(id);
    const {bars,total}=m?m.barsOf(s?s.daily:new Map()):{bars:[],total:0};
    // عدد الحصص والطلاب: بيتجاب مرة لكل فتحة للصفحة (والفتحة دي بتتسجل في سجل المراجعة)
    const pv=c.__pv&&c.__pv.id===id?c.__pv:null;
    const loadPreview=()=>{c.__pv={id,state:"loading"};set({__pvAt:Date.now()});
      H.adminPreview(id).then(data=>{if(c.__pv&&c.__pv.id===id){c.__pv={id,state:"ok",data};set({__pvAt:Date.now()})}})
        .catch(e=>{if(c.__pv&&c.__pv.id===id){c.__pv={id,state:"error",msg:errText(e)};set({__pvAt:Date.now()})}})};
    if(!pv&&c.__pvAuto!==id&&typeof H.adminPreview==="function"){c.__pvAuto=id;queueMicrotask(loadPreview)}
    // «ادخل حسابه»: زرار واحد بيفتح موقعه كله في نفس الصفحة، للقراية بس
    const canPreview=!(acct&&acct.is_admin)||id===me;
    const canEnter=canPreview&&!mine;
    const enter=act(()=>{
      if(mine){toast("ده حسابك إنت");return}
      if(!canPreview){toast(ERR.other_admin_protected);return}
      if(c.__pvBusy)return;c.__pvBusy=true;set({enterBusy:true});
      Promise.resolve().then(()=>H.previewStart(id)).catch(e=>{toast(errText(e));c.__pvBusy=false;set({enterBusy:false})})});
    // الأقسام: قسم واحد مفتوح على الموبايل، وعلى الكمبيوتر كلها ظاهرة
    const TAB2SEC={pass:"pass",devices:"dev",log:"log",preview:""};
    const sec=st.sec!==undefined?st.sec:(TAB2SEC[p.tab]||"");
    const flip=k=>act(()=>set({sec:sec===k?"":k}));
    const chev=on=>on?"transform: rotate(-90deg)":"transform: rotate(90deg)";
    const lessonsN=pv&&pv.state==="ok"?Number(pv.data.lessons_count||0):null;
    const studentsCount=pv&&pv.state==="ok"?Number(pv.data.students_count||0):null;
    const countsLine=lessonsN==null?(pv&&pv.state==="error"?"":"بنحسب الحصص والطلاب…"):countAr(lessonsN,"حصة","حصتين","حصص")+" · "+countAr(studentsCount,"طالب","طالبين","طلاب");
    // الأجهزة
    const rows=r&&r.ok?deviceRows(H,r.users):null;
    const mineRows=rows?rows.filter(x=>x.person.id===id):[];
    const devices=mineRows.length?["android","web","ios"].map(k=>mineRows.find(y=>y.platform===k)).filter(Boolean).map(x=>{
      const v=deviceView(x,false,me);return Object.assign(v,{line:(x.platform==="web"?"":iso(v.v)+" · ")+v.b})}):[];
    const outdated=mineRows.filter(x=>x.status==="outdated");
    const devSummary=!rows?"بنحمّل…":!mineRows.length?"مفيش أجهزة في آخر 90 يوم":outdated.length?"محتاج تحديث على "+outdated.map(x=>SHORT[x.platform]||x.platform).join(" و"):mineRows.map(x=>SHORT[x.platform]||x.platform).join(" و")+" · كله تمام";
    // كلمة المرور المحفوظة
    const saved=H.adminSaved(),entry=saved&&saved.ok?saved.data.find(x=>x.user_id===id):null;
    const changes=H.adminPasswordChanges(),changedAt=changes&&changes.ok?msOf((changes.data.find(x=>x.user_id===id)||{}).changed_at):0;
    const stale=!!entry&&changedAt&&changedAt>msOf(entry.updated_at);
    const passText=!saved?"…":saved.ok===false?"مقدرناش نقرا المحفوظة":!entry?"مفيش كلمة محفوظة":st.show?entry.password:"••••••••••";
    const passSummary=!saved?"بنحمّل…":!entry?"مفيش كلمة محفوظة":stale?"فيه كلمة محفوظة بس غالبًا قديمة":"فيه كلمة محفوظة";
    // مرات دخولك لحسابه (فتحة صفحة الحساب نفسها مش بتتحسب)
    const hist=H.adminHistory();
    const email=String(user.email||"").toLowerCase();
    const log=hist&&hist.ok?hist.data.filter(x=>String(x.target_email||"").toLowerCase()===email&&x.reason==="دخول المدير لحساب العضو للقراية بس")
      .map(x=>({a:whenAr(msOf(x.created_at)),who:"إنت",b:"دخلت حسابه للقراية بس"})):[];
    const logSummary=!hist?"بنحمّل…":!hist.ok?"مقدرناش نقرا السجل":log.length?(log.length===1?"مرة واحدة · ":log.length===2?"مرتين · ":log.length+" مرات · ")+"آخر مرة "+log[0].a:"كل مرة تدخل حسابه بتتسجل هنا";
    const v2=mine&&H.isAdmin();
    const flipV2=act(()=>{
      if(!mine){toast("الشكل الجديد لسه لحسابك إنت بس. تشغيله لحد تاني محتاج موافقتك الأول.");return}
      if(st.v2adOff){H.oldUI()}else{set({v2adOff:true});toast("دوس تاني عشان ترجع للشكل القديم على الجهاز ده");clearTimeout(c.__adT);c.__adT=setTimeout(()=>set({v2adOff:false}),4000)}});
    const avatar=acct&&typeof acct.avatar_url==="string"&&acct.avatar_url.startsWith("https://")?acct.avatar_url:"";
    const canPass=!isAdminAcct||mine;
    const goPass=tabKey=>act(()=>{if(!canPass){toast(ERR.cannot_change_admin);return}H.go("admin-password",{id,tab:tabKey})});
    const seenAgo=s&&s.seen?Date.now()-s.seen:Infinity;
    const lastWarn=!mine&&seenAgo>7*86400000;
    const actSummary=s?(s.visits?visitsAr(s.visits)+" · "+durAr(s.secs):"مفيش زيارات")+" في آخر 30 يوم":"…";
    const hrs=s?Math.floor(s.secs/3600):0;
    const nums=s?[["زيارات 30 يوم",s.visits,""],["في 30 يوم",hrs||Math.floor(s.secs/60),hrs?"ساعة":"دقيقة"],
      ...(lessonsN==null?[]:[["الحصص",lessonsN,""],["الطلاب",studentsCount,""]])].map(([l,n,unit])=>({l,n:String(n),unit})):[];
    return {...empty,...deleteBits(c,H,!mine&&!isAdminAcct?{id,email:user.email}:null,toast,()=>H.back()),
      initial:initial(nm),hasPhoto:!!avatar,photo:avatar,roleLine:(mine?"إنت":isAdminAcct?"مدير":"عضو")+(s?" · "+(s.seen?"آخر استخدام "+agoAr(s.seen):"لسه ما فتحش الموقع"):""),name:nm,email:user.email||"",role:mine?"إنت · مدير":isAdminAcct?"مدير":"عضو",
      last:s?agoAr(s.seen):"…",lastLine:s?(s.seen?"آخر استخدام "+agoAr(s.seen):"لسه ما فتحش الموقع"):"…",
      lastSt:lastWarn?"background: var(--learn-bg); color: var(--learn)":"background: var(--paper); color: var(--muted); border: 1px solid var(--line)",
      created:user.created_at?"اتعمل "+dateAr(user.created_at):"",countsLine,hasCounts:!!countsLine,
      canEnter,enter,enterLabel:st.enterBusy?"بنفتح حسابه…":"ادخل حسابه",enterBusy:String(!!st.enterBusy),
      enterNote:mine?"ده حسابك إنت":!canPreview?ERR.other_admin_protected:"الدخول للقراية بس",
      isMine:mine,v2On:String(v2&&!st.v2adOff),v2Label:"الشكل الجديد على الجهاز ده",
      trackSt:v2&&!st.v2adOff?"background: var(--ink); justify-content: flex-end":"background: var(--line); justify-content: flex-start",flipV2,
      newPass:goPass("pw"),resetLink:goPass("link"),canPass,
      visits:s?String(s.visits):"…",activeTime:s?durAr(s.secs):"…",
      bars,barsTotal:total+" زيارة",actSummary,
      secPass:sec==="pass",secDev:sec==="dev",secAct:sec==="act",secLog:sec==="log",
      secPassS:String(sec==="pass"),secDevS:String(sec==="dev"),secActS:String(sec==="act"),secLogS:String(sec==="log"),
      flipPass:flip("pass"),flipDev:flip("dev"),flipAct:flip("act"),flipLog:flip("log"),
      chevPass:chev(sec==="pass"),chevDev:chev(sec==="dev"),chevAct:chev(sec==="act"),chevLog:chev(sec==="log"),
      passSummary,devSummary,logSummary,
      devices,hasDevNote:!rows||!devices.length,devNote:!rows?"بنحمّل الأجهزة…":"مفيش أجهزة اتسجلت في آخر 90 يوم.",
      devLatest:"أحدث إصدار Android: "+(H.latestApk()?iso(H.latestApk()):"لسه ما اتأكدناش"),
      passText,showLabel:st.show?"إخفاء":"إظهار",flipShow:act(()=>{if(entry)set({show:!st.show})}),hasEntry:!!entry,noEntry:!!saved&&!entry,
      copyPass:act(()=>{if(!entry){toast("مفيش كلمة محفوظة تتنسخ");return}H.copyText(entry.password).then(ok=>toast(ok?"✓ اتنسخت كلمة المرور":"مقدرناش ننسخ، انسخها بإيدك"))}),
      hasPassMeta:!!entry,passMeta:entry?"اتحفظت "+dateAr(entry.updated_at)+(entry.note?" · ملاحظة: "+entry.note:""):"",
      passStale:stale,staleText:"صاحب الحساب غيّر كلمته بعد ما اتحفظت، فالمحفوظة دي غالبًا قديمة.",
      log:log.slice(0,desk?8:20),hasLogNote:!hist||!log.length,logNote:!hist?"بنحمّل السجل…":hist.ok?"لسه ما دخلتش حسابه.":"مقدرناش نقرا السجل.",
      canDelete:!mine&&!isAdminAcct,nums,hasNums:nums.length>0,
      hasStar:typeof H.adminBoardSet==="function",...starBits(H,toast,id,nm),avBg:tint(id,mine)};
  }
  A["admin-member"]=(c,d,H)=>H.ready()?memberModel(c,H,false):null;
  A["desk-admin-member"]=(c,d,H)=>H.ready()?memberModel(c,H,true):null;

  // ===== كلمة مرور جديدة أو رابط استعادة =====
  function passwordModel(c,H){
    const st=c.state||{},set=o=>c.setState(o),toast=toaster(c);
    const p=H.params()||{},id=p.id;
    const tab=st.pt||p.tab||"pw";
    const r=H.adminUsage(),list=H.adminList();
    const user=(r&&r.ok?r.users.find(u=>u.id===id):null)||(list&&list.ok?list.data.find(u=>u.id===id):null);
    const nm=user?nameOf(user):"…";
    const close=act(()=>{c.__done=null;set({donePw:"",pw:""});H.back()});
    const save=act(()=>{
      if(st.busy||!user)return;
      const pw=String(st.pw||"");
      if(!pass(pw)){set({err:ERR.weak_password});return}
      set({busy:true,err:""});
      H.adminAccounts({action:"set_password",user_id:id,password:pw}).then(()=>{
        c.__done=pw;set({busy:false,pw:"",done:true,saveWith:true,savedAlready:false});H.adminForget("pwchanges");
      }).catch(e=>set({busy:false,err:errText(e)}));
    });
    const finish=act(()=>{
      const pw=c.__done;
      const leave=()=>{c.__done=null;set({done:false});H.back()};
      if(pw&&st.saveWith!==false&&!st.savedAlready){
        H.adminSavePassword(id,pw,"").then(()=>{toast("✓ اتحفظت مع الحساب");leave()}).catch(()=>{toast("اتغيّرت، بس مقدرناش نحفظها مع الحساب");leave()});
      }else leave();
    });
    // الرابط بيتعمل لما تفتح التبويب، ومش بيتحفظ في أي مكان
    const makeLink=()=>{if(c.__linkBusy||!user)return;c.__linkBusy=true;set({linkErr:""});
      H.adminAccounts({action:"reset_link",user_id:id}).then(d=>{c.__linkBusy=false;c.__link={id,link:String(d.link||""),exp:Number(d.expires_in)||0,at:Date.now()};set({linkAt:Date.now()})})
        .catch(e=>{c.__linkBusy=false;set({linkErr:errText(e)})})};
    const pick=k=>{set({pt:k,err:""});if(k==="link"&&!(c.__link&&c.__link.id===id))makeLink()};
    if(tab==="link"&&user&&!(c.__link&&c.__link.id===id)&&!c.__linkBusy&&!st.linkErr)queueMicrotask(makeLink);
    const L=c.__link&&c.__link.id===id?c.__link:null;
    const exp=L&&L.exp?L.at+L.exp*1000:0;
    const done=!!st.done&&!!c.__done;
    return {title:"دخول "+nm,email:user?user.email||"":"",close,
      tabs:[["pw","كلمة مرور جديدة"],["link","رابط استعادة"]].map(([k,l])=>({l,sel:String(tab===k),st:SEG(tab===k),pick:act(()=>pick(k))})),
      pwForm:tab==="pw"&&!done,pwDone:tab==="pw"&&done,linkView:tab==="link",
      hasErr:!!st.err,err:st.err||"",pw:st.pw||"",pwSet:e=>set({pw:e.target.value,err:""}),pwKey:e=>{if(e&&e.key==="Enter"){prevent(e);save(e)}},
      pwType:st.pwShow?"text":"password",pwShow:act(()=>set({pwShow:!st.pwShow})),pwShowLabel:st.pwShow?"إخفاء":"إظهار",
      save,busy:String(!!st.busy),saveLabel:st.busy?"بنحفظ…":"حفظ كلمة المرور الجديدة",
      donePw:done?c.__done:"",copyPw:act(()=>{if(c.__done)H.copyText(c.__done).then(ok=>toast(ok?"✓ اتنسخت":"مقدرناش ننسخ"))}),
      saveWith:st.saveWith!==false,flipSave:()=>set({saveWith:st.saveWith===false}),savedAlready:String(!!st.savedAlready),
      saveWithLabel:"احفظها مع الحساب",saveWithHint:"مشفّرة، وتلاقيها في «كلمة المرور المحفوظة»",finish,
      hasLinkErr:!!st.linkErr,linkErr:st.linkErr||"",
      linkHelp:"صاحب الحساب هو اللي بيختار كلمته بنفسه. الرابط بيشتغل مرة واحدة"+(L&&L.exp?" ولمدة "+(L.exp>=86400?(Math.round(L.exp/86400)===1?"يوم واحد":Math.round(L.exp/86400)+(Math.round(L.exp/86400)<=10?" أيام":" يوم")):Math.max(1,Math.round(L.exp/3600))+" ساعة"):"")+".",
      link:L?L.link:"بنجهّز الرابط…",copyLink:act(()=>{if(L)H.copyText(L.link).then(ok=>toast(ok?"✓ اتنسخ الرابط، ابعته له بنفسك":"مقدرناش ننسخ"))}),
      copyLinkLabel:"نسخ الرابط",expires:exp?"بينتهي "+whenAr(exp):"",linkState:"",linkClose:"تمام، اقفل",
      toastOn:!!st.x_toast,toast:st.x_toast||""};
  }
  A["admin-password"]=(c,d,H)=>H.ready()?passwordModel(c,H):null;
  A["desk-admin-password"]=A["admin-password"];

  // ===== المستخدمون والحسابات وآخر الزيارات والمعاينات (اللي كانت بتفتح الصفحة القديمة) =====
  const CLIENT={android:"تطبيق Android",ios:"تطبيق iOS",web:"الموقع"};
  const TAB_ST=(on,desk)=>desk?(on?"color: var(--brand); box-shadow: inset 0 -2px 0 var(--ink)":"color: var(--muted)")
    :(on?"background: var(--ink); color: var(--on-ink); border: 1px solid var(--ink)":"background: var(--card); color: var(--text); border: 1px solid var(--line)");
  function activityModel(c,H,desk){
    const st=c.state||{},set=o=>c.setState(o),p=H.params()||{};
    const tab=st.at||p.tab||"users";
    const q=String(st.aq||"").trim().toLowerCase();
    const r=H.adminUsage(),list=H.adminList(),hist=H.adminHistory(),saved=H.adminSaved();
    const me=H.user()&&H.user().id;
    const users=r&&r.ok?r.users:[];
    const accounts=list&&list.ok?list.data:[];
    const byId=new Map(users.map(u=>[u.id,u])),byEmail=new Map(users.map(u=>[String(u.email||"").toLowerCase(),u]));
    const nameOf=u=>String(u&&u.name||"").trim()||String(u&&u.email||"").split("@")[0]||"حساب";
    const match=u=>!q||nameOf(u).toLowerCase().includes(q)||String(u&&u.email||"").toLowerCase().includes(q);
    const open=id=>act(()=>{if(id)H.go("admin-member",{id})});
    let rows=[],note="",col3="";
    if(tab==="users"){
      col3="آخر استخدام وزيارات 30 يوم";
      const st30=new Map(users.map(u=>[u.id,{seen:0,visits:0,secs:0}]));const from=Date.now()-30*86400000;
      if(r&&r.ok)for(const x of r.sessions){const a=st30.get(x.user_id);if(!a)continue;const seen=msOf(x.last_seen_at),start=msOf(x.started_at);
        if(seen>a.seen)a.seen=seen;if(start>=from){a.visits++;a.secs+=Math.max(0,Number(x.active_seconds)||0)}}
      rows=users.filter(match).map(u=>({u,a:st30.get(u.id)})).sort((x,y)=>(y.u.id===me)-(x.u.id===me)||y.a.seen-x.a.seen).map(({u,a})=>{
        const who=nameOf(u)+(u.id===me?" (إنت)":""),vz=a.visits?visitsAr(a.visits):"مفيش زيارات",info=agoAr(a.seen)+" · "+vz+" · "+durAr(a.secs);
        return {a:who,b:info,t:agoAr(a.seen),who,c:vz+" · "+durAr(a.secs),uid:u.id,open:open(u.id)}});
      note=!r?"بنحمّل…":!r.ok?"مقدرناش نقرا البيانات، اتأكد من النت.":!rows.length?"مفيش حساب بالاسم ده.":"";
    }else if(tab==="accounts"){
      col3="الصلاحية والكلمة المحفوظة";
      const savedIds=new Set(saved&&saved.ok?saved.data.map(x=>x.user_id):[]);
      rows=accounts.filter(match).map(u=>{const role=u.id===me?"إنت · مدير":u.is_owner?"المالك":u.is_admin?"مدير":"عضو";
        const extra=savedIds.has(u.id)?"فيه كلمة محفوظة":"مفيش كلمة محفوظة";
        return {a:nameOf(u),b:iso(u.email||"")+" · "+role+" · "+extra,t:u.created_at?dateAr(u.created_at):"—",who:nameOf(u),c:role+" · "+extra,uid:u.id,open:open(u.id)}});
      note=!list?"بنحمّل…":!list.ok?"مقدرناش نقرا الحسابات.":!rows.length?"مفيش حساب بالاسم ده.":"";
    }else if(tab==="visits"){
      col3="الجهاز ومدة النشاط";
      const sess=r&&r.ok?r.sessions.slice().sort((x,y)=>msOf(y.last_seen_at||y.started_at)-msOf(x.last_seen_at||x.started_at)):[];
      for(const x of sess){const u=byId.get(x.user_id);if(!u||!match(u))continue;
        const dev=(CLIENT[x.client_type]||"الموقع")+(x.app_version?" "+iso(x.app_version):"");
        const t=whenAr(msOf(x.last_seen_at||x.started_at));
        rows.push({a:nameOf(u),b:t+" · "+dev+" · "+durAr(x.active_seconds),t,who:nameOf(u),c:dev+" · "+durAr(x.active_seconds),uid:u.id,open:open(u.id)});
        if(rows.length>=80)break}
      note=!r?"بنحمّل…":!r.ok?"مقدرناش نقرا الزيارات.":!rows.length?"مفيش زيارات مطابقة.":"";
    }else{
      col3="السبب";
      rows=(hist&&hist.ok?hist.data:[]).filter(x=>{const u=byEmail.get(String(x.target_email||"").toLowerCase());return !q||String(x.target_email||"").toLowerCase().includes(q)||String(x.target_name||"").toLowerCase().includes(q)||(u&&match(u))})
        .slice(0,100).map(x=>{const u=byEmail.get(String(x.target_email||"").toLowerCase());const who=String(x.target_name||"").trim()||(u?nameOf(u):String(x.target_email||""));
          const t=whenAr(msOf(x.created_at));return {a:who,b:t+" · "+(x.reason||LOG_REASON),t,who,c:x.reason||LOG_REASON,uid:u&&u.id,open:open(u&&u.id)}});
      note=!hist?"بنحمّل…":!hist.ok?"مقدرناش نقرا سجل المعاينات.":!rows.length?"مفيش معاينات متسجلة.":"";
    }
    const TABS=[["users","المستخدمون"],["accounts","الحسابات"],["visits","آخر الزيارات"],["previews","المعاينات"]];
    const pics=new Map(accounts.map(u=>[u.id,u.avatar_url]));
    rows=rows.map(x=>{const av=pics.get(x.uid);
      return {...x,i:initial(x.who),bg:tint(x.uid,x.uid===me),hasAv:typeof av==="string"&&av.startsWith("https://"),av:typeof av==="string"?av:""}});
    return {back:act(()=>H.back()),sub:"كل الحسابات · للمدير بس",
      tabs:TABS.map(([k,l])=>({l,sel:String(tab===k),st:TAB_ST(tab===k,desk),pick:act(()=>set({at:k}))})),
      q:st.aq||"",qSet:e=>set({aq:String(e&&e.target?e.target.value:"").slice(0,120)}),
      rows,hasNote:!!note,note,col3,toastOn:false,toast:""};
  }
  A["admin-activity"]=(c,d,H)=>H.ready()&&H.isAdmin()?activityModel(c,H,false):null;
  A["desk-admin-activity"]=(c,d,H)=>H.ready()&&H.isAdmin()?activityModel(c,H,true):null;
})();
