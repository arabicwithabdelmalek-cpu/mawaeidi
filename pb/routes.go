package main

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// registerRoutes wires the Mawaeidi JSON API that replaces Supabase's RPC,
// Edge Functions and Storage helpers. Every handler authenticates with the
// standard PocketBase auth token (e.Auth) unless noted otherwise.
func registerRoutes(e *core.ServeEvent) {
	g := e.Router.Group("/api/mawaeidi")

	g.GET("/meta", handleMeta)
	g.POST("/rpc/{name}", handleRPC)
	g.POST("/auth/recovery", handleRecoveryInfo)
	g.POST("/auth/change-password", handleChangePassword)
	g.POST("/auth/change-email", handleChangeEmail)

	g.POST("/storage/{bucket}", handleStorageUpload)
	g.POST("/storage-sign/{bucket}", handleStorageSign)
	g.DELETE("/storage/{bucket}", handleStorageDelete)
	g.GET("/files/{id}", handleStorageFile)

	// «ادخل حسابه»: read-only view of another account for the administrator (adminview.go).
	g.GET("/admin/view/{target}", handleAdminViewUser)
	g.GET("/admin/view/{target}/records/{table}", handleAdminViewRecords)
	g.POST("/admin/view/{target}/storage-sign/{bucket}", handleAdminViewSign)

	// Supabase-compatible paths so the existing browser code keeps working.
	e.Router.POST("/functions/v1/mawaeidi-push-test", handlePushTest)
	e.Router.POST("/functions/v1/mawaeidi-admin-accounts", handleAdminAccounts)
	e.Router.POST("/api/mawaeidi/functions/mawaeidi-admin-accounts", handleAdminAccounts)

	// One-off data migration helper (superuser only).
	e.Router.POST("/api/mawaeidi/import/passwords", handleImportPasswords)
	e.Router.POST("/api/mawaeidi/import/records/{collection}", handleImportRecords)
}

// handleMeta reports capabilities the browser must know before it tells a user
// to check their inbox. PocketBase answers password-reset requests with 204
// even when no mail server is configured, so the client cannot infer it.
func handleMeta(e *core.RequestEvent) error {
	return e.JSON(http.StatusOK, map[string]any{
		"mail_ready":            mailConfigured(e.App.Settings()),
		"attendance_roll_ready": true,
	})
}

