// صفحة «حساب الشهر» (موبايل: money، كمبيوتر: desk-money): رقمين لكل شهر
// «دخل لي» = الفلوس اللي استلمتها في الشهر، و«حصص الشهر» = كل حصة بسعرها في الشهر اللي اتدرست فيه.
(function(){
  const A=window.V2A,U=window.V2U;if(!A||!U)return;
  const M=()=>{try{return window.parent.MawaeidiMoney||null}catch{return null}};
  const {fmtDay,h12,toMin,lessonTitle,countAr}=U;
  const prevent=e=>{e?.preventDefault?.();e?.stopPropagation?.()};
  const monthName=ym=>fmtDay(ym+"-01",{month:"long"}),monthYear=ym=>fmtDay(ym+"-01",{month:"long",year:"numeric"});
  const dayText=k=>fmtDay(k,{day:"numeric",month:"long"});
  const sizeWord=n=>n===1?"حصة واحدة":n===2?"حصتين":n+(n<=10?" حصص":" حصة");
  const unique=list=>[...new Set(list)],join=list=>list.length>1?list.slice(0,-1).join("، ")+" و"+list[list.length-1]:list[0]||"";
  const amountText=(n,code)=>M().formatAmount(n)+" "+M().currencyName(code);
  const periodName=p=>p.kind==="package"?"باقة "+sizeWord(p.size):"شهر "+monthName(p.month);

  // الإجماليات: أكبر عملة بخط كبير، والباقي تحتها
  function totals(map){
    const list=Object.entries(map).sort((a,b)=>b[1]-a[1]);
    return (list.length?list:[["",0]]).map(([code,n],i)=>({n:M().formatAmount(n),cur:code?M().currencyName(code):"",cls:i?"mo-sub-total":"mo-total"}));
  }

  function moneyModel(c,H){
    const st=c.state||{},p=H.params()||{},set=o=>c.setState(o),api=M(),box=H.money?H.money():{state:"hidden",rows:[]};
    const today=H.today(),thisYm=today.slice(0,7),ym=st.mYm||(/^\d{4}-\d{2}$/.test(p.ym||"")?p.ym:thisYm);
    const base={goBack:e=>{prevent(e);H.back()},monthLabel:monthYear(ym),moneyReady:false,moneyLoading:false,moneyFailed:false,moneyHidden:false,dues:[],pays:[],rows:[],newPay:{},inTotals:[],valueTotals:[],
      prevOff:"true",nextOff:"true",prevMonth:()=>{},nextMonth:()=>{},away:false,toNow:()=>{}};
    if(!api||box.state==="hidden")return {...base,moneyHidden:true};
    if(!c.__mFresh){c.__mFresh=true;setTimeout(()=>H.moneyRefresh(),0)}
    if(box.state==="error")return {...base,moneyFailed:true,retry:()=>H.moneyLoad()};
    if(box.state!=="ready")return {...base,moneyLoading:true};

    const all=H.lessons()||[],byId=new Map(all.map(L=>[L.id,L])),report=H.moneyReport(ym);
    const teach=all.filter(L=>L.type==="teach"),sameName=new Map();teach.forEach(L=>{const n=lessonTitle(L);sameName.set(n,(sameName.get(n)||0)+1)});
    const nameOf=L=>lessonTitle(L),extraName=L=>sameName.get(lessonTitle(L))>1?String(L.subject||"").trim()||(L.schedules||[]).map(x=>x.day).join(" و"):"";
    const faceFor=L=>U.faceOf(H,L);

    // الشهور المتاحة: من أول فلوس أو حصة، لحد آخر باقة شغالة (أو الشهر الجاي)
    const starts=box.rows.map(r=>r.on_date.slice(0,7)).concat(teach.filter(L=>L.billing).map(L=>H.lessonStart(L).slice(0,7)).filter(Boolean));
    const first=starts.concat(thisYm).sort()[0],ends=teach.map(L=>H.pkg(L)?.end?.slice(0,7)).filter(Boolean),last=ends.concat(api.nextMonth(thisYm)).sort().pop();
    const go=n=>()=>{const next=api.nextMonth(ym,n);if(n<0?next<first:next>last)return;set({mYm:next,mForm:null})};

    // نموذج واحد مفتوح في المرة: استلمت فلوس، أو تعديل دفعة، أو سعر
    const f=st.mForm||null,put=o=>set({mForm:{...f,...o,err:""}}),close=()=>set({mForm:null});
    const lastCur=id=>{const mine=box.rows.filter(r=>r.lesson_id===id);return (mine[mine.length-1]||box.rows[box.rows.length-1])?.currency||"EGP"};
    const currencies=api.CURRENCIES.map(([v,l])=>({v,l}));
    const fail="ما اتحفظش. راجع الاتصال وجرّب تاني.";
    const run=async(work,text,undo)=>{
      if(f?.busy)return;set({mForm:{...f,busy:true,err:""}});
      const ok=await Promise.resolve(work()).catch(()=>false);
      if(!ok){set({mForm:{...f,busy:false,err:fail}});return}
      set({mForm:null});H.flash(text,undo);
    };
    const common=()=>({cur:f.cur,curs:currencies,setCur:e=>put({cur:e.target.value}),amount:f.amount,setAmount:e=>put({amount:e.target.value,typed:true}),
      hasErr:!!f.err,err:f.err||"",cancel:e=>{prevent(e);if(!f.busy)close()},saveLabel:f.busy?"بيتحفظ…":"حفظ",busy:String(!!f.busy),canDelete:false,delLabel:"",del:()=>{},canShift:false,shiftLabel:"",shift:()=>{}});
    function payForm(){
      const L=byId.get(f.lesson),amount=api.parseAmount(f.amount),names=L?.studentType==="group"?(L.groupStudents||[]).map(U.cleanName||String).filter(Boolean):[];
      const title=L?nameOf(L):f.title||"";
      return {...common(),isPay:true,isPrice:false,pickWho:f.kind==="new",who:f.lesson||"",whoList:teach.slice().sort((a,b)=>nameOf(a).localeCompare(nameOf(b),"ar")).map(x=>({v:x.id,l:nameOf(x)+(extraName(x)?" · "+extraName(x):"")})),
        setWho:e=>{const id=e.target.value,due=report.unpaid.find(d=>d.lessonId===id);put({lesson:id,cur:due?.currency||lastCur(id),amount:f.typed?f.amount:due?String(due.left):""})},
        date:f.date,maxDate:today,setDate:e=>put({date:String(e.target.value||"")}),isGroup:names.length>0,payer:f.detail||"",payers:names.map(n=>({v:n,l:n})),setPayer:e=>{const detail=e.target.value;put({detail,...(f.kind==="pay"&&f.share&&!f.typed?{amount:String(detail?f.share:f.left)}:{})})},
        note:f.note||"",setNote:e=>put({note:e.target.value}),
        save:e=>{prevent(e);
          if(!f.lesson){set({mForm:{...f,err:"اختار الفلوس دي من مين."}});return}
          if(!amount){set({mForm:{...f,err:"اكتب المبلغ أرقام، زي 400."}});return}
          if(!/^\d{4}-\d{2}-\d{2}$/.test(f.date)||f.date>today){set({mForm:{...f,err:"اختار يوم الاستلام."}});return}
          const values={amount,currency:f.cur,on_date:f.date,detail:String(f.detail||"").slice(0,200),note:String(f.note||"").trim().slice(0,500)},from=" من "+(values.detail||title);
          if(f.kind==="edit")return run(()=>H.moneyWrite({update:[{id:f.id,...values}]}),"اتعدّلت الدفعة"+from);
          const row={id:f.id,lesson_id:f.lesson,kind:"payment",title:title.slice(0,300),...values};
          return run(()=>H.moneyWrite({insert:[row]}),"استلمت "+amountText(amount,f.cur)+from+(f.date.slice(0,7)!==ym?" · في حساب "+monthName(f.date.slice(0,7)):""),{label:"تراجع",done:"اتشالت الدفعة",fail:"ما قدرناش نشيلها. راجع الاتصال وجرّب تاني.",run:()=>H.moneyWrite({remove:[row.id]})});
        },
        canDelete:f.kind==="edit",delLabel:f.sure?"دوس تاني للحذف":"حذف",del:e=>{prevent(e);if(f.busy)return;if(!f.sure){put({sure:true});return}
          const row=box.rows.find(r=>r.id===f.id);if(!row){close();return}
          run(()=>H.moneyWrite({remove:[row.id]}),"اتحذفت دفعة "+amountText(row.amount,row.currency)+(title?" · "+title:""),{label:"تراجع",done:"رجعت الدفعة",fail:"ما قدرناش نرجّعها. راجع الاتصال وجرّب تاني.",run:()=>H.moneyWrite({insert:[row]})})}};
    }
    function priceForm(L){
      const amount=api.parseAmount(f.amount);
      return {...common(),isPay:false,isPrice:true,priceLabel:(f.period.kind==="package"?"سعر باقة الـ "+f.period.size:"سعر شهر "+monthName(f.period.start.slice(0,7)))+(L.studentType==="group"?" للمجموعة كلها":""),
        scope:f.period.old?f.period.kind==="package"?"الباقة دي بس، واللي بعدها بسعرها.":"الشهر ده بس، واللي بعده بسعره.":"",hasScope:!!f.period.old,openLesson:e=>{prevent(e);H.go("lesson-form",{l:L.id})},
        save:e=>{prevent(e);if(amount===null||amount===""){set({mForm:{...f,err:"اكتب السعر أرقام، زي 1200."}});return}
          return run(()=>H.moneyPrice(L,{kind:f.period.kind,start:f.period.start,amount,currency:f.cur}),"اتحفظ السعر · "+nameOf(L))}};
    }
    const open=form=>{
      if(f?.busy)return;const shut=f&&f.key===form.key;set({mForm:shut?null:{amount:"",date:today,cur:"EGP",...form}});
      if(!shut)setTimeout(()=>{const box=typeof document==="undefined"?null:document.querySelector(".mo-form");if(!box)return;box.scrollIntoView({block:"nearest",behavior:"smooth"});if(form.kind==="price")box.querySelector("input")?.focus({preventScroll:true})},60);
    };

    const pays=report.payments.map(r=>{
      const L=byId.get(r.lesson_id),key="p"+r.id,on=f?.key===key,names=unique((report.covers[r.id]||[]).map(periodName));
      return {name:L?nameOf(L):r.title||"حصة اتمسحت",face:L?faceFor(L):U.face(r.title||"؟",r.lesson_id),amount:M().formatAmount(r.amount),cur:api.currencyName(r.currency),
        sub:[r.detail,names.length?"عن "+join(names.slice(0,3)):L?.billing&&L.billing.mode!=="none"?"مقدّم":"",dayText(r.on_date),r.note].filter(Boolean).join(" · "),
        on,exp:String(on),f:on?payForm():{},open:e=>{prevent(e);open({key,kind:"edit",id:r.id,lesson:r.lesson_id,title:r.title,amount:String(r.amount),cur:r.currency,date:r.on_date,detail:r.detail,note:r.note})}};
    });
    const byKind=report.unpaid.filter(d=>byId.has(d.lessonId)),sumOf=list=>Object.entries(list.reduce((t,d)=>({...t,[d.currency]:api.round((t[d.currency]||0)+d.left)}),{})).map(([code,n])=>amountText(n,code)).join(" و");
    const dueRow=d=>{
      const L=byId.get(d.lessonId),key="d"+d.lessonId+d.currency+d.kind,on=f?.key===key,one=d.periods.length===1?d.periods[0]:null,paid=d.periods.find(x=>x.paid>0),live=d.periods.find(x=>!x.finished);
      const group=L.studentType==="group",from=group?unique(box.rows.filter(r=>r.kind==="payment"&&r.lesson_id===L.id&&r.detail&&d.periods.some(x=>(report.covers[r.id]||[]).includes(x))).map(r=>r.detail)):[];
      const what=one?periodName(one)+(one.kind==="package"&&d.kind!=="end"?" من "+dayText(one.start):""):d.periods.length>3?d.periods.length+(d.periods.every(x=>x.kind==="month")?" شهور":" فترات"):join(d.periods.map(periodName));
      // الباقة وصلت لفين: دفع كام منها، أو اتدرس منها كام، أو آخر حصة فيها إمتى
      const where=paid?"دفع "+api.formatAmount(paid.paid)+" من "+api.formatAmount(paid.due)+(from.length?" ("+from.join("، ")+")":""):!one?"":d.kind==="end"?one.kind==="package"&&one.end?"آخر حصة "+fmtDay(one.end,{weekday:"long",day:"numeric",month:"long"}):""
        :one.finished?one.kind==="package"&&one.end?"خلصت "+dayText(one.end):"":one.taught?"اتدرس منه"+(one.kind==="package"?"ا":"")+" "+one.taught:"";
      // «هيدفع في آخر الباقة» ⇄ «متأخر»: من غير ما يتكتب مبلغ
      const last=live?.kind==="month"?"الشهر":"الباقة",to=d.kind==="end"?"late":"end",put=when=>H.moneyWhen(L,{kind:live.kind,start:live.start,when});
      const shift=!live?{}:{canShift:true,shiftLabel:to==="end"?(group?"هيدفعوا":"هيدفع")+" في آخر "+last:group?"خلّيهم متأخرين":"خلّيه متأخر",shift:e=>{prevent(e);
        run(()=>put(to),nameOf(L)+" · "+(to==="end"?"الدفع في آخر "+last:"متأخر"),{label:"تراجع",done:"رجع زي ما كان",fail:"ما قدرناش نرجّعه. راجع الاتصال وجرّب تاني.",run:()=>put(to==="end"?"late":"end")})}};
      return {name:nameOf(L),face:faceFor(L),amount:api.formatAmount(d.left),cur:api.currencyName(d.currency),sub:[extraName(L),what,where].filter(Boolean).join(" · "),
        on,exp:String(on),f:on?{...payForm(),...shift}:{},open:e=>{prevent(e);const n=group?(L.groupStudents||[]).length:0;open({key,kind:"pay",id:H.newId(),lesson:L.id,amount:String(d.left),left:d.left,share:n>1?Math.min(d.left,M().round(d.periods[0].due/n)):0,cur:d.currency})}};
    };
    const endWord=list=>{const kinds=new Set(list.flatMap(d=>d.periods.map(x=>x.kind)));return "هيدفعوا في "+(kinds.size>1?"الآخر":kinds.has("month")?"آخر الشهر":"آخر الباقة")};
    const parts=["late","end","soon"].map(kind=>({kind,list:byKind.filter(d=>d.kind===kind)})).filter(x=>x.list.length);
    const dues=parts.map(x=>({kind:x.kind,title:x.kind==="late"?"متأخر":x.kind==="end"?endWord(x.list):"لسه ما بدأوش",total:parts.length>1?sumOf(x.list):"",rows:x.list.map(dueRow)}));
    const rows=report.lessons.map(r=>{
      const L=byId.get(r.lessonId),parts=r.parts,now=parts[parts.length-1].period,key="v"+L.id,on=f?.key===key,priced=Object.entries(r.value);
      const pack=parts.filter(x=>x.period.kind==="package"),solo=parts.length===1?parts[0]:null;
      let sub=!solo?sizeWord(r.count)+" من "+(pack.length===2&&parts.length===2?"باقتين":pack.length===parts.length?pack.length+" باقات":"باقة وشهري"):solo.period.kind==="month"?"شهري · "+sizeWord(r.count):r.count===solo.period.size?periodName(solo.period)+" كلها":sizeWord(r.count)+" من باقة "+solo.period.size;
      // الباقة اللي بين شهرين: باقيها راح في أنهي شهر
      if(solo&&solo.period.kind==="package"){const by=new Map();solo.period.sessions.forEach(o=>{const m=o.date.slice(0,7);if(m!==ym)by.set(m,(by.get(m)||0)+1)});if(by.size)sub+=" · "+join([...by].map(([m,n])=>(n===1?"حصة":sizeWord(n))+" في "+monthName(m)))}
      const extra=(H.pkg(L)?.extra||[]).filter(x=>x.date.slice(0,7)===ym).length;
      const old=now.kind==="package"?!now.current:now.month<thisYm;
      return {name:nameOf(L),face:faceFor(L),sub:[extraName(L),sub].filter(Boolean).join(" · "),amount:priced.map(([code,n])=>api.formatAmount(n)+(priced.length>1?" "+api.currencyName(code):"")).join(" + "),cur:priced.length===1?api.currencyName(priced[0][0]):"",
        hasValue:priced.length>0,noPrice:!priced.length,hasExtra:extra>0,extraText:extra?sizeWord(extra)+" بعد ما الباقة خلصت":"",renew:e=>{prevent(e);H.go("packages")},
        on,exp:String(on),f:on?priceForm(L):{},open:e=>{prevent(e);open({key,kind:"price",lesson:L.id,period:{kind:now.kind,start:now.start,size:now.size,old},amount:now.price?String(now.price):"",cur:now.currency||lastCur(L.id)})}};
    });
    const counted=report.lessons.reduce((n,r)=>n+r.count,0),usedText=ym===thisYm&&Object.keys(report.usedValue).length?" · اتدرس منها بـ "+Object.entries(report.usedValue).map(([code,n])=>amountText(n,code)).join(" و")+" لحد النهارده":"";
    const newOn=f?.key==="new",inMonth=monthName(ym),priced=Object.keys(report.value).length>0||!rows.length;
    const billed=teach.some(L=>["package","monthly"].includes(L.billing?.mode)),start=!teach.length?["لسه مفيش حصص.","إضافة حصة","add"]:!billed?["ولا حصة ليها باقة أو حساب شهري.","اختار حصة","packages"]:["مفيش حصص متسعّرة في "+inMonth+".","",""];
    return {...base,moneyReady:true,
      prevMonth:go(-1),nextMonth:go(1),prevOff:String(api.nextMonth(ym,-1)<first),nextOff:String(api.nextMonth(ym)>last),away:ym!==thisYm,toNow:()=>set({mYm:thisYm,mForm:null}),
      inTitle:"دخل لي في "+inMonth,inTotals:totals(report.received),pays,hasPays:pays.length>0,noPays:!pays.length,noPaysText:ym>thisYm?"لسه ما جاش.":"لسه مفيش فلوس متسجلة في "+inMonth+".",
      duesTitle:"لسه ما اتدفعتش",duesTotal:Object.entries(report.due).map(([code,n])=>amountText(n,code)).join(" و"),dues,hasDues:dues.length>0,
      valueTitle:"حصص "+inMonth,hasValueTotal:priced,valueTotals:totals(report.value),valueSub:counted?sizeWord(counted)+usedText:"",hasValueSub:counted>0,rows,hasRows:rows.length>0,noRows:!rows.length,
      canAdd:teach.length>0&&!newOn,newOn,newF:newOn?payForm():{},addPay:e=>{prevent(e);open({key:"new",kind:"new",id:H.newId(),lesson:"",cur:box.rows[box.rows.length-1]?.currency||"EGP",date:ym<thisYm?api.monthEnd(ym):today})},
      noRowsText:start[0],hasStart:!!start[1],startLabel:start[1],goStart:e=>{prevent(e);H.go(start[2])}};
  }
  A.money=(c,d,H)=>H.ready()?moneyModel(c,H):null;
  A["desk-money"]=A.money;
})();
