package main

import (
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase/tests"
)

func TestAttendanceAndScheduleCommitTogether(t *testing.T) {
	app, err := tests.NewTestApp()
	if err != nil {
		t.Fatal(err)
	}
	defer app.Cleanup()
	if err := ensureSchema(app); err != nil {
		t.Fatal(err)
	}

	initial := []any{map[string]any{"id": "g"}}
	completed := []any{map[string]any{"id": "g", "completed": true}}
	group := func(uid string, expected, lessons any, enabled bool) {
		t.Helper()
		result, err := saveScheduleWithAttendance(app, uid, map[string]any{
			"p_expected_lessons": expected, "p_lessons": lessons, "p_lesson_id": "g", "p_name": "مجموعة", "p_enabled": enabled,
		})
		if err != nil || result.(map[string]any)["status"] != "saved" {
			t.Fatalf("group: %v %v", result, err)
		}
	}
	group("teacher", nil, initial, true)
	group("other", nil, initial, true)
	row := map[string]any{
		"lesson_id": "g", "source_date": "2026-12-20", "source_time": "10:00", "session_date": "2026-12-20", "session_time": "10:00",
		"students": []any{map[string]any{"name": "ريم", "status": "present"}}, "revision": 1, "topic": strings.Repeat("x", 2001),
	}
	args := map[string]any{"p_roll": row, "p_lessons": completed, "p_expected_lessons": initial}
	if _, err := saveAttendanceRoll(app, "teacher", args); err == nil || err.Error() != "roll_save_failed" {
		t.Fatalf("expected roll validation failure, got %v", err)
	}
	save := func(uid, status string) {
		t.Helper()
		result, err := saveAttendanceRoll(app, uid, args)
		if err != nil || result.(map[string]any)["status"] != status {
			t.Fatalf("wanted %s, got %v %v", status, result, err)
		}
	}
	row["topic"] = "قراءة"
	save("teacher", "saved") // same expected snapshot proves that the first write rolled back
	save("other", "saved")
	save("teacher", "changed")
	legacy, err := app.FindFirstRecordByFilter("mawaeidi_attendance_sessions", "user_id='teacher'")
	if err != nil {
		t.Fatal(err)
	}
	legacy.Set("source_time", "10:00:00")
	if err := app.Save(legacy); err != nil {
		t.Fatal(err)
	}
	row["revision"] = 2
	save("teacher", "conflict")
	args["p_expected_lessons"] = completed
	save("teacher", "saved")
	if _, err := deleteAttendanceArchive(app, "teacher", "g"); err == nil {
		t.Fatal("deleted active group")
	}
	group("teacher", completed, completed, false)
	if _, err := deleteAttendanceArchive(app, "teacher", "g"); err != nil {
		t.Fatal(err)
	}
	for _, table := range []string{"mawaeidi_attendance_groups", "mawaeidi_attendance_sessions"} {
		records, err := app.FindRecordsByFilter(table, "lesson_id='g'", "", 10, 0)
		if err != nil || len(records) != 1 || records[0].GetString("user_id") != "other" {
			t.Fatalf("unexpected rows after archive deletion in %s: count=%d err=%v", table, len(records), err)
		}
	}
}
