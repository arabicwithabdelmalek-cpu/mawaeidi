// مواعيدي — عرض الأسبوع.
// جزء من app/ (كان سابقًا app-main.js). تُحمَّل الأجزاء بالترتيب في index.html وتتشارك النطاق العام.
function renderWeek(){
  const list=filtered(),grid=document.getElementById("weekGrid"),legend=document.getElementById("sourceLegend"),anchor=selectedWeekAnchor(),layout=getWeekLayout(list,anchor,weekCancelledOnly),occ=layout.occurrences,tn=todayName();
  const dateByDay=new Map(days.map(day=>[day,weekDateForDay(day,anchor)]));
  const rangeLabel=document.getElementById("weekRangeLabel"),isCurrentWeek=selectedWeekOffset===0;
  if(rangeLabel)rangeLabel.textContent=`${selectedWeekRangeLabel()}${isCurrentWeek?" · الأسبوع الحالي":""}`;
  renderWeekTimeModeChrome();renderWeekDensityChrome();renderWeekSmartSummary(layout.allOccurrences);
  const allButton=document.getElementById("weekAllSessions"),cancelledButton=document.getElementById("weekCancelledSessions");
  for(const [button,active] of [[allButton,!weekCancelledOnly],[cancelledButton,weekCancelledOnly]]){
    button?.classList.toggle("active",active);button?.setAttribute("aria-pressed",String(active));
  }
  const cancellationCount=document.getElementById("weekCancelledCount");
  if(cancellationCount)cancellationCount.textContent=String(layout.allOccurrences.filter(weekOccurrenceCancelled).length);
  window.mawaeidiIPadRenderAgenda?.(occ,date=>weekCancelledOnly?[]:scheduledEvents(date),event=>eventsWorkspace.card(event));
  const nativeWeek=renderNativeWeekChrome();
  if(nativeWeek){
    renderNativeWeekAgenda(occ,anchor,tn);
    grid.replaceChildren();
    grid.removeAttribute("aria-rowcount");grid.removeAttribute("aria-colcount");
    return;
  }
  grid.innerHTML="";grid.classList.toggle("full-day",!weekCancelledOnly&&weekTimeMode==="full");
  grid.classList.remove("density-compact","density-normal","density-comfortable");grid.classList.add(`density-${weekDensity}`);
  const sourceNames=[...new Set(list.map(sourceLabel))].sort((a,b)=>a.localeCompare(b,"ar"));
  legend.innerHTML=sourceNames.length
    ?`<span class="legend-title">الجهة</span>${sourceNames.map(name=>`<span class="source-chip" style="--source-color:${sourceColorFromLabel(name)}"><i class="source-line" aria-hidden="true"></i>${esc(name)}</span>`).join("")}`
    :"";

  const eventSlots=new Map();
  if(!weekCancelledOnly)for(const [day,date] of dateByDay){
    for(const event of scheduledEvents(date)){
      const key=event.time+"|"+day;
      if(!eventSlots.has(key))eventSlots.set(key,[]);
      eventSlots.get(key).push(event);
    }
  }
  const times=eventSlots.size?[...new Set([...layout.times,...[...eventSlots.values()].map(slot=>slot[0].time)])].sort():layout.times;
  grid.classList.toggle("is-empty",!times.length);
  if(!times.length){
    grid.removeAttribute("aria-rowcount");
    grid.removeAttribute("aria-colcount");
    grid.innerHTML=weekCancelledOnly?'<div class="week-empty">لا توجد حصص ملغاة في هذا الأسبوع.</div>':'<div class="week-empty">لا توجد حصص في هذا التصنيف.</div>';
    return;
  }

  grid.setAttribute("aria-rowcount",String(times.length+1));
  grid.setAttribute("aria-colcount",String(days.length+1));
  const head=document.createElement("div");
  head.className="week-grid-row";head.setAttribute("role","row");
  const corner=document.createElement("div");
  corner.className="week-corner";corner.setAttribute("role","columnheader");corner.textContent="الوقت";
  head.appendChild(corner);
  days.forEach(day=>{
    const count=occ.filter(o=>o.day===day&&(weekCancelledOnly||!occurrenceIsInactive(o))).length,date=dateByDay.get(day);
    const cell=document.createElement("div");
    cell.className="week-day-head"+(isCurrentWeek&&day===tn?" today":"");cell.setAttribute("role","columnheader");
    cell.innerHTML=`<span class="count">${count}</span><span class="week-day-label"><span>${day}</span><small>${esc(formatSessionDate(date,true))}</small></span>`;
    head.appendChild(cell);
  });
  grid.appendChild(head);

  if(!weekCancelledOnly&&weekTimeMode==="compact"&&times.length){
    const beforeFirst=shiftedWeekTime(times[0],-60);
    if(beforeFirst)appendWeekGapControl(grid,beforeFirst);
  }

  times.forEach((time,timeIndex)=>{
    const timeLabel=fmt(time);
    const row=document.createElement("div");
    row.className="week-grid-row";row.setAttribute("role","row");row.dataset.weekTime=time;
    const timeCell=document.createElement("div");
    timeCell.className="week-time-label";timeCell.setAttribute("role","rowheader");timeCell.dataset.weekTime=time;timeCell.textContent=timeLabel;
    row.appendChild(timeCell);
    days.forEach(day=>{
      const items=layout.slots.get(`${time}|${day}`)||[];
      const events=eventSlots.get(`${time}|${day}`)||[];
      const slot=document.createElement("div");
      slot.className="week-slot"+(isCurrentWeek&&day===tn?" today":"")+(items.length||events.length?"":" is-empty");
      slot.dataset.weekDay=day;slot.dataset.weekTime=time;slot.dataset.weekDate=dateByDay.get(day);
      slot.setAttribute("role","cell");
      slot.setAttribute("aria-label",`${day}، ${timeLabel}، ${[items.length?items.length+" حصة":"",events.length?events.length+" موعد":""].filter(Boolean).join("، ")||"فارغ"}`);
      slot.ondragover=e=>{if(weekCancelledOnly||!draggedWeekContext)return;e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect="move";slot.classList.add("drag-over")};
      slot.ondragleave=e=>{if(!slot.contains(e.relatedTarget))slot.classList.remove("drag-over")};
      slot.ondrop=e=>{e.preventDefault();slot.classList.remove("drag-over");if(draggedWeekContext)openWeekMoveDialog(draggedWeekContext,day,time)};
      if(!items.length&&!events.length&&!weekCancelledOnly){
        const add=document.createElement("button");
        add.type="button";
        add.className="quick-add-slot";
        add.setAttribute("aria-label",`إضافة حصة يوم ${day} الساعة ${timeLabel}`);
        add.innerHTML='<span><b aria-hidden="true">＋</b> إضافة</span>';
        add.onclick=()=>openQuickAdd(day,time);
        slot.appendChild(add);
      }
      events.forEach(event=>slot.appendChild(eventsWorkspace.card(event)));
      items.forEach(o=>{
        const l=o.lesson,kind=l.type==="teach"?"أُدرِّس":"أدرس",src=sourceLabel(l),srcColor=sourceColor(l);
        const details=[`${l.duration} دقيقة`,o.subject||l.subject,l.platform].filter(Boolean).map(esc).join(" · ");
        const studentTime=studentTimeInline(o);
        const card=document.createElement("article");
        card.className=`week-card ${l.type}${occurrenceIsInactive(o)?" session-inactive":""}${weekOccurrenceCancelled(o)?" week-card-cancelled":""}`;card.style.setProperty("--source-color",srcColor);
        card.setAttribute("role","button");card.setAttribute("tabindex","0");
        card.setAttribute("aria-label",`${kind}: ${l.name||"بدون اسم"}، ${day} ${timeLabel}، ${src}`);
        card.innerHTML=`
          <div class="week-card-top">
            <span class="week-kind ${l.type}">${kind}</span>
            <div class="week-card-tools">
              <button type="button" class="icon-btn week-move-btn" title="نقل الموعد" aria-label="نقل الموعد">↔</button>
              <button type="button" class="icon-btn week-copy-btn" title="نسخ" aria-label="نسخ الحصة">⧉</button>
            </div>
          </div>
          <div class="week-name">${esc(l.name||"بدون اسم")}</div>
          <div class="week-meta">${details}</div>
          ${studentTime?`<div class="week-student-time">${esc(studentTime)}</div>`:""}
          <div class="week-status-row${o.kind==="replacement"?" is-replacement":""}"><div class="week-source"><i class="source-line" aria-hidden="true"></i>${esc(src)}</div>${sessionStatusButtonMarkup(o)}</div>`;
        const moveContext={lessonId:l.id,date:o.date,time:o.time,day:o.day,kind:o.kind||"base",recordId:o.recordId||""};
        card.onclick=()=>openEdit(l.id);
        card.onkeydown=e=>{if(e.target===card&&(e.key==="Enter"||e.key===" ")){e.preventDefault();openEdit(l.id)}};
        if(!occurrenceIsInactive(o)){
          card.draggable=true;card.setAttribute("aria-grabbed","false");
          card.ondragstart=e=>{draggedWeekContext=moveContext;card.classList.add("dragging");card.setAttribute("aria-grabbed","true");if(e.dataTransfer){e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",JSON.stringify(moveContext))}};
          card.ondragend=()=>{draggedWeekContext=null;card.classList.remove("dragging");card.setAttribute("aria-grabbed","false");document.querySelectorAll(".week-slot.drag-over").forEach(item=>item.classList.remove("drag-over"))};
        }
        card.querySelector(".week-copy-btn").onclick=e=>{e.stopPropagation();copyLessonById(l.id)};
        card.querySelector(".week-move-btn").onclick=e=>{e.stopPropagation();openWeekMoveDialog(moveContext,o.day,o.time)};
        slot.appendChild(card);
      });
      row.appendChild(slot);
    });
    grid.appendChild(row);
    if(!weekCancelledOnly&&weekTimeMode==="compact"){
      const candidate=shiftedWeekTime(time,60),nextTime=times[timeIndex+1]||null;
      if(candidate&&(!nextTime||mins(candidate)<mins(nextTime)))appendWeekGapControl(grid,candidate);
    }
  });
}
