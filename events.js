(function(root){
  "use strict";
  const TABLE="mawaeidi_events";
  const LEADS=[[1440,"قبل يوم"],[60,"قبل ساعة"],[0,"وقت الموعد"]];
  const TITLES={1440:"موعد بعد يوم",60:"موعد بعد ساعة",0:"حان وقت الموعد"};
  const fields="id,title,starts_at,meeting_url,location,notes,reminder_leads,revision";
  const formatter=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const numbers=new Intl.NumberFormat("ar-EG");
  const escape=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
  function localParts(timestamp){
    const parts=Object.fromEntries(formatter.formatToParts(timestamp).map(({type,value})=>[type,value]));
    return {date:parts.year+"-"+parts.month+"-"+parts.day,time:parts.hour+":"+parts.minute};
  }
  function meetingUrl(value){
    try{const url=new URL(value);return ["https:","http:"].includes(url.protocol)&&!url.username&&!url.password?url.href:""}
    catch{return ""}
  }
  function reminders(event,now){
    const startsAt=Date.parse(event.starts_at);
    return LEADS.filter(([lead])=>event.reminder_leads.includes(lead)).map(([lead,label])=>({
      lead,label,startsAt,fireAt:startsAt-lead*60000
    })).filter(entry=>entry.fireAt>now);
  }
  function create({cloud,account,wallTime,dateLabel,timeLabel,openDialog,closeDialog,onChange,notifyLabel}){
    let owner=null,rows=[],byDate=new Map(),pending=null,ready=false,lastLoad=0,generation=0,homeId="";
    const home=document.getElementById("eventHome");
    function reset(){
      generation++;owner=null;rows=[];byDate=new Map();pending=null;ready=false;lastLoad=0;
      renderHome();
    }
    function publish(next){
      rows=next.slice().sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at)||a.id.localeCompare(b.id));
      byDate=new Map();
      for(const event of rows){
        Object.assign(event,localParts(Date.parse(event.starts_at)));
        if(!byDate.has(event.date))byDate.set(event.date,[]);
        byDate.get(event.date).push(event);
      }
      renderHome();onChange();
    }
    async function refresh(force=false){
      const user=account();
      if(!user||!cloud)return false;
      if(owner!==user){reset();owner=user}
      if(pending)return pending;
      if(!force&&Date.now()-lastLoad<(ready?30000:10000))return ready;
      lastLoad=Date.now();
      const request=++generation;
      pending=(async()=>{
        const next=[];
        // Request pages using the same stable ordering for every fetch.
        for(let start=0;;start+=200){
          const {data,error}=await cloud.from(TABLE).select(fields).eq("user_id",user)
            .order("starts_at").order("id").range(start,start+199);
          if(error)throw error;
          next.push(...data);
          if(data.length<200)break;
        }
        if(request!==generation||account()!==user)return false;
        const wasReady=ready;
        ready=true;
        if(JSON.stringify(next)!==JSON.stringify(rows.map(({date,time,...row})=>row)))publish(next);
        else if(!wasReady)onChange();
        return true;
      })().catch(error=>{console.warn("تعذّر تحديث المواعيد الفردية.",error);return false})
        .finally(()=>{if(request===generation)pending=null});
      return pending;
    }
    function renderHome(){
      if(!home)return;
      const next=owner===account()?rows.find(event=>Date.parse(event.starts_at)>Date.now()):null;
      home.hidden=!next;
      if(!next){homeId="";return}
      const key=next.id+"|"+next.revision;
      if(key!==homeId){
        home.innerHTML=`<div class="ev-home-copy"><span>أقرب موعد</span><strong>${escape(next.title)}</strong><small>${escape(dateLabel(next.date))} · ${escape(timeLabel(next.time))}${next.location?" · "+escape(next.location):""}</small></div>
          <div class="ev-home-actions"><span data-event-countdown></span><button type="button" class="ev-light">عرض الموعد</button></div>`;
        home.querySelector("button").onclick=()=>editor(next);
        homeId=key;
      }
      const remaining=Math.max(1,Math.ceil((Date.parse(next.starts_at)-Date.now())/60000));
      const days=Math.floor(remaining/1440),hours=Math.floor(remaining%1440/60),minutes=remaining%60;
      const duration=[[days,"يوم"],[hours,"ساعة"],[minutes,"دقيقة"]].filter(([value])=>value).slice(0,2)
        .map(([value,label])=>numbers.format(value)+" "+label).join(" و");
      const countdown=home.querySelector("[data-event-countdown]");
      if(countdown)countdown.textContent="بعد "+duration;
    }
    function card(event){
      const button=document.createElement("button");
      button.type="button";button.className="ev-card";
      button.innerHTML=`<span><strong>${escape(event.title)}</strong><small>${escape(timeLabel(event.time))}${event.location?" · "+escape(event.location):""}</small></span><span class="ev-tag">موعد</span>`;
      button.onclick=()=>editor(event);
      return button;
    }
    function chooser(addLesson,date,time){
      openDialog("إضافة إلى المواعيد","","<div class='ev-chooser'><button class='ev-light' type='button' data-add-lesson><strong>حصة</strong><small>حصة فردية أو مجموعة</small></button><button class='ev-light' type='button' data-add-event><strong>موعد لمرة واحدة</strong><small>مؤتمر، محاضرة أو اجتماع</small></button></div>");
      document.querySelector("[data-add-lesson]").onclick=()=>{closeDialog();addLesson()};
      document.querySelector("[data-add-event]").onclick=()=>editor(null,date,time);
    }
    function editor(existing,date,time){
      const user=account();
      if(!user||!cloud){
        openDialog("موعد لمرة واحدة","سجّل الدخول لإضافة موعد إلى حسابك.","");
        return;
      }
      const now=localParts(Date.now()+3600000);
      const event=existing||{id:root.crypto.randomUUID(),date:date||now.date,time:time||now.time,reminder_leads:[1440,0]};
      const url=meetingUrl(event.meeting_url);
      openDialog(existing?"تفاصيل الموعد":"موعد لمرة واحدة","يظهر الموعد في جدولك بتوقيت مصر.",`
        <form class="ev-form">
          <label>عنوان الموعد<input name="title" required maxlength="140" placeholder="مثلاً محاضرة عبر الإنترنت" value="${escape(event.title)}"></label>
          <div class="ev-form-grid">
            <label>التاريخ<input type="date" name="date" required value="${escape(event.date)}"></label>
            <label>الساعة بتوقيت مصر<input type="time" name="time" required value="${escape(event.time)}"></label>
          </div>
          <div class="ev-form-grid">
            <label>المكان <span class="ev-optional">اختياري</span><input name="location" maxlength="180" value="${escape(event.location)}"></label>
            <label>الرابط <span class="ev-optional">اختياري</span><input type="url" name="meeting_url" maxlength="1000" placeholder="https://" dir="ltr" value="${escape(url)}"></label>
          </div>
          ${url?`<a class="ev-meeting-link" href="${escape(url)}" target="_blank" rel="noopener noreferrer">فتح الرابط</a>`:""}
          <label>ملاحظات <span class="ev-optional">اختياري</span><textarea name="notes" maxlength="1200" rows="3">${escape(event.notes)}</textarea></label>
          <fieldset><legend>ذكّرني</legend><div class="ev-options">${LEADS.map(([lead,label])=>`<label><input type="checkbox" name="lead" value="${lead}" ${event.reminder_leads.includes(lead)?"checked":""}>${label}</label>`).join("")}</div>
            <p class="ev-help">${escape(notifyLabel)}</p><ul class="ev-preview" aria-label="أوقات التذكير"></ul>
          </fieldset>
          <p class="ev-feedback" role="status"></p>
          <div class="ev-form-actions"><button class="save ev-save" type="submit">حفظ الموعد</button><button class="ev-light" type="button" data-ev-close>إغلاق</button>${existing?'<button class="ev-delete" type="button">حذف الموعد</button>':""}</div>
        </form>`);
      const form=document.querySelector(".ev-form");
      const feedback=form.querySelector(".ev-feedback");
      const preview=form.querySelector(".ev-preview");
      function draft(){
        const data=new FormData(form);
        const date=data.get("date"),time=data.get("time");
        const start=wallTime(date,time);
        const local=start?localParts(start.getTime()):null;
        return {
          title:data.get("title").trim(),starts_at:local?.date===date&&local?.time===time?start.toISOString():undefined,
          location:data.get("location").trim(),meeting_url:data.get("meeting_url").trim(),
          notes:data.get("notes").trim(),reminder_leads:data.getAll("lead").map(Number)
        };
      }
      function updatePreview(){
        const proposed=draft();
        const upcoming=reminders(proposed,Date.now());
        preview.innerHTML=upcoming.map(({lead,label,fireAt})=>{
          const fire=localParts(fireAt);
          return `<li>${escape(label)} · ${escape(dateLabel(fire.date))}، ${escape(timeLabel(fire.time))}</li>`;
        }).join("");
        if(proposed.starts_at&&upcoming.length<proposed.reminder_leads.length)
          preview.insertAdjacentHTML("beforeend","<li>تجاوزنا وقت بعض التذكيرات المحددة.</li>");
      }
      form.addEventListener("input",updatePreview);
      form.querySelector("[data-ev-close]").onclick=()=>closeDialog();
      updatePreview();
      async function mutate(remove=false){
        if(account()!==user||form.dataset.saving)return;
        const data=draft();
        if(!remove){
          if(!data.title||!data.starts_at){feedback.textContent="اكتب عنوانًا واختر تاريخًا ووقتًا صالحين.";return}
          const normalized=meetingUrl(data.meeting_url);
          if(data.meeting_url&&!normalized){feedback.textContent="أدخل رابطًا يبدأ بـ https:// أو http://.";return}
          if(normalized.length>1000){feedback.textContent="الرابط أطول من الحد المسموح.";return}
          data.meeting_url=normalized;
        }
        form.dataset.saving="true";
        const actionButtons=form.querySelectorAll("button");
        actionButtons.forEach(button=>button.disabled=true);
        feedback.textContent=remove?"جارٍ الحذف…":"جارٍ الحفظ…";
        try{
          const table=cloud.from(TABLE);
          let query;
          if(!existing)query=table.upsert({...data,id:event.id,user_id:user},{onConflict:"id",ignoreDuplicates:true});
          else query=(remove?table.delete():table.update(data)).eq("id",event.id).eq("user_id",user).eq("revision",event.revision);
          const {data:row,error}=await query.select(fields).maybeSingle();
          if(error)throw error;
          if(account()!==user)return;
          // A pending read may have started before the write. Refresh again after it settles.
          if(pending)await pending;
          if(account()!==user)return;
          if(!row&&existing){
            await refresh(true);
            feedback.textContent="اتغيّر الموعد من جهاز آخر. افتح تفاصيله من الجدول مرة تانية.";
            return;
          }
          if(row&&owner===user)publish([...rows.filter(item=>item.id!==event.id),...(remove?[]:[row])]);
          if(form.isConnected)closeDialog();
          await refresh(true);
        }catch(error){
          console.warn("تعذّر حفظ الموعد.",error);
          feedback.textContent=remove?"تعذّر حذف الموعد. جرّب مرة تانية.":"تعذّر حفظ الموعد. تحقق من الاتصال وجرّب مرة تانية.";
        }finally{
          delete form.dataset.saving;
          actionButtons.forEach(button=>button.disabled=false);
        }
      }
      form.onsubmit=event=>{event.preventDefault();void mutate()};
      const remove=form.querySelector(".ev-delete");
      if(remove)remove.onclick=()=>{if(root.confirm("تحذف الموعد وتذكيراته؟"))void mutate(true)};
    }
    // حفظ وحذف من غير نافذة (للتصميم الجديد): نفس التحقق ونفس حماية التعديل من جهاز تاني
    async function persist(existing,input,remove=false){
      const user=account();
      if(!user||!cloud)return {ok:false,text:"سجّل الدخول الأول."};
      let data=null;
      if(!remove){
        const date=String(input.date||""),time=String(input.time||"");
        const start=/^\d{4}-\d{2}-\d{2}$/.test(date)&&/^\d{2}:\d{2}$/.test(time)?wallTime(date,time):null;
        const local=start?localParts(start.getTime()):null;
        data={title:String(input.title||"").trim().slice(0,140),starts_at:local&&local.date===date&&local.time===time?start.toISOString():undefined,
          location:String(input.location||"").trim().slice(0,180),meeting_url:String(input.meeting_url||"").trim(),
          notes:String(input.notes||"").trim().slice(0,1200),reminder_leads:LEADS.map(([lead])=>lead).filter(lead=>(input.reminder_leads||[]).includes(lead))};
        if(!data.title||!data.starts_at)return {ok:false,text:"اكتب عنوان واختار تاريخ ووقت صح."};
        const normalized=meetingUrl(data.meeting_url);
        if(data.meeting_url&&!normalized)return {ok:false,text:"الرابط لازم يبدأ بـ https:// أو http://."};
        if(normalized.length>1000)return {ok:false,text:"الرابط أطول من المسموح."};
        data.meeting_url=normalized;
      }
      const id=existing?existing.id:root.crypto.randomUUID();
      try{
        const table=cloud.from(TABLE);
        const query=!existing?table.upsert({...data,id,user_id:user},{onConflict:"id",ignoreDuplicates:true})
          :(remove?table.delete():table.update(data)).eq("id",id).eq("user_id",user).eq("revision",existing.revision);
        const {data:row,error}=await query.select(fields).maybeSingle();
        if(error)throw error;
        if(account()!==user)return {ok:false,text:"الحساب اتغيّر."};
        if(pending)await pending;
        if(!row&&existing){await refresh(true);return {ok:false,stale:true,text:"الموعد اتغيّر من جهاز تاني. افتحه تاني من الجدول."}}
        if(row&&owner===user)publish([...rows.filter(item=>item.id!==id),...(remove?[]:[row])]);
        await refresh(true);
        return {ok:true,id};
      }catch(error){
        console.warn("تعذّر حفظ الموعد.",error);
        return {ok:false,text:remove?"مقدرناش نحذف الموعد، جرّب تاني.":"مقدرناش نحفظ الموعد، اتأكد من النت وجرّب تاني."};
      }
    }
    return {
      reset,refresh,renderHome,chooser,card,editor,
      save:(existing,input)=>persist(existing,input,false),remove:existing=>persist(existing,null,true),
      list:()=>owner===account()?rows.slice():[],
      forDate:date=>owner===account()?byDate.get(date)||[]:[],
      ready:()=>owner===account()&&ready,
      versions(now,until){
        if(owner!==account()||!ready)return {};
        return Object.fromEntries(rows.filter(event=>{
          const at=Date.parse(event.starts_at);
          return at>=now-600000&&at<=until+86400000;
        }).map(event=>[event.id,event.revision]));
      },
      alarms(now,until){
        if(owner!==account()||!ready)return [];
        return rows.flatMap(event=>reminders(event,now).filter(entry=>entry.fireAt<=until).map(({lead,startsAt,fireAt})=>({
          id:`event|${event.id}|${event.revision}|${startsAt}|${lead}`,fireAt,startsAt,lessonId:event.id,
          occurrenceDate:event.date,occurrenceTime:event.time,leadMinutes:lead,
          title:TITLES[lead],lessonName:event.title,body:[timeLabel(event.time),event.location].filter(Boolean).join(" · ")
        })));
      }
    };
  }
  const api={create,localParts,meetingUrl,reminders};
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.MawaeidiEvents=api;
})(typeof window==="undefined"?globalThis:window);
