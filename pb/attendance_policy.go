package main

import (
	"encoding/json"
	"errors"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// A decision is made at the end of the 48-hour grace period. Keeping the
// transitions means switching modes never changes old package deductions.
type policyChange struct {
	At     int64 `json:"at"`
	Manual bool  `json:"manual"`
}

func setAttendancePolicy(app core.App, uid string, args map[string]any) (any, error) {
	manual, ok := args["manual"].(bool)
	revision := argInt(args, "revision", -1)
	if !ok || revision < 0 || uid == "" {
		return nil, errors.New("invalid_policy")
	}
	var result map[string]any
	err := app.RunInTransaction(func(tx core.App) error {
		rec, err := tx.FindFirstRecordByFilter("mawaeidi_data", "user_id={:uid}", dbx.Params{"uid": uid})
		if err != nil {
			return err
		}
		history := []policyChange{}
		raw := rec.GetString("attendance_policy")
		if raw != "" && raw != "null" {
			if err := json.Unmarshal([]byte(raw), &history); err != nil {
				return err
			}
		}
		n := len(history)
		if n != revision {
			result = map[string]any{"status": "changed", "policy": history}
			return nil
		}
		if manual != (n > 0 && history[n-1].Manual) {
			at := time.Now().UnixMilli()
			if n > 0 && at <= history[n-1].At {
				at = history[n-1].At + 1
			}
			history = append(history, policyChange{At: at, Manual: manual})
			rec.Set("attendance_policy", history)
			rec.Set("updated_at", nextTimestamp(rec.GetString("updated_at")))
			if err := tx.Save(rec); err != nil {
				return err
			}
		}
		result = map[string]any{"status": "saved", "policy": history}
		return nil
	})
	return result, err
}
