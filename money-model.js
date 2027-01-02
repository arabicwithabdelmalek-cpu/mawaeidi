(function installMoneyModel(root){
"use strict";
// حساب الشهر: رقمين لكل شهر.
// «دخل لي» = الفلوس اللي استلمتها، في شهر استلامها.
// «حصص الشهر» = كل حصة بسعرها في الشهر اللي اتدرست فيه، فالباقة اللي بين شهرين بتتقسم بعدد الحصص.
// الصفوف: price (سعر الباقة أو الشهر من تاريخ معيّن) و payment (فلوس اتستلمت).
const CURRENCIES=[["EGP","جنيه"],["USD","دولار"],["EUR","يورو"],["GBP","جنيه إسترليني"],["SAR","ريال سعودي"],["AED","درهم إماراتي"],["KWD","دينار كويتي"],["QAR","ريال قطري"],
  ["BHD","دينار بحريني"],["OMR","ريال عماني"],["JOD","دينار أردني"],["TRY","ليرة تركي"],["CAD","دولار كندي"],["AUD","دولار أسترالي"]];
const MONTH_RE=/^\d{4}-\d{2}$/,DAY_RE=/^\d{4}-\d{2}-\d{2}$/;
const MAX_AMOUNT=1e9,MAX_MONTHS=60;
const P=()=>root.MawaeidiPackage;
const round=(n,places=2)=>{const k=10**places;return Math.round((n+Number.EPSILON)*k)/k};
const monthOf=key=>key.slice(0,7);
const nextMonth=(ym,n=1)=>{const [y,m]=ym.split("-").map(Number),d=new Date(Date.UTC(y,m-1+n,1));return d.toISOString().slice(0,7)};
const monthEnd=ym=>P().addDays(nextMonth(ym)+"-01",-1);
const days=(a,b)=>Math.abs(Date.parse(a+"T12:00:00Z")-Date.parse(b+"T12:00:00Z"))/864e5;
const currencyName=code=>(CURRENCIES.find(c=>c[0]===code)||[code,code])[1];
// «1200» أو «١٢٠٠» أو «1,200.50». فاضي = ""، وغلط = null
function parseAmount(text){
  const clean=String(text??"").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/٫/g,".").replace(/[\s٬،]/g,"").replace(/,(?=\d{3}(\D|$))/g,"").replace(",",".");
  if(!clean)return "";
  if(!/^\d+(\.\d+)?$/.test(clean))return null;
  const n=round(Number(clean));
  return n<=MAX_AMOUNT?n:null;
}
const formatAmount=n=>{const v=round(Number(n)||0);return v.toLocaleString("en-US",{minimumFractionDigits:Number.isInteger(v)?0:2,maximumFractionDigits:2})};
const byDate=(a,b)=>a.on_date.localeCompare(b.on_date)||String(a.created_at||"").localeCompare(String(b.created_at||""));
function cleanRows(rows){
  return (Array.isArray(rows)?rows:[]).filter(r=>r&&r.lesson_id&&DAY_RE.test(r.on_date||"")&&(r.kind==="price"||r.kind==="payment"))
    .map(r=>({...r,amount:round(Number(r.amount)||0),currency:r.currency||"EGP"})).sort(byDate);
}
const add=(totals,code,n)=>{if(n)totals[code]=round((totals[code]||0)+n);return totals};

// سعر الشهر: آخر سعر اتكتب قبله أو فيه. باقة بدأت بعده بتقفله، ولو الحساب بقى «من غير» بيقف عند آخر سعر
function monthPrice(billing,monthly){
  const starts=(billing.history||[]).concat(billing.mode==="package"?[billing]:[]).map(p=>monthOf(p.start)),live=billing.mode==="monthly";
  return ym=>{
    const r=monthly.filter(x=>monthOf(x.on_date)<=ym).pop(),from=r&&monthOf(r.on_date);
    if(!r||starts.some(s=>s<=ym&&(live?s>from:s>=from)))return null;
    return live||starts.some(s=>s>ym)||monthly.some(x=>monthOf(x.on_date)>ym)?r:null;
  };
}

// فترات الحصة اللي ليها حساب: كل باقة، وكل شهر (لو شهري).
// env = {today, occurrences(date,[lesson]), ended(o)}، و months = شهور زيادة مطلوبة حتى لو من غير سعر
function periods(lesson,rows,env,months=[]){
  const b=lesson?.billing||{},out=[];
  const packs=(b.history||[]).map(h=>({...h,old:true})).concat(b.mode==="package"?[{start:b.start,size:b.size,...(b.startTime?{startTime:b.startTime}:{})}]:[]);
  const covered=new Set();
  for(const p of packs){
    const sessions=P().packageSessions(lesson,p,env.occurrences).sessions;
    sessions.forEach(o=>covered.add(o.date+"|"+o.time));
    const last=sessions[sessions.length-1],full=!!last&&sessions.length>=p.size;
    out.push({kind:"package",start:p.start,size:p.size,sessions,end:full?last.date:p.old?p.end:"",current:!p.old});
  }
  const mine=rows.filter(r=>r.lesson_id===lesson.id&&r.kind==="price"),monthly=mine.filter(r=>r.per==="month"),priceIn=monthPrice(b,monthly);
  const used=o=>P().isUsed(o,env.ended||(()=>false)),now=monthOf(env.today);
  const wanted=new Set(b.mode==="monthly"?months.filter(m=>MONTH_RE.test(m)):[]);
  // شهر من غير سعر: الحصص اللي بعد آخر باقة بس، اللي قبلها ما كانتش شهري
  const since=packs.map(p=>p.end||"").sort().pop()||"";
  if(monthly.length){
    const until=[monthOf(env.today),...months].sort().pop();
    for(let m=monthOf(monthly[0].on_date),i=0;m<=until&&i<MAX_MONTHS;m=nextMonth(m),i++)wanted.add(m);
  }
  for(const ym of [...wanted].sort()){
    const price=priceIn(ym);
    if(!price?.amount&&!(b.mode==="monthly"&&months.includes(ym)))continue;
    const sessions=[];let off=false;
    for(let d=ym+"-01",last=monthEnd(ym);d<=last;d=P().addDays(d,1)){
      for(const o of env.occurrences(d,[lesson])){
        if(covered.has(o.date+"|"+o.time)||!price?.amount&&o.date<=since)continue;
        if(P().counts(o))sessions.push(o);else if(o.record?.attendanceKind==="teacher")off=true;
      }
    }
    // المعلم هو اللي لغى حصص الشهر كلها: المبلغ بيفضل زي ما هو كل شهر
    if(sessions.length||off&&price?.amount)out.push({kind:"month",start:ym+"-01",month:ym,end:monthEnd(ym),sessions,current:ym===now,price:price?.amount||0,currency:price?.currency||"",when:lastWhen(monthly.filter(r=>monthOf(r.on_date)<=ym)),
      begun:off||sessions.some(used),finished:ym<now});
  }
  // سعر الباقة بيمشي مع الباقة الأقرب لتاريخه (عشان لو أول يوم اتحرك)، وبيكمّل مع اللي بعدها
  const packRows=mine.filter(r=>r.per!=="month"),all=out.filter(p=>p.kind==="package");
  for(const r of packRows){const p=nearest(all,r.on_date);if(p)p.own=r}
  // ومعاه «بيدفع إمتى»: end في آخر الباقة، late كان المفروض يدفع في الأول
  const own=[];
  for(const p of all){
    if(p.own)own.push(p.own);
    const last=own[own.length-1];
    p.price=last?.amount||0;p.currency=last?.currency||"";p.when=lastWhen(own);
    p.begun=p.sessions.some(used);p.finished=!p.current||p.sessions.length>=p.size&&p.sessions.every(used);
  }
  // باقة اتقفلت قبل ما تكمل (الحساب اتغيّر): المطلوب اللي اتدرس منها بس
  for(const p of out)p.taught=p.sessions.filter(used).length;
  for(const p of out)p.due=p.kind==="package"&&!p.current&&p.sessions.length<p.size?round(p.price*p.sessions.length/p.size):p.price;
  return out.sort((a,c)=>a.start.localeCompare(c.start)||(a.kind==="package"?-1:1));
}
const WHEN=["end","late"];
const lastWhen=rows=>rows.reduce((when,r)=>WHEN.includes(r.detail)?r.detail:when,"");
// الفترة اللي لسه ما اتدفعتش: late متأخر، end هيدفع في آخرها، soon لسه ما بدأتش
const DUE=["late","end","soon"],dueKind=p=>p.finished?"late":p.when==="end"?"end":p.begun?"late":"soon";
const nearest=(list,date)=>list.reduce((best,p)=>!best||days(p.start,date)<=days(best.start,date)?p:best,null);
// سعر كل حصة لوحدها، ومجموعهم هو سعر الباقة بالظبط (من غير كسور للمبالغ الكبيرة)
function sessionValues(p){
  const n=p.kind==="package"?p.size:p.sessions.length,places=Number.isInteger(p.price)&&p.price>=500?0:2;
  const upTo=i=>round(p.price*i/n,places);
  return p.sessions.map((o,i)=>round(upTo(i+1)-upTo(i)));
}
// الفلوس بتسدّد الأقدم فالأقدم. الزيادة بتفضل رصيد للفترة اللي بعدها.
// covers = كل دفعة سدّدت إيه، عشان القايمة تقول «باقة 12 حصة» أو «شهر ديسمبر»
function settle(list,rows,lessonId){
  const covers={},credit={};
  for(const p of list){p.paid=0;p.left=p.due}
  for(const r of rows){
    if(r.kind!=="payment"||r.lesson_id!==lessonId)continue;
    let n=r.amount;const mine=covers[r.id]=[];
    for(const p of list){
      if(n<=0)break;
      if(!(p.left>0)||p.currency!==r.currency)continue;
      const part=Math.min(n,p.left);
      p.paid=round(p.paid+part);p.left=round(p.left-part);n=round(n-part);mine.push(p);
    }
    add(credit,r.currency,n);
  }
  return {covers,credit};
}
// مكان حصة معيّنة من الحساب: الفترة اللي هي منها، ورقمها فيها، وبكام
function sessionPart(list,date,time){
  for(const period of list){
    const index=period.sessions.findIndex(o=>o.date===date&&o.time===time);
    if(index>=0)return {period,index,value:period.price?sessionValues(period)[index]:0};
  }
  return null;
}
function account(lesson,allRows,env,months){
  const rows=cleanRows(allRows),list=periods(lesson,rows,env,months);
  return {periods:list,...settle(list,rows,lesson.id)};
}
// تقرير شهر: اللي دخل، واللي لسه (المتأخر لوحده، واللي هيدفع في الآخر لوحده)، وحصص الشهر بسعرها
function monthReport(lessons,allRows,ym,env){
  const rows=cleanRows(allRows),last=monthEnd(ym),report={ym,received:{},payments:[],unpaid:[],due:{},covers:{},lessons:[],value:{},usedValue:{}};
  report.payments=rows.filter(r=>r.kind==="payment"&&monthOf(r.on_date)===ym).sort((a,b)=>byDate(b,a));
  report.payments.forEach(r=>add(report.received,r.currency,r.amount));
  for(const lesson of lessons){
    if(lesson.type!=="teach"||!lesson.billing&&!rows.some(r=>r.lesson_id===lesson.id&&r.kind==="price"))continue;
    const {periods:list,covers}=account(lesson,rows,env,[ym]),open=list.filter(p=>p.left>0&&p.start<=last);
    for(const code of new Set(open.map(p=>p.currency)))for(const kind of DUE){
      const mine=open.filter(p=>p.currency===code&&dueKind(p)===kind),left=round(mine.reduce((n,p)=>n+p.left,0));
      if(mine.length){report.unpaid.push({lessonId:lesson.id,currency:code,kind,left,periods:mine});add(report.due,code,left)}
    }
    Object.assign(report.covers,covers);
    const row={lessonId:lesson.id,count:0,used:0,free:0,value:{},usedValue:{},parts:[]};
    for(const p of list){
      const at=p.sessions.map((o,i)=>i).filter(i=>monthOf(p.sessions[i].date)===ym),empty=p.month===ym&&!p.sessions.length;
      if(!at.length&&!empty)continue;
      const values=p.price?sessionValues(p):[],used=at.filter(i=>P().isUsed(p.sessions[i],env.ended));
      const sum=list=>round(list.reduce((n,i)=>n+(values[i]||0),0));
      const part={period:p,count:at.length,used:used.length,value:empty?p.price:sum(at),usedValue:sum(used)};
      row.parts.push(part);row.count+=part.count;row.used+=part.used;
      if(!p.price){row.free+=part.count;continue}
      add(row.value,p.currency,part.value);add(row.usedValue,p.currency,part.usedValue);
      add(report.value,p.currency,part.value);add(report.usedValue,p.currency,part.usedValue);
    }
    if(row.parts.length)report.lessons.push(row);
  }
  const size=row=>Object.values(row.value).reduce((a,b)=>a+b,0);
  report.unpaid.sort((a,b)=>DUE.indexOf(a.kind)-DUE.indexOf(b.kind)||a.periods[0].start.localeCompare(b.periods[0].start));
  report.lessons.sort((a,b)=>size(b)-size(a));
  return report;
}
// سعر باقة أو شهر معيّن دلوقتي ({kind:"package"|"month",start})
function priceFor(lesson,allRows,env,{kind,start}){
  const rows=cleanRows(allRows).filter(r=>r.lesson_id===lesson.id&&r.kind==="price");
  let now=null;
  if(kind==="month")now=monthPrice(lesson.billing||{},rows.filter(r=>r.per==="month"))(monthOf(start));
  else{const p=periods(lesson,rows,env).find(p=>p.kind==="package"&&p.start===start);now=p&&{amount:p.price,currency:p.currency}}
  return now?.amount?{amount:now.amount,currency:now.currency}:null;
}
// تغيير سعر فترة: السعر بيمشي من الفترة دي وطالع. لو الفترة قديمة، اللي بعدها بيفضل بسعره القديم.
// بيرجّع الصفوف اللي هتتكتب: {insert:[...],update:[{id,...}]}
function planPrice(lesson,allRows,env,{kind,start,amount,currency}){
  const rows=cleanRows(allRows).filter(r=>r.lesson_id===lesson.id&&r.kind==="price"),per=kind==="month"?"month":"package";
  const list=periods(lesson,rows,env,kind==="month"?[monthOf(start)]:[]).filter(p=>p.kind===kind);
  const row=(on_date,a,c)=>({lesson_id:lesson.id,kind:"price",per,on_date,amount:a,currency:c});
  const out={insert:[],update:[]};
  const before=priceFor(lesson,rows,env,{kind,start});
  let own,next,nextOwn;
  if(kind==="month"){
    const mine=rows.filter(r=>r.per==="month"),ym=monthOf(start);
    own=mine.filter(r=>monthOf(r.on_date)===ym).pop();
    next=ym<monthOf(env.today)?nextMonth(ym)+"-01":"";nextOwn=next&&mine.some(r=>monthOf(r.on_date)===monthOf(next));
  }else{
    const i=list.findIndex(p=>p.start===start);
    own=i>=0?list[i].own:null;
    next=list[i+1]?.start||"";nextOwn=!!list[i+1]?.own;
  }
  if((before?.amount||0)===amount&&(!amount||before.currency===currency))return out;
  if(own)out.update.push({id:own.id,amount,currency});else out.insert.push(row(start,amount,currency));
  if(next&&!nextOwn&&before?.amount)out.insert.push(row(next,before.amount,before.currency));
  return out;
}
// «بيدفع في آخر الباقة» أو «متأخر»: بتتكتب في صف سعر الفترة نفسها، وبتكمّل مع اللي بعدها لحد ما تتغيّر
function planWhen(lesson,allRows,env,{kind,start,when}){
  const rows=cleanRows(allRows).filter(r=>r.lesson_id===lesson.id&&r.kind==="price"),out={insert:[],update:[]};
  const p=periods(lesson,rows,env,kind==="month"?[monthOf(start)]:[]).find(p=>p.kind===kind&&p.start===start);
  if(!p?.price||!WHEN.includes(when)||p.when===when)return out;
  const own=kind==="month"?rows.filter(r=>r.per==="month"&&monthOf(r.on_date)===monthOf(start)).pop():p.own;
  if(own)out.update.push({id:own.id,detail:when});
  else out.insert.push({lesson_id:lesson.id,kind:"price",per:kind==="month"?"month":"package",on_date:start,amount:p.price,currency:p.currency,detail:when});
  return out;
}
root.MawaeidiMoney=Object.freeze({CURRENCIES,currencyName,parseAmount,formatAmount,cleanRows,periods,account,sessionValues,sessionPart,dueKind,monthReport,priceFor,planPrice,planWhen,monthEnd,nextMonth,monthOf,round});
})(typeof window!=="undefined"?window:globalThis);