// mailConfigured mirrors ensureMailerFromEnv: mail only works when a host is set.
func mailConfigured(settings *core.Settings) bool {
	if settings == nil {
		return false
	}
	return settings.SMTP.Enabled && strings.TrimSpace(settings.SMTP.Host) != ""
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

func jsonError(e *core.RequestEvent, status int, code string, err error) error {
	body := map[string]any{"code": code, "message": code}
	if err != nil {
		body["message"] = err.Error()
	}
	return e.JSON(status, body)
}

func currentUser(e *core.RequestEvent) (*core.Record, error) {
	if e.Auth == nil || e.Auth.Id == "" {
		return nil, errors.New("authentication_required")
	}
	return e.Auth, nil
}

func isUsageAdmin(app core.App, userID string) bool {
	if strings.TrimSpace(userID) == "" {
		return false
	}
	rec, err := app.FindFirstRecordByFilter(
		"mawaeidi_usage_admins",
		"user_id = {:uid}",
		dbx.Params{"uid": userID},
	)
	return err == nil && rec != nil
}

func requireUsageAdmin(e *core.RequestEvent) (*core.Record, error) {
	user, err := currentUser(e)
	if err != nil {
		return nil, err
	}
	if !isUsageAdmin(e.App, user.Id) {
		return nil, errors.New("admin_only")
	}
	return user, nil
}

func argString(args map[string]any, key string) string {
	v, ok := args[key]
	if !ok || v == nil {
		return ""
	}
	if s, ok := v.(string); ok {
		return strings.TrimSpace(s)
	}
	return ""
}

func argBool(args map[string]any, key string) bool {
	v, ok := args[key]
	if !ok || v == nil {
		return false
	}
	if b, ok := v.(bool); ok {
		return b
	}
	return false
}

func argInt(args map[string]any, key string, fallback int) int {
	v, ok := args[key]
	if !ok || v == nil {
		return fallback
	}
	switch n := v.(type) {
	case float64:
		return int(n)
	case int:
		return n
	case json.Number:
		i, err := n.Int64()
		if err == nil {
			return int(i)
		}
	}
	return fallback
}

func argHas(args map[string]any, key string) bool {
	v, ok := args[key]
	return ok && v != nil
}

// nextTimestamp guarantees a strictly increasing timestamp so clients can
// detect remote changes even when two writes land in the same clock tick.
func nextTimestamp(previous string) string {
	now := time.Now().UTC()
	if previous != "" {
		prev, err := time.Parse(time.RFC3339Nano, previous)
		if err == nil && !now.After(prev) {
			now = prev.Add(time.Microsecond)
		}
	}
	return now.Format(time.RFC3339Nano)
}

// ---------------------------------------------------------------------------
// RPC dispatcher
// ---------------------------------------------------------------------------

func handleRPC(e *core.RequestEvent) error {
	user, err := currentUser(e)
	if err != nil {
		return jsonError(e, http.StatusUnauthorized, "authentication_required", err)
	}
	name := strings.TrimSpace(e.Request.PathValue("name"))
	if name == "" {
		return jsonError(e, http.StatusBadRequest, "invalid_rpc", nil)
	}

	args := map[string]any{}
	_ = e.BindBody(&args)

	var result any
	switch name {
	case "mawaeidi_save_lesson_recap":
		result, err = saveLessonRecap(e.App, user.Id, args)
	case "mawaeidi_save_attendance_roll":
		result, err = saveAttendanceRoll(e.App, user.Id, args)
	case "mawaeidi_delete_attendance_archive":
		result, err = deleteAttendanceArchive(e.App, user.Id, argString(args, "p_lesson_id"))
	case "mawaeidi_save_schedule_if_unchanged":
		result, err = saveSchedule(e.App, user.Id, args["p_expected_lessons"], args["p_lessons"])
	case "mawaeidi_save_schedule_with_attendance":
		result, err = saveScheduleWithAttendance(e.App, user.Id, args)
	case "mawaeidi_restore_trashed_lesson":
		result, err = restoreTrashedLesson(e.App, user.Id, argString(args, "p_trash_id"))
	case "mawaeidi_world_clock_initialize":
		result, err = worldClockInitialize(e.App, user.Id, argString(args, "p_base"), stringSlice(args["p_zones"]))
	case "mawaeidi_world_clock_change":
		result, err = worldClockChange(e.App, user.Id, args)
	case "mawaeidi_admin_usage":
		result, err = adminUsage(e.App, user.Id, argInt(args, "p_days", 30))
	case "mawaeidi_admin_usage_versions":
		result, err = adminUsageVersions(e.App, user.Id)
	case "mawaeidi_admin_support_preview":
		result, err = adminSupportPreview(e.App, user.Id, argString(args, "p_target"), argString(args, "p_reason"))
	case "mawaeidi_admin_support_history":
		result, err = adminSupportHistory(e.App, user.Id, argInt(args, "p_limit", 20))
	case "mawaeidi_admin_board":
		result, err = adminBoard(e.App, user.Id, args)
	case "mawaeidi_admin_credentials":
		result, err = adminCredentials(e.App, user.Id, args)
	default:
		return jsonError(e, http.StatusNotFound, "unknown_rpc", nil)
	}

	if err != nil {
		status := http.StatusBadRequest
		msg := err.Error()
		switch msg {
		case "admin_only":
			status = http.StatusForbidden
		case "authentication_required":
			status = http.StatusUnauthorized
		case "internal_error":
			status = http.StatusInternalServerError
		}
		return jsonError(e, status, msg, nil)
	}
	return e.JSON(http.StatusOK, result)
}

// ---------------------------------------------------------------------------
// Schedule writes (compare-and-swap on the whole lessons snapshot)
// ---------------------------------------------------------------------------

func scheduleConflict(app core.App, userID string) map[string]any {
	rec, err := app.FindFirstRecordByFilter(
		"mawaeidi_data",
		"user_id = {:uid}",
		dbx.Params{"uid": userID},
	)
	if err != nil || rec == nil {
		return map[string]any{"status": "conflict", "current_lessons": nil, "updated_at": nil}
	}
	_, canon, perr := parseJSONArray(rec.Get("lessons"))
	var current any
	if perr == nil {
		current = json.RawMessage(canon)
	}
	return map[string]any{
		"status":          "conflict",
		"current_lessons": current,
		"updated_at":      rec.GetString("updated_at"),
	}
}

func saveSchedule(app core.App, userID string, expectedAny any, lessonsAny any) (map[string]any, error) {
	expectedProvided := expectedAny != nil
	expectedCanon := ""
	if expectedProvided {
		_, canon, err := parseJSONArray(expectedAny)
		if err != nil {
			return nil, errors.New("invalid_schedule")
		}
		expectedCanon = canon
	}
	_, lessonsCanon, err := parseJSONArray(lessonsAny)
	if err != nil || lessonsAny == nil {
		return nil, errors.New("invalid_schedule")
	}

	var result map[string]any
	txErr := app.RunInTransaction(func(tx core.App) error {
		rec, findErr := tx.FindFirstRecordByFilter(
			"mawaeidi_data",
			"user_id = {:uid}",
			dbx.Params{"uid": userID},
		)
		if findErr == nil && rec != nil {
			_, currentCanon, perr := parseJSONArray(rec.Get("lessons"))
			if perr != nil {
				return errors.New("schedule_unavailable")
			}
			if !expectedProvided || currentCanon != expectedCanon {
				result = scheduleConflict(tx, userID)
				return nil
			}
			rec.Set("lessons", lessonsCanon)
			stamp := nextTimestamp(rec.GetString("updated_at"))
			rec.Set("updated_at", stamp)
			if err := tx.Save(rec); err != nil {
				return errors.New("schedule_update_denied")
			}
			result = map[string]any{"status": "saved", "updated_at": stamp}
			return nil
		}

		if expectedProvided {
			result = map[string]any{"status": "conflict", "current_lessons": nil, "updated_at": nil}
			return nil
		}

		col, colErr := tx.FindCollectionByNameOrId("mawaeidi_data")
		if colErr != nil {
			return errors.New("internal_error")
		}
		fresh := core.NewRecord(col)
		fresh.Set("user_id", userID)
		fresh.Set("lessons", lessonsCanon)
		stamp := nextTimestamp("")
		fresh.Set("updated_at", stamp)
		if err := tx.Save(fresh); err != nil {
			// Someone else created the row first — report the winner's snapshot.
			result = scheduleConflict(tx, userID)
			return nil
		}
		result = map[string]any{"status": "saved", "updated_at": stamp}
		return nil
	})
	if txErr != nil {
		msg := txErr.Error()
		if msg == "invalid_schedule" || msg == "schedule_unavailable" || msg == "schedule_update_denied" || msg == "internal_error" {
			return nil, errors.New(msg)
		}
		return nil, errors.New("internal_error")
	}
	if result == nil {
		result = map[string]any{"status": "conflict", "current_lessons": nil, "updated_at": nil}
	}
	return result, nil
}

func saveScheduleWithAttendance(app core.App, userID string, args map[string]any) (any, error) {
	var result any
	err := app.RunInTransaction(func(tx core.App) error {
		var saveErr error
		result, saveErr = writeScheduleWithAttendance(tx, userID, args)
		return saveErr
	})
	return result, err
}

func writeScheduleWithAttendance(app core.App, userID string, args map[string]any) (any, error) {
	result, err := saveSchedule(app, userID, args["p_expected_lessons"], args["p_lessons"])
	if err != nil {
		return nil, err
	}
	if result["status"] != "saved" {
		return result, nil
	}

	lessonID := argString(args, "p_lesson_id")
	if lessonID == "" {
		return result, nil
	}
	name := argString(args, "p_name")
	if len([]rune(name)) > 300 {
		name = string([]rune(name)[:300])
	}
	enabled := argBool(args, "p_enabled")
	existingLesson := argBool(args, "p_existing_lesson")

	cairo, locErr := time.LoadLocation("Africa/Cairo")
	if locErr != nil {
		cairo = time.UTC
	}
	today := time.Now().In(cairo).Format("2006-01-02")

	col, colErr := app.FindCollectionByNameOrId("mawaeidi_attendance_groups")
	if colErr != nil {
		return nil, errors.New("attendance_unavailable")
	}
	group, _ := app.FindFirstRecordByFilter(
		"mawaeidi_attendance_groups",
		"user_id = {:uid} && lesson_id = {:lid}",
		dbx.Params{"uid": userID, "lid": lessonID},
	)

	if enabled {
		if group == nil {
			group = core.NewRecord(col)
			group.Set("user_id", userID)
			group.Set("lesson_id", lessonID)
			activeSince := today
			if existingLesson {
				activeSince = time.Date(time.Now().In(cairo).Year(), time.Now().In(cairo).Month(), 1, 0, 0, 0, 0, cairo).Format("2006-01-02")
			}
			group.Set("active_since", activeSince)
		} else if strings.TrimSpace(group.GetString("active_since")) == "" {
			group.Set("active_since", today)
		}
		group.Set("name", name)
		if err := app.Save(group); err != nil {
			return nil, errors.New("attendance_save_failed")
		}
		return result, nil
	}

	if group != nil {
		group.Set("active_since", "")
		group.Set("name", name)
		if err := app.Save(group); err != nil {
			return nil, errors.New("attendance_save_failed")
		}
	}
	return result, nil
}

// ---------------------------------------------------------------------------
// Lesson trash restore
// ---------------------------------------------------------------------------

func durationMinutes(lesson map[string]any) int {
	raw, ok := lesson["duration"]
	if !ok || raw == nil {
		return 60
	}
	switch v := raw.(type) {
	case float64:
		if v > 0 {
			return int(v)
		}
	case string:
		if n, err := strconv.Atoi(strings.TrimSpace(v)); err == nil && n > 0 {
			return n
		}
	}
	return 60
}

// slotMinutes returns a weekly slot's own length, or the lesson's when it has none.
func slotMinutes(slot map[string]any, lessonMinutes int) int {
	if slot["duration"] == nil {
		return lessonMinutes
	}
	return durationMinutes(slot)
}

func parseHHMM(value string) (int, bool) {
	if len(value) != 5 || value[2] != ':' {
		return 0, false
	}
	h, ok1 := parseTwoDigits(value[0:2])
	m, ok2 := parseTwoDigits(value[3:5])
	if !ok1 || !ok2 || h > 23 || m > 59 {
		return 0, false
	}
	return h*60 + m, true
}

func parseTwoDigits(s string) (int, bool) {
	if len(s) != 2 || s[0] < '0' || s[0] > '9' || s[1] < '0' || s[1] > '9' {
		return 0, false
	}
	return int(s[0]-'0')*10 + int(s[1]-'0'), true
}

func scheduleEntries(lesson map[string]any) []map[string]any {
	raw, ok := lesson["schedules"].([]any)
	if !ok {
		return nil
	}
	out := make([]map[string]any, 0, len(raw))
	for _, item := range raw {
		if m, ok := item.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}

func restoreTrashedLesson(app core.App, userID, trashID string) (any, error) {
	if strings.TrimSpace(trashID) == "" {
		return nil, errors.New("trash_item_not_found")
	}

	var restored bool
	txErr := app.RunInTransaction(func(tx core.App) error {
		trash, err := tx.FindFirstRecordByFilter(
			"mawaeidi_trash",
			"id = {:id} && user_id = {:uid} && entity_kind = 'lesson'",
			dbx.Params{"id": trashID, "uid": userID},
		)
		if err != nil || trash == nil {
			return errors.New("trash_item_not_found")
		}
		deletedAt, perr := time.Parse(time.RFC3339Nano, trash.GetString("deleted_at"))
		if perr != nil {
			deletedAt, perr = time.Parse(time.RFC3339, trash.GetString("deleted_at"))
		}
		if perr == nil && time.Since(deletedAt) > 30*24*time.Hour {
			return errors.New("trash_item_expired")
		}

		var payload map[string]any
		if err := trash.UnmarshalJSONField("payload", &payload); err != nil || payload == nil {
			return errors.New("invalid_archived_lesson")
		}
		itemKey := trash.GetString("item_key")
		payloadID, _ := payload["id"].(string)
		if payloadID == "" || payloadID != itemKey {
			return errors.New("invalid_archived_lesson")
		}

		data, err := tx.FindFirstRecordByFilter(
			"mawaeidi_data",
			"user_id = {:uid}",
			dbx.Params{"uid": userID},
		)
		if err != nil || data == nil {
			return errors.New("schedule_unavailable")
		}
		lessons, _, lerr := parseJSONArray(data.Get("lessons"))
		if lerr != nil {
			return errors.New("schedule_unavailable")
		}
		for _, lesson := range lessons {
			if id, _ := lesson["id"].(string); id == payloadID {
				return errors.New("lesson_id_exists")
			}
		}

		restoredDuration := durationMinutes(payload)
		restoredSchedules := scheduleEntries(payload)
		for _, lesson := range lessons {
			existingDuration := durationMinutes(lesson)
			for _, existing := range scheduleEntries(lesson) {
				existingDay, _ := existing["day"].(string)
				existingTime, _ := existing["time"].(string)
				existingStart, okExisting := parseHHMM(existingTime)
				if !okExisting {
					continue
				}
				existingLength := slotMinutes(existing, existingDuration)
				for _, candidate := range restoredSchedules {
					candidateDay, _ := candidate["day"].(string)
					candidateTime, _ := candidate["time"].(string)
					candidateStart, okCandidate := parseHHMM(candidateTime)
					if !okCandidate || existingDay != candidateDay {
						continue
					}
					if existingStart < candidateStart+slotMinutes(candidate, restoredDuration) && candidateStart < existingStart+existingLength {
						return errors.New("lesson_time_conflict")
					}
				}
			}
		}

		lessons = append(lessons, payload)
		canonBytes, merr := json.Marshal(lessons)
		if merr != nil {
			return errors.New("internal_error")
		}
		data.Set("lessons", string(canonBytes))
		data.Set("updated_at", nextTimestamp(data.GetString("updated_at")))
		if err := tx.Save(data); err != nil {
			return errors.New("internal_error")
		}
		if err := tx.Delete(trash); err != nil {
			return errors.New("internal_error")
		}
		restored = true
		return nil
	})
	if txErr != nil {
		msg := txErr.Error()
		switch msg {
		case "trash_item_not_found", "trash_item_expired", "invalid_archived_lesson",
			"schedule_unavailable", "lesson_id_exists", "lesson_time_conflict":
			return nil, errors.New(msg)
		}
		return nil, errors.New("internal_error")
	}
	return restored, nil
}

// ---------------------------------------------------------------------------
// World clock
// ---------------------------------------------------------------------------

func stringSlice(value any) []string {
	raw, ok := value.([]any)
	if !ok {
		if direct, ok := value.([]string); ok {
			return direct
		}
		return nil
	}
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		if s, ok := item.(string); ok {
			out = append(out, s)
		}
	}
	return out
}

func validZone(name string) bool {
	if strings.TrimSpace(name) == "" {
		return false
	}
	_, err := time.LoadLocation(name)
	return err == nil
}

func worldClockRow(rec *core.Record) map[string]any {
	zones := []string{}
	_ = rec.UnmarshalJSONField("zones", &zones)
	if zones == nil {
		zones = []string{}
	}
	return map[string]any{
		"user_id":    rec.GetString("user_id"),
		"base_zone":  rec.GetString("base_zone"),
		"zones":      zones,
		"version":    rec.GetInt("version"),
		"updated_at": rec.GetString("updated_at"),
	}
}

func worldClockInitialize(app core.App, userID, base string, zones []string) (any, error) {
	if strings.TrimSpace(base) == "" {
		base = "Africa/Cairo"
	}
	if !validZone(base) {
		return nil, errors.New("invalid_time_zone")
	}
	chosen := []string{}
	for _, zone := range zones {
		if !validZone(zone) {
			return nil, errors.New("invalid_time_zone")
		}
		if zone == base {
			continue
		}
		duplicate := false
		for _, existing := range chosen {
			if existing == zone {
				duplicate = true
				break
			}
		}
		if !duplicate {
			chosen = append(chosen, zone)
		}
	}
	if len(chosen) > 9 {
		return nil, errors.New("clock_zone_limit")
	}

	col, err := app.FindCollectionByNameOrId("mawaeidi_world_clock_settings")
	if err != nil {
		return nil, errors.New("internal_error")
	}
	rec, _ := app.FindFirstRecordByFilter(
		"mawaeidi_world_clock_settings",
		"user_id = {:uid}",
		dbx.Params{"uid": userID},
	)
	if rec == nil {
		rec = core.NewRecord(col)
		rec.Set("user_id", userID)
		rec.Set("base_zone", base)
		zonesBytes, _ := json.Marshal(chosen)
		rec.Set("zones", string(zonesBytes))
		rec.Set("version", 1)
		rec.Set("updated_at", nextTimestamp(""))
		if err := app.Save(rec); err != nil {
			return nil, errors.New("clock_unavailable")
		}
	}
	return worldClockRow(rec), nil
}

func worldClockChange(app core.App, userID string, args map[string]any) (any, error) {
	action := argString(args, "p_action")
	zone := argString(args, "p_zone")
	trashID := argString(args, "p_trash_id")
	incoming := stringSlice(args["p_zones"])

	var out map[string]any
	txErr := app.RunInTransaction(func(tx core.App) error {
		rec, err := tx.FindFirstRecordByFilter(
			"mawaeidi_world_clock_settings",
			"user_id = {:uid}",
			dbx.Params{"uid": userID},
		)
		if err != nil || rec == nil {
			return errors.New("clock_unavailable")
		}

		baseZone := rec.GetString("base_zone")
		zones := []string{}
		_ = rec.UnmarshalJSONField("zones", &zones)
		if zones == nil {
			zones = []string{}
		}
		contains := func(list []string, value string) bool {
			for _, item := range list {
				if item == value {
					return true
				}
			}
			return false
		}
		removeZone := func(list []string, value string) []string {
			out := make([]string, 0, len(list))
			for _, item := range list {
				if item != value {
					out = append(out, item)
				}
			}
			return out
		}

		if action == "add" || action == "remove" || action == "base" {
			if !validZone(zone) {
				return errors.New("invalid_time_zone")
			}
		}

		changed := false
		switch action {
		case "add":
			if zone != baseZone && !contains(zones, zone) {
				if len(zones) >= 9 {
					return errors.New("clock_zone_limit")
				}
				zones = append(zones, zone)
				changed = true
			}
		case "remove":
			if zone == baseZone {
				return errors.New("cannot_remove_base")
			}
			if contains(zones, zone) {
				trashCol, colErr := tx.FindCollectionByNameOrId("mawaeidi_trash")
				if colErr != nil {
					return errors.New("internal_error")
				}
				trash := core.NewRecord(trashCol)
				trash.Set("user_id", userID)
				trash.Set("entity_kind", "world_zone")
				trash.Set("item_key", zone)
				trash.Set("label", zone)
				payload, _ := json.Marshal(map[string]any{"zone": zone})
				trash.Set("payload", string(payload))
				trash.Set("deleted_at", nowISO())
				if err := tx.Save(trash); err != nil {
					return errors.New("internal_error")
				}
				zones = removeZone(zones, zone)
				changed = true
			}
		case "base":
			if zone != baseZone {
				zones = removeZone(zones, zone)
				if len(zones) >= 9 {
					return errors.New("clock_zone_limit")
				}
				zones = append([]string{baseZone}, zones...)
				baseZone = zone
				changed = true
			}
		case "restore":
			trash, err := tx.FindFirstRecordByFilter(
				"mawaeidi_trash",
				"id = {:id} && user_id = {:uid} && entity_kind = 'world_zone'",
				dbx.Params{"id": trashID, "uid": userID},
			)
			if err != nil || trash == nil {
				return errors.New("trash_item_not_found")
			}
			if deleted, perr := time.Parse(time.RFC3339Nano, trash.GetString("deleted_at")); perr == nil {
				if time.Since(deleted) > 30*24*time.Hour {
					return errors.New("trash_item_expired")
				}
			}
			var payload struct {
				Zone string `json:"zone"`
			}
			_ = trash.UnmarshalJSONField("payload", &payload)
			item := payload.Zone
			if item == "" || item != trash.GetString("item_key") || !validZone(item) {
				return errors.New("invalid_time_zone")
			}
			if item == baseZone || contains(zones, item) {
				return errors.New("zone_exists")
			}
			if len(zones) >= 9 {
				return errors.New("clock_zone_limit")
			}
			zones = append(zones, item)
			if err := tx.Delete(trash); err != nil {
				return errors.New("internal_error")
			}
			changed = true
		case "merge":
			for _, item := range incoming {
				if !validZone(item) {
					return errors.New("invalid_time_zone")
				}
				if item != baseZone && !contains(zones, item) {
					if len(zones) >= 9 {
						return errors.New("clock_zone_limit")
					}
					zones = append(zones, item)
					changed = true
				}
			}
		default:
			return errors.New("invalid_clock_action")
		}

		if changed {
			zonesBytes, _ := json.Marshal(zones)
			rec.Set("base_zone", baseZone)
			rec.Set("zones", string(zonesBytes))
			rec.Set("version", rec.GetInt("version")+1)
			rec.Set("updated_at", nextTimestamp(rec.GetString("updated_at")))
			if err := tx.Save(rec); err != nil {
				return errors.New("clock_unavailable")
			}
		}
		out = worldClockRow(rec)
		return nil
	})
	if txErr != nil {
		msg := txErr.Error()
		switch msg {
		case "clock_unavailable", "invalid_time_zone", "clock_zone_limit", "cannot_remove_base",
			"trash_item_not_found", "trash_item_expired", "zone_exists", "invalid_clock_action":
			return nil, errors.New(msg)
		}
		return nil, errors.New("internal_error")
	}
	return out, nil
}

// ---------------------------------------------------------------------------
// Auth helpers (password recovery, password and email changes)
// ---------------------------------------------------------------------------

func handleRecoveryInfo(e *core.RequestEvent) error {
	var body struct {
		Token string `json:"token"`
	}
	if err := e.BindBody(&body); err != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_token", nil)
	}
	rec, err := e.App.FindAuthRecordByToken(strings.TrimSpace(body.Token), core.TokenTypePasswordReset)
	if err != nil || rec == nil {
		return jsonError(e, http.StatusBadRequest, "invalid_token", nil)
	}
	return e.JSON(http.StatusOK, map[string]any{
		"id":    rec.Id,
		"email": rec.Email(),
	})
}

