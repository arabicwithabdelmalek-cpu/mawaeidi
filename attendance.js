(function installAttendance(root){
  "use strict";
  const model = root.MawaeidiAttendanceModel;
  const groupsTable = "mawaeidi_attendance_groups";
  const sessionsTable = "mawaeidi_attendance_sessions";
  const number = new Intl.NumberFormat("ar-EG");
  const shortDate = new Intl.DateTimeFormat("ar-EG", {day:"numeric",month:"numeric",timeZone:"UTC"});
  const stateEntries = Object.entries(model.statuses);
  const percent = value => value === null ? "—" : number.format(value) + "٪";
  const share = (value, count) => count ? value / count * 100 : 0;
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char =>
    ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[char]);

  function create({view, cloud, account, lessons, today, bounds, monthLabel, dateLabel, timeLabel, openDialog, closeDialog, openSchedule, openStatus, addGroup}){
    const doc = view.ownerDocument;
    const month = view.querySelector("#attendanceMonth");
    const heading = view.querySelector("#attendanceHeading");
    const intro = view.querySelector("#attendanceIntro");
    const back = view.querySelector("[data-attendance-action='groups']");
    const filters = view.querySelector("#attendanceFilters");
    const exportPanel = view.querySelector("#attendanceExports");
    const panel = view.querySelector("#attendanceContent");
    const status = view.querySelector("#attendanceStatus");
    const exports = [...view.querySelectorAll("[data-attendance-export]")];
    let owner = null, sequence = 0, report = null, editor = null, selectedGroup = "";

    function showHeading(name=""){
      heading.textContent = name || "الحضور والغياب";
      intro.textContent = name ? "كشف الحضور الشهري" : "اختَر مجموعة لفتح كشف الحضور.";
      back.hidden = filters.hidden = exportPanel.hidden = !name;
    }

    function open(){
      selectedGroup = "";
      report = null;
      month.value = "";
      showHeading();
      panel.replaceChildren();
      refresh();
    }

    function reset(){
      sequence++;
      owner = null;
      report = null;
      editor = null;
      status.textContent = "";
      month.value = "";
      selectedGroup = "";
      showHeading();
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

    async function refresh({focusHeading=false, focusGroup=""}={}){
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
      status.textContent = selectedGroup ? "جارٍ تحميل الكشف…" : "جارٍ تحميل المجموعات…";
      panel.setAttribute("aria-busy", "true");
      exports.forEach(button => button.disabled = true);
      try{
        const {data, error} = await cloud.from(groupsTable).select("lesson_id,name,active_since")
          .eq("user_id", userId).order("name");
        if(error) throw error;
        if(!isCurrent()) return;
        const currentLessons = new Map(lessons().map(lesson => [lesson.id, lesson]));
        const group = data.find(item => item.lesson_id === selectedGroup);
        if(!group){
          selectedGroup = "";
          report = null;
          showHeading();
          if(!data.length){
            panel.innerHTML = '<div class="attendance-empty"><h3>ابدأ بمجموعة</h3><p>فعّل الحضور والغياب عند إضافة حصة مجموعة أو تعديلها من المواعيد.</p><div class="attendance-empty-actions"><button type="button" data-attendance-action="new-group" class="attendance-button attendance-button-primary">إضافة حصة مجموعة</button><button type="button" data-attendance-action="schedule" class="attendance-button">فتح المواعيد</button></div></div>';
            return;
          }
          renderGroups(data, currentLessons);
          if(focusGroup){
            const card = [...panel.querySelectorAll("[data-attendance-group]")].find(button => button.dataset.attendanceGroup === focusGroup);
            (card || heading).focus();
          }
          return;
        }
        const lesson = currentLessons.get(group.lesson_id);
        showHeading(lesson?.name || group.name);
        if(focusHeading) heading.focus();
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
        panel.innerHTML = '<div class="attendance-empty"><p>تعذّر تحميل بيانات الحضور. حاول مرة أخرى.</p><button type="button" data-attendance-action="refresh" class="attendance-button">إعادة المحاولة</button></div>';
      }finally{
        if(isCurrent()){
          status.textContent = "";
          panel.removeAttribute("aria-busy");
        }
      }
    }

    function renderGroups(groups, currentLessons){
      const ordered = groups.slice().sort((a,b) => Number(Boolean(b.active_since && currentLessons.has(b.lesson_id))) - Number(Boolean(a.active_since && currentLessons.has(a.lesson_id))));
      const cards = ordered.map(group => {
        const lesson = currentLessons.get(group.lesson_id);
        const active = Boolean(group.active_since && lesson?.studentType === "group" && lesson?.type === "teach");
        const name = escape(lesson?.name || group.name);
        const count = lesson?.studentType === "group" ? model.studentNames(lesson.groupStudents).length : null;
        const days = [...new Set((lesson?.schedules || []).map(entry => entry.day))];
        const schedule = days.length > 3 ? days.slice(0,3).join("، ") + " +" + number.format(days.length - 3) : days.join("، ");
        return `<li><button type="button" class="attendance-group-card" data-attendance-group="${escape(group.lesson_id)}">
          <span class="attendance-group-top">
            ${count === null ? '<span></span>' : `<span class="attendance-group-count">${number.format(count)} طالب</span>`}
            <span class="attendance-chip ${active ? "attendance-complete" : ""}">${active ? "التسجيل مفعّل" : "أرشيف"}</span>
          </span>
          <strong>${name}</strong>
          ${active && schedule ? `<span class="attendance-group-schedule">${escape(schedule)}</span>` : ""}
          <span class="attendance-group-link">عرض كشف الحضور <span aria-hidden="true">‹</span></span>
        </button></li>`;
      }).join("");
      panel.innerHTML = `<ul class="attendance-groups" aria-label="المجموعات">${cards}</ul>`;
    }

    function studentSummary(totals){
      if(!totals.students.length) return "";
      const students = totals.students.map(student => `<tr><th scope="row">${escape(student.name)}</th>${stateEntries.map(([key]) => `<td class="attendance-${key}">${number.format(student[key])}</td>`).join("")}</tr>`).join("");
      return `<table class="attendance-students"><thead><tr><th scope="col">الطالب</th><th scope="col">حضور</th><th scope="col">غياب بعذر</th><th scope="col">غياب دون عذر</th></tr></thead><tbody>${students}</tbody></table>`;
    }

    function sessionState(session, counts = model.sessionCounts(session)){
      if(session.cancelled) return ["cancelled",session.status === "cancelled_counted" ? "إلغاء متأخر" : "ملغاة"];
      if(!counts.unrecorded && session.students.length) return ["complete","مكتمل"];
      if(counts.unrecorded < session.students.length) return ["partial","مُسجّل جزئيًا"];
      return session.date > today() ? ["upcoming","قادمة"] : ["pending","لم يُسجّل"];
    }

    function sessionBadge(session){
      const [variant,label] = sessionState(session);
      return `<span class="attendance-chip attendance-${variant}">${label}</span>`;
    }

    function headlineMetrics(totals){
      const items = [
        ["نسبة الحضور",percent(totals.rate)],
        ["كشوف مكتملة",number.format(totals.complete)],
        ["بانتظار التسجيل",number.format(totals.pending)],
        ["حصص ملغاة",number.format(totals.cancelled)]
      ];
      return `<dl class="attendance-metrics">${items.map(([label,value]) => `<div class="attendance-metric"><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
    }

    function distribution(totals){
      const count = totals.present + totals.excused + totals.absent;
      const segments = stateEntries.filter(([key]) => totals[key] > 0).map(([key]) =>
        `<span class="attendance-${key}" style="--part:${share(totals[key],count)}%"></span>`).join("");
      const legend = stateEntries.map(([key,label]) => `<li class="attendance-${key}"><i class="attendance-key" aria-hidden="true"></i><span>${label}</span><strong>${number.format(totals[key])}</strong></li>`).join("");
      return `<div class="attendance-distribution">
        <div class="attendance-distribution-total"><strong>${number.format(count)}</strong><span>حالة مسجّلة</span></div>
        <div class="attendance-composition" aria-hidden="true">${segments}</div>
        <ul class="attendance-legend">${legend}</ul>
      </div>`;
    }

    function attendanceTrend(sessions){
      const recorded = sessions.filter(session => !session.cancelled).map(session => ({session, counts:model.sessionCounts(session)}))
        .filter(({session,counts}) => counts.unrecorded < session.students.length);
      if(!recorded.length) return '<p class="attendance-chart-empty">هيظهر الرسم بعد تسجيل حضور أول حصة.</p>';
      const columns = recorded.map(({session,counts}) => {
        const count = session.students.length;
        const parts = stateEntries.slice().reverse().map(([key]) => `<i class="attendance-${key}" style="--part:${share(counts[key],count)}%"></i>`).join("");
        const values = stateEntries.map(([key,label]) => `${label} ${number.format(counts[key])}`);
        values.push(`لم يُسجّل ${number.format(counts.unrecorded)}`);
        const label = `${dateLabel(session.date)}، ${timeLabel(session.time)}، ${values.join("، ")}`;
        const date = shortDate.format(new Date(session.date + "T12:00:00Z"));
        return `<button type="button" class="attendance-column" data-attendance-session="${escape(session.id)}" aria-label="${escape(label)}" title="${escape(label)}">
          <span class="attendance-bars" aria-hidden="true">${parts}</span><span class="attendance-column-date" aria-hidden="true">${date}</span>
        </button>`;
      }).join("");
      return `<div class="attendance-trend">
        <div class="attendance-axis" aria-hidden="true"><span>١٠٠٪</span><span>٥٠٪</span><span>٠٪</span></div>
        <div class="attendance-columns">${columns}</div>
      </div>`;
    }

    function renderReport({sessions, totals, active}){
      const entries = sessions.map(session => `<li class="attendance-session">
        <div class="attendance-session-main">
          <div class="attendance-session-title"><strong>${escape(dateLabel(session.date))}</strong><span class="attendance-session-time">${escape(timeLabel(session.time))}</span>${sessionBadge(session)}</div>
          ${session.topic ? `<p>${escape(session.topic)}</p>` : ""}
        </div>
        <div class="attendance-session-actions">
          ${session.cancelled ? "" : `<button type="button" class="attendance-button" data-attendance-session="${escape(session.id)}">${session.revision ? "فتح الكشف" : "تسجيل الحضور"}</button>`}
          ${session.schedule ? `<button type="button" class="attendance-cancel-button" data-attendance-status="${escape(session.id)}">${session.cancelled ? "تعديل الحالة" : "إلغاء الحصة"}</button>` : ""}
        </div>
      </li>`).join("");
      panel.innerHTML = `
        ${active ? "" : '<p class="attendance-archive-note">التسجيل متوقف لهذه المجموعة. الكشوف المحفوظة متاحة هنا.</p>'}
        ${headlineMetrics(totals)}
        <div class="attendance-charts">
          <section class="attendance-card">
            <div class="attendance-card-title"><h3>توزيع الحضور والغياب</h3><p>من الحالات المسجّلة هذا الشهر</p></div>
            ${distribution(totals)}
          </section>
          <section class="attendance-card">
            <div class="attendance-card-title"><h3>الحضور حسب الحصة</h3>
              ${totals.rate !== null ? '<p>اضغط على العمود لفتح الكشف. الجزء الرمادي يعني حالات لم تُسجّل في الحصة.</p>' : ""}
            </div>
            ${attendanceTrend(sessions)}
          </section>
        </div>
        <section class="attendance-card"><div class="attendance-card-title"><h3>حصص الشهر</h3></div>${sessions.length ? `<ul class="attendance-sessions">${entries}</ul>` : '<p class="attendance-muted">لا توجد حصص في هذا الشهر.</p>'}</section>
        ${totals.students.length ? `<section class="attendance-card"><div class="attendance-card-title"><h3>ملخص الطلاب</h3></div>${studentSummary(totals)}</section>` : ""}`;
    }

    function openEditor(session){
      const userId = account();
      if(!userId || userId !== owner || !report || session.cancelled) return;
      editor = {userId, groupId:report.group.lesson_id, session};
      const options = student => '<option value="">لم يُسجّل</option>' + Object.entries(model.statuses)
        .map(([key,label]) => `<option value="${key}"${student.status === key ? " selected" : ""}>${label}</option>`).join("");
      const rows = session.students.map((student,index) => `<div class="attendance-editor-row">
        <label for="attendanceStudent${index}">${escape(student.name)}</label><select id="attendanceStudent${index}" data-student-status data-level="${Object.hasOwn(model.statuses, student.status) ? student.status : ""}">${options(student)}</select>
        <input data-student-note aria-label="ملاحظة عن ${escape(student.name)}" placeholder="ملاحظة اختيارية" value="${escape(student.note)}" maxlength="500">
      </div>`).join("");
      openDialog("تسجيل الحضور", `${report.name} · ${dateLabel(session.date)} · ${timeLabel(session.time)}`,
        `<form class="attendance-editor" id="attendanceEditor">
          <label for="attendanceTopic">ماذا درسنا؟</label><textarea id="attendanceTopic" name="topic" rows="3" maxlength="2000">${escape(session.topic)}</textarea>
          <div class="attendance-editor-toolbar"><h3>كشف الطلاب</h3><button type="button" class="attendance-button" data-mark-present>الكل حاضر</button></div>
          ${rows}
          <p class="attendance-save-status" role="status"></p>
          <div class="attendance-editor-actions"><button type="submit" class="attendance-button attendance-button-primary">حفظ الكشف</button></div>
        </form>`);
      const form = doc.getElementById("attendanceEditor");
      form.addEventListener("change", event => {
        if(event.target.hasAttribute("data-student-status")) event.target.dataset.level = event.target.value;
      });
      form.querySelector("[data-mark-present]").addEventListener("click", () => {
        form.querySelectorAll("[data-student-status]").forEach(input => {
          input.value = "present";
          input.dataset.level = "present";
        });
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
      const title = escape(data.name);
      const period = escape(monthLabel(data.period));
      const details = data.sessions.map(session => {
        const rows = session.students.map(student => {
          const key = Object.hasOwn(model.statuses, student.status) ? student.status : "pending";
          return `<tr><th scope="row">${escape(student.name)}</th><td><span class="attendance-chip attendance-${key}">${model.statuses[key] || "لم يُسجّل"}</span></td>${includeNotes ? `<td class="topic">${escape(student.note) || "—"}</td>` : ""}</tr>`;
        }).join("");
        return `<section class="report-session">
          <div class="report-session-heading">
            <h3>${escape(dateLabel(session.date))} <span>· ${escape(timeLabel(session.time))}</span></h3>
            ${sessionBadge(session)}
          </div>
          ${session.topic ? `<p class="report-topic"><strong>ما دُرس في الحصة</strong><span class="topic">${escape(session.topic)}</span></p>` : ""}
          ${session.cancelled ? "" : `<table class="report-session-students">
            <thead><tr><th scope="col">الطالب</th><th scope="col">الحالة</th>${includeNotes ? '<th scope="col">الملاحظة</th>' : ""}</tr></thead><tbody>${rows}</tbody>
          </table>`}
        </section>`;
      }).join("");
      return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>تقرير الحضور والغياب · ${title} · ${period}</title>
        <style>
          :root{
            --ink:#1c2e3a;--muted:#526773;--primary:#2f5d7c;--strong:#1c4158;--line:#d5e0e6;--soft:#f2f6f8;--blue:#e8f1f6;
            --att-green:#31756c;--att-amber:#a87836;--att-red:#985468;--att-empty:#ecf2f5;
            background:var(--soft); color:var(--ink); font:15px/1.65 "Cairo","Segoe UI",Tahoma,Arial,sans-serif;
          }
          *{box-sizing:border-box}
          body{max-width:920px;margin:24px auto;padding:0 14px}
          main{background:#fff;border:1px solid var(--line);border-radius:12px;padding:28px 34px}
          h1,h2,h3,p{margin:0;overflow-wrap:anywhere}
          h2{font-size:1.2rem;color:var(--strong);margin-block-end:8px;line-height:1.5}
          .report-header{padding:13px 0 14px;border-block-start:4px solid var(--primary);border-block-end:1px solid var(--line);margin-block-end:16px}
          .report-header h1{font-size:clamp(22px,5vw,31px);line-height:1.4;color:var(--strong)}
          .report-masthead{display:flex;justify-content:space-between;align-items:baseline;gap:8px 16px;flex-wrap:wrap}
          .report-brand{color:var(--primary);font-size:1.1rem;font-weight:800}
          .report-group{font-weight:800;font-size:1.16rem;margin-block-start:4px;color:var(--ink)}
          .report-period{color:var(--muted);font-size:.95rem;display:flex;flex-wrap:wrap;gap:0 7px}
          .report-overview{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:12px;align-items:stretch;margin-block-end:19px}
          .report-summary,.report-breakdown{border:1px solid var(--line);border-radius:9px;padding:10px 12px;min-width:0}
          .attendance-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin:0;gap:4px 12px}
          .attendance-metric{padding:4px 0;border-block-end:1px solid var(--line)}
          .attendance-metric dt{color:var(--muted);font-size:.87rem;font-weight:700}
          .attendance-metric dd{margin:0;color:var(--strong);font-size:1.45rem;font-weight:800;line-height:1.4}
          .attendance-metric:first-child dd{color:var(--primary)}
          .attendance-distribution{display:grid;gap:6px}
          .attendance-distribution-total{display:flex;align-items:baseline;gap:7px}
          .attendance-distribution-total strong{font-size:1.35rem;color:var(--strong)}
          .attendance-distribution-total span{font-size:.82rem;color:var(--muted)}
          .attendance-composition{display:flex;height:11px;background:var(--att-empty);border-radius:5px;overflow:hidden}
          .attendance-composition span{flex:0 0 var(--part);background:var(--att-status)}
          .attendance-legend{list-style:none;margin:0;padding:0}
          .attendance-legend li{display:grid;grid-template-columns:9px minmax(0,1fr) auto;align-items:center;gap:5px;padding:3px 0;font-size:.82rem;line-height:1.45}
          .attendance-key{width:8px;height:8px;border-radius:50%;background:var(--att-status)}
          .attendance-present{--att-status:var(--att-green);--att-state:#e8f4f1}
          .attendance-excused,.attendance-partial{--att-status:var(--att-amber);--att-state:#f8eee3}
          .attendance-absent,.attendance-cancelled{--att-status:var(--att-red);--att-state:#fbedee}
          .attendance-complete{--att-status:var(--att-green);--att-state:#e8f4f1}
          .attendance-upcoming{--att-status:var(--primary);--att-state:var(--blue)}
          .attendance-chip{display:inline-block;padding:1px 7px;border-radius:5px;background:var(--att-state,var(--att-empty));color:var(--att-status,var(--muted));font-size:.8rem;font-weight:750;line-height:1.5}
          .report-contents + .report-contents{margin-block-start:20px}
          table{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed;font-size:.92rem}
          th,td{padding:6px 8px;border-block-end:1px solid var(--line);text-align:start;vertical-align:top;overflow-wrap:anywhere}
          thead{background:var(--blue);color:var(--strong)}
          tbody tr:nth-child(even){background:var(--soft)}
          .attendance-students :is(th,td):not(:first-child){text-align:center}
          .attendance-students th:first-child{width:40%;text-align:start}
          .report-session{margin-block-start:11px;border:1px solid var(--line);border-radius:7px}
          .report-session-heading{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:5px 10px;background:var(--soft);border-block-end:1px solid var(--line);padding:7px 10px}
          .report-session-heading h3{color:var(--strong);font-size:1rem}
          .report-session-heading h3 span{font-size:.85rem;color:var(--muted);font-weight:500}
          .report-session-students th:first-child{width:36%}
          .report-session-students th:nth-child(2){width:29%}
          .report-session-students thead{background:#fff}
          .report-session-students tbody tr:last-child>*{border-block-end:0}
          .report-topic{display:grid;gap:1px;margin:0;padding:6px 10px;border-block-end:1px solid var(--line)}
          .report-topic strong{font-size:.82rem;color:var(--muted)}
          .topic{white-space:pre-wrap;overflow-wrap:anywhere}
          @media screen and (max-width:560px){
            body{margin:8px auto;padding:0 7px}main{padding:12px}
            .report-overview{grid-template-columns:minmax(0,1fr)}
            th,td{padding:5px 4px}
          }
          @page{size:A4;margin:13mm}
          @media print{
            :root,body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
            body,main{max-width:none;margin:0;padding:0;border:0;font-size:10pt}
            .report-header,.report-overview{break-inside:avoid}
            h2,h3,.report-session-heading{break-after:avoid}
            .report-session-heading,.report-topic{break-inside:avoid}
            thead{display:table-header-group}
            tr{break-inside:avoid}
          }
        </style></head><body><main>
          <header class="report-header">
            <div class="report-masthead"><h1>تقرير الحضور والغياب</h1><span class="report-brand">مواعيدي</span></div>
            <p class="report-group">${title}</p><p class="report-period"><span>${period}</span><span>· توقيت مصر</span></p>
          </header>
          <div class="report-overview">
            <section class="report-summary"><h2>ملخص الشهر</h2>${headlineMetrics(data.totals)}</section>
            <section class="report-breakdown"><h2>توزيع الحالات المسجّلة</h2>${distribution(data.totals)}</section>
          </div>
          <section class="report-contents"><h2>ملخص الطلاب</h2>${studentSummary(data.totals) || "<p>لا توجد حالات حضور مسجّلة.</p>"}</section>
          <section class="report-contents"><h2>تفاصيل الحصص</h2>${details}</section>
        </main></body></html>`;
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

    month.addEventListener("change", () => refresh());
    view.addEventListener("click", event => {
      const button = event.target.closest("button");
      if(!button) return;
      if(button.dataset.attendanceExport) exportReport(button.dataset.attendanceExport);
      if(button.dataset.attendanceMonth) shiftMonth(Number(button.dataset.attendanceMonth));
      if(button.dataset.attendanceAction === "schedule") openSchedule();
      if(button.dataset.attendanceAction === "new-group") addGroup();
      if(button.dataset.attendanceAction === "refresh") refresh();
      if(button.dataset.attendanceAction === "groups"){
        const previous = selectedGroup;
        selectedGroup = "";
        report = null;
        showHeading();
        panel.replaceChildren();
        refresh({focusGroup:previous});
        return;
      }
      if(panel.getAttribute("aria-busy") === "true") return;
      if(button.dataset.attendanceGroup){
        selectedGroup = button.dataset.attendanceGroup;
        panel.replaceChildren();
        refresh({focusHeading:true});
        return;
      }
      if(button.dataset.attendanceStatus){
        const session = report?.sessions.find(item => item.id === button.dataset.attendanceStatus);
        if(session?.schedule) openStatus(session.schedule,session.cancelled ? "" : "cancelled_unpaid");
        return;
      }
      const session = report?.sessions.find(item => item.id === button.dataset.attendanceSession);
      if(session) openEditor(session);
    });
    return {reset, open, refresh, configuration};
  }
  root.MawaeidiAttendance = Object.freeze({create});
})(window);
