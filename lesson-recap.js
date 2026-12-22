// One private teaching record per original occurrence. A move changes the
// displayed date, never the identity of the lesson that was taught.
(function(root){
"use strict";
const slot=o=>o.date+" "+o.time;
const source=o=>(o.sourceDate||o.date)+" "+(o.sourceTime||o.time);
const student=L=>L.studentType!=="group"&&L.studentIds?.length===1?L.studentIds[0]:"";
const key=o=>JSON.stringify([o.lesson.id,student(o.lesson),o.lesson.studentType,source(o),slot(o)]);
const dateText=d=>new Date(d+"T12:00Z").toLocaleDateString("ar-EG",{day:"numeric",month:"long",timeZone:"UTC"});
const connected=el=>el.isConnected&&el.ownerDocument.defaultView?.document===el.ownerDocument;

function create({cloud,account,lessons,occurrences,inactive,started,timeLabel,onChange}){
  let generation=0,dialog=null;
  const mounted=new Map(),reading=new Map();
  const eligible=o=>!!(cloud&&account()&&o?.lesson?.type==="teach"&&!inactive(o));
  const allowed=o=>eligible(o)&&(started(o)||o.record?.status==="completed");
  function resolve(o){
    const L=lessons().find(l=>l.id===o.lesson.id);
    return L&&occurrences(o.date,[L]).find(x=>eligible(x)&&key(x)===key(o));
  }
  function reset(){
    generation++;
    reading.clear();
    for(const el of mounted.keys())el.replaceChildren();
    mounted.clear();
    dialog?.close();dialog?.remove();dialog=null;
  }
  // A student can have separate weekly and one-off lessons. Only use explicit
  // links. Names, group members and approximate spelling never join histories.
  async function load(o){
    if(!eligible(o))throw Error("unavailable");
    const owner=account(),stamp=generation,requestKey=key(o);
    if(reading.has(requestKey))return reading.get(requestKey);
    const sid=student(o.lesson);
    const promise=(async()=>{
      const byId=new Map(),moves=new Map();
      for(const L of lessons()){
        if(L.type!=="teach"||L.studentType!==o.lesson.studentType)continue;
        if(L.id!==o.lesson.id&&(!sid||student(L)!==sid))continue;
        byId.set(L.id,L);
        for(const r of L.sessionRecords||[])if(r.kind==="replacement")moves.set(L.id+"|"+source(r),r);
      }
      const query=()=>{
        const q=cloud.from("mawaeidi_lesson_recaps").select("*").eq("user_id",owner);
        return sid?q.or("lesson_id.eq."+o.lesson.id+",student_id.eq."+sid):q.eq("lesson_id",o.lesson.id);
      };
      let current=null,previous=null;
      function consider(rows){
        if(stamp!==generation||owner!==account())throw Error("unavailable");
        for(const row of rows){
          const L=byId.get(row.lesson_id);
          if(!L||row.user_id!==owner||row.student_id&&row.student_id!==sid)continue;
          if(L.id!==o.lesson.id&&row.student_id!==sid)continue;
          if(L.id===o.lesson.id&&row.source_slot===source(o)){current=row;continue}
          const move=moves.get(L.id+"|"+row.source_slot);
          const date=move?.date||row.source_slot.slice(0,10);
          if(date>o.date||previous&&date<previous.occurrence.date)continue;
          const found=occurrences(date,[L]).find(x=>source(x)===row.source_slot&&allowed(x));
          if(found&&slot(found)<slot(o)&&(!previous||slot(found)>slot(previous.occurrence)))previous={row,occurrence:found};
        }
      }
      // Seek backwards only until the most recent valid lesson. A cancellation
      // may require another page. Check moved lessons outside that window too.
      const q=query().lte("source_slot",slot(o)).order("source_slot",{ascending:false}).order("id");
      let boundary=slot(o);
      for(let page=1;;page++){
        const rows=await q.fetchPage(page,4);
        consider(rows);
        if(rows.length)boundary=rows.at(-1).source_slot;
        if(rows.length<4||previous&&boundary<=slot(previous.occurrence))break;
      }
      const extra=new Set();
      if(!current&&source(o)!==slot(o))extra.add(source(o));
      for(const r of moves.values()){
        if(slot(r)<slot(o)&&(!previous||slot(r)>slot(previous.occurrence))&&
            (source(r)<=boundary||source(r)>slot(o)))extra.add(source(r));
      }
      const keys=[...extra];
      for(let i=0;i<keys.length;i+=24){
        const q=query().in("source_slot",keys.slice(i,i+24)).order("id");
        for(let page=1;;page++){
          const rows=await q.fetchPage(page,48);
          consider(rows);
          if(rows.length<48)break;
        }
      }
      return {current,previous};
    })();
    reading.set(requestKey,promise);
    try{return await promise}finally{if(reading.get(requestKey)===promise)reading.delete(requestKey)}
  }
  async function write(o,prior,fields,remove=false){
    const actual=resolve(o),owner=account(),stamp=generation;
    if(!actual||!allowed(actual))return "stale";
    const {data,error}=await cloud.rpc("mawaeidi_save_lesson_recap",{
      id:prior?.id||"",revision:prior?.revision||0,remove,
      lesson_id:actual.lesson.id,student_id:student(actual.lesson),
      source_slot:source(actual),session_slot:slot(actual),
      topic:fields.topic.trim(),homework:fields.homework.trim(),next_step:fields.next_step.trim(),
      reviewed:!!fields.reviewed
    });
    if(owner!==account()||stamp!==generation)return "stale";
    if(error||!data)throw Error("save");
    if(data.status==="changed")return "changed";
    if(data.status!==(remove?"deleted":"saved"))throw Error("save");
    reading.clear();
    refresh();
    onChange?.();
    return data.status;
  }
  function mount(el,o,force=false){
    if(!el)return;
    if(!eligible(o)){
      if(mounted.delete(el)||el.childNodes.length)el.replaceChildren();
      return;
    }
    for(const target of mounted.keys())if(!connected(target))mounted.delete(target);
    const id=key(o)+allowed(o),last=mounted.get(el);
    if(!force&&last?.id===id&&last.list===lessons()&&el.firstChild&&Date.now()-last.at<60000)return;
    const token={id,o,owner:account(),list:lessons(),at:Date.now()};
    mounted.set(el,token);
    const active=()=>mounted.get(el)===token&&connected(el)&&account()===token.owner;
    if(!last||last.id!==id)el.replaceChildren(node("div","rc-loading","وقفنا فين؟"));
    load(o).then(result=>{
      if(!active())return;
      const item=result.current?{row:result.current,occurrence:o}:result.previous;
      if(!item){
        el.replaceChildren(action("وقفنا فين؟","rc-link",()=>open(o,el),book));
        return;
      }
      const card=summary(item,!!result.current);
      const edit=action("","rc-edit",()=>editor(item.occurrence,item.row,el),pen);
      edit.title="تعديل الملاحظات";edit.setAttribute("aria-label",edit.title);
      card.querySelector(".rc-head").append(edit);
      if(!result.current&&allowed(o))card.append(action("سجّل حصة النهارده","rc-main",()=>open(o,el),pen));
      el.replaceChildren(card);
    }).catch(()=>{
      if(active())el.replaceChildren(action("تعذّر تحميل «وقفنا فين؟» · إعادة المحاولة","rc-link",()=>mount(el,o,true)));
    });
  }
  function refresh(){
    for(const [el,t] of [...mounted]){
      if(!connected(el)){mounted.delete(el);continue}
      mount(el,resolve(t.o),true);
    }
  }
  function panel(o,from){
    dialog?.close();dialog?.remove();
    const d=node("dialog","rc-dialog");dialog=d;
    d.dir="rtl";d.setAttribute("aria-labelledby","recap-heading");
    if(from?.ownerDocument?.documentElement.dataset.colorScheme==="dark")d.dataset.colorScheme="dark";
    const head=node("header","rc-head"),title=node("h2","","وقفنا فين؟");
    title.id="recap-heading";
    const close=action("×","rc-close",()=>{
      if(d.requestClose)d.requestClose();
      else if(d.dispatchEvent(new Event("cancel",{cancelable:true})))d.close();
    });
    close.setAttribute("aria-label","إغلاق");
    head.append(title,close);
    const sub=node("p","rc-sub",o.lesson.name+" · "+dateText(o.date)+" · "+timeLabel(o.time));
    const body=node("div","rc-body");
    d.append(head,sub,body);
    d.onclose=()=>{if(dialog===d)dialog=null;d.remove()};
    document.body.append(d);d.showModal();
    return {d,body,close,title};
  }
  async function open(o,from){
    if(!eligible(o))return;
    const {d,body}=panel(o,from);
    body.append(node("p","rc-sub","بنحمّل ملاحظات الحصة…"));
    try{
      const {current,previous}=await load(o);
      if(d!==dialog||!d.open)return;
      if(allowed(o)){
        editor(o,current,from,previous);
        return;
      }
      body.replaceChildren();
      if(previous){
        body.append(summary(previous,false),action("تعديل الملاحظات السابقة","rc-edit",()=>editor(previous.occurrence,previous.row,from)));
      }else body.append(node("p","rc-empty","لسه مفيش ملاحظات سابقة. افتح حصة فاتت من الجدول واختار «وقفنا فين؟» عشان تسجّل آخر درس."));
      body.append(node("small","rc-sub","تقدر تسجّل درس الحصة دي من وقت بدايتها."));
    }catch{
      if(dialog===d)body.replaceChildren(action("تعذّر التحميل · جرّب تاني","rc-link",()=>open(o,from)));
    }
  }
  function editor(o,prior,from,previous){
    if(!eligible(o))return;
    const {d,body,close,title}=panel(o,from);
    title.textContent=prior?"تعديل «وقفنا فين؟»":"وقفنا فين؟";
    if(previous){
      const details=node("details","rc-before");
      details.append(node("summary","","مراجعة الحصة السابقة · "+dateText(previous.occurrence.date)),summary(previous,false));
      body.append(details);
    }
    const form=node("form","rc-form"),fields={};
    function add(name,label,placeholder,max,one=false){
      const wrap=node("label","",label),input=node(one?"input":"textarea","");
      input.name=name;input.value=prior?.[name]||"";input.maxLength=max;
      input.placeholder=placeholder;input.dir="auto";
      if(one)input.required=true;else input.rows=2;
      input.oninput=()=>input.setCustomValidity("");
      fields[name]=input;wrap.append(input);form.append(wrap);
    }
    add("topic","وقفتم عند إيه؟","مثلاً صفحة ٤٢ · حوار في السوق",180,true);
    add("homework","الواجب (اختياري)","إيه اللي هتراجعه المرة الجاية؟",600);
    add("next_step","هتبدأ بإيه المرة الجاية؟ (خاص بيك)","اكتب لنفسك تذكير صغير…",1000);
    const reviewed=node("input"),reviewLabel=node("label","rc-review","راجعت الواجب ده");
    reviewed.type="checkbox";reviewed.checked=!!prior?.reviewed;
    reviewLabel.prepend(reviewed);form.append(reviewLabel);
    const showReview=()=>{reviewLabel.hidden=!fields.homework.value.trim()};
    fields.homework.addEventListener("input",()=>{reviewed.checked=false;showReview()});
    showReview();
    const status=node("p","rc-error");status.setAttribute("role","alert");
    const save=action("حفظ الملاحظات","rc-main",null,check);save.type="submit";
    const del=action("حذف الملاحظات","rc-delete",()=>{if(confirm("تحذف ملاحظات الحصة دي؟"))submit(true)});
    form.append(node("small","rc-sub","بتظهر لك قبل الحصة الجاية. الحفظ مش بيغيّر الحضور أو الباقة."),status,save);
    if(prior)form.append(del);
    body.append(form);
    const values=()=>({...Object.fromEntries(Object.entries(fields).map(([name,input])=>[name,input.value])),reviewed:reviewed.checked});
    const initial=values(),owner=account();
    const draftKey="mawaeidi.recap-draft."+JSON.stringify([owner,o.lesson.id,student(o.lesson),source(o)]);
    const revision=[prior?.id||"",prior?.revision||0].join("/");
    const draft=node("div","rc-draft"),notice=node("span");
    const restore=data=>{
      for(const [name,field] of Object.entries(fields))field.value=String(data[name]||"").slice(0,field.maxLength);
      reviewed.checked=!!data.reviewed;showReview();
    };
    let busy=false,stored=false,raw=null;
    function clearDraft(){
      try{if(localStorage.getItem(draftKey)===raw)localStorage.removeItem(draftKey)}catch{}
      raw=null;stored=false;draft.hidden=true;draft.replaceChildren(notice,discard);
    }
    const discard=action("تجاهل المسودة","rc-edit",()=>{restore(initial);clearDraft()});
    draft.append(notice,discard);draft.hidden=true;form.prepend(draft);
    function keep(){
      if(account()!==owner)return;
      const fields=values();
      if(JSON.stringify(fields)===JSON.stringify(initial)){clearDraft();return}
      draft.hidden=false;
      try{
        const text=JSON.stringify({at:Date.now(),revision,fields});
        if(localStorage.getItem(draftKey)!==raw)throw Error("another_tab");
        localStorage.setItem(draftKey,text);raw=text;stored=true;
        notice.textContent="مسودة على الجهاز ده فقط";
      }catch{stored=false;notice.textContent="تعذّر حفظ المسودة على الجهاز. احفظ قبل الإغلاق."}
    }
    try{
      raw=localStorage.getItem(draftKey);
      const saved=JSON.parse(raw||"null");
      if(saved?.fields){
        if(saved.at<Date.now()-30*86400000)clearDraft();
        else if(saved.revision===revision){
          restore(saved.fields);stored=true;draft.hidden=false;notice.textContent="رجّعنا مسودتك من الجهاز ده";
        }else{
          draft.hidden=false;notice.textContent="الملاحظات اتغيّرت من وقت المسودة.";
          const recover=action("عرض المسودة","rc-edit",()=>{
            restore(saved.fields);recover.remove();keep();
          });
          draft.append(recover);
          form.addEventListener("input",()=>recover.remove(),{once:true});
        }
      }
    }catch{}
    form.addEventListener("input",keep);
    d.oncancel=e=>{if(busy||(!stored&&JSON.stringify(initial)!==JSON.stringify(values())&&!confirm("تقفل من غير حفظ الملاحظات؟")))e.preventDefault()};
    form.onsubmit=e=>{e.preventDefault();submit(false)};
    async function submit(remove){
      if(busy)return;
      if(!remove&&!fields.topic.value.trim()){
        fields.topic.setCustomValidity("اكتب آخر حاجة خلّصتها.");fields.topic.reportValidity();return;
      }
      busy=true;close.disabled=true;
      for(const el of form.elements)el.disabled=true;
      status.textContent="";save.textContent=remove?"بنحذف…":"بنحفظ…";
      try{
        const result=await write(o,prior,values(),remove);
        if(d!==dialog)return;
        if(result==="saved"||result==="deleted"){
          clearDraft();d.oncancel=null;
          const ok=node("div","rc-ok",remove?"اتحذفت ملاحظات الحصة":"اتحفظت ملاحظات الحصة");
          ok.setAttribute("role","status");
          body.replaceChildren(ok);
          if(!remove)body.append(summary({row:values(),occurrence:o},true));
          const finish=action("تم","rc-main",()=>d.close());
          body.append(finish);finish.focus();
          return;
        }
        status.textContent=result==="changed"?"الملاحظات اتغيّرت على جهاز تاني. انسخ تعديلاتك وافتح الحصة من جديد.":"الحصة اتغيّرت. راجع الجدول وافتحها من جديد.";
      }catch{status.textContent="الملاحظات ما اتحفظتش. راجع اتصالك وجرّب تاني."}
      finally{
        busy=false;close.disabled=false;
        for(const el of form.elements)el.disabled=false;
        save.textContent="حفظ الملاحظات";
      }
    }
  }
  return {eligible,open,mount,refresh,reset,load,write};
}

function node(tag,cls,text){
  const n=document.createElement(tag);if(cls)n.className=cls;
  if(text)n.textContent=text;
  return n;
}
const book="M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14M6 9l2.5.5m-2.5 3 2.5.5";
const pen="M15 5l4 4M4 16 16 4q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z";
const check="M5 12l4 4L20 5";
function icon(path){
  const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),p=document.createElementNS(ns,"path");
  svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");p.setAttribute("d",path);svg.append(p);return svg;
}
function action(label,cls,fn,path){
  const b=node("button",cls,label);b.type="button";if(fn)b.onclick=fn;if(path)b.prepend(icon(path));return b;
}
function summary({row,occurrence},current){
  const card=node("section","rc-card"),head=node("div","rc-head"),title=node("strong","","وقفنا فين؟");
  title.prepend(icon(book));head.append(title,node("small","",(current?"الحصة دي":"آخر تسجيل")+" · "+dateText(occurrence.date)));
  card.append(head);
  function item(label,value,cls,path){
    const block=node("div","rc-item "+cls),text=node("div","");
    const p=node("p","",value);
    text.append(node("small","",label),p);block.append(icon(path),text);
    const preview=Array.from(value.split("\n",3).join("\n")).slice(0,110).join("");
    if(preview!==value){
      const short=preview.trimEnd()+"…";
      p.textContent=short;
      const toggle=action("عرض الكل","rc-expand",()=>{
        const expand=toggle.getAttribute("aria-expanded")!=="true";
        p.textContent=expand?value:short;
        toggle.setAttribute("aria-expanded",String(expand));
        toggle.textContent=expand?"عرض أقل":"عرض الكل";
      });
      toggle.setAttribute("aria-expanded","false");text.append(toggle);
    }
    card.append(block);
  }
  item("آخر حاجة خلّصناها",row.topic,"","M7 3h10q2 0 2 2v16l-7-5-7 5V5q0-2 2-2z");
  item(row.reviewed?"الواجب · تمت المراجعة":"الواجب",row.homework||"مفيش واجب المرة دي","rc-task","M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6");
  if(row.next_step)item(current?"المرة الجاية · خاص بيك":"ابدأ بإيه؟ · خاص بيك",row.next_step,"rc-private","M7 10V7a5 5 0 0 1 10 0v3M4 10h16v11H4zM12 14v3");
  return card;
}
root.MawaeidiRecaps={create};
})(typeof window!=="undefined"?window:globalThis);
