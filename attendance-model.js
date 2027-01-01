(function installAttendanceModel(root){
  "use strict";

  const statuses = Object.freeze({
    present: "حاضر",
    excused: "غائب بعذر",
    absent: "غائب بدون عذر"
  });
  const cancelledStatuses = ["cancelled_unpaid", "cancelled_counted"];
  const key = (date, time) => date + "|" + time.slice(0, 5);
  const sourceKey = item => key(item.sourceDate || item.date, item.sourceTime || item.time);
  const recordKey = record => key(record.source_date, record.source_time);

  function studentNames(value){
    const names = Array.isArray(value) ? value : [value];
    return names.flatMap(name => typeof name === "string" ? name.split(/[\n،,]+/) : [])
      .map(name => name.trim()).filter(Boolean);
  }

  function roster(names){
    const counts = new Map();
    return studentNames(names).map(name => {
      const normalized = name.normalize("NFC").replace(/\s+/g, " ");
      const count = (counts.get(normalized) || 0) + 1;
      counts.set(normalized, count);
      return {id: JSON.stringify([normalized, count]), name, status: "", note: ""};
    });
  }

  function replacements(lesson){
    return new Map((lesson?.sessionRecords || []).filter(item => item.kind === "replacement")
      .map(item => [key(item.sourceDate, item.sourceTime), item]));
  }

  // الأيام المتخفية من الكشف، بمفتاح ميعادها الأصلي
  function hiddenKeys(lesson){
    return new Map((lesson?.hiddenSessions || []).map(item => [key(item.date, item.time), item.reason]));
  }

  // hidden: false = the sheet as counted, true = only the days hidden from it, "all" = both.
  // held = الحصة اللي اتسجلت «اتدرست» ومفيش كشف ليها: كل طلابها حاضرين. والحصة اللي autoDone(o) بترجّع ليها
  // true اتحسبت لوحدها من غير تسجيل، فما بتبقاش مستنية (ولا بتدخل في نسبة الحضور).
  function monthlySessions({group, lesson, records, start, end, hidden = false, held = false, autoDone = null}){
    const schedule = root.MawaeidiScheduleTime;
    const state = root.MawaeidiSessionState;
    const moved = replacements(lesson);
    const visible = new Map();
    const inMonth = date => date >= start && date <= end;

    const scheduled = new Map();
    if(lesson){
      for(let date = start; date <= end; date = schedule.addDaysToDateKey(date, 1)){
        for(const occurrence of state.datedOccurrencesForDate(date, [lesson])){
          if(occurrence.record?.status === "rescheduled") continue;
          const id = sourceKey(occurrence);
          scheduled.set(id, occurrence);
          const dateOfOrigin = occurrence.sourceDate || occurrence.date;
          if(lesson.studentType === "group" && lesson.type === "teach" && group.active_since && dateOfOrigin >= group.active_since){
            visible.set(id, occurrence);
          }
        }
      }
    }

    // Saved rosters travel with a replacement date and survive weekly schedule edits.
    for(const record of records){
      const id = recordKey(record);
      const replacement = moved.get(id);
      const baseRecord = state.baseSessionRecord(lesson, record.source_date, record.source_time.slice(0, 5));
      const wasMoved = record.session_date !== record.source_date || record.session_time !== record.source_time;
      const date = replacement?.date || (lesson && wasMoved ? record.source_date : record.session_date);
      const time = (replacement?.time || (lesson && wasMoved ? record.source_time : record.session_time)).slice(0, 5);
      if(inMonth(date)) visible.set(id, {
        date, time,
        sourceDate: record.source_date,
        sourceTime: record.source_time.slice(0, 5),
        record: replacement || baseRecord,
        saved: record
      });
    }

    const names = roster(lesson?.groupStudents);
    const hiddenDays = hiddenKeys(lesson);
    const rollOf = occurrence => {
      const students = occurrence.saved?.students || names;
      return held ? root.MawaeidiAnswer.assume(students.length ? students : names, occurrence.record?.status) : students;
    };
    return [...visible.entries()].filter(([id]) => hidden === "all" || hiddenDays.has(id) === hidden).map(([id, occurrence]) => ({
      id,
      date: occurrence.date,
      time: occurrence.time,
      sourceDate: occurrence.sourceDate || occurrence.date,
      sourceTime: occurrence.sourceTime || occurrence.time,
      schedule: scheduled.get(id),
      status: occurrence.record?.status || "default",
      cancelled: cancelledStatuses.includes(occurrence.record?.status),
      reason: occurrence.record?.attendanceKind || "",
      ...(held && ["completed","free"].includes(occurrence.record?.status) ? {held: true} : {}),
      ...(autoDone && scheduled.has(id) && autoDone(scheduled.get(id)) ? {auto: true} : {}),
      hiddenReason: hiddenDays.get(id) || "",
      topic: occurrence.saved?.topic || "",
      students: rollOf(occurrence),
      revision: occurrence.saved?.revision || 0
    })).sort((a,b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }

  function sessionCounts(session){
    const counts = {present:0, excused:0, absent:0, unrecorded:0};
    for(const student of session.students){
      const key = Object.hasOwn(statuses, student.status) ? student.status : "unrecorded";
      counts[key]++;
    }
    return counts;
  }

  function markedCount(counts){
    return counts.present + counts.excused + counts.absent;
  }

  function attendanceRate(counts){
    const total = markedCount(counts);
    return total ? Math.round(counts.present * 100 / total) : null;
  }

  function needsRecording(session, today, time="23:59"){
    return !session.cancelled && !session.auto && !session.held && (session.date < today || (session.date === today && session.time <= time)) &&
      (!session.students.length || session.students.some(student => !Object.hasOwn(statuses, student.status)));
  }

  function weeklyAttendance(sessions){
    const calendar = root.MawaeidiScheduleTime;
    const weeks = new Map();
    for(const session of sessions){
      if(session.cancelled) continue;
      const counts = sessionCounts(session);
      if(!markedCount(counts)) continue;
      const weekday = new Date(session.date + "T12:00:00Z").getUTCDay();
      const start = calendar.addDaysToDateKey(session.date, -((weekday + 6) % 7));
      const week = weeks.get(start) || {start, end:calendar.addDaysToDateKey(start, 6), present:0, excused:0, absent:0};
      for(const key of Object.keys(statuses)) week[key] += counts[key];
      weeks.set(start, week);
    }
    return [...weeks.values()].sort((a,b) => a.start.localeCompare(b.start));
  }

  function studentAbsences(sessions, studentId){
    return sessions.flatMap(session => {
      if(session.cancelled) return [];
      const student = session.students.find(item => item.id === studentId);
      if(student?.status !== "excused" && student?.status !== "absent") return [];
      return [{date:session.date, time:session.time, status:student.status, note:student.note}];
    });
  }

  function summarize(sessions, today, currentStudents=[], time){
    const totals = {present:0, excused:0, absent:0, complete:0, pending:0, cancelled:0};
    const emptyRow = student => ({id:student.id, name:student.name, present:0, excused:0, absent:0});
    const students = new Map(roster(currentStudents).map(student => [student.id, emptyRow(student)]));
    for(const session of sessions){
      if(session.cancelled){totals.cancelled++;continue}
      if(needsRecording(session,today,time)) totals.pending++;
      if(session.students.length && session.students.every(student => Object.hasOwn(statuses, student.status))) totals.complete++;
      for(const student of session.students){
        const row = students.get(student.id) || emptyRow(student);
        if(Object.hasOwn(statuses, student.status)){row[student.status]++;totals[student.status]++}
        students.set(student.id, row);
      }
    }
    return {...totals, rate:attendanceRate(totals),
      students: [...students.values()].sort((a,b) => a.name.localeCompare(b.name,"ar"))};
  }

  root.MawaeidiAttendanceModel = Object.freeze({statuses, studentNames, roster, hiddenKeys, recordKey, monthlySessions, sessionCounts, markedCount, attendanceRate, needsRecording, studentAbsences, weeklyAttendance, summarize});
})(typeof window !== "undefined" ? window : globalThis);
