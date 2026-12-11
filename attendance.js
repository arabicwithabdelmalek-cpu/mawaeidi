(function installAttendance(root){
  "use strict";
  const model = root.MawaeidiAttendanceModel;
  const groupsTable = "mawaeidi_attendance_groups";
  const sessionsTable = "mawaeidi_attendance_sessions";
  const number = new Intl.NumberFormat("ar-EG");
  const shortDate = new Intl.DateTimeFormat("ar-EG", {day:"numeric",month:"numeric",timeZone:"UTC"});
  const stateEntries = Object.entries(model.statuses);
  const percentNumber = new Intl.NumberFormat("ar-EG",{style:"percent"});
  const percent = value => value === null ? "—" : percentNumber.format(value / 100);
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
    const exportButton = view.querySelector("#attendanceExport");
    const panel = view.querySelector("#attendanceContent");
    const status = view.querySelector("#attendanceStatus");
    let owner = null, sequence = 0, report = null, editor = null, selectedGroup = "";
    let pendingOnly = false, absenceSort = false;

    function showHeading(name=""){
      heading.textContent = name || "الحضور والغياب";
      intro.textContent = name ? "كشف الحضور الشهري" : "اختَر مجموعة لفتح كشف الحضور.";
      back.hidden = filters.hidden = !name;
    }

    function open(){
      selectedGroup = "";
      report = null;
      month.value = "";
      pendingOnly = absenceSort = false;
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
      exportButton.disabled = true;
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
      exportButton.disabled = true;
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
        const day = today(), time = root.MawaeidiScheduleTime.currentTimeKey();
        const totals = model.summarize(sessions, day, lesson?.groupStudents, time);
        report = {group, name:lesson?.name || group.name, period:selectedMonth, day, time, sessions, totals, active:Boolean(group.active_since && lesson?.studentType === "group" && lesson?.type === "teach")};
        renderReport(report);
        exportButton.disabled = !sessions.length && !totals.students.length;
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

    function studentSummary(totals, interactive=false){
      if(!totals.students.length) return "";
      const rows = interactive && absenceSort
        ? totals.students.slice().sort((a,b) => b.absent - a.absent || b.excused - a.excused || a.name.localeCompare(b.name,"ar"))
        : totals.students;
      const students = rows.map(student => {
        const name = escape(student.name);
        const label = interactive ? `<button type="button" class="attendance-student-link" data-attendance-student="${escape(student.id)}">${name}</button>` : name;
        return `<tr><th scope="row">${label}</th>${stateEntries.map(([key]) => `<td class="attendance-${key}">${number.format(student[key])}</td>`).join("")}</tr>`;
      }).join("");
      return `<table class="attendance-students"><thead><tr><th scope="col">الطالب</th><th scope="col">حضور</th><th scope="col">غياب بعذر</th><th scope="col"${interactive && absenceSort ? ' aria-sort="descending"' : ""}>غياب دون عذر</th></tr></thead><tbody>${students}</tbody></table>`;
    }

    function sessionState(session){
      if(session.cancelled) return ["cancelled",session.status === "cancelled_counted" ? "إلغاء متأخر" : "ملغاة"];
      const counts = model.sessionCounts(session);
      if(!counts.unrecorded && session.students.length) return ["complete","اكتمل التسجيل"];
      if(counts.unrecorded < session.students.length) return ["partial","تسجيل جزئي"];
      const time = root.MawaeidiScheduleTime.currentTimeKey();
      return model.needsRecording(session,today(),time) ? ["pending","بانتظار التسجيل"] : ["upcoming","قادمة"];
    }

    function sessionBadge(session){
      const [variant,label] = sessionState(session);
      return statusChip(variant,label);
    }

    function statusChip(variant,label){
      return `<span class="attendance-chip attendance-${variant}">${label}</span>`;
    }

    function metricMarkup(items){
      return `<dl class="attendance-metrics">${items.map(({label,value,caption,action}) => `<div class="attendance-metric">
        <dt>${label}</dt><dd>${value}</dd>
        ${caption ? `<small>${caption}</small>` : ""}
        ${action || ""}
      </div>`).join("")}</dl>`;
    }

    function rateMetric(totals){
      const count = model.markedCount(totals);
      return {label:"نسبة الحضور",value:percent(model.attendanceRate(totals)),
        caption:count ? `حضور في ${number.format(totals.present)} من ${number.format(count)} حالة مسجّلة` : "لا توجد تسجيلات لهذه الفترة"};
    }

    function headlineMetrics(totals, interactive=false){
      return metricMarkup([
        rateMetric(totals),
        {label:"حصص اكتمل تسجيلها",value:number.format(totals.complete)},
        {label:"بانتظار التسجيل",value:number.format(totals.pending),action:interactive && totals.pending ?
          '<button type="button" class="attendance-text-action" data-attendance-filter="pending" aria-controls="attendanceSessionList">عرض الحصص</button>' : ""},
        {label:"حصص ملغاة",value:number.format(totals.cancelled)}
      ]);
    }

    function studentMetrics(student){
      return metricMarkup([rateMetric(student), ...stateEntries.map(([key,label]) => ({label,value:number.format(student[key])}))]);
    }

    function distribution(totals){
      const count = model.markedCount(totals);
      if(!count) return '<p class="attendance-chart-empty">يظهر توزيع الحضور والغياب بعد تسجيل الحضور.</p>';
      return `<ul class="attendance-distribution">${stateEntries.map(([key,label]) => {
        const rate = share(totals[key],count);
        return `<li class="attendance-${key}">
          <div class="attendance-distribution-label"><span>${label}</span><strong>${number.format(totals[key])} <small>${percent(Math.round(rate))}</small></strong></div>
          <div class="attendance-track" aria-hidden="true"><span style="--part:${rate}%"></span></div>
        </li>`;
      }).join("")}</ul>`;
    }

    function attendanceTrend(weeks, period){
      const {start,end} = bounds(period);
      return `<ul class="attendance-weekly">${weeks.map(week => {
        const label = [week.start < start ? start : week.start, week.end > end ? end : week.end]
          .map(date => shortDate.format(new Date(date + "T12:00:00Z"))).join(" – ");
        const rate = model.attendanceRate(week);
        return `<li><div class="attendance-distribution-label"><span>${escape(label)}</span><strong>${percent(rate)}</strong></div>
          <div class="attendance-track" aria-hidden="true"><span style="--part:${rate}%"></span></div></li>`;
      }).join("")}</ul>`;
    }

    function renderSessions(){
      const list = view.querySelector("#attendanceSessionList");
      const displayed = pendingOnly
        ? report.sessions.filter(session => model.needsRecording(session,report.day,report.time))
        : report.sessions;
      view.querySelectorAll(".attendance-session-controls button").forEach(button =>
        button.setAttribute("aria-pressed",String((button.dataset.attendanceFilter === "pending") === pendingOnly)));
      if(!displayed.length){
        list.innerHTML = `<p class="attendance-muted">${pendingOnly ? "لا توجد حصص بانتظار التسجيل." : "لا توجد حصص في هذا الشهر."}</p>`;
        return;
      }
      list.innerHTML = `<ul class="attendance-sessions">${displayed.map(session => `<li class="attendance-session">
        <div class="attendance-session-main">
          <div class="attendance-session-title"><strong>${escape(dateLabel(session.date))}</strong><span class="attendance-session-time">${escape(timeLabel(session.time))}</span></div>
          ${session.topic ? `<p>${escape(session.topic)}</p>` : ""}
        </div>
        <div class="attendance-session-state">${sessionBadge(session)}</div>
        <div class="attendance-session-actions">
          ${session.cancelled ? "" : `<button type="button" class="attendance-button" data-attendance-session="${escape(session.id)}">${session.revision ? "فتح الكشف" : "تسجيل الحضور"}</button>`}
          ${session.schedule ? `<button type="button" class="attendance-cancel-button" data-attendance-status="${escape(session.id)}">${session.cancelled ? "تعديل الحالة" : "إلغاء الحصة"}</button>` : ""}
        </div>
      </li>`).join("")}</ul>`;
    }

    function renderReport({sessions, totals, active, period}){
      const weeks = model.weeklyAttendance(sessions);
      const showTrend = weeks.length > 1;
      panel.innerHTML = `
        ${active ? "" : '<p class="attendance-archive-note">التسجيل متوقف لهذه المجموعة. الكشوف المحفوظة متاحة هنا.</p>'}
        ${headlineMetrics(totals,true)}
        <div class="attendance-charts${showTrend ? " attendance-charts-with-trend" : ""}">
          <section class="attendance-card">
            <div class="attendance-card-title"><h3>توزيع الحضور والغياب</h3><p>من الحالات المسجّلة هذا الشهر</p></div>
            ${distribution(totals)}
          </section>
          ${showTrend ? `<section class="attendance-card">
            <div class="attendance-card-title"><h3>الحضور حسب الأسبوع</h3><p>نسبة الحضور بين الحالات المسجّلة في كل أسبوع</p></div>
            ${attendanceTrend(weeks,period)}
          </section>` : ""}
        </div>
        <section class="attendance-card" aria-labelledby="attendanceSessionsHeading">
          <div class="attendance-card-title attendance-card-tools"><h3 id="attendanceSessionsHeading" tabindex="-1">حصص الشهر</h3>
            <div class="attendance-session-controls" role="group" aria-label="عرض الحصص">
              <button type="button" class="attendance-button" data-attendance-filter="all">كل الحصص</button>
              <button type="button" class="attendance-button" data-attendance-filter="pending">بانتظار التسجيل</button>
            </div>
          </div>
          <div id="attendanceSessionList"></div>
        </section>
        ${totals.students.length ? `<section class="attendance-card">
          <div class="attendance-card-title attendance-card-tools"><h3>متابعة الطلاب</h3>
            <button type="button" class="attendance-button" data-attendance-action="sort" aria-pressed="${absenceSort}" aria-controls="attendanceStudentTable">الأكثر غيابًا بدون عذر</button>
          </div>
          <div id="attendanceStudentTable">${studentSummary(totals,true)}</div>
        </section>` : ""}`;
      renderSessions();
    }

    function openStudent(student){
      const data = report;
      openDialog(student.name,`${data.name} · ${monthLabel(data.period)}`,
        `<div class="attendance-student-overview">${studentMetrics(student)}
          <button type="button" class="attendance-button attendance-button-primary" id="attendanceStudentExport">تصدير تقرير الطالب</button>
        </div>`);
      doc.getElementById("attendanceStudentExport").addEventListener("click",() => openExport(student.id));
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

    function classSessionDetails(data, includeNotes){
      return data.sessions.filter(session => session.cancelled || session.revision || model.markedCount(model.sessionCounts(session))).map(session => {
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
    }

    function absenceDetails(sessions, student, includeNotes){
      const values = model.studentAbsences(sessions,student.id);
      if(!values.length) return "<p>لا توجد حالات غياب مسجّلة في هذه الفترة.</p>";
      const rows = values.map(entry => `<tr><th scope="row">${escape(dateLabel(entry.date))} · ${escape(timeLabel(entry.time))}</th>
        <td>${statusChip(entry.status,model.statuses[entry.status])}</td>${includeNotes ? `<td class="topic">${escape(entry.note) || "—"}</td>` : ""}</tr>`).join("");
      return `<table class="report-session-students"><thead><tr><th scope="col">موعد الحصة</th><th scope="col">الحالة</th>${includeNotes ? '<th scope="col">الملاحظة</th>' : ""}</tr></thead><tbody>${rows}</tbody></table>`;
    }

    function reportDocument(data, {student, details, includeNotes}){
      const title = escape(data.name);
      const period = escape(monthLabel(data.period));
      const reportType = student ? "تقرير حضور الطالب" : "تقرير حضور الفصل";
      const name = student ? escape(student.name) : title;
      const totals = student || data.totals;
      const body = details ? (student
        ? absenceDetails(data.sessions,student,includeNotes)
        : classSessionDetails(data,includeNotes) || "<p>لا توجد تفاصيل حصص مسجّلة في هذه الفترة.</p>") : "";
      return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>${reportType} · ${name} · ${period}</title>
        <style>
          :root{
            --ink:#24364b;--muted:#536479;--primary:#244d76;--strong:#21374f;--line:#dce4ed;--soft:#f5f7fa;--blue:#eaf1f9;
            --att-present:#356393;--att-excused:#956127;--att-absent:#99483e;--att-empty:#edf1f5;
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
          .attendance-metric small,.attendance-chart-empty{color:var(--muted)}
          .attendance-distribution{display:grid;gap:6px;list-style:none;margin:0;padding:0}
          .attendance-distribution-label{display:flex;align-items:baseline;justify-content:space-between;gap:6px;font-size:.85rem}
          .attendance-distribution-label small{color:var(--muted);font-size:.78rem}
          .attendance-track{height:6px;margin-top:2px;background:var(--att-empty);border-radius:4px;overflow:hidden}
          .attendance-track span{display:block;width:var(--part);height:100%;background:var(--att-status);border-radius:inherit}
          .attendance-present{--att-status:var(--att-present);--att-state:#eaf1f9}
          .attendance-excused,.attendance-partial{--att-status:var(--att-excused);--att-state:#f7efe4}
          .attendance-absent,.attendance-cancelled{--att-status:var(--att-absent);--att-state:#f9eeeb}
          .attendance-complete{--att-status:#2d6454;--att-state:#e8f2ed}
          .attendance-upcoming{--att-status:var(--primary);--att-state:var(--blue)}
          .attendance-chip{display:inline-block;padding:1px 7px;border-radius:5px;background:var(--att-state,var(--att-empty));color:var(--att-status,var(--muted));font-size:.8rem;font-weight:750;line-height:1.5;white-space:nowrap}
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
            <div class="report-masthead"><h1>${reportType}</h1><span class="report-brand">مواعيدي</span></div>
            <p class="report-group">${name}</p>
            <p class="report-period">${student ? `<span>${title} ·</span>` : ""}<span>${period}</span><span>· توقيت مصر</span></p>
          </header>
          <div class="report-overview">
            <section class="report-summary"><h2>ملخص الشهر</h2>${student ? studentMetrics(student) : headlineMetrics(totals)}</section>
            <section class="report-breakdown"><h2>توزيع الحالات المسجّلة</h2>${distribution(totals)}</section>
          </div>
          ${student ? "" : `<section class="report-contents"><h2>ملخص الطلاب</h2>${studentSummary(totals) || "<p>لا توجد بيانات طلاب لهذه الفترة.</p>"}</section>`}
          ${body ? `<section class="report-contents"><h2>${student ? "تواريخ الغياب" : "تفاصيل الحصص"}</h2>${body}</section>` : ""}
        </main></body></html>`;
    }

    function openExport(studentId=""){
      if(!report || account() !== owner || exportButton.disabled) return;
      const {group, name, period, totals} = report;
      const userId = owner;
      const students = totals.students;
      const names = new Map();
      const duplicateCounts = new Map();
      for(const student of students) names.set(student.name,(names.get(student.name) || 0) + 1);
      const studentOptions = students.map(student => {
        const order = (duplicateCounts.get(student.name) || 0) + 1;
        duplicateCounts.set(student.name,order);
        const label = names.get(student.name) > 1 ? `${student.name} (${number.format(order)})` : student.name;
        return `<option value="${escape(student.id)}"${student.id === studentId ? " selected" : ""}>${escape(label)}</option>`;
      }).join("");
      const isStudent = Boolean(studentId);
      openDialog("تصدير تقرير",`${name} · ${monthLabel(period)}`,`
        <form class="attendance-export-form" id="attendanceExportForm">
          <fieldset class="attendance-export-choices"><legend>نوع التقرير</legend>
            <label><input type="radio" name="kind" value="class"${isStudent ? "" : " checked"}> تقرير الفصل</label>
            <label><input type="radio" name="kind" value="student"${isStudent ? " checked" : ""}${students.length ? "" : " disabled"}> تقرير الطالب</label>
          </fieldset>
          <label class="attendance-export-student"${isStudent ? "" : " hidden"}>الطالب
            <select name="student"${isStudent ? " required" : " disabled"}><option value="">اختَر طالبًا من الفصل</option>${studentOptions}</select>
          </label>
          <fieldset class="attendance-export-choices"><legend>الصيغة</legend>
            <label><input type="radio" name="format" value="pdf" checked> PDF</label>
            <label><input type="radio" name="format" value="html"> HTML</label>
          </fieldset>
          <div class="attendance-export-details">
            <label><input type="checkbox" name="details"><span id="attendanceExportDetailsLabel">${isStudent ? "إضافة تواريخ الغياب" : "إضافة تفاصيل الحصص"}</span></label>
            <label data-export-notes hidden><input type="checkbox" name="notes" disabled> تضمين الملاحظات</label>
          </div>
          <p class="attendance-save-status" role="status"></p>
          <div class="attendance-editor-actions"><button type="submit" class="attendance-button attendance-button-primary">طباعة / حفظ PDF</button></div>
        </form>`);
      const form = doc.getElementById("attendanceExportForm");
      const fields = form.elements;
      const submit = form.querySelector('[type="submit"]');
      const feedback = form.querySelector(".attendance-save-status");
      form.addEventListener("change",event => {
        const isStudentReport = fields.kind.value === "student";
        fields.student.closest("label").hidden = fields.student.disabled = !isStudentReport;
        fields.student.required = isStudentReport;
        if(event.target.name === "kind"){
          fields.details.checked = fields.notes.checked = false;
          form.querySelector("#attendanceExportDetailsLabel").textContent = isStudentReport ? "إضافة تواريخ الغياب" : "إضافة تفاصيل الحصص";
        }
        fields.notes.disabled = !fields.details.checked;
        fields.notes.closest("label").hidden = fields.notes.disabled;
        if(fields.notes.disabled) fields.notes.checked = false;
        submit.textContent = fields.format.value === "html" ? "تنزيل HTML" : "طباعة / حفظ PDF";
      });
      form.addEventListener("submit",event => {
        event.preventDefault();
        if(userId !== account() || !report || report.group.lesson_id !== group.lesson_id || report.period !== period || exportButton.disabled){
          feedback.textContent = "افتح التقرير من الكشف الحالي وحاول مرة أخرى.";
          return;
        }
        const student = fields.kind.value === "student" ? report.totals.students.find(row => row.id === fields.student.value) : null;
        if(fields.kind.value === "student" && !student){
          feedback.textContent = "اختَر طالبًا من الفصل.";
          return;
        }
        const markup = reportDocument(report,{student,details:fields.details.checked,includeNotes:!fields.notes.disabled && fields.notes.checked});
        if(fields.format.value === "html"){
          const title = (student?.name || report.name).replace(/[\\/:*?"<>|]/g,"-").slice(0,65);
          const kind = student ? "طالب" : "فصل";
          root.MawaeidiBackup.download(new Blob([markup],{type:"text/html;charset=utf-8"}), `الحضور-${kind}-${title}-${period}.html`);
          closeDialog();
          return;
        }
        const printWindow = root.open("", "_blank");
        if(!printWindow){
          feedback.textContent = "اسمح بفتح نافذة للطباعة ثم أعد المحاولة.";
          return;
        }
        printWindow.opener = null;
        printWindow.document.open();
        printWindow.document.write(markup);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
        closeDialog();
      });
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
      if(button.dataset.attendanceAction === "export") openExport();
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
        pendingOnly = absenceSort = false;
        selectedGroup = button.dataset.attendanceGroup;
        panel.replaceChildren();
        refresh({focusHeading:true});
        return;
      }
      if(!report) return;
      if(button.dataset.attendanceFilter){
        pendingOnly = button.dataset.attendanceFilter === "pending";
        renderSessions();
        if(button.classList.contains("attendance-text-action")) view.querySelector("#attendanceSessionsHeading").focus();
        return;
      }
      if(button.dataset.attendanceAction === "sort"){
        absenceSort = !absenceSort;
        button.setAttribute("aria-pressed",String(absenceSort));
        view.querySelector("#attendanceStudentTable").innerHTML = studentSummary(report.totals,true);
        return;
      }
      if(button.dataset.attendanceStudent){
        const student = report.totals.students.find(item => item.id === button.dataset.attendanceStudent);
        if(student) openStudent(student);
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
    async function rdGroupReport(userId, group, lesson, monthKey){
      const {start, end} = bounds(monthKey);
      const records = await savedSessions(userId, group.lesson_id, lesson, start, end);
      const sessions = model.monthlySessions({group, lesson, records, start, end});
      const day = today(), time = root.MawaeidiScheduleTime.currentTimeKey();
      const totals = model.summarize(sessions, day, lesson?.groupStudents, time);
      return {group, lesson, name:lesson?.name || group.name, period:monthKey, day, time, sessions, totals,
        active:Boolean(group.active_since && lesson?.studentType === "group" && lesson?.type === "teach")};
    }
    // واجهة قراءة للشكل الجديد: نفس البيانات ونفس الحفظ، بدون رسم الشاشة القديمة.
    const rd = {
      statuses: model.statuses,
      async month(monthKey){
        const userId = account();
        if(!userId) return null;
        const {data, error} = await cloud.from(groupsTable).select("lesson_id,name,active_since").eq("user_id", userId).order("name");
        if(error) throw error;
        const current = new Map(lessons().map(lesson => [lesson.id, lesson]));
        const reports = [];
        for(const group of data) reports.push(await rdGroupReport(userId, group, current.get(group.lesson_id), monthKey));
        return reports;
      },
      async openSession(groupId, sessionId, monthKey){
        const userId = account();
        if(!userId) return false;
        owner = userId;
        const {data, error} = await cloud.from(groupsTable).select("lesson_id,name,active_since").eq("user_id", userId).eq("lesson_id", groupId).maybeSingle();
        if(error || !data) return false;
        const lesson = lessons().find(item => item.id === groupId);
        report = await rdGroupReport(userId, data, lesson, monthKey);
        selectedGroup = groupId;
        const session = report.sessions.find(item => item.id === sessionId);
        if(!session) return false;
        openEditor(session);
        return true;
      },
      async exportGroup(groupId, monthKey){
        const userId = account();
        if(!userId) return;
        owner = userId;
        const {data} = await cloud.from(groupsTable).select("lesson_id,name,active_since").eq("user_id", userId).eq("lesson_id", groupId).maybeSingle();
        if(!data) return;
        report = await rdGroupReport(userId, data, lessons().find(item => item.id === groupId), monthKey);
        exportButton.disabled = false;
        openExport();
      },
      async openGroup(groupId, monthKey){
        selectedGroup = groupId;
        if(monthKey) month.value = monthKey;
        await refresh();
      },
      sessionState(session){ return sessionState(session); },
      counts(session){ return model.sessionCounts(session); },
      rate(totals){ return model.attendanceRate(totals); },
      needsRecording(session, day, time){ return model.needsRecording(session, day, time); }
    };
    return {reset, open, refresh, configuration, rd};
  }
  root.MawaeidiAttendance = Object.freeze({create});
})(window);
