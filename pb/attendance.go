package main

import (
	"database/sql"
	"errors"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// A roll and the corresponding completed lesson are one write. Revision and
// schedule checks must both pass before either change becomes visible.
func saveAttendanceRoll(app core.App, uid string, args map[string]any) (any, error) {
	row, _ := args["p_roll"].(map[string]any)
	lesson := argString(row, "lesson_id")
	rev := argInt(row, "revision", 0)
	students, ok := row["students"].([]any)
	if lesson == "" || rev < 1 || !ok || len(students) == 0 {
		return nil, errors.New("invalid_roll")
	}
	for _, prefix := range []string{"source", "session"} {
		if _, err := time.Parse("2006-01-02 15:04", argString(row, prefix+"_date")+" "+argString(row, prefix+"_time")); err != nil {
			return nil, errors.New("invalid_roll_date")
		}
	}
	for _, entry := range students {
		s, ok := entry.(map[string]any)
		if !ok || argString(s, "name") == "" {
			return nil, errors.New("invalid_student")
		}
		switch argString(s, "status") {
		case "", "present", "excused", "absent":
		default:
			return nil, errors.New("invalid_roll_status")
		}
	}
	result := map[string]any{"status": "changed"}
	err := app.RunInTransaction(func(tx core.App) error {
		params := dbx.Params{"uid": uid, "lid": lesson, "date": row["source_date"], "time": row["source_time"]}
		group, err := tx.FindFirstRecordByFilter("mawaeidi_attendance_groups", "user_id={:uid} && lesson_id={:lid}", params)
		if err != nil || group.GetString("active_since") == "" {
			return errors.New("inactive_group")
		}
		const sessionFilter = "user_id={:uid} && lesson_id={:lid} && source_date={:date} && source_time={:time}"
		record, err := tx.FindFirstRecordByFilter("mawaeidi_attendance_sessions", sessionFilter, params)
		if errors.Is(err, sql.ErrNoRows) {
			// Older imported sheets used SQL times with seconds. Update the same sheet.
			params["time"] = argString(row, "source_time") + ":00"
			record, err = tx.FindFirstRecordByFilter("mawaeidi_attendance_sessions", sessionFilter, params)
		}
		if errors.Is(err, sql.ErrNoRows) {
			if rev != 1 {
				return nil
			}
			col, err := tx.FindCollectionByNameOrId("mawaeidi_attendance_sessions")
			if err != nil {
				return err
			}
			record = core.NewRecord(col)
			record.Set("user_id", uid)
		} else if err != nil {
			return err
		} else if record.GetInt("revision")+1 != rev {
			return nil
		}
		if args["p_lessons"] != nil {
			saved, err := saveSchedule(tx, uid, args["p_expected_lessons"], args["p_lessons"])
			if err != nil {
				return err
			}
			if saved["status"] != "saved" {
				result = saved
				return nil
			}
			result = saved
		}
		for _, key := range []string{"lesson_id", "source_date", "source_time", "session_date", "session_time", "topic", "students", "revision"} {
			record.Set(key, row[key])
		}
		if err := tx.Save(record); err != nil {
			return errors.New("roll_save_failed")
		}
		result["status"] = "saved"
		result["revision"] = rev
		return nil
	})
	return result, err
}

// A stale archive screen must not delete a group reactivated on another device.
func deleteAttendanceArchive(app core.App, uid, lid string) (any, error) {
	if lid == "" {
		return nil, errors.New("missing_lesson")
	}
	err := app.RunInTransaction(func(tx core.App) error {
		params := dbx.Params{"uid": uid, "lid": lid}
		const filter = "user_id={:uid} && lesson_id={:lid}"
		group, err := tx.FindFirstRecordByFilter("mawaeidi_attendance_groups", filter, params)
		if err != nil || group.GetString("active_since") != "" {
			return errors.New("not_archived")
		}
		for {
			records, err := tx.FindRecordsByFilter("mawaeidi_attendance_sessions", filter, "", 100, 0, params)
			if err != nil {
				return err
			}
			if len(records) == 0 {
				break
			}
			for _, record := range records {
				if err := tx.Delete(record); err != nil {
					return err
				}
			}
		}
		return tx.Delete(group)
	})
	return map[string]any{"ok": err == nil}, err
}