func handleChangePassword(e *core.RequestEvent) error {
	user, err := currentUser(e)
	if err != nil {
		return jsonError(e, http.StatusUnauthorized, "sign_in_required", nil)
	}
	var body struct {
		CurrentPassword string `json:"current_password"`
		Password        string `json:"password"`
	}
	if err := e.BindBody(&body); err != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_request", nil)
	}
	rec, err := e.App.FindRecordById("users", user.Id)
	if err != nil {
		return jsonError(e, http.StatusNotFound, "user_not_found", nil)
	}
	// Someone holding an open session (a shared or stolen device) must not be
	// able to take the account over: the current password is required, and
	// wrong guesses count toward the same lock as the sign-in form.
	if wait := signInLimiter.lockedFor(rec.Email()); wait > 0 {
		return tooManyAttempts(e, wait)
	}
	if body.CurrentPassword == "" {
		return jsonError(e, http.StatusBadRequest, "current_password_required", nil)
	}
	if !rec.ValidatePassword(body.CurrentPassword) {
		if wait := signInLimiter.failed(rec.Email()); wait > 0 {
			return tooManyAttempts(e, wait)
		}
		return jsonError(e, http.StatusBadRequest, "wrong_current_password", nil)
	}
	if len(body.Password) < 8 || len(body.Password) > 128 {
		return jsonError(e, http.StatusBadRequest, "weak_password", nil)
	}
	rec.SetPassword(body.Password)
	if err := e.App.Save(rec); err != nil {
		return jsonError(e, http.StatusBadRequest, "password_change_failed", nil)
	}
	signInLimiter.clear(rec.Email())
	return e.JSON(http.StatusOK, map[string]any{"ok": true, "user": map[string]any{
		"id":    rec.Id,
		"email": rec.Email(),
	}})
}

