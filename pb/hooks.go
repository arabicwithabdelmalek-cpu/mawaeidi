package main

import (
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
)

func nowISO() string {
	return time.Now().UTC().Format(time.RFC3339Nano)
}

func parseJSONArray(raw any) ([]map[string]any, string, error) {
	var data []byte
	switch v := raw.(type) {
	case nil:
		return []map[string]any{}, "[]", nil
	case string:
		if strings.TrimSpace(v) == "" {
			return []map[string]any{}, "[]", nil
		}
		data = []byte(v)
	case []byte:
		if len(v) == 0 {
			return []map[string]any{}, "[]", nil
		}
		data = v
	default:
		b, err := json.Marshal(v)
		if err != nil {
			return nil, "", err
		}
		data = b
	}
	if len(data) > 5242880 {
		return nil, "", errors.New("lessons payload exceeds 5MB limit")
	}
	var arr []map[string]any
	if err := json.Unmarshal(data, &arr); err != nil {
		return nil, "", errors.New("lessons must be a JSON array")
	}
	if arr == nil {
		arr = []map[string]any{}
	}
	if len(arr) > 2000 {
		return nil, "", errors.New("lessons count exceeds 2000 limit")
	}
	canon, err := json.Marshal(arr)
	if err != nil {
		return nil, "", err
	}
	return arr, string(canon), nil
}

