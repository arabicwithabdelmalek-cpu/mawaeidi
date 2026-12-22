package main

import (
	"database/sql"
	"errors"
	"regexp"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

const recapCollection = "mawaeidi_lesson_recaps"

var recapID = regexp.MustCompile(customIdPattern)

// Never accept an owner from the payload. Compare both id and revision so a
// stale tab cannot overwrite a later edit or a deleted and recreated note.
func saveLessonRecap(app core.App, uid string, args map[string]any) (any, error) {
	lesson, student := argString(args, "lesson_id"), argString(args, "student_id")
	id, revision := argString(args, "id"), argInt(args, "revision", -1)
	remove := argBool(args, "remove")
	if uid == "" || !recapID.MatchString(lesson) || (student != "" && !recapID.MatchString(student)) ||
		revision < 0 || (!remove && argString(args, "topic") == "") {
		return nil, errors.New("invalid_recap")
	}
	for _, key := range []string{"source_slot", "session_slot"} {
		const format = "2006-01-02 15:04"
		slot := argString(args, key)
		if parsed, err := time.Parse(format, slot); err != nil || parsed.Format(format) != slot {
			return nil, errors.New("invalid_recap_slot")
		}
	}

	result := map[string]any{"status": "changed"}
	err := app.RunInTransaction(func(tx core.App) error {
		rec, err := tx.FindFirstRecordByFilter(recapCollection,
			"user_id={:uid} && lesson_id={:lesson} && source_slot={:slot}",
			dbx.Params{"uid": uid, "lesson": lesson, "slot": argString(args, "source_slot")})
		if errors.Is(err, sql.ErrNoRows) {
			if remove || revision != 0 || id != "" {
				return nil
			}
			col, err := tx.FindCollectionByNameOrId(recapCollection)
			if err != nil {
				return err
			}
			rec = core.NewRecord(col)
			rec.Set("user_id", uid)
			rec.Set("lesson_id", lesson)
			rec.Set("source_slot", argString(args, "source_slot"))
		} else if err != nil {
			return err
		} else if rec.Id != id || rec.GetInt("revision") != revision {
			return nil
		}
		if remove {
			if err := tx.Delete(rec); err != nil {
				return err
			}
			result["status"] = "deleted"
			return nil
		}
		homework := argString(args, "homework")
		reviewed := rec.GetBool("reviewed") && homework == rec.GetString("homework")
		if argHas(args, "reviewed") {
			reviewed = argBool(args, "reviewed")
		}
		rec.Set("reviewed", homework != "" && reviewed)
		for _, key := range []string{"student_id", "session_slot", "topic", "homework", "next_step"} {
			rec.Set(key, argString(args, key))
		}
		rec.Set("revision", revision+1)
		if err := tx.Save(rec); err != nil {
			return errors.New("recap_save_failed")
		}
		result["status"] = "saved"
		result["id"] = rec.Id
		result["revision"] = revision + 1
		return nil
	})
	return result, err
}