func handleChangeEmail(e *core.RequestEvent) error {
	user, err := currentUser(e)
	if err != nil {
		return jsonError(e, http.StatusUnauthorized, "sign_in_required", nil)
	}
	var body struct {
		Email string `json:"email"`
	}
	if err := e.BindBody(&body); err != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_request", nil)
	}
	email := strings.ToLower(strings.TrimSpace(body.Email))
	if email == "" || !strings.Contains(email, "@") || len(email) > 254 {
		return jsonError(e, http.StatusBadRequest, "invalid_email", nil)
	}
	col, colErr := e.App.FindCollectionByNameOrId("users")
	if colErr != nil {
		return jsonError(e, http.StatusInternalServerError, "internal_error", nil)
	}
	if existing, findErr := e.App.FindAuthRecordByEmail(col, email); findErr == nil && existing != nil && existing.Id != user.Id {
		return jsonError(e, http.StatusConflict, "email_exists", nil)
	}
	rec, err := e.App.FindRecordById("users", user.Id)
	if err != nil {
		return jsonError(e, http.StatusNotFound, "user_not_found", nil)
	}
	rec.SetEmail(email)
	rec.SetVerified(true)
	if err := e.App.Save(rec); err != nil {
		return jsonError(e, http.StatusBadRequest, "email_change_failed", nil)
	}
	return e.JSON(http.StatusOK, map[string]any{"ok": true, "user": map[string]any{
		"id":    rec.Id,
		"email": rec.Email(),
	}})
}