func registerHooks(app *pocketbase.PocketBase) {
	// Lock sign-in for an e-mail after repeated wrong passwords (loginlock.go).
	registerLoginLock(app)

	// Stamp last_sign_in_at on password authentication.
	app.OnRecordAuthWithPasswordRequest("users").BindFunc(func(e *core.RecordAuthWithPasswordRequestEvent) error {
		if err := e.Next(); err != nil {
			return err
		}
		if e.Record != nil {
			e.Record.Set("last_sign_in_at", nowISO())
			_ = e.App.Save(e.Record)
		}
		return nil
	})

	// Stamp created_at on new users.
	app.OnRecordCreate("users").BindFunc(func(e *core.RecordEvent) error {
		if strings.TrimSpace(e.Record.GetString("created_at")) == "" {
			e.Record.Set("created_at", nowISO())
		}
		return e.Next()
	})

	// Validate & timestamp mawaeidi_data.
	app.OnRecordCreate("mawaeidi_data").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		_, canon, err := parseJSONArray(e.Record.Get("lessons"))
		if err != nil {
			return err
		}
		e.Record.Set("lessons", canon)
		if strings.TrimSpace(e.Record.GetString("finance")) == "" {
			e.Record.Set("finance", `{"cycles":[],"version":1,"payments":[],"agreements":[],"monthCounts":[]}`)
		}
		if strings.TrimSpace(e.Record.GetString("updated_at")) == "" {
			e.Record.Set("updated_at", nowISO())
		}
		return e.Next()
	}))

	app.OnRecordUpdate("mawaeidi_data").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		_, canon, err := parseJSONArray(e.Record.Get("lessons"))
		if err != nil {
			return err
		}
		e.Record.Set("lessons", canon)
		if strings.TrimSpace(e.Record.GetString("updated_at")) == "" {
			e.Record.Set("updated_at", nowISO())
		}
		return e.Next()
	}))

	// Log initial lessons to mawaeidi_history.
	app.OnRecordAfterCreateSuccess("mawaeidi_data").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		arr, canon, err := parseJSONArray(e.Record.Get("lessons"))
		if err == nil && len(arr) > 0 {
			recordLessonsHistory(e.App, e.Record.GetString("user_id"), "[]", canon)
		}
		return e.Next()
	}))

	// Log lesson changes and archive deleted lessons to mawaeidi_trash.
	app.OnRecordAfterUpdateSuccess("mawaeidi_data").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		orig := e.Record.Original()
		oldArr, oldCanon, err1 := parseJSONArray(orig.Get("lessons"))
		newArr, newCanon, err2 := parseJSONArray(e.Record.Get("lessons"))
		if err1 == nil && err2 == nil && oldCanon != newCanon {
			userID := e.Record.GetString("user_id")
			recordLessonsHistory(e.App, userID, oldCanon, newCanon)
			archiveDeletedLessons(e.App, userID, oldArr, newArr)
		}
		return e.Next()
	}))

	// mawaeidi_trash timestamp default.
	app.OnRecordCreate("mawaeidi_trash").BindFunc(func(e *core.RecordEvent) error {
		if strings.TrimSpace(e.Record.GetString("deleted_at")) == "" {
			e.Record.Set("deleted_at", nowISO())
		}
		return e.Next()
	})

	// mawaeidi_students defaults & 30-day trash guard.
	app.OnRecordCreate("mawaeidi_students").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		now := nowISO()
		if strings.TrimSpace(e.Record.GetString("created_at")) == "" {
			e.Record.Set("created_at", now)
		}
		if strings.TrimSpace(e.Record.GetString("updated_at")) == "" {
			e.Record.Set("updated_at", now)
		}
		if strings.TrimSpace(e.Record.GetString("status")) == "" {
			e.Record.Set("status", "غير محدد")
		}
		if strings.TrimSpace(e.Record.GetString("current_level")) == "" {
			e.Record.Set("current_level", "غير محدد")
		}
		if strings.TrimSpace(e.Record.GetString("study_type")) == "" {
			e.Record.Set("study_type", "غير محدد")
		}
		return e.Next()
	}))

	app.OnRecordUpdate("mawaeidi_students").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		orig := e.Record.Original()
		oldDel := strings.TrimSpace(orig.GetString("deleted_at"))
		newDel := strings.TrimSpace(e.Record.GetString("deleted_at"))

		if oldDel == "" && newDel != "" {
			e.Record.Set("deleted_at", nowISO())
		} else if oldDel != "" && newDel == "" {
			t, err := time.Parse(time.RFC3339Nano, oldDel)
			if err != nil {
				t, err = time.Parse(time.RFC3339, oldDel)
			}
			if err == nil && time.Since(t) >= 30*24*time.Hour {
				return errors.New("Student trash retention period has expired")
			}
		} else if oldDel != "" && newDel != "" {
			e.Record.Set("deleted_at", oldDel)
			for _, f := range studentAuditFields {
				if e.Record.GetString(f) != orig.GetString(f) {
					return errors.New("Restore trashed student before editing")
				}
			}
		}
		e.Record.Set("updated_at", nowISO())
		return e.Next()
	}))

	app.OnRecordAfterCreateSuccess("mawaeidi_students").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		action := "created"
		if strings.TrimSpace(e.Record.GetString("deleted_at")) != "" {
			action = "trashed"
		}
		writeStudentHistory(e.App, e.Record, action, map[string]any{})
		return e.Next()
	}))

	app.OnRecordAfterUpdateSuccess("mawaeidi_students").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		orig := e.Record.Original()
		diffs := diffStudentFields(orig, e.Record)
		if len(diffs) == 0 {
			return e.Next()
		}
		oldDel := strings.TrimSpace(orig.GetString("deleted_at"))
		newDel := strings.TrimSpace(e.Record.GetString("deleted_at"))
		action := "updated"
		if oldDel == "" && newDel != "" {
			action = "trashed"
		} else if oldDel != "" && newDel == "" {
			action = "restored"
		}
		writeStudentHistory(e.App, e.Record, action, diffs)
		return e.Next()
	}))

	app.OnRecordAfterDeleteSuccess("mawaeidi_students").BindFunc(func(e *core.RecordEvent) error {
		userID := e.Record.GetString("user_id")
		studentID := e.Record.Id
		_, _ = e.App.DB().NewQuery("DELETE FROM mawaeidi_student_history WHERE user_id={:uid} AND student_id={:sid}").
			Bind(dbx.Params{"uid": userID, "sid": studentID}).Execute()

		photoPath := strings.TrimSpace(e.Record.GetString("photo_path"))
		if photoPath != "" {
			if col, err := e.App.FindCollectionByNameOrId("mawaeidi_student_photo_cleanup"); err == nil {
				rec := core.NewRecord(col)
				rec.Set("user_id", userID)
				rec.Set("photo_path", photoPath)
				rec.Set("created_at", nowISO())
				_ = e.App.Save(rec)
			}
		}

		if col, err := e.App.FindCollectionByNameOrId("mawaeidi_student_history"); err == nil {
			rec := core.NewRecord(col)
			rec.Set("user_id", userID)
			rec.Set("student_id", studentID)
			rec.Set("student_name", "ملف محذوف نهائيًا")
			rec.Set("action", "purged")
			rec.Set("changes", "{}")
			rec.Set("changed_at", nowISO())
			_ = e.App.Save(rec)
		}
		return e.Next()
	})

	// mawaeidi_student_followups
	app.OnRecordCreate("mawaeidi_student_followups").BindFunc(func(e *core.RecordEvent) error {
		if strings.TrimSpace(e.Record.GetString("created_at")) == "" {
			e.Record.Set("created_at", nowISO())
		}
		if strings.TrimSpace(e.Record.GetString("kind")) == "" {
			e.Record.Set("kind", "note")
		}
		return e.Next()
	})

	// mawaeidi_money
	app.OnRecordCreate("mawaeidi_money").BindFunc(func(e *core.RecordEvent) error {
		if strings.TrimSpace(e.Record.GetString("created_at")) == "" {
			e.Record.Set("created_at", nowISO())
		}
		return e.Next()
	})

	// mawaeidi_events revision bump
	app.OnRecordCreate("mawaeidi_events").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		if e.Record.GetInt("revision") <= 0 {
			e.Record.Set("revision", 1)
		}
		if strings.TrimSpace(e.Record.GetString("updated_at")) == "" {
			e.Record.Set("updated_at", nowISO())
		}
		return e.Next()
	}))

	app.OnRecordUpdate("mawaeidi_events").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		orig := e.Record.Original()
		e.Record.Set("revision", orig.GetInt("revision")+1)
		e.Record.Set("updated_at", nowISO())
		return e.Next()
	}))

	// mawaeidi_usage_sessions server-stamped duration
	app.OnRecordCreate("mawaeidi_usage_sessions").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		now := nowISO()
		e.Record.Set("started_at", now)
		e.Record.Set("last_seen_at", now)
		e.Record.Set("active_seconds", 0)
		ct := strings.TrimSpace(e.Record.GetString("client_type"))
		if ct != "web" && ct != "android" && ct != "ios" {
			e.Record.Set("client_type", "web")
		}
		return e.Next()
	}))

	app.OnRecordUpdate("mawaeidi_usage_sessions").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		orig := e.Record.Original()
		e.Record.Set("user_id", orig.GetString("user_id"))
		e.Record.Set("session_key", orig.GetString("session_key"))
		e.Record.Set("started_at", orig.GetString("started_at"))

		active := orig.GetInt("active_seconds")
		if lastSeen, err := time.Parse(time.RFC3339Nano, orig.GetString("last_seen_at")); err == nil {
			elapsed := time.Since(lastSeen)
			if elapsed >= 0 && elapsed <= 120*time.Second {
				active += int(elapsed.Seconds())
			}
		}
		e.Record.Set("active_seconds", active)
		e.Record.Set("last_seen_at", nowISO())
		return e.Next()
	}))

	// mawaeidi_password_change_events
	app.OnRecordCreate("mawaeidi_password_change_events").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		e.Record.Set("changed_at", nowISO())
		return e.Next()
	}))
	app.OnRecordUpdate("mawaeidi_password_change_events").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		e.Record.Set("changed_at", nowISO())
		return e.Next()
	}))

	// mawaeidi_push_subscriptions
	app.OnRecordCreate("mawaeidi_push_subscriptions").BindFunc(func(e *core.RecordEvent) error {
		now := nowISO()
		if strings.TrimSpace(e.Record.GetString("created_at")) == "" {
			e.Record.Set("created_at", now)
		}
		e.Record.Set("updated_at", now)
		return e.Next()
	})
	app.OnRecordUpdate("mawaeidi_push_subscriptions").BindFunc(func(e *core.RecordEvent) error {
		e.Record.Set("updated_at", nowISO())
		return e.Next()
	})

	// mawaeidi_admin_vault_config / entries timestamps
	app.OnRecordCreate("mawaeidi_admin_vault_config").BindFunc(func(e *core.RecordEvent) error {
		if strings.TrimSpace(e.Record.GetString("created_at")) == "" {
			e.Record.Set("created_at", nowISO())
		}
		return e.Next()
	})
	app.OnRecordCreate("mawaeidi_admin_vault_entries").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		e.Record.Set("updated_at", nowISO())
		return e.Next()
	}))
	app.OnRecordUpdate("mawaeidi_admin_vault_entries").BindFunc(liveRecordHook(func(e *core.RecordEvent) error {
		e.Record.Set("updated_at", nowISO())
		return e.Next()
	}))
}

