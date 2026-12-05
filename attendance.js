(function installAttendance(root){
  "use strict";
  const model = root.MawaeidiAttendanceModel;
  const groupsTable = "mawaeidi_attendance_groups";
  const sessionsTable = "mawaeidi_attendance_sessions";
  const number = new Intl.NumberFormat("ar-EG");
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char =>
    ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[char]);

  function create({view, cloud, account, lessons, today, bounds, monthLabel, dateLabel, timeLabel, openDialog, closeDialog, openSchedule, addGroup}){
    const doc = view.ownerDocument;
    const month = view.querySelector("#attendanceMonth");
    const groupSelect = view.querySelector("#attendanceGroup");
    const panel = view.querySelector("#attendanceContent");
    const status = view.querySelector("#attendanceStatus");
    const exports = [...view.querySelectorAll("[data-attendance-export]")];
    let owner = null, sequence = 0, report = null, editor = null;

    function reset(){
      sequence++;
      owner = null;
      report = null;
      editor = null;
      status.textContent = "";
      month.value = "";
      groupSelect.replaceChildren();
      panel.replaceChildren();
      panel.removeAttribute("aria-busy");
      exports.forEach(button => button.disabled = true);
    }

    async function configuration(userId, lessonId){
      const {data, error} = await cloud.from(groupsTable).select("active_since")
        .eq("user_id", userId).eq("lesson_id", lessonId).maybeSingle();
      if(error) throw error;
      return Boolean(data?.active_since);
    }

    async function savedSessions(userId, groupId, lesson, start, end){
      const origins = [...new Set((lesson?.sessionRecords || [])
        .filter(record => record.kind === "replacement" && record.date >= start && record.date <= end)
        .map(record => record.sourceDate))];
      const filters = [
        `and(source_date.gte.${start},source_date.lte.${end})`,
        `and(session_date.gte.${start},session_date.lte.${end})`
      ];
      if(origins.length) filters.push(`source_date.in.(${origins.join(",")})`);
      const records = [];
      const pageSize = 200;
      for(let offset = 0; ; offset += pageSize){
        const {data, error} = await cloud.from(sessionsTable)
          .select("source_date,source_time,session_date,session_time,topic,students,revision")
          .eq("user_id", userId).eq("lesson_id", groupId).or(filters.join(","))
          .order("source_date").order("source_time").range(offset, offset + pageSize - 1);
        if(error) throw error;
        records.push(...data);
        if(data.length < pageSize) return records;
      }
    }

    async function refresh(){
      if(view.hidden) return;
      const userId = account();
      if(owner !== userId) reset();
      if(!userId) return;
      owner = userId;
      const request = ++sequence;
      const isCurrent = () => request === sequence && owner === account() && !view.hidden;
      if(!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month.value)) month.value = today().slice(0,7);
      const selectedMonth = month.value;
      const {start, end} = bounds(selectedMonth);
      const selectedGroup = groupSelect.value;
      status.textContent = "جارٍ تحميل الكشف…";
      panel.setAttribute("aria-busy", "true");
      exports.forEach(button => button.disabled = true);
      try{
        const {data, error} = await cloud.from(groupsTable).select("lesson_id,name,active_since")
          .eq("user_id", userId).order("name");
        if(error) throw error;
        if(!isCurrent()) return;
        const currentLessons = new Map(lessons().map(lesson => [lesson.id, lesson]));
        groupSelect.replaceChildren(...data.map(group => new Option(
          currentLessons.get(group.lesson_id)?.name || group.name, group.lesson_id
        )));
        const group = data.find(item => item.lesson_id === selectedGroup) || data[0];
        groupSelect.disabled = !group;
        if(!group){
          report = null;
          panel.innerHTML = '<div class="attendance-empty"><h3>ابدأ بمجموعة</h3><p>فعّل الحضور والغياب عند إضافة حصة مجموعة أو تعديلها من المواعيد.</p><div><button type="button" data-attendance-action="new-group" class="btn primary">إضافة حصة مجموعة</button> <button type="button" data-attendance-action="schedule" class="btn">فتح المواعيد</button></div></div>';
          return;
        }
        groupSelect.value = group.lesson_id;
        const lesson = currentLessons.get(group.lesson_id);
        const records = await savedSessions(userId, group.lesson_id, lesson, start, end);
        if(!isCurrent()) return;
        const sessions = model.monthlySessions({group, lesson, records, start, end});
        const totals = model.summarize(sessions, today());
        report = {group, name:lesson?.name || group.name, period:selectedMonth, sessions, totals, active:Boolean(group.active_since && lesson?.studentType === "group" && lesson?.type === "teach")};
        renderReport(report);
        exports.forEach(button => button.disabled = !sessions.length);
      }catch(error){
        if(!isCurrent()) return;
        console.error("تعذّر تحميل كشف الحضور.", error);
        report = null;
        panel.innerHTML = '<div class="attendance-empty"><p>تعذّر تحميل كشف الحضور. حاول مرة أخرى.</p><button type="button" data-attendance-action="refresh" class="btn">إعادة المحاولة</button></div>';
      }finally{
        if(isCurrent()){
          status.textContent = "";
          panel.removeAttribute("aria-busy");
        }
      }
    }

    function studentSummary(totals){
      if(!totals.students.length) return "";
      const students = totals.students.map(student => `<tr><th scope="row">${escape(student.name)}</th>${Object.keys(model.statuses).map(key => `<td>${number.format(student[key])}</td>`).join("")}</tr>`).join("");
      return `<table class="attendance-students"><thead><tr><th scope="col">الطالب</th><th scope="col">حضور</th><th scope="col">غياب بعذر</th><th scope="col">غياب بدون عذر</th></tr></thead><tbody>${students}</tbody></table>`;
    }

    function sessionLabel(session){
      if(session.cancelled) return "ملغاة";
      const marked = session.students.filter(student => Object.hasOwn(model.statuses, student.status)).length;
      if(marked && marked === session.students.length) return "مكتمل";
      if(marked) return "مُسجّل جزئيًا";
      return session.date > today() ? "قادمة" : "لم يُسجّل";
    }

    function renderReport({sessions, totals, active}){
      const chart = Object.entries(model.statuses).map(([key, label]) => `<li class="attendance-${key}"><span>${label}</span><strong>${number.format(totals[key])}</strong><progress max="${Math.max(1, totals.present + totals.excused + totals.absent)}" value="${totals[key]}" aria-label="${label}"></progress></li>`).join("");
      const entries = sessions.map(session => `<li class="attendance-session">
        <div><strong>${escape(dateLabel(session.date))}</strong><span>${escape(timeLabel(session.time))} · ${sessionLabel(session)}</span>${session.topic ? `<p>${escape(session.topic)}</p>` : ""}</div>
        ${session.cancelled ? "" : `<button type="button" class="btn" data-attendance-session="${escape(session.id)}">${session.revision ? "فتح الكشف" : "تسجيل الحضور"}</button>`}
      </li>`).join("");
      panel.innerHTML = `
        ${active ? "" : '<p class="attendance-archive-note">التسجيل متوقف لهذه المجموعة. الكشوف المحفوظة متاحة هنا.</p>'}
        <div class="attendance-overview">
          <section class="attendance-card"><h3>ملخص الشهر</h3><dl class="attendance-metrics">
            <div><dt>نسبة الحضور</dt><dd>${totals.rate === null ? "—" : number.format(totals.rate) + "٪"}</dd></div>
            <div><dt>كشوف مكتملة</dt><dd>${number.format(totals.complete)}</dd></div>
            <div><dt>بانتظار التسجيل</dt><dd>${number.format(totals.pending)}</dd></div>
            <div><dt>حصص ملغاة</dt><dd>${number.format(totals.cancelled)}</dd></div>
          </dl></section>
          <section class="attendance-card"><h3>توزيع الحضور والغياب</h3><ul class="attendance-chart">${chart}</ul></section>
        </div>
        <section class="attendance-card"><h3>حصص الشهر</h3>${sessions.length ? `<ul class="attendance-sessions">${entries}</ul>` : '<p class="attendance-muted">لا توجد حصص في هذا الشهر.</p>'}</section>
        ${totals.students.length ? `<section class="attendance-card"><h3>ملخص الطلاب</h3>${studentSummary(totals)}</section>` : ""}`;
    }

    function openEditor(session){
      const userId = account();
      if(!userId || userId !== owner || !report || session.cancelled) return;
      editor = {userId, groupId:report.group.lesson_id, session};
      const options = student => '<option value="">لم يُسجّل</option>' + Object.entries(model.statuses)
        .map(([key,label]) => `<option value="${key}"${student.status === key ? " selected" : ""}>${label}</option>`).join("");
      const rows = session.students.map((student,index) => `<div class="attendance-editor-row">
        <label for="attendanceStudent${index}">${escape(student.name)}</label><select id="attendanceStudent${index}" data-student-status>${options(student)}</select>
        <input data-student-note aria-label="ملاحظة عن ${escape(student.name)}" placeholder="ملاحظة اختيارية" value="${escape(student.note)}" maxlength="500">
      </div>`).join("");
      openDialog("تسجيل الحضور", `${report.name} · ${dateLabel(session.date)} · ${timeLabel(session.time)}`,
        `<form class="attendance-editor" id="attendanceEditor">
          <label for="attendanceTopic">ماذا درسنا؟</label><textarea id="attendanceTopic" name="topic" rows="3" maxlength="2000">${escape(session.topic)}</textarea>
          <div class="attendance-editor-toolbar"><h3>كشف الطلاب</h3><button type="button" class="btn" data-mark-present>الكل حاضر</button></div>
          ${rows}
          <p class="attendance-save-status" role="status"></p>
          <div class="quick-actions"><button type="submit" class="save">حفظ الكشف</button></div>
        </form>`);
      const form = doc.getElementById("attendanceEditor");
      form.querySelector("[data-mark-present]").addEventListener("click", () => {
        form.querySelectorAll("[data-student-status]").forEach(input => input.value = "present");
      });
      form.addEventListener("submit", event => {
        event.preventDefault();
        saveEditor(form, editor);
      });
    }

    async function saveEditor(form, context){
      if(!context || context.userId !== account() || !form.isConnected) return;
      const {session, userId, groupId} = context;
      const feedback = form.querySelector(".attendance-save-status");
      const button = form.querySelector('[type="submit"]');
      const levels = form.querySelectorAll("[data-student-status]");
      const notes = form.querySelectorAll("[data-student-note]");
      const students = session.students.map((student,index) => ({...student, status:levels[index].value, note:notes[index].value.trim()}));
      const topic = form.elements.topic.value.trim();
      if(!topic && !students.some(student => student.status || student.note) && !session.revision){
        feedback.textContent = "أضف حالة طالب أو ملاحظة أو محتوى الحصة قبل الحفظ.";
        return;
      }
      button.disabled = true;
      feedback.textContent = "جارٍ الحفظ…";
      const values = {session_date:session.date,session_time:session.time,topic,students,revision:session.revision + 1};
      try{
        const table = cloud.from(sessionsTable);
        const query = session.revision
          ? table.update(values).eq("user_id", userId).eq("lesson_id", groupId).eq("source_date", session.sourceDate)
              .eq("source_time", session.sourceTime).eq("revision", session.revision)
          : table.insert({...values,user_id:userId,lesson_id:groupId,source_date:session.sourceDate,source_time:session.sourceTime});
        const {data,error} = await query.select("revision").maybeSingle();
        if(context !== editor || account() !== userId || !form.isConnected) return;
        if(error?.code === "23505" || (!error && !data)){
          feedback.textContent = "اتغيّر الكشف من جهاز آخر. انسخ أي ملاحظات جديدة، ثم أغلق الكشف وحدّثه قبل الحفظ.";
          refresh();
          return;
        }
        if(error) throw error;
        editor = null;
        closeDialog();
        refresh();
      }catch(error){
        if(!form.isConnected || account() !== userId) return;
        console.error("تعذّر حفظ كشف الحضور.", error);
        feedback.textContent = "تعذّر تأكيد الحفظ. تحقق من الاتصال ثم حاول مرة أخرى.";
      }finally{
        button.disabled = false;
      }
    }

    function reportDocument(data, includeNotes){
      const details = data.sessions.map(session => `<section><h2>${escape(dateLabel(session.date))} · ${escape(timeLabel(session.time))}</h2>
        <p class="status">${sessionLabel(session)}</p>
        ${session.topic ? `<p class="topic"><strong>ما دُرس في الحصة</strong><br>${escape(session.topic)}</p>` : ""}
        ${session.cancelled ? "" : `<table><thead><tr><th scope="col">الطالب</th><th scope="col">الحالة</th>${includeNotes ? '<th scope="col">الملاحظة</th>' : ""}</tr></thead>
        <tbody>${session.students.map(student => `<tr><th scope="row">${escape(student.name)}</th><td>${Object.hasOwn(model.statuses, student.status) ? model.statuses[student.status] : "لم يُسجّل"}</td>${includeNotes ? `<td class="topic">${escape(student.note) || "—"}</td>` : ""}</tr>`).join("")}</tbody></table>`}
        </section>`).join("");
      return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>تقرير الحضور والغياب · ${escape(data.name)} · ${escape(monthLabel(data.period))}</title>
        <style>
          :root{color:#1d2e3a;background:#edf3f6;font:16px/1.7 Tahoma,"Segoe UI",Arial,sans-serif}
          body{max-width:760px;margin:24px auto;padding:24px;background:#fff}
          header{border-top:4px solid #2f5d7c;border-bottom:1px solid #d7e1e7;padding:12px 0;margin-bottom:20px}
          h1,h2,p{margin:0 0 8px;overflow-wrap:anywhere}h1{font-size:1.65rem}h2{font-size:1.12rem}
          section{margin:20px 0}table{width:100%;border-collapse:collapse;table-layout:fixed}
          th,td{padding:6px 8px;border-bottom:1px solid #d7e1e7;text-align:right;vertical-align:top;overflow-wrap:anywhere}
          thead{background:#edf3f6}.topic{white-space:pre-wrap}.status{color:#526775}
          @media(max-width:520px){body{margin:0;padding:12px}table{font-size:.88rem}}
          @page{size:A4;margin:14mm}
          @media print{:root,body{background:white}body{margin:0;padding:0}h2{break-after:avoid}tr{break-inside:avoid}thead{display:table-header-group}}
        </style></head><body><header><h1>تقرير الحضور والغياب</h1><p>${escape(data.name)} · ${escape(monthLabel(data.period))} · توقيت مصر</p></header>
        <section><h2>ملخص الطلاب</h2>${studentSummary(data.totals) || "<p>لا توجد حالات حضور مسجّلة.</p>"}</section>${details}</body></html>`;
    }

    function exportReport(mode){
      if(!report || account() !== owner || !report.sessions.length) return;
      const markup = reportDocument(report, view.querySelector("#attendanceIncludeNotes").checked);
      if(mode === "html"){
        const title = report.name.replace(/[\\/:*?"<>|]/g,"-").slice(0,65);
        root.MawaeidiBackup.download(new Blob([markup],{type:"text/html;charset=utf-8"}), `الحضور-${title}-${report.period}.html`);
        return;
      }
      const printWindow = root.open("", "_blank");
      if(!printWindow){
        status.textContent = "اسمح بفتح نافذة للطباعة ثم أعد المحاولة.";
        return;
      }
      printWindow.opener = null;
      printWindow.document.open();
      printWindow.document.write(markup);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }

    function shiftMonth(increment){
      const date = new Date(bounds(month.value).start + "T12:00:00Z");
      date.setUTCMonth(date.getUTCMonth() + increment);
      const period = date.toISOString().slice(0,7);
      if(period < month.min || period > month.max) return;
      month.value = period;
      refresh();
    }

    month.addEventListener("change", refresh);
    groupSelect.addEventListener("change", refresh);
    view.addEventListener("click", event => {
      const button = event.target.closest("button");
      if(!button) return;
      if(button.dataset.attendanceExport) exportReport(button.dataset.attendanceExport);
      if(button.dataset.attendanceMonth) shiftMonth(Number(button.dataset.attendanceMonth));
      if(button.dataset.attendanceAction === "schedule") openSchedule();
      if(button.dataset.attendanceAction === "new-group") addGroup();
      if(button.dataset.attendanceAction === "refresh") refresh();
      const session = report?.sessions.find(item => item.id === button.dataset.attendanceSession);
      if(session && panel.getAttribute("aria-busy") !== "true") openEditor(session);
    });
    return {reset, refresh, configuration};
  }
  root.MawaeidiAttendance = Object.freeze({create});
})(window);
