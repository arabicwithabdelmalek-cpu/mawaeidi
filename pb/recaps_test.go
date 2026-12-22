package main

import (
	"testing"

	"github.com/pocketbase/pocketbase/tests"
)

func TestLessonRecapOwnershipAndEdits(t *testing.T) {
	app, err := tests.NewTestApp()
	if err != nil {
		t.Fatal(err)
	}
	defer app.Cleanup()
	if err = ensureSchema(app); err != nil {
		t.Fatal(err)
	}
	if viewTables[recapCollection] {
		t.Fatal("private notes must stay out of admin previews")
	}
	args := map[string]any{"user_id": "other", "lesson_id": "L", "student_id": "s", "revision": 0,
		"source_slot": "2026-12-20 10:00", "session_slot": "2026-12-21 19:30",
		"topic": "حوار", "homework": "خمس جمل", "reviewed": true, "next_step": "ابدأ بالمراجعة"}
	save := func(owner, expected string) map[string]any {
		t.Helper()
		got, err := saveLessonRecap(app, owner, args)
		if err != nil || got.(map[string]any)["status"] != expected {
			t.Fatalf("want %s: %v %v", expected, got, err)
		}
		return got.(map[string]any)
	}
	first := save("teacher", "saved")
	if rec, err := app.FindRecordById(recapCollection, first["id"].(string)); err != nil || !rec.GetBool("reviewed") {
		t.Fatal("homework review was not saved", err)
	}
	save("teacher", "changed")
	save("other", "saved")
	args["id"], args["revision"] = first["id"], first["revision"]
	args["homework"] = ""
	save("other", "changed")
	save("teacher", "saved")
	save("teacher", "changed")
	rec, err := app.FindRecordById(recapCollection, first["id"].(string))
	if err != nil || rec.GetString("user_id") != "teacher" || rec.GetString("homework") != "" || rec.GetBool("reviewed") || rec.GetString("next_step") != "ابدأ بالمراجعة" {
		t.Fatal("unexpected content after edit", err)
	}
	args["remove"] = true
	save("teacher", "changed")
	args["revision"] = 2
	save("teacher", "deleted")
	save("teacher", "changed")
	args["session_slot"] = "wrong"
	if _, err = saveLessonRecap(app, "teacher", args); err == nil {
		t.Fatal("invalid slot accepted")
	}
	purgeUserData(app, "other")
	if rows, err := app.FindAllRecords(recapCollection); err != nil || len(rows) != 0 {
		t.Fatal("notes remain after account deletion", err)
	}
}