func recordLessonsHistory(app core.App, userID, beforeJSON, afterJSON string) {
	col, err := app.FindCollectionByNameOrId("mawaeidi_history")
	if err != nil {
		return
	}
	rec := core.NewRecord(col)
	rec.Set("user_id", userID)
	rec.Set("before_lessons", beforeJSON)
	rec.Set("after_lessons", afterJSON)
	rec.Set("created_at", nowISO())
	if err := app.Save(rec); err != nil {
		return
	}
	_, _ = app.DB().NewQuery(`
		DELETE FROM mawaeidi_history
		WHERE user_id = {:uid}
		  AND id NOT IN (
			SELECT id FROM mawaeidi_history
			WHERE user_id = {:uid}
			ORDER BY created_at DESC, id DESC
			LIMIT 50
		  )
	`).Bind(dbx.Params{"uid": userID}).Execute()
}

func archiveDeletedLessons(app core.App, userID string, oldArr, newArr []map[string]any) {
	col, err := app.FindCollectionByNameOrId("mawaeidi_trash")
	if err != nil {
		return
	}
	newIDs := make(map[string]struct{}, len(newArr))
	for _, item := range newArr {
		if id, ok := item["id"].(string); ok && id != "" {
			newIDs[id] = struct{}{}
		}
	}
	now := nowISO()
	for _, item := range oldArr {
		id, _ := item["id"].(string)
		if id == "" || len(id) > 240 {
			continue
		}
		if _, exists := newIDs[id]; exists {
			continue
		}
		name, _ := item["name"].(string)
		name = strings.TrimSpace(name)
		if name == "" {
			name = "حصة بدون اسم"
		}
		if len([]rune(name)) > 300 {
			name = string([]rune(name)[:300])
		}
		payloadBytes, err := json.Marshal(item)
		if err != nil {
			continue
		}
		rec := core.NewRecord(col)
		rec.Set("user_id", userID)
		rec.Set("entity_kind", "lesson")
		rec.Set("item_key", id)
		rec.Set("label", name)
		rec.Set("payload", string(payloadBytes))
		rec.Set("deleted_at", now)
		_ = app.Save(rec)
	}
}

