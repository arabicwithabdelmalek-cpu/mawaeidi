// نافذة الحصة (موبايل: status، كمبيوتر: desk-status): «الحصة دي اتاخدت؟»
// إجابة واحدة للمجموعة والفردي، بتتحفظ مع أول لمسة، والحضور والباقة وحساب الشهر بيتظبطوا منها.
(function(){
  const A=window.V2A,U=window.V2U;if(!A||!U)return;
  const money=()=>{try{return window.parent.MawaeidiMoney||null}catch{return null}};
  const {toMin,h12,fmtDay,lessonTitle,timeOpener,timeLabel,detailsText,dayWords,sizeWord}=U;
  const WHY={me:"أنا لغيتها",students:"الطلاب لغوا",absent:"غاب",excused:"غاب بعذر",old:"اتلغت"};
  const WHY_SOON={excused:"الطالب اعتذر"},WHY_LEARN={absent:"فاتتني",old:"الدرس اتلغى"},WHY_LEARN_SOON={absent:"مش هحضره",old:"الدرس هيتلغى"};
  const FAIL="ما اتحفظش. راجع الاتصال وجرّب تاني.";
  const SCREENS=["status","desk-status"];
  const radio=(on,pick,rest)=>({...rest,on:String(!!on),pick});
  // الأرقام بعلامة زائد بتتقلب في السطر العربي: كل رقم بيتعزل لوحده
  const plus=text=>"\u2066+"+text+"\u2069";

  function missing(close){
    window.v2Close=null;
    return {title:"الحصة مش موجودة",sub:"يمكن اتمسحت أو اتغيّر ميعادها.",face:{},cancel:close,footBack:close,footClass:"st-foot one",showFoot:true};
  }

  function statusModel(c,H){
    const p=H.params()||{},o=H.findOccurrence(p),st=c.state||{},set=x=>c.setState(x),X=U.answerRules();
    if(!o||!X)return missing(()=>H.back());
    const L=o.lesson,teach=L.type==="teach",group=X.isGroup(L),saved=X.read(o),name=lessonTitle(L),title=teach||/^(?:درس|حصة)/.test(name)?name:"درس "+name;
    const over=H.ended(o),soon=!over&&!(H.started&&H.started(o));
    const roll=group&&H.rollOf?H.rollOf(o):{state:"off",students:[]};
    // الحصة زي ما كانت لما النافذة اتفتحت، عشان «تراجع» اللي في الرسالة يرجّعها
    const was=c.__was||(c.__was={a:saved,date:o.date,time:o.time,to:U.movedTo(o),note:o.record?.note||"",students:null});
    if(!was.students&&roll.state==="ok"&&X.same(was.a,saved))was.students=roll.students;
    // ميعاد بديل اتنقل تاني من هنا: سجله بيفضل «لسه» بس في يوم جديد
    const shifted=o.kind==="replacement"&&(o.date!==was.date||o.time!==was.time);
    const base=shifted&&!saved.held?{held:"no",free:false,why:"me",mode:"move"}:saved;
    // حصة لسه ما جاتش ومحدش سجلها: السؤال عن الإلغاء بس
    const early=soon&&base.held!=="yes";
    const target=base.mode==="move"?shifted?{date:o.date,time:o.time}:U.movedTo(o):null;
    const draft=st.v2a!==undefined?st.v2a:p.initialAction==="miss"&&!early&&base.held!=="no"?{held:"no",free:false,why:"",mode:""}:null;
    const a=draft||base,done=!draft&&!!base.held;
    const viewing=!!H.viewing?.();

    // ===== الإجابة =====
    const home=shifted?{date:was.date,time:was.time}:{};
    const say=(next,more={})=>{
      set({v2a:null,v2err:"",v2del:false});
      return H.answer(o,next,{...(next.mode==="move"?{}:home),...(group&&next.held==="yes"&&roll.state==="ok"?{students}:{}),...more});
    };
    const answerOf=(held,why="",mode="",free=false)=>({held,free,why,mode});
    const sayYes=()=>{if(base.held==="yes")set({v2a:null});else say(answerOf("yes"))};
    const sayNo=()=>{if(a.held!=="no")set({v2a:base.held==="no"?null:answerOf("no"),v2err:""})};
    const back=why=>base.held==="no"&&base.why===why;
    const pickWhy=why=>()=>{
      if(a.held==="no"&&a.why===why)return;
      if(back(why)){set({v2a:null});return}
      const mode=X.preset(L,why);
      if(mode)say(answerOf("no",why,mode));else set({v2a:answerOf("no",why)});
    };
    const pickMode=mode=>()=>{
      if(a.mode===mode)return;
      if(back(a.why)&&base.mode===mode)set({v2a:null});
      else if(mode==="move")set({v2a:answerOf("no",a.why,"move")});
      else say(answerOf("no",a.why,mode));
    };
    const pickDay=(date,time)=>()=>{if(!(target&&target.date===date&&target.time===time))say(answerOf("no","me","move"),{date,time})};
    const setFree=()=>say(answerOf("yes","","",!base.free));
    // «أيوه» من غير ما حد يتعلّم عليه = كلهم حضروا
    const students=base.held==="yes"?X.assume(roll.students,"completed"):roll.students;
    const marks=(id,status)=>()=>say(base,{students:students.map(s=>s.id===id?{...s,status}:s)});
    const restore=(now,to)=>{
      if(c.__payId)H.paySet?.(c.__payId,null);
      const spot=to.a.mode==="move"?to.to:to.moved?{date:to.date,time:to.time}:null;
      return H.answer(now,to.a.held?to.a:null,{...(to.students?{students:to.students}:{}),...(spot?{date:spot.date,time:spot.time}:{})});
    };
    const undo=()=>{set({v2a:null,v2pay:null,v2err:"",v2del:false});return shifted?H.answer(o,answerOf("no","me","move"),{date:was.date,time:was.time}):restore(o,{a:X.NONE})};

    // ===== مين غاب؟ =====
    const studentFor=U.studentResolver(H.students?.()||[]),askWho=a.held==="yes"&&group&&roll.state==="ok";
    const people=askWho?students.map(s=>{
      const file=studentFor(s,L),off=s.status==="absent"||s.status==="excused";
      return {n:s.name,face:U.face(s.name,file?.id||s.student_id||s.id,file?.photo_url),off:String(off),t:s.status==="excused"?"غاب بعذر":off?"غاب":"حاضر",tap:marks(s.id,off?"present":"absent")};
    }):[];
    const away=askWho?students.filter(s=>s.status==="absent"||s.status==="excused"):[];
    const whoAsked=a.held==="yes"&&group;

    // ===== ليه؟ =====
    const whys=X.reasons(L,soon).slice();
    if(base.held==="no"&&base.why&&!whys.includes(base.why))whys.push(base.why);
    const words=teach?(soon?{...WHY,...WHY_SOON}:WHY):(soon?WHY_LEARN_SOON:WHY_LEARN);
    const follow=a.held==="no"?X.follow(L,a.why):"",monthly=L.billing?.mode==="monthly",pack=L.billing?.mode==="package";
    const two=follow==="make"?[["skip",pack?"الباقة تتمد":"مش هتتعوّض",pack?"حصة زيادة في الآخر":monthly?"حساب الشهر ثابت":""],["move","أديها في يوم تاني","تختار اليوم"]]
      :follow==="count"?[["count","أيوه","تتخصم حصة"],["skip","لأ","الباقة تتمد حصة"]]:[];
    const askDay=follow==="make"&&a.mode==="move";
    if(askDay&&!c.__days)c.__days=(H.freeDays?.({...o,date:was.date,time:was.time})||[]).map(date=>({date,time:was.time}));
    const isTarget=d=>!!target&&d.date===target.date&&d.time===target.time;
    const days=!askDay?[]:(target&&!c.__days.some(isTarget)?c.__days.slice(0,3).concat({date:target.date,time:target.time}):c.__days).slice()
      .sort((x,y)=>(x.date+x.time).localeCompare(y.date+y.time))
      .map(d=>radio(isTarget(d),pickDay(d.date,d.time),{w:fmtDay(d.date,{weekday:"long"}),n:Number(d.date.slice(8))+" "+fmtDay(d.date,{month:"long"})+(d.time!==was.time?" · "+h12(toMin(d.time)):"")}));

    // ===== أثر الإجابة =====
    const spot=done&&H.lessonSpot?H.lessonSpot(o):{pack:null,month:null,money:null},M=money();
    const ymName=fmtDay(o.date.slice(0,7)+"-01",{month:"long"}),amount=(n,code)=>M.formatAmount(n)+" "+M.currencyName(code);
    const here=students.filter(s=>s.status==="present").length+" من "+students.length,asked=group&&base.held==="yes"&&roll.state==="ok";
    const attended=!done?"":target?"اتنقلت":base.held==="yes"?asked?here:group?"اتدرست":"حضر":soon&&base.why==="excused"?"اعتذر":X.word(o);
    const cells=[];
    if(done&&teach){
      const k=spot.pack,m=spot.money;
      if(k&&U.packText(k))cells.push({v:U.packText(k),l:k.where==="old"?"باقة قديمة":k.where==="after"?"باقة جديدة":"الباقة"});
      if(spot.month)cells.push({v:"فاضل "+spot.month.left+" من "+spot.month.total,l:"حصص "+ymName});
      if(M&&m?.price)cells.push(spot.month?{v:amount(m.price,m.currency),l:"حساب "+ymName+" ثابت"}:
        {v:m.value?plus(M.formatAmount(m.value))+" "+M.currencyName(m.currency):"0 "+M.currencyName(m.currency),l:"حساب "+ymName});
      if(cells.length)cells.unshift({v:attended,l:"الحضور"});
    }
    const line=!done?"":(()=>{
      const k=spot.pack;
      if(target)return (k||spot.money?"هتتحسب لما تديها يوم ":"بقت يوم ")+dayWords(target.date)+" "+h12(toMin(target.time));
      if(!teach)return "اتسجّل "+(base.held==="yes"?"إنك حضرته":base.why==="absent"?soon?"إنك مش هتحضره":"إنه فاتك":soon?"إنه هيتلغى":"إنه اتلغى");
      if(!cells.length)return "اتسجّلت: "+(base.free?"مجانية":asked?"حضر "+here:attended);
      if(!k)return spot.money?.price?"المبلغ زي ما هو كل شهر":"";
      if(k.where==="in")return k.number===k.size?"دي آخر حصة في الباقة":k.end?"آخر حصة في الباقة "+dayWords(k.end):"";
      if(k.where==="skipped")return k.end?"آخر حصة في الباقة بقت "+dayWords(k.end):"ما اتخصمتش من الباقة";
      if(k.where==="after")return k.next?"الباقة الجديدة هتبدأ "+dayWords(k.next):"";
      if(k.where==="old")return k.end?"الباقة دي خلصت "+dayWords(k.end):"";
      return "الحصة دي قبل أول يوم في الباقة";
    })();

    // ===== دفع كام؟ =====
    const pay=payModel();
    function payModel(){
      const off={askPay:false,needPrice:false,pays:[],payPart:false,payLater:false,laters:[],payErr:false,payRest:"",partText:"",setPart:()=>{},savePart:()=>{},setPrice:()=>{},savePrice:()=>{},flush:()=>{}};
      const m=spot.money,k=spot.pack,w=st.v2pay||{};
      if(!M||!m||!k||viewing||k.where!=="in"||!X.counts(base)||m.period.kind!=="package"||!m.period.current)return off;
      // بيتسأل مرة واحدة: مع أول حصة في الباقة
      if(m.period.sessions.slice(0,m.index).some(s=>H.rawStatus(s)!=="default"))return off;
      if(!m.price&&!k.renewed)return off;
      const rows=H.money().rows,row=c.__payId&&rows.find(r=>r.id===c.__payId)||null;
      if(m.price&&!(m.period.left>0)&&!row&&!w.kind)return off;
      const side=(k.renewed?"باقة جديدة · ":"باقة ")+sizeWord(k.size);
      const fail=ok=>{if(!ok)set({v2pay:{...(c.state.v2pay||{}),err:FAIL}})};
      if(!m.price){
        const last=rows.filter(r=>r.lesson_id===L.id).pop()||rows[rows.length-1],cur=last?.currency||"EGP";
        return {...off,askPay:true,needPrice:true,payTitle:"الباقة الجديدة بكام؟",paySide:side,priceText:w.price||"",priceCur:M.currencyName(cur),payErr:!!w.err,payErrText:w.err||"",
          setPrice:e=>set({v2pay:{...w,price:e.target.value,err:""}}),priceOff:String(!w.price),
          savePrice:()=>{const n=M.parseAmount(w.price);if(!n){set({v2pay:{...w,err:"اكتب السعر أرقام، زي 1200."}});return}
            H.moneyPrice(L,{kind:"package",start:m.period.start,amount:n,currency:cur}).then(fail)}};
      }
      if(!row)c.__want=m.period.left;
      const want=c.__want,when=m.period.when==="end"?"end":"late",kind=w.kind||(m.period.when?"later":""),typed=M.parseAmount(w.text),part=kind==="part"&&typed?typed:0;
      const put=n=>{if(!n&&!c.__payId)return;if(!c.__payId)c.__payId=H.newId();
        H.paySet(c.__payId,n?{lesson_id:L.id,kind:"payment",title:name.slice(0,300),on_date:H.today(),amount:n,currency:m.currency}:null).then(fail)};
      const savePart=()=>{const now=c.state.v2pay||{},n=M.parseAmount(now.text);if(now.kind!=="part"||!String(now.text||"").trim())return;
        if(!n){set({v2pay:{...now,err:"اكتب المبلغ أرقام، زي 600."}});return}put(n)};
      const choose=k2=>()=>{if(kind===k2)return;set({v2pay:{...w,kind:k2,err:""}});put(k2==="full"?want:0);if(k2==="part")setTimeout(()=>document.querySelector(".st-amount input")?.focus(),60)};
      const rest=M.round(want-part);
      return {...off,askPay:true,payTitle:"دفع كام؟",paySide:m.period.paid>0&&!row?"دفع "+M.formatAmount(m.period.paid)+" من "+M.formatAmount(m.period.due):side,
        pays:[["full",amount(want,m.currency)],["part","مبلغ تاني"],["later","لسه"]].map(([v,l])=>radio(kind===v,choose(v),{l})),
        payPart:kind==="part",partText:w.text||"",partCur:M.currencyName(m.currency),setPart:e=>set({v2pay:{...w,kind:"part",text:e.target.value,err:""}}),savePart,
        payRest:!part?"":rest>0?"الباقي "+amount(rest,m.currency)+" هيفضل في «لسه ما اتدفعتش»":rest<0?"الزيادة "+amount(-rest,m.currency)+" هتتحسب من الباقة اللي بعدها":"",
        payLater:kind==="later",laters:[["late","متأخر"],["end","بيدفع في آخر الباقة"]].map(([v,l])=>radio(when===v,()=>{if(when!==v)H.moneyWhen(L,{kind:"package",start:m.period.start,when:v}).then(fail)},{l})),
        payErr:!!w.err,payErrText:w.err||"",flush:savePart};
    }

    // ===== الملاحظة =====
    const isMove=st.v2s==="move"||st.v2s===undefined&&p.initialAction==="move";
    const note=st.v2note!=null?st.v2note:o.record?.note||"",noteOn=isMove||!!st.v2noteOn||!!note||!!was.note;
    const saveNote=()=>{
      clearTimeout(c.__noteT);const text=c.__note;c.__note=null;if(text==null)return;
      const now=H.findOccurrence(H.params()||{});
      if(now&&text.trim()!==(now.record?.note||""))H.answer(now,undefined,{note:text});
    };
    const setNote=e=>{set({v2note:e.target.value});if(isMove)return;c.__note=e.target.value;clearTimeout(c.__noteT);c.__noteT=setTimeout(saveNote,900)};
    if(!c.__noteGuard){c.__noteGuard=true;window.addEventListener("pagehide",saveNote,{once:true})}

    // ===== القفل: الإجابة محفوظة أصلًا، والرسالة بتقول أثرها ومعاها «تراجع» =====
    const close=()=>{
      pay.flush();saveNote();
      const marked=list=>JSON.stringify(X.assume(list,"completed").map(s=>s.status)),marksChanged=!!was.students&&asked&&was.a.held==="yes"&&marked(was.students)!==marked(students);
      const changed=!viewing&&(!X.same(was.a,saved)||marksChanged||saved.mode==="move"&&!!was.to&&(target?.date!==was.to.date||target?.time!==was.to.time));
      const text=changed&&saved.held||shifted&&!viewing?U.answerText(H,o,target):"",to={...was,moved:shifted};
      window.v2Close=null;H.back();
      if(text)H.flash(text,{label:"تراجع",done:"رجعت زي ما كانت",fail:"ما قدرناش نرجّعها. راجع الاتصال وجرّب تاني.",run:()=>restore(H.findOccurrence(p)||o,to)});
    };
    window.v2Close=close;

    // ===== نقل الميعاد =====
    const newDate=st.v2date||target?.date||(o.date<H.today()?H.today():H.addDays(o.date,1)),newTime=st.v2time||target?.time||o.time;
    const scope=L.singleSession||o.kind==="replacement"?"once":st.v2scope||"once",weekly=!L.singleSession&&o.kind!=="replacement";
    const problem=isMove?H.moveProblem(o,newDate,newTime,scope):null;
    // الميعاد مشغول؟ نقترح أقرب وقت فاضي في نفس اليوم (بيتحسب مرة لكل ميعاد)
    const sameSlot=newDate===o.date&&newTime===o.time,freeKey=[newDate,newTime,scope,H.nowTime?.()].join("|");
    if(problem&&!sameSlot&&c.__freeKey!==freeKey){c.__freeKey=freeKey;c.__freeAt=H.nearestFree?.(o,newDate,newTime,scope)||""}
    const freeAt=problem&&!sameSlot?c.__freeAt||"":"",what=teach&&!/^(?:درس|حصة)/.test(title)?"حصة "+title:title;
    const openMove=()=>{if(!st.v2busy)set({v2s:"move",v2err:"",v2del:false})},closeMove=()=>{if(st.v2busy)return;if(p.initialAction==="move"&&st.v2s===undefined)close();else set({v2s:"",v2err:""})};
    const move=async()=>{
      if(problem||st.v2busy)return;
      set({v2busy:true,v2err:""});
      const ok=await H.saveOccurrence(o,"rescheduled",{date:newDate,time:newTime,note,scope});
      if(ok)H.savedAndClose("اتنقلت "+what+" "+(scope==="weekly"?"كل أسبوع يوم "+H.dayName(newDate):"ليوم "+dayWords(newDate))+" الساعة "+h12(toMin(newTime)),SCREENS);
      else set({v2busy:false,v2err:FAIL});
    };
    const remove=()=>{
      if(st.v2busy)return;
      if(!st.v2del){set({v2del:true});clearTimeout(c.__delT);c.__delT=setTimeout(()=>set({v2del:false}),4000);return}
      clearTimeout(c.__delT);set({v2busy:true});
      Promise.resolve(H.trashLesson(L.id)).then(ok=>{if(ok)H.savedAndClose("راحت "+what+" لسلة المحذوفات",SCREENS);else set({v2busy:false,v2del:false,v2err:"مقدرناش نحذف الحصة، جرّب تاني"})});
    };
    const edit=()=>{if(!st.v2busy)H.go("lesson-form",{l:L.id,fromStatus:true})};

    const start=toMin(was.time),end=start+(o.duration||L.duration||60),zone=shifted?null:H.studentTime(o),details=detailsText(o),canRecap=done&&base.held==="yes"&&!!H.recaps?.eligible(o);
    return {
      title,sub:dayWords(was.date)+" · "+h12(start,Math.floor(start/720)%2!==Math.floor(end/720)%2)+"–"+h12(end)+(details?" · "+details:"")+(zone?" · "+zone.time+" في "+zone.label:""),
      face:U.faceOf(H,L),hasFace:true,cancel:close,
      hasInfo:!done&&!draft&&!isMove&&!!H.autoDone?.(o),infoText:L.attendance==="off"?"اتحسبت لوحدها لما خلصت":"اتحسبت لوحدها بعد يومين من غير تسجيل",
      hasError:!!st.v2err,errorText:st.v2err||"",
      // قبل الميعاد: التعديل والنقل الأول، وبعدهم سؤال الإلغاء. بعد الميعاد: السؤال الأول
      topTools:early&&!isMove&&!done,tools:!early&&!isMove&&!done,quick:done&&!isMove,
      edit,openMove,remove,delLabel:st.v2del?(L.singleSession?"دوس تاني للحذف":"دوس تاني، هتتحذف بكل مواعيدها"):"حذف",delClass:st.v2del?"del sure":"del",
      ask:!isMove,yesNo:!isMove&&!early,question:early?(teach?"الحصة دي مش هتحصل؟":"مش هتحضر الدرس ده؟"):teach?"الحصة دي اتاخدت؟":"حضرت الدرس ده؟",
      yes:String(a.held==="yes"),no:String(a.held==="no"),sayYes,sayNo,yesLabel:teach?"أيوه، اتدرست":"أيوه، حضرته",noLabel:teach?"لأ، ماحصلتش":"لأ، ما حضرتهوش",
      askWho:askWho&&!isMove,whoText:away.length?"غاب "+(away.length===1?"واحد":away.length===2?"اتنين":away.length):"حضروا كلهم",people,
      offs:away.map(s=>({n:s.name,a:String(s.status==="absent"),e:String(s.status==="excused"),setA:marks(s.id,"absent"),setE:marks(s.id,"excused")})),
      whoWait:whoAsked&&!isMove&&roll.state==="loading",whoFail:whoAsked&&!isMove&&roll.state==="failed",whoRetry:()=>H.rollRetry(o.date.slice(0,7)),
      askWhy:!isMove&&(early||a.held==="no"),hasWhyTitle:!early,whys:whys.map(k=>radio(a.held==="no"&&a.why===k,pickWhy(k),{l:words[k]||WHY[k]})),
      ask2:two.length>0,q2:follow==="make"?"تتعوّض إزاي؟":"تتحسب من الباقة؟",two:two.map(([k,l,d])=>radio(a.mode===k,pickMode(k),{l,d,hasD:!!d})),
      askDay,days,hasDays:days.length>0,otherDay:()=>set({v2s:"move",v2scope:"once",v2err:""}),
      done:done&&!isMove,cells,hasCells:cells.length>0,line,undo,
      ...pay,askPay:pay.askPay&&!isMove,hasPays:pay.pays.length>0,hasRest:!!pay.payRest,
      isMove,canWeekly:weekly,newDate,setDate:e=>set({v2date:e.target.value}),newTimeLabel:timeLabel(newTime),openTime:timeOpener(newTime,e=>set({v2time:e.target.value}),"الساعة الجديدة"),
      xMoveScopes:[["once","المرة دي بس"],["weekly","كل أسبوع"]].map(([k,l])=>({l,sel:String(scope===k),pick:()=>set({v2scope:k})})),
      xMoveNote:!weekly?"اختار الموعد الجديد للحصة.":scope==="once"?"هتتنقل الحصة دي بس، والجدول الأسبوعي يفضل زي ما هو.":"الميعاد هيتغيّر في كل الأسابيع الجاية.",
      hasConflict:!!problem,conflictText:problem||"",hasFree:!!freeAt,freeLabel:freeAt?"أقرب وقت فاضي: "+h12(toMin(freeAt)):"",useFree:()=>set({v2time:freeAt}),
      hasNote:noteOn,note,setNote,notePh:isMove?"مثلًا: الطالب طلب يأجلها":a.held==="no"?"مثلًا: اعتذر قبلها بساعة":"أي حاجة تحب تفتكرها",
      showEnd:done&&!isMove,canRecap:canRecap&&!isMove,openRecap:()=>H.recaps.open(o,document.body),canNote:done&&!canRecap&&!noteOn&&!isMove,
      openNote:()=>{set({v2noteOn:true});setTimeout(()=>document.querySelector(".st-field input[maxlength]")?.focus(),60)},endClass:canRecap||!noteOn?"st-end":"st-end one",
      canFree:teach&&done&&base.held==="yes"&&!monthly,free:String(!!base.free),freeText:base.free?"مجانية":"خليها مجانية",setFree,
      showFoot:isMove,footClass:"st-foot",footBack:closeMove,showSave:true,save:move,saveLabel:st.v2busy?"بيتحفظ…":"انقل الميعاد",saveOff:String(!!problem||!!st.v2busy)
    };
  }
  A.status=(c,d,H)=>H.ready()?statusModel(c,H):null;
  A["desk-status"]=A.status;
})();
