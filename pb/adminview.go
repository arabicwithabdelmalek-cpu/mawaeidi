package main

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// «ادخل حسابه»: the administrator opens the whole app as another account, read-only.
//
// The browser (pb-compat.js in view mode) sends the same record reads it would
// send for its own account, but to these endpoints. Every read is limited to
// the target's own rows (user_id = target), only for the collections the app
// shows, and only after a fresh audited preview (mawaeidi_admin_support_preview).
// There is no write endpoint: the browser refuses every write in view mode.

// viewTables are the collections the app reads for its own account.
var viewTables = map[string]bool{
	"mawaeidi_data":                 true,
	"mawaeidi_history":              true,
	"mawaeidi_trash":                true,
	"mawaeidi_students":             true,
	"mawaeidi_student_history":      true,
	"mawaeidi_student_followups":    true,
	"mawaeidi_world_clock_settings": true,
	"mawaeidi_attendance_groups":    true,
	"mawaeidi_attendance_sessions":  true,
	"mawaeidi_events":               true,
}

// viewWindow is how long one audited preview opens the target's data.
const viewWindow = 12 * time.Hour

// adminViewTarget checks the caller may look at target now and returns both.
func adminViewTarget(e *core.RequestEvent) (*core.Record, *core.Record, int, error) {
	actor, err := requireUsageAdmin(e)
	if err != nil {
		if err.Error() == "admin_only" {
			return nil, nil, http.StatusForbidden, err
		}
		return nil, nil, http.StatusUnauthorized, err
	}
	targetID := strings.TrimSpace(e.Request.PathValue("target"))
	if targetID == "" {
		return nil, nil, http.StatusNotFound, errors.New("user_not_found")
	}
	if targetID != actor.Id && isUsageAdmin(e.App, targetID) {
		return nil, nil, http.StatusForbidden, errors.New("other_admin_protected")
	}
	target, ferr := e.App.FindRecordById("users", targetID)
	if ferr != nil || target == nil {
		return nil, nil, http.StatusNotFound, errors.New("user_not_found")
	}
	if !recentViewAudit(e.App, actor.Id, targetID, time.Now()) {
		return nil, nil, http.StatusForbidden, errors.New("preview_expired")
	}
	return actor, target, 0, nil
}

// recentViewAudit reports whether actor opened an audited preview of target within viewWindow.
func recentViewAudit(app core.App, actorID, targetID string, now time.Time) bool {
	rows, err := app.FindRecordsByFilter(
		"mawaeidi_admin_support_audit",
		"actor_user_id = {:a} && target_user_id = {:t} && event_type = 'readonly_preview'",
		"-created_at",
		5,
		0,
		dbx.Params{"a": actorID, "t": targetID},
	)
	if err != nil {
		return false
	}
	for _, rec := range rows {
		at, perr := time.Parse(time.RFC3339Nano, rec.GetString("created_at"))
		if perr != nil {
			continue
		}
		if !at.After(now) && now.Sub(at) <= viewWindow {
			return true
		}
	}
	return false
}

func handleAdminViewUser(e *core.RequestEvent) error {
	_, target, status, err := adminViewTarget(e)
	if err != nil {
		return jsonError(e, status, err.Error(), nil)
	}
	return e.JSON(http.StatusOK, map[string]any{
		"id":      target.Id,
		"email":   target.Email(),
		"name":    target.GetString("name"),
		"created": target.GetString("created"),
		"updated": target.GetString("updated"),
	})
}

// viewFilter adds the owner condition to the filter the browser built.
func viewFilter(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "user_id = {:view_owner}"
	}
	return "(" + raw + ") && user_id = {:view_owner}"
}

func handleAdminViewRecords(e *core.RequestEvent) error {
	_, target, status, err := adminViewTarget(e)
	if err != nil {
		return jsonError(e, status, err.Error(), nil)
	}
	table := strings.TrimSpace(e.Request.PathValue("table"))
	query := e.Request.URL.Query()
	page, _ := strconv.Atoi(query.Get("page"))
	if page < 1 {
		page = 1
	}
	perPage, _ := strconv.Atoi(query.Get("perPage"))
	if perPage < 1 || perPage > 500 {
		perPage = 500
	}
	// Anything the app may ask that is not one of its own data tables (for example
	// whether the account is an administrator) answers as empty.
	if !viewTables[table] {
		return e.JSON(http.StatusOK, map[string]any{"page": page, "perPage": perPage, "items": []any{}})
	}
	rows, ferr := e.App.FindRecordsByFilter(
		table,
		viewFilter(query.Get("filter")),
		strings.TrimSpace(query.Get("sort")),
		perPage,
		(page-1)*perPage,
		dbx.Params{"view_owner": target.Id},
	)
	if ferr != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_query", nil)
	}
	return e.JSON(http.StatusOK, map[string]any{"page": page, "perPage": perPage, "items": rows})
}

func handleAdminViewSign(e *core.RequestEvent) error {
	_, target, status, err := adminViewTarget(e)
	if err != nil {
		return jsonError(e, status, err.Error(), nil)
	}
	return signStoragePaths(e, strings.TrimSpace(e.Request.PathValue("bucket")), target.Id)
}