var studentAuditFields = []string{
	"username", "first_name", "last_name", "country", "status",
	"institute", "study_group", "distinguishing_mark", "email", "whatsapp", "telegram",
	"current_level", "study_type", "course_book", "communication_language",
	"joined_on", "educational_notes", "student_account_url", "photo_path",
}

func diffStudentFields(oldRec, newRec *core.Record) map[string]any {
	diffs := make(map[string]any)
	for _, f := range studentAuditFields {
		ov := oldRec.GetString(f)
		nv := newRec.GetString(f)
		if ov != nv {
			diffs[f] = map[string]any{"before": ov, "after": nv}
		}
	}
	if oldRec.GetString("deleted_at") != newRec.GetString("deleted_at") {
		diffs["deleted_at"] = map[string]any{
			"before": nullIfEmpty(oldRec.GetString("deleted_at")),
			"after":  nullIfEmpty(newRec.GetString("deleted_at")),
		}
	}
	return diffs
}

func nullIfEmpty(s string) any {
	if strings.TrimSpace(s) == "" {
		return nil
	}
	return s
}

func writeStudentHistory(app core.App, rec *core.Record, action string, diffs map[string]any) {
	col, err := app.FindCollectionByNameOrId("mawaeidi_student_history")
	if err != nil {
		return
	}
	name := strings.TrimSpace(strings.TrimSpace(rec.GetString("first_name")) + " " + strings.TrimSpace(rec.GetString("last_name")))
	changesJSON, err := json.Marshal(diffs)
	if err != nil {
		changesJSON = []byte("{}")
	}
	h := core.NewRecord(col)
	h.Set("user_id", rec.GetString("user_id"))
	h.Set("student_id", rec.Id)
	h.Set("student_name", name)
	h.Set("action", action)
	h.Set("changes", string(changesJSON))
	h.Set("changed_at", nowISO())
	_ = app.Save(h)
}
