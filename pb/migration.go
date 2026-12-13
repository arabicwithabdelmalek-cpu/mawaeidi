package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

type sourceImportKey struct{}

func liveRecordHook(run func(*core.RecordEvent) error) func(*core.RecordEvent) error {
	return func(e *core.RecordEvent) error {
		if e.Context != nil && e.Context.Value(sourceImportKey{}) == true {
			return e.Next()
		}
		return run(e)
	}
}

// Historical records already carry timestamps, revisions and audit entries.
// Preserve those on import while leaving the usual validation and access rules in place.
func handleImportRecords(e *core.RequestEvent) error {
	if e.Auth == nil || !e.Auth.IsSuperuser() {
		return jsonError(e, http.StatusForbidden, "superuser_only", nil)
	}
	switch e.Request.PathValue("collection") {
	case "mawaeidi_data", "mawaeidi_students", "mawaeidi_events", "mawaeidi_usage_sessions",
		"mawaeidi_password_change_events", "mawaeidi_admin_vault_entries":
	default:
		return jsonError(e, http.StatusBadRequest, "invalid_collection", nil)
	}
	collection, err := e.App.FindCollectionByNameOrId(e.Request.PathValue("collection"))
	if err != nil {
		return jsonError(e, http.StatusInternalServerError, "collection_missing", nil)
	}
	var row map[string]any
	if err := e.BindBody(&row); err != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_body", nil)
	}
	id, ok := row["id"].(string)
	if !ok || id == "" {
		return jsonError(e, http.StatusBadRequest, "id_required", nil)
	}
	record, err := e.App.FindRecordById(collection, id)
	if errors.Is(err, sql.ErrNoRows) {
		record = core.NewRecord(collection)
		record.Id = id
	} else if err != nil {
		return jsonError(e, http.StatusInternalServerError, "record_lookup_failed", nil)
	}
	for name, value := range row {
		if name != "id" && collection.Fields.GetByName(name) != nil {
			record.Set(name, value)
		}
	}
	ctx := context.WithValue(e.Request.Context(), sourceImportKey{}, true)
	if err := e.App.SaveWithContext(ctx, record); err != nil {
		return jsonError(e, http.StatusBadRequest, "import_validation_failed", nil)
	}
	return e.JSON(http.StatusOK, map[string]string{"id": record.Id})
}

// handleImportPasswords copies bcrypt hashes exported from the old Supabase
// project straight into the users table. PocketBase hashes passwords with
// bcrypt too, so an imported hash keeps working without forcing a reset.
//
// Only superusers may call it, and only bcrypt-looking hashes are accepted.
func handleImportPasswords(e *core.RequestEvent) error {
	if e.Auth == nil || e.Auth.Collection() == nil || e.Auth.Collection().Name != core.CollectionNameSuperusers {
		return jsonError(e, http.StatusForbidden, "superuser_only", nil)
	}

	body, err := io.ReadAll(io.LimitReader(e.Request.Body, 8<<20))
	if err != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_body", err)
	}
	var payload struct {
		DryRun bool `json:"dry_run"`
		Users  []struct {
			ID    string `json:"id"`
			Email string `json:"email"`
			Hash  string `json:"hash"`
		} `json:"users"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_body", err)
	}

	collection, colErr := e.App.FindCollectionByNameOrId("users")
	if colErr != nil {
		return jsonError(e, http.StatusInternalServerError, "collection_missing", colErr)
	}
	column := "password"
	if field := collection.Fields.GetByName(column); field == nil {
		return jsonError(e, http.StatusInternalServerError, "password_field_missing", nil)
	}

	result := map[string]any{
		"updated": 0,
		"missing": []string{},
		"invalid": []string{},
		"dry_run": payload.DryRun,
	}
	missing := make([]string, 0)
	invalid := make([]string, 0)

	for _, entry := range payload.Users {
		id := strings.TrimSpace(entry.ID)
		hash := strings.TrimSpace(entry.Hash)
		if id == "" || !strings.HasPrefix(hash, "$2") || len(hash) < 55 {
			invalid = append(invalid, id+":"+entry.Email)
			continue
		}
		record, findErr := e.App.FindRecordById("users", id)
		if findErr != nil || record == nil {
			missing = append(missing, id+":"+entry.Email)
			continue
		}
		if payload.DryRun {
			result["updated"] = result["updated"].(int) + 1
			continue
		}
		_, execErr := e.App.DB().NewQuery("UPDATE users SET password = {:hash} WHERE id = {:id}").
			Bind(dbx.Params{"hash": hash, "id": id}).
			Execute()
		if execErr != nil {
			return jsonError(e, http.StatusInternalServerError, "update_failed", execErr)
		}
		result["updated"] = result["updated"].(int) + 1
	}

	result["missing"] = missing
	result["invalid"] = invalid
	return e.JSON(http.StatusOK, result)
}
